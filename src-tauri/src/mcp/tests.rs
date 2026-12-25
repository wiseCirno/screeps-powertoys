use super::*;
use std::sync::atomic::{AtomicU64, Ordering};

struct Fixture(PathBuf);
impl Fixture {
    fn new() -> Self {
        static NUMBER: AtomicU64 = AtomicU64::new(0);
        let dir = std::env::temp_dir().join(format!(
            "powertoys-test-{}-{}",
            std::process::id(),
            NUMBER.fetch_add(1, Ordering::Relaxed)
        ));
        fs::create_dir(&dir).unwrap();
        enable(&dir, &json!("synthetic"), "shard2").unwrap();
        Self(dir)
    }
}
impl Drop for Fixture {
    fn drop(&mut self) {
        clear(&self.0).unwrap();
        fs::remove_dir(&self.0).unwrap()
    }
}
fn call(dir: &Path, auth: &Value, name: &str, args: Value) -> Value {
    let req = json!({"jsonrpc":"2.0","method":"tools/call","id":9,"params":{"name":name,"arguments":args}});
    protocol::respond(dir, req, auth).unwrap()
}
fn result(reply: &Value) -> Value {
    assert_eq!(reply["result"]["isError"], false);
    serde_json::from_str(reply["result"]["content"][0]["text"].as_str().unwrap()).unwrap()
}

#[test]
fn scoped_snapshot_rejects_mismatches_and_revokes_live_clients() {
    let fixture = Fixture::new();
    let dir = &fixture.0;
    let auth = access(dir);
    let mut data = json!({"at":123,"shard":"shard2","account":{"id":"synthetic","name":"Test","credits":4,"token":"private"},"rooms":[
        {"name":"E1S2","stock":{"energy":100},"memory":"private"},{"name":"W1N2","stock":{"energy":30}},{"name":"E2S1","home":false}]});
    publish(dir, &auth, "overview", &data).unwrap();
    assert!(!read(dir, "overview").to_string().contains("private"));
    data["shard"] = json!("shard1");
    assert!(publish(dir, &auth, "overview", &data).is_err());
    data["shard"] = json!("shard2");
    data["account"]["id"] = json!("another");
    assert!(publish(dir, &auth, "overview", &data).is_err());
    let balance = result(&call(dir, &auth, "account_summary", json!({})));
    assert_eq!(balance["account"]["credits"], 4);
    assert_eq!(balance["snapshotUnixMs"], 123);
    assert_eq!(
        result(&call(dir, &auth, "list_rooms", json!({})))["rooms"]
            .as_array()
            .unwrap()
            .len(),
        3
    );
    assert_eq!(
        result(&call(dir, &auth, "get_room", json!({"room":"E1S2"})))["room"]["stock"]["energy"],
        100
    );
    assert_eq!(
        result(&call(
            dir,
            &auth,
            "resource_stock",
            json!({"resource":"energy"})
        ))["inventory"]["total"],
        130
    );
    enable(dir, &json!("another"), "shard1").unwrap();
    assert_ne!(access(dir)["generation"], auth["generation"]);
    assert_eq!(
        call(dir, &auth, "account_summary", json!({}))["error"]["code"],
        -32001
    );
    clear(dir).unwrap();
    assert!(access(dir).is_null());
    assert!(!dir.join("overview.json").exists());
}

