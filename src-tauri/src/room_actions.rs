use super::{room, session_request, shard_name, Gateway, Reply};
use serde_json::{json, Value};
use tauri::State;

fn placement(shard: &str, name: &str, input: &Value) -> Reply {
    let kind = input["kind"].as_str().ok_or("invalid")?;
    if !shard_name(shard) || !room(name) {
        return Err("invalid".into());
    }
    let flag = kind == "flag";
    let range = if flag { 0..=49 } else { 1..=48 };
    let mut body = json!({"room":name,"shard":shard});
    for key in ["x", "y"] {
        let n = input[key].as_u64().ok_or("invalid")?;
        if !range.contains(&n) {
            return Err("invalid".into());
        }
        body[key] = json!(n);
    }
    if flag || kind == "spawn" {
        let label = input["name"].as_str().ok_or("invalid")?.trim();
        let max = if flag { 60 } else { 50 };
        if label.is_empty()
            || label.encode_utf16().count() > max
            || label.chars().any(char::is_control)
        {
            return Err("invalid".into());
        }
        body["name"] = json!(label);
    }
    if flag {
        for key in ["color", "secondaryColor"] {
            let color = input[key].as_u64().ok_or("invalid")?;
            if !(1..=10).contains(&color) {
                return Err("invalid".into());
            }
            body[key] = json!(color);
        }
    } else if buildable(kind) {
        body["structureType"] = json!(kind);
    } else {
        return Err("invalid".into());
    }
    Ok(body)
}

fn buildable(kind: &str) -> bool {
    matches!(
        kind,
        "extension"
            | "road"
            | "constructedWall"
            | "rampart"
            | "tower"
            | "container"
            | "storage"
            | "link"
            | "extractor"
            | "lab"
            | "terminal"
            | "factory"
            | "spawn"
            | "observer"
            | "powerSpawn"
            | "nuker"
    )
}

// A create-flag request with an existing name can move a flag in another
// room. Require a successful shard-wide name check before creating it.
#[tauri::command]
pub(super) async fn room_place(
    api: State<'_, Gateway>,
    session: u64,
    shard: String,
    name: String,
    input: Value,
) -> Reply {
    let body = placement(&shard, &name, &input)?;
    let flag = body.get("color").is_some();
    if let Some(label) = body.get("name") {
        let mut check = json!({"shard":shard,"name":label});
        let endpoint = if flag {
            "game/check-unique-flag-name"
        } else {
            check["type"] = json!("spawn");
            "game/check-unique-object-name"
        };
        session_request(
            &api,
            session,
            &format!("{endpoint}?shard={shard}"),
            Some(check),
            true,
        )
        .await?;
    }
    let endpoint = if flag {
        "game/create-flag"
    } else {
        "game/create-construction"
    };
    session_request(
        &api,
        session,
        &format!("{endpoint}?shard={shard}"),
        Some(body),
        true,
    )
    .await?;
    Ok(Value::Null)
}

// Flags are private to the session. Keep the exact name (including whitespace)
// and scope the request to the single room where the flag was inspected.
fn remove_flag(shard: &str, name: &str, input: &Value) -> Reply {
    let flag = input["name"].as_str().ok_or("invalid")?;
    if flag.is_empty() || flag.encode_utf16().count() > 60 || flag.chars().any(char::is_control) {
        return Err("invalid".into());
    }
    Ok(json!({"shard":shard,"room":name,"name":flag}))
}

// Match the exact object in a fresh, unfiltered room read. Never infer a
// demolition target from coordinates alone (e.g. a building under a rampart).
fn removal_intent(shard: &str, name: &str, player: &str, input: &Value, data: &Value) -> Reply {
    let kind = input["kind"].as_str().ok_or("invalid")?;
    let site = kind == "constructionSite";
    let structure = if site {
        input["structureType"].as_str().ok_or("invalid")?
    } else {
        kind
    };
    let id = input["id"]
        .as_str()
        .filter(|s| super::player_id(s))
        .ok_or("invalid")?;
    if !buildable(structure)
        || (!site && input["confirmation"] != name)
        || !["x", "y"]
            .iter()
            .all(|&k| input[k].as_u64().is_some_and(|v| v < 50))
    {
        return Err("invalid".into());
    }
    let rows = data["objects"].as_array().ok_or("incomplete")?;
    let object = rows.iter().find(|o| o["_id"] == id).ok_or("roomChanged")?;
    if object["type"] != kind
        || object["x"] != input["x"]
        || object["y"] != input["y"]
        || (!object["room"].is_null() && object["room"] != name)
        || (site && object["structureType"] != structure)
    {
        return Err("roomChanged".into());
    }
    let owned = rows
        .iter()
        .any(|o| o["type"] == "controller" && o["user"] == player);
    let action = if site {
        if object["user"] != player && !owned {
            return Err("roomChanged".into());
        }
        "removeConstructionSite"
    } else {
        if !owned || (kind == "constructedWall" && !object["decayTime"].is_null()) {
            return Err("roomChanged".into());
        }
        if rows.iter().any(|o| {
            matches!(o["type"].as_str(), Some("creep" | "powerCreep")) && o["user"] != player
        }) {
            return Err("roomHostile".into());
        }
        "destroyStructure"
    };
    Ok(json!({"room":name,"shard":shard,"_id":"room","name":action,
        "intent":[{"roomName":name,"id":id}]}))
}

