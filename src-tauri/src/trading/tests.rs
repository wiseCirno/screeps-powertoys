use super::*;
const ME: &str = "aaaaaaaaaaaaaaaaaaaaaaaa";
const PEER: &str = "bbbbbbbbbbbbbbbbbbbbbbbb";
const ID: &str = "cccccccccccccccccccccccc";
fn me() -> Value {
    json!({"id":ME,"credits":9000.0})
}
fn objects(owner: &str) -> Value {
    json!({"objects":[{"type":"controller","level":8,"user":owner},{"type":"terminal","user":owner,
        "_id":ID,"storeCapacity":300000,"store":{"energy":2000,"GH2O":250},"cooldownTime":15}],
        "users":{(owner):{"username":"Demo"}}})
}
fn send() -> Value {
    json!({"home":"W0N0","destination":"E0S0","amount":150,"resource":"GH2O","op":"transfer"})
}
fn order(op: &str) -> Value {
    json!({"home":"W0N0","amount":150,"resource":"GH2O","op":op,"price":5.125,"order":ID})
}
fn list() -> Value {
    json!({"list":[{"_id":ID,"roomName":"W0N2","resourceType":"GH2O","amount":150,"type":"sell","user":PEER,"price":5.125}]})
}

#[test]
fn closed_endpoints_and_typed_values() {
    assert!(route("playerRooms", "shard0", &json!(ME)).is_ok());
    for key in ["user/console", "user/memory", "trade_submit"] {
        assert!(route(key, "shard0", &Value::Null).is_err());
    }
    for (field, val) in [
        ("amount", json!(-1)),
        ("amount", json!(0)),
        ("amount", json!(1.5)),
        ("op", json!("eval")),
        ("resource", json!("pixel")),
        ("resource", json!("x');Game.foo()")),
        ("destination", json!("E01S2")),
        ("home", json!("E0S0")),
        ("owner", json!("other")),
    ] {
        let mut v = send();
        v[field] = val;
        assert!(check_input(&v).is_err());
    }
    for p in [json!(0), json!(0.1234), json!(-1), json!("12")] {
        assert!(price(&p).is_err())
    }
    assert_eq!(price(&json!(0.001)), Ok(1));
    assert_eq!(fee("W0N0", "W10N5", 1000), Ok(284));
    assert_eq!(fee("W49N0", "E49N0", 1000), Ok(964));
}

#[test]
fn checks_owner_inventory_energy_free_space_and_cooldown() {
    let (mut src, mut dst) = (objects(ME), objects(PEER));
    let run = |s: &Value, t: &Value| evaluate(&send(), &me(), s, t, 16);
    let q = run(&src, &dst).unwrap();
    assert_eq!(q["fee"], 5);
    assert_eq!(q["owner"], PEER);
    assert!(!same_terms(&q, &run(&src, &objects(ME)).unwrap()));
    assert_eq!(run(&dst, &src), Err("txTerminal".into()));
    let mut named = send();
    named["owner"] = json!(ME);
    assert_eq!(
        evaluate(&named, &me(), &src, &dst, 16),
        Err("txTerminal".into())
    );
    dst["objects"][1]["storeCapacity"] = json!(2299);
    assert_eq!(run(&src, &dst), Err("txFull".into()));
    dst = objects(PEER);
    src["objects"][1]["cooldownTime"] = json!(17);
    assert_eq!(run(&src, &dst), Err("txCooling".into()));
    src = objects(ME);
    src["objects"][1]["store"]["GH2O"] = json!(149);
    assert_eq!(run(&src, &dst), Err("txStock".into()));
    src["objects"][1]["store"]["energy"] = json!(154);
    named["owner"] = json!(PEER);
    named["resource"] = json!("energy");
    assert_eq!(
        evaluate(&named, &me(), &src, &dst, 16),
        Err("txEnergy".into())
    );
}

