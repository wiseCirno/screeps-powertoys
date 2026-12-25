//! Single-room rehearsal. Only the parent knows the credentials. The worker
//! has a fresh V8 context, no native callbacks and a pipe for one run only.
use super::{json, live, room, scripts, session_request, shard_name, Gateway, Reply, Value};
use std::{
    io::{self, BufRead, Write},
    process::Stdio,
    time::Duration,
};
use tokio::{
    io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader},
    process::{Child, ChildStdin, ChildStdout, Command},
};

pub(super) fn child() {
    std::panic::set_hook(Box::new(|_| {}));
    v8::V8::initialize_platform(v8::new_default_platform(1, false).make_shared());
    v8::V8::initialize();
    let isolate =
        &mut v8::Isolate::new(v8::CreateParams::default().heap_limits(0, 256 * 1024 * 1024));
    v8::scope!(let outer, isolate);
    let context = v8::Context::new(outer, Default::default());
    let scope = &mut v8::ContextScope::new(outer, context);
    let code = v8::String::new(
        scope,
        include_str!(concat!(env!("OUT_DIR"), "/simulation.js")),
    )
    .unwrap();
    v8::Script::compile(scope, code, None)
        .unwrap()
        .run(scope)
        .unwrap();
    let key = v8::String::new(scope, "dispatch").unwrap();
    let dispatch =
        v8::Local::<v8::Function>::try_from(context.global(scope).get(scope, key.into()).unwrap())
            .unwrap();
    let mut stdout = io::stdout().lock();
    for line in io::stdin().lock().lines() {
        v8::scope!(let inner, scope);
        let s = v8::String::new(inner, &line.unwrap()).unwrap();
        let recv = v8::undefined(inner);
        let promise = v8::Local::<v8::Promise>::try_from(
            dispatch.call(inner, recv.into(), &[s.into()]).unwrap(),
        )
        .unwrap();
        inner.perform_microtask_checkpoint();
        if promise.state() != v8::PromiseState::Fulfilled {
            return;
        }
        let value = promise.result(inner);
        if !value.is_string() {
            return;
        }
        writeln!(stdout, "{}", value.to_rust_string_lossy(inner)).unwrap();
        stdout.flush().unwrap();
    }
}

pub(super) struct Run {
    owner: (u64, u32),
    worker: Option<Worker>,
    // A reference to the initial defense, never the worker's mutated state.
    // Retained across resets, evicted on refresh, navigation or sign out.
    seed: Option<Value>,
}
pub(crate) struct Worker {
    _child: Child,
    _monitor: Option<crate::diagnostics::Job>,
    input: ChildStdin,
    output: BufReader<ChildStdout>,
}

impl Worker {
    pub(crate) fn new(logs: &crate::diagnostics::Logs, role: &'static str) -> io::Result<Self> {
        let exe = std::env::current_exe()?;
        #[cfg(test)]
        let exe = exe
            .parent()
            .unwrap()
            .parent()
            .unwrap()
            .join("screeps-powertoys.exe");
        let mut cmd = Command::new(exe);
        #[cfg(windows)]
        cmd.creation_flags(0x08000000);
        let mut child = cmd
            .arg("--room-simulation")
            .env_clear()
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .stderr(Stdio::null())
            .kill_on_drop(true)
            .spawn()?;
        Ok(Self {
            input: child.stdin.take().unwrap(),
            output: BufReader::new(child.stdout.take().unwrap()),
            _monitor: child.id().map(|id| logs.track(id, role)),
            _child: child,
        })
    }

    pub(crate) async fn exchange(&mut self, data: &str) -> Reply {
        let timeout = Duration::from_secs(if data == "null" { 3 } else { 10 });
        let message = async {
            self.input.write_all(data.as_bytes()).await?;
            self.input.write_all(b"\n").await?;
            self.input.flush().await?;
            let mut line = String::new();
            (&mut self.output)
                .take(16 * 1024 * 1024)
                .read_line(&mut line)
                .await?;
            Ok::<_, io::Error>(line)
        };
        let line = tokio::time::timeout(timeout, message)
            .await
            .map_err(|_| "simTimeout")?
            .map_err(|_| "simFailed")?;
        let frame: Value = serde_json::from_str(&line).map_err(|_| "simFailed")?;
        if !frame["objects"].is_array() || !frame["tick"].is_u64() {
            #[cfg(test)]
            if let Ok(frames) = serde_json::from_value::<Vec<[u32; 2]>>(frame["frames"].clone()) {
                eprintln!("V8 locations: {:?}", frames);
            }
            return Err("simFailed".into());
        }
        Ok(frame)
    }
}

