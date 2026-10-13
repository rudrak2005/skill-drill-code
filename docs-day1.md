# AlgoArenaAi — Day 01 Foundation

Day 01 establishes the production runtime boundaries without adding database or AI behavior.

## Runtime boundaries

- `apps/web`: Next.js + React + TypeScript + Tailwind CSS web shell.
- `apps/api`: dependency-light Node.js HTTP API with `/api/v1/health`.
- `apps/worker`: background-process boundary with lifecycle and heartbeat behavior.
- `packages/*`: shared type/config/schema/UI contracts.

## Intentionally deferred

Neon PostgreSQL, Redis/queue infrastructure, AI provider integration, Monaco Editor, authentication,
feature routes, and domain tables are deliberately deferred to later roadmap days.

## Local verification

Run from the repository root:

1. `pnpm install`
2. `pnpm format:check`
3. `pnpm lint`
4. `pnpm typecheck`
5. `pnpm build`
6. `pnpm test`

For the web shell, use `pnpm --filter web dev`.
For the API, use `pnpm --filter api build && pnpm --filter api start` and open
`http://localhost:4000/api/v1/health`.
For the worker, use `pnpm --filter worker build && pnpm --filter worker start`.
