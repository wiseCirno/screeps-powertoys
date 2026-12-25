mod bridge;
mod invasion;
mod protocol;
mod rankings;
use crate::{Gateway, Reply};
use serde_json::{json, Value};
use std::{
    fs,
    path::{Path, PathBuf},
};
use tauri::State;

const FAIL: &str = "cacheError";
fn directory() -> Result<PathBuf, String> {
    Ok(PathBuf::from(std::env::var_os("LOCALAPPDATA").ok_or(FAIL)?)
        .join("io.github.wisecirno.screepsatlas")
        .join("mcp"))
}
fn read(dir: &Path, kind: &str) -> Value {
    let path = dir.join(format!("{kind}.json"));
    if !fs::metadata(&path).is_ok_and(|m| m.len() < 8_000_000) {
        return Value::Null;
    }
    fs::read(path)
        .ok()
        .and_then(|b| serde_json::from_slice(&b).ok())
        .unwrap_or_default()
}
fn access(dir: &Path) -> Value {
    let data = read(dir, "access");
    if data["generation"]
        .as_str()
        .is_some_and(|v| v.len() == 32 && v.bytes().all(|b| b.is_ascii_hexdigit()))
        && data["owner"].is_string()
    {
        data
    } else {
        Value::Null
    }
}
fn write(dir: &Path, kind: &str, value: &Value) -> Result<(), String> {
    let bytes = serde_json::to_vec(value).map_err(|_| FAIL)?;
    if bytes.len() >= 8_000_000 {
        return Err(FAIL.into());
    }
    fs::create_dir_all(dir).map_err(|_| FAIL)?;
    let tmp = dir.join(format!("{kind}-{}.tmp", std::process::id()));
    if fs::write(&tmp, bytes)
        .and_then(|_| fs::rename(&tmp, dir.join(format!("{kind}.json"))))
        .is_err()
    {
        let _ = fs::remove_file(tmp);
        return Err(FAIL.into());
    }
    Ok(())
}
fn clear(dir: &Path) -> Result<(), String> {
    for name in ["access", "overview", "docs", "status", "link", "rankings"] {
        if let Err(e) = fs::remove_file(dir.join(format!("{name}.json"))) {
            if e.kind() != std::io::ErrorKind::NotFound {
                return Err(FAIL.into());
            }
        }
    }
    Ok(())
}
#[cfg(not(test))]
pub fn revoke() -> Result<(), String> {
    bridge::stop();
    clear(&directory()?)
}
#[cfg(not(test))]
pub fn check_owner(id: &Value, remember: bool) -> Result<(), String> {
    let dir = directory()?;
    if dir.exists() && (!remember || access(&dir)["owner"] != *id) {
        bridge::stop();
        clear(&dir)?
    }
    Ok(())
}

fn enable(dir: &Path, id: &Value, shard: &str) -> Result<(), String> {
    let mut random = [0u8; 16];
    getrandom::fill(&mut random).map_err(|_| FAIL)?;
    let hex: String = random.iter().map(|n| format!("{n:02x}")).collect();
    clear(dir)?;
    write(
        dir,
        "access",
        &json!({"generation":hex,"live":false,"owner":id,"shard":shard}),
    )
}