fn validate(input: &mut Value) -> Result<(), String> {
    if !input["shard"].as_str().is_some_and(shard_name)
        || !input["name"].as_str().is_some_and(room)
        || !input["terrain"]
            .as_str()
            .is_some_and(|t| t.len() == 2500 && t.bytes().all(|c| matches!(c, b'0'..=b'3')))
        || !input["objects"].is_array()
        || !(input["units"].is_array() || input["groups"].is_array())
    {
        return Err("invalid".into());
    }
    for key in ["modules", "memory"] {
        input.as_object_mut().unwrap().remove(key);
    }
    Ok(())
}

pub(crate) async fn prepare(api: &Gateway, session: u64, input: &Value) -> Reply {
    let shard = input["shard"]
        .as_str()
        .filter(|s| shard_name(s))
        .ok_or("invalid")?
        .to_owned();
    if session == 0 {
        return Err("denied".into());
    }
    let profile = session_request(api, session, "auth/me", None, false).await?;
    if !input["objects"].as_array().is_some_and(|list| {
        list.iter()
            .any(|o| o["type"] == "controller" && o["user"] == profile["id"])
    }) {
        return Err("denied".into());
    }
    let (branch, modules) = scripts::active(api, session).await?;
    let memory = live::read_branch(api, session, &shard, "").await?;
    if !memory.is_object() {
        return Err("incomplete".into());
    }
    let time = if let Some(t) = input["time"].as_u64().filter(|v| *v != 0) {
        t
    } else {
        let time = session_request(
            api,
            session,
            &format!("game/time?shard={shard}"),
            None,
            false,
        )
        .await?;
        time["time"].as_u64().ok_or("incomplete")?
    };
    let player = json!({"id":profile["id"],"name":profile["name"],"cpu":profile["cpu"],"gcl":profile["gcl"],
        "power":profile["power"],"money":profile["credits"].as_f64().unwrap_or_default()*1000.0,
        "resources":{"cpuUnlock":profile["cpuUnlock"],"pixel":profile["pixel"],"accessKey":profile["accessKey"]}});
    Ok(
        json!({"name":input["name"],"shard":shard,"snapshot":input["snapshot"],"branch":branch,
        "modules":modules,"player":player,"memory":memory,"time":time}),
    )
}

pub(crate) fn apply_seed(data: &mut Value, seed: &Value) {
    for key in ["time", "player", "modules", "memory"] {
        data[key] = seed[key].clone();
    }
}

#[tauri::command]
pub(super) async fn simulate(
    api: tauri::State<'_, Gateway>,
    session: u64,
    id: u32,
    op: String,
    input: Option<Value>,
) -> Reply {
    command(&api, session, id, &op, input).await
}

