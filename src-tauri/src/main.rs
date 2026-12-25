#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod decorations;
mod desktop;
mod diagnostics;
mod docs;
mod fonts;
mod live;
mod mcp;
#[cfg(windows)]
mod placement;
mod replay;
mod resize;
mod room_actions;
mod scripts;
mod simulation;
mod startup;
mod trading;
mod traffic;
mod updates;
mod vault;
use reqwest::{redirect::Policy, Client};
use serde_json::{json, Value};
use std::time::Duration;
use tauri::State;
use tauri_plugin_opener::OpenerExt;
use tokio::sync::Mutex;
use tokio::time::Instant;
use vault::Secret;

type Reply = Result<Value, String>;

#[derive(Default)]
struct Session {
    id: u64,
    token: Secret,
    profile: Value,
    verified: bool,
    remember: bool,
    inbox: Option<(Instant, Value)>,
}

fn save_account(target: &str, token: &str, profile: &Value) -> Result<(), String> {
    let identity = json!({"id":profile["id"],"name":profile["name"]});
    vault::save(target, token, &identity.to_string())
}

struct Gateway {
    client: Client,
    credential: String,
    #[cfg(test)]
    profile_stub: Option<fn(&str) -> Reply>,
    session: Mutex<Session>,
    simulation: Mutex<Option<simulation::Run>>,
    trades: trading::Desk,
    gate: traffic::Gate,
    stream: live::Subscription,
    logs: diagnostics::Logs,
    verify: Mutex<()>,
    polling: Mutex<()>,
}

impl Gateway {
    fn new() -> Self {
        Self {
            credential: vault::TARGET.into(),
            #[cfg(test)]
            profile_stub: None,
            client: Client::builder()
                .redirect(Policy::none())
                .retry(reqwest::retry::never())
                .timeout(Duration::from_secs(25))
                .build()
                .expect("HTTP client"),
            session: Mutex::new(Session::default()),
            simulation: Mutex::new(None),
            trades: trading::Desk::default(),
            gate: traffic::Gate::new(),
            stream: live::Subscription::default(),
            logs: diagnostics::Logs::default(),
            verify: Mutex::new(()),
            polling: Mutex::new(()),
        }
    }

    async fn request(&self, token: &str, path: &str, payload: Option<Value>) -> Reply {
        self.request_scoped(token, path, payload, None, false).await
    }
    async fn request_scoped(
        &self,
        token: &str,
        path: &str,
        payload: Option<Value>,
        owner: Option<u64>,
        urgent: bool,
    ) -> Reply {
        #[cfg(test)]
        if let Some(stub) = self.profile_stub {
            assert_eq!(path, "auth/me");
            return stub(token);
        }
        let endpoint = path.split('?').next().unwrap_or(path);
        let attempt = || self.attempt(token, path, endpoint, payload.as_ref(), owner);
        let mut result = attempt().await;
        if let Err(error) = &result {
            if traffic::may_retry(endpoint, payload.is_some(), urgent, error) {
                let mut byte = [0u8];
                let _ = getrandom::fill(&mut byte);
                tokio::time::sleep(Duration::from_millis(900 + 3 * u64::from(byte[0]))).await;
                result = attempt().await;
            }
        }
        result.map_err(|error| {
            if error == "transient" {
                "unavailable".into()
            } else {
                error
            }
        })
    }