// Only projected fields cross the process boundary. No token, messages, badge or Memory.
fn project(value: &Value, keys: &[&str]) -> Value {
    let mut out = json!({});
    for &k in keys {
        if !value[k].is_array() && !value[k].is_object() {
            out[k] = value[k].clone()
        }
    }
    out
}
fn publish(dir: &Path, auth: &Value, kind: &str, data: &Value) -> Result<(), String> {
    let at = data["at"].as_u64().ok_or("invalid")?;
    let mut snapshot = json!({"generation":auth["generation"],"at":at});
    let mut status = read(dir, "status");
    if status["generation"] != auth["generation"] {
        status = json!({"generation":auth["generation"]})
    }
    if matches!(kind, "overview" | "rankings")
        && (data["account"]["id"] != auth["owner"] || data["shard"] != auth["shard"])
    {
        return Err("denied".into());
    }
    // A manual sync may share an in-flight fetch with the overview or API reader.
    if status[kind]
        .as_u64()
        .is_some_and(|old| old > at || old == at && status["formats"][kind] == 2)
        && dir.join(format!("{kind}.json")).is_file()
    {
        return Ok(());
    }
    if kind == "rankings" {
        snapshot["shard"] = auth["shard"].clone();
        snapshot["tick"] = json!(data["tick"].as_u64());
        for field in ["players", "battles", "rooms"] {
            let rows = data[field].as_array().ok_or("invalid")?;
            snapshot[field] = Value::Array(
                rows.iter()
                    .map(|r| {
                        project(
                            r,
                            &[
                                "rank",
                                "name",
                                "self",
                                "room",
                                "rooms",
                                "reserved",
                                "damage",
                                "last",
                                "topRoom",
                                "share",
                                "player",
                                "level",
                                "pvpRank",
                                "combatRooms",
                            ],
                        )
                    })
                    .collect(),
            );
        }
    } else if kind == "overview" {
        snapshot["account"] = project(
            &data["account"],
            &[
                "name",
                "cpu",
                "credits",
                "power",
                "gcl",
                "pixel",
                "cpuUnlock",
                "accessKey",
                "unlimitedKeys",
                "at",
            ],
        );
        let rooms = data["rooms"].as_array().ok_or("invalid")?;
        snapshot["rooms"] = Value::Array(
            rooms
                .iter()
                .map(|room| {
                    let mut value = project(
                        room,
                        &[
                            "name",
                            "home",
                            "level",
                            "energy",
                            "mineral",
                            "shield",
                            "creeps",
                            "progress",
                            "goal",
                            "powerStock",
                            "powerBuffer",
                            "sites",
                            "spawns",
                            "labs",
                            "factories",
                            "powerSpawns",
                        ],
                    );
                    if let Some(history) = room["history"].as_array() {
                        value["history"] = Value::Array(
                            history
                                .iter()
                                .take(8)
                                .map(|h| {
                                    project(
                                        h,
                                        &[
                                            "end",
                                            "energyControl",
                                            "energyHarvested",
                                            "energyConstruction",
                                            "energyCreeps",
                                            "creepsProduced",
                                            "creepsLost",
                                            "powerProcessed",
                                            "pvpDamage",
                                        ],
                                    )
                                })
                                .collect(),
                        );
                    }
                    if let Some(stock) = room["stock"].as_object() {
                        value["stock"] = json!({});
                        for (key, n) in stock.iter().filter(|(_, v)| v.is_u64()) {
                            value["stock"][key] = n.clone()
                        }
                    }
                    value
                })
                .collect(),
        );
        snapshot["shard"] = auth["shard"].clone();
        snapshot["tick"] = json!(data["tick"].as_u64());
        snapshot["partial"] = json!(data["partial"] == true);
        status["roomCount"] = json!(rooms.len());
    } else {
        let docs = data["items"]
            .as_array()
            .filter(|a| !a.is_empty())
            .ok_or("invalid")?;
        snapshot["items"] = Value::Array(
            docs.iter()
                .map(|d| {
                    project(
                        d,
                        &[
                            "id",
                            "args",
                            "type",
                            "cpu",
                            "cpuLevel",
                            "deprecated",
                            "text",
                        ],
                    )
                })
                .collect(),
        );
        status["entries"] = json!(docs.len());
    }
    status[kind] = json!(at);
    status["formats"][kind] = json!(2);
    write(dir, kind, &snapshot)?;
    write(dir, "status", &status)
}

#[tauri::command]
pub async fn mcp_listen(
    api: State<'_, Gateway>,
    session: u64,
    shard: String,
    channel: tauri::ipc::Channel<Value>,
) -> Reply {
    let state = api.session.lock().await;
    let dir = directory()?;
    let auth = access(&dir);
    if state.id != session
        || !state.remember
        || state.token.is_empty()
        || auth["owner"] != state.profile["id"]
        || auth["live"] != true
        || auth["shard"] != shard
    {
        return Err("denied".into());
    }
    bridge::listen(dir, auth, channel, api.logs.clone())?;
    Ok(json!(true))
}

