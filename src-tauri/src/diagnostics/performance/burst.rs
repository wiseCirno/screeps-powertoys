//! Short, bounded thread sampling for the busy renderer only. No elevation,
//! stack inspection, arbitrary thread names or process command lines.
use super::{ticks, Handle, Reading};
use serde_json::{json, Value};
use std::{
    collections::BTreeMap,
    mem::size_of,
    ptr::null_mut,
    time::{Duration, Instant},
};
use windows_sys::Win32::{
    Foundation::{LocalFree, FILETIME, HANDLE, INVALID_HANDLE_VALUE},
    System::{Diagnostics::ToolHelp::*, Threading::*},
};

const THRESHOLD: f64 = 10.0;
const BURST: Duration = Duration::from_secs(20);
const COOLDOWN: Duration = Duration::from_secs(300);

#[derive(Default)]
pub(super) struct Capture {
    candidate: Option<(u32, Instant)>,
    active: Option<(u32, Instant)>,
    next: Option<Instant>,
    quiet: u8,
    previous: BTreeMap<u32, Reading>,
}

impl Capture {
    pub(super) fn interval(&self) -> Duration {
        if self.active.is_some() {
            Duration::from_secs(1)
        } else {
            super::super::INTERVAL
        }
    }

    fn transition(
        &mut self,
        now: Instant,
        rows: &BTreeMap<u32, Value>,
    ) -> Option<(u32, &'static str)> {
        if let Some((pid, start)) = self.active {
            let pct = rows
                .get(&pid)
                .filter(|r| r["role"] == "renderer")
                .and_then(|r| r["cpuPct"].as_f64());
            self.quiet = if pct.is_some_and(|p| p < THRESHOLD / 2.) {
                self.quiet + 1
            } else {
                0
            };
            let phase = if pct.is_none() {
                "gone"
            } else if self.quiet >= 3 {
                "recovered"
            } else if now.duration_since(start) >= BURST {
                "limit"
            } else {
                return Some((pid, "sample"));
            };
            self.active = None;
            self.next = Some(now + COOLDOWN);
            return Some((pid, phase));
        }
        if self.next.is_some_and(|next| now < next) {
            return None;
        }
        let old = self.candidate.take();
        let (&pid, _) = rows
            .iter()
            .filter(|(_, r)| {
                r["role"] == "renderer" && r["cpuPct"].as_f64().is_some_and(|p| p >= THRESHOLD)
            })
            .max_by(|(_, a), (_, b)| {
                a["cpuPct"]
                    .as_f64()
                    .partial_cmp(&b["cpuPct"].as_f64())
                    .unwrap()
            })?;
        if !old.is_some_and(|(id, then)| {
            id == pid && now.duration_since(then) <= super::super::INTERVAL * 2
        }) {
            self.candidate = Some((pid, now));
            return None;
        }
        self.quiet = 0;
        self.active = Some((pid, now));
        Some((pid, "start"))
    }

    pub(super) fn poll(
        &mut self,
        now: Instant,
        rows: &BTreeMap<u32, Value>,
        cores: u32,
    ) -> Option<Value> {
        let (pid, phase) = self.transition(now, rows)?;
        let mut report = json!({"phase":phase,"pid":pid});
        if phase != "gone" {
            if let Some((readings, groups, missed)) = threads(pid, &self.previous, cores) {
                self.previous = readings;
                report["groups"] = groups;
                report["missed"] = json!(missed);
            } else {
                self.previous.clear();
                report["unavailable"] = json!(true);
            }
        }
        if self.active.is_none() {
            self.previous.clear();
        }
        Some(report)
    }
}

fn group(label: &str) -> &'static str {
    match label {
        "CrRendererMain" => "main",
        "Compositor" => "compositor",
        "ThreadPoolForegroundWorker" => "foreground",
        "ThreadPoolBackgroundWorker" => "background",
        "Chrome_ChildIOThread" => "io",
        _ => "other",
    }
}

fn label(h: HANDLE) -> &'static str {
    let mut p = null_mut();
    // GetThreadDescription returns a LocalAlloc string. Never persist the raw label.
    unsafe {
        if GetThreadDescription(h, &mut p) < 0 || p.is_null() {
            return "other";
        }
        let kind = group(&windows::core::PCWSTR(p).to_string().unwrap_or_default());
        LocalFree(p.cast());
        kind
    }
}

