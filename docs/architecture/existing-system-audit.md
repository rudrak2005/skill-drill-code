# AlgoArenaAI — Phase 0 Existing System Audit (Execution Infrastructure)

**Status:** Phase 0 Audit Complete (Pre-Implementation)  
**Date:** 2026-12-10  
**Scope:** Full reconnaissance of the existing monorepo, APIs, database schema, execution paths, workers, security boundaries, and deployment topology prior to building the AlgoArena Execution Infrastructure (AAEI).

---

## 1. Executive Summary

AlgoArenaAI already has a functioning modular-monolith NestJS API (`apps/api`), a Next.js App Router frontend (`apps/web`), a Neon-backed Prisma data layer (`@algoarenaai/database` + `database/schema.prisma`), and a Redis/BullMQ async job pipeline (`ExecutionJobsService`, `ExecutionQueueService`, `apps/api/src/worker.ts`).

However, **code execution is currently split across five incompatible mechanisms**, several of which violate the repository's own trust-boundary rules in [ADR-003-ai-and-runner-boundaries.md](file:///d:/newdata/New%20folder/New%20folder/docs/decisions/ADR-003-ai-and-runner-boundaries.md) and [system-architecture.md](file:///d:/newdata/New%20folder/New%20folder/docs/architecture/system-architecture.md):

1. **DSA / Problem Workspace (`CodeExecutionService`)**: Runs untrusted C++, Python, JavaScript, and Java code directly inside the API/worker OS process via `child_process.spawn` (`executeLocal`), falling back to external Judge0 (`https://ce.judge0.com`) only if `EXECUTION_RUNNER=judge0` or the local binary is missing.
2. **Simulation Arena**: Synchronous `runStandalone` (`CodeExecutionService`) for runs, while `POST /simulation-arena/problems/:codeOrSlug/submit` trusts client-reported `verdict`/`runtimeMs` without server-side hidden-test grading.
3. **Engineering Lab (`EngineeringSandboxService`)**: Uses E2B Firecracker microVMs (`SANDBOX_PROVIDER=e2b` in `render.yaml`) or hardened Docker (`SANDBOX_PROVIDER=docker`), explicitly forbidding host execution fallback.
4. **Browser Workspace / Project Builder / Code Playback**: Executes untrusted JavaScript inside Node's `node:vm` (`vm.runInContext` / `vm.runInNewContext`) inside the API process (`node:vm` is not a security boundary).
5. **SQL Workspace**: Executes queries in-process using `node:sqlite` (`DatabaseSync(":memory:")`) guarded by keyword blocklisting.

---

## 2. Monorepo Structure

Defined in `pnpm-workspace.yaml` (`apps/*`, `packages/*`) with `pnpm@10.0.0`:

| Workspace / Directory | Package Name | Purpose | Entry / Notes |
|---|---|---|---|
| `apps/web` | `web` | Next.js `16.4.5`, React `19.2.8`, Tailwind v4, `@monaco-editor/react`, `@opennextjs/cloudflare` | App Router under `apps/web/app/*`, shared layout/nav in `apps/web/src/*`, deployed to Cloudflare Workers (`wrangler.jsonc`) |
| `apps/api` | `api` | NestJS `12.1.2` + Express `5.3.0`, TypeScript, `bullmq`, `ioredis`, `e2b`, `argon2`, `helmet` | Main API `src/main.ts`; DSA queue worker `src/worker.ts`; AI worker `src/ai-worker.ts` |
| `apps/worker` | `worker` | Standalone worker placeholder (`createWorker()` heartbeat loop only) | Currently unused by BullMQ queues (`apps/api` hosts `worker.ts` and `ai-worker.ts`) |
| `packages/database` | `@algoarenaai/database` | Prisma `^7.0.0` + `@prisma/adapter-neon` singleton client (`getPrismaClient()`) | Points via `prisma.config.ts` to root `database/schema.prisma` |
| `packages/config` | `@algoarenaai/config` | Product constants (`API_PREFIX = "/api/v1"`, `SERVICES`) | `packages/config/src/index.ts` |
| `packages/schemas` | `@algoarenaai/schemas` | Small shared runtime type guards (`isRecord`, `isNonEmptyString`) | `packages/schemas/src/index.ts` |
| `packages/types` | `@algoarenaai/types` | Shared domain types (`DifficultyClass`, `ServiceHealth`) | `packages/types/src/index.ts` |
| `packages/ui` | `@algoarenaai/ui` | UI shared package scaffold | `packages/ui/package.json` |
| `database/` | — | Authoritative `schema.prisma` (3,134 lines) + migrations (`20261011034047` through `20261207190000_simulation_arena`) | Neon PostgreSQL (`DATABASE_URL` pooled, `DIRECT_URL` direct for migrations) |
| `docs/` | — | Architecture specs, ADRs, AI/Engineering Lab docs | Includes `architecture/*`, `decisions/ADR-001..003` |

