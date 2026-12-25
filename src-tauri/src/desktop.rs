use crate::Gateway;
use serde_json::Value;
use std::sync::atomic::{AtomicBool, Ordering};
use std::{collections::HashMap, sync::Mutex, time::Duration};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Manager, WindowEvent,
};
use tauri_plugin_notification::NotificationExt;

const TRAY: &str = "powertoys";
#[derive(Default)]
pub struct Desktop {
    watch: Mutex<Watch>,
    webview_hidden: AtomicBool,
}

#[derive(Default)]
struct Watch {
    session: Option<u64>,
    generation: u64,
    preview: Preview,
}

#[derive(Default, Clone)]
struct Preview {
    show_sender: bool,
    show_preview: bool,
    alert: String,
}

fn snippet(text: &str, limit: usize) -> String {
    let mut chars = text
        .trim()
        .chars()
        .filter(|c| !matches!(c, '\u{202a}'..='\u{202e}' | '\u{2066}'..='\u{2069}'))
        .map(|c| if c.is_control() { ' ' } else { c });
    let mut result: String = chars.by_ref().take(limit).collect();
    if chars.next().is_some() {
        result.push('…');
    }
    result
}

impl Preview {
    fn format(&self, sender: &str, text: &str) -> (String, String) {
        let mut title = "Screeps PowerToys".to_string();
        if self.show_sender && !sender.trim().is_empty() {
            title.push_str(" · ");
            title.push_str(&snippet(sender, 48));
        }
        let body = if self.show_preview && !text.trim().is_empty() {
            snippet(text, 140)
        } else {
            self.alert.clone()
        };
        (title, body)
    }

    fn show(&self, app: &AppHandle, sender: &str, text: &str) -> Result<(), String> {
        let (title, body) = self.format(sender, text);
        app.notification()
            .builder()
            .title(title)
            .body(body)
            .show()
            .map_err(|_| "toastFailed".into())
    }
}

#[tauri::command]
pub fn test_notification(
    app: AppHandle,
    show_sender: bool,
    show_preview: bool,
    alert: String,
    sample: String,
) -> Result<(), String> {
    Preview {
        show_sender,
        show_preview,
        alert,
    }
    .show(&app, "Sandbox", &sample)
}

fn restore(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.show();
        if window.is_minimized().unwrap_or(false) {
            let _ = window.unminimize();
        }
        set_webview_hidden(app, false);
        let _ = window.set_focus();
    }
}

#[cfg(windows)]
#[test]
#[ignore = "requires an interactive Windows session"]
fn webview_visibility_round_trip() {
    use tauri::{WebviewUrl, WebviewWindowBuilder};
    let mut context = tauri::generate_context!();
    context.config_mut().app.windows.clear();
    let app = tauri::Builder::default()
        .any_thread()
        .manage(Desktop::default())
        .on_window_event(window_event)
        .setup(|app| {
            let window = WebviewWindowBuilder::new(
                app,
                "main",
                WebviewUrl::External("about:blank".parse()?),
            )
            .data_directory(std::env::temp_dir().join("powertoys-visibility-test"))
            .skip_taskbar(true)
            .focused(false)
            .position(-4000., 0.)
            .build()?;
            std::thread::spawn(move || {
                let app = window.app_handle();
                let verify = |expected| {
                    for _ in 0..30 {
                        let (tx, rx) = std::sync::mpsc::channel();
                        window
                            .with_webview(move |view| {
                                let mut visible = windows::core::BOOL::default();
                                // SAFETY: the controller and output live for this UI-thread call.
                                unsafe { view.controller().IsVisible(&mut visible) }.unwrap();
                                let _ = tx.send(visible.as_bool());
                            })
                            .unwrap();
                        if rx.recv_timeout(Duration::from_secs(1)).ok() == Some(expected) {
                            return true;
                        }
                        std::thread::sleep(Duration::from_millis(50));
                    }
                    false
                };
                let ok = verify(true)
                    && window.minimize().is_ok()
                    && verify(false)
                    && window.unminimize().is_ok()
                    && verify(true)
                    && window.hide().is_ok();
                set_webview_hidden(app, true);
                let hidden = verify(false);
                restore(app);
                app.exit(i32::from(!(ok && hidden && verify(true))));
            });
            Ok(())
        })
        .build(context)
        .unwrap();
    assert_eq!(app.run_return(|_, _| {}), 0);
}

