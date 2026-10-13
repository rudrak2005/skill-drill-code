# AlgoArenaAI — System Architecture

**Status:** Accepted baseline for implementation
**Phase:** Foundation
**Last updated:** 2026-10-11

## 1. Product Goal

AlgoArenaAI is an adaptive coding, learning, assessment, AI assistance,
project-building, and career-readiness platform.

Core learning loop:

Observe → Understand → Generate → Challenge → Evaluate → Learn → Adapt

Core user journey:

Signup → Onboarding → Dashboard → Daily Challenge → Think Before Code
→ Code → Submit → Evaluate → Feedback → Skill Update → Recommendations

## 2. Architecture Principles

1. Start with a modular monolith, not premature microservices.
2. Keep frontend, API, workers, and shared contracts clearly separated.
3. Keep API handlers thin; business rules belong to domain modules.
4. Treat every user-submitted program and every AI response as untrusted.
5. Never execute submitted code inside the API process.
6. PostgreSQL is the source of truth for persistent business data.
7. Background work must support retries, timeouts, and idempotency.
8. Validate inputs at every external boundary.
9. Avoid duplicating domain rules in UI components.
10. Every production feature requires tests, security controls, and observability.

## 3. Runtime Responsibilities

### Web Application — apps/web

Technology:
- Next.js
- React
- TypeScript
- Tailwind CSS

Responsibilities:
- Rendering and navigation
- Authentication-aware page states
- Problem browsing and coding workspace
- Dashboard, learning, assessment, and career interfaces
- Calling documented API endpoints
- Accessible loading, empty, error, and success states

The web application must not contain database credentials, provider secrets,
judge secrets, or privileged business operations.

### API Application — apps/api

Technology:
- TypeScript
- Node.js
- The API framework already selected by the Day 1 implementation.
  If the framework is not yet selected, prefer NestJS.

Responsibilities:
- Request validation
- Authentication and authorization
- Domain-level business logic
- Database transactions
- API response contracts
- Rate limiting and audit records
- Creating background jobs
- Reading job and submission status

The API must never compile or execute untrusted submissions directly.

### Background Worker — apps/worker

Technology:
- TypeScript
- Node.js
- Queue adapter selected for the deployment environment

Responsibilities:
- Processing asynchronous AI jobs
- Processing notifications and analytics events
- Coordinating judge jobs with the isolated runner boundary
- Retrying safe, transient failures
- Recording job status and operational metadata

The worker is a separate runtime process. It is not another HTTP route
inside the web application.

### Isolated Code Runner — future execution service

Responsibilities:
- Run an approved execution job in a restricted environment
- Enforce CPU, memory, wall-clock, process, and output limits
- Disable network access by default
- Use a disposable workspace
- Clean up the workspace after execution
- Return normalized results to the judge orchestration layer

The runner must not receive unrestricted access to the application database,
production secrets, or internal network services.

## 4. High-Level Request Flow

Browser
  |
  v
Next.js Web
  |
  v
Versioned API (/api/v1)
  |
  +--> Authentication / Authorization
  |
  +--> Domain Module
  |       |
  |       +--> Neon PostgreSQL
  |
  +--> Queue Adapter
          |
          v
      Background Worker
          |
          +--> AI Provider Adapter
          |
          +--> Isolated Runner Adapter
          |
          +--> Notifications / Analytics

Persistent business state is stored in PostgreSQL. Queue messages coordinate
asynchronous work; they are not the authoritative record of user progress.

## 5. Frontend Route Ownership

The following is the target route map. Implement each route when its
corresponding roadmap milestone is reached.

| Route | Owner | Purpose |
|---|---|---|
| / | Marketing | Product entry page |
| /login | Identity | Sign in |
| /register | Identity | Create account |
| /dashboard | Learning | Personal learning overview |
| /problems | Problems | Browse problems |
| /problems/[slug] | Problems | Problem statement and coding workspace |
| /contests | Contests | Contest discovery |
| /contests/[slug] | Contests | Contest details |
| /coach | AI Coach | AI learning assistance |
| /placement | Career | Placement preparation |
| /sql-dbms | Learning | SQL and DBMS practice |
| /system-design | Learning | System-design learning |
| /interview | Assessments | Interview preparation |
| /progress | Learning | Skills and activity |
| /community | Community | Community participation |
| /bookmarks | User Library | Saved content |
| /settings | Identity / Profile | User preferences |

Route existence does not mean the underlying feature is already implemented.
Routes must not be presented as functional until their required API and
business logic exist.

## 6. Backend Module Boundaries

Use domain-oriented modules. Each module owns its business rules and
repositories rather than allowing unrelated modules to modify its data freely.

Initial module areas:

- auth
- users
- profiles
- problems
- submissions
- judge
- contests
- ratings
- skills
- recommendations
- ai
- sql
- dbms
- system-design
- interviews
- projects
- collaboration
- community
- notifications
- organizations
- career
- billing
- integrity
- admin
- analytics

Introduce a module when the roadmap needs it. Do not create dozens of empty
module files on Day 2.

## 7. Shared Contracts

Shared packages may contain:
- Request and response schemas
- Domain-neutral TypeScript types
- Event envelope types
- Queue payload schemas
- Constants used by multiple applications

Shared packages must not contain secrets, database connections, or
environment-specific service instances.

The API remains the authority for permission checks and business validation.

## 8. Environment Model

### Local
Developer-owned configuration; disposable test data; no production secrets.

### Development
Shared development integration environment with isolated services and data.

### Staging / Preview
Production-like configuration using non-production credentials and test data.

### Production
Restricted access, managed secrets, monitoring, backups, and approved releases.

Never reuse production credentials in local development or preview deployments.

## 9. Dependency Rules

- Web calls the API through documented contracts.
- Domain modules do not import Next.js UI code.
- Workers consume versioned payloads rather than reading arbitrary web state.
- Shared packages must not import application entry points.
- AI adapters must implement an internal contract.
- Runner orchestration must use an explicit runner adapter.
- Database ownership and cross-module transaction rules are documented separately.

## 10. Day 2 Boundary

Day 2 defines architecture and decisions.

It does not implement:
- Production authentication flows
- Database tables or migrations
- AI provider calls
- Code compilation or execution
- Full problem-solving screens
- A production queue deployment

These are implemented when their dependencies are ready.