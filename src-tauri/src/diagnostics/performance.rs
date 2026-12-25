//! Counters for this WebView2 environment and explicitly registered local jobs.
//! All PDH and process reads happen on the diagnostics thread, never on the UI thread.
mod burst;
use super::Processes;
use serde_json::{json, Value};
use std::{collections::BTreeMap, mem::size_of, ptr::null_mut, time::Instant};
use tauri::Manager;
use webview2_com::{Microsoft::Web::WebView2::Win32::*, ProcessInfosChangedEventHandler};
use windows::core::Interface;
use windows_sys::Win32::{
    Foundation::{CloseHandle, FILETIME, HANDLE},
    System::{Performance::*, ProcessStatus::*, Threading::*},
};

fn refresh(env: &ICoreWebView2Environment, processes: &Processes) -> windows::core::Result<()> {
    // The COM collection is read on its owning STA. Only plain PID/role pairs cross threads.
    unsafe {
        let list = env.cast::<ICoreWebView2Environment8>()?.GetProcessInfos()?;
        let mut count = 0;
        list.Count(&mut count)?;
        let mut rows = BTreeMap::new();
        for i in 0..count {
            let info = list.GetValueAtIndex(i)?;
            let mut pid = 0;
            let mut kind = COREWEBVIEW2_PROCESS_KIND_BROWSER;
            info.ProcessId(&mut pid)?;
            info.Kind(&mut kind)?;
            let role = match kind {
                COREWEBVIEW2_PROCESS_KIND_BROWSER => "browser",
                COREWEBVIEW2_PROCESS_KIND_GPU => "gpu",
                COREWEBVIEW2_PROCESS_KIND_RENDERER => "renderer",
                COREWEBVIEW2_PROCESS_KIND_UTILITY => "utility",
                _ => "other",
            };
            if pid > 0 {
                rows.insert(pid as u32, role);
            }
        }
        *processes.views.lock().unwrap() = rows;
    }
    Ok(())
}

pub(super) fn watch(app: &tauri::AppHandle, processes: Processes) {
    let Some(main) = app.get_webview_window("main") else {
        return;
    };
    let _ = main.with_webview(move |webview| {
        let env = webview.environment();
        let _ = refresh(&env, &processes);
        if let Ok(v8) = env.cast::<ICoreWebView2Environment8>() {
            let handler = ProcessInfosChangedEventHandler::create(Box::new(move |sender, _| {
                if let Some(env) = sender {
                    let _ = refresh(&env, &processes);
                }
                Ok(())
            }));
            // The handler lives with the environment and holds no reference back to it.
            unsafe {
                let _ = v8.add_ProcessInfosChanged(&handler, &mut 0);
            }
        }
    });
}

#[derive(Default)]
struct Gpu {
    query: PDH_HQUERY,
    dedicated: PDH_HCOUNTER,
    shared: PDH_HCOUNTER,
}
impl Drop for Gpu {
    fn drop(&mut self) {
        if !self.query.is_null() {
            unsafe {
                PdhCloseQuery(self.query);
            }
        }
    }
}
impl Gpu {
    fn open() -> Option<Self> {
        let mut gpu = Self::default();
        unsafe {
            if PdhOpenQueryW(null_mut(), 0, &mut gpu.query) != 0 {
                return None;
            }
            for (counter, name) in [
                (&mut gpu.dedicated, "Dedicated"),
                (&mut gpu.shared, "Shared"),
            ] {
                let path: Vec<u16> = format!(r"\GPU Process Memory(*)\{name} Usage")
                    .encode_utf16()
                    .chain([0])
                    .collect();
                if PdhAddEnglishCounterW(gpu.query, path.as_ptr(), 0, counter) != 0 {
                    return None;
                }
            }
        }
        Some(gpu)
    }
    fn collect(&self, rows: &mut BTreeMap<u32, Value>) {
        unsafe {
            if PdhCollectQueryData(self.query) != 0 {
                return;
            }
            for (counter, key) in [
                (self.dedicated, "dedicatedGpuMiB"),
                (self.shared, "sharedGpuMiB"),
            ] {
                let mut bytes = 0;
                let mut count = 0;
                if PdhGetFormattedCounterArrayW(
                    counter,
                    PDH_FMT_LARGE,
                    &mut bytes,
                    &mut count,
                    null_mut(),
                ) != PDH_MORE_DATA
                    || bytes > 8 * 1024 * 1024
                {
                    continue;
                }
                let mut items = vec![
                    PDH_FMT_COUNTERVALUE_ITEM_W::default();
                    (bytes as usize)
                        .div_ceil(size_of::<PDH_FMT_COUNTERVALUE_ITEM_W>())
                ];
                if PdhGetFormattedCounterArrayW(
                    counter,
                    PDH_FMT_LARGE,
                    &mut bytes,
                    &mut count,
                    items.as_mut_ptr(),
                ) != 0
                {
                    continue;
                }
                // PDH names point into the same allocation, after the aligned item array.
                let mut totals = BTreeMap::<u32, u64>::new();
                for item in items.iter().take(count as usize) {
                    if item.FmtValue.CStatus > 1 || item.szName.is_null() {
                        continue;
                    }
                    let name = windows::core::PCWSTR(item.szName)
                        .to_string()
                        .unwrap_or_default();
                    let Some(pid) = name
                        .strip_prefix("pid_")
                        .and_then(|n| n.split('_').next())
                        .and_then(|s| s.parse().ok())
                    else {
                        continue;
                    };
                    if rows.contains_key(&pid) {
                        *totals.entry(pid).or_default() +=
                            item.FmtValue.Anonymous.largeValue.max(0) as u64;
                    }
                }
                for (pid, bytes) in totals {
                    rows.get_mut(&pid).unwrap()[key] = json!(mib(bytes));
                }
            }
        }
    }
}

