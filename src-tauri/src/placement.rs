//! Preserve the Windows restore rectangle independently of the zoomed window.
use serde::{Deserialize, Serialize};
use std::{fs, path::PathBuf};
use tauri::{AppHandle, Manager, WebviewWindow};
use windows_sys::Win32::{
    Foundation::{HWND, RECT},
    UI::WindowsAndMessaging::{
        GetWindowPlacement, SetWindowPlacement, SW_HIDE, SW_SHOWMAXIMIZED, SW_SHOWMINIMIZED,
        SW_SHOWMINNOACTIVE, WINDOWPLACEMENT, WPF_RESTORETOMAXIMIZED,
    },
};

#[derive(Debug, Serialize, Deserialize)]
struct Saved {
    monitor: Option<String>,
    // Monitor-relative workspace coordinates in logical pixels.
    normal: [f64; 4],
    maximized: bool,
}

fn path(app: &AppHandle) -> Option<PathBuf> {
    Some(app.path().app_local_data_dir().ok()?.join("window.json"))
}

fn placement(hwnd: HWND) -> Option<WINDOWPLACEMENT> {
    let mut p = WINDOWPLACEMENT {
        length: size_of::<WINDOWPLACEMENT>() as u32,
        ..Default::default()
    };
    // SAFETY: the caller owns the main window and p is sized for this API.
    (unsafe { GetWindowPlacement(hwnd, &mut p) } != 0).then_some(p)
}

fn snapshot(window: &WebviewWindow) -> Option<Saved> {
    let p = placement(window.hwnd().ok()?.0)?;
    let screen = window.current_monitor().ok()??;
    let origin = screen.position();
    let r = p.rcNormalPosition;
    let normal = [
        r.left - origin.x,
        r.top - origin.y,
        r.right - r.left,
        r.bottom - r.top,
    ];
    Some(Saved {
        monitor: screen.name().cloned(),
        normal: normal.map(|v| f64::from(v) / screen.scale_factor()),
        maximized: p.showCmd == SW_SHOWMAXIMIZED as u32
            || (p.showCmd == SW_SHOWMINIMIZED as u32 && p.flags & WPF_RESTORETOMAXIMIZED != 0),
    })
}

// A tray close already saved the visible placement. Quitting while hidden
// must not overwrite it with the hidden window's state.
pub fn save(app: &AppHandle) {
    if let (Some(window), Some(file)) = (app.get_webview_window("main"), path(app)) {
        save_to(&window, file);
    }
}

fn save_to(window: &WebviewWindow, file: PathBuf) {
    if !window.is_visible().unwrap_or(false) {
        return;
    }
    let Some(saved) = snapshot(window) else {
        return;
    };
    let Ok(bytes) = serde_json::to_vec(&saved) else {
        return;
    };
    let tmp = file.with_extension(format!("{}.tmp", std::process::id()));
    if fs::create_dir_all(file.parent().unwrap())
        .and_then(|_| fs::write(&tmp, bytes))
        .and_then(|_| fs::rename(&tmp, &file))
        .is_err()
    {
        let _ = fs::remove_file(tmp);
    }
}

fn fit(normal: [f64; 4], scale: f64, origin: [i32; 2], work: [u32; 2]) -> Option<RECT> {
    let [x, y, width, height] = normal.map(|v| (v * scale).round() as i32);
    if width <= 0 || height <= 0 || work.contains(&0) {
        return None;
    }
    let [w, h] = work.map(|size| size as i32);
    let width = width.min(w);
    let height = height.min(h);
    let left = origin[0] + x.clamp(0, w - width);
    let top = origin[1] + y.clamp(0, h - height);
    Some(RECT {
        left,
        top,
        right: left + width,
        bottom: top + height,
    })
}

fn apply(window: &WebviewWindow, saved: Option<Saved>, minimized: bool) -> tauri::Result<()> {
    let hwnd = window.hwnd()?.0;
    let Some(mut p) = placement(hwnd) else {
        return window.show();
    };
    let mut maximize = false;
    if let Some(saved) = saved {
        let screen = window
            .available_monitors()?
            .into_iter()
            .find(|m| m.name() == saved.monitor.as_ref())
            .or(window.current_monitor()?);
        if let Some(screen) = screen {
            // WINDOWPLACEMENT already accounts for taskbars on the top/left.
            let pos = screen.position();
            let area = screen.work_area().size;
            if let Some(rect) = fit(
                saved.normal,
                screen.scale_factor(),
                [pos.x, pos.y],
                [area.width, area.height],
            ) {
                p.rcNormalPosition = rect;
                maximize = saved.maximized;
            }
        }
    } else if let Some(screen) = window.current_monitor()? {
        // The configured default can exceed a small tablet's work area.
        let area = screen.work_area();
        let pos = screen.position();
        let r = &mut p.rcNormalPosition;
        let w = area.size.width as i32;
        let h = area.size.height as i32;
        if r.right - r.left >= w || r.bottom - r.top >= h {
            let width = (r.right - r.left).min(w * 9 / 10);
            let height = (r.bottom - r.top).min(h * 9 / 10);
            r.left = pos.x + (w - width) / 2;
            r.top = pos.y + (h - height) / 2;
            r.right = r.left + width;
            r.bottom = r.top + height;
        }
    }
    if minimized {
        // Keep Tao's minimized flag in sync before setting the native restore
        // target. Otherwise unminimize can lose the normal rectangle.
        window.minimize()?;
    }
    p.showCmd = if minimized {
        SW_SHOWMINNOACTIVE
    } else {
        SW_HIDE
    } as u32;
    p.flags = if minimized && maximize {
        WPF_RESTORETOMAXIMIZED
    } else {
        0
    };
    // SAFETY: restore only this live window, in the same coordinate system as capture.
    unsafe { SetWindowPlacement(hwnd, &p) };
    window.show()?;
    if maximize && !minimized {
        window.maximize()?;
    }
    Ok(())
}

