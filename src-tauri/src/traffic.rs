//! All calls, including tray polling and receipts, share one dispatch clock.
use std::{collections::HashMap, time::Duration};
use tokio::sync::{Mutex, Semaphore, SemaphorePermit};
use tokio::time::{sleep_until, Instant};

pub(super) struct Gate {
    slots: Semaphore,
    next: Mutex<Instant>,
    blocked: Mutex<HashMap<String, Instant>>,
    gap: Duration,
}

impl Gate {
    pub(super) fn new() -> Self {
        Self {
            slots: Semaphore::new(4),
            next: Mutex::new(Instant::now()),
            blocked: Mutex::new(HashMap::new()),
            gap: Duration::from_millis(760),
        }
    }

    async fn check(&self, endpoint: &str) -> Result<(), String> {
        if self
            .blocked
            .lock()
            .await
            .get(endpoint)
            .is_some_and(|t| *t > Instant::now())
        {
            return Err("limited".into());
        }
        Ok(())
    }

    pub(super) async fn enter(&self, endpoint: &str) -> Result<SemaphorePermit<'_>, String> {
        self.check(endpoint).await?;
        let slot = self.slots.acquire().await.map_err(|_| "unavailable")?;
        let mut next = self.next.lock().await;
        self.check(endpoint).await?;
        sleep_until(*next).await;
        // A response may have exhausted this endpoint while we waited in line.
        self.check(endpoint).await?;
        *next = Instant::now() + self.gap;
        Ok(slot)
    }

    pub(super) async fn remaining(&self) -> u64 {
        self.blocked
            .lock()
            .await
            .values()
            .map(|t| t.saturating_duration_since(Instant::now()).as_secs())
            .max()
            .unwrap_or(0)
    }

    // Only resume dispatch after the official page reports success. Keep normal spacing.
    pub(super) async fn resume(&self) {
        self.blocked.lock().await.clear();
    }

    pub(super) async fn block(&self, endpoint: &str, seconds: u64) {
        let deadline = Instant::now() + Duration::from_secs(seconds.clamp(1, 86400));
        self.blocked
            .lock()
            .await
            .entry(endpoint.into())
            .and_modify(|old| *old = (*old).max(deadline))
            .or_insert(deadline);
    }
}

pub(super) fn cooldown(retry: Option<u64>, reset: Option<u64>, now: u64) -> u64 {
    let wait = retry
        .unwrap_or(0)
        .max(reset.unwrap_or(0).saturating_sub(now));
    if wait == 0 {
        60
    } else {
        wait.min(86400)
    }
}

// Only idempotent dashboard requests may retry, once, after a transport failure
// or a transient gateway status. Never replay console, chat or trade traffic.
pub(super) fn may_retry(endpoint: &str, post: bool, urgent: bool, error: &str) -> bool {
    !urgent
        && (!post || matches!(endpoint, "game/map-stats" | "game/rooms"))
        && matches!(error, "network" | "transient")
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cooldown_prefers_server_deadlines() {
        assert_eq!(cooldown(None, None, 80), 60);
        assert_eq!(cooldown(None, Some(89), 80), 9);
        assert_eq!(cooldown(Some(63), Some(90), 80), 63);
        assert_eq!(cooldown(Some(9), Some(600), 80), 520);
    }

    #[test]
    fn cannot_replay_writes_or_bypass_limits() {
        assert!(may_retry("game/map-stats", true, false, "transient"));
        assert!(may_retry("game/rooms", true, false, "network"));
        assert!(may_retry("game/room-objects", false, false, "network"));
        for endpoint in ["user/console", "user/messages/send", "user/code"] {
            assert!(!may_retry(endpoint, true, false, "network"));
        }
        assert!(!may_retry("game/time", false, true, "network"));
        for error in ["limited", "denied", "invalid"] {
            assert!(!may_retry("game/time", false, false, error));
        }
    }

    #[test]
    fn queued_requests_observe_new_limits_without_blocking_other_routes() {
        tokio::runtime::Builder::new_current_thread()
            .enable_time()
            .build()
            .unwrap()
            .block_on(async {
                let gate = Gate {
                    gap: Duration::ZERO,
                    ..Gate::new()
                };
                let all = gate.slots.acquire_many(4).await.unwrap();
                let queued = gate.enter("book");
                let mut queued = std::pin::pin!(queued);
                assert!(tokio::time::timeout(Duration::from_millis(5), &mut queued)
                    .await
                    .is_err());
                gate.block("book", 300).await;
                gate.block("book", 1).await;
                drop(all);
                assert_eq!(queued.await.unwrap_err(), "limited");
                assert!(
                    gate.blocked.lock().await["book"] > Instant::now() + Duration::from_secs(200)
                );
                assert!(gate.enter("time").await.is_ok());
            });
    }
}
