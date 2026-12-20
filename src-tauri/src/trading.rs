//! One confirmation authorizes one bounded Screeps intent. No general console IPC.
use super::{
    json, player_id, room, route, session_request, Duration, Gateway, Instant, Mutex, Reply, State,
    Value,
};
use base64::{engine::general_purpose::STANDARD, Engine};
use std::io::Read;

#[cfg(test)]
mod tests;

const RECEIPT: &str = "_sptV1";
const WINDOW: Duration = Duration::from_secs(45);
const SAFE: u64 = 9_007_199_254_740_991;
type ResultT<T> = Result<T, String>;

#[derive(Default)]
pub(super) struct Desk(Mutex<Option<Ticket>>);
struct Ticket {
    session: u64,
    shard: String,
    id: String,
    start: Instant,
    input: Value,
    quote: Value,
}
impl Ticket {
    fn take(pending: &mut Option<Ticket>, session: u64, shard: &str, id: &str) -> ResultT<Ticket> {
        if !pending.as_ref().is_some_and(|t| {
            t.session == session && t.shard == shard && t.id == id && t.start.elapsed() < WINDOW
        }) {
            return Err("txExpired".into());
        }
        Ok(pending.take().unwrap())
    }
}
fn field<'a>(v: &'a Value, k: &str) -> ResultT<&'a str> {
    v[k].as_str().ok_or_else(|| "invalid".into())
}
fn qty(v: &Value) -> ResultT<u64> {
    v.as_u64()
        .filter(|n| *n <= SAFE)
        .ok_or_else(|| "incomplete".into())
}
fn loc(s: &str) -> ResultT<(i32, i32)> {
    if !room(s) {
        return Err("invalid".into());
    }
    let (x, y) = s[1..].split_once(['N', 'S']).unwrap();
    let coord = |num: &str, negative: bool| {
        if num.len() > 1 && num.starts_with('0') {
            return Err("invalid".to_string());
        }
        let n = num.parse::<i32>().map_err(|_| "invalid")?;
        Ok(if negative { -n - 1 } else { n })
    };
    Ok((coord(x, s.starts_with('W'))?, coord(y, s.contains('N'))?))
}
fn fee(a: &str, b: &str, n: u64) -> ResultT<u64> {
    let (x, y) = loc(a)?;
    let (u, v) = loc(b)?;
    let d = (x - u).abs().max((y - v).abs());
    Ok((n as f64 * (1. - (-(d as f64) / 30.).exp())).ceil() as u64)
}
fn price(v: &Value) -> ResultT<u64> {
    let p = v.as_f64().ok_or("invalid")?;
    let milli = (p * 1000.).round();
    if milli < 1. || milli > SAFE as f64 || milli / 1000. != p {
        return Err("invalid".into());
    }
    Ok(milli as u64)
}
fn check_input(v: &Value) -> ResultT<()> {
    let resource = field(v, "resource")?;
    let groups: Vec<Vec<&str>> =
        serde_json::from_str(include_str!("../../ui/terminal-resources.json")).unwrap();
    if !groups.iter().flatten().any(|r| *r == resource) {
        return Err("invalid".into());
    }
    let n = qty(&v["amount"]).map_err(|_| "invalid")?;
    let a = field(v, "home")?;
    loc(a)?;
    if n == 0 {
        return Err("invalid".into());
    }
    match field(v, "op")? {
        "transfer" => {
            let b = field(v, "destination")?;
            loc(b)?;
            if b == a || !v["owner"].is_null() && !field(v, "owner").is_ok_and(player_id) {
                return Err("invalid".into());
            }
        }
        "buyNow" | "sellNow" | "bidOrder" | "askOrder" => {
            if matches!(field(v, "op")?, "buyNow" | "sellNow") && !player_id(field(v, "order")?) {
                return Err("invalid".into());
            }
            if price(&v["price"])? > SAFE / n {
                return Err("invalid".into());
            }
        }
        _ => return Err("invalid".into()),
    }
    Ok(())
}

