//! One foreground connection for the console, a room or a visible map region. Authentication and wire control frames never leave Rust.
use super::{player_id, room, session_request, shard_name, Gateway, Reply, Secret};
use base64::{engine::general_purpose::STANDARD, Engine};
use flate2::read::{GzDecoder, ZlibDecoder};
use futures_util::future::{select, Either};
use futures_util::{SinkExt, StreamExt};
use serde_json::{json, Value};
use std::{
    collections::{BTreeMap, BTreeSet},
    hash::{DefaultHasher, Hash, Hasher},
    io::Read,
    sync::Mutex,
    time::Duration,
};
use tauri::{ipc::Channel, Manager, State};
use tokio::sync::watch as updates;
use tokio::time::timeout;
use tokio_tungstenite::{
    connect_async_with_config,
    tungstenite::{protocol::WebSocketConfig, Error, Message},
};

const LIMIT: usize = 12 * 1024 * 1024;
type ResultT<T> = Result<T, String>;
#[derive(Default)]
pub(super) struct Subscription(Mutex<Option<Stream>>);
type Topics = BTreeSet<String>;
struct Stream {
    session: u64,
    id: u32,
    shard: Option<String>,
    topics: updates::Sender<Topics>,
    task: tauri::async_runtime::JoinHandle<()>,
}
fn map_topics(shard: &str, rooms: &[String]) -> ResultT<Topics> {
    if !shard_name(shard) || rooms.is_empty() || rooms.len() > 640 || rooms.iter().any(|r| !room(r))
    {
        return Err("invalid".into());
    }
    Ok(rooms
        .iter()
        .map(|r| format!("roomMap2:{shard}/{r}"))
        .collect())
}
impl Subscription {
    pub(super) fn reset(&self) {
        if let Some(stream) = self.0.lock().unwrap().take() {
            stream.task.abort();
        }
    }
}
fn unpack(s: &str, gzip: bool) -> Reply {
    let bytes = STANDARD.decode(s).map_err(|_| "incomplete")?;
    let reader: Box<dyn Read> = if gzip {
        Box::new(GzDecoder::new(&bytes[..]))
    } else {
        Box::new(ZlibDecoder::new(&bytes[..]))
    };
    let mut plain = Vec::new();
    reader
        .take(LIMIT as u64 + 1)
        .read_to_end(&mut plain)
        .map_err(|_| "incomplete")?;
    if plain.len() > LIMIT {
        return Err("incomplete".into());
    }
    serde_json::from_slice(&plain).map_err(|_| "incomplete".into())
}

fn topic(user: &str, shard: &str, name: Option<&str>) -> ResultT<String> {
    if !shard_name(shard) || !player_id(user) {
        return Err("invalid".into());
    }
    match name {
        None => Ok(format!("user:{user}/console")),
        Some(r) if room(r) => Ok(format!("room:{shard}/{r}")),
        _ => Err("invalid".into()),
    }
}

fn event(line: &str, keys: &Topics) -> ResultT<Option<Value>> {
    let mut pair: Value = if let Some(data) = line.strip_prefix("gz:") {
        unpack(data, false)?
    } else if line.starts_with('[') {
        serde_json::from_str(line).map_err(|_| "incomplete")?
    } else {
        return Ok(None);
    };
    let channel = pair[0].as_str().unwrap_or_default();
    let Some(key) = keys.get(channel.strip_prefix("err@").unwrap_or(channel)) else {
        return Ok(None);
    };
    if channel.starts_with("err@") {
        return Err(if pair[1].as_str().unwrap_or("").contains("limit") {
            "streamLimit"
        } else {
            "denied"
        }
        .into());
    }
    if !pair[1].is_object() {
        return Ok(None);
    }
    let data = pair[1].take();
    if let Some(name) = key
        .strip_prefix("roomMap2:")
        .and_then(|s| s.split_once('/'))
        .map(|(_, r)| r)
    {
        return Ok(Some(json!({"room":name,"objects":data})));
    }
    Ok(Some(data))
}

// Map frames are full replacements. A quiet room often sends the very same
// pixels each tick. Skip that IPC and repaint, never deduplicate room deltas
// or console events. Retain just one fingerprint per subscribed room.
#[derive(Default)]
struct MapFrames(BTreeMap<String, u64>);

impl MapFrames {
    fn changed(&mut self, room: &str, line: &str) -> bool {
        let mut hash = DefaultHasher::new();
        line.hash(&mut hash);
        let value = hash.finish();
        if self.0.get(room) == Some(&value) {
            return false;
        }
        self.0.insert(room.to_owned(), value);
        true
    }

    fn forget(&mut self, topic: &str) {
        if let Some((_, name)) = topic.split_once('/') {
            self.0.remove(name);
        }
    }
}

async fn watch(
    token: Secret,
    keys: updates::Receiver<Topics>,
    out: &Channel<Value>,
) -> ResultT<()> {
    let config = WebSocketConfig::default()
        .max_message_size(Some(LIMIT))
        .max_frame_size(Some(LIMIT));
    let (ws, _) = timeout(
        Duration::from_secs(15),
        connect_async_with_config("wss://screeps.com/socket/websocket", Some(config), false),
    )
    .await
    .map_err(|_| "network")?
    .map_err(|e| match e {
        Error::Http(r) if r.status().as_u16() == 429 => "limited",
        Error::Http(r) if matches!(r.status().as_u16(), 401 | 403) => "denied",
        _ => "network",
    })?;
    subscribe(ws, token, keys, out).await
}

async fn subscribe<S: tokio::io::AsyncRead + tokio::io::AsyncWrite + Unpin>(
    mut ws: tokio_tungstenite::WebSocketStream<S>,
    token: Secret,
    mut keys: updates::Receiver<Topics>,
    out: &Channel<Value>,
) -> ResultT<()> {
    ws.send(Message::text(format!("auth {}", token.as_str())))
        .await
        .map_err(|_| "network")?;
    drop(token);
    let mut ready = false;
    let mut probing = false;
    let mut active = Topics::new();
    let mut frames = MapFrames::default();
    let mut update = false;
    loop {
        if update {
            update = false;
            let next = keys.borrow_and_update().clone();
            for removed in active.difference(&next) {
                frames.forget(removed);
                ws.feed(Message::text(format!("unsubscribe {removed}")))
                    .await
                    .map_err(|_| "network")?;
            }
            for added in next.difference(&active) {
                ws.feed(Message::text(format!("subscribe {added}")))
                    .await
                    .map_err(|_| "network")?;
            }
            ws.flush().await.map_err(|_| "network")?;
            active = next;
        }
        let wait = if ready && !probing { 25 } else { 15 };
        let incoming = timeout(Duration::from_secs(wait), ws.next());
        let result = if ready {
            match select(std::pin::pin!(keys.changed()), std::pin::pin!(incoming)).await {
                Either::Left((Ok(()), _)) => {
                    // changed() marks the value seen. Apply the latest viewport on the next pass.
                    update = true;
                    continue;
                }
                Either::Left((Err(_), _)) => return Err("cancelled".into()),
                Either::Right((frame, _)) => frame,
            }
        } else {
            incoming.await
        };
        let frame = match result {
            Ok(Some(Ok(frame))) => frame,
            Err(_) if ready && !probing => {
                ws.send(Message::Ping(Default::default()))
                    .await
                    .map_err(|_| "network")?;
                probing = true;
                continue;
            }
            _ => return Err("network".into()),
        };
        probing = false;
        match frame {
            Message::Ping(_) => ws.flush().await.map_err(|_| "network")?,
            Message::Close(_) => return Err("network".into()),
            Message::Text(line) => {
                if line.starts_with("auth ") {
                    if line.split_whitespace().nth(1) != Some("ok") {
                        return Err("denied".into());
                    }
                    if !ready {
                        out.send(json!({"state":"connected"}))
                            .map_err(|_| "cancelled")?;
                        ready = true;
                        update = true;
                    }
                } else if ready {
                    if let Some(data) = event(&line, &active)? {
                        if let Some(room) = data.get("room").and_then(Value::as_str) {
                            if active.first().is_some_and(|s| s.starts_with("roomMap2:"))
                                && !frames.changed(room, &line)
                            {
                                continue;
                            }
                        }
                        out.send(json!({"data":data})).map_err(|_| "cancelled")?;
                    }
                }
            }
            _ => (),
        }
    }
}