#[cfg(windows)]
#[test]
#[ignore = "requires an interactive Windows session"]
fn tray_lifecycle() {
    let mut context = tauri::generate_context!();
    context.config_mut().app.windows.clear();
    let app = tauri::Builder::default()
        .any_thread()
        .setup(|app| {
            let handle = app.handle();
            tray(handle, true, "Show", "Quit")?;
            assert!(handle.tray_by_id(TRAY).is_some());
            tray(handle, true, "打开", "退出")?;
            tray(handle, false, "", "")?;
            assert!(handle.tray_by_id(TRAY).is_none());
            handle.exit(0);
            Ok(())
        })
        .build(context)
        .unwrap();
    assert_eq!(app.run_return(|_, _| {}), 0);
}

#[cfg(windows)]
#[test]
#[ignore = "shows one local Windows test notification"]
fn sample_toast() {
    let mut context = tauri::generate_context!();
    context.config_mut().app.windows.clear();
    let app = tauri::Builder::default()
        .any_thread()
        .plugin(tauri_plugin_notification::init())
        .setup(|app| {
            test_notification(
                app.handle().clone(),
                true,
                true,
                "New message".into(),
                "Screeps PowerToys · Local notification test".into(),
            )
            .expect("Windows notification request failed");
            app.handle().exit(0);
            Ok(())
        })
        .build(context)
        .unwrap();
    assert_eq!(app.run_return(|_, _| {}), 0);
}

// Hiding the top-level HWND alone leaves the WebView2 controller visible.
// Signal the child too so visibilitychange stops rendering and live streams.
// Keep the JS runtime alive for MCP and native notifications.
fn set_webview_hidden(app: &AppHandle, hidden: bool) {
    let Some(desktop) = app.try_state::<Desktop>() else {
        return;
    };
    if desktop.webview_hidden.load(Ordering::Relaxed) == hidden {
        return;
    }
    if let Some(window) = app.get_webview_window("main") {
        let view = window.as_ref();
        let result = if hidden { view.hide() } else { view.show() };
        if result.is_ok() {
            desktop.webview_hidden.store(hidden, Ordering::Relaxed);
        }
    }
}

pub fn window_event(window: &tauri::Window, event: &WindowEvent) {
    if window.label() != "main" {
        return;
    }
    if let WindowEvent::Resized(size) = event {
        if size.width == 0 || size.height == 0 {
            set_webview_hidden(window.app_handle(), true);
        } else if window.is_visible().unwrap_or(false) {
            set_webview_hidden(window.app_handle(), false);
        }
    } else if matches!(event, WindowEvent::Focused(true)) {
        set_webview_hidden(window.app_handle(), false);
    }
    if let WindowEvent::CloseRequested { api, .. } = event {
        #[cfg(windows)]
        crate::placement::save(window.app_handle());
        if window.app_handle().tray_by_id(TRAY).is_some() && window.hide().is_ok() {
            set_webview_hidden(window.app_handle(), true);
            api.prevent_close();
        }
    }
}

