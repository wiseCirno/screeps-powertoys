//! Only fetch named, public images from the Screeps decorations bucket. No game
//! token, redirects, caller-controlled host or general WebView image access.
use super::{Gateway, Reply};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde_json::Value;
use std::time::{Duration, Instant};

const LIMIT: usize = 4 * 1024 * 1024;
const ENDPOINT: &str = "decoration-texture";

fn asset_url(name: &str) -> Result<String, &'static str> {
    let hash = name
        .strip_suffix(".png")
        .or_else(|| name.strip_suffix(".svg"))
        .ok_or("invalid")?;
    if !(24..=64).contains(&hash.len()) || !hash.bytes().all(|c| c.is_ascii_hexdigit()) {
        return Err("invalid");
    }
    Ok(format!(
        "https://s3.amazonaws.com/static.screeps.com/decorations/{name}"
    ))
}

fn valid_header(bytes: &[u8]) -> bool {
    if bytes.len() < 24 || !bytes.starts_with(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR") {
        return false;
    }
    let w = u32::from_be_bytes(bytes[16..20].try_into().unwrap());
    let h = u32::from_be_bytes(bytes[20..24].try_into().unwrap());
    (1..=4096).contains(&w) && (1..=4096).contains(&h) && w * h <= 8_388_608
}

pub(super) async fn texture(api: &Gateway, session: u64, arg: &Value) -> Reply {
    let name = arg.as_str().ok_or("invalid")?;
    let url = asset_url(name)?;
    let _slot = api.gate.enter(ENDPOINT).await?;
    {
        let current = api.session.lock().await;
        if current.id != session || current.token.is_empty() {
            return Err("denied".into());
        }
    }
    let start = Instant::now();
    let mut response = api
        .client
        .get(url)
        .timeout(Duration::from_secs(8))
        .send()
        .await
        .map_err(|_| "network")?;
    api.logs.http(
        ENDPOINT,
        response.status().as_u16(),
        start.elapsed().as_millis(),
        None,
    );
    if !response.status().is_success() || response.content_length().unwrap_or(0) > LIMIT as u64 {
        return Err("unavailable".into());
    }
    let svg = name.ends_with(".svg");
    let limit = if svg { 512 * 1024 } else { LIMIT };
    if svg
        && response
            .headers()
            .get("content-type")
            .and_then(|v| v.to_str().ok())
            .and_then(|v| v.split(';').next())
            != Some("image/svg+xml")
    {
        return Err("unavailable".into());
    }
    let mut bytes = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|_| "network")? {
        if bytes.len() + chunk.len() > limit {
            return Err("unavailable".into());
        }
        bytes.extend_from_slice(&chunk);
    }
    if !svg && !valid_header(&bytes) {
        return Err("unavailable".into());
    }
    Ok(Value::String(STANDARD.encode(bytes)))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_room_metadata_and_fixed_bucket_images() {
        let name = "ab0123456789abcdef0123456789abcd.png";
        assert!(asset_url(name).unwrap().ends_with(name));
        assert!(asset_url(&name.replace(".png", ".svg")).is_ok());
        for invalid in [
            format!("../{name}"),
            format!("https://example.org/{name}"),
            format!("{name}?v=1"),
            name.replace("png", "html"),
        ] {
            assert!(asset_url(&invalid).is_err());
        }
        let route =
            |room| super::super::route("decorations", "shard2", &Value::String(String::from(room)));
        assert_eq!(
            route("E1N2").unwrap(),
            ("game/room-decorations?shard=shard2&room=E1N2".into(), None)
        );
        assert!(route("E1N2&other=1").is_err());
        assert!(!valid_header(b"<svg/>"));
        let mut png = *b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR\0\0\x04\0\0\0\x04\0";
        assert!(valid_header(&png));
        png[16] = 1;
        assert!(!valid_header(&png));
    }
}