---

## 3. Existing API Architecture & Execution Endpoints

Global API bootstrap (`apps/api/src/main.ts` and `apps/api/src/app.module.ts`):
- Prefix: `/api/v1` (assumed from `NEXT_PUBLIC_API_BASE_URL` / `docs/architecture/api-events-workers.md` + `next.config.ts` rewrite `/api/v1/:path*`).
- Global middleware/pipes/guards: `cookie-parser`, `helmet`, `512kb` JSON body limit, `RequestIdMiddleware`, `StructuredLogger`, `ApiResponseInterceptor`, `ApiExceptionFilter`, `createApiValidationPipe`, global `ThrottlerGuard` (120 req / 60s), and global `AuthenticationGuard`.
- Registered modules (34 feature modules in `AppModule`): `AuthModule`, `HealthModule`, `ProblemsModule`, `AiGatewayModule`, `SqlWorkspaceModule`, `DbmsModule`, `OopModule`, `AssessmentsModule`, `PassportModule`, `SystemDesignModule`, `InterviewModule`, `ProjectsModule`, `PlaybackModule`, `WorkspaceModule`, `EngineeringModule`, `SimulationArenaModule`, `QuestionGenerationModule`, `AdminModule`, `IntegrityModule`, `HardeningModule`, etc. (`ContestsController` and `ContestsService` are wired inside `ProblemsModule`).

### 3.1 Code Execution & Evaluation Routes

| Domain | Method & Path | Auth & Guards | Execution Mode & Backend Behavior |
|---|---|---|---|
| **DSA Run (Sync)** | `POST /api/v1/problems/:slug/run` | `AuthOriginGuard`, `AuthenticationGuard`, `ExecutionRateLimitGuard` (20/min) | Synchronous via `CodeExecutionService.run()` -> `executeLocal()` or `executeJudge0()` |
| **DSA Submit (Sync legacy)** | `POST /api/v1/problems/:slug/submit` | Same as above (10/min) | Synchronous via `CodeExecutionService.submit()` -> creates `ProblemSubmission`, awards XP/rating |
| **DSA Async Job Enqueue** | `POST /api/v1/problems/:slug/jobs` | Same as above + `Idempotency-Key` header | Creates `ExecutionJob` (`QUEUED`), pushes to BullMQ `code-execution` queue (`HTTP 202`) |
| **DSA Async Job Status** | `GET /api/v1/execution-jobs/:jobId` | `AuthOriginGuard`, `AuthenticationGuard`, `ExecutionRateLimitGuard` | Polled by frontend (`problem-workspace.tsx`); reads `ExecutionJob` scoped by `userId` |
| **Contest Submit** | `POST /api/v1/contests/:slug/problems/:problemSlug/jobs` | Same + `Idempotency-Key` + contest window & registration check | Enforces `kind === "SUBMIT"`, namespaces key (`contest:<sha256>`), delegates to `ExecutionJobsService.enqueue()`, creates `ContestSubmission` |
| **Simulation Arena Run** | `POST /api/v1/simulation-arena/problems/:codeOrSlug/run` | `AuthenticationGuard`, `AuthOriginGuard`, `@Throttle` 20/min | Calls `CodeExecutionService.runStandalone()` synchronously |
| **Simulation Arena Submit** | `POST /api/v1/simulation-arena/problems/:codeOrSlug/submit` | `AuthenticationGuard`, `AuthOriginGuard` | Persists `SimulationSubmission` & updates `SimulationUserStat`; **does not execute hidden test cases server-side** |
| **Engineering Lab Run/Submit** | `POST /api/v1/engineering/sessions/:id/run` & `/submit` | `EngineeringController` guards | Runs JS/multi-file suites via `EngineeringSandboxService` (`e2b` or hardened `docker`; no host fallback) |
| **SQL Workspace Run/Submit** | `POST /api/v1/sql-workspace/challenges/:slug/run` & `/submit` | `SqlWorkspaceController` | In-process `node:sqlite` `:memory:` execution + query plan inspection (`EXPLAIN QUERY PLAN`) |
| **Browser Workspace** | `POST /api/v1/workspaces/:id/run` | `WorkspaceController` | In-process `node:vm` (`executeWorkspaceBuildAndRun` in `workspace.utils.ts`) |
| **Project Builder / Playback** | `/projects/:slug/builder/run-review`, playback traces | Feature controllers | In-process `node:vm` (`project-builder.utils.ts`, `playback.utils.ts`) |
| **Health / Readiness** | `GET /api/v1/health`, `GET /api/v1/health/ready` | `@Public()` | `ready` checks Neon DB `SELECT 1` + Redis ping + BullMQ ready + `workers > 0` via Redis heartbeats |

