//! One in-memory baseline per live desktop connection, never in the stdio snapshot directory.
use super::bridge;
use crate::{room, session_request, simulation, Gateway, Reply};
use serde_json::{json, Value};
use std::{
    sync::Arc,
    time::{Duration, Instant},
};
use tokio::sync::Mutex;

const TTL: Duration = Duration::from_secs(600);
const EXPIRED: &str = "Snapshot unavailable. Run invasion_setup again for this room.";
pub(super) type Cache = Arc<Mutex<Option<Baseline>>>;
pub(super) struct Baseline {
    token: String,
    session: u64,
    created: Instant,
    room: Value,
    seed: Option<Value>,
}

async fn read_room(api: &Gateway, session: u64, shard: &str, name: &str) -> Reply {
    if !room(name) || !crate::shard_name(shard) {
        return Err("Invalid room or shard".into());
    }
    let snap = session_request(
        api,
        session,
        &format!("game/room-objects?shard={shard}&room={name}"),
        None,
        false,
    )
    .await?;
    let profile = api.session.lock().await.profile.clone();
    let objects = snap["objects"].as_array().ok_or("incomplete")?;
    if !profile["id"].is_string()
        || !objects
            .iter()
            .any(|o| o["type"] == "controller" && o["user"] == profile["id"])
    {
        return Err("Choose a room owned by the shared account.".into());
    }
    let terrain = session_request(
        api,
        session,
        &format!("game/room-terrain?shard={shard}&room={name}&encoded=1"),
        None,
        false,
    )
    .await?;
    let terrain = terrain["terrain"][0]["terrain"]
        .as_str()
        .filter(|s| s.len() == 2500 && s.bytes().all(|b| matches!(b, b'0'..=b'3')))
        .ok_or("incomplete")?;
    let time = session_request(
        api,
        session,
        &format!("game/time?shard={shard}"),
        None,
        false,
    )
    .await?;
    Ok(
        json!({"name":name,"shard":shard,"objects":objects,"users":snap["users"],"terrain":terrain,
        "time":time["time"].as_u64().ok_or("incomplete")?,"flags":snap["flags"].as_str(),
        "player":{"id":profile["id"],"name":profile["name"]}}),
    )
}

fn exits(terrain: &str) -> Value {
    let mut all = json!({});
    for (side, start, step) in [("N", 0, 1), ("E", 49, 50), ("S", 2450, 1), ("W", 0, 50)] {
        let offsets: Vec<_> = (1..49)
            .filter(|i| terrain.as_bytes()[start + i * step] & 1 == 0)
            .collect();
        all[side] = json!(offsets);
    }
    all
}
pub(super) fn entry(exits: &Value, args: &Value) -> Reply {
    let side = args["side"]
        .as_str()
        .or_else(|| {
            ["N", "E", "S", "W"]
                .into_iter()
                .find(|s| exits[*s].as_array().is_some_and(|a| !a.is_empty()))
        })
        .ok_or("No open exit")?;
    let offsets = exits[side]
        .as_array()
        .filter(|a| !a.is_empty())
        .ok_or("Closed edge. Check invasion_setup.")?;
    let offset = args.get("offset").unwrap_or(&offsets[offsets.len() / 2]);
    if !offsets.contains(offset) || (args.get("offset").is_some() && args.get("side").is_none()) {
        return Err("Invalid entry. Choose a side and an open offset from invasion_setup.".into());
    }
    let (x, y) = match side {
        "N" => (offset.clone(), json!(0)),
        "S" => (offset.clone(), json!(49)),
        "E" => (json!(49), offset.clone()),
        _ => (json!(0), offset.clone()),
    };
    Ok(json!({"side":side,"offset":offset,"x":x,"y":y}))
}

fn defenses(data: &Value) -> Value {
    let mut towers = vec![];
    let mut spawns = vec![];
    let mut barriers = vec![];
    let mut creeps = 0;
    let mut level = 0;
    for o in data["objects"].as_array().unwrap() {
        if o["user"] != data["player"]["id"] {
            continue;
        }
        match o["type"].as_str() {
            Some("tower") => {
                let energy = o["store"]["energy"]
                    .as_u64()
                    .or_else(|| o["energy"].as_u64())
                    .unwrap_or(0);
                towers.push(json!({"x":o["x"],"y":o["y"],"energy":energy}))
            }
            Some("spawn") => spawns.push(json!([o["x"], o["y"]])),
            Some("rampart") => barriers.push(o["hits"].as_u64().unwrap_or(0)),
            Some("creep") => creeps += 1,
            Some("controller") => level = o["level"].as_u64().unwrap_or(0),
            _ => {}
        }
    }
    json!({"level":level,"creeps":creeps,"towers":towers,"spawnPositions":spawns,
        "ramparts":{"count":barriers.len(),"minHP":barriers.iter().min(),"maxHP":barriers.iter().max()}})
}

