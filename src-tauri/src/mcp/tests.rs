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
            bridge::listen(dir.clone(), auth.clone(), channel).unwrap();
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