### 3.2 Frontend Usage (`apps/web/app/problems/[slug]/problem-workspace.tsx`)

- **"Run Code"** calls the **synchronous** `POST /problems/:slug/run` endpoint directly (lines 504–526). It does **not** use `POST /problems/:slug/jobs`.
- **"Submit Solution"** uses the **asynchronous** `POST /problems/:slug/jobs` (or `/contests/:contestSlug/problems/:slug/jobs`) with a client-generated `crypto.randomUUID()` `Idempotency-Key` and polls `GET /execution-jobs/:jobId` until `COMPLETED` or `FAILED`.

---

## 4. Existing Database & Prisma Schema (`database/schema.prisma`)

Database is PostgreSQL (Neon), accessed via Prisma 7 (`@prisma/adapter-neon`). Key execution-related enums and models already exist:

### Enums
- `ProblemLanguage`: `CPP`, `PYTHON`, `JAVASCRIPT`, `JAVA` (Note: `C`, `RUST`, `GO`, `CSHARP`, `KOTLIN` are not yet in `ProblemLanguage`).
- `ExecutionJobKind`: `RUN`, `SUBMIT`.
- `ExecutionJobStatus`: `QUEUED`, `PROCESSING`, `COMPLETED`, `FAILED` (Note: `CANCELLED` does not yet exist in `ExecutionJobStatus`).
- `ProblemSubmissionVerdict`: `ACCEPTED`, `WRONG_ANSWER`, `COMPILATION_ERROR`, `RUNTIME_ERROR`, `TIME_LIMIT_EXCEEDED`, `MEMORY_LIMIT_EXCEEDED`, `OUTPUT_LIMIT_EXCEEDED`, `INTERNAL_ERROR`.
- `ProblemTestCaseVisibility`: `SAMPLE`, `HIDDEN`.

### Core Tables
- `Problem` / `ProblemVersion`: Immutable published versions (`publishedVersionId`), `timeLimitMs`, `memoryLimitMb`, `ProblemTestCase[]` (`visibility`, `sortOrder`, `input`, `expectedOutput`), `ProblemReferenceSolution[]`.
- `ExecutionJob`:
  - Columns: `id` (UUID), `userId`, `problemId`, `problemVersionId`, `kind`, `status`, `language`, `sourceCode`, `stdin`, `idempotencyKey`, `requestHash`, `queueJobId` (unique), `submissionId` (unique, nullable), `attempts`, `maxAttempts` (default 3), `result` (`Json?`), `errorMessage`, `createdAt`, `updatedAt`, `startedAt`, `completedAt`.
  - Indexes/Constraints: `@@unique([userId, idempotencyKey])`, `@@index([userId, createdAt])`, `@@index([status, createdAt])`, `@@index([problemId, createdAt])`.
