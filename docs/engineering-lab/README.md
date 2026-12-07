# Engineering Lab

**"Practice Real Engineering. Build Real Skills. Become Interview Ready."**

Engineering Lab extends AlgoArenaAI with real-world software engineering scenarios, a Monaco-powered multi-file workspace, isolated sandbox execution boundaries, AI-assisted engineering modes, project-based interviews, interactive system design labs, and evidence-based skill analytics.

## Implemented Architecture

- **Database (`database/schema.prisma` + `20261206231500_engineering_lab`)**:
  - `EngineeringChallenge`, `EngineeringRepository`, `EngineeringChallengeVersion`, `EngineeringRepositoryImportJob`
  - `EngineeringSession`, `EngineeringSessionSnapshot`, `EngineeringExecution`, `EngineeringEvaluation`
  - `EngineeringAiLog`, `EngineeringInterview`, `EngineeringSystemDesignLab`, `EngineeringChallengeReview`
- **Backend (`apps/api/src/modules/engineering/`)**:
  - `EngineeringController` (`/api/v1/engineering/*`) protected by `AuthenticationGuard`, `AuthOriginGuard`, and `AdminRolesGuard`
  - `EngineeringService` (challenge CRUD, 12 seeded executable challenges, review/approve/publish gate, autosave + snapshots + diffing, interviews, system design lab, analytics)
  - `EngineeringSandboxService` (hardened Docker sandbox runner with `--network=none`, `--cap-drop=ALL`, `--security-opt=no-new-privileges:true`, `--read-only`, `--memory`, `--cpus`, `--pids-limit`; safely disabled when `SANDBOX_PROVIDER` is not `docker`)
  - `EngineeringIngestionService` (SSRF-safe GitHub repository inspection + commit pinning + license verification, SWE-bench adapter, BugsInPy adapter)
  - `EngineeringAiService` (reuses `AiProviderClient` + `ai-safety.ts` for `EXPLAIN`, `DEBUG`, `HINT`, `REVIEW`, `OPTIMIZE`, `AGENT` with `EngineeringAiLog` auditing)
- **Frontend (`apps/web/app/engineering-lab/` & `apps/web/app/admin/engineering/`)**:
  - `/engineering-lab` — Overview & Challenge Explorer
  - `/engineering-lab/challenges/[slug]` — Challenge details & workspace launcher
  - `/engineering-lab/workspace/[sessionId]` — 4-panel Monaco IDE, file explorer, Git diff viewer, autosave, test output, rubric score, AI assistant
  - `/engineering-lab/interviews` — Project-Based Interview Simulator
  - `/engineering-lab/system-design` — Interactive System Design Lab
  - `/engineering-lab/submissions` — Submission History & Evaluation Reports
  - `/engineering-lab/analytics` — Engineering Skill Profile & Category Analytics
  - `/admin/engineering` — Admin Challenge Builder, GitHub Importer, Review & Publish Gate

## Environment Variables

See `.env.example`:
- `SANDBOX_PROVIDER=none` (set to `docker` only on hosts with hardened Docker daemon)
- `SANDBOX_TIMEOUT_SECONDS=15`
- `SANDBOX_MEMORY_LIMIT_MB=512`
- `SANDBOX_CPU_LIMIT=1.0`
- `GITHUB_TOKEN=` (optional server-only token for higher GitHub REST rate limits)
- `GITHUB_API_BASE_URL=https://api.github.com`
