# AAEI Production Deployment Guide

**Date:** 2026-12-10  
**Related Manifests:**  
- [docker-compose.aaei.yml](file:///d:/newdata/New%20folder/New%20folder/infrastructure/deployment/docker-compose.aaei.yml)  
- [aaei-worker-runner-deployment.yaml](file:///d:/newdata/New%20folder/New%20folder/infrastructure/kubernetes/aaei-worker-runner-deployment.yaml)  
- [Dockerfile.runner](file:///d:/newdata/New%20folder/New%20folder/infrastructure/docker/Dockerfile.runner)  
- [Dockerfile.worker](file:///d:/newdata/New%20folder/New%20folder/infrastructure/docker/Dockerfile.worker)  
- [.env.aaei.example](file:///d:/newdata/New%20folder/New%20folder/infrastructure/deployment/.env.aaei.example)

---

## 1. Pre-Deployment Security & Infrastructure Checklist

Before exposing AAEI execution endpoints publicly:
- [ ] Verify `AAEI_RUNNER_SHARED_SECRET` is a strong random secret (>= 32 bytes), set identically on `aaei-worker` and `aaei-runner`, and never exposed to `apps/web`.
- [ ] Verify `aaei-runner` is **not** exposed to the public internet (bind `127.0.0.1:9090` in co-located pods or private VPC network).
- [ ] Verify `aaei-runner` environment contains **zero** `DATABASE_URL`, `DIRECT_URL`, `REDIS_URL`, `AI_API_KEY`, or OAuth secrets.
- [ ] Verify Redis runs with `--maxmemory-policy noeviction` and AOF persistence (`appendonly yes`).
- [ ] Verify Linux host/node supports `cgroups v2` (`/sys/fs/cgroup/cgroup.controllers`) and `seccomp-profile.json`.

---

## 2. Step-by-Step Rollout Order

### Step 1: Apply Additive Database Migration (Neon PostgreSQL)
```bash
# Requires DIRECT_URL pointing to Neon direct (non-pooled) endpoint
pnpm --filter @algoarenaai/database db:deploy
pnpm --filter @algoarenaai/database db:status
```
This applies `20261210120000_aaei_execution_api` (`Execution` table, `ExecutionJobStatus.CANCELLED`, and `ProblemLanguage` values).

### Step 2: Deploy Redis + Linux Worker & Runner Stack
Using Docker Compose (single/multi-VM Linux host):
```bash
cp infrastructure/deployment/.env.aaei.example .env.aaei
# Populate DATABASE_URL, REDIS_URL, AAEI_RUNNER_SHARED_SECRET
docker compose -f infrastructure/deployment/docker-compose.aaei.yml --env-file .env.aaei up -d --build
```
Or using Kubernetes + KEDA (`infrastructure/kubernetes/aaei-worker-runner-deployment.yaml`):
1. Create secret `aaei-secrets` (`runner-shared-secret`, `redis-url`, `database-url`).
2. `kubectl apply -f infrastructure/kubernetes/aaei-worker-runner-deployment.yaml`

### Step 3: Verify Worker Heartbeats & Runner Health
- Call `GET /api/v1/execution/health` on the API: confirm `status: "ok"`, `queueConfigured: true`, `activeWorkers >= 1`.
- Inspect `aaei-worker` logs for `[AaeiWorker] Started (...) listening on aaei-quick-run, aaei-contest, aaei-submission`.

### Step 4: Deploy API (`apps/api`) & Frontend (`apps/web`)
- Ensure `REDIS_URL`, `EXECUTION_QUEUE_MAX_DEPTH`, and `EXECUTION_MAX_CONCURRENT_PER_USER` are configured on Render (`apps/api`).
- Build and deploy `apps/web` to Cloudflare Workers (`pnpm --filter web build` / `wrangler deploy`).
