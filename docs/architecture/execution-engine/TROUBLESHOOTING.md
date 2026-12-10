# AAEI Troubleshooting Guide

| Symptom | Likely Cause | Resolution |
|---|---|---|
| `GET /api/v1/execution/health` shows `activeWorkers: 0` | `aaei-worker` is down or `REDIS_URL` differs between `apps/api` and `aaei-worker` | Verify `REDIS_URL` matches and check `aaei-worker` logs for Redis connection errors. |
| Runner returns `401 Unauthorized` (`RUNNER_AUTH_FAILED`) | `AAEI_RUNNER_SHARED_SECRET` mismatch or clock skew > 30s between worker & runner | Ensure identical `AAEI_RUNNER_SHARED_SECRET` and NTP time sync (or co-located pod). |
| `SANDBOX_BOOT_FAILED: Linux kernel namespaces and cgroups v2 are required` | `aaei-runner` was started on macOS/Windows natively instead of Linux | Run `aaei-runner` inside Linux Docker (`Dockerfile.runner`), WSL2, or a Linux VM/pod. |
| `COMPILER_UNAVAILABLE` / language marked unavailable in `/runner/health` | Compiler binary (`g++`, `gcc`, `python3`, `javac`, `node`) missing from `$PATH` | Use `infrastructure/docker/Dockerfile.runner` which pre-installs all Phase 7 toolchains. |
| SSE `/executions/:id/events` stalls behind reverse proxy | Nginx/Cloudflare proxy buffering SSE chunks | Verify `X-Accel-Buffering: no` and `Cache-Control: no-cache, no-transform` headers (already set by `ExecutionsController`); client auto-falls back to polling `GET /executions/:id`. |
| Frequent `503 EXECUTION_QUEUE_OVERLOADED` | Queue depth reached `EXECUTION_QUEUE_MAX_DEPTH` (`5000`) | Scale `aaei-worker` + `aaei-runner` replicas via KEDA or increase `AAEI_MAX_CONCURRENT_SANDBOXES` on larger hosts. |
