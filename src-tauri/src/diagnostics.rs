//! Bounded local diagnostics. No generic text, URLs, identifiers, or remote
//! response data can be supplied by a webview.
use crate::{Gateway, Reply};
use serde_json::{json, Value};
use std::{
    collections::BTreeMap,
    fs::{self, OpenOptions},
    io::{self, Write},
    path::PathBuf,
    sync::{
        mpsc::{self, SyncSender},
        Arc, Mutex, OnceLock,
    },
    time::{Duration, Instant},
};
use tauri::{Manager, State};
use tauri_plugin_opener::OpenerExt;
use time::{Date, OffsetDateTime};
use tokio::sync::oneshot;

const CAP: u64 = 4 * 1024 * 1024;
const DAYS: [u32; 5] = [1, 3, 7, 14, 30];
const FAIL: &str = "unavailable";
#[cfg(windows)]
mod performance;
const DETAIL_CAP: u64 = 48 * 1024 * 1024;
const INTERVAL: Duration = Duration::from_secs(5);

type Pids = Arc<Mutex<BTreeMap<u32, &'static str>>>;
#[derive(Clone, Default)]
struct Processes {
    views: Pids,
    jobs: Pids,
}
#[derive(Clone, Default)]
pub struct Logs(Arc<OnceLock<SyncSender<Message>>>, Processes);
pub(crate) struct Job {
    pid: u32,
    role: &'static str,
    start: Instant,
    logs: Logs,
}
impl Drop for Job {
    fn drop(&mut self) {
        self.logs.1.jobs.lock().unwrap().remove(&self.pid);
        self.logs.detail(json!({"event":"process","pid":self.pid,"role":self.role,"phase":"detach","elapsedMs":self.start.elapsed().as_millis()}));
    }
}
enum Message {
    Event(Value),
    Detail(Value),
    Control(
        &'static str,
        Option<(bool, u32, bool)>,
        oneshot::Sender<Reply>,
    ),
}

struct Store {
    dir: PathBuf,
    enabled: bool,
    debug: bool,
    days: u32,
    day: Date,
    error: bool,
}

fn file_name(day: Date) -> String {
    format!("powertoys-{day}.jsonl")
}
fn log_date(name: &str) -> Option<Date> {
    let base = name.strip_prefix("perf-").unwrap_or(name);
    let value = base.strip_prefix("powertoys-")?.strip_suffix(".jsonl")?;
    let mut parts = value.split('-');
    let date = Date::from_calendar_date(
        parts.next()?.parse().ok()?,
        parts.next()?.parse::<u8>().ok()?.try_into().ok()?,
        parts.next()?.parse().ok()?,
    )
    .ok()?;
    (file_name(date) == base).then_some(date)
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
            debug: config["enabled"] == true && config["debug"] == true,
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
    fn write(&self, data: Value, now: OffsetDateTime) -> io::Result<()> {
        self.record(data, now, false)
    }
    fn record(&self, mut data: Value, now: OffsetDateTime, detailed: bool) -> io::Result<()> {
        if !self.enabled || (detailed && !self.debug) {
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
        let name = file_name(now.date());
        let (path, cap) = if detailed {
            (self.dir.join(format!("perf-{name}")), DETAIL_CAP)
        } else {
            (self.dir.join(name), CAP)
        };
        if path.is_symlink() {
            return Err(io::Error::other("link"));
        }
        let mut file = OpenOptions::new().create(true).append(true).open(path)?;
        if file.metadata()?.len() + line.len() as u64 > cap {
            return Err(io::Error::other("daily log limit"));
        }
        file.write_all(line.as_bytes())
    }
    fn control(&mut self, action: &str, settings: Option<(bool, u32, bool)>) -> Reply {
        match action {
            "set" => {
                let (enabled, days, debug) = settings
                    .filter(|(_, days, _)| DAYS.contains(days))
                    .ok_or("invalid")?;
                let debug = enabled && debug;
                fs::create_dir_all(&self.dir).map_err(|_| FAIL)?;
                let tmp = self.dir.join("settings.tmp");
                if tmp.is_symlink() {
                    return Err(FAIL.into());
                }
                fs::write(
                    &tmp,
                    json!({"enabled":enabled,"days":days,"debug":debug}).to_string(),
                )
                .and_then(|_| fs::rename(&tmp, self.dir.join("settings.json")))
                .map_err(|_| FAIL)?;
                self.enabled = enabled;
                self.debug = debug;
                self.days = days;
                self.error = self.prune(false).is_err()
                    || self
                        .write(
                            json!({"event":"enabled","days":days,"debug":debug}),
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
        Ok(json!({"enabled":self.enabled,"days":self.days,"debug":self.debug,"error":self.error}))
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
    start_at(app, dir);
}
fn start_at(app: &tauri::AppHandle, dir: PathBuf) {
    let (tx, rx) = mpsc::sync_channel(256);
    let processes = app.state::<Gateway>().logs.1.clone();
    #[cfg(windows)]
    performance::watch(app, processes.clone());
    // The HTTP and rendering paths never wait on filesystem operations.
    if std::thread::Builder::new()
        .name("diagnostics".into())
        .spawn(move || {
            let mut store = Store::load(dir, OffsetDateTime::now_utc().date());
            let _ = store.write(
                json!({"event":"start","debug":store.debug,"os":std::env::consts::OS,"arch":std::env::consts::ARCH}),
                OffsetDateTime::now_utc(),
            );
            #[cfg(windows)]
            let mut sampler = None;
            let mut deadline = Instant::now();
            loop {
                // A busy event queue must not starve the periodic sample.
                #[cfg(windows)]
                if store.debug {
                    if Instant::now() >= deadline {
                        let active = sampler.get_or_insert_with(performance::Sampler::new);
                        let sample = active.sample(&processes);
                        if store.record(sample, OffsetDateTime::now_utc(), true).is_err() {
                            store.error = true;
                        }
                        deadline = Instant::now() + active.interval();
                    }
                } else {
                    sampler = None;
                    deadline = Instant::now();
                }
                let wait = if cfg!(windows) && store.debug {
                    deadline.saturating_duration_since(Instant::now())
                } else {
                    Duration::from_secs(600)
                };
                let message = rx.recv_timeout(wait);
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
                    Ok(Message::Detail(data)) => {
                        if store.record(data, now, true).is_err() {
                            store.error = true;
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
    pub(crate) fn track(&self, pid: u32, role: &'static str) -> Job {
        self.1.jobs.lock().unwrap().insert(pid, role);
        self.detail(json!({"event":"process","pid":pid,"role":role,"phase":"attach"}));
        Job {
            pid,
            role,
            start: Instant::now(),
            logs: self.clone(),
        }
    }
    pub(crate) fn mcp(&self, tool: &'static str, elapsed: Option<u128>, ok: Option<bool>) {
        self.detail(json!({"event":"mcp","tool":tool,"ms":elapsed,"ok":ok}));
    }
    fn detail(&self, data: Value) {
        if let Some(tx) = self.0.get() {
            let _ = tx.try_send(Message::Detail(data));
        }
    }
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
    debug: Option<bool>,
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
        .try_send(Message::Control(
            op,
            enabled
                .zip(days)
                .map(|(on, days)| (on, days, debug.unwrap_or(false))),
            tx,
        ))
        .map_err(|_| FAIL)?;
    rx.await.map_err(|_| FAIL)?
}
#[tauri::command]
pub fn diagnostics_view(
    api: State<'_, Gateway>,
    view: String,
    mode: String,
    stats: [u32; 6],
    graphics: [u32; 6],
) {
    if !matches!(
        view.as_str(),
        "login"
            | "settings"
            | "overview"
            | "roomsWorld"
            | "room"
            | "replay"
            | "invasion"
            | "conflicts"
            | "territories"
            | "quotes"
            | "market"
            | "trade"
            | "terminal"
            | "chat"
            | "docs"
            | "mcp"
            | "console"
            | "other"
    ) || !matches!(mode.as_str(), "standard" | "performance" | "quality")
    {
        return;
    }
    let [focused, hidden, canvases, heap, total, age] = stats;
    let [rooms, buffers, textures, texture_px, tiles, tile_px] = graphics;
    api.logs.detail(
        json!({"event":"view","view":view,"rendering":mode,"focused":focused!=0,"hidden":hidden!=0,
        "roomRenderers":rooms,"roomBufferPixels":buffers,"roomTextures":textures,
        "roomTexturePixels":texture_px,"worldTiles":tiles,"worldTilePixels":tile_px,
        "canvases":canvases,"heapUsedKiB":heap,"heapTotalKiB":total,"uptimeMs":age}),
    );
}

#[tauri::command]
pub fn diagnostics_sample(api: State<'_, Gateway>, metrics: [u32; 14]) {
    let [elapsed, width, height, dpr, draws, mean, max, tasks, blocked, errors, calls, failed, frames, buffer] =
        metrics;
    api.logs.event(json!({"event":"ui","elapsedMs":elapsed,"width":width,"height":height,"pixelRatio":dpr as f64/100.,
        "mapDraws":draws,"mapMeanMs":mean as f64/100.,"mapMaxMs":max as f64/100.,"longTasks":tasks,
        "roomFrames":frames,"roomMaxBufferPx":buffer,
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
        assert!(store.control("set", Some((true, 0, false))).is_err());
        store.control("set", Some((true, 7, false))).unwrap();
        let today = dir.join(file_name(now.date()));
        let before = dir.join(file_name(now.date() - time::Duration::days(3)));
        let unrelated = dir.join("powertoys-2026-13-09.jsonl");
        fs::write(&before, "yesterday").unwrap();
        fs::write(&unrelated, "untouched").unwrap();
        assert!(Store::load(dir.clone(), now.date()).enabled);
        assert!(before.exists());
        store.control("set", Some((true, 3, false))).unwrap();
        assert!(!before.exists());
        fs::File::create(&today).unwrap().set_len(CAP).unwrap();
        assert!(store.write(json!({"event":"test"}), now).is_err());
        assert_eq!(fs::metadata(&today).unwrap().len(), CAP);
        store.control("set", Some((false, 7, false))).unwrap();
        store.control("clear", None).unwrap();
        store.write(json!({"event":"off"}), now).unwrap();
        assert!(!today.exists());
        assert!(unrelated.exists());
        assert!(!Store::load(dir.clone(), now.date()).enabled);
        fs::remove_dir_all(dir).unwrap();
    }
    #[test]
    fn debug_opt_in_persistence_and_expiry() {
        let now = OffsetDateTime::now_utc();
        let dir =
            std::env::temp_dir().join(format!("powertoys-levels-{}", now.unix_timestamp_nanos()));
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("settings.json"), r#"{"enabled":true,"days":3}"#).unwrap();
        let mut store = Store::load(dir.clone(), now.date());
        assert!(store.enabled && !store.debug);
        let path = dir.join(format!("perf-{}", file_name(now.date())));
        let detail = json!({"event":"resources"});
        store.record(detail.clone(), now, true).unwrap();
        assert!(!path.exists());
        store.control("set", Some((true, 3, true))).unwrap();
        let mut store = Store::load(dir.clone(), now.date());
        assert!(store.debug);
        store.record(detail.clone(), now, true).unwrap();
        let len = fs::metadata(&path).unwrap().len();
        assert!(len > 0);
        let old = dir.join(format!(
            "perf-{}",
            file_name(now.date() - time::Duration::days(2))
        ));
        fs::write(&old, "old").unwrap();
        store.control("set", Some((true, 1, false))).unwrap();
        assert!(!old.exists());
        store.record(detail, now, true).unwrap();
        assert_eq!(fs::metadata(&path).unwrap().len(), len);
        store.control("set", Some((false, 1, true))).unwrap();
        assert!(!store.debug);
        store.control("clear", None).unwrap();
        assert!(!path.exists());
        fs::remove_dir_all(dir).unwrap();
    }
    #[cfg(windows)]
    #[test]
    #[ignore = "requires a Windows WebView2 session"]
    fn webview_resource_log() {
        use tauri::{WebviewUrl, WebviewWindowBuilder};
        let mut context = tauri::generate_context!();
        context.config_mut().app.windows.clear();
        let dir = std::env::temp_dir().join(format!(
            "powertoys-resources-{}",
            OffsetDateTime::now_utc().unix_timestamp_nanos()
        ));
        let log = dir.join("test-logs");
        let profile = dir.join("webview");
        let location = log.clone();
        let app = tauri::Builder::default()
            .any_thread()
            .manage(Gateway::new())
            .setup(move |app| {
                let win = WebviewWindowBuilder::new(
                    app,
                    "main",
                    WebviewUrl::External("about:blank".parse()?),
                )
                .data_directory(profile)
                .focused(false)
                .position(-4000., 0.)
                .skip_taskbar(true)
                .build()?;
                start_at(app.handle(), location);
                tauri::async_runtime::spawn(async move {
                    let app = win.app_handle();
                    let api = || app.state::<Gateway>();
                    let success = diagnostics(
                        app.clone(),
                        api(),
                        "set".into(),
                        Some(true),
                        Some(true),
                        Some(7),
                    )
                    .await
                    .is_ok();
                    diagnostics_view(
                        api(),
                        "private-text".into(),
                        "quality".into(),
                        [1; 6],
                        [2; 6],
                    );
                    diagnostics_view(api(), "room".into(), "quality".into(), [1; 6], [2; 6]);
                    tokio::time::sleep(Duration::from_secs(2)).await;
                    let sampled = performance::check_renderer(&api().logs.1);
                    let _ = win.hide();
                    tokio::time::sleep(Duration::from_secs(5)).await;
                    let stopped = diagnostics(
                        app.clone(),
                        api(),
                        "set".into(),
                        Some(false),
                        Some(false),
                        Some(7),
                    )
                    .await
                    .is_ok();
                    app.exit(i32::from(!(success && stopped && sampled)));
                });
                Ok(())
            })
            .build(context)
            .unwrap();
        assert_eq!(app.run_return(|_, _| {}), 0);
        let records: Vec<Value> = fs::read_dir(&log)
            .unwrap()
            .flatten()
            .filter(|e| e.file_name().to_string_lossy().starts_with("perf-"))
            .flat_map(|e| {
                fs::read_to_string(e.path())
                    .unwrap()
                    .lines()
                    .map(|s| serde_json::from_str(s).unwrap())
                    .collect::<Vec<_>>()
            })
            .collect();
        let views: Vec<_> = records.iter().filter(|s| s["event"] == "view").collect();
        assert_eq!(views.len(), 1);
        assert_eq!(views[0]["roomTexturePixels"], 2);
        assert_eq!(views[0]["worldTiles"], 2);
        let samples: Vec<_> = records
            .iter()
            .filter(|s| s["event"] == "resources")
            .collect();
        assert!(samples.len() >= 2);
        let sample = samples.last().unwrap();
        eprintln!("resource sample {sample}");
        let rows = sample["processes"].as_array().unwrap();
        for role in ["desktop", "browser", "gpu", "renderer"] {
            let row = rows.iter().find(|r| r["role"] == role).unwrap();
            assert!(row["workingSetMiB"].is_number() && row["cpuMs"].is_number());
        }
        // WebView2 can retain its temporary profile briefly after the window closes.
        for _ in 0..30 {
            if fs::remove_dir_all(&dir).is_ok() {
                break;
            }
            std::thread::sleep(Duration::from_millis(100));
        }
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
