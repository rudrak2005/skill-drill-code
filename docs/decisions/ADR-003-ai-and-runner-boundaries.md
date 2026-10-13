# ADR-003: AI Provider and Code Runner Trust Boundaries

- Status: Accepted
- Date: 2026-10-11

## Context

AlgoArenaAI needs AI explanations, hints, code reviews, problem generation,
and eventually automated evaluation of untrusted user programs.

AI providers may fail or return malformed output. User submissions may
deliberately attempt to exhaust resources, read secrets, or access networks.

## Decision A — AI Provider Adapter

Application domain modules must not directly depend on one vendor's SDK.

Use an internal provider contract with capabilities such as:
- Generate a structured response
- Receive a bounded request
- Apply a configured timeout
- Return normalized errors
- Report model and usage metadata when available
- Support cancellation where the provider allows it

The provider adapter is responsible for vendor-specific details. The domain
service remains responsible for authorization, business rules, and persistence.

### AI output validation pipeline

User request
  -> Authorization
  -> Input validation
  -> Privacy and safety checks
  -> Provider adapter
  -> Structured output validation
  -> Deterministic business validation
  -> Optional review or approval
  -> Persistence / approved user-visible result

Never publish raw generated problems or solutions directly from model output.

Never allow AI output to change user roles, bypass permissions, or authorize
sensitive operations.

Provider credentials must come from server-side environment or managed secrets.
They must never be embedded in browser bundles.

## Decision B — Code Runner Boundary

The primary API must not compile or execute user-submitted source code.

The judge orchestration layer will coordinate execution through an explicit
runner adapter. The concrete runner technology can be selected when the
code-execution milestone begins.

The sandbox boundary must enforce, as applicable:
- CPU limits
- Memory limits
- Wall-clock timeout
- Process and thread limits
- File and output size limits
- Ephemeral working directories
- Restricted filesystem access
- Network disabled by default
- No production application secrets
- Cleanup after success, failure, or timeout
- Bounded concurrency
- Normalized result reporting

Hidden tests and official grader configuration must remain outside the
untrusted execution environment.

The runner should receive only the minimum input and permissions needed
for the particular execution job.

## Decision C — Job Reliability

Long-running AI and judge operations use asynchronous jobs when required.

Each job should have:
- A stable identifier
- A versioned payload schema
- A visible lifecycle state
- Bounded timeout and retry behavior
- Idempotent processing where feasible
- Safe failure reporting
- Correlation metadata

Do not report a job as successful until its required result is durably stored.

## Decision D — Cost and Abuse Controls

Before public release:
- Add per-user and system-level limits for expensive AI operations.
- Bound request and output sizes.
- Set provider timeouts.
- Track usage and provider errors.
- Prevent unlimited job creation.
- Define fallback behavior for provider outages.
- Avoid automatic retries that can multiply provider costs.

## Consequences

- AI providers can be changed without rewriting domain logic.
- Malformed output can be rejected before persistence.
- User code has a dedicated security boundary.
- The execution infrastructure can evolve independently of the API.

## Deferred Decisions

The exact provider vendor, model names, judge implementation, sandbox product,
and queue vendor are implementation decisions for their scheduled milestones.

Do not add production credentials or deploy a public code runner on Day 2.