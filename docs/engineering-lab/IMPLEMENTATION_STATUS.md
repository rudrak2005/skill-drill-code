# Engineering Lab — Implementation Status

## Completed
- Prisma schema models & `20261206231500_engineering_lab` PostgreSQL migration applied.
- NestJS `EngineeringModule` registered in `AppModule` with `/api/v1/engineering/*` endpoints.
- 12 real-world executable sample challenges seeded across Debugging, Security, Performance, Refactoring, Testing, Code Understanding, and Architecture.
- SSRF-safe GitHub repository inspector, SWE-bench adapter, and BugsInPy adapter.
- Hardened Docker sandbox runner (`SANDBOX_PROVIDER=docker`) and fail-safe disabled boundary when Docker is unavailable (`SANDBOX_PROVIDER=none`).
- Existing AI Gateway integration (`EXPLAIN`, `DEBUG`, `HINT`, `REVIEW`, `OPTIMIZE`, `AGENT`) with `EngineeringAiLog` auditing and challenge `aiPolicy` enforcement.
- Next.js frontend routes (`/engineering-lab/*` and `/admin/engineering`) with Monaco Editor (`@monaco-editor/react`), autosave, Git diff, Project Interviews, System Design Lab, Submissions, and Analytics.
- Backend unit & security boundary tests (`apps/api/test/engineering-lab.test.mjs`).

## Environment / Infrastructure Boundaries
- **Isolated Code Execution (`SANDBOX_PROVIDER`)**: Docker is not installed on the local Windows development host, so `SANDBOX_PROVIDER` defaults to `none`. Untrusted candidate code execution is safely disabled (`503` / `DISABLED`) rather than falling back to unsafe host execution.
