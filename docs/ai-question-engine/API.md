# API Reference (`/api/v1/question-generation`)

All admin endpoints require `AdminGuard`.

- `GET /api/v1/question-generation/status` — Dashboard status, today's schedule plan, batch history, counts, and provider statuses.
- `PATCH /api/v1/question-generation/schedule` — Update timezone, pause/resume, weekday/weekend targets, publish mode, or enabled subjects.
- `GET /api/v1/question-generation/providers` — List Multi-Provider AI Gateway statuses.
- `PATCH /api/v1/question-generation/providers/:providerKey` — Enable/disable provider, set priority, default model, or daily limit.
- `POST /api/v1/question-generation/research/discover` — Query permitted research findings and generate search queries.
- `POST /api/v1/question-generation/generate` — Generate a single original candidate for a subject/variant type.
- `POST /api/v1/question-generation/batches/run` — Execute scheduled/manual daily batch with idempotency protection.
- `GET /api/v1/question-generation/candidates` — List candidates with status/subject/difficulty filters.
- `GET /api/v1/question-generation/candidates/:id` — Get full candidate detail + audit logs.
- `POST /api/v1/question-generation/candidates/:id/review` — `APPROVE`, `REJECT`, `NEEDS_REVISION`, or `ARCHIVE`.
- `POST /api/v1/question-generation/candidates/:id/publish` — Publish validated candidate into target section.
- `GET /api/v1/question-generation/published` — Public student listing of published original variants.
- `POST /api/v1/question-generation/published/:id/ambiguity` — Student ambiguity feedback loop.