struct Terminal<'a> {
    id: &'a str,
    owner: &'a str,
    name: &'a str,
    free: u64,
    store: &'a Value,
    ready: u64,
}
fn terminal<'a>(data: &'a Value, expected: Option<&str>) -> ResultT<Terminal<'a>> {
    let objects = data["objects"].as_array().ok_or("incomplete")?;
    let find = |kind: &str| {
        objects
            .iter()
            .find(|o| o["type"] == kind)
            .ok_or("txTerminal")
    };
    let (t, c) = (find("terminal")?, find("controller")?);
    let owner = field(t, "user")?;
    if t["off"] == true
        || !player_id(owner)
        || c["user"] != owner
        || qty(&c["level"])? < 6
        || expected.is_some_and(|id| owner != id)
    {
        return Err("txTerminal".into());
    }
    let id = field(t, "_id")?;
    if !player_id(id) {
        return Err("incomplete".into());
    }
    let name = field(&data["users"][owner], "username")?;
    let store = &t["store"];
    let mut free = qty(&t["storeCapacity"])?;
    for value in store.as_object().ok_or("incomplete")?.values() {
        free = free.checked_sub(qty(value)?).ok_or("incomplete")?;
    }
    let ready = if t["cooldownTime"].is_null() {
        0
    } else {
        qty(&t["cooldownTime"])?
    };
    Ok(Terminal {
        id,
        owner,
        name,
        free,
        store,
        ready,
    })
}
fn selected<'a>(v: &Value, orders: &'a Value, me: &str) -> ResultT<&'a str> {
    let o = orders["list"]
        .as_array()
        .ok_or("incomplete")?
        .iter()
        .find(|o| o["_id"] == v["order"] || o["id"] == v["order"])
        .ok_or("txChanged")?;
    let side = if v["op"] == "buyNow" { "sell" } else { "buy" };
    if o["type"] != side
        || o["user"] == me
        // The official resource-scoped book omits resourceType. Never accept a conflicting value.
        || o.get("resourceType").is_some_and(|r| r != &v["resource"])
        || qty(&o["amount"])? < qty(&v["amount"])?
        || o["active"] == false
        || price(&o["price"])? != price(&v["price"])?
    {
        return Err("txChanged".into());
    }
    let name = field(o, "roomName")?;
    loc(name)?;
    Ok(name)
}

fn evaluate(v: &Value, me: &Value, src: &Value, other: &Value, tick: u64) -> Reply {
    let a = field(v, "home")?;
    let r = field(v, "resource")?;
    let n = qty(&v["amount"])?;
    let uid = field(me, "id")?;
    let s = terminal(src, Some(uid))?;
    let credits = me["credits"]
        .as_f64()
        .filter(|p| *p >= 0.)
        .ok_or("incomplete")?;
    let (mut dest, mut owner, mut recipient, mut target) = ("", "", "", "");
    let mut incoming = None;
    let mut available = None;
    let op = field(v, "op")?;
    let listing = matches!(op, "bidOrder" | "askOrder");
    let buying = matches!(op, "buyNow" | "bidOrder");
    let mut total_milli = 0;
    if op == "transfer" {
        let t = terminal(other, v["owner"].as_str())?;
        dest = field(v, "destination")?;
        owner = t.owner;
        recipient = t.name;
        target = t.id;
        incoming = Some(t.store[r].as_u64().unwrap_or_default());
        available = Some(t.free);
        if t.free < n {
            return Err("txFull".into());
        }
    } else {
        total_milli = price(&v["price"])? * n;
        if !listing {
            dest = selected(v, other, uid)?;
        }
    }
    let stock = s.store[r].as_u64().unwrap_or_default();
    let energy = s.store["energy"].as_u64().unwrap_or_default();
    let cost = if listing { 0 } else { fee(a, dest, n)? };
    let gross = total_milli as f64 / 1000.;
    let commission = if listing {
        total_milli.div_ceil(20) as f64 / 1000.
    } else {
        0.
    };
    if !listing {
        if s.ready > tick {
            return Err("txCooling".into());
        }
        if !buying && stock < n {
            return Err("txStock".into());
        }
        if buying && s.free < n {
            return Err("txFull".into());
        }
        if energy < cost + if !buying && r == "energy" { n } else { 0 } {
            return Err("txEnergy".into());
        }
    }
    if credits < commission + if !listing && buying { gross } else { 0. } {
        return Err("txCredits".into());
    }
    Ok(
        json!({"op":op,"home":a,"source":s.id,"resource":r,"amount":n,
        "destination":dest,"owner":owner,"recipient":recipient,"target":target,
        "order":if listing||op=="transfer"{Value::Null}else{v["order"].clone()},
        "price":if op=="transfer"{Value::Null}else{v["price"].clone()},
        "stock":stock,"energy":energy,"free":s.free,"credits":credits,"fee":cost,
        "gross":gross,"commission":commission,"incoming":incoming,"available":available,"tick":tick}),
    )
}

