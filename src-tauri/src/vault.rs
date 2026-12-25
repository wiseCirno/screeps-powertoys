//! One local, current-user credential. No filesystem or webview fallback.
use zeroize::Zeroizing;

pub type Secret = Zeroizing<String>;
pub const TARGET: &str = "io.github.wisecirno.screepsatlas/ScreepsWorld";

#[cfg(windows)]
mod platform {
    use super::*;
    use windows_sys::Win32::{
        Foundation::{GetLastError, ERROR_NOT_FOUND},
        Security::Credentials::*,
    };

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain([0]).collect()
    }

    pub fn save(target: &str, token: &str, identity: &str) -> Result<(), String> {
        let mut target = wide(target);
        let mut name = wide(identity);
        let mut bytes = Zeroizing::new(token.as_bytes().to_vec());
        if bytes.is_empty() || bytes.len() > 2048 {
            return Err("vault".into());
        }
        let cred = CREDENTIALW {
            Type: CRED_TYPE_GENERIC,
            TargetName: target.as_mut_ptr(),
            UserName: name.as_mut_ptr(),
            CredentialBlobSize: bytes.len() as u32,
            CredentialBlob: bytes.as_mut_ptr(),
            Persist: CRED_PERSIST_LOCAL_MACHINE,
            ..Default::default()
        };
        // All backing buffers stay alive until the synchronous call returns.
        if unsafe { CredWriteW(&cred, 0) } == 0 {
            Err("vault".into())
        } else {
            Ok(())
        }
    }

    pub fn load(target: &str) -> Result<Option<(Secret, String)>, String> {
        let mut ptr = std::ptr::null_mut();
        // The result belongs to CredReadW. Copy the counted blob before freeing.
        unsafe {
            if CredReadW(wide(target).as_ptr(), CRED_TYPE_GENERIC, 0, &mut ptr) == 0 {
                return if GetLastError() == ERROR_NOT_FOUND {
                    Ok(None)
                } else {
                    Err("vault".into())
                };
            }
            let cred = &*ptr;
            let len = cred.CredentialBlobSize as usize;
            let value = if (1..=2048).contains(&len) && !cred.CredentialBlob.is_null() {
                std::str::from_utf8(std::slice::from_raw_parts(cred.CredentialBlob, len))
                    .ok()
                    .map(|v| Zeroizing::new(v.to_owned()))
            } else {
                None
            };
            // UserName is an optional NUL-terminated UTF-16 field owned by this credential.
            let mut identity = String::new();
            if !cred.UserName.is_null() {
                let mut len = 0;
                while len < 513 && *cred.UserName.add(len) != 0 {
                    len += 1;
                }
                identity = String::from_utf16_lossy(std::slice::from_raw_parts(cred.UserName, len));
            }
            CredFree(ptr.cast());
            value
                .map(|token| Some((token, identity)))
                .ok_or_else(|| "vault".into())
        }
    }

    pub fn erase(target: &str) -> Result<(), String> {
        // Missing entries are already logged out.
        if unsafe {
            CredDeleteW(wide(target).as_ptr(), CRED_TYPE_GENERIC, 0) == 0
                && GetLastError() != ERROR_NOT_FOUND
        } {
            return Err("vault".into());
        }
        Ok(())
    }
}

#[cfg(not(windows))]
mod platform {
    use super::*;
    pub fn save(_: &str, _: &str, _: &str) -> Result<(), String> {
        Err("vault".into())
    }
    pub fn load(_: &str) -> Result<Option<(Secret, String)>, String> {
        Ok(None)
    }
    pub fn erase(_: &str) -> Result<(), String> {
        Ok(())
    }
}

pub use platform::*;

// These integration tests share the Windows credential store. Keep an entire
// write/read/delete round trip together even when the test runner is parallel.
#[cfg(all(test, windows))]
pub(crate) static TEST_STORE: std::sync::Mutex<()> = std::sync::Mutex::new(());

#[cfg(all(test, windows))]
#[test]
fn isolated_windows_round_trip() {
    let _store = TEST_STORE.lock().unwrap_or_else(|e| e.into_inner());
    let key = format!(
        "{TARGET}/test-{}-{:?}",
        std::process::id(),
        std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos()
    );
    assert!(load(&key).unwrap().is_none());
    save(&key, "test-only", "Screeps PowerToys").unwrap();
    let first = load(&key);
    save(&key, "test-replaced", "player").unwrap();
    let second = load(&key);
    erase(&key).unwrap();
    assert_eq!(first.unwrap().unwrap().0.as_str(), "test-only");
    assert_eq!(second.unwrap().unwrap().0.as_str(), "test-replaced");
    assert!(load(&key).unwrap().is_none());
    erase(&key).unwrap();
}
