# AlgoArenaAI — API, Events, and Worker Contracts

**Status:** Accepted baseline
**API prefix:** /api/v1

## 1. API Conventions

- Use HTTPS outside local development.
- Use JSON for normal request and response payloads.
- Prefix public application API routes with /api/v1.
- Validate request parameters, query strings, and request bodies.
- Reject unknown or invalid input according to each schema.
- Authenticate protected routes and authorize every privileged operation.
- Apply rate limits to authentication, submissions, and expensive AI operations.
- Give each request a requestId for tracing and support investigations.
- Do not expose internal stack traces, secrets, or database details.

## 2. Success Response

Use the following conceptual envelope:

{
  "success": true,
  "data": {},
  "message": "Request completed",
  "requestId": "req_example"
}

Optional fields may be omitted where appropriate. Keep the response consistent
with the shared schemas package and the existing Day 1 implementation.

## 3. Error Response

{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "The request is invalid",
    "details": []
  },
  "requestId": "req_example"
}

Rules:
- `code` must be stable enough for UI handling and automated tests.
- `message` must be safe to display to users.
- `details` must not expose secrets or sensitive internal information.
- Stack traces belong in protected server logs, not public responses.

Initial error codes:
- VALIDATION_ERROR
- UNAUTHENTICATED
- FORBIDDEN
- NOT_FOUND
- CONFLICT
- RATE_LIMITED
- JOB_NOT_READY
- DEPENDENCY_UNAVAILABLE
- INTERNAL_ERROR

## 4. Initial API Contract

These routes describe the intended public contract. Implement them only
when their corresponding roadmap milestone is reached.

| Method | Path | Purpose |
|---|---|---|
| GET | /api/v1/health | Runtime health |
| POST | /api/v1/auth/register | Register |
| POST | /api/v1/auth/login | Sign in |
| POST | /api/v1/auth/logout | Sign out |
| GET | /api/v1/me | Current user |
| GET | /api/v1/problems | Browse problems |
| GET | /api/v1/problems/:slug | Read a problem |
| POST | /api/v1/problems/:id/submissions | Create a submission |
| GET | /api/v1/submissions/:id | Submission status/result |
| GET | /api/v1/daily-challenge | Daily challenge |
| GET | /api/v1/contests | Browse contests |
| GET | /api/v1/contests/:slug | Contest details |

Health checks must not reveal environment values, credentials, dependency
connection strings, or internal stack traces.

## 5. Pagination and Filtering

Collection endpoints should use a consistent pagination model.

Preferred initial query shape:

?page=1&limit=20

Rules:
- Validate page and limit.
- Enforce a server-side maximum limit.
- Use stable ordering.
- Apply filters through validated query parameters.
- Avoid returning unbounded datasets.

The exact response shape must be implemented in the shared API schemas.

## 6. Submission Lifecycle

A submission is asynchronous.

Proposed lifecycle:

QUEUED
  -> RUNNING
  -> ACCEPTED

Possible terminal outcomes include:
- WRONG_ANSWER
- TIME_LIMIT_EXCEEDED
- MEMORY_LIMIT_EXCEEDED
- COMPILATION_ERROR
- RUNTIME_ERROR
- INTERNAL_ERROR
- CANCELLED

The persisted submission record is the source of truth for the user's status.
Queue state alone must not be treated as the final result.

Create the submission and its durable processing intent safely. Do not return
ACCEPTED merely because a queue accepted a message.

A successful HTTP response from submission creation means the submission was
accepted for processing, not that the code passed the tests.

## 7. Queue Names

Use a single documented naming convention. Initial logical queues:

| Queue | Responsibility |
|---|---|
| judge.submissions | Coordinate submission judging |
| ai.jobs | Process AI assistance and generation jobs |
| notifications.delivery | Deliver notifications |
| analytics.events | Process non-critical analytics events |
| maintenance.jobs | Scheduled cleanup and maintenance |

These are logical names, not a commitment to a specific queue vendor.
The chosen queue adapter may impose its own physical naming rules.

## 8. Job Processing Rules

Every job must have:
- A stable job identifier
- A versioned payload schema
- An enqueue timestamp
- A bounded retry policy
- A processing timeout
- A defined failure/dead-letter strategy where supported
- Correlation information for tracing
- Idempotent business effects where retries are possible

Do not blindly retry invalid payloads, authorization failures, or deterministic
business-rule failures.

Retries must not create duplicate submissions, duplicate payments, duplicate
notifications, or multiple persisted results for one logical job.

## 9. Event Envelope

Use a stable envelope for internal domain events:

{
  "eventId": "evt_example",
  "eventName": "submission.created",
  "eventVersion": 1,
  "occurredAt": "2026-10-11T00:00:00.000Z",
  "correlationId": "corr_example",
  "producer": "submissions",
  "payload": {}
}

Identifiers and payloads must be validated before processing. Timestamps use
ISO 8601 UTC values in serialized event payloads.

## 10. Initial Domain Events

- user.created
- user.onboarded
- problem.created
- problem.published
- submission.created
- submission.queued
- submission.started
- submission.completed
- skill.updated
- recommendation.created
- ai.job.created
- ai.job.completed
- ai.job.failed
- contest.joined
- contest.submitted
- contest.completed
- assessment.started
- assessment.completed
- project.created
- project.completed

An event must have a clear owner and published schema. Do not emit an event
merely because an arbitrary function ran.

## 11. Transaction and Event Safety

When a database mutation must reliably result in a background job, avoid
assuming that a database write and queue publish form one atomic operation.

For critical workflows:
1. Validate the request.
2. Commit the business record and durable processing intent together when
   the chosen architecture supports a transactional outbox.
3. Publish or dispatch the intent.
4. Make consumers idempotent.
5. Record retries and terminal failures.
6. Reconcile stuck jobs with a controlled recovery process.

Introduce a transactional outbox implementation when a critical workflow
requires it; do not create an empty outbox module during architecture-only work.

## 12. API Compatibility

- Add optional fields when backward-compatible.
- Treat breaking changes as a versioned contract decision.
- Version persisted or queued payloads when their schema may change.
- Keep UI, API, and worker contracts aligned through shared schemas and tests.
- Never let one runtime silently depend on undocumented fields from another.