    async fn attempt(
        &self,
        token: &str,
        path: &str,
        endpoint: &str,
        payload: Option<&Value>,
        owner: Option<u64>,
    ) -> Reply {
        let _slot = self.gate.enter(endpoint).await?;
        if let Some(id) = owner {
            if self.session.lock().await.id != id {
                return Err("denied".into());
            }
        }
        let url = format!("https://screeps.com/api/{path}");
        let req = match payload {
            Some(body) => self.client.post(url).json(body),
            None => self.client.get(url),
        };
        let started = Instant::now();
        let res = req.header("X-Token", token).send().await.map_err(|_| {
            self.logs
                .http(endpoint, 0, started.elapsed().as_millis(), None);
            "network"
        })?;
        let number = |name: &str| res.headers().get(name)?.to_str().ok()?.parse::<u64>().ok();
        let balance = number("x-ratelimit-remaining");
        self.logs.http(
            endpoint,
            res.status().as_u16(),
            started.elapsed().as_millis(),
            balance,
        );
        let reset = number("x-ratelimit-reset");
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap_or_default()
            .as_secs();
        if res.status().as_u16() == 429 || balance == Some(0) {
            let seconds = traffic::cooldown(number("retry-after"), reset, now);
            self.gate.block(endpoint, seconds).await;
            if res.status().as_u16() == 429 {
                return Err("limited".into());
            }
        }
        if !res.status().is_success() {
            return Err(match res.status().as_u16() {
                401 | 403 => "denied",
                502..=504 => "transient",
                _ => "unavailable",
            }
            .into());
        }
        let mut data: Value = res.json().await.map_err(|_| "unavailable")?;
        if data["ok"] != 1 {
            return Err(match data["error"].as_str() {
                Some("user not found" | "invalid respondent" | "user not exist") => "notFound",
                Some("access denied" | "unauthorized" | "invalid token") => "denied",
                Some("name exists") => "roomNameTaken",
                Some("invalid location" | "invalid room" | "invalid params")
                    if endpoint.starts_with("game/create-") =>
                {
                    "roomSpot"
                }
                Some(
                    "RCL not enough"
                    | "not a controller owner"
                    | "too many"
                    | "flags limit exceeded",
                ) => "roomLimit",
                _ => "unavailable",
            }
            .into());
        }
        if endpoint == "user/find" {
            let user = &data["user"];
            if !user["_id"].as_str().is_some_and(player_id) || !user["username"].is_string() {
                return Err("notFound".into());
            }
            return Ok(json!({"id":user["_id"],"name":user["username"],"badge":user["badge"]}));
        }
        if matches!(endpoint, "game/market/orders" | "game/market/stats") {
            data["quota"] = json!({"remaining":balance,"reset":reset});
        }
        if path == "auth/me" {
            if !data["_id"].is_string() || !data["username"].is_string() {
                return Err("denied".into());
            }
            data = public_profile(&data);
        }
        Ok(data)
    }
}

fn public_profile(data: &Value) -> Value {
    let stock = |key: &str| data["resources"][key].as_u64().unwrap_or(0);
    let owns = |product: u64| {
        data["steam"]["ownership"]
            .as_array()
            .is_some_and(|list| list.iter().any(|id| id == product))
    };
    json!({"id":data["_id"],"name":data["username"],"gcl":data["gcl"],
        "cpu":data["cpu"],"credits":data["money"],"power":data["power"],"badge":data["badge"],
        "cpuUnlock":stock("cpuUnlock"),"pixel":stock("pixel"),"accessKey":stock("accessKey"),
        "unlimitedKeys":data["unlimitedAccessKeys"]==true || owns(4507040)})
}

fn rank_path(arg: &Value) -> Result<String, String> {
    let mode = arg["mode"].as_str().ok_or("invalid")?;
    let season = arg["season"].as_str().ok_or("invalid")?;
    let username = arg["username"].as_str().ok_or("invalid")?;
    if !matches!(mode, "world" | "power")
        || season.len() != 7
        || !season.bytes().enumerate().all(|(i, c)| {
            if i == 4 {
                c == b'-'
            } else {
                c.is_ascii_digit()
            }
        })
        || !(1..=64).contains(&username.len())
        || username.chars().any(char::is_control)
    {
        return Err("invalid".into());
    }
    let mut url = reqwest::Url::parse("https://screeps.com/api/leaderboard/find").unwrap();
    url.query_pairs_mut()
        .append_pair("mode", mode)
        .append_pair("season", season)
        .append_pair("username", username);
    Ok(format!("leaderboard/find?{}", url.query().unwrap()))
}

fn room(input: &str) -> bool {
    let Some(rest) = input.strip_prefix(['E', 'W']) else {
        return false;
    };
    let Some((x, y)) = rest.split_once(['N', 'S']) else {
        return false;
    };
    [x, y]
        .iter()
        .all(|s| (1..=3).contains(&s.len()) && s.bytes().all(|b| b.is_ascii_digit()))
}

fn player_id(id: &str) -> bool {
    id.len() == 24 && id.bytes().all(|c| c.is_ascii_hexdigit())
}
fn message_body(peer: &str, text: &str) -> Reply {
    if !player_id(peer) || text.trim().is_empty() || text.encode_utf16().count() > 102400 {
        return Err("invalid".into());
    }
    Ok(json!({"respondent":peer,"text":text}))
}

