# AlgoArenaAI — Data Ownership and Transaction Boundaries

**Status:** Accepted baseline
**Primary system of record:** Neon PostgreSQL

## 1. Database Strategy

Neon PostgreSQL is the primary system of record for durable business data.

Rules:
- Do not add PostgreSQL to Docker Compose.
- Keep credentials in environment configuration or a managed secret store.
- Do not commit database URLs or passwords.
- Use schema migrations for production schema changes.
- Use constraints and transactions for invariants that must always hold.
- Avoid creating a database abstraction without a concrete requirement.
- Do not create production tables on Day 2 merely to demonstrate progress.

A Redis-compatible service may be used for queues, caching, short-lived state,
and rate limiting when the relevant feature requires it. Redis is not the
authoritative source for durable business records.

## 2. Domain Data Ownership

| Domain | Data owned |
|---|---|
| Auth | Credential metadata, sessions or refresh-token records |
| Users | Account identity and lifecycle |
| Profiles | Preferences, profile details, onboarding state |
| Problems | Problem statements, examples, constraints, versions, visibility |
| Submissions | Source snapshots, status, verdict, resource usage |
| Judge | Test-run coordination and normalized evaluation results |
| Contests | Contest configuration, participation and timing |
| Skills | Skill evidence and derived skill estimates |
| Recommendations | Recommendation inputs, decisions and history |
| AI | AI job metadata, status, usage metadata and validated outputs |
| Assessments | Assessment definitions, attempts and results |
| Projects | Project metadata, progress and artifacts references |
| Community | Posts, comments, reports, moderation decisions |
| Notifications | Delivery intent and delivery status |
| Organizations | Organization membership and role assignments |
| Billing | Plans, entitlements and usage accounting |
| Integrity | Abuse signals and restricted audit metadata |
| Admin | Administrative actions and audit records |
| Analytics | Aggregated product activity and measurement records |

A domain owns its rules even when some records are stored in shared relational
tables. Other modules must use an explicit service or contract rather than
mutating its records directly.

## 3. Transaction Boundaries

Use a single database transaction when multiple changes form one business
invariant within the same database.

Examples:
- Create a user and required account metadata.
- Join a contest and record eligibility after validating its rules.
- Persist a submission and its initial processing intent.
- Complete an assessment and persist its final result.
- Apply a durable entitlement change and its audit record.

Do not keep a transaction open while:
- Waiting for an AI provider
- Running user code
- Sending a notification through an external service
- Waiting for a long-running worker
- Performing other slow network operations

Use asynchronous jobs and explicit state transitions for long-running work.

## 4. Submission Data

A submission record should eventually capture the information needed to
reproduce and understand the evaluation, subject to retention and privacy rules.

Potential fields include:
- Submission ID
- User ID
- Problem ID and immutable problem version
- Language identifier
- Source-code snapshot or protected source reference
- Status and normalized verdict
- Created, started, and completed timestamps
- Time and memory usage where available
- Safe compiler/runtime error metadata
- Correlation and evaluation version metadata

Do not expose hidden test cases, private grader metadata, or internal runner
details through ordinary submission APIs.

Retention rules for source code and execution logs must be defined before
launch and aligned with the product's privacy requirements.

## 5. AI Data

Persist only the AI data that the product needs.

Separate:
- Job metadata and lifecycle
- Validated user-visible result
- Provider/model metadata required for observability
- Token or cost usage metadata when available
- Internal failure diagnostics with restricted access

Do not store provider API keys in database records.

Do not treat unvalidated raw model output as a published problem, official
solution, skill update, or assessment result.

## 6. Privacy and Data Minimization

- Collect only information needed for an explicit product purpose.
- Protect credentials, session records, source code, and assessment answers.
- Avoid logging passwords, access tokens, refresh tokens, and API keys.
- Restrict access to sensitive records by role and ownership.
- Use aggregate or anonymized activity for analytics where appropriate.
- Define retention and deletion behavior before releasing personal-data features.

## 7. Schema Change Policy

Before adding or changing a table:
1. Identify the owning domain.
2. Describe the invariant and access pattern.
3. Decide whether constraints or an index are required.
4. Write a reversible or safely forward-compatible migration strategy.
5. Test the migration against a disposable database.
6. Consider existing records and concurrent writes.
7. Document rollback or recovery limitations.

Never manually change the production schema in a way that bypasses migrations.

## 8. Day 2 Completion Boundary

Day 2 establishes the data ownership and transaction rules.

It does not create production tables, seed fake production data, or configure
live database credentials. Database implementation occurs in its scheduled
milestone.