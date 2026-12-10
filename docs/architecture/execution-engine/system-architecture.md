# AlgoArena Execution Infrastructure (AAEI) — Phase 1 System Architecture

**Status:** Phase 1 Design Complete (Verified Baseline for Phase 2)  
**Date:** 2026-12-10  
**Related Docs:**  
- [Phase 0 Audit](../existing-system-audit.md)  
- [Execution Lifecycle](./execution-lifecycle.md)  
- [Security Architecture](./security-architecture.md)  
- [Technology Decisions](./technology-decisions.md)  
- [Platform Baseline](../system-architecture.md)  
- [ADR-003 Runner Trust Boundaries](../../decisions/ADR-003-ai-and-runner-boundaries.md)

---

## 1. Architectural Vision & Confirmed Decisions

AAEI replaces all host-process code execution (`CodeExecutionService.executeLocal()` and `node:vm` runners) with an isolated, horizontally scalable multi-language execution infrastructure tailored to AlgoArenaAI's existing modular monolith:

1. **Control Plane (NestJS + PostgreSQL + BullMQ/Redis):** Remains the system of record for auth, RBAC, rate limits, idempotency, problem versions, hidden test retrieval, submission persistence, XP/rating ledger updates, contest scoring, and job state transitions.
2. **Execution Plane (Rust `aaei-runner` on Linux):** Isolated Rust systems daemon running exclusively on Linux hosts/containers (`cgroups v2` + Linux namespaces + `seccomp-bpf` + read-only rootfs), receiving bounded job payloads over an authenticated internal HTTP/Unix-socket boundary from the Worker Manager.
3. **Zero Trust Boundary:** The Rust runner holds **zero** database credentials (`DATABASE_URL`), **zero** Redis credentials, **zero** AI/OAuth secrets, and **zero** hidden test cases beyond the single active job payload supplied by the trusted Worker Manager.

---

## 2. End-to-End Architecture Diagram

```mermaid
flowchart TB
  User["User Browser (Next.js App Router on Cloudflare Workers)"]
  Edge["Next.js /api/v1 Rewrite Proxy"]
  Api["NestJS Execution API Gateway (apps/api)"]
  Auth["AuthenticationGuard + AuthOriginGuard + Redis RateLimiter"]
  SubSvc["Submission & Execution Manager (PostgreSQL via Prisma)"]
  Queue["Redis + BullMQ Queues\n(quick-run / submission / contest / dlq)"]
  Workers["Worker Manager Pool (Node/TS BullMQ Consumers)"]
  Runner["Rust Execution Engine (aaei-runner)\nAuthenticated Internal IPC/HTTP"]
  Sandbox["Linux Sandbox Per Run/Compile\nnamespaces + cgroups v2 + seccomp + tmpfs"]
  Compilers["Versioned Compilers & Runtimes\n(g++17/20, gcc, python3, jdk, node)"]
  Sse["SSE Live Status Stream + Metrics (/metrics)"]

  User --> Edge --> Api
  Api --> Auth --> SubSvc
  SubSvc -->|Durable Record| Pg[(Neon PostgreSQL)]
  SubSvc -->|Enqueue Job| Queue
  Queue -->|Pull by Priority| Workers
  Workers -->|Load Problem Tests| Pg
  Workers -->|Signed Internal Request| Runner
  Runner --> Sandbox --> Compilers
  Runner -->|Normalized Trace/Usage/Verdict Inputs| Workers
  Workers -->|Update Status + Create Submission| Pg
  Workers -->|Publish Stage Events| Queue
  Api -->|SSE Stream| Sse --> User
```

---

## 3. Module Boundaries & Monorepo Mapping

Adapting Part 13 of the specification cleanly to the existing monorepo (`pnpm-workspace.yaml`) without breaking existing imports:

| Layer | Location | Responsibility |
|---|---|---|
| **Shared Protocol Contracts** | `packages/execution-protocol/` *(Phase 2)* | Versioned TypeScript & JSON Schema definitions for requests, responses, states, error categories, cancellation, and SSE events (mirrored 1:1 by Rust `serde` structs). |
| **Language & Runtime Registry** | `packages/language-registry/` *(Phase 2/7)* | Declarative versioned runtime profiles (`CPP17`, `CPP20`, `C`, `PYTHON`, `JAVA`, `JAVASCRIPT`, future `RUST`, `GO`, `CSHARP`, `KOTLIN`): compile commands, runtime args, timeouts, memory multipliers, error parsers. |
| **Execution API Gateway** | `apps/api/src/modules/execution/` *(Phase 3)* | `/api/v1/executions/*` controllers, DTO validation, Redis-backed rate limits + `Retry-After`, idempotency, cancellation, SSE stream, plus backward-compatible adapters for `/problems/:slug/run`, `/problems/:slug/jobs`, `/contests/.../jobs`, and `/simulation-arena/...`. |
| **BullMQ Queue & Scheduler** | `apps/api/src/modules/execution/` + Redis *(Phase 4)* | Priority queues (`quick-run`, `submission`, `contest`), admission control, backpressure (`503 + Retry-After`), exponential backoff retries, dead-letter queue (`code-execution-dead-letter`). |
| **Node Worker Manager** | `apps/api/src/worker.ts` / `apps/worker/` *(Phase 5)* | Registers worker heartbeats, drains BullMQ jobs with bounded concurrency, fetches problem test cases from Neon PostgreSQL, enforces server-side limits, dispatches compiled payloads to Rust `aaei-runner`, handles cancellation & crash recovery, persists verdicts/submissions. |
| **Rust Sandbox & Engine** | `services/execution-runner/` (Rust Cargo workspace) *(Phase 2, 6, 7, 8, 9)* | Standalone Rust binary (`aaei-runner`): internal authenticated HTTP + Unix-socket server, cgroup v2 & namespace sandbox lifecycle, compiler manager, runtime manager, batch/single test-case runner, whitespace/float/custom output evaluator, verdict aggregator. |
| **Infrastructure & Monitoring** | `infrastructure/{docker,sandbox,redis,monitoring,kubernetes}` *(Phase 6, 11, 13)* | Multi-stage Linux sandbox Dockerfiles, seccomp profiles, Prometheus scrape configs, Grafana dashboards, Kubernetes/KEDA manifests. |

### Strict Dependency Rules
1. `services/execution-runner` (Rust) **never** imports or connects to PostgreSQL, Redis, S3, or external internet.
2. `apps/api` (HTTP web tier) **never** spawns compilers, user binaries, `child_process.spawn`, or `node:vm` on user input.
3. `apps/web` communicates exclusively via `/api/v1/*` HTTP + SSE; never holds worker secrets or runner URLs.

---

## 4. Public & Internal API Contracts (`/api/v1`)

All public responses follow the existing NestJS envelope (`ApiResponseInterceptor` / `ApiExceptionFilter`) with `requestId`.

### 4.1 Public Execution Endpoints (Authenticated Cookie Session + `AuthOriginGuard`)

| Method & Path | Purpose | Rate Limit / Idempotency |
|---|---|---|
| `POST /api/v1/executions/run` | Enqueues a `QUICK_RUN` execution (sample or custom input). Can return `202` with `executionId`, or optionally await a bounded fast-path window (`?waitMs=3000`) returning inline completion if finished cleanly, falling back to `202` + SSE/polling. | 20/min per user (Redis); optional `Idempotency-Key` |
| `POST /api/v1/executions/submit` | Enqueues an official `SUBMISSION` against published problem version's sample + hidden tests (or `mode: "simulation"` for Simulation Arena). | 10/min per user (Redis); mandatory/recommended `Idempotency-Key` |
| `GET /api/v1/executions/:executionId` | Returns execution status, phase, normalized metrics, compiler output, and user-safe test summary (never exposing hidden test inputs/expected outputs). Scoped to owning `userId` (or admin). | Authenticated owner check |
| `GET /api/v1/executions/:executionId/events` | `text/event-stream` (SSE) delivering live phase transitions (`QUEUED`, `ASSIGNED`, `COMPILING`, `RUNNING`, `TESTING`, terminal state) with `Last-Event-ID` / current-state catch-up on reconnect. | Authenticated owner check |
| `POST /api/v1/executions/:executionId/cancel` | Requests cooperative cancellation (`QUEUED` removed immediately; active `COMPILING`/`RUNNING` signaled to Rust runner -> `CANCELLED`). | Authenticated owner check |
| `GET /api/v1/submissions/:submissionId` | Returns durable submission record, verdict, passed/total count, time/memory usage, and safe failure diagnostics. | Authenticated owner check |
| `GET /api/v1/execution/health` | Public-safe readiness summary (`ok` / `degraded`, queue availability without leaking hostnames/secrets). | `@Public()` |

