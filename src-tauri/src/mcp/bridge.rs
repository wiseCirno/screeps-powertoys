//! Local desktop rendezvous for stdio. No network listener, credential lookup
//! or disk queue. A client cannot submit a ticket or send raw game commands.
use super::{access, protocol, read, write, Reply};
use serde_json::{json, Value};
use std::{
    path::{Path, PathBuf},
    sync::Mutex,
    time::Duration,
};
use tauri::ipc::Channel;
use tokio::{
    io::{AsyncRead, AsyncReadExt, AsyncWrite, AsyncWriteExt},
    net::windows::named_pipe::{ClientOptions, ServerOptions},
    sync::oneshot,
    time::timeout,
};

const OFF: &str = "Enable desktop tools in PowerToys and keep the shared shard open.";
const LOST: &str = "Desktop connection lost.";
const UNCERTAIN: &str =
    "Desktop connection lost. If an action was approved, check the game before repeating.";
const MAX: usize = 2_000_000;
struct Listener {
    id: String,
    generation: Value,
    task: tokio::task::JoinHandle<()>,
    waiting: Option<(String, oneshot::Sender<Value>, Value)>,
    simulation: super::invasion::Cache,
}
static CURRENT: Mutex<Option<Listener>> = Mutex::new(None);
pub(super) fn nonce() -> Result<String, String> {
    let mut bytes = [0u8; 16];
    getrandom::fill(&mut bytes).map_err(|_| OFF)?;
    Ok(format!("{:032x}", u128::from_le_bytes(bytes)))
}
fn address(id: &str) -> String {
    format!(r"\\.\pipe\PowerToys-Screeps-{id}")
}
pub fn stop() {
    if let Some(old) = CURRENT.lock().unwrap().take() {
        old.task.abort()
    }
}
pub fn connected(auth: &Value) -> bool {
    CURRENT
        .lock()
        .unwrap()
        .as_ref()
        .is_some_and(|l| !l.task.is_finished() && l.generation == auth["generation"])
}
// Resolve the validated pipe request by its single-use id. The webview never
// supplies code, Memory, credentials or a substitute scenario to the worker.
pub(super) fn scenario(id: &Value) -> Result<(Value, super::invasion::Cache), String> {
    let guard = CURRENT.lock().unwrap();
    let listener = guard.as_ref().ok_or(OFF)?;
    let (waiting, tx, params) = listener.waiting.as_ref().ok_or(OFF)?;
    if *id != *waiting
        || tx.is_closed()
        || !matches!(
            params["name"].as_str(),
            Some("invasion_setup" | "simulate_invasion")
        )
    {
        return Err(LOST.into());
    }
    Ok((params.clone(), listener.simulation.clone()))
}
pub fn answer(data: Value, verify: bool) -> Reply {
    let mut guard = CURRENT.lock().unwrap();
    let listener = guard.as_mut().ok_or(OFF)?;
    let (id, tx, _) = listener.waiting.as_ref().ok_or(OFF)?;
    if data["id"] != *id || tx.is_closed() {
        return Err(LOST.into());
    }
    if !verify {
        let (_, tx, _) = listener.waiting.take().unwrap();
        tx.send(data).map_err(|_| LOST)?;
    }
    Ok(json!(true))
}
async fn receive(stream: &mut (impl AsyncRead + Unpin), limit: usize) -> Reply {
    let length = stream.read_u32().await.map_err(|_| LOST)? as usize;
    if length == 0 || length > limit {
        return Err("Payload too large".into());
    }
    let mut bytes = vec![0; length];
    stream.read_exact(&mut bytes).await.map_err(|_| LOST)?;
    serde_json::from_slice(&bytes).map_err(|_| "Invalid frame".into())
}
async fn send(stream: &mut (impl AsyncWrite + Unpin), data: &Value) -> Result<(), String> {
    let bytes = data.to_string().into_bytes();
    if bytes.len() > MAX {
        return Err("Payload too large".into());
    }
    stream
        .write_u32(bytes.len() as u32)
        .await
        .map_err(|_| LOST)?;
    stream.write_all(&bytes).await.map_err(|_| LOST)?;
    Ok(())
}
async fn forward(
    dir: &Path,
    auth: &Value,
    key: &str,
    channel: &Channel<Value>,
    frame: Value,
    logs: &crate::diagnostics::Logs,
) -> Reply {
    if frame["generation"] != auth["generation"] || access(dir) != *auth {
        return Err(OFF.into());
    }
    let params = &frame["params"];
    let spec = protocol::validate(params)?;
    if spec["_meta"]["source"] != "desktop" {
        return Err("Invalid tool".into());
    }
    let tool = spec["name"].as_str().unwrap_or("unknown");
    let start = std::time::Instant::now();
    logs.mcp(tool, None, None);
    let result = async {
        let id = nonce()?;
        let (tx, rx) = oneshot::channel();
        {
            let mut guard = CURRENT.lock().unwrap();
            let l = guard.as_mut().filter(|l| l.id == key).ok_or(OFF)?;
            l.waiting = Some((id.clone(), tx, params.clone()));
        }
        channel
            .send(json!({"id":id,"shard":auth["shard"],"params":params}))
            .map_err(|_| OFF)?;
        let reply = timeout(Duration::from_secs(150), rx)
            .await
            .map_err(|_| LOST)?
            .map_err(|_| LOST)?;
        if access(dir) != *auth {
            return Err(OFF.into());
        }
        if let Some(err) = reply["error"].as_str() {
            return Err(err.chars().take(250).collect());
        }
        Ok(reply["result"].clone())
    }
    .await;
    logs.mcp(
        tool,
        Some(start.elapsed().as_millis()),
        Some(result.is_ok()),
    );
    result
}