#[tauri::command]
pub async fn mcp_control(
    api: State<'_, Gateway>,
    session: u64,
    action: String,
    shard: String,
    data: Option<Value>,
) -> Reply {
    let state = api.session.lock().await;
    if state.id != session || state.token.is_empty() {
        return Err("denied".into());
    }
    let dir = directory()?;
    let exe = std::env::current_exe().map_err(|_| FAIL)?;
    let owner = &state.profile["id"];
    if !crate::shard_name(&shard) {
        return Err("invalid".into());
    }
    let mut auth = access(&dir);
    let enabled = !auth.is_null() && auth["owner"] == *owner;
    match action.as_str() {
        "enable" if !enabled && state.remember && owner.is_string() => {
            enable(&dir, owner, &shard)?;
            auth = access(&dir);
        }
        "disable" => {
            bridge::stop();
            clear(&dir)?;
            auth = Value::Null;
        }
        "preview" if enabled && auth["shard"] == shard => {
            drop(state);
            return tauri::async_runtime::spawn_blocking(move || {
                protocol::respond(
                    &dir,
                    json!({"jsonrpc":"2.0","id":1,"method":"tools/call","params":data}),
                    &auth,
                )
                .ok_or("invalid".into())
            })
            .await
            .map_err(|_| FAIL)?;
        }
        "live" if enabled && auth["shard"] == shard => {
            let on = data.and_then(|v| v.as_bool()).ok_or("invalid")?;
            bridge::stop();
            auth["live"] = json!(on);
            auth.as_object_mut().unwrap().remove("key");
            write(&dir, "access", &auth)?;
        }
        "disconnect" if enabled => {
            bridge::stop();
        }
        "invasion" if enabled && auth["shard"] == shard && auth["live"] == true => {
            drop(state);
            let ticket = data.ok_or("invalid")?;
            let (params, cache) = bridge::scenario(&ticket["id"])?;
            return tokio::time::timeout(
                std::time::Duration::from_secs(120),
                invasion::run(&api, session, &shard, &params, &cache, || {
                    bridge::answer(ticket.clone(), true).map(|_| ())
                }),
            )
            .await
            .map_err(|_| "Local simulation timed out. Try fewer ticks.")?;
        }
        "answer" | "verify" if enabled && auth["shard"] == shard && auth["live"] == true => {
            return bridge::answer(data.ok_or("invalid")?, action == "verify");
        }
        "overview" | "docs" | "rankings" if enabled => {
            publish(&dir, &auth, &action, data.as_ref().ok_or("invalid")?)?;
            return Ok(Value::Bool(true));
        }
        "status" => {}
        "overview" | "docs" | "rankings" => return Ok(Value::Bool(false)),
        _ => return Err("denied".into()),
    }
    let mut result = json!({"enabled":false,"path":exe,"directory":dir});
    if !auth.is_null() && auth["owner"] == *owner {
        result["live"] = json!(auth["live"] == true);
        result["connected"] = json!(bridge::connected(&auth));
        result["enabled"] = json!(true);
        result["shard"] = auth["shard"].clone();
        let status = read(&dir, "status");
        if status["generation"] == auth["generation"] {
            result["snapshot"] = project(
                &status,
                &["overview", "docs", "rankings", "roomCount", "entries"],
            );
        }
    }
    Ok(result)
}

pub fn command_line() -> bool {
    let mut args = std::env::args_os().skip(1);
    let Some(mode) = args.next() else {
        return false;
    };
    let mode = mode.to_string_lossy();
    if mode != "--mcp-stdio" {
        return mode.starts_with("--mcp-");
    }
    let dir = match args.next() {
        None => directory().ok(),
        Some(flag) if flag == "--data" => {
            args.next().map(PathBuf::from).filter(|p| p.is_absolute())
        }
        _ => None,
    };
    if let Some(dir) = dir {
        let _ = protocol::stdio(&dir);
    }
    true
}

#[cfg(test)]
mod tests;