- `ProblemSubmission`:
  - Columns: `id`, `userId`, `problemId`, `problemVersionId`, `language`, `sourceCode`, `idempotencyKey` (unique), `requestHash`, `verdict`, `passedTestCases`, `totalTestCases`, `executionTimeMs`, `memoryKb`, `createdAt`.
  - Relations: `ExecutionJob?`, `DailyChallengeCompletion?`, `ProblemSolveSession?`, `XpEvent?`, `RatingEvent?`.
- `ContestSubmission`: Links `contestId`, `contestProblemId`, `registrationId`, `userId`, `executionJobId` (unique).
- `SimulationProblem` / `SimulationSubmission` / `SimulationUserStat`
- `SqlChallenge` / `SqlSubmission`
- `EngineeringChallenge` / `EngineeringSession` / `EngineeringExecution` / `EngineeringEvaluation`

---

## 5. Existing Queue, Worker & Execution Pipeline

1. **BullMQ Setup (`ExecutionQueueService`, `execution-queue.constants.ts`)**:
   - Queue name: `code-execution`
   - Dead-letter queue: `code-execution-dead-letter`
   - Retry policy: `EXECUTION_JOB_MAX_ATTEMPTS = 3`, exponential backoff `1_000 ms`
   - Retention: `removeOnComplete: { count: 1_000 }`, `removeOnFail: { count: 5_000 }`
   - Worker heartbeats: Redis key prefix `algoarenaai:worker:code-execution:heartbeat:<workerId>`, interval `10_000 ms`, TTL `30 s`.
2. **DSA Execution Worker (`apps/api/src/worker.ts`)**:
   - Requires `REDIS_URL`.
   - BullMQ `Worker` with `concurrency: 2`, `stalledInterval: 30_000`, `maxStalledCount: 1`.
   - Loads `ExecutionJob` -> sets `PROCESSING` + `attempts += 1` -> instantiates `new CodeExecutionService()` -> calls `.run()` or `.submit(..., "runner-job-" + record.id)` -> sets `COMPLETED` or resets to `QUEUED` on retryable error -> calls `handleTerminalExecutionFailure` (writes DB `FAILED` + dead-letter queue `dead-<id>` when attempts exhausted).
3. **Code Execution Logic (`CodeExecutionService`, 1,323 lines)**:
   - Languages (`SUPPORTED_CODE_LANGUAGES`): `CPP` (Judge0 ID 54), `PYTHON` (71), `JAVASCRIPT` (63), `JAVA` (62).
   - Default runner (`executeLocal`): Compiles/caches artifacts by SHA-256 in `<tmpdir>/algoarena-local-runner` (max 150 in-memory cache entries). Spawns `g++ -O2 -std=c++17`, `python -I` / `python3 -I`, `node`, or `javac` + `java`.
   - Input normalization: `normalizeLeetCodeStyleStdin()` converts inputs like `nums = [2,7,8,...], target = 22` into competitive-programming stdin (`len target\nelements`).
   - Fallback (`executeJudge0`): Posts base64 payloads to `JUDGE0_BASE_URL` (default `https://ce.judge0.com`) with `10_000 ms` HTTP timeout and polling loop.
   - Coalescing: `inFlightSubmissions` Map deduplicates identical concurrent submissions within the same process.

---

## 6. Authentication, Origin Security & Rate Limiting

- **Authentication (`AuthenticationGuard`)**:
  - Cookie-based opaque session token (`sessionCookieName()`), SHA-256 hashed in DB (`Session` table where `revokedAt IS NULL AND expiresAt > now()`).
  - Includes a `15_000 ms` in-memory `sessionCache` per API instance, loading `User`, `Profile.username`, and RBAC `Role` + `Permission` sets.
  - `@Public()` decorator opts endpoints out.
- **CSRF / Origin Protection (`AuthOriginGuard`)**:
  - Validates `Origin` header and `Sec-Fetch-Site` against `WEB_ORIGIN` and `APP_ORIGIN` on state-changing HTTP methods (`POST`, `PUT`, `PATCH`, `DELETE`).
  - Blocks cookie-authenticated mutations missing `Origin` when `NODE_ENV=production`.