async fn read(api: &Gateway, sid: u64, shard: &str, kind: &str, arg: Value) -> Reply {
    let (path, body) = route(kind, shard, &arg)?;
    session_request(api, sid, &path, body, true).await
}
async fn quote(api: &Gateway, sid: u64, shard: &str, v: &Value) -> Reply {
    check_input(v)?;
    let me = read(api, sid, shard, "me", Value::Null).await?;
    let src = read(api, sid, shard, "objects", v["home"].clone()).await?;
    let other = match field(v, "op")? {
        "transfer" => read(api, sid, shard, "objects", v["destination"].clone()).await?,
        "buyNow" | "sellNow" => read(api, sid, shard, "orderbook", v["resource"].clone()).await?,
        _ => Value::Null,
    };
    let time = read(api, sid, shard, "time", Value::Null).await?;
    evaluate(v, &me, &src, &other, qty(&time["time"])?)
}

fn script(q: &Value, id: &str, shard: &str, verify: bool) -> ResultT<String> {
    let (a, r, n, b, s, f, j, p) = (
        &q["home"],
        &q["resource"],
        &q["amount"],
        &q["destination"],
        &q["source"],
        &q["fee"],
        &q["order"],
        &q["price"],
    );
    let end = qty(&q["tick"])? + 6;
    let side = match field(q, "op")? {
        "buyNow" | "bidOrder" => "buy",
        "sellNow" | "askOrder" => "sell",
        _ => "",
    };
    let (template, args) = if verify {
        (
            include_str!("trading/check.js"),
            json!([id, shard, a, r, n, b, j, side, p, q["recipient"]]),
        )
    } else if q["op"] == "transfer" {
        (
            include_str!("trading/send.js"),
            json!([
                id,
                shard,
                end,
                s,
                a,
                r,
                n,
                b,
                f,
                q["target"],
                q["recipient"]
            ]),
        )
    } else if j.is_string() {
        let counter = if side == "buy" { "sell" } else { "buy" };
        (
            include_str!("trading/deal.js"),
            json!([id, shard, end, s, a, r, n, b, f, j, counter, p]),
        )
    } else {
        (
            include_str!("trading/list.js"),
            json!([id, shard, end, s, a, r, n, side, p]),
        )
    };
    let body: String = template.lines().map(str::trim).collect();
    let call = format!("{body}(...{args})");
    if json!(call).to_string().encode_utf16().count() > 1024 {
        return Err("invalid".into());
    }
    Ok(call)
}
fn receipt(data: &Value, id: &str) -> Reply {
    let row = if let Some(text) = data.as_str().and_then(|s| s.strip_prefix("gz:")) {
        if text.len() > 4096 {
            return Err("incomplete".into());
        }
        let raw = STANDARD.decode(text).map_err(|_| "incomplete")?;
        let reader = flate2::read::GzDecoder::new(&raw[..]);
        serde_json::from_reader(reader.take(2048)).unwrap_or(Value::Null)
    } else {
        data.clone()
    };
    if row[0] != id {
        return Ok(Value::Null);
    }
    let code = row[2].as_i64().ok_or("incomplete")?;
    let done = row[3].as_u64().is_some_and(|x| x > 0) || row[3].as_str().is_some_and(player_id);
    let status = if code != 0 {
        "txRejected"
    } else if done {
        "txConfirmed"
    } else {
        "txAccepted"
    };
    let mut report = json!({"status":status,"code":code,"tick":qty(&row[1])?,
        "filled":if done && code == 0 {&row[3]}else{&Value::Null}});
    // Hints from game Memory are untrusted. They never authorize a second intent.
    if code == -2 {
        let rooms: Vec<_> = row[5]
            .as_array()
            .into_iter()
            .flatten()
            .filter_map(Value::as_str)
            .filter(|s| loc(s).is_ok())
            .take(32)
            .collect();
        report["alternatives"] = json!(rooms);
    }
    Ok(report)
}
fn same_terms(old: &Value, new: &Value) -> bool {
    [
        "source",
        "destination",
        "owner",
        "recipient",
        "target",
        "fee",
        "price",
        "order",
        "commission",
    ]
    .iter()
    .all(|k| old[*k] == new[*k])
}
#[tauri::command]
pub(super) async fn trade_preview(
    api: State<'_, Gateway>,
    session: u64,
    shard: String,
    input: Value,
) -> Reply {
    let mut pending = api.trades.0.try_lock().map_err(|_| "txBusy")?;
    let q = quote(&api, session, &shard, &input).await?;
    let mut nonce = [0u8; 16];
    getrandom::fill(&mut nonce).map_err(|_| "unavailable")?;
    let id = format!("{:032x}", u128::from_ne_bytes(nonce));
    script(&q, &id, &shard, false)?;
    let reply = json!({"id":id,"quote":q});
    *pending = Some(Ticket {
        session,
        shard,
        id,
        start: Instant::now(),
        input,
        quote: q,
    });
    Ok(reply)
}
async fn console(api: &Gateway, t: &Ticket, q: &Value, verify: bool) -> Reply {
    let expression = script(q, &t.id, &t.shard, verify)?;
    let body = json!({"shard":t.shard,"hidden":true,"expression":expression});
    session_request(api, t.session, "user/console", Some(body), true).await
}
async fn result(api: &Gateway, t: &Ticket, q: &Value) -> Value {
    // The second command only matches a receipt. Never repeat a write on timeout.
    let path = format!("user/memory?shard={}&path={RECEIPT}", t.shard);
    let mut last = json!({"status":"txUnknown"});
    let mut checking = false;
    for _ in 0..4 {
        tokio::time::sleep(Duration::from_millis(4300)).await;
        let Ok(v) = session_request(api, t.session, &path, None, true).await else {
            break;
        };
        let Ok(r) = receipt(&v["data"], &t.id) else {
            break;
        };
        if r.is_null() {
            continue;
        }
        last = r;
        if last["status"] != "txAccepted" {
            break;
        }
        if !checking {
            checking = true;
            if console(api, t, q, true).await.is_err() {
                break;
            }
        }
    }
    last
}
#[tauri::command]
pub(super) async fn trade_submit(
    api: State<'_, Gateway>,
    session: u64,
    shard: String,
    id: String,
) -> Reply {
    let mut pending = api.trades.0.try_lock().map_err(|_| "txBusy")?;
    let t = Ticket::take(&mut pending, session, &shard, &id)?;
    let q = quote(&api, session, &shard, &t.input).await?;
    if !same_terms(&t.quote, &q) {
        return Err("txChanged".into());
    }
    if t.start.elapsed() >= WINDOW {
        return Err("txExpired".into());
    }
    match console(&api, &t, &q, false).await {
        Ok(_) => Ok(result(&api, &t, &q).await),
        Err(e) if e == "limited" || e == "denied" => Err(e),
        Err(_) => Ok(json!({"status":"txUnknown"})),
    }
}