#[test]
fn market_requires_same_order_price_side_and_available_amount() {
    let run = |book: &Value| evaluate(&order("buyNow"), &me(), &objects(ME), book, 16);
    assert_eq!(run(&list()).unwrap()["gross"], 768.75);
    let mut scoped = list();
    let row = scoped["list"][0].as_object_mut().unwrap();
    row.remove("resourceType");
    row.remove("user");
    assert_eq!(run(&scoped).unwrap()["gross"], 768.75);
    for (key, value) in [
        ("price", json!(5.124)),
        ("type", json!("buy")),
        ("resourceType", json!("power")),
        ("user", json!(ME)),
        ("amount", json!(149)),
        ("active", json!(false)),
        ("_id", json!(ME)),
    ] {
        let mut book = list();
        book["list"][0][key] = value;
        assert_eq!(run(&book), Err("txChanged".into()));
    }
    let mut poor = me();
    poor["credits"] = json!(39);
    assert_eq!(
        evaluate(&order("buyNow"), &poor, &objects(ME), &list(), 16),
        Err("txCredits".into())
    );
    for op in ["bidOrder", "askOrder"] {
        let q = evaluate(&order(op), &poor, &objects(ME), &Value::Null, 16).unwrap();
        assert_eq!(q["commission"], 38.438);
        assert_eq!(q["fee"], 0);
        assert!(q["order"].is_null());
    }
}

#[test]
fn bounded_console_payloads_and_one_use_tickets() {
    let id = "7".repeat(32);
    for op in ["transfer", "bidOrder", "askOrder", "buyNow", "sellNow"] {
        let input = if op == "transfer" { send() } else { order(op) };
        check_input(&input).unwrap();
        let mut data = if op == "transfer" {
            objects(PEER)
        } else {
            list()
        };
        if op == "sellNow" {
            data["list"][0]["type"] = json!("buy")
        }
        let mut q = evaluate(&input, &me(), &objects(ME), &data, 79000000).unwrap();
        q["resource"] = json!("lemergium_bar");
        for check in [true, false] {
            let command = script(&q, &id, "shard123", check).unwrap();
            assert!(json!(command).to_string().len() <= 1024);
            if check {
                assert!(
                    !command.contains(".deal(")
                        && !command.contains(".send(")
                        && !command.contains(".createOrder(")
                )
            }
        }
    }
    let mut pending = Some(Ticket {
        session: 12,
        shard: "shard1".into(),
        id: id.clone(),
        input: send(),
        start: Instant::now(),
        quote: Value::Null,
    });
    assert!(Ticket::take(&mut pending, 11, "shard1", &id).is_err());
    assert!(Ticket::take(&mut pending, 12, "shard3", &id).is_err());
    assert!(Ticket::take(&mut pending, 12, "shard1", "wrong").is_err());
    let mut ticket = Ticket::take(&mut pending, 12, "shard1", &id).unwrap();
    assert!(Ticket::take(&mut pending, 12, "shard1", &id).is_err());
    ticket.start -= WINDOW;
    assert!(Ticket::take(&mut Some(ticket), 12, "shard1", &id).is_err());
}
#[test]
fn separate_scheduled_and_matched_receipts() {
    use std::io::Write;
    let mut gzip = flate2::write::GzEncoder::new(Vec::new(), flate2::Compression::fast());
    gzip.write_all(br#"["a",10,0,76]"#).unwrap();
    let data = json!(format!("gz:{}", STANDARD.encode(gzip.finish().unwrap())));
    assert_eq!(receipt(&data, "a").unwrap()["filled"], 76);
    assert_eq!(receipt(&data, "b").unwrap(), Value::Null);
    assert_eq!(
        receipt(&json!(["a", 10, 0]), "a").unwrap()["status"],
        "txAccepted"
    );
    let rejected = receipt(
        &json!(["a", 10, -2, 169, 1, ["E1N3", 7, "invalid", "W000S1"]]),
        "a",
    )
    .unwrap();
    assert_eq!(rejected["alternatives"], json!(["E1N3"]));
    assert!(rejected["filled"].is_null());
    assert_eq!(
        receipt(&json!(["a", 10, -2]), "a").unwrap()["status"],
        "txRejected"
    );
}