- **Rate Limiting (`ExecutionRateLimitGuard` + `ThrottlerGuard`)**:
  - Global `ThrottlerGuard`: 120 requests per 60s.
  - `ExecutionRateLimitGuard`: In-memory per-instance `Map` bucket (evicts expired entries if size > 5,000), fixed 60s window:
    - `run` (or `POST .../jobs` with `kind === "RUN"`): **20 requests / 60s** per `userId` (or IP).
    - `submit` (or `POST .../jobs` with `kind === "SUBMIT"`): **10 requests / 60s** per `userId` (or IP).
  - Note: Does not emit `Retry-After` HTTP headers (puts wait seconds inside error message text only) and is **not shared across multiple API replicas** (local `Map`, not Redis-backed).

---

## 7. Deployment & Runtime Environment

- **Frontend (`apps/web/wrangler.jsonc`, `apps/web/.env.production`)**:
  - Built via `@opennextjs/cloudflare` and deployed to Cloudflare Workers (`https://code.skill-drill-code.workers.dev`).
  - Uses Next.js `rewrites()` to proxy `/api/v1/:path*` to `API_INTERNAL_URL` (`https://skill-drill-code.onrender.com`).
- **Backend API (`render.yaml`, `apps/api/Dockerfile`)**:
  - Single Render web service (`algoarenaai-api`, `plan: starter`, Docker runtime based on `node:22-slim`).
  - `render.yaml` configures `PORT=8080`, `DATABASE_URL`, `DIRECT_URL`, AI provider keys, and `SANDBOX_PROVIDER=e2b` + `E2B_API_KEY`.
  - **Important observation:** `render.yaml` currently defines **no Redis service** and **no separate worker service** (`apps/api/src/worker.ts` or `apps/worker`). Additionally, `apps/api/Dockerfile` does not install `g++`, `python3`, or `openjdk`, meaning in production on Render, `executeLocal()` fails to spawn and falls back to public `ce.judge0.com` unless configured otherwise.
- **Current Developer Host (Windows)**:
  - Observed toolchains on host: `node`, `pnpm`, `g++` (MinGW), `python`, `java`.
  - **Not installed on host:** `cargo`, `rustc`, `docker`.
  - Host OS is Windows (no native Linux namespaces, cgroups v2, seccomp, or Firecracker without WSL2 / Linux VM / Docker Desktop).

---

## 8. Critical Gaps & Conflicts Identified

1. **Critical Security Risk — Unsandboxed In-Process Host Execution (`CodeExecutionService.executeLocal`)**:
   - Triggered on every `POST /problems/:slug/run`, `POST /simulation-arena/problems/:codeOrSlug/run`, and inside `apps/api/src/worker.ts`.
   - `spawnProcess` passes `env: { ...process.env, PYTHONIOENCODING: "utf-8" }` (`code-execution.service.ts:811-814`) — exposing `DATABASE_URL`, `REDIS_URL`, `E2B_API_KEY`, `AI_API_KEY`, and `GOOGLE_CLIENT_SECRET` directly to arbitrary user C++/Python/Node/Java code!
   - No `cgroups`, network isolation, filesystem containment, UID dropping, or process/fork-bomb (`RLIMIT_NPROC`) caps.
2. **Critical Security Risk — `node:vm` Used as Sandbox (`workspace.utils.ts`, `project-builder.utils.ts`, `playback.utils.ts`)**:
   - `node:vm` is explicitly unsafe against untrusted code in Node.js (trivial constructor/prototype escape to host `process`).
3. **Critical Integrity Gap — Simulation Arena Submit**:
   - `POST /simulation-arena/problems/:codeOrSlug/submit` accepts verdict metadata without re-evaluating user code against server-side hidden test cases inside an isolated runner.
4. **Architecture Drift Between Sync `RUN` and Async `SUBMIT`**:
   - Frontend `RUN` hits synchronous `POST /problems/:slug/run` (blocking HTTP request, bypassing `ExecutionJob` queue and `worker.ts`), whereas `SUBMIT` uses `POST /problems/:slug/jobs`. Contests also route via `ExecutionJobsService`, while Simulation Arena uses `runStandalone`.