fn shard_name(shard: &str) -> bool {
    shard
        .strip_prefix("shard")
        .is_some_and(|s| (1..=3).contains(&s.len()) && s.bytes().all(|c| c.is_ascii_digit()))
}

// Never accept an arbitrary endpoint, HTTP method, or request body from the view.
fn route(kind: &str, shard: &str, arg: &Value) -> Result<(String, Option<Value>), String> {
    if !shard_name(shard) {
        return Err("invalid".into());
    }
    let text = arg.as_str().unwrap_or_default();
    let path = match kind {
        "me" => "auth/me".into(),
        "seasons" => "leaderboard/seasons".into(),
        "rank" => rank_path(arg)?,
        "inbox" => "user/messages/index".into(),
        "thread" if player_id(text) => format!("user/messages/list?respondent={text}"),
        "findPlayer" if (1..=64).contains(&text.len()) && !text.chars().any(char::is_control) => {
            let mut url = reqwest::Url::parse("https://screeps.com/api/user/find").unwrap();
            url.query_pairs_mut().append_pair("username", text);
            format!("user/find?{}", url.query().unwrap())
        }
        "playerRooms" if player_id(text) => format!("user/rooms?id={text}"),
        "shards" => "game/shards/info".into(),
        "world" => format!("game/world-size?shard={shard}"),
        "time" => format!("game/time?shard={shard}"),
        "overview" => format!("user/overview?interval=180&statName=energyHarvested&shard={shard}"),
        "objects" if room(text) => format!("game/room-objects?shard={shard}&room={text}"),
        "decorations" if room(text) => format!("game/room-decorations?shard={shard}&room={text}"),
        "history" if room(text) => {
            format!("game/room-overview?shard={shard}&room={text}&interval=180")
        }
        "terrain" if room(text) => format!("game/room-terrain?shard={shard}&room={text}&encoded=1"),
        "flagName" => {
            return Ok((
                format!("game/gen-unique-flag-name?shard={shard}"),
                Some(json!({"shard":shard})),
            ))
        }
        "spawnName" => {
            return Ok((
                format!("game/gen-unique-object-name?shard={shard}"),
                Some(json!({"shard":shard,"type":"spawn"})),
            ))
        }
        "recent" => format!("experimental/pvp?interval=45000&shard={shard}"),
        "map" | "activity" | "mapTerrain" | "mapMinerals" | "mapNodes" => {
            let (names, metric) = if kind != "activity" {
                (arg, "pvpDamage")
            } else {
                let metric = arg["metric"].as_str().ok_or("invalid")?;
                if !matches!(
                    metric,
                    "energyControl"
                        | "energyHarvested"
                        | "energyConstruction"
                        | "energyCreeps"
                        | "creepsProduced"
                        | "creepsLost"
                        | "powerProcessed"
                ) {
                    return Err("invalid".into());
                }
                (&arg["rooms"], metric)
            };
            let rooms = names.as_array().ok_or("invalid")?;
            if rooms.is_empty()
                || rooms.len() > 2500
                || !rooms.iter().all(|x| x.as_str().is_some_and(room))
            {
                return Err("invalid".into());
            }
            if kind == "mapTerrain" {
                return Ok((
                    format!("game/rooms?encoded=true&shard={shard}"),
                    Some(json!({"rooms": rooms})),
                ));
            }
            let stat = match kind {
                "mapMinerals" => "minerals0".into(),
                "mapNodes" => "terminal0".into(),
                _ => format!("{metric}180"),
            };
            return Ok((
                "game/map-stats".into(),
                Some(json!({
                    "rooms": rooms, "shard": shard, "statName": stat
                })),
            ));
        }
        "ledger" => {
            let page = arg.as_u64().filter(|p| *p <= 5000).ok_or("invalid")?;
            format!("user/money-history?page={page}")
        }
        "catalog" => format!("game/market/orders-index?shard={shard}"),
        "orderbook" | "price"
            if (1..=48).contains(&text.len())
                && text.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'_') =>
        {
            let endpoint = if kind == "price" { "stats" } else { "orders" };
            format!("game/market/{endpoint}?shard={shard}&resourceType={text}")
        }
        _ => return Err("invalid".into()),
    };
    Ok((path, None))
}