pub fn show(window: &WebviewWindow, minimized: bool) -> tauri::Result<()> {
    let saved = path(window.app_handle()).and_then(load);
    apply(window, saved, minimized)
}

fn load(file: PathBuf) -> Option<Saved> {
    serde_json::from_slice(&fs::read(file).ok()?).ok()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    #[ignore = "requires an interactive Windows desktop"]
    fn window_round_trip() {
        use tauri::{WebviewUrl, WebviewWindowBuilder};
        let mut context = tauri::generate_context!();
        context.config_mut().app.windows.clear();
        let app = tauri::Builder::default()
            .any_thread()
            .setup(|app| {
                let create = |label: &str| {
                    WebviewWindowBuilder::new(
                        app,
                        label,
                        WebviewUrl::External("about:blank".parse().unwrap()),
                    )
                    .data_directory(std::env::temp_dir().join("powertoys-placement-test"))
                    .decorations(false)
                    .skip_taskbar(true)
                    .visible(false)
                    .inner_size(630., 440.)
                    .position(70., 90.)
                    .build()
                };
                let file = std::env::temp_dir()
                    .join(format!("powertoys-test-{}.json", std::process::id()));
                let first = create("original")?;
                first.show()?;
                save_to(&first, file.clone());
                let normal = load(file.clone()).unwrap();
                assert!(!normal.maximized);
                let bounds = normal.normal;
                first.maximize()?;
                save_to(&first, file.clone());
                first.hide()?;
                save_to(&first, file.clone());
                let maximized = load(file.clone()).unwrap();
                assert!(maximized.maximized);
                assert_eq!(maximized.normal, bounds);
                let second = create("restored")?;
                second.set_size(tauri::LogicalSize::new(480., 350.))?;
                apply(&second, Some(maximized), false)?;
                assert!(second.is_maximized()?);
                second.unmaximize()?;
                assert_eq!(snapshot(&second).unwrap().normal, bounds);
                second.maximize()?;
                second.minimize()?;
                save_to(&second, file.clone());
                let minimized = load(file.clone()).unwrap();
                fs::remove_file(file)?;
                assert!(minimized.maximized);
                second.hide()?;
                let third = create("minimized")?;
                apply(&third, Some(minimized), true)?;
                assert!(third.is_visible()?);
                assert!(third.is_minimized()?);
                assert!(snapshot(&third).unwrap().maximized);
                third.unminimize()?;
                assert!(third.is_visible()?);
                assert!(third.is_maximized()?);
                assert_eq!(snapshot(&third).unwrap().normal, bounds);
                third.unmaximize()?;
                assert_eq!(snapshot(&third).unwrap().normal, bounds);
                third.hide()?;
                let fourth = create("normal")?;
                fourth.set_position(tauri::LogicalPosition::new(1., 1.))?;
                apply(&fourth, Some(normal), false)?;
                assert!(!fourth.is_maximized()?);
                assert_eq!(snapshot(&fourth).unwrap().normal, bounds);
                fourth.hide()?;
                let fifth = create("small")?;
                fifth.set_size(tauri::LogicalSize::new(3960., 3110.))?;
                apply(&fifth, None, false)?;
                let screen = fifth.current_monitor()?.unwrap();
                let size = fifth.outer_size()?;
                assert!(size.width < screen.work_area().size.width);
                assert!(size.height < screen.work_area().size.height);
                fifth.hide()?;
                app.handle().exit(0);
                Ok(())
            })
            .build(context)
            .unwrap();
        assert_eq!(app.run_return(|_, _| {}), 0);
    }

    #[test]
    fn restore_with_changed_scale_and_negative_monitor_origin() {
        let r = fit([80., 40., 960., 680.], 1.25, [-1600, 0], [1600, 940]).unwrap();
        assert_eq!([r.left, r.top, r.right, r.bottom], [-1500, 50, -300, 900]);
    }

    #[test]
    fn constrain_to_available_workspace_and_ignore_invalid_sizes() {
        let r = fit([720., -450., 1000., 990.], 1., [0, 0], [1280, 800]).unwrap();
        assert_eq!([r.left, r.top, r.right, r.bottom], [280, 0, 1280, 800]);
        assert!(fit([0.; 4], 1., [0, 0], [1920, 1080]).is_none());
        assert!(serde_json::from_slice::<Saved>(b"{").is_err());
    }
}