### 4.2 Legacy Compatibility Mapping (Preserving Zero-Downtime Frontend Migration)

| Existing Route | Target Phase 3–10 Behavior |
|---|---|
| `POST /api/v1/problems/:slug/run` | Proxies internally to `ExecutionGateway.quickRun()` through the Rust runner (removes `executeLocal()` from API process). |
| `POST /api/v1/problems/:slug/submit` & `/jobs` | Routes through unified `ExecutionJobsService` -> BullMQ -> Rust runner; maintains existing response shape for `problem-workspace.tsx`. |
| `POST /api/v1/contests/:slug/problems/:problemSlug/jobs` | Uses priority `"contest"` queue with existing contest window & registration checks. |
| `POST /api/v1/simulation-arena/problems/:codeOrSlug/run` | Routes through `ExecutionGateway.quickRun()` (Rust runner). |
| `POST /api/v1/simulation-arena/problems/:codeOrSlug/submit` | Evaluates user source code against server-stored `SimulationProblem` sample & hidden test cases via Rust runner before persisting `SimulationSubmission` and updating `SimulationUserStat` (closes client-trust cheat gap). |
| `Workspace` / `Playback` / `ProjectBuilder` (`node:vm`) | Scheduled post-DSA migration onto the JS profile in `aaei-runner` (`EXECUTION_MODE=script`), eliminating all `node:vm` usage. |

### 4.3 Internal Service-to-Service API (Worker Manager <-> Rust `aaei-runner`)

Authenticated via `Authorization: Bearer <AAEI_RUNNER_SHARED_SECRET>` + `X-AAEI-Signature` (HMAC-SHA256 timestamp + body signature), served on private VPC / `127.0.0.1` / Unix domain socket only:

- `POST /internal/v1/runner/execute` — Executes compile + run/evaluate batch inside ephemeral sandbox for one job.
- `POST /internal/v1/runner/cancel/:executionId` — Terminates active sandbox process group / cgroup cleanly.
- `GET /internal/v1/runner/health` — Reports runner version, supported compilers + verified tool versions, active sandboxes, capacity slots, and cgroup capability status.
- `GET /internal/v1/runner/metrics` — Prometheus exposition format for sandbox startup, compile latency, run latency, OOM/TLE counts.

---

## 5. Scalability & Capacity Boundary

- **HTTP Acceptance Decoupling:** API gateways accept requests and persist `ExecutionJob` + BullMQ entries within <50 ms, absorbing burst spikes (100 -> 10,000 requests) in Redis without blocking API event loops.
- **Bounded Sandbox Concurrency:** Each Rust runner enforces a strict `MAX_CONCURRENT_SANDBOXES` semaphore sized to host CPU cores and RAM (e.g., `floor((RAM_MB - 512) / MAX_JOB_MEMORY_MB)` and `1..N` vCPUs) so hosts never thrash or OOM under load.
- **Admission Control & Backpressure:** When global queue depth exceeds configured watermark (`EXECUTION_QUEUE_MAX_DEPTH`), API returns HTTP `429` or `503` with `Retry-After` and JSON code `EXECUTION_QUEUE_OVERLOADED` rather than exhausting memory.
- **Per-Test Batching Within Single Compile:** For `SUBMIT` jobs, source code is compiled **once** inside an isolated compile sandbox; the verified binary is executed across sample and hidden test cases inside fresh/reset execution sandboxes with early termination on first failure (`CE`, `WA`, `TLE`, `MLE`, `RE`, `OLE`) unless partial scoring is enabled.