#[tauri::command]
pub(super) async fn room_remove(
    api: State<'_, Gateway>,
    session: u64,
    shard: String,
    name: String,
    input: Value,
) -> Reply {
    if !shard_name(&shard) || !room(&name) || input["confirmed"] != true {
        return Err("invalid".into());
    }
    let (endpoint, body) = if input["kind"] == "flag" {
        ("game/remove-flag", remove_flag(&shard, &name, &input)?)
    } else {
        let data = session_request(
            &api,
            session,
            &format!("game/room-objects?shard={shard}&room={name}"),
            None,
            false,
        )
        .await
        .map_err(|e| match e.as_str() {
            "limited" | "denied" => e,
            _ => "incomplete".into(),
        })?;
        let current = api.session.lock().await;
        if current.id != session {
            return Err("denied".into());
        }
        let player = current.profile["id"].as_str().ok_or("denied")?;
        (
            "game/add-object-intent",
            removal_intent(&shard, &name, player, &input, &data)?,
        )
    };
    session_request(
        &api,
        session,
        &format!("{endpoint}?shard={shard}"),
        Some(body),
        true,
    )
    .await?;
    Ok(Value::Null)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn deletion_is_bound_to_one_target_and_rechecked_against_room() {
        let id = "0123456789abcdef01234567";
        let mut input =
            json!({"kind":"spawn","id":id,"x":23,"y":19,"confirmation":"W1N2","name":"unclaim"});
        let mut data = json!({"objects":[
            {"type":"controller","user":"me"},
            {"type":"rampart","x":23,"y":19,"_id":"other"},
            {"type":"spawn","x":23,"y":19,"_id":id,"room":"W1N2"}
        ]});
        let check =
            |input: &Value, data: &Value| removal_intent("shard2", "W1N2", "me", input, data);
        assert_eq!(
            check(&input, &data).unwrap(),
            json!({"_id":"room","shard":"shard2","room":"W1N2",
            "name":"destroyStructure","intent":[{"id":id,"roomName":"W1N2"}]})
        );
        for (key, bad) in [
            ("id", json!("other")),
            ("x", json!(24)),
            ("kind", json!("rampart")),
            ("confirmation", json!("W2N3")),
            ("confirmation", Value::Null),
            ("kind", json!("controller")),
        ] {
            let mut changed = input.clone();
            changed[key] = bad;
            assert!(check(&changed, &data).is_err());
        }
        data["objects"][1]["type"] = json!("creep");
        data["objects"][1]["user"] = json!("enemy");
        assert_eq!(check(&input, &data).unwrap_err(), "roomHostile");
        data["objects"][0]["user"] = json!("other");
        assert!(check(&input, &data).is_err());
        input = json!({"kind":"constructionSite","id":id,"structureType":"spawn","x":23,"y":19});
        assert!(check(&input, &data).is_err());
        data["objects"][2] = json!({"_id":id,"x":23,"y":19,"type":"constructionSite","structureType":"spawn","user":"me"});
        assert_eq!(
            check(&input, &data).unwrap()["name"],
            "removeConstructionSite"
        );
        data["objects"][2]["user"] = json!("other");
        assert!(check(&input, &data).is_err());
    }

    #[test]
    fn remove_only_the_named_flag() {
        assert_eq!(
            remove_flag(
                "shard2",
                "E1S1",
                &json!({"name":" a~b|c ","room":"E3S2","_id":"room"})
            )
            .unwrap(),
            json!({"room":"E1S1","shard":"shard2","name":" a~b|c "})
        );
        assert!(remove_flag("shard2", "E1S1", &json!({"name":""})).is_err());
    }

    #[test]
    fn validate_and_rebuild_room_actions() {
        let build = |input| placement("shard1", "W1N2", &input);
        let mut flag = json!({"kind":"flag","name":" Alpha ","x":0,"y":49,"color":10,"secondaryColor":4,"extra":1});
        let body = build(flag.clone()).unwrap();
        assert_eq!(
            body,
            json!({"room":"W1N2","shard":"shard1","name":"Alpha","x":0,"y":49,"color":10,"secondaryColor":4})
        );
        flag["color"] = json!(11);
        assert!(build(flag).is_err());
        let mut input = json!({"kind":"road","x":1,"y":48,"name":"ignored"});
        assert_eq!(
            build(input.clone()).unwrap(),
            json!({"room":"W1N2","shard":"shard1","structureType":"road","x":1,"y":48})
        );
        for v in [json!(0), json!(49), json!(1.5), json!("5")] {
            input["x"] = v;
            assert!(build(input.clone()).is_err());
        }
        for kind in ["spawn", "flag", "other", "controller", "game/remove-flag"] {
            assert!(build(json!({"kind":kind,"x":2,"y":3})).is_err());
        }
        assert!(placement("shard1?", "E1N2", &json!({"kind":"road","x":1,"y":1})).is_err());
    }
}