async fn sign_in(api: &Gateway, token: Secret, remember: bool, restoring: bool) -> Reply {
    if token.is_empty() || token.len() > 2048 || !token.bytes().all(|b| b.is_ascii_graphic()) {
        return Err("denied".into());
    }
    let profile = api.request(&token, "auth/me", None).await?;
    let mut session = api.session.lock().await;
    #[cfg(not(test))]
    mcp::check_owner(&profile["id"], remember)?;
    if remember {
        save_account(&api.credential, &token, &profile)?;
    } else if !restoring {
        vault::erase(&api.credential)?;
    }
    api.stream.reset();
    *session = Session {
        id: session.id + 1,
        token,
        remember,
        profile: profile.clone(),
        verified: true,
        inbox: None,
    };
    let id = session.id;
    drop(session);
    api.simulation.lock().await.take();
    Ok(json!({"session":id,"profile":profile,"remember":remember}))
}

#[tauri::command]
async fn login(token: String, remember: bool, api: State<'_, Gateway>) -> Reply {
    sign_in(&api, Secret::new(token), remember, false).await
}

#[tauri::command]
async fn restore(api: State<'_, Gateway>) -> Reply {
    resume(&api).await
}

async fn resume(api: &Gateway) -> Reply {
    let Some((token, identity)) = vault::load(&api.credential)? else {
        return Ok(Value::Null);
    };
    // A local session can show its own snapshots offline. Authenticate again before
    // the first network read. Legacy entries are upgraded on successful sign-in.
    if let Ok(meta) = serde_json::from_str::<Value>(&identity) {
        if let (Some(id), Some(name)) = (meta["id"].as_str(), meta["name"].as_str()) {
            if !id.is_empty() && id.bytes().all(|b| b.is_ascii_alphanumeric()) && !name.is_empty() {
                let mut session = api.session.lock().await;
                let profile = json!({"id":id,"name":name});
                #[cfg(not(test))]
                mcp::check_owner(&profile["id"], true)?;
                api.stream.reset();
                *session = Session {
                    id: session.id + 1,
                    token,
                    profile: profile.clone(),
                    verified: false,
                    inbox: None,
                    remember: true,
                };
                let id = session.id;
                drop(session);
                api.simulation.lock().await.take();
                return Ok(json!({"session":id,"profile":profile,"remember":true}));
            }
        }
    }
    sign_in(api, token, true, true).await
}

#[tauri::command]
async fn remember_login(
    session: u64,
    enabled: bool,
    api: State<'_, Gateway>,
) -> Result<(), String> {
    set_persistence(&api, session, enabled).await
}

async fn set_persistence(api: &Gateway, session: u64, enabled: bool) -> Result<(), String> {
    let mut session_data = api.session.lock().await;
    if session_data.id != session || session_data.token.is_empty() {
        return Err("denied".into());
    }
    if enabled {
        save_account(&api.credential, &session_data.token, &session_data.profile)
    } else {
        #[cfg(not(test))]
        mcp::revoke()?;
        vault::erase(&api.credential)
    }?;
    session_data.remember = enabled;
    Ok(())
}

#[tauri::command]
async fn logout(api: State<'_, Gateway>) -> Result<(), String> {
    disconnect(&api).await
}

async fn disconnect(api: &Gateway) -> Result<(), String> {
    let mut session = api.session.lock().await;
    #[cfg(not(test))]
    mcp::revoke()?;
    vault::erase(&api.credential)?;
    api.stream.reset();
    *session = Session {
        id: session.id + 1,
        ..Default::default()
    };
    drop(session);
    api.simulation.lock().await.take();
    Ok(())
}

// Reduce each map batch before crossing the WebView bridge. A room may have
// multiple contributors, and its controller may belong to none of them.
fn activity_totals(data: &Value, arg: &Value) -> Reply {
    let key = format!("{}180", arg["metric"].as_str().ok_or("invalid")?);
    let mut totals = std::collections::BTreeMap::<&str, f64>::new();
    for name in arg["rooms"].as_array().ok_or("invalid")? {
        let room = &data["stats"][name.as_str().ok_or("invalid")?];
        let stats = room.as_object().ok_or("incomplete")?;
        let Some(entries) = stats.get(&key) else {
            continue;
        };
        if entries.is_null() {
            continue;
        }
        for row in entries.as_array().ok_or("incomplete")? {
            if matches!(row["user"].as_u64(), Some(2 | 3)) {
                continue;
            }
            let id = row["user"].as_str().ok_or("incomplete")?;
            if matches!(id, "2" | "3") {
                continue;
            }
            let value = row["value"]
                .as_f64()
                .filter(|v| *v >= 0.)
                .ok_or("incomplete")?;
            *totals.entry(id).or_default() += value;
        }
    }
    Ok(Value::Array(
        totals
            .into_iter()
            .map(|(id, total)| json!([id, data["users"][id]["username"], total]))
            .collect(),
    ))
}