5. **Sequential Test Execution in `CodeExecutionService.submitOnce`**:
   - Runs test cases serially over `await this.execute(...)` inside one `SUBMIT_TIMEOUT_MS` budget (`code-execution.service.ts:430-461`), causing multi-test submissions to hit timeouts under load or Judge0 network latency.
6. **In-Memory Rate Limiter & Dedup (`ExecutionRateLimitGuard`, `inFlightSubmissions`)**:
   - Not backed by Redis; breaks under horizontal scaling and lacks standard `Retry-After` response headers.
7. **Deployment Mismatch for AAEI Target Stack**:
   - Target specification proposes a **Rust execution engine + Linux isolation (namespaces / cgroups v2 / seccomp / Firecracker or gVisor) + Redis/BullMQ + Prometheus/Grafana**.
   - Current Render `starter` web service (`apps/api/Dockerfile`) cannot run nested containers, KVM/Firecracker, or unprivileged Linux user namespaces cleanly without a dedicated Linux worker host / VM or privileged/container-capable infrastructure, and current Windows dev machine lacks `rustc`/`cargo`/`docker`.
8. **Missing Schema/Contract Fields for New Engine**:
   - `ProblemLanguage` lacks `C` (required initial language in Part 4.4) plus future `RUST`, `GO`, `CSHARP`, `KOTLIN`.
   - `ExecutionJobStatus` lacks `CANCELLED` (needed for `POST /api/v1/executions/:id/cancel` and queue admission control).
   - `ExecutionJob` / `ProblemSubmission` currently mix compiler/runtime telemetry in opaque `result` JSON instead of structured per-test metrics, `sandboxVersion`/`runtimeVersion`, `compileTimeMs`, `wallTimeMs`, `cpuTimeMs`, `signal`, and `cancelledAt`.

---

## 9. Decisions Required Before Phase 1 (Architecture & Contract Freeze)

Before writing any Phase 1 architecture spec or Phase 2 Rust/Node code, the following decisions must be confirmed:

1. **Isolation Backend for Untrusted Workers (Production & Local Dev)**:
   - Production target (Linux host/VM with `cgroups v2 + namespaces + seccomp + overlayfs/chroot`, rootless `bubblewrap`/`nsjail`-style Rust wrapper, or Firecracker/E2B vs Docker). Note: Render `starter` containers restrict nested namespaces/cgroups/KVM; standalone Linux VPS/Fly Machines/Cloud Run/Bare-metal VM is required for kernel-level sandboxing or Firecracker.
   - Local Windows development workflow: WSL2 / Linux Docker container for Rust sandbox workers vs a documented mock-free Linux container dev compose file.
2. **Rust Engine <-> NestJS Integration Protocol**:
   - BullMQ lives in Node/TypeScript (`apps/api` / `apps/worker`). Should the **Rust Execution Worker**:
     - **(Option A — Recommended)** Run as a standalone Rust daemon/service consuming jobs from Redis (or via a lightweight HTTP/gRPC Worker Manager / BullMQ Node bridge dispatching isolated jobs over Unix socket / local HTTP / gRPC to the Rust `aaei-worker` binary), preserving BullMQ retries, DLQ, and Prisma writes cleanly in NestJS/TypeScript?
     - **(Option B)** Have Rust directly read Redis BullMQ streams and write execution telemetry back over an internal NestJS callback API (never giving the sandbox runner direct DB credentials)?
3. **Sync `RUN` vs Unified Async `ExecutionJob` Flow**:
   - Should `POST /problems/:slug/run` and `POST /simulation-arena/problems/:codeOrSlug/run` also go through the Rust sandbox (either via fast-lane queue + short wait/SSE/long-poll or unified `ExecutionJob` flow) so zero untrusted code ever spawns in the NestJS API process?
4. **Scope of Migration Across Secondary Sandboxes**:
   - Phase-in order for migrating `CodeExecutionService` (DSA + Contests), `SimulationArenaService` (server-side test evaluation), `WorkspaceService` / `Playback` / `ProjectBuilder` (`node:vm` replacement), and `EngineeringSandboxService` (`e2b` / `docker`).
