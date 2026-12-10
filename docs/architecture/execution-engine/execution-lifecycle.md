# AlgoArena Execution Infrastructure (AAEI) — Execution Lifecycle & Failure Handling

**Status:** Phase 1 Design Complete  
**Date:** 2026-12-10  
**Related Docs:** [System Architecture](./system-architecture.md) · [Security Architecture](./security-architecture.md) · [Technology Decisions](./technology-decisions.md)

---

## 1. Unified Execution State Machine

Every execution job (whether `QUICK_RUN` or `SUBMISSION`) transitions strictly along validated states persisted in PostgreSQL and streamed via Redis Pub/Sub -> SSE:

```mermaid
stateDiagram-v2
  [*] --> QUEUED: Validated & persisted (Idempotency checked)
  QUEUED --> ASSIGNED: Worker claims BullMQ job
  QUEUED --> CANCELLED: User cancels before pickup
  QUEUED --> FAILED: Queue enqueue failure / TTL expired

  ASSIGNED --> COMPILING: Dispatched to Rust runner (compiled langs)
  ASSIGNED --> RUNNING: Dispatched to Rust runner (interpreted quick run)
  ASSIGNED --> TESTING: Dispatched to Rust runner (interpreted multi-test)
  ASSIGNED --> CANCELLED: Cancelled before sandbox boot

  COMPILING --> TESTING: Compile succeeded (SUBMISSION / multi-test)
  COMPILING --> RUNNING: Compile succeeded (QUICK_RUN)
  COMPILING --> COMPLETED: Compile failed (verdict = COMPILATION_ERROR)
  COMPILING --> FAILED: Internal compiler/sandbox infra error
  COMPILING --> CANCELLED: Cooperative cancel / SIGKILL

  RUNNING --> COMPLETED: Run finished (AC / TLE / MLE / RE / OLE)
  RUNNING --> FAILED: Sandbox infra crash
  RUNNING --> CANCELLED: User cancel requested

  TESTING --> COMPLETED: All tests pass or fail-fast reached (AC / WA / TLE / MLE / RE / OLE)
  TESTING --> QUEUED: Retryable infra error (attempts < maxAttempts)
  TESTING --> FAILED: Non-retryable error or retries exhausted -> DLQ
  TESTING --> CANCELLED: User cancel requested
```

### State Ownership
- **Durable States (`ExecutionJobStatus` in PostgreSQL):** `QUEUED`, `PROCESSING` (maps sub-phases `ASSIGNED`, `COMPILING`, `RUNNING`, `TESTING`), `COMPLETED`, `FAILED`, `CANCELLED`.
- **Granular Live Phases (Redis Pub/Sub + SSE):** `QUEUED`, `ASSIGNED`, `COMPILING`, `RUNNING`, `TESTING`, `COMPLETED`, `FAILED`, `CANCELLED`.

---

## 2. Separate Workflows: `QUICK_RUN` vs `SUBMISSION`

### 2.1 `QUICK_RUN` Workflow (`Run Code`)
1. Client sends `POST /api/v1/executions/run` (or compatibility `POST /problems/:slug/run` or `/simulation-arena/problems/:codeOrSlug/run`).
2. Gateway checks auth (`AuthenticationGuard`, `AuthOriginGuard`), Redis rate limits (20/min/user), code size (`<= 50 KB`), stdin (`<= 64 KB`), and language support.
3. Creates `ExecutionJob` (`kind = QUICK_RUN`, optional TTL retention e.g. 24h cleanup). **Does NOT create a `ProblemSubmission` or touch XP/rating/contest scores.**
4. Enqueues onto high-priority `quick-run` BullMQ lane (`priority: 1`).
5. Worker dispatches to Rust `aaei-runner` with user/sample stdin **only** (never passes hidden test cases).
6. Rust runner creates isolated sandbox, compiles once if needed, runs against stdin with server limits (default e.g. `2,000 ms`, `256 MB`, `64 KB` stdout/stderr cap), destroys sandbox, returns structured `RunResult`.
7. Worker updates `ExecutionJob` (`COMPLETED`) and emits SSE `COMPLETED` event.

### 2.2 `SUBMISSION` Workflow (`Submit Solution`)
1. Client sends `POST /api/v1/executions/submit` with `Idempotency-Key` (or `/problems/:slug/jobs`, `/contests/:slug/problems/:problemSlug/jobs`, `/simulation-arena/problems/:codeOrSlug/submit`).
2. Gateway validates auth, problem status (`PUBLISHED` + `PUBLIC`, or active `Contest` window & registration), Redis rate limit (10/min/user), and source size.
3. Checks `(userId, idempotencyKey)` + SHA-256 `requestHash`:
   - Matching key & hash -> returns existing job (`idempotentReplay: true`) without duplicating work.
   - Matching key & different hash -> HTTP `409 Conflict`.
4. Persists `ExecutionJob` (`kind = SUBMIT`, `status = QUEUED`) inside DB, then pushes `{ executionJobId, priority }` into BullMQ (`contest` priority > `submission` priority).
5. Worker marks job `PROCESSING` (`attempts += 1`), fetches immutable `ProblemVersion` limits and ordered `ProblemTestCase[]` (`SAMPLE` + `HIDDEN`) from PostgreSQL, and transmits job + test cases to `aaei-runner` over authenticated internal link.
6. Rust runner:
   - **Compile Phase:** Compiles source code inside an isolated build sandbox (`compileTimeoutMs` e.g. `10,000 ms`, compile memory cap `512 MB`). On non-zero exit -> returns `COMPILATION_ERROR` cleanly (no infra error, no retry).
   - **Evaluate Phase:** Runs compiled artifact (or script) against each test case in isolated run sandboxes with per-test time/memory/output limits. Stops immediately on first non-`ACCEPTED` test unless problem uses partial scoring.
   - **Cleanup:** Unmounts/destroys compile & test workdirs unconditionally (`Drop` RAII guard in Rust).
