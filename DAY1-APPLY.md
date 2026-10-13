# AlgoArenaAi — Day 01 Apply Guide

This bundle contains real Day 01 implementations based on the Production Roadmap and the current
repository shape inspected before implementation.

## APPLY

Copy the bundle contents into the repository root, preserving paths, then run `pnpm install` to
regenerate the pnpm lockfile for the expanded workspace.

## DELETE

Delete these legacy files after copying:

- `apps/web/app/page.tsx` — replaced by the real route-group page at `apps/web/app/(public)/page.tsx`.
- `apps/web/package-lock.json` — npm lockfile; the repository standard is pnpm.

## UPDATE / REPLACE

The bundle contains replacement versions of:

- `package.json`
- `pnpm-workspace.yaml`
- `.env.example`
- `apps/web/package.json`
- `apps/web/tsconfig.json`
- `apps/web/app/layout.tsx`
- `apps/web/app/globals.css`

Everything else in the bundle is a new implementation (CREATE).

## Verify

From the repo root:

- `pnpm install`
- `pnpm format:check`
- `pnpm lint`
- `pnpm typecheck`
- `pnpm build`
- `pnpm test`

Runtime checks:

- Web: `pnpm --filter web dev`
- API: `pnpm --filter api dev`, then open `http://localhost:4000/api/v1/health`
- Worker: `pnpm --filter worker dev`

Day 01 intentionally does not add PostgreSQL, Redis, AI providers, authentication, Monaco, or
product feature routes.
