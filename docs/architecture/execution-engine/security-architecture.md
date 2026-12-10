# AlgoArena Execution Infrastructure (AAEI) — Security Architecture & Threat Model

**Status:** Phase 1 Design Complete  
**Date:** 2026-12-10  
**Related Docs:** [System Architecture](./system-architecture.md) · [Execution Lifecycle](./execution-lifecycle.md) · [Phase 0 Audit](../existing-system-audit.md)

---

## 1. Security Posture & Zero-Trust Boundaries

All submitted source code, compiler inputs (including C++ `#include "/etc/passwd"` or template bombs), and user stdin/outputs are treated as **adversarial**.

```
Untrusted User Code (Inside Sandbox)
  |-- X NO Network (CLONE_NEWNET loopback-only / none)
  |-- X NO Host FS (pivot_root / chroot read-only + ephemeral tmpfs)
  |-- X NO Fork Bombs (cgroups v2 pids.max + RLIMIT_NPROC)
  |-- X NO Memory/CPU Exhaustion (cgroups v2 memory.max, memory.swap.max=0, cpu.max, wall-clock kill)
  |-- X NO Syscall Abuse (seccomp-bpf strict allowlist)
  |-- X NO Secrets / Env Vars (sanitized minimal env: PATH, LANG=C.UTF-8 only)
  |-- X NO DB / Redis / Hidden Tests in Sandbox
```

---

## 2. Remediation of Phase 0 Critical Vulnerabilities

The Phase 0 audit surfaced three urgent production security risks. AAEI eliminates them by design:

| Phase 0 Vulnerability | Remediation in AAEI |
|---|---|
| `CodeExecutionService.executeLocal()` spawns processes inside NestJS API with `env: { ...process.env }` (exposing `DATABASE_URL`, `REDIS_URL`, `E2B_API_KEY`, `AI_API_KEY`) | Completely remove `executeLocal()` from `apps/api`. All DSA and Simulation Arena code executes solely inside Rust `aaei-runner` sandboxes with a clean synthetic environment allowlist (`PATH`, `HOME=/sandbox`, `LANG=C.UTF-8`). |
| `node:vm` used as a pseudo-sandbox in `workspace.utils.ts`, `project-builder.utils.ts`, and `playback.utils.ts` | Migrate JS execution routines onto the Rust runner JS profile (`node` inside namespace/cgroup/seccomp sandbox) so host prototype escapes are impossible. |
| `POST /simulation-arena/problems/:codeOrSlug/submit` accepts client-provided verdict without hidden test evaluation | Route Simulation Arena submits through the server-side Rust test evaluator (`SimulationProblem.sampleTestsJson` + hidden test cases) before updating `SimulationSubmission` or `SimulationUserStat`. |

---

## 3. Defense-in-Depth Linux Isolation Layers (Phase 6 Blueprint)

Every compilation and runtime execution inside `aaei-runner` enforces six independent Linux kernel isolation layers:

1. **Linux Namespaces:**
   - `CLONE_NEWPID`: Submitted code sees PID 1 and cannot view or signal host/sibling processes.
   - `CLONE_NEWNET`: Isolated empty network namespace (`lo` down or absent) — blocks outbound TCP/UDP/DNS exfiltration and SSRF to cloud metadata (`169.254.169.254`) or internal services.
   - `CLONE_NEWNS`: Private mount namespace mounting only read-only compiler/runtime `/usr`, `/lib`, `/lib64`, minimal `/dev` (`null`, `zero`, `urandom`), `/proc` (scoped to PID ns), and an ephemeral size-capped writable `/sandbox` (`tmpfs`, e.g., `64 MB`, `noexec` on data dirs where applicable or scoped `mode=0700`).
   - `CLONE_NEWIPC` & `CLONE_NEWUTS`: Isolated System V/POSIX IPC and randomized container hostname (never leaks worker host name).
   - `CLONE_NEWUSER` / Non-root UID-GID: Sandbox payload executes as unprivileged user (`uid=65534`, `gid=65534`, capabilities `CAP_*` completely dropped, `PR_SET_NO_NEW_PRIVS = 1`).