#[test]
fn offline_tools_are_read_only_and_docs_have_ranked_bounded_results() {
    let fixture = Fixture::new();
    let dir = &fixture.0;
    let auth = access(dir);
    assert!(protocol::TOOLS
        .as_array()
        .unwrap()
        .iter()
        .filter(|s| s["_meta"]["source"] != "desktop")
        .all(|s| s["annotations"]["readOnlyHint"] == true));
    let mut docs: Vec<_> = (0..20)
        .map(|i| json!({"id":format!("Creep.{i}"),"text":"See Game.market"}))
        .collect();
    docs.push(json!({"id":"Game.market","text":"Market API","cpu":"low"}));
    publish(dir, &auth, "docs", &json!({"at":123,"items":docs})).unwrap();
    let hits = result(&call(
        dir,
        &auth,
        "search_api",
        json!({"query":"game.market"}),
    ));
    assert_eq!(hits["matches"].as_array().unwrap().len(), 15);
    assert_eq!(hits["matches"][0]["id"], "Game.market");
    let entry = result(&call(dir, &auth, "get_api", json!({"id":"Game.market"})));
    assert_eq!(entry["entry"]["cpu"], "low");
    for (name, args) in [
        ("write", json!({})),
        ("get_api", json!({"id":"Game.market","other":0})),
        ("search_api", json!({"query":" "})),
    ] {
        assert_eq!(call(dir, &auth, name, args)["result"]["isError"], true)
    }
    assert!(protocol::respond(
        dir,
        json!({"jsonrpc":"2.0","method":"notifications/initialized"}),
        &auth
    )
    .is_none());
    assert_eq!(
        protocol::parse(dir, b"bad", &auth).unwrap()["error"]["code"],
        -32700
    );
    assert_eq!(
        call(dir, &Value::Null, "get_api", json!({"id":"Game.market"}))["error"]["code"],
        -32001
    );
}

#[test]
fn ranks_and_cost_tiers_are_scoped_and_searchable() {
    let fixture = Fixture::new();
    let dir = &fixture.0;
    let auth = access(dir);
    publish(dir,&auth,"docs",&json!({"at":1,"items":[{"id":"Creep.move","cpuLevel":"action"},{"id":"PathFinder.search","cpuLevel":"high","cpu":"High"}]})).unwrap();
    assert_eq!(
        result(&call(
            dir,
            &auth,
            "api_cpu",
            json!({"id":"PathFinder.search()"})
        ))["entry"]["cpuLevel"],
        "high"
    );
    assert_eq!(
        result(&call(dir, &auth, "list_api", json!({"cpu":"action"})))["total"],
        1
    );
    publish(dir,&auth,"rankings",&json!({"account":{"id":"synthetic"},"at":2,"tick":101,"shard":"shard2",
        "rooms":[{"player":"Demo","room":"W1N1","level":8}],"players":[{"name":"Demo","rank":2,"damage":800,"pvpRank":1}],
        "battles":[{"room":"E0S1","damage":800,"last":100,"player":"Demo"},{"room":"E0S1","damage":1000,"last":100}]
    })).unwrap();
    assert_eq!(
        result(&call(dir, &auth, "pvp_rankings", json!({})))["rows"][0]["rank"],
        1
    );
    assert_eq!(
        result(&call(dir, &auth, "room_rankings", json!({})))["rows"][0]["rank"],
        2
    );
    assert_eq!(
        result(&call(
            dir,
            &auth,
            "player_battles",
            json!({"player":"demo"})
        ))["rows"][0]["damage"],
        800
    );
    assert_eq!(
        result(&call(dir, &auth, "pvp_rankings", json!({"by":"room"})))["rows"][0]["damage"],
        1000
    );
    assert_eq!(
        result(&call(dir, &auth, "player_rooms", json!({"player":"Demo"})))["total"],
        1
    );
    for args in [
        json!({"by":"bad"}),
        json!({"limit":101}),
        json!({"limit":0}),
        json!({"offset":0.5}),
    ] {
        assert_eq!(
            call(dir, &auth, "pvp_rankings", args)["result"]["isError"],
            true
        );
    }
    assert_eq!(
        call(
            dir,
            &auth,
            "transfer",
            json!({"home":"W0S0","destination":"W1N1","resource":"energy","amount":10})
        )["result"]["isError"],
        true
    );
}