struct Handle(HANDLE);
impl Drop for Handle {
    fn drop(&mut self) {
        unsafe {
            CloseHandle(self.0);
        }
    }
}
fn ticks(t: FILETIME) -> u64 {
    (u64::from(t.dwHighDateTime) << 32) | u64::from(t.dwLowDateTime)
}
fn mib(bytes: u64) -> f64 {
    (bytes as f64 / 1048576. * 10.).round() / 10.
}

struct Reading {
    birth: u64,
    cpu: u64,
    time: Instant,
}
impl Reading {
    fn percent(&self, previous: &Self, cores: u32) -> Option<f64> {
        if self.birth != previous.birth || cores == 0 {
            return None;
        }
        let seconds = self
            .time
            .checked_duration_since(previous.time)?
            .as_secs_f64();
        if seconds < 0.001 {
            return None;
        }
        let cpu = self.cpu.checked_sub(previous.cpu)? as f64 / 1e7;
        Some((cpu * 10000. / seconds / f64::from(cores)).round() / 100.)
    }
}

pub(super) struct Sampler {
    capture: burst::Capture,
    gpu: Option<Gpu>,
    previous: BTreeMap<u32, Reading>,
    cores: u32,
    last: Instant,
}
impl Sampler {
    pub(super) fn new() -> Self {
        Self {
            capture: burst::Capture::default(),
            gpu: Gpu::open(),
            previous: BTreeMap::new(),
            cores: unsafe { GetActiveProcessorCount(u16::MAX) }.max(1),
            last: Instant::now(),
        }
    }
    pub(super) fn interval(&self) -> std::time::Duration {
        self.capture.interval()
    }
    pub(super) fn sample(&mut self, processes: &Processes) -> Value {
        let mut pids = processes.views.lock().unwrap().clone();
        pids.extend(processes.jobs.lock().unwrap().iter().map(|(&p, &r)| (p, r)));
        pids.insert(std::process::id(), "desktop");
        let now = Instant::now();
        let interval = now.duration_since(self.last).as_millis();
        self.last = now;
        let mut rows = BTreeMap::new();
        self.previous.retain(|pid, _| pids.contains_key(pid));
        for (pid, role) in pids {
            let mut row = json!({"pid":pid,"role":role});
            if self.process(pid, &mut row).is_none() {
                row["unavailable"] = json!(true);
                self.previous.remove(&pid);
            }
            rows.insert(pid, row);
        }
        if let Some(gpu) = &self.gpu {
            gpu.collect(&mut rows);
        }
        let burst = self.capture.poll(now, &rows, self.cores);
        let mut result = json!({"event":"resources","cores":self.cores,"elapsedMs":interval,
            "sampleMs":now.elapsed().as_millis(),"processes":rows.into_values().collect::<Vec<_>>()});
        if let Some(report) = burst {
            result["burst"] = report;
        }
        result
    }
    fn process(&mut self, pid: u32, row: &mut Value) -> Option<()> {
        unsafe {
            let raw = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
            if raw.is_null() {
                return None;
            }
            let h = Handle(raw);
            let [mut birth, mut exit, mut kernel, mut user] = [FILETIME::default(); 4];
            if GetProcessTimes(h.0, &mut birth, &mut exit, &mut kernel, &mut user) == 0 {
                return None;
            }
            let cpu = ticks(kernel) + ticks(user);
            let reading = Reading {
                birth: ticks(birth),
                cpu,
                time: Instant::now(),
            };
            row["cpuPct"] = json!(self
                .previous
                .get(&pid)
                .and_then(|p| reading.percent(p, self.cores)));
            row["cpuMs"] = json!(cpu / 10000);
            self.previous.insert(pid, reading);
            let mut handles = 0;
            if GetProcessHandleCount(h.0, &mut handles) != 0 {
                row["handles"] = json!(handles);
            }
            let mut mem = PROCESS_MEMORY_COUNTERS_EX2::default();
            let ptr = std::ptr::addr_of_mut!(mem).cast();
            let full =
                K32GetProcessMemoryInfo(h.0, ptr, size_of::<PROCESS_MEMORY_COUNTERS_EX2>() as u32)
                    != 0;
            if full
                || K32GetProcessMemoryInfo(h.0, ptr, size_of::<PROCESS_MEMORY_COUNTERS_EX>() as u32)
                    != 0
            {
                row["workingSetMiB"] = json!(mib(mem.WorkingSetSize as u64));
                row["commitMiB"] = json!(mib(mem.PrivateUsage as u64));
                if full && mem.PrivateWorkingSetSize > 0 {
                    row["privateWsMiB"] = json!(mib(mem.PrivateWorkingSetSize as u64));
                }
            }
            Some(())
        }
    }
}