async fn command(api: &Gateway, session: u64, id: u32, op: &str, input: Option<Value>) -> Reply {
    let owner = (session, id);
    if session != 0 {
        let current = api.session.lock().await;
        if current.id != session || current.token.is_empty() {
            return Err("denied".into());
        }
    }
    // Reserve the slot before fetching. Navigation/reset can revoke it while
    // the snapshot is loading without waiting for HTTP or reviving stale runs.
    let mut slot = api.simulation.lock().await;
    if op == "start" {
        let mut data = input.ok_or("invalid")?;
        validate(&mut data)?;
        let mut seed = slot
            .take()
            .filter(|r| r.owner.0 == session)
            .and_then(|r| r.seed)
            .filter(|s| {
                data["snapshot"].is_u64()
                    && ["name", "shard", "snapshot"]
                        .iter()
                        .all(|&k| s[k] == data[k])
            });
        *slot = Some(Run {
            owner,
            worker: None,
            seed: None,
        });
        drop(slot);
        let mut branch = Value::Null;
        if data["scripted"] == true {
            if seed.is_none() {
                seed = Some(prepare(api, session, &data).await?);
            }
            let seed = seed.as_ref().unwrap();
            apply_seed(&mut data, seed);
            branch = seed["branch"].clone();
        }
        let mut slot = api.simulation.lock().await;
        let run = slot
            .as_mut()
            .filter(|r| r.owner == owner)
            .ok_or("cancelled")?;
        run.seed = seed;
        let mut worker = Worker::new(&api.logs, "simulation").map_err(|_| "simFailed")?;
        let mut frame = worker.exchange(&data.to_string()).await?;
        frame["branch"] = branch;
        if frame["status"] == "running" {
            run.worker = Some(worker);
        }
        return Ok(frame);
    }
    if !slot.as_ref().is_some_and(|r| r.owner == owner) {
        return Ok(Value::Null);
    }
    if op == "close" {
        slot.take();
        return Ok(Value::Null);
    }
    if op == "reset" {
        let run = slot.as_mut().unwrap();
        run.worker.take();
        if run.seed.is_none() {
            slot.take();
        }
        return Ok(Value::Null);
    }
    if op != "tick" {
        return Err("invalid".into());
    }
    let run = slot.as_mut().unwrap();
    let mut worker = run.worker.take().ok_or("cancelled")?;
    let frame = worker.exchange("null").await?;
    if frame["status"] == "running" {
        run.worker = Some(worker);
    }
    Ok(frame)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scenario() -> Value {
        json!({"shard":"shard1","snapshot":8,"name":"W1N1","terrain":"0".repeat(2500),
            "player":{"id":"test","name":"Test"},"entry":{"x":12,"y":0},"time":1,
            "objects":[{"type":"controller","user":"test","level":1,"x":14,"y":15},
                {"type":"spawn","user":"test","name":"Spawn","hits":5000,"hitsMax":5000,
                "storeCapacityResource":{"energy":300},"store":{"energy":300},"x":25,"y":25}],
            "units":[{"name":"a","body":[{"type":"move"},{"type":"attack"}]}]})
    }

    #[test]
    fn only_native_defenses_are_accepted() {
        let mut input = scenario();
        input["modules"] = json!({"main":"arbitrary"});
        input["memory"] = json!({"private":true});
        validate(&mut input).unwrap();
        assert!(input.get("modules").is_none() && input.get("memory").is_none());
        for key in ["shard", "name", "terrain", "objects", "units"] {
            let mut invalid = input.clone();
            invalid[key] = Value::Null;
            assert!(validate(&mut invalid).is_err());
        }
    }

    #[test]
    fn stale_and_unsigned_simulation_requests_do_not_load_scripts() {
        tauri::async_runtime::block_on(async {
            let api = Gateway::new();
            let mut input = scenario();
            input["scripted"] = true.into();
            for session in [0, 1] {
                assert_eq!(
                    command(&api, session, 23, "start", Some(input.clone()))
                        .await
                        .unwrap_err(),
                    "denied"
                );
            }
            assert!(command(&api, 0, 22, "tick", None).await.unwrap().is_null());
            command(&api, 0, 23, "close", None).await.unwrap();
            assert!(api.simulation.lock().await.is_none());
        })
    }

    #[test]
    #[ignore = "requires the built desktop executable"]
    fn worker_lifecycle() {
        tauri::async_runtime::block_on(async {
            let api = Gateway::new();
            let data = scenario();
            let first = command(&api, 0, 2, "start", Some(data.clone()))
                .await
                .unwrap();
            assert_eq!(first["tick"], 1);
            command(&api, 0, 1, "close", None).await.unwrap();
            assert_eq!(command(&api, 0, 2, "tick", None).await.unwrap()["tick"], 2);
            command(&api, 0, 2, "reset", None).await.unwrap();
            assert!(api.simulation.lock().await.is_none());
            let mut data = data;
            data["modules"] =
                json!({"main":"module.exports.loop=()=>{if(Game.time>1)while(true){}}"});
            let mut worker = Worker::new(&Default::default(), "simulation").unwrap();
            worker.exchange(&data.to_string()).await.unwrap();
            assert_eq!(worker.exchange("null").await.unwrap_err(), "simTimeout");
            drop(worker);
            assert_eq!(
                command(&api, 0, 3, "start", Some(scenario()))
                    .await
                    .unwrap()["tick"],
                1
            );
            command(&api, 0, 3, "close", None).await.unwrap();
        })
    }

    // Explicit opt-in. Needs an already built executable and remembered account.
    // Reads only. Never log the account, code, Memory, game objects or exceptions.
    #[test]
    #[ignore]
    fn private_room() -> Result<(), String> {
        tauri::async_runtime::block_on(smoke())
    }
    async fn smoke() -> Result<(), String> {
        let shard = std::env::var("SPT_TEST_SHARD").map_err(|_| "missing shard")?;
        let name = std::env::var("SPT_TEST_ROOM").map_err(|_| "missing room")?;
        if !room(&name) || !shard_name(&shard) {
            return Err("invalid".into());
        }
        let api = Gateway::new();
        let (token, _) = crate::vault::load(&api.credential)?.ok_or("no account")?;
        let profile = api.request(&token, "auth/me", None).await?;
        let uid = profile["id"].clone();
        *api.session.lock().await = crate::Session {
            id: 1,
            token,
            verified: true,
            profile,
            ..Default::default()
        };
        let terrain = session_request(
            &api,
            1,
            &format!("game/room-terrain?shard={shard}&room={name}&encoded=1"),
            None,
            false,
        )
        .await?;
        let terrain = terrain["terrain"][0]["terrain"].as_str().ok_or("terrain")?;
        let entry = (1..49)
            .find(|&i| terrain.as_bytes()[i] & 1 == 0)
            .ok_or("no north exit")?;
        let snapshot = session_request(
            &api,
            1,
            &format!("game/room-objects?shard={shard}&room={name}"),
            None,
            false,
        )
        .await?;
        let objects = snapshot["objects"].as_array().ok_or("objects")?;
        if !objects
            .iter()
            .any(|o| o["type"] == "controller" && o["user"] == uid)
        {
            return Err("unowned".into());
        }
        let mut data = json!({"name":name,"shard":shard,"terrain":terrain,"objects":objects,"users":snapshot["users"],
            "entry":{"x":entry,"y":0},"scripted":true,"units":serde_json::from_str::<Value>(&std::env::var("SPT_TEST_UNITS").map_err(|_|"units")?).map_err(|_|"bad units")?});
        data["snapshot"] = 1.into();
        let mut frame = command(&api, 1, 1, "start", Some(data.clone())).await?;
        assert!(frame["branch"].is_string());
        let start = std::time::Instant::now();
        let time = frame["gameTime"].as_u64();
        let mut moves = 0;
        let limit = std::env::var("SPT_TEST_TICKS")
            .ok()
            .and_then(|n| n.parse::<usize>().ok())
            .unwrap_or(150)
            .clamp(1, 1500);
        for i in 1..=limit {
            let army = frame["objects"].as_array().ok_or("frame")?;
            if i % 100 == 0 || i == 1 || frame["status"] != "running" || i == limit {
                eprintln!("tick {i} CPU+IPC elapsed {:?}, script intents {}, spawned {}, movements {}, tower energy {}, surviving {}, damage {}, breaches {}",start.elapsed(),frame["actions"].as_u64().unwrap_or(0),frame["spawned"].as_u64().unwrap_or(0),moves,frame["towerEnergy"].as_u64().unwrap_or(0),frame["alive"].as_u64().unwrap_or(0),frame["damage"].as_u64().unwrap_or(0),frame["breaches"].as_u64().unwrap_or(0));
            }
            if frame["status"] != "running" || i == limit {
                break;
            }
            let next = command(&api, 1, 1, "tick", None).await?;
            for o in army
                .iter()
                .filter(|o| o["type"] == "creep" && o["user"] == uid)
            {
                if next["objects"]
                    .as_array()
                    .unwrap()
                    .iter()
                    .any(|n| n["_id"] == o["_id"] && (n["x"] != o["x"] || n["y"] != o["y"]))
                {
                    moves += 1;
                }
            }
            frame = next;
        }
        assert!(frame["actions"].as_u64().unwrap_or(0) > 0);
        command(&api, 1, 1, "reset", None).await?;
        let replay = command(&api, 1, 2, "start", Some(data)).await?;
        assert_eq!(replay["gameTime"].as_u64(), time);
        command(&api, 1, 2, "close", None).await?;
        assert!(api.simulation.lock().await.is_none());
        Ok(())
    }
}
