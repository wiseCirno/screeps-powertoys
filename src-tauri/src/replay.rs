//! Public room archives use a separate, token-free endpoint and gzip or plain JSON.
use super::{room, shard_name, traffic, Gateway, Reply};
use flate2::read::GzDecoder;
use serde_json::Value;
use std::{io::Read, time::Instant};

const ENDPOINT: &str = "room-history";
const LIMIT: usize = 12 * 1024 * 1024;

fn target<'a>(shard: &str, arg: &'a Value) -> Result<(&'a str, u64), &'static str> {
    let name = arg["room"].as_str().ok_or("invalid")?;
    let tick = arg["tick"].as_u64().ok_or("invalid")?;
    if !shard_name(shard) || !room(name) || !(1..=9_007_199_254_740_991).contains(&tick) {
        return Err("invalid");
    }
    Ok((name, tick))
}

fn decode(data: &[u8], name: &str, tick: u64) -> Reply {
    let mut plain = Vec::new();
    let bytes = if data.starts_with(&[0x1f, 0x8b]) {
        GzDecoder::new(data)
            .take(LIMIT as u64 + 1)
            .read_to_end(&mut plain)
            .map_err(|_| "incomplete")?;
        &plain[..]
    } else {
        data
    };
    if bytes.len() > LIMIT {
        return Err("incomplete".into());
    }
    let chunk: Value = serde_json::from_slice(bytes).map_err(|_| "incomplete")?;
    let base = tick - tick % 100;
    if chunk["room"] != name
        || chunk["base"] != base
        || !chunk["ticks"][base.to_string()].is_object()
        || !chunk["ticks"][tick.to_string()].is_object()
    {
        return Err("incomplete".into());
    }
    Ok(chunk)
}

pub(super) async fn read(api: &Gateway, session: u64, shard: &str, arg: &Value) -> Reply {
    let (name, tick) = target(shard, arg)?;
    let _slot = api.gate.enter(ENDPOINT).await?;
    {
        let current = api.session.lock().await;
        if current.id != session || current.token.is_empty() {
            return Err("denied".into());
        }
    }
    let base = tick - tick % 100;
    let url = format!("https://screeps.com/room-history/{shard}/{name}/{base}.json");
    let start = Instant::now();
    let response = api.client.get(url).send().await;
    let status = response.as_ref().map_or(0, |r| r.status().as_u16());
    api.logs
        .http(ENDPOINT, status, start.elapsed().as_millis(), None);
    let mut res = response.map_err(|_| "network")?;
    if status == 429 {
        let retry = res
            .headers()
            .get("retry-after")
            .and_then(|h| h.to_str().ok()?.parse().ok());
        api.gate
            .block(ENDPOINT, traffic::cooldown(retry, None, 0))
            .await;
        return Err("limited".into());
    }
    if status != 200 {
        return Err("unavailable".into());
    }
    let mut data = Vec::new();
    while let Some(bytes) = res.chunk().await.map_err(|_| "network")? {
        if data.len() + bytes.len() > LIMIT {
            return Err("incomplete".into());
        }
        data.extend_from_slice(&bytes);
    }
    let archive = decode(&data, name, tick)?;
    if api.session.lock().await.id != session {
        return Err("denied".into());
    }
    Ok(archive)
}

#[cfg(test)]
mod tests {
    use super::*;
    use flate2::{write::GzEncoder, Compression};
    use serde_json::json;
    use std::io::Write;

    #[test]
    fn archive_request_is_bounded_to_one_room_and_tick() {
        let arg = json!({"room":"W1N2","tick":123});
        assert_eq!(target("shard2", &arg), Ok(("W1N2", 123)));
        assert!(target("shard2/..", &arg).is_err());
        assert!(target("shard2", &json!({"room":"E1S0/..","tick":123})).is_err());
        for tick in [json!(-1), json!(0), json!(1.5), json!("1"), json!(u64::MAX)] {
            assert!(target("shard2", &json!({"room":"W1N2","tick":tick})).is_err());
        }
    }

    #[test]
    fn archives_require_the_requested_room_block_and_tick() {
        let raw = br#"{"room":"E3S1","base":100,"ticks":{"100":{},"101":{}}}"#;
        let mut encoder = GzEncoder::new(Vec::new(), Compression::fast());
        encoder.write_all(raw).unwrap();
        let gzip = encoder.finish().unwrap();
        assert_eq!(
            decode(raw, "E3S1", 101).unwrap(),
            decode(&gzip, "E3S1", 101).unwrap()
        );
        assert!(decode(raw, "E3S1", 102).is_err());
        assert!(decode(raw, "W3S1", 101).is_err());
        assert!(decode(raw, "E3S1", 201).is_err());
        assert!(decode(&gzip[..9], "E3S1", 100).is_err());
    }

    #[test]
    #[ignore = "opt-in public room history smoke test"]
    fn public_history() {
        tauri::async_runtime::block_on(async {
            let api = Gateway::new();
            let now: Value = api
                .client
                .get("https://screeps.com/api/game/time?shard=shard2")
                .send()
                .await
                .unwrap()
                .json()
                .await
                .unwrap();
            let tick = now["time"].as_u64().unwrap() - 600;
            api.session.lock().await.token = super::super::Secret::new("synthetic".into());
            let arg = json!({"room":"W1N1","tick":tick});
            let chunk = read(&api, 0, "shard2", &arg).await.unwrap();
            assert!(chunk["ticks"][tick.to_string()].is_object());
        });
    }
}