#[test]
fn invasion_inputs_are_scoped_and_bounded() {
    let check = |args: Value| {
        protocol::validate(&json!({"name":"simulate_invasion","arguments":args})).is_ok()
    };
    assert!(check(
        json!({"room":"W1S1","squad":["25*attack 25*move"],"side":"N","offset":5,"rampartHits":0})
    ));
    assert!(check(
        json!({"room":"W1S1","groups":[{"preset":"mass","route":[[17,9],[26,14]]},{"mission":"controller","squad":["move claim"]}]})
    ));
    for bad in [
        json!({"groups":[{"mission":"destruct"}]}),
        json!({"groups":[{"route":[[49,1]]}]}),
        json!({"groups":[{"route":[[3,2,1]]}]}),
        json!({"groups":[{"modules":{}}]}),
        json!({"groups":[{"squad":["move",4]}]}),
        json!({"groups":vec![json!({});7]}),
        json!({"squad":[]}),
        json!({"squad":["move",{}]}),
        json!({"squad":[" ".repeat(6)]}),
        json!({"squad":["a".repeat(1025)]}),
        json!({"squad":vec!["move";37]}),
        json!({"side":"NE"}),
        json!({"offset":49}),
        json!({"ticks":1501}),
        json!({"ticks":0}),
        json!({"modules":{}}),
        json!({"memory":{}}),
        json!({"session":1}),
        json!({"shard":"shard1"}),
    ] {
        let mut args = bad;
        args["room"] = json!("W1S1");
        assert!(!check(args));
    }
}

// Opt-in read-only comparison. Spawn the built stdio client against an isolated
// test pipe. The test channel substitutes for the webview, never writes settings.
#[test]
#[ignore]
fn private_invasion_stdio() -> Result<(), String> {
    use std::io::{BufRead, BufReader, Write};
    use std::os::windows::process::CommandExt;
    use std::process::{Command, Stdio};
    let shard = std::env::var("SPT_TEST_SHARD").map_err(|_| "missing shard")?;
    let name = std::env::var("SPT_TEST_ROOM").map_err(|_| "missing room")?;
    let fixture = Fixture::new();
    let dir = fixture.0.clone();
    let mut auth = access(&dir);
    auth["live"] = json!(true);
    auth["shard"] = json!(shard);
    write(&dir, "access", &auth)?;
    tauri::async_runtime::block_on(async move {
        let api = std::sync::Arc::new(Gateway::new());
        let (token, _) = crate::vault::load(&api.credential)?.ok_or("no account")?;
        let profile = api.request(&token, "auth/me", None).await?;
        *api.session.lock().await = crate::Session {
            id: 1,
            token,
            verified: true,
            profile,
            ..Default::default()
        };
        let channel = tauri::ipc::Channel::new(move |msg| {
            let tauri::ipc::InvokeResponseBody::Json(s) = msg else {
                panic!("unexpected response")
            };
            let req: Value = serde_json::from_str(&s).unwrap();
            let api = api.clone();
            tokio::spawn(async move {
                let id = &req["id"];
                let (params, cache) = bridge::scenario(id).unwrap();
                let result = invasion::run(
                    &api,
                    1,
                    req["shard"].as_str().unwrap(),
                    &params,
                    &cache,
                    || bridge::answer(json!({"id":id}), true).map(|_| ()),
                )
                .await;
                let answer = match result {
                    Ok(v) => json!({"id":id,"result":v}),
                    Err(e) => json!({"id":id,"error":e}),
                };
                bridge::answer(answer, false).unwrap();
            });
            Ok(())
        });
        bridge::listen(dir.clone(), auth, channel, Default::default())?;
        let compare = move || -> Result<(), String> {
            let exe = std::env::current_exe()
                .unwrap()
                .parent()
                .unwrap()
                .parent()
                .unwrap()
                .join("screeps-powertoys.exe");
            let mut child = Command::new(exe)
                .args(["--mcp-stdio", "--data"])
                .arg(dir)
                .creation_flags(0x08000000)
                .stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .spawn()
                .unwrap();
            let mut out = BufReader::new(child.stdout.take().unwrap());
            let mut call = |tool: &str, args: Value| -> Reply {
                let request = json!({"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":tool,"arguments":args}});
                writeln!(child.stdin.as_mut().unwrap(), "{request}").unwrap();
                let mut line = String::new();
                out.read_line(&mut line).unwrap();
                let response: Value = serde_json::from_str(&line).map_err(|_| "stdio")?;
                if response["result"]["isError"] == true {
                    return Err(response["result"]["content"][0]["text"]
                        .as_str()
                        .unwrap_or("failed")
                        .into());
                }
                Ok(result(&response))
            };
            let setup = call("invasion_setup", json!({"room":name}))?;
            let mut args = json!({"room":name,"snapshotId":setup["snapshotId"]});
            for i in 0..3 {
                if i == 1 {
                    args["defense"] = json!("basic");
                }
                if i == 2 {
                    args["defense"] = json!("active");
                    args["squad"] = json!([
                        "16*tough:XGHO2 24*work:XZH2O 10*move:XZHO2",
                        "16*tough:XGHO2 24*heal:XLHO2 10*move:XZHO2"
                    ]);
                }
                let report = call("simulate_invasion", args.clone())?;
                assert_eq!(report["snapshotTick"], setup["snapshotTick"]);
                assert_eq!(report["entry"], invasion::entry(&setup["exits"], &args)?);
                assert_eq!(report["totals"]["total"], if i == 2 { 2 } else { 4 });
                if report["totals"]["damage"].as_u64().unwrap() > 0 {
                    assert!(!report["hotspots"].as_array().unwrap().is_empty());
                }
                assert!(report["timeline"].as_array().unwrap().len() <= 16);
                for key in ["memory", "modules", "objects", "player", "users", "flags"] {
                    assert!(report.get(key).is_none());
                }
                eprintln!(
                    "{} {} {} first={} totals={} most damaged={}",
                    report["scenario"],
                    report["defense"],
                    report["outcome"],
                    report["firstTick"],
                    report["totals"],
                    report["hotspots"][0]
                );
            }
            // Exercise separate entries when the fixture has more than one open side.
            let front = invasion::entry(&setup["exits"], &args)?;
            let flank = ["S", "W", "E", "N"]
                .into_iter()
                .find(|s| {
                    front["side"] != *s
                        && setup["exits"][*s].as_array().is_some_and(|a| !a.is_empty())
                })
                .unwrap_or(front["side"].as_str().unwrap());
            let multi = call(
                "simulate_invasion",
                json!({
                    "room":name,"snapshotId":setup["snapshotId"],"ticks":160,
                    "groups":[{"preset":"mass"},{"mission":"controller","side":flank}]
                }),
            )?;
            assert_eq!(multi["groups"][0]["entry"], front);
            assert_eq!(multi["groups"][1]["entry"]["side"], flank);
            assert_eq!(multi["groups"][1]["mission"], "controller");
            assert_eq!(multi["groups"][0]["total"], 36);
            assert_eq!(multi["groups"][1]["total"], 4);
            assert_eq!(multi["totals"]["total"], 40);
            eprintln!(
                "multi {} {} {}",
                multi["outcome"], multi["totals"], multi["groups"]
            );
            args["snapshotId"] = json!("wrong");
            assert!(call("simulate_invasion", args).is_err());
            drop(child.stdin.take());
            assert!(child.wait().unwrap().success());
            Ok(())
        };
        let res = tokio::task::spawn_blocking(compare).await.unwrap();
        bridge::stop();
        res
    })
}