pub fn listen(
    dir: PathBuf,
    auth: Value,
    channel: Channel<Value>,
    logs: crate::diagnostics::Logs,
) -> Result<(), String> {
    stop();
    let id = nonce()?;
    let path = address(&id);
    let create = move |first| {
        ServerOptions::new()
            .first_pipe_instance(first)
            .reject_remote_clients(true)
            .create(&path)
    };
    let server = create(true).map_err(|_| OFF)?;
    write(
        &dir,
        "link",
        &json!({"pipe":id,"generation":auth["generation"]}),
    )?;
    let key = id.clone();
    let generation = auth["generation"].clone();
    let task = tokio::spawn(async move {
        let mut stream = server;
        while stream.connect().await.is_ok() {
            if let Ok(Ok(frame)) = timeout(
                Duration::from_secs(3),
                receive(&mut stream, protocol::LIMIT + 1024),
            )
            .await
            {
                use std::os::windows::io::AsRawHandle;
                let mut pid = 0;
                let _client = if unsafe {
                    windows_sys::Win32::System::Pipes::GetNamedPipeClientProcessId(
                        stream.as_raw_handle(),
                        &mut pid,
                    )
                } != 0
                {
                    Some(logs.track(pid, "mcpClient"))
                } else {
                    None
                };
                let reply = match forward(&dir, &auth, &key, &channel, frame, &logs).await {
                    Ok(data) => json!({"result":data}),
                    Err(err) => json!({"error":err}),
                };
                // Wait for the reader before disconnecting a byte-mode pipe.
                let _ = timeout(Duration::from_secs(5), async {
                    send(&mut stream, &reply).await?;
                    stream.read_u8().await.map_err(|_| LOST.to_owned())
                })
                .await;
            }
            // A disconnected Windows pipe can still have a buffered EOF or
            // pending read in the async driver. Never reuse it for another RPC.
            // Bind its successor before dropping the last handle to the name.
            let Ok(next) = create(false) else { break };
            let _ = stream.disconnect();
            stream = next;
        }
    });
    *CURRENT.lock().unwrap() = Some(Listener {
        id,
        generation,
        task,
        waiting: None,
        simulation: Default::default(),
    });
    Ok(())
}

pub fn call(dir: &Path, generation: &Value, params: &Value) -> Reply {
    let auth = access(dir);
    let link = read(dir, "link");
    if auth["live"] != true
        || auth["generation"] != *generation
        || link["generation"] != *generation
    {
        return Err(OFF.into());
    }
    let pipe = link["pipe"]
        .as_str()
        .filter(|s| s.len() == 32 && s.bytes().all(|b| b.is_ascii_hexdigit()))
        .ok_or(OFF)?;
    let rt = tokio::runtime::Builder::new_current_thread()
        .enable_all()
        .build()
        .map_err(|_| OFF)?;
    let read_only = protocol::validate(params)?["annotations"]["readOnlyHint"] == true;
    let result = rt.block_on(async {
        // Two clients can arrive while the previous frame is being acknowledged.
        // Retry only opening the pipe, never delivery of a tool call.
        let mut attempts = 0;
        let mut stream = loop {
            match ClientOptions::new().open(address(pipe)) {
                Ok(client) => break client,
                Err(e) if e.raw_os_error() == Some(231) => {
                    attempts += 1;
                    if attempts > 20 {
                        return Err("Desktop busy".into());
                    }
                    tokio::time::sleep(Duration::from_millis(25)).await;
                }
                Err(_) => return Err(OFF.into()),
            }
        };
        let body = json!({"generation":generation,"params":params});
        let response = timeout(Duration::from_secs(155), async {
            send(&mut stream, &body).await?;
            receive(&mut stream, MAX).await
        })
        .await
        .map_err(|_| LOST)??;
        let _ = stream.write_u8(1).await;
        if let Some(error) = response["error"].as_str() {
            return Err(error.into());
        }
        Ok(response["result"].clone())
    });
    match result {
        Err(e) if e == LOST && !read_only => Err(UNCERTAIN.into()),
        other => other,
    }
}