#[tauri::command]
pub(super) async fn live_open(
    app: tauri::AppHandle,
    api: State<'_, Gateway>,
    session: u64,
    shard: String,
    name: Option<String>,
    rooms: Option<Vec<String>>,
    id: u32,
    events: Channel<Value>,
) -> ResultT<()> {
    let owner = api.session.lock().await;
    if owner.id != session || owner.token.is_empty() {
        return Err("denied".into());
    }
    let initial = if let Some(rooms) = &rooms {
        if name.is_some() {
            return Err("invalid".into());
        }
        map_topics(&shard, rooms)?
    } else {
        Topics::from([topic(
            owner.profile["id"].as_str().ok_or("denied")?,
            &shard,
            name.as_deref(),
        )?])
    };
    let (topics, keys) = updates::channel(initial);
    let token = owner.token.clone();
    let verified = owner.verified;
    let mut slot = api.stream.0.lock().unwrap();
    if let Some(stream) = slot.take() {
        stream.task.abort()
    }
    *slot = Some(Stream {
        session,
        id,
        shard: rooms.map(|_| shard),
        topics,
        task: tauri::async_runtime::spawn(async move {
            if !verified {
                let gateway = app.state::<Gateway>();
                if let Err(error) = session_request(&gateway, session, "auth/me", None, false).await
                {
                    let _ = events.send(json!({"error":error}));
                    return;
                }
            }
            let count = keys.borrow().len();
            app.state::<Gateway>().logs.stream(true, count);
            if let Err(error) = watch(token, keys, &events).await {
                app.state::<Gateway>().logs.stream(false, count);
                let _ = events.send(json!({"error":error}));
            }
        }),
    });
    Ok(())
}
#[tauri::command]
pub(super) fn live_rooms(
    api: State<'_, Gateway>,
    session: u64,
    id: u32,
    rooms: Vec<String>,
) -> ResultT<()> {
    let slot = api.stream.0.lock().unwrap();
    let live = slot
        .as_ref()
        .filter(|s| (s.session, s.id) == (session, id))
        .ok_or("cancelled")?;
    let shard = live.shard.as_deref().ok_or("invalid")?;
    live.topics
        .send(map_topics(shard, &rooms)?)
        .map_err(|_| "cancelled".into())
}
#[tauri::command]
pub(super) fn live_close(api: State<'_, Gateway>, session: u64, id: u32) {
    let mut slot = api.stream.0.lock().unwrap();
    if slot
        .as_ref()
        .is_some_and(|s| (s.session, s.id) == (session, id))
    {
        if let Some(stream) = slot.take() {
            stream.task.abort()
        }
    }
}

#[tauri::command]
pub(super) async fn console_run(
    api: State<'_, Gateway>,
    session: u64,
    shard: String,
    expression: String,
) -> ResultT<()> {
    if !shard_name(&shard) || expression.trim().is_empty() || expression.len() > 65536 {
        return Err("invalid".into());
    }
    session_request(
        &api,
        session,
        "user/console",
        Some(json!({"shard":shard,"expression":expression})),
        true,
    )
    .await?;
    Ok(())
}

pub(super) async fn read_branch(api: &Gateway, session: u64, shard: &str, path: &str) -> Reply {
    if !shard_name(shard) {
        return Err("invalid".into());
    }
    let mut res = session_request(
        api,
        session,
        &format!("user/memory?shard={shard}&path={path}"),
        None,
        false,
    )
    .await?;
    let data = res.get_mut("data").ok_or("incomplete")?.take();
    match data.as_str().and_then(|s| s.strip_prefix("gz:")) {
        Some(s) => unpack(s, true),
        None => Ok(data),
    }
}
#[tauri::command]
pub(super) async fn memory_read(api: State<'_, Gateway>, session: u64, shard: String) -> Reply {
    let data = read_branch(&api, session, &shard, "").await?;
    if !data.is_object() {
        return Err("incomplete".into());
    }
    Ok(data)
}
fn safe_key(k: &str) -> bool {
    !matches!(k, "__proto__" | "constructor" | "prototype")
}
fn branch(keys: &[String]) -> ResultT<usize> {
    if keys.is_empty()
        || keys.len() > 80
        || keys.iter().any(|k| {
            k.is_empty()
                || !safe_key(k)
                || !k
                    .bytes()
                    .all(|b| b.is_ascii_alphanumeric() || matches!(b, b'_' | b'-' | b'.'))
        })
    {
        return Err("invalid".into());
    }
    let path = keys.join(".");
    if path.len() > 1024 {
        return Err("invalid".into());
    }
    Ok(keys
        .iter()
        .position(|key| key.contains('.'))
        .unwrap_or(keys.len()))
}

