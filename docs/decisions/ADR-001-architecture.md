# ADR-001: Modular Monolith and Runtime Boundaries

- Status: Accepted
- Date: 2026-10-11
- Decision owners: AlgoArenaAI engineering

## Context

AlgoArenaAI contains several business domains: problems, submissions, contests,
identity, skills, AI jobs, assessments, career workflows, and more.

Starting with separate microservices for every domain would add deployment,
network, observability, and consistency costs before these boundaries are proven.

At the same time, user-submitted code execution and asynchronous AI work require
isolation from normal HTTP request handling.

## Decision

1. Use a modular monolith for the primary business API.
2. Keep the web application separate from the API.
3. Keep asynchronous processing in a separate worker runtime.
4. Keep untrusted code execution behind a separate isolated runner boundary.
5. Organize backend code by domain ownership.
6. Keep shared request, response, event, and job contracts explicit.
7. Use /api/v1 for the public application API.
8. Use Neon PostgreSQL as the durable business system of record.
9. Add Redis-compatible queue/cache infrastructure when the required milestone
   introduces it.
10. Preserve a valid Day 1 framework choice instead of migrating frameworks
    solely for architectural style.

If the API framework has not been selected in the implementation, prefer a
TypeScript Node.js framework such as NestJS for the modular API structure.

## Consequences

Positive:
- Clearer business ownership
- Simpler local development
- Easier end-to-end debugging
- Fewer distributed transactions
- A practical migration path if a domain later needs independent scaling

Trade-offs:
- Domain boundaries need code-review discipline.
- The API is still a deployable unit for many business domains.
- A worker or runner needs a well-defined communication contract.
- Shared database changes must respect domain ownership.

## Rejected Alternatives

### Microservice per domain from Day 1
Rejected because it introduces operational complexity before scale or team
ownership requires it.

### Execute submitted code in an API handler
Rejected because untrusted programs could exhaust API resources or access
privileged runtime context.

### Put all asynchronous work in web request handlers
Rejected because long-running AI and judge operations need bounded execution,
retries, and observable job states.

## Revisit When

Reconsider this decision when:
- A specific domain needs independent deployments or scaling.
- Team ownership boundaries become stable.
- Measured operational bottlenecks justify service separation.
- Security or compliance requirements demand a stronger isolation boundary.

Do not split a service merely because its folder is large.