fn tray(app: &AppHandle, enabled: bool, open: &str, quit: &str) -> tauri::Result<()> {
    if !enabled {
        app.remove_tray_by_id(TRAY);
        return Ok(());
    }
    let show = MenuItem::with_id(app, "restore", open, true, None::<&str>)?;
    let exit = MenuItem::with_id(app, "quit", quit, true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&show, &exit])?;
    if let Some(icon) = app.tray_by_id(TRAY) {
        return icon.set_menu(Some(menu));
    }
    let mut builder = TrayIconBuilder::with_id(TRAY)
        .tooltip("Screeps PowerToys")
        .menu(&menu)
        .show_menu_on_left_click(false);
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone())
    }
    builder
        .on_menu_event(|app, event| match event.id.as_ref() {
            "restore" => restore(app),
            "quit" => {
                #[cfg(windows)]
                crate::placement::save(app);
                app.exit(0)
            }
            _ => (),
        })
        .on_tray_icon_event(|icon, event| {
            if matches!(
                event,
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                }
            ) {
                restore(icon.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}

// The index contains only the last item in each thread. Keep IDs, never message content.
#[derive(Default)]
struct Inbox {
    started: bool,
    latest: HashMap<String, String>,
}
impl Inbox {
    fn changed<'a>(&mut self, data: &'a Value) -> Vec<(&'a str, &'a str)> {
        let Some(rows) = data["messages"].as_array() else {
            return Vec::new();
        };
        let mut changed = Vec::new();
        for row in rows {
            let msg = &row["message"];
            let Some(peer) = msg["respondent"].as_str().or(row["_id"].as_str()) else {
                continue;
            };
            let Some(id) = msg["_id"].as_str() else {
                continue;
            };
            // Screeps message IDs are ordered MongoDB ObjectIds.
            if self
                .latest
                .get(peer)
                .is_some_and(|prev| prev.as_str() >= id)
            {
                continue;
            }
            self.latest.insert(peer.to_owned(), id.to_owned());
            if self.started && msg["type"] == "in" && msg["unread"] == true {
                let sender = data["users"][peer]["username"].as_str().unwrap_or_default();
                changed.push((sender, msg["text"].as_str().unwrap_or_default()));
            }
        }
        self.started = true;
        changed
    }
}

#[tauri::command]
pub fn desktop_options(
    app: AppHandle,
    minimize: bool,
    session: Option<u64>,
    open: String,
    quit: String,
    alert: String,
    show_sender: bool,
    show_preview: bool,
) -> Result<(), String> {
    // Changes to language and preview options must not reset the unread baseline.
    let tray_result = tray(&app, minimize, &open, &quit).map_err(|_| "trayError".to_string());
    let seq = {
        let desktop = app.state::<Desktop>();
        let mut watch = desktop.watch.lock().unwrap();
        watch.preview = Preview {
            show_sender,
            show_preview,
            alert,
        };
        if watch.session == session {
            return tray_result;
        }
        watch.session = session;
        watch.generation += 1;
        watch.generation
    };
    if let Some(session) = session {
        tauri::async_runtime::spawn(async move {
            let desktop = app.state::<Desktop>();
            let mut inbox = Inbox::default();
            while desktop.watch.lock().unwrap().generation == seq {
                let api = app.state::<Gateway>();
                let response = crate::inbox(&api, session, false).await;
                let preview = {
                    let watch = desktop.watch.lock().unwrap();
                    if watch.generation != seq {
                        break;
                    }
                    watch.preview.clone()
                };
                match response {
                    Ok(data) => {
                        for (sender, text) in inbox.changed(&data) {
                            let _ = preview.show(&app, sender, text);
                        }
                    }
                    Err(e) if e == "denied" => break,
                    Err(_) => (),
                }
                tokio::time::sleep(Duration::from_secs(30)).await;
            }
        });
    }
    tray_result
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    #[test]
    fn notify_after_baseline_and_only_once() {
        let mut inbox = Inbox::default();
        let row = |id: &str, peer: &str, ty: &str, unread: bool| json!({"users":{"A":{"username":"Pilot"}},"messages":[{"_id":peer,"message":{"_id":id,"text":"hello","type":ty,"unread":unread}}]});
        assert!(inbox.changed(&json!({})).is_empty());
        assert!(inbox.changed(&row("01", "A", "in", true)).is_empty());
        assert!(inbox.changed(&row("02", "A", "out", true)).is_empty());
        assert!(inbox.changed(&row("03", "A", "in", false)).is_empty());
        assert_eq!(
            inbox.changed(&row("04", "A", "in", true)),
            vec![("Pilot", "hello")]
        );
        assert!(inbox.changed(&row("04", "A", "in", true)).is_empty());
        assert!(inbox.changed(&row("01", "A", "in", true)).is_empty());
        assert_eq!(
            inbox.changed(&row("05", "B", "in", true)),
            vec![("", "hello")]
        );
    }

    #[test]
    fn independent_notification_privacy_and_limits() {
        for show_sender in [false, true] {
            for show_preview in [false, true] {
                let preview = Preview {
                    show_sender,
                    show_preview,
                    alert: "generic".into(),
                };
                let (title, body) = preview.format("Pilot", "hello\nworld");
                assert_eq!(title.contains("Pilot"), show_sender);
                assert_eq!(
                    body,
                    if show_preview {
                        "hello world"
                    } else {
                        "generic"
                    }
                );
                assert_eq!(preview.format("", " ").1, "generic");
            }
        }
        assert_eq!(snippet("⚡🌍💻", 2), "⚡🌍…");
    }
}