// The official Memory endpoint splits all dots. A literal dotted key needs a
// checked assignment in the game tick. Both keys and values are JSON data.
fn literal_edit(keys: &[String], before: &Value, value: &Value) -> ResultT<String> {
    let args = json!([keys, before, value]).to_string();
    let encoded = Value::String(args).to_string();
    let body = r#"(function(a){
        var path=a[0], target=Memory;
        for(var i=0;i<path.length;i++){
            var k=path[i];
            if(!target || typeof target!=='object' || !Object.prototype.hasOwnProperty.call(target,k))return 'staleMemory';
            if(i+1===path.length){
                if(!_.isEqual(target[k],a[1]))return 'staleMemory';
                target[k]=a[2];
                return 'OK';
            }
            target=target[k];
        }
    })(JSON.parse("#;
    let expression = format!("{body}{encoded}))");
    if expression.len() > 65536 {
        return Err("invalid".into());
    }
    Ok(expression)
}
fn safe_value(value: &Value) -> bool {
    match value {
        Value::Object(obj) => obj.iter().all(|(k, v)| safe_key(k) && safe_value(v)),
        Value::Array(items) => items.iter().all(safe_value),
        _ => true,
    }
}
// Updating an existing path only. Never replace the root or blindly overwrite a changed subtree.
#[tauri::command]
pub(super) async fn memory_edit(
    api: State<'_, Gateway>,
    session: u64,
    shard: String,
    keys: Vec<String>,
    before: Value,
    value: Value,
) -> ResultT<()> {
    let prefix = branch(&keys)?;
    let path = keys[..prefix].join(".");
    if !safe_value(&value) || !safe_value(&before) || value.to_string().len() > 1024 * 1024 {
        return Err("invalid".into());
    }
    let now = read_branch(&api, session, &shard, &path)
        .await
        .map_err(|err| {
            if err == "incomplete" {
                "staleMemory".to_owned()
            } else {
                err
            }
        })?;
    let mut selected = &now;
    for k in &keys[prefix..] {
        selected = match selected {
            Value::Array(v) => k.parse::<usize>().ok().and_then(|index| v.get(index)),
            Value::Object(v) => v.get(k),
            _ => None,
        }
        .ok_or("staleMemory")?;
    }
    if selected != &before {
        return Err("staleMemory".into());
    }
    if prefix < keys.len() {
        let expression = literal_edit(&keys, &before, &value)?;
        session_request(
            &api,
            session,
            "user/console",
            Some(json!({"shard":shard,"expression":expression})),
            true,
        )
        .await?;
        return Ok(());
    }
    session_request(
        &api,
        session,
        "user/memory",
        Some(json!({"shard":shard,"path":path,"value":value})),
        true,
    )
    .await?;
    Ok(())
}

fn unlock_path(token: &str) -> ResultT<String> {
    let prefix = token
        .get(..8)
        .filter(|p| token.len() > 8 && p.bytes().all(|b| b.is_ascii_hexdigit()))
        .ok_or("invalid")?;
    Ok(format!(
        "https://screeps.com/a/#!/account/auth-tokens/noratelimit?token={prefix}"
    ))
}

#[tauri::command]
pub(super) async fn rate_window(api: State<'_, Gateway>, session: u64) -> ResultT<String> {
    let owner = api.session.lock().await;
    if owner.id != session {
        return Err("denied".into());
    }
    unlock_path(&owner.token)
}

#[tauri::command]
pub(super) async fn rate_remaining(api: State<'_, Gateway>, session: u64) -> ResultT<u64> {
    if api.session.lock().await.id != session {
        return Err("denied".into());
    }
    Ok(api.gate.remaining().await)
}

#[tauri::command]
pub(super) async fn rate_success(api: State<'_, Gateway>, session: u64) -> ResultT<()> {
    let owner = api.session.lock().await;
    if owner.id != session || owner.token.is_empty() {
        return Err("denied".into());
    }
    api.gate.resume().await;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn local_wire_never_forwards_auth_or_unrelated_events() {
        use std::sync::Arc;
        use tokio_tungstenite::{tungstenite::protocol::Role, WebSocketStream};
        tauri::async_runtime::block_on(async {
            let (left, right) = tokio::io::duplex(16384);
            let client = WebSocketStream::from_raw_socket(left, Role::Client, None).await;
            let mut server = WebSocketStream::from_raw_socket(right, Role::Server, None).await;
            let (_keep, key) = updates::channel(Topics::from(["user:example/console".to_owned()]));
            let replies = Arc::new(Mutex::new(Vec::new()));
            let received = replies.clone();
            let events = Channel::new(move |body| {
                let tauri::ipc::InvokeResponseBody::Json(text) = body else {
                    panic!("expected JSON")
                };
                received
                    .lock()
                    .unwrap()
                    .push(serde_json::from_str::<Value>(&text).unwrap());
                Ok(())
            });
            let job = tokio::spawn(async move {
                subscribe(client, Secret::new("dummy".into()), key, &events).await
            });
            assert_eq!(
                server.next().await.unwrap().unwrap(),
                Message::text("auth dummy")
            );
            server.send(Message::text("protocol 14")).await.unwrap();
            server
                .send(Message::text("auth ok synthetic-secret"))
                .await
                .unwrap();
            assert_eq!(
                server.next().await.unwrap().unwrap(),
                Message::text("subscribe user:example/console")
            );
            server
                .send(Message::text(
                    r#"["user:other/console",{"error":"private"}]"#,
                ))
                .await
                .unwrap();
            server
                .send(Message::text(
                    r#"["user:example/console",{"messages":{"log":["OK"]}}]"#,
                ))
                .await
                .unwrap();
            server.close(None).await.unwrap();
            assert_eq!(job.await.unwrap().unwrap_err(), "network");
            assert_eq!(
                *replies.lock().unwrap(),
                vec![
                    json!({"state":"connected"}),
                    json!({"data":{"messages":{"log":["OK"]}}})
                ]
            );
        });
    }

    #[test]
    fn panning_only_changes_moved_map_topics() {
        use tokio_tungstenite::{tungstenite::protocol::Role, WebSocketStream};
        tauri::async_runtime::block_on(async {
            let (left, right) = tokio::io::duplex(16384);
            let client = WebSocketStream::from_raw_socket(left, Role::Client, None).await;
            let mut server = WebSocketStream::from_raw_socket(right, Role::Server, None).await;
            let keys =
                |a: &str, b: &str| map_topics("shard2", &[a.to_owned(), b.to_owned()]).unwrap();
            let (tx, rx) = updates::channel(keys("E0S0", "E1S0"));
            let events = Channel::new(|_| Ok(()));
            let job = tokio::spawn(async move {
                subscribe(client, Secret::new("dummy".into()), rx, &events).await
            });
            timeout(Duration::from_secs(3), async {
                assert_eq!(
                    server.next().await.unwrap().unwrap(),
                    Message::text("auth dummy")
                );
                server.send(Message::text("auth ok")).await.unwrap();
                for key in ["E0S0", "E1S0"] {
                    assert_eq!(
                        server.next().await.unwrap().unwrap(),
                        Message::text(format!("subscribe roomMap2:shard2/{key}"))
                    );
                }
                tx.send(keys("E1S0", "E2S0")).unwrap();
                assert_eq!(
                    server.next().await.unwrap().unwrap(),
                    Message::text("unsubscribe roomMap2:shard2/E0S0")
                );
                assert_eq!(
                    server.next().await.unwrap().unwrap(),
                    Message::text("subscribe roomMap2:shard2/E2S0")
                );
                server.close(None).await.unwrap();
                assert_eq!(job.await.unwrap().unwrap_err(), "network");
            })
            .await
            .unwrap();
        });
    }

    #[test]
    fn only_duplicate_map_frames_are_skipped_until_unsubscribe() {
        let mut frames = MapFrames::default();
        let tick = r#"{"player":[[10,20]]}"#;
        assert!(frames.changed("E1N2", tick));
        assert!(!frames.changed("E1N2", tick));
        assert!(frames.changed("W1N2", tick));
        assert!(frames.changed("E1N2", r#"{"player":[[11,20]]}"#));
        assert!(frames.changed("E1N2", "{}"));
        assert!(!frames.changed("E1N2", "{}"));
        frames.forget("roomMap2:shard2/E1N2");
        assert!(frames.changed("E1N2", "{}"));
        assert!(!frames.changed("W1N2", tick));
    }

    #[test]
    fn map_frames_are_scoped_to_the_requested_rooms() {
        let keys = map_topics("shard2", &["E0N0".into()]).unwrap();
        assert!(map_topics("shard2", &["E0N0\nsubscribe user:x/console".into()]).is_err());
        assert!(map_topics("shard2", &vec!["W1S1".into(); 641]).is_err());
        assert_eq!(
            event(r#"["roomMap2:shard2/E0N0",{"s":[[1,2]]}]"#, &keys).unwrap(),
            Some(json!({"room":"E0N0","objects":{"s":[[1,2]]}}))
        );
        assert_eq!(
            event(r#"["roomMap2:shard1/E0N0",{}]"#, &keys).unwrap(),
            None
        );
        assert_eq!(
            event(r#"["user:example/console",{}]"#, &keys).unwrap(),
            None
        );
    }

    #[test]
    fn topics_and_frames_are_scoped() {
        let event = |line: &str, key: &str| super::event(line, &Topics::from([key.to_owned()]));
        let user = "0123456789abcdef01234567";
        assert_eq!(
            topic(user, "shard2", Some("W1N2")).unwrap(),
            "room:shard2/W1N2"
        );
        assert!(topic(user, "shard2", Some("W1N2\nsubscribe room:E2S2")).is_err());
        assert!(topic("", "shard2", None).is_err());
        assert_eq!(event("auth ok private", "user:a/console").unwrap(), None);
        assert_eq!(
            event(r#"["room:shard2/W1N2",{"gameTime":2}]"#, "room:shard2/W1N2").unwrap(),
            Some(json!({"gameTime":2}))
        );
        assert_eq!(
            event(r#"["user:b/console",{"error":"x"}]"#, "user:a/console").unwrap(),
            None
        );
        assert_eq!(
            event(
                r#"["err@room:shard2/W1N2","subscribe limit reached"]"#,
                "room:shard2/W1N2"
            )
            .unwrap_err(),
            "streamLimit"
        );
    }
    #[test]
    fn bounded_memory_and_rate_links() {
        use std::io::Write;
        let mut enc = flate2::write::GzEncoder::new(vec![], flate2::Compression::default());
        enc.write_all(br#"{"a":true}"#).unwrap();
        assert_eq!(
            unpack(&STANDARD.encode(enc.finish().unwrap()), true).unwrap(),
            json!({"a":true})
        );
        assert!(branch(&[]).is_err());
        for bad in ["__proto__", "x'", "constructor", "\\", "??", ""] {
            assert!(branch(&[bad.into()]).is_err());
        }
        assert!(!safe_value(&json!({"x":[{"__proto__":true}]})));
        assert_eq!(
            branch(&["creeps".into(), "h-1".into(), "0".into()]).unwrap(),
            3
        );
        let path = vec!["creeps".into(), "Worker.1".into(), "role".into()];
        assert_eq!(branch(&path).unwrap(), 1);
        let payload = json!("\\\"; } /*");
        let script = literal_edit(&path, &json!(false), &payload).unwrap();
        let quoted = script
            .split_once("})(JSON.parse(")
            .unwrap()
            .1
            .strip_suffix("))")
            .unwrap();
        let arg: String = serde_json::from_str(quoted).unwrap();
        assert_eq!(
            serde_json::from_str::<Value>(&arg).unwrap(),
            json!([path, false, payload])
        );
        assert!(literal_edit(&[], &Value::Null, &json!("a".repeat(65536))).is_err());
        assert_eq!(
            unlock_path("0123abcd-secret").unwrap(),
            "https://screeps.com/a/#!/account/auth-tokens/noratelimit?token=0123abcd"
        );
        assert!(unlock_path("00000000").is_err());
    }
}