2. **cgroups v2 Resource Quotas:**
   - `memory.max` (hard ceiling, e.g., `256 MB` run / `512 MB` compile) and `memory.swap.max = 0` (disables swap thrashing; tracks exact peak `memory.peak` in KB and OOM events via `memory.events` `oom_kill`).
   - `cpu.max` (bounded CPU quota, e.g., `100000 100000` for 1 vCPU core).
   - `pids.max` (hard process/thread ceiling: e.g., `32` for single-threaded runs, `64` for JVM/GCC compile, preventing `:(){ :|:& };:` fork bombs).
   - `cgroup.kill`: Atomic recursive teardown of every process in the sandbox on timeout, cancellation, or completion.
3. **`seccomp-bpf` Syscall Allowlist:**
   - Default-deny (`SCMP_ACT_ERRNO(EPERM)`) with explicit allowlist per runtime profile (blocking `ptrace`, `mount`, `umount2`, `kexec_load`, `init_module`, `bpf`, `userfaultfd`, `keyctl`, `socket` for `AF_INET`/`AF_INET6`/`AF_NETLINK`, `clone` namespace creation inside sandbox).
4. **POSIX `rlimit` Backstop:**
   - `RLIMIT_FSIZE` (e.g., `10 MB` max file write), `RLIMIT_NOFILE` (e.g., `64` open FDs), `RLIMIT_CORE = 0` (prevent huge core dumps), `RLIMIT_CPU` (kernel SIGXCPU/SIGKILL backup to wall-clock timer).
5. **Dual Wall-Clock + CPU Timeout & Output Flooding Protection:**
   - Streaming pipe reader reads `stdout` and `stderr` up to `MAX_OUTPUT_BYTES` (default `64 KB` per stream). Excess output closes pipe and terminates with `OUTPUT_LIMIT_EXCEEDED` instead of buffering unbounded RAM.
   - Wall-clock timer = `min(problemTimeLimitMs + graceMs, SERVER_MAX_WALL_MS)` kills runaway `sleep()` / deadlocked code even when CPU usage is `0%`.
6. **Compiler Attack Defenses:**
   - Compiler execution itself runs inside the same cgroup/namespace/timeout boundary with zero network and stripped rootfs (`/etc/passwd`, `/proc/self/environ` inaccessible or empty), preventing `#include "/etc/shadow"`, macro/template DoS bombs, or `build.rs`/`import` side-effects from compromising the worker host.
   - Predefined static command matrices per language; user input never touches shell (`sh -c` is **never** invoked).

---

## 4. API, Internal Auth & Secret Hygiene

1. **Internal Worker <-> Runner Authentication:**
   - `aaei-runner` binds strictly to private network / loopback / Unix socket.
   - Every internal call requires:
     - `Authorization: Bearer <AAEI_RUNNER_SHARED_SECRET>` (constant-time comparison).
     - `X-AAEI-Timestamp` (unix epoch seconds, `+-30s` replay window).
     - `X-AAEI-Signature` (`HMAC-SHA256(secret, timestamp + "." + rawBody)`).
2. **Server-Controlled Limits:**
   - Client payloads can only pass `language`, `sourceCode`, `stdin` (for `QUICK_RUN`), and `problemSlug`.
   - `timeLimitMs`, `memoryLimitMb`, `outputLimitBytes`, and `pidsLimit` come strictly from `ProblemVersion` and server-side ceiling configs, clamped by `aaei-runner`.
3. **Redis-Backed Abuse Controls & Quotas:**
   - Migrate `ExecutionRateLimitGuard` from in-memory `Map` to Redis sliding/fixed window counters keyed by `userId` and trusted proxy IP, returning HTTP `429` with standard `Retry-After` and `X-RateLimit-*` headers.
   - Enforce per-user daily/hourly quota caps and concurrent in-flight job limit (e.g., max 3 active jobs per user).
4. **Hidden Test & Output Sanitization:**
   - `ExecutionJobsService` and `GET /executions/:id` strip hidden test `input`, `expectedOutput`, and `actualOutput` before returning payloads; only pass/fail counts and index/summary metadata are exposed for hidden cases.
   - Compiler `stderr` and runtime `stderr` pass through a sanitizer stripping sandbox/worker internal paths (`/var/lib/aaei/...` -> `/sandbox/...`) and bounded to `16 KB`.
5. **Audit & Structured Logging Redaction:**
   - Structured logs include `executionId`, `submissionId`, `jobId`, `workerId`, `language`, `verdict`, `durationMs`, and `failureCategory`. Complete source code and hidden test data are **never** written to logs or Prometheus labels.