// Only the dashboard and terminal picker use this projection. The trading
// gateway always checks the full authoritative object before submission.
fn room_view(mut result: Value) -> Reply {
    let rows = result["objects"].as_array_mut().ok_or("incomplete")?;
    for row in rows.iter_mut() {
        let object = row.as_object_mut().ok_or("incomplete")?;
        let inventory = matches!(
            object.get("type").and_then(Value::as_str),
            Some("storage" | "terminal" | "lab" | "powerSpawn")
        );
        object.retain(|key, _| match key.as_str() {
            "type" | "user" | "x" | "y" | "level" | "reservation" | "progress"
            | "structureType" | "mineralType" | "hits" | "energy" | "energyCapacity" => true,
            "store" | "storeCapacity" | "off" | "cooldownTime" => inventory,
            _ => false,
        });
    }
    result
        .as_object_mut()
        .unwrap()
        .retain(|key, _| key == "objects");
    Ok(result)
}

#[tauri::command]
async fn read(
    session: u64,
    kind: String,
    shard: String,
    arg: Value,
    api: State<'_, Gateway>,
) -> Reply {
    if kind == "replay" {
        return replay::read(&api, session, &shard, &arg).await;
    }
    if kind == "decorationTexture" {
        return decorations::texture(&api, session, &arg).await;
    }
    let (path, body) = route(&kind, &shard, &arg)?;
    if kind == "inbox" {
        return inbox(&api, session, arg == true).await;
    }
    let response = session_request(&api, session, &path, body, false).await?;
    if kind == "objects" {
        room_view(response)
    } else if kind == "activity" {
        activity_totals(&response, &arg)
    } else {
        Ok(response)
    }
}

#[tauri::command]
async fn send_message(api: State<'_, Gateway>, session: u64, peer: String, text: String) -> Reply {
    let body = message_body(&peer, &text)?;
    let sent = session_request(&api, session, "user/messages/send", Some(body), true).await?;
    let mut current = api.session.lock().await;
    if session == current.id {
        current.inbox = None;
    }
    Ok(sent)
}

// The tray and the chat page poll the same inbox. Only retain a short-lived
// result inside this login. Manual refresh can always request a new index.
async fn inbox(api: &Gateway, session: u64, force: bool) -> Reply {
    let _poll = api.polling.lock().await;
    {
        let current = api.session.lock().await;
        if session != current.id || current.token.is_empty() {
            return Err("denied".into());
        }
        if let Some((at, data)) = &current.inbox {
            if !force && at.elapsed() < Duration::from_secs(20) {
                return Ok(data.clone());
            }
        }
    }
    let data = session_request(api, session, "user/messages/index", None, false).await?;
    let mut current = api.session.lock().await;
    if session != current.id {
        return Err("denied".into());
    }
    current.inbox = Some((Instant::now(), data.clone()));
    Ok(data)
}

async fn session_request(
    api: &Gateway,
    session: u64,
    path: &str,
    body: Option<Value>,
    sending: bool,
) -> Reply {
    let token = {
        let _verify = api.verify.lock().await;
        let mut current = api.session.lock().await;
        if session != current.id || current.token.is_empty() {
            return Err("denied".into());
        }
        if !current.verified {
            let token = current.token.clone();
            drop(current);
            let fresh = api
                .request_scoped(&token, "auth/me", None, Some(session), false)
                .await?;
            current = api.session.lock().await;
            if current.id != session || fresh["id"] != current.profile["id"] {
                return Err("denied".into());
            }
            current.verified = true;
            if path == "auth/me" {
                return Ok(fresh);
            }
        }
        if sending
            && body
                .as_ref()
                .is_some_and(|b| b["respondent"] == current.profile["id"])
        {
            return Err("invalid".into());
        }
        current.token.clone()
    };
    let result = api
        .request_scoped(&token, path, body, Some(session), sending)
        .await?;
    if api.session.lock().await.id != session {
        return Err("denied".into());
    }
    Ok(result)
}