fn read_thread(pid: u32, tid: u32) -> Option<(&'static str, Reading)> {
    unsafe {
        let raw = OpenThread(THREAD_QUERY_LIMITED_INFORMATION, 0, tid);
        if raw.is_null() {
            return None;
        }
        let h = Handle(raw);
        // A thread can die and its ID be reused after the ToolHelp snapshot.
        if GetProcessIdOfThread(h.0) != pid {
            return None;
        }
        let [mut birth, mut exit, mut kernel, mut user] = [FILETIME::default(); 4];
        if GetThreadTimes(h.0, &mut birth, &mut exit, &mut kernel, &mut user) == 0 {
            return None;
        }
        Some((
            label(h.0),
            Reading {
                birth: ticks(birth),
                cpu: ticks(kernel) + ticks(user),
                time: Instant::now(),
            },
        ))
    }
}

fn threads(
    pid: u32,
    previous: &BTreeMap<u32, Reading>,
    cores: u32,
) -> Option<(BTreeMap<u32, Reading>, Value, u32)> {
    let mut next = BTreeMap::new();
    let mut missed = 0;
    let mut groups = BTreeMap::<&str, (u32, u32, f64)>::new();
    // ToolHelp enumerates system-wide IDs. Only open threads belonging to this renderer.
    unsafe {
        let raw = CreateToolhelp32Snapshot(TH32CS_SNAPTHREAD, 0);
        if raw == INVALID_HANDLE_VALUE {
            return None;
        }
        let snapshot = Handle(raw);
        let mut entry = THREADENTRY32 {
            dwSize: size_of::<THREADENTRY32>() as u32,
            ..Default::default()
        };
        if Thread32First(snapshot.0, &mut entry) == 0 {
            return None;
        }
        loop {
            if entry.th32OwnerProcessID == pid {
                let tid = entry.th32ThreadID;
                if let Some((kind, reading)) = read_thread(pid, tid) {
                    let g = groups.entry(kind).or_default();
                    g.0 += 1;
                    if let Some(pct) = previous
                        .get(&tid)
                        .and_then(|old| reading.percent(old, cores))
                    {
                        g.1 += 1;
                        g.2 += pct;
                    }
                    next.insert(tid, reading);
                } else {
                    missed += 1;
                }
            }
            entry.dwSize = size_of::<THREADENTRY32>() as u32;
            if Thread32Next(snapshot.0, &mut entry) == 0 {
                break;
            }
        }
    }
    let mut data = json!({});
    for (name, (count, measured, pct)) in groups {
        data[name] = json!({"count":count,"measured":measured,"cpuPct":(measured>0).then(|| (pct*100.).round()/100.)});
    }
    Some((next, data, missed))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn short_spikes_pid_changes_and_cooldown() {
        let mut c = Capture::default();
        let t = Instant::now();
        let mut step = |sec, pid, pct| {
            c.transition(
                t + Duration::from_secs(sec),
                &BTreeMap::from([
                    (pid, json!({"role":"renderer","cpuPct":pct})),
                    (9, json!({"role":"mcpSimulation","cpuPct":95})),
                ]),
            )
        };
        assert_eq!(step(0, 1, 55), None);
        assert_eq!(step(5, 1, 1), None);
        assert_eq!(step(10, 1, 11), None);
        assert_eq!(step(15, 2, 13), None);
        assert_eq!(step(20, 2, 10), Some((2, "start")));
        assert_eq!(step(21, 2, 2), Some((2, "sample")));
        assert_eq!(step(22, 2, 2), Some((2, "sample")));
        assert_eq!(step(23, 2, 2), Some((2, "recovered")));
        assert_eq!(step(315, 2, 50), None);
        assert_eq!(step(325, 2, 50), None);
        assert_eq!(step(330, 2, 50), Some((2, "start")));
        assert_eq!(step(350, 2, 50), Some((2, "limit")));
        assert_eq!(step(651, 2, 50), None);
        assert_eq!(step(656, 2, 50), Some((2, "start")));
        assert_eq!(step(657, 3, 50), Some((2, "gone")));
    }
    #[test]
    fn captures_only_known_categories_and_uses_real_deltas() {
        assert_eq!(group("secret-sample"), "other");
        let mut c = Capture::default();
        let pid = std::process::id();
        let rows = BTreeMap::from([(pid, json!({"role":"renderer","cpuPct":42}))]);
        let t = Instant::now();
        assert!(c.poll(t, &rows, 1).is_none());
        let start = c.poll(t + Duration::from_secs(5), &rows, 1).unwrap();
        assert!(start["groups"]["other"]["cpuPct"].is_null());
        assert_eq!(c.interval(), Duration::from_secs(1));
        std::thread::sleep(Duration::from_millis(15));
        let sample = c.poll(t + Duration::from_secs(6), &rows, 1).unwrap();
        assert!(sample["groups"]["other"]["cpuPct"].is_number());
        assert!(!sample.to_string().contains("captures_only"));
        c.poll(t + Duration::from_secs(7), &BTreeMap::new(), 1);
        assert!(c.previous.is_empty());
        assert_eq!(c.interval(), Duration::from_secs(5));
    }
}