pub(super) async fn run(
    api: &Gateway,
    session: u64,
    shard: &str,
    params: &Value,
    cache: &Cache,
    valid: impl Fn() -> Result<(), String>,
) -> Reply {
    let args = &params["arguments"];
    let name = args["room"].as_str().ok_or("invalid")?;
    let mut slot = cache.lock().await;
    valid()?;
    if let Some(token) = args.get("snapshotId") {
        slot.as_ref()
            .filter(|b| {
                b.session == session
                    && b.room["name"] == name
                    && b.room["shard"] == shard
                    && b.created.elapsed() < TTL
                    && *token == b.token
            })
            .ok_or(EXPIRED)?;
    } else {
        let room = read_room(api, session, shard, name).await?;
        valid()?;
        let token = bridge::nonce()?;
        *slot = Some(Baseline {
            token: token.clone(),
            session,
            room,
            created: Instant::now(),
            seed: None,
        });
        let weak = Arc::downgrade(cache);
        tokio::spawn(async move {
            tokio::time::sleep(TTL).await;
            if let Some(cache) = weak.upgrade() {
                let mut slot = cache.lock().await;
                if slot.as_ref().is_some_and(|b| b.token == token) {
                    *slot = None;
                }
            }
        });
    }
    let b = slot.as_mut().unwrap();
    let created = b.created;
    let gates = exits(b.room["terrain"].as_str().ok_or("incomplete")?);
    let mut report = json!({"room":name,"snapshotId":b.token,"snapshotTick":b.room["time"],
        "expiresInSeconds":TTL.saturating_sub(b.created.elapsed()).as_secs(),"initial":defenses(&b.room)});
    if let Some(controller) = b.room["objects"]
        .as_array()
        .unwrap()
        .iter()
        .find(|o| o["type"] == "controller")
    {
        report["initial"]["controller"] = json!([controller["x"], controller["y"]]);
    }
    if params["name"] == "invasion_setup" {
        report["exits"] = gates;
        return Ok(report);
    }
    let mut input = b.room.clone();
    let plans = args["groups"]
        .as_array()
        .map(Vec::as_slice)
        .unwrap_or(std::slice::from_ref(args));
    let mut entries = vec![];
    let mut summaries = vec![];
    let terrain = input["terrain"].as_str().ok_or("incomplete")?.as_bytes();
    for plan in plans {
        let gate = entry(&gates, plan)?;
        let route = plan.get("route").cloned().unwrap_or_else(|| json!([]));
        for point in route.as_array().ok_or("Invalid route")? {
            let x = point[0].as_u64().ok_or("Invalid x")? as usize;
            let y = point[1].as_u64().ok_or("Invalid y")? as usize;
            if terrain[y * 50 + x] & 1 != 0 {
                return Err(format!("Waypoint ({x},{y}) is a terrain wall."));
            }
        }
        let mission = plan["mission"]
            .as_str()
            .unwrap_or(if plan["preset"] == "claim" {
                "controller"
            } else {
                "base"
            });
        let preset = if plan["squad"].is_array() {
            "custom"
        } else {
            plan["preset"]
                .as_str()
                .unwrap_or(if mission == "controller" {
                    "claim"
                } else {
                    "quad"
                })
        };
        summaries.push(json!({"entry":gate,"route":route,"mission":mission,"preset":preset}));
        entries.push(gate);
    }
    input["entries"] = json!(entries);
    input["rampartHits"] = args["rampartHits"].clone();
    input["analysis"] = args.clone();
    let active = args["defense"] != "basic";
    if active {
        if b.seed.is_none() {
            b.seed = Some(simulation::prepare(api, session, &input).await?);
        }
        simulation::apply_seed(&mut input, b.seed.as_ref().unwrap());
    }
    // Resolve hit locations against the original room. No worker-generated
    // strings or game object identifiers are included in the response.
    let positions: Vec<_> = input["objects"]
        .as_array()
        .unwrap()
        .iter()
        .map(|o| {
            (
                o["type"].as_str().unwrap_or_default().to_owned(),
                o["x"].as_u64(),
                o["y"].as_u64(),
            )
        })
        .collect();
    drop(slot);
    valid()?;
    report["defense"] = json!(if active { "active" } else { "basic" });
    report["entry"] = input["entries"][0].clone();
    report["rampartHits"] = input["rampartHits"].clone();
    report["scenario"] = if summaries.len() > 1 {
        json!("groups")
    } else {
        summaries[0]["preset"].clone()
    };
    let limit = args["ticks"].as_u64().unwrap_or(1500).clamp(1, 1500);
    let mut worker =
        simulation::Worker::new(&api.logs, "mcpSimulation").map_err(|_| "simFailed")?;
    let start = input.to_string();
    drop(input);
    let mut first = json!({});
    let mut timeline = vec![];
    for tick in 1..=limit {
        if tick % 10 == 1 {
            valid()?;
        }
        let frame = worker
            .exchange(if tick == 1 { &start } else { "null" })
            .await?;
        if frame["tick"] != tick {
            return Err("simFailed".into());
        }
        for key in [
            "actions",
            "towerShots",
            "creepAttacks",
            "spawned",
            "spawnCompletions",
            "repairs",
            "heals",
            "controllerAttacks",
            "damage",
            "breaches",
            "destroyed",
            "defenderDeaths",
            "safeModeTicks",
        ] {
            if first[key].is_null() && frame[key].as_u64().is_some_and(|v| v > 0) {
                first[key] = tick.into();
            }
        }
        let outcome = match frame["status"].as_str() {
            Some("won") => "attacker_win",
            Some("lost") => "defense_win",
            Some("timeout") => "timeout",
            Some("running") if tick == limit => "tick_limit",
            Some("running") => "",
            _ => return Err("simFailed".into()),
        };
        // Allow only known numeric metrics from the isolated game process.
        if tick == 1 || tick % limit.div_ceil(15) == 0 || !outcome.is_empty() {
            let mut row = json!({"tick":tick});
            for k in [
                "alive",
                "pending",
                "attackerHP",
                "targetsLeft",
                "towers",
                "towerReserve",
                "spawns",
                "defenders",
                "damage",
                "breaches",
                "towerShots",
                "safeModeTicks",
                "controllerAttacks",
                "upgradeBlocked",
            ] {
                row[k] = frame[k].as_u64().ok_or("simFailed")?.into();
            }
            timeline.push(row);
        }
        if !outcome.is_empty() {
            valid()?;
            let mut totals = timeline.last().unwrap().clone();
            for k in [
                "total",
                "actions",
                "spawned",
                "spawnCompletions",
                "creepAttacks",
                "defenderDeaths",
                "heals",
                "repairs",
                "towerEnergy",
                "destroyed",
            ] {
                totals[k] = frame[k].as_u64().ok_or("simFailed")?.into();
            }
            let mut sites = vec![];
            if let Some(list) = frame["hotspots"].as_array() {
                for hit in list.iter().take(5) {
                    let index = hit["index"].as_u64().ok_or("simFailed")? as usize;
                    let (kind, x, y) = positions.get(index).ok_or("simFailed")?;
                    sites.push(
                        json!({"type":kind,"x":x,"y":y,"damage":hit["damage"].as_u64(),
                        "firstTick":hit["first"].as_u64(),"lastTick":hit["last"].as_u64()}),
                    );
                }
            }
            for (i, summary) in summaries.iter_mut().enumerate() {
                for key in [
                    "total",
                    "pending",
                    "alive",
                    "damage",
                    "controllerAttacks",
                    "waypoint",
                    "claimers",
                ] {
                    summary[key] = frame["groups"][i][key].as_u64().ok_or("simFailed")?.into()
                }
            }
            report["groups"] = Value::Array(summaries);
            report["hotspots"] = Value::Array(sites);
            report["outcome"] = json!(outcome);
            report["firstTick"] = first;
            report["totals"] = totals;
            report["timeline"] = Value::Array(timeline);
            report["scope"]=json!("Single room, no external reinforcements or remote segments. Flags only if supplied by the snapshot. alive includes pending. actions counts defender objects issuing intents per tick. spawned counts spawn starts. damage is cumulative building damage before repairs. hotspots lists up to five most damaged initial structures. tick_limit and timeout are inconclusive.");
            report["expiresInSeconds"] = json!(TTL.saturating_sub(created.elapsed()).as_secs());
            return Ok(report);
        }
    }
    Err("simFailed".into())
}

#[test]
fn entry_uses_only_open_tiles_and_excludes_corners() {
    let mut tiles = vec![b'1'; 2500];
    for i in [0, 49, 99, 299, 349, 2452, 2400, 2499] {
        tiles[i] = b'0';
    }
    let gates = exits(std::str::from_utf8(&tiles).unwrap());
    assert_eq!(gates, json!({"N":[],"E":[1,5,6],"S":[2],"W":[48]}));
    assert_eq!(
        entry(&gates, &json!({})).unwrap(),
        json!({"side":"E","offset":5,"x":49,"y":5})
    );
    assert!(entry(&gates, &json!({"side":"N"})).is_err());
    assert!(entry(&gates, &json!({"side":"E","offset":2})).is_err());
    assert!(entry(&gates, &json!({"offset":5})).is_err());
    assert_eq!(
        entry(&gates, &json!({"side":"S","offset":2})).unwrap()["x"],
        2
    );
}
