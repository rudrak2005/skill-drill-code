mod auth;

use aaei_protocol::{
    RunnerCancelRequest, RunnerCancelResponse, RunnerExecuteRequest, RunnerExecuteResponse,
    RunnerHealthResponse, EXECUTION_PROTOCOL_VERSION,
};
use aaei_runtime::{execute_job, RuntimeRegistry};
use axum::{
    body::Bytes,
    extract::{Path, State},
    http::{HeaderMap, StatusCode},
    routing::{get, post},
    Json, Router,
};
use std::{
    collections::HashMap,
    net::SocketAddr,
    sync::{
        atomic::{AtomicU64, Ordering},
        Arc,
    },
};
use tokio::sync::{watch, Mutex, Semaphore};

struct AppState {
    runner_id: String,
    shared_secret: String,
    max_concurrent: usize,
    semaphore: Arc<Semaphore>,
    registry: RuntimeRegistry,
    active_cancels: Mutex<HashMap<String, watch::Sender<bool>>>,
    executions_total: AtomicU64,
    infra_errors_total: AtomicU64,
}

fn check_auth(state: &AppState, headers: &HeaderMap, raw_body: &str) -> Result<(), StatusCode> {
    let auth = headers.get("authorization").and_then(|v| v.to_str().ok());
    let ts = headers.get("x-aaei-timestamp").and_then(|v| v.to_str().ok());
    let sig = headers.get("x-aaei-signature").and_then(|v| v.to_str().ok());

    auth::verify_internal_request(&state.shared_secret, auth, ts, sig, raw_body, None)
        .map_err(|_| StatusCode::UNAUTHORIZED)
}

