# AAEI Disaster Recovery & Rollback Runbook

---

## 1. Backup Strategy

1. **Neon PostgreSQL (Authoritative System of Record):**
   - Rely on Neon Point-in-Time Recovery (PITR) branches for `Execution`, `ProblemSubmission`, `XpEvent`, `RatingEvent`, `ContestSubmission`, and `SimulationSubmission`.
   - Take a pre-migration Neon branch snapshot before running `prisma migrate deploy`.
2. **Redis (Ephemeral Queue + Pub/Sub + Rate Limits):**
   - Enable `appendonly yes` (`appendfsync everysec`) so queued BullMQ jobs survive Redis container restarts.
   - Redis is **not** authoritative for durable results; `Execution` rows in PostgreSQL remain recoverable.

---

## 2. Failure & Recovery Procedures

### Scenario A: All `aaei-worker` or `aaei-runner` Replicas Crash
- **Impact:** API continues accepting `Execution` jobs up to `EXECUTION_QUEUE_MAX_DEPTH`, then returns `503 EXECUTION_QUEUE_OVERLOADED` with `Retry-After: 10`.
- **Recovery:**
  1. Restart `aaei-runner` + `aaei-worker` pods/containers.
  2. BullMQ `stalledInterval` (`30s`) automatically re-queues in-flight jobs after `maxStalledCount = 1`.
  3. Idempotency (`Execution.status === "COMPLETED"` check + `ProblemSubmission.idempotencyKey`) prevents duplicate submissions on replay.

### Scenario B: Jobs Exhaust Retries -> `aaei-dead-letter`
- **Detection:** Monitor `queues.deadLetter` in `GET /api/v1/execution/health`.
- **Recovery:**
  1. Inspect `AaeiDeadLetterPayload` (`failureCategory`, `failureCode`, `executionId`).
  2. Fix root cause (e.g., missing compiler binary or runner secret mismatch).
  3. Re-open affected `Execution` rows (`status = 'QUEUED'`, `attempts = 0`) and re-enqueue via admin replay script.

### Scenario C: Redis Outage
- **Behavior:**
  - `RedisExecutionRateLimitGuard` degrades cleanly to per-instance in-memory rate windows.
  - `ExecutionApiService` marks un-queued `Execution` rows as `FAILED` (`attempts = 0`) and returns `503` with `Retry-After`.
  - Clients retrying with the same `Idempotency-Key` automatically reopen and re-enqueue `FAILED (attempts = 0)` rows once Redis recovers.

---

## 3. Rollback Procedure

1. **Frontend Rollback:** Redeploy previous Cloudflare Workers deployment (`wrangler rollback`).
2. **Worker / Runner Rollback:** Pin `aaei-worker` and `aaei-runner` container tags to the previous verified release SHA in `aaei-worker-runner-deployment.yaml` and run `kubectl rollout undo deployment/aaei-execution-worker`.
3. **Database Schema Note:** Migration `20261210120000_aaei_execution_api` is strictly additive (`CREATE TABLE "Execution"`, `ALTER TYPE ... ADD VALUE`), so rolling back application code does **not** require destructive `DROP TABLE` rollbacks.