// Exercise thread access against the test window without generating load.
// Only the trigger readings are synthetic. No synthetic data reaches the log.
#[cfg(test)]
pub(super) fn check_renderer(processes: &Processes) -> bool {
    let renderer = processes
        .views
        .lock()
        .unwrap()
        .iter()
        .find_map(|(&pid, &role)| (role == "renderer").then_some(pid));
    let Some(pid) = renderer else { return false };
    let mut capture = burst::Capture::default();
    let rows = BTreeMap::from([(pid, json!({"role":"renderer","cpuPct":54.73}))]);
    let cores = unsafe { GetActiveProcessorCount(u16::MAX) }.max(1);
    let start = Instant::now();
    let _ = capture.poll(start, &rows, cores);
    let _ = capture.poll(start + super::INTERVAL, &rows, cores);
    std::thread::sleep(std::time::Duration::from_millis(50));
    let Some(data) = capture.poll(start + super::INTERVAL * 2, &rows, cores) else {
        return false;
    };
    eprintln!("WebView2 thread capture {data}");
    data["groups"]["main"]["cpuPct"].is_number()
        && data["groups"]["foreground"]["cpuPct"].is_number()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn normalized_cpu_and_pid_reuse() {
        let start = Instant::now();
        let a = Reading {
            birth: 7,
            cpu: 100,
            time: start,
        };
        let mut b = Reading {
            birth: 7,
            cpu: 10_000_100,
            time: start + std::time::Duration::from_secs(2),
        };
        assert_eq!(b.percent(&a, 4), Some(12.5));
        b.birth = 8;
        assert_eq!(b.percent(&a, 4), None);
    }
    #[test]
    fn local_sampler_reports_only_registered_processes() {
        let mut sampler = Sampler::new();
        let processes = Processes::default();
        let first = sampler.sample(&processes);
        assert_eq!(first["processes"].as_array().unwrap().len(), 1);
        assert!(first["processes"][0]["cpuPct"].is_null());
        std::thread::sleep(std::time::Duration::from_millis(15));
        let data = sampler.sample(&processes);
        let row = &data["processes"][0];
        assert_eq!(row["role"], "desktop");
        assert!(row["cpuPct"].is_number() && row["workingSetMiB"].as_f64().unwrap() > 0.0);
        assert!(row["commitMiB"].is_number() && row["handles"].is_number());
    }
}