fn permitted_link(url: &str) -> bool {
    if updates::permitted(url) || docs::permitted(url) {
        return true;
    }
    let Some(path) = url.strip_prefix("https://screeps.com/a/#!/") else {
        return false;
    };
    if path == "account/auth-tokens" {
        return true;
    }
    let Some((kind, tail)) = path.split_once('/') else {
        return false;
    };
    let Some((shard, target)) = tail.split_once('/') else {
        return false;
    };
    let Some(n) = shard.strip_prefix("shard") else {
        return false;
    };
    if !(1..=3).contains(&n.len()) || !n.bytes().all(|b| b.is_ascii_digit()) {
        return false;
    }
    match kind {
        "room" => room(target),
        "history" => target.split_once("?t=").is_some_and(|(name, tick)| {
            room(name)
                && tick.bytes().all(|n| n.is_ascii_digit())
                && tick.parse::<u64>().is_ok_and(|t| t > 0)
        }),
        _ => false,
    }
}

#[tauri::command]
fn visit(app: tauri::AppHandle, url: String) -> Result<(), String> {
    if !permitted_link(&url) {
        return Err("invalid".into());
    }
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|_| "browser".into())
}

fn main() {
    if std::env::args().nth(1).as_deref() == Some("--room-simulation") {
        simulation::child();
        return;
    }
    if mcp::command_line() {
        return;
    }
    tauri::Builder::default()
        .plugin(
            tauri_plugin_opener::Builder::new()
                .open_js_links_on_click(false)
                .build(),
        )
        .plugin(tauri_plugin_notification::init())
        .manage(desktop::Desktop::default())
        .manage(resize::Gesture::default())
        .on_window_event(desktop::window_event)
        .manage(Gateway::new())
        .setup(|app| {
            diagnostics::start(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            diagnostics::diagnostics,
            diagnostics::diagnostics_sample,
            diagnostics::diagnostics_view,
            startup::startup,
            startup::show_main,
            mcp::mcp_control,
            mcp::mcp_listen,
            fonts::installed_fonts,
            login,
            restore,
            remember_login,
            logout,
            read,
            send_message,
            room_actions::room_place,
            room_actions::room_remove,
            live::live_open,
            live::live_close,
            live::live_rooms,
            live::console_run,
            live::memory_read,
            live::memory_edit,
            scripts::script_branches,
            simulation::simulate,
            scripts::script_read,
            scripts::script_save,
            live::rate_window,
            live::rate_success,
            live::rate_remaining,
            trading::trade_preview,
            trading::trade_submit,
            updates::check_update,
            docs::api_reference,
            desktop::desktop_options,
            desktop::test_notification,
            resize::touch_resize,
            visit
        ])
        .run(tauri::generate_context!())
        .expect("Desktop unavailable");
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn compact_room_payload_preserves_stock_and_removes_histories() {
        let data = room_view(json!({"users":{"private":"unused"},"objects":[
            {"type":"terminal","store":{"energy":200},"storeCapacity":300000,"cooldownTime":45,"actionLog":[]},
            {"type":"creep","user":"demo","body":[],"name":"demo","store":{"energy":100}},
            {"type":"controller","reservation":{"user":"demo"},"level":6}
        ]})).unwrap();
        assert!(data.get("users").is_none());
        let rows = &data["objects"];
        assert_eq!(rows[0]["store"]["energy"], 200);
        assert_eq!(rows[0]["cooldownTime"], 45);
        assert_eq!(rows[1], json!({"type":"creep","user":"demo"}));
        assert_eq!(rows[2]["reservation"]["user"], "demo");
        assert!(room_view(json!({})).is_err());
    }

    #[test]
    fn profile_and_ranks() {
        let p = public_profile(
            &json!({"resources":{"pixel":24,"accessKey":5},"credits":0,"money":108.123,"email":"private"}),
        );
        assert_eq!(p["credits"], 108.123);
        assert_eq!(p["pixel"], 24);
        assert_eq!(p["cpuUnlock"], 0);
        assert_eq!(p["accessKey"], 5);
        assert!(p.get("email").is_none());
        assert_eq!(
            rank_path(&json!({"mode":"world","username":"A&B","season":"2026-01"})).unwrap(),
            "leaderboard/find?mode=world&season=2026-01&username=A%26B"
        );
        assert!(rank_path(&json!({"mode":"power","username":"A","season":"k&x=abc"})).is_err());
    }

    #[test]
    fn chat_routes_are_scoped() {
        let id = "abcdef0123456789abcdef01";
        assert_eq!(
            route("inbox", "shard0", &Value::Null).unwrap().0,
            "user/messages/index"
        );
        assert_eq!(
            route("thread", "shard2", &json!(id)).unwrap().0,
            format!("user/messages/list?respondent={id}")
        );
        assert!(route("thread", "shard2", &json!("bad&other=1")).is_err());
        assert_eq!(
            route("findPlayer", "shard2", &json!("A&B")).unwrap().0,
            "user/find?username=A%26B"
        );
        assert!(route("send_message", "shard2", &json!("bad")).is_err());
        assert_eq!(
            message_body(id, "**hi**").unwrap(),
            json!({"respondent":id,"text":"**hi**"})
        );
        assert!(message_body(id, "  ").is_err());
        assert!(message_body(id, &"🐈".repeat(51201)).is_err());
        assert!(message_body("unknown", "text").is_err());
    }
    #[cfg(windows)]
    #[test]
    fn session_survives_restart_and_honors_opt_out() {
        let _store = vault::TEST_STORE.lock().unwrap_or_else(|e| e.into_inner());
        let now = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let target = format!(
            "{}/session-test-{}-{now}",
            vault::TARGET,
            std::process::id()
        );
        let fresh = || Gateway {
            credential: target.clone(),
            profile_stub: Some(|s| match s {
                "synthetic" => Ok(json!({"id":"sample","name":"Sample"})),
                _ => Err("denied".into()),
            }),
            ..Gateway::new()
        };
        let token = || Secret::new("synthetic".into());
        tauri::async_runtime::block_on(async {
            let one = fresh();
            assert_eq!(resume(&one).await.unwrap(), Value::Null);
            sign_in(&one, token(), true, false).await.unwrap();
            assert!(sign_in(&one, Secret::new("bad".into()), true, false)
                .await
                .is_err());
            drop(one);

            let mut two = fresh();
            two.profile_stub = Some(|_| Err("network".into()));
            let offline = resume(&two).await.unwrap();
            assert_eq!(offline["profile"]["name"], "Sample");
            assert!(!two.session.lock().await.verified);
            vault::save(&target, "synthetic", "Screeps PowerToys").unwrap();
            assert_eq!(resume(&two).await.unwrap_err(), "network");
            let three = fresh();
            let account = resume(&three).await.unwrap();
            assert_eq!(account["remember"], true);
            assert_eq!(account["profile"]["id"], "sample");
            assert!(!account.to_string().contains("synthetic"));
            let id = account["session"].as_u64().unwrap();
            assert!(set_persistence(&three, id + 1, false).await.is_err());
            set_persistence(&three, id, false).await.unwrap();
            assert_eq!(resume(&fresh()).await.unwrap(), Value::Null);
            set_persistence(&three, id, true).await.unwrap();
            let four = fresh();
            assert!(resume(&four).await.unwrap().is_object());
            disconnect(&four).await.unwrap();
            assert!(set_persistence(&four, id, true).await.is_err());
            assert_eq!(resume(&fresh()).await.unwrap(), Value::Null);
            sign_in(&three, token(), true, false).await.unwrap();
            sign_in(&three, token(), false, false).await.unwrap();
            assert_eq!(resume(&fresh()).await.unwrap(), Value::Null);
        });
    }

    #[test]
    fn links_are_exact() {
        for url in [
            "https://screeps.com/a/#!/account/auth-tokens",
            "https://screeps.com/a/#!/room/shard2/E3N9",
            "https://screeps.com/a/#!/history/shard1/W1N9?t=12345",
        ] {
            assert!(permitted_link(url));
        }
        for url in [
            "https://screeps.com.example.net/a/#!/account/auth-tokens",
            "https://screeps.com/a/#!/account/auth-tokens?token=123",
            "https://screeps.com/a/#!/history/shard1/W1N9?t=12345&x=1",
            "https://screeps.com/a/#!/room/shard2/W1S1/../",
            "http://screeps.com/a/#!/room/shard1/W1N9",
        ] {
            assert!(!permitted_link(url));
        }
    }

    #[test]
    fn world_map_batches_are_bounded_and_use_only_known_stats() {
        let rooms = json!(["E0S0", "W1N1"]);
        let (url, payload) = route("mapTerrain", "shard2", &rooms).unwrap();
        assert_eq!(url, "game/rooms?encoded=true&shard=shard2");
        assert_eq!(payload.unwrap(), json!({"rooms": rooms}));
        for (kind, field) in [
            ("mapNodes", "terminal0"),
            ("mapMinerals", "minerals0"),
            ("map", "pvpDamage180"),
        ] {
            let (url, payload) = route(kind, "shard2", &rooms).unwrap();
            assert_eq!(url, "game/map-stats");
            assert_eq!(
                payload.unwrap(),
                json!({"rooms": rooms, "shard":"shard2", "statName":field})
            );
        }
        for kind in ["mapTerrain", "mapMinerals", "mapNodes"] {
            assert!(route(kind, "shard2", &json!([])).is_err());
            assert!(route(kind, "shard2", &json!(vec!["W0S0"; 2501])).is_err());
            assert!(route(kind, "shard2", &json!(["W1N1/foo"])).is_err());
            assert!(route(kind, "../", &rooms).is_err());
        }
    }

    #[test]
    fn activity_by_contributor() {
        let arg = json!({"rooms":["W1N1","W2N1","W3N1"],"metric":"energyHarvested"});
        let (_, body) = route("activity", "shard2", &arg).unwrap();
        assert_eq!(body.unwrap()["statName"], "energyHarvested180");
        for invalid in [
            json!({"rooms":["W1N1"],"metric":"other"}),
            json!({"rooms":["bad"],"metric":"energyHarvested"}),
        ] {
            assert!(route("activity", "shard2", &invalid).is_err());
        }
        let mut data = json!({"stats":{
            "W1N1":{"own":{"user":"alice"},"energyHarvested180":[{"user":"alice","value":10},{"user":"bob","value":5}]},
            "W2N1":{"energyHarvested180":[{"user":"bob","value":7},{"user":"2","value":42}]},
            "W3N1":{}
        },"users":{"alice":{"username":"Alice"}}});
        assert_eq!(
            activity_totals(&data, &arg).unwrap(),
            json!([["alice", "Alice", 10.0], ["bob", null, 12.0]])
        );
        data["stats"]["W2N1"] = Value::Null;
        assert!(activity_totals(&data, &arg).is_err());
    }

    #[test]
    fn scoped_routes() {
        assert!(route("orderbook", "shard2", &json!("X&user=bad")).is_err());
        assert_eq!(
            route("orderbook", "shard2", &json!("oxidant")).unwrap().0,
            "game/market/orders?shard=shard2&resourceType=oxidant"
        );
        assert_eq!(
            route("catalog", "shard2", &Value::Null).unwrap().0,
            "game/market/orders-index?shard=shard2"
        );
        assert!(route("map", "shard1", &json!(["W0N1", "E32S30"])).is_ok());
        assert!(route("map", "shard1", &json!(["W0N1", "../"])).is_err());
        assert!(route("production", "shard2", &Value::Null).is_err());
        assert!(route("price", "shard2", &json!("x&token=1")).is_err());
        assert!(route("history", "shard3", &json!("E0N0"))
            .unwrap()
            .0
            .contains("shard3"));
        assert!(route("overview", "shard1&room=foo", &Value::Null).is_err());
        assert!(route("memory", "shard1", &Value::Null).is_err());
        assert!(route("deploy", "shard1", &Value::Null).is_err());
    }
    #[test]
    #[ignore = "opt-in official API smoke test"]
    fn official_profile() {
        let token = std::env::var("SCREEPS_TEST_TOKEN").expect("test token");
        tauri::async_runtime::block_on(async {
            let gateway = Gateway::new();
            let user = gateway.request(&token, "auth/me", None).await.unwrap();
            assert!(user["id"].is_string() && user.get("token").is_none());
            let info = gateway
                .request(&token, "game/shards/info", None)
                .await
                .unwrap();
            assert!(info["shards"].is_array());
        });
    }
}
