// Per-user sign-in, including portable installations. Only edit our own Run value.
#[tauri::command]
pub fn startup(enabled: Option<bool>) -> Result<bool, String> {
    #[cfg(windows)]
    {
        use winreg::{enums::HKEY_CURRENT_USER, RegKey};
        let apply = || -> std::io::Result<bool> {
            let (key, _) = RegKey::predef(HKEY_CURRENT_USER)
                .create_subkey(r"Software\Microsoft\Windows\CurrentVersion\Run")?;
            let name = "ScreepsPowerToys";
            let exe = std::env::current_exe()?;
            let path = exe.to_str().ok_or(std::io::ErrorKind::InvalidData)?;
            let cmd = format!("\"{path}\"");
            if let Some(value) = enabled {
                if value {
                    if cmd.encode_utf16().count() >= 260 {
                        return Err(std::io::ErrorKind::InvalidInput.into());
                    }
                    key.set_value(name, &cmd)?;
                } else if let Err(err) = key.delete_value(name) {
                    if err.kind() != std::io::ErrorKind::NotFound {
                        return Err(err);
                    }
                }
            }
            match key.get_value::<String, _>(name) {
                Ok(value) => Ok(value.eq_ignore_ascii_case(&cmd)),
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(false),
                Err(e) => Err(e),
            }
        };
        apply().map_err(|_| "unavailable".into())
    }
    #[cfg(not(windows))]
    Err("unavailable".into())
}

// Wait until the UI is ready before restoring the hidden main window.
#[tauri::command]
pub fn show_main(window: tauri::WebviewWindow, minimized: bool) -> Result<(), String> {
    if window.label() != "main" {
        return Err("invalid".into());
    }
    #[cfg(windows)]
    {
        crate::placement::show(&window, minimized).map_err(|_| "unavailable".into())
    }
    #[cfg(not(windows))]
    window
        .show()
        .and_then(|_| if minimized { window.minimize() } else { Ok(()) })
        .map_err(|_| "unavailable".into())
}