7. Worker computes `verdict`, `passedTestCases`, `totalTestCases`, `executionTimeMs`, `memoryKb`, and inside a **single PostgreSQL transaction**:
   - Creates `ProblemSubmission` (using unique `idempotencyKey = "runner-job-" + executionJob.id` so duplicate delivery cannot create duplicate submissions).
   - Updates `ExecutionJob` (`status = COMPLETED`, `submissionId`, normalized `result` — stripped of hidden test inputs/outputs).
   - Triggers gamification XP/rating award (`FIRST_ACCEPTED_SOLVE`) / `ContestSubmission` scoring / `SimulationUserStat` update as applicable.

---

## 3. Verdict Precedence & Error Taxonomy

AAEI enforces strict separation between **User Code Outcomes** (`COMPLETED`) and **Infrastructure Failures** (`FAILED`):

| Category | Code | Retried? | Exposed to User? |
|---|---|---|---|
| **User Verdict** | `ACCEPTED` (`AC`) | No | Yes (time, memory, passed count) |
| **User Verdict** | `WRONG_ANSWER` (`WA`) | No | Yes (failed sample diff if sample test; index/count only for hidden tests) |
| **User Verdict** | `COMPILATION_ERROR` (`CE`) | No | Yes (sanitized compiler stderr capped at 16 KB, stripped of internal runner paths) |
| **User Verdict** | `TIME_LIMIT_EXCEEDED` (`TLE`) | No | Yes |
| **User Verdict** | `MEMORY_LIMIT_EXCEEDED` (`MLE`) | No | Yes |
| **User Verdict** | `RUNTIME_ERROR` (`RE`) | No | Yes (signal name / safe exit code / sanitized stderr) |
| **User Verdict** | `OUTPUT_LIMIT_EXCEEDED` (`OLE`) | No | Yes |
| **Validation Error** | `INVALID_LANGUAGE`, `PAYLOAD_TOO_LARGE`, `CONFLICT` | No | Yes (`400`/`409`) |
| **Capacity Error** | `RATE_LIMITED`, `EXECUTION_QUEUE_OVERLOADED` | Client retry after `Retry-After` | Yes (`429`/`503`) |
| **Infra Error** | `SANDBOX_BOOT_FAILED`, `RUNNER_UNREACHABLE`, `RUNNER_TIMEOUT`, `STORAGE_ERROR`, `INTERNAL_ERROR` | Yes (up to 3 attempts, exp backoff) | Safe generic message (`"Execution failed after automatic retries."`); full stack stays in server logs/DLQ only |

---

## 4. Failure, Retry & Crash Recovery Guarantees

1. **API -> Redis Crash Gap:** If `ExecutionJob` is created in Postgres (`QUEUED`) and Redis fails before `queue.add()`, API immediately marks `ExecutionJob` (`FAILED`, `attempts = 0`). A subsequent client retry with the same `Idempotency-Key` detects `FAILED && attempts === 0` (existing `ExecutionJobsService.handleExistingJob` logic) and safely re-opens and enqueues it.
2. **Worker Process Crash Mid-Job:**
   - BullMQ `stalledInterval = 30_000 ms`, `maxStalledCount = 1` detects unresponsive workers and re-queues the job.
   - Worker checks `record.status === "COMPLETED"` before executing (idempotent short-circuit if Postgres committed before Redis ACK completed).
   - Worker runs active cleanup on `SIGINT`/`SIGTERM`: stops pulling new BullMQ jobs, requests cancellation/drain on active Rust sandboxes within grace period, disconnects Redis & Prisma cleanly.
3. **Terminal Failure -> Dead-Letter Queue (DLQ):**
   - After `maxAttempts = 3` (`1s -> 2s -> 4s` exponential backoff), `handleTerminalExecutionFailure` atomically marks Postgres `ExecutionJob.status = FAILED` (`WHERE status != 'COMPLETED'`) and writes an idempotent record (`jobId: "dead-" + executionJobId`) to `code-execution-dead-letter`.
4. **Cooperative Cancellation (`POST /api/v1/executions/:id/cancel`):**
   - Checks job ownership.
   - If `QUEUED`: atomically transitions DB `QUEUED -> CANCELLED` (`UPDATE ... WHERE status = 'QUEUED'`) and removes BullMQ job from waiting queue.
   - If `PROCESSING`: sets cancellation flag in Redis (`aaei:cancel:<executionId>`) and calls `POST /internal/v1/runner/cancel/:executionId` on the assigned worker's runner; Rust runner kills sandbox cgroup (`cgroup.kill = 1` / `SIGKILL` process group), deletes temp dir, and returns `CANCELLED` (never persists an `ACCEPTED`/`RE` verdict after cancel).
5. **Live Status Reconnection (SSE):**
   - `GET /api/v1/executions/:executionId/events` immediately emits the authoritative snapshot from PostgreSQL upon connection, then subscribes to Redis channel `aaei:events:<executionId>` until terminal state (`COMPLETED` | `FAILED` | `CANCELLED`) or disconnect, eliminating race windows if the SSE client connects slightly after `QUEUED -> ASSIGNED`.