#[test]
fn stdio_desktop_pipe_handles_consecutive_requests_without_replaying_answers() {
    let fixture = Fixture::new();
    let dir = fixture.0.clone();
    let mut auth = access(&dir);
    auth["live"] = json!(true);
    write(&dir, "access", &auth).unwrap();
    let channel = tauri::ipc::Channel::new(move |msg| {
        if let tauri::ipc::InvokeResponseBody::Json(s) = msg {
            let req: Value = serde_json::from_str(&s).unwrap();
            assert_eq!(req["params"]["name"], "order_book");
            let data = json!({"id":req["id"],"result":{"asks":[1,2]}});
            assert!(bridge::answer(json!({"id":"wrong"}), false).is_err());
            assert!(bridge::answer(data.clone(), true).is_ok());
            assert!(bridge::answer(data.clone(), false).is_ok());
            assert!(bridge::answer(data, false).is_err());
        } else {
            panic!("unexpected response")
        }
        Ok(())
    });
    tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .unwrap()
        .block_on(async {
            bridge::listen(dir.clone(), auth.clone(), channel, Default::default()).unwrap();
            tokio::task::spawn_blocking(move || {
                for n in 0..32 {
                    let response = call(&dir, &auth, "order_book", json!({"resource":"energy"}));
                    assert_eq!(
                        response["result"]["isError"], false,
                        "request {n}: {response}"
                    );
                    assert_eq!(result(&response)["asks"], json!([1, 2]));
                }
            })
            .await
            .unwrap();
            bridge::stop();
        });
}
