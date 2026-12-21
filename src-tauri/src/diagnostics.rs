//! Bounded local diagnostics. No generic text, URLs, identifiers, or remote
//! response data can be supplied by a webview.
use crate::{Gateway, Reply};
use serde_json::{json, Value};
use std::{
    fs::{self, OpenOptions},
    io::{self, Write},
    path::PathBuf,
    sync::{
        mpsc::{self, SyncSender},
        OnceLock,
    },
    time::Duration,
};
use tauri::{Manager, State};
use tauri_plugin_opener::OpenerExt;
use time::{Date, OffsetDateTime};
use tokio::sync::oneshot;

const CAP: u64 = 4 * 1024 * 1024;
const DAYS: [u32; 5] = [1, 3, 7, 14, 30];
const FAIL: &str = "unavailable";
#[derive(Default)]
pub struct Logs(OnceLock<SyncSender<Message>>);
enum Message {
    Event(Value),
    Control(&'static str, Option<(bool, u32)>, oneshot::Sender<Reply>),
}

struct Store {
    dir: PathBuf,
    enabled: bool,
    days: u32,
    day: Date,
    error: bool,
}

fn file_name(day: Date) -> String {
    format!("powertoys-{day}.jsonl")
}
fn log_date(name: &str) -> Option<Date> {
    let value = name.strip_prefix("powertoys-")?.strip_suffix(".jsonl")?;
    let mut parts = value.split('-');
    let date = Date::from_calendar_date(
        parts.next()?.parse().ok()?,
        parts.next()?.parse::<u8>().ok()?.try_into().ok()?,
        parts.next()?.parse().ok()?,
    )
    .ok()?;
    (file_name(date) == name).then_some(date)
}
impl Store {
    fn load(dir: PathBuf, today: Date) -> Self {
        let config = fs::read(dir.join("settings.json"))
            .ok()
            .and_then(|bytes| serde_json::from_slice::<Value>(&bytes).ok())
            .unwrap_or_default();
        let days = config["days"]
            .as_u64()
            .and_then(|v| u32::try_from(v).ok())
            .filter(|v| DAYS.contains(v))
            .unwrap_or(7);
        let mut store = Self {
            dir,
            enabled: config["enabled"] == true,
            days,
            day: today,
            error: false,
        };
        store.error = store.prune(false).is_err();
        store
    }
    fn prune(&self, all: bool) -> io::Result<()> {
        if !self.dir.exists() {
            return Ok(());
        }
        let cutoff = self.day - time::Duration::days(i64::from(self.days - 1));
        for entry in fs::read_dir(&self.dir)? {
            let entry = entry?;
            if let Some(date) = log_date(&entry.file_name().to_string_lossy()) {
                if (all || date < cutoff) && entry.file_type()?.is_file() {
                    fs::remove_file(entry.path())?;
                }
            }
        }
        Ok(())
    }
    fn write(&self, mut data: Value, now: OffsetDateTime) -> io::Result<()> {
        if !self.enabled {
            return Ok(());
        }
        data["utc"] = json!(format!(
            "{} {:02}:{:02}:{:02}.{:03}",
            now.date(),
            now.hour(),
            now.minute(),
            now.second(),
            now.millisecond()
        ));
        data["version"] = json!(env!("CARGO_PKG_VERSION"));
        let line = format!("{data}\n");
        let path = self.dir.join(file_name(now.date()));
        if path.is_symlink() {
            return Err(io::Error::other("link"));
        }
        let mut file = OpenOptions::new().create(true).append(true).open(path)?;
        if file.metadata()?.len() + line.len() as u64 <= CAP {
            file.write_all(line.as_bytes())?
        }
        Ok(())
    }
    fn control(&mut self, action: &str, settings: Option<(bool, u32)>) -> Reply {
        match action {
            "set" => {
                let (enabled, days) = settings
                    .filter(|(_, days)| DAYS.contains(days))
                    .ok_or("invalid")?;
                fs::create_dir_all(&self.dir).map_err(|_| FAIL)?;
                let tmp = self.dir.join("settings.tmp");
                if tmp.is_symlink() {
                    return Err(FAIL.into());
                }
                fs::write(&tmp, json!({"enabled":enabled,"days":days}).to_string())
                    .and_then(|_| fs::rename(&tmp, self.dir.join("settings.json")))
                    .map_err(|_| FAIL)?;
                self.enabled = enabled;
                self.days = days;
                self.error = self.prune(false).is_err()
                    || self
                        .write(
                            json!({"event":"enabled","days":days}),
                            OffsetDateTime::now_utc(),
                        )
                        .is_err();
            }
            "clear" => {
                self.prune(true).map_err(|_| FAIL)?;
                self.error = false;
            }
            "status" => {}
            _ => return Err("invalid".into()),
        }
        Ok(json!({"enabled":self.enabled,"days":self.days,"error":self.error}))
    }
}

fn directory(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    Ok(app
        .path()
        .app_local_data_dir()
        .map_err(|_| FAIL)?
        .join("diagnostics"))
}
pub fn start(app: &tauri::AppHandle) {
    let Ok(dir) = directory(app) else { return };
    let (tx, rx) = mpsc::sync_channel(256);
    // The HTTP and rendering paths never wait on filesystem operations.
    if std::thread::Builder::new()
        .name("diagnostics".into())
        .spawn(move || {
            let mut store = Store::load(dir, OffsetDateTime::now_utc().date());
            let _ = store.write(
                json!({"event":"start","os":std::env::consts::OS,"arch":std::env::consts::ARCH}),
                OffsetDateTime::now_utc(),
            );
            loop {
                let message = rx.recv_timeout(Duration::from_secs(600));
                let now = OffsetDateTime::now_utc();
                if now.date() != store.day {
                    store.day = now.date();
                    store.error = store.prune(false).is_err();
                }
                match message {
                    Ok(Message::Event(data)) => {
                        if store.write(data, now).is_err() {
                            store.error = true
                        }
                    }
                    Ok(Message::Control(action, options, reply)) => {
                        let _ = reply.send(store.control(action, options));
                    }
                    Err(mpsc::RecvTimeoutError::Timeout) => continue,
                    Err(_) => break,
                }
            }
        })
        .is_ok()
    {
        let _ = app.state::<Gateway>().logs.0.set(tx);
    }
}
impl Logs {
    fn event(&self, data: Value) {
        if let Some(tx) = self.0.get() {
            let _ = tx.try_send(Message::Event(data));
        }
    }
    pub fn http(&self, endpoint: &str, status: u16, elapsed: u128, remaining: Option<u64>) {
        // Accept only fixed route names, never query strings or arbitrary errors.
        let route = match endpoint {
            "auth/me"
            | "game/rooms"
            | "game/map-stats"
            | "game/room-objects"
            | "game/room-decorations"
            | "game/create-flag"
            | "game/remove-flag"
            | "game/add-object-intent"
            | "game/create-construction"
            | "game/check-unique-flag-name"
            | "game/check-unique-object-name"
            | "game/gen-unique-flag-name"
            | "game/gen-unique-object-name"
            | "decoration-texture"
            | "game/room-terrain"
            | "room-history"
            | "game/time"
            | "game/room-overview"
            | "game/world-size"
            | "user/overview"
            | "game/market/orders"
            | "game/market/orders-index"
            | "game/market/stats"
            | "user/money-history"
            | "user/console"
            | "user/memory"
            | "user/code"
            | "user/branches"
            | "game/shards/info"
            | "user/messages/list"
            | "user/find" => endpoint,
            _ => "other",
        };
        self.event(json!({"event":"http","route":route,"status":status,"ms":elapsed,"remaining":remaining}));
    }
    pub fn stream(&self, ready: bool, topics: usize) {
        self.event(
            json!({"event":"stream","phase":if ready {"opening"} else {"error"},"topics":topics}),
        );
    }
}

#[tauri::command]
pub async fn diagnostics(
    app: tauri::AppHandle,
    api: State<'_, Gateway>,
    action: String,
    enabled: Option<bool>,
    days: Option<u32>,
) -> Reply {
    let op = match action.as_str() {
        "open" => {
            let dir = directory(&app)?;
            fs::create_dir_all(&dir).map_err(|_| FAIL)?;
            app.opener()
                .open_path(dir.to_string_lossy().to_string(), None::<&str>)
                .map_err(|_| FAIL)?;
            return Ok(Value::Null);
        }
        "set" => "set",
        "clear" => "clear",
        "status" => "status",
        _ => return Err("invalid".into()),
    };
    let (tx, rx) = oneshot::channel();
    api.logs
        .0
        .get()
        .ok_or(FAIL)?
        .try_send(Message::Control(op, enabled.zip(days), tx))
        .map_err(|_| FAIL)?;
    rx.await.map_err(|_| FAIL)?
}
#[tauri::command]
pub fn diagnostics_sample(api: State<'_, Gateway>, metrics: [u32; 12]) {
    let [elapsed, width, height, dpr, draws, mean, max, tasks, blocked, errors, calls, failed] =
        metrics;
    api.logs.event(json!({"event":"ui","elapsedMs":elapsed,"width":width,"height":height,"pixelRatio":dpr as f64/100.,
        "mapDraws":draws,"mapMeanMs":mean as f64/100.,"mapMaxMs":max as f64/100.,"longTasks":tasks,
        "blockedMs":blocked,"errors":errors,"mcpCalls":calls,"mcpErrors":failed}));
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn opt_in_bounded_logs_only_remove_recognized_files() {
        let now = OffsetDateTime::now_utc();
        let dir =
            std::env::temp_dir().join(format!("powertoys-diag-{}", now.unix_timestamp_nanos()));
        let mut store = Store::load(dir.clone(), now.date());
        store.write(json!({"event":"off"}), now).unwrap();
        assert!(!dir.exists());
        assert!(store.control("set", Some((true, 0))).is_err());
        store.control("set", Some((true, 7))).unwrap();
        let today = dir.join(file_name(now.date()));
        let before = dir.join(file_name(now.date() - time::Duration::days(3)));
        let unrelated = dir.join("powertoys-2026-13-09.jsonl");
        fs::write(&before, "yesterday").unwrap();
        fs::write(&unrelated, "untouched").unwrap();
        assert!(Store::load(dir.clone(), now.date()).enabled);
        assert!(before.exists());
        store.control("set", Some((true, 3))).unwrap();
        assert!(!before.exists());
        fs::File::create(&today).unwrap().set_len(CAP).unwrap();
        store.write(json!({"event":"test"}), now).unwrap();
        assert_eq!(fs::metadata(&today).unwrap().len(), CAP);
        store.control("set", Some((false, 7))).unwrap();
        store.control("clear", None).unwrap();
        store.write(json!({"event":"off"}), now).unwrap();
        assert!(!today.exists());
        assert!(unrelated.exists());
        assert!(!Store::load(dir.clone(), now.date()).enabled);
        fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn network_event_excludes_arguments() {
        let logs = Logs::default();
        let (tx, rx) = mpsc::sync_channel(2);
        assert!(logs.0.set(tx).is_ok());
        logs.http("game/rooms?private=example", 429, 124, Some(0));
        let Message::Event(entry) = rx.recv().unwrap() else {
            panic!()
        };
        assert_eq!(entry["route"], "other");
        assert!(!entry.to_string().contains("example"));
    }
}
