# AlgoArena Execution Infrastructure (AAEI) — Technology Decisions

**Status:** Phase 1 Design Complete (Decisions Confirmed)  
**Date:** 2026-12-10  
**Related Docs:** [System Architecture](./system-architecture.md) · [Security Architecture](./security-architecture.md) · [Phase 0 Audit](../existing-system-audit.md)

---

## Decision 1: Split Control Plane (NestJS/BullMQ) + Execution Plane (Rust `aaei-runner`)

- **Decision:** Keep request validation, auth, RBAC, rate limiting, Prisma/Neon PostgreSQL persistence, idempotency, and BullMQ job queuing in Node.js/NestJS (`apps/api` + BullMQ Worker Manager), and build the standalone **Rust Execution Engine** (`services/execution-runner/`) invoked over an authenticated internal HTTP / Unix-socket boundary.
- **Why Chosen:**
  - `apps/api` already has tested `ExecutionJobsService`, `ExecutionQueueService`, `AuthenticationGuard`, `AuthOriginGuard`, `ContestsService`, and `Prisma` models integrated with Neon PostgreSQL.
  - Rewriting BullMQ / Prisma / NestJS auth logic in Rust would duplicate business rules and risk drift across `ProblemSubmission`, `XpEvent`, `RatingEvent`, `ContestSubmission`, and `SimulationSubmission`.
  - Keeping all DB/Redis credentials inside Node while giving Rust **zero** DB/Redis/secret access establishes a clean security air-gap.
- **Alternatives Considered & Rejected:**
  - *Rust-only BullMQ consumer writing directly to PostgreSQL*: Rejected for initial build because it duplicates complex Prisma transaction logic (gamification, contest snapshots, idempotency) and weakens the secret isolation boundary if Rust shares DB credentials.

---

## Decision 2: Linux Kernel Isolation Backend (`cgroups v2` + Namespaces + `seccomp-bpf`)

- **Decision:** Implement our own Rust sandbox lifecycle manager using Linux kernel primitives (`unshare`/`clone` namespaces, `pivot_root`/read-only mount namespace, `cgroups v2` controllers `memory`/`cpu`/`pids`, `seccomp-bpf` allowlist, POSIX `rlimits`), packaged inside a dedicated Linux worker container/VM (`infrastructure/docker/`).
- **Local Development vs Production Strategy:**
  - **Local Windows Development:** Current dev machine runs Windows without local `cargo`/`docker`. Local testing of kernel sandboxing runs inside **Linux Docker Desktop / WSL2** using a reproducible multi-language dev worker image; Windows host unit tests cover TypeScript protocol/API/queue layers and mock-free Rust unit tests can run inside the Linux container toolchain.
  - **Production Hosting:** Dedicated Linux worker host / VM / container node supporting `cgroups v2` delegation and unprivileged namespaces (e.g., Fly Machines, Cloud Run / GKE Autopilot or self-managed Linux VPS), decoupled from Render's starter web tier (`apps/api`).
  - **Optional Strong-VM Upgrade Path:** The Rust `SandboxDriver` trait isolates `LinuxCgroupDriver` behind a clean interface so a `FirecrackerDriver` or `gVisor` (`runsc`) runtime wrapper can be plugged in later for multi-tenant high-risk workloads without rewriting Compiler/Runtime/Evaluator modules.
- **Alternatives Considered & Rejected:**
  - *Public Judge0 (`ce.judge0.com`)*: External third-party dependency, high network latency, no custom checker/language control, violates custom-engine goal.
  - *In-process `child_process.spawn` or `node:vm`*: Insecure (`process.env` leak, no cgroups/network/filesystem isolation).
  - *E2B Cloud only*: SaaS per-second cost and external latency for high-volume DSA runs; kept optional for multi-file `EngineeringSandboxService` while DSA/Simulation/Workspace migrate to AAEI.

---

## Decision 3: Unified Migration of Sync `RUN` + `SimulationArena` Server-Side Grading

- **Decision:**
  1. Route synchronous `POST /problems/:slug/run` and `POST /simulation-arena/problems/:codeOrSlug/run` through the NestJS -> BullMQ `quick-run` -> Rust runner path (with optional bounded inline wait or SSE/polling) so **zero** user code ever spawns on the API host.
  2. Upgrade `POST /simulation-arena/problems/:codeOrSlug/submit` to execute user code against server-stored test cases inside the Rust runner before recording `SimulationSubmission` and `SimulationUserStat`.
- **Why Chosen:** Eliminates both the unsandboxed API-host `executeLocal()` vulnerability and the Simulation Arena client-trust integrity gap while preserving existing frontend UX latency expectations.

---

## Decision 4: Concrete Crate & Tooling Stack

| Component | Selected Technology | Rationale |
|---|---|---|
| **Rust Async Runtime & HTTP/IPC** | `tokio` + `axum` + `serde` + `serde_json` | High-concurrency async I/O, clean Unix-socket & HTTP listener support, zero-cost serialization matching TypeScript schemas |
| **Linux Sandbox Syscalls** | `nix` (namespaces, `rlimit`, `waitpid`, signals) + `seccompiler` (or `libseccomp`) + direct `/sys/fs/cgroup` v2 control | Avoids shelling out to brittle scripts; deterministic error handling and RAII cleanup via `Drop` |
| **Observability (Phase 11)** | `tracing` (JSON structured logs) + `prometheus` metrics crate (`axum` `/metrics` endpoint) | Standard Prometheus + Grafana dashboards without custom binary protocols |
| **Shared TS Contracts (Phase 2)** | Workspace package `packages/execution-protocol` + `packages/language-registry` | Single source of truth validated by schema/protocol tests across `apps/api` and `services/execution-runner` |
| **Queue & Coordination** | Existing Redis + BullMQ (`ioredis`) | Already proven in `ExecutionQueueService`; supports priority queues, delayed exponential retries, and DLQ |
| **Supported Languages (Phased)** | **Phase 7a:** `CPP` (`g++ -std=c++17`), `CPP20`, `PYTHON` (`python3`)<br>**Phase 7b:** `C` (`gcc`), `JAVA` (`OpenJDK`), `JAVASCRIPT` (`Node.js`)<br>**Future:** `RUST`, `GO`, `CSHARP`, `KOTLIN` | Aligns with existing `ProblemLanguage` enum first, then expands `schema.prisma` cleanly |
