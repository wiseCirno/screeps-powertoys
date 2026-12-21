//! Narrow client for existing modules. No branch activation, deletion or live eval.
use super::{session_request, Gateway, Reply};
use serde_json::{json, Value};
use tauri::State;

fn valid_branch(name: &str) -> bool {
    !name.trim().is_empty()
        && name.len() <= 512
        && !name.starts_with('$')
        && !name.chars().any(char::is_control)
}

#[tauri::command]
pub(super) async fn script_branches(api: State<'_, Gateway>, session: u64) -> Reply {
    let data = session_request(&api, session, "user/branches", None, false).await?;
    let list = data["list"].as_array().ok_or("incomplete")?;
    let branches = list.iter().filter_map(|item| {
        let branch = item["branch"].as_str().filter(|s| valid_branch(s))?;
        Some(json!({"branch":branch,"activeWorld":item["activeWorld"] == true || item["activeWorld"] == 1}))
    }).collect();
    Ok(Value::Array(branches))
}

fn code_path(branch: &str) -> Result<String, String> {
    if !valid_branch(branch) {
        return Err("invalid".into());
    }
    let mut url = reqwest::Url::parse("https://screeps.com/api/user/code").unwrap();
    url.query_pairs_mut().append_pair("branch", branch);
    Ok(format!("user/code?{}", url.query().unwrap()))
}

fn modules(mut data: Value, branch: &str) -> Reply {
    if data.get("branch").is_some_and(|b| b != branch) || !data["modules"].is_object() {
        return Err("incomplete".into());
    }
    Ok(data["modules"].take())
}

async fn fetch(api: &Gateway, session: u64, branch: &str) -> Reply {
    let path = code_path(branch)?;
    let data = session_request(api, session, &path, None, false).await?;
    modules(data, branch)
}

pub(super) async fn active(api: &Gateway, session: u64) -> Result<(String, Value), String> {
    let data = session_request(api, session, "user/branches", None, false).await?;
    let branch = data["list"]
        .as_array()
        .and_then(|list| {
            list.iter()
                .find(|b| b["activeWorld"] == true || b["activeWorld"] == 1)
        })
        .and_then(|b| b["branch"].as_str())
        .ok_or("simNoBranch")?;
    let files = fetch(api, session, branch).await?;
    if !files["main"].is_string() {
        return Err("simNoBranch".into());
    }
    Ok((branch.into(), files))
}

#[tauri::command]
pub(super) async fn script_read(api: State<'_, Gateway>, session: u64, branch: String) -> Reply {
    let mut files = fetch(&api, session, &branch).await?;
    // Binary assets are not text. Keep only their names in the editor.
    for file in files.as_object_mut().unwrap().values_mut() {
        if !file.is_string() {
            *file = Value::Null;
        }
    }
    Ok(files)
}

fn replace(mut files: Value, name: &str, expected: &str, code: String) -> Reply {
    let Some(entry) = files.get_mut(name) else {
        return Err("staleScript".into());
    };
    if entry.as_str() != Some(expected) {
        return Err("staleScript".into());
    }
    if expected == code {
        return Err("invalid".into());
    }
    *entry = Value::String(code);
    Ok(files)
}

#[tauri::command]
pub(super) async fn script_save(
    api: State<'_, Gateway>,
    session: u64,
    branch: String,
    name: String,
    expected: String,
    code: String,
) -> Reply {
    // The API replaces the entire branch. Re-read right before this explicit
    // write so changes in other modules and opaque binary assets survive.
    let files = fetch(&api, session, &branch).await?;
    let files = replace(files, &name, &expected, code)?;
    let payload = json!({"branch":branch,"modules":files});
    session_request(&api, session, "user/code", Some(payload), true).await?;
    Ok(Value::Null)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn branch_is_literal_and_scoped() {
        assert_eq!(
            code_path("test/&branch=2").unwrap(),
            "user/code?branch=test%2F%26branch%3D2"
        );
        for branch in ["", "$activeWorld", "hello\n"] {
            assert!(code_path(branch).is_err());
        }
        assert!(modules(json!({"branch":"other","modules":{}}), "default").is_err());
        assert!(modules(json!({"branch":"default"}), "default").is_err());
    }
    #[test]
    fn commit_replaces_only_an_unchanged_text_module() {
        let files = json!({"main":"old","other":"fresh","wasm":{"binary":"AQID"}});
        for (key, old) in [("main", "stale"), ("missing", ""), ("wasm", "")] {
            assert_eq!(
                replace(files.clone(), key, old, "changed".into()).unwrap_err(),
                "staleScript"
            );
        }
        let new = replace(files, "main", "old", "new".into()).unwrap();
        assert_eq!(
            new,
            json!({"main":"new","other":"fresh","wasm":{"binary":"AQID"}})
        );
    }
}