async fn health(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<Json<RunnerHealthResponse>, StatusCode> {
    check_auth(&state, &headers, "")?;

    let available_permits = state.semaphore.available_permits();
    let active_sandboxes = state.max_concurrent.saturating_sub(available_permits) as u32;
    let is_linux = cfg!(target_os = "linux");

    Ok(Json(RunnerHealthResponse {
        protocol_version: EXECUTION_PROTOCOL_VERSION.to_string(),
        runner_id: state.runner_id.clone(),
        status: if is_linux { "ok" } else { "degraded" }.to_string(),
        cgroup_v2_enabled: is_linux && std::path::Path::new("/sys/fs/cgroup/cgroup.controllers").exists(),
        namespaces_enabled: is_linux,
        seccomp_enabled: is_linux,
        active_sandboxes,
        max_concurrent_sandboxes: state.max_concurrent as u32,
        languages: state.registry.probe_installed_runtimes(),
    }))
}

async fn cancel_execution(
    State(state): State<Arc<AppState>>,
    Path(execution_id): Path<String>,
    headers: HeaderMap,
    body: Bytes,
) -> Result<Json<RunnerCancelResponse>, StatusCode> {
    let raw_body = std::str::from_utf8(&body).map_err(|_| StatusCode::BAD_REQUEST)?;
    check_auth(&state, &headers, raw_body)?;

    let _req: RunnerCancelRequest =
        serde_json::from_str(raw_body).map_err(|_| StatusCode::BAD_REQUEST)?;

    let mut map = state.active_cancels.lock().await;
    let found = if let Some(tx) = map.remove(&execution_id) {
        let _ = tx.send(true);
        true
    } else {
        false
    };

    Ok(Json(RunnerCancelResponse {
        protocol_version: EXECUTION_PROTOCOL_VERSION.to_string(),
        execution_id,
        found,
        terminated: found,
        killed_processes: if found { 1 } else { 0 },
        cgroup_destroyed: found,
    }))
}

async fn execute(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
    body: Bytes,
) -> Result<Json<RunnerExecuteResponse>, StatusCode> {
    let raw_body = std::str::from_utf8(&body).map_err(|_| StatusCode::BAD_REQUEST)?;
    check_auth(&state, &headers, raw_body)?;

    let req: RunnerExecuteRequest =
        serde_json::from_str(raw_body).map_err(|_| StatusCode::BAD_REQUEST)?;

    let _permit = state
        .semaphore
        .acquire()
        .await
        .map_err(|_| StatusCode::SERVICE_UNAVAILABLE)?;

    let (cancel_tx, cancel_rx) = watch::channel(false);
    {
        let mut map = state.active_cancels.lock().await;
        map.insert(req.execution_id.clone(), cancel_tx);
    }

    let exec_id = req.execution_id.clone();
    state.executions_total.fetch_add(1, Ordering::Relaxed);
    let response = execute_job(&state.registry, &state.runner_id, req, cancel_rx).await;
    if response.infra_error.is_some() {
        state.infra_errors_total.fetch_add(1, Ordering::Relaxed);
    }

    let mut map = state.active_cancels.lock().await;
    map.remove(&exec_id);

    Ok(Json(response))
}

async fn metrics(
    State(state): State<Arc<AppState>>,
    headers: HeaderMap,
) -> Result<(StatusCode, String), StatusCode> {
    check_auth(&state, &headers, "")?;
    let available = state.semaphore.available_permits();
    let active = state.max_concurrent.saturating_sub(available);
    let total = state.executions_total.load(Ordering::Relaxed);
    let errors = state.infra_errors_total.load(Ordering::Relaxed);
    let body = format!(
        "# HELP aaei_runner_active_sandboxes Currently active sandboxes.\n\
         # TYPE aaei_runner_active_sandboxes gauge\n\
         aaei_runner_active_sandboxes {active}\n\
         # HELP aaei_runner_max_concurrent_sandboxes Configured concurrency limit.\n\
         # TYPE aaei_runner_max_concurrent_sandboxes gauge\n\
         aaei_runner_max_concurrent_sandboxes {}\n\
         # HELP aaei_runner_executions_total Total executions dispatched to runner.\n\
         # TYPE aaei_runner_executions_total counter\n\
         aaei_runner_executions_total {total}\n\
         # HELP aaei_runner_infra_errors_total Total runner infrastructure errors.\n\
         # TYPE aaei_runner_infra_errors_total counter\n\
         aaei_runner_infra_errors_total {errors}\n",
        state.max_concurrent
    );
    Ok((StatusCode::OK, body))
}

#[tokio::main]
async fn main() {
    let bind_addr: SocketAddr = std::env::var("AAEI_RUNNER_BIND")
        .unwrap_or_else(|_| "127.0.0.1:9090".to_string())
        .parse()
        .expect("Valid AAEI_RUNNER_BIND socket address");

    let shared_secret = std::env::var("AAEI_RUNNER_SHARED_SECRET")
        .expect("AAEI_RUNNER_SHARED_SECRET is required");
    let max_concurrent: usize = std::env::var("AAEI_MAX_CONCURRENT_SANDBOXES")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(4)
        .clamp(1, 64);

    let runner_id = std::env::var("AAEI_RUNNER_ID")
        .unwrap_or_else(|_| format!("aaei-runner-{}", std::process::id()));

    let state = Arc::new(AppState {
        runner_id,
        shared_secret,
        max_concurrent,
        semaphore: Arc::new(Semaphore::new(max_concurrent)),
        registry: RuntimeRegistry::load(),
        active_cancels: Mutex::new(HashMap::new()),
        executions_total: AtomicU64::new(0),
        infra_errors_total: AtomicU64::new(0),
    });

    let app = Router::new()
        .route("/internal/v1/runner/health", get(health))
        .route("/internal/v1/runner/metrics", get(metrics))
        .route("/internal/v1/runner/execute", post(execute))
        .route("/internal/v1/runner/cancel/:executionId", post(cancel_execution))
        .with_state(state);

    println!("[aaei-runner] Listening on {bind_addr} (max_concurrent={max_concurrent})");
    let listener = tokio::net::TcpListener::bind(bind_addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
