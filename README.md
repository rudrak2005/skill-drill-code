# SkillDrillCode

<div align="center">

# `</> SkillDrillCode`

### AI-Assisted Competitive Programming, Engineering Labs & Technical Interview Platform

**A full-stack monorepo workspace for DSA practice, sandboxed multi-language code execution, AI-powered tutoring & code review, real-time collaboration, and engineering skill verification.**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-SkillDrillCode-8B5CF6?style=for-the-badge)](https://code.skill-drill-code.workers.dev)
[![GitHub](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github)](https://github.com/rudrak2005/skill-drill-code)
[![Backend](https://img.shields.io/badge/API-Render%20Docker-46E3B7?style=for-the-badge)](https://skill-drill-code.onrender.com/api/v1/health)
[![Status](https://img.shields.io/badge/Tests-401%20Passing-22C55E?style=for-the-badge)](https://github.com/rudrak2005/skill-drill-code)

</div>

---

## Table of Contents

- [Project Overview](#project-overview)
- [Why SkillDrillCode](#why-skilldrillcode)
- [Core Objectives](#core-objectives)
- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [End-to-End Workflow](#end-to-end-workflow)
- [Working Pipelines](#working-pipelines)
- [Application Flow](#application-flow)
- [Monorepo Folder Structure](#monorepo-folder-structure)
- [Technology Stack](#technology-stack)
- [Frontend Architecture](#frontend-architecture)
- [Backend Architecture](#backend-architecture)
- [AI Development & Learning Layer](#ai-development--learning-layer)
- [Code Execution & Worker Pipeline](#code-execution--worker-pipeline)
- [Real-Time Collaboration & Video Engine](#real-time-collaboration--video-engine)
- [Security Architecture](#security-architecture)
- [API Overview](#api-overview)
- [Local Development Setup](#local-development-setup)
- [Environment Variables](#environment-variables)
- [Deployment](#deployment)
- [Testing and Validation](#testing-and-validation)
- [Future Scope](#future-scope)
- [Project Links](#project-links)
- [Conclusion](#conclusion)

---

## Project Overview

**SkillDrillCode** (`algoarenaai`) is a production-oriented, full-stack monorepo platform that brings competitive programming, engineering labs, technical interview simulation, real-time collaboration, and AI-guided learning into a single unified workspace.

Instead of splitting practice across a separate problem judge, an AI chat window, a SQL/DBMS sandbox, a mock-interview tool, and a portfolio tracker, SkillDrillCode unifies these workflows around a shared database, execution queue, and multi-provider AI gateway:

```text
Discover Problem / Lab
         ↓
Plan & Understand (Think Before Code + AI Intuition)
         ↓
Write Code (Monaco Editor / Multi-File Workspace)
         ↓
Execute & Judge (Local Runner / Judge0 / E2B + BullMQ)
         ↓
Review & Optimize (AI Code Review + Complexity Analysis)
         ↓
Simulate & Verify (AI Mock Interviews + Contests + Skill Passport)
```

---

## Why SkillDrillCode

Traditional technical interview and engineering preparation is fragmented across disconnected tools:

```text
DSA Judge
     +
SQL / DBMS Tooling
     +
AI Chat Tab (Copy-Paste Context)
     +
Mock Interview Video Call
     +
Shared Scratchpad
     +
Progress & Portfolio Tracker
```

SkillDrillCode integrates these capabilities into one cohesive architecture:

```text
                    ┌──────────────────────────┐
                    │      SkillDrillCode      │
                    └─────────────┬────────────┘
                                  │
        ┌─────────────────────────┼─────────────────────────┐
        │                         │                         │
   Practice & Labs          AI & Interviews           Execution & Growth
        │                         │                         │
   Monaco Workspace         Multi-Provider AI         BullMQ + Workers
   Simulation Arena         Markdown Responses        Judge0 / E2B / Local
   SQL / DBMS / OOP         6-Phase Mock Interview    Contests & Streaks
   System Design            WebRTC Video + Screen     XP, Rating & Passport
        │                         │                         │
        └─────────────────────────┼─────────────────────────┘
                                  │
                             Persistence
                                  │
                     PostgreSQL (Prisma 7) + Redis
```

---

## Core Objectives

1. Provide a fast, accessible, browser-based coding workspace with Monaco Editor and visual problem diagrams.
2. Deliver deterministic multi-language code execution with queue admission control, rate limiting, and worker isolation.
3. Build a multi-provider AI gateway with automatic fallback, task-based routing, token/cost tracking, and formatted Markdown rendering.
4. Support full-spectrum engineering practice beyond DSA: SQL, DBMS, OOP, System Design, Project Builder, and Simulation Arena (`SIM-150`).
5. Enable real-time collaborative coding rooms with built-in WebRTC audio/video/screen sharing.
6. Track genuine skill growth via solve-time analytics, XP/rating ledgers, daily challenges, contests, and verifiable Skill Passports.
7. Maintain strong security boundaries with Argon2id hashing, HTTP-only cookies, origin/CSRF guards, SSRF protection, and SQL sandbox validation.

---

## Key Features

### Coding & DSA Arena
- Curated problem catalog with difficulty tiers (`ROOKIE`, `CORE`, `ELITE`, `APEX`, `QUANTUM`) and topic tags.
- **Think-Before-Code** planning notes, visual Mermaid/LeetCode diagrams, and sample test-case runners.
- **Daily Challenges** with UTC date assignment, completion tracking, and streak history.
- **Contests & Leaderboards** with time-window enforcement, registrations, and deterministic score/penalty snapshots.
- **Simulation Arena** featuring 150 simulation problems (`SIM-150`) and high-level contest tracks.

### Engineering Labs & Workspaces
- **SQL Workspace**: Safe user SQL validation blocking destructive/privileged statements.
- **DBMS, OOP & System Design** dedicated learning and architecture workspaces.
- **Browser Project Workspace & Builder**: Multi-file editing, live HTML preview (`SkillDrillCode Live Preview`), and terminal command execution.
- **Company Bank**: 15 core companies and 18 question categories with source attribution and deduplication.

### AI Learning & Autonomous Generation
- **4-Mode Problem Explanations**: `Intuition`, `Example walkthrough`, `Constraints & edge cases`, and `Pattern & complexity`.
- **Progressive 4-Stage Hints**: `Direction` -> `Observation` -> `Algorithm` -> `Pseudocode`.
- **Multi-Language Problem Translation**: `English`, `Hindi`, and `Hinglish` with protected code/math artifact preservation and TTL caching.
- **Private AI Code & Optimization Reviews**: Static correctness review and complexity/trade-off analysis saved to private user history.
- **Floating AI Assistant Widget**: Context-aware helper with safe proposed UI actions (`navigate`, `search`, `set_theme`, `scroll`).
- **Formatted Markdown Rendering**: Shared `MarkdownRenderer` across all AI panels (headings, bold, italic, strikethrough, code blocks, tables, blockquotes, lists, links, and powers-of-10 math formatting).
- **Autonomous Question Generation**: Admin-controlled AI generation pipeline with originality checks and editorial previews.

### Mock Interviews & Real-Time Collaboration
- **AI Mock Interviews**: Multi-phase adaptive flow (`OPENING`, `CLARIFICATION`, `FOLLOW_UP`, `PUSHBACK`, `TRADE_OFFS`, `CLOSING`) with hire-signal feedback.
- **WebRTC Live Video Engine**: Built-in HD audio, video, screen sharing, and signaling (`/interview`, `/collaboration`) with optional TURN/LiveKit support.
- **Collaboration Rooms**: Room codes, presence tracking, shared editing, and review comments.

### Gamification, Careers & Security
- **XP, Levels & Practice Rating**: Persisted account summaries and unique per-problem event ledgers.
- **Skill Graph, Roadmaps & Skill Passport**: Shareable verified engineering passports (`/passport/share/[slug]`).
- **Assessments & Recruiter Portal**: Technical assessments and candidate evaluation workflows.
- **Authentication & Protection**: Argon2id passwords, HTTP-only cookies, 6-digit Email OTP (Brevo HTTP API + Resend/SMTP fallback), Google OAuth 2.0, `AuthOriginGuard`, `@nestjs/throttler`, Helmet CSP headers, and optional Cloudflare Turnstile.

---

## System Architecture

```text
┌──────────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER (apps/web)                      │
│                                                                      │
│  Next.js 16 (App Router) • React 19 • Tailwind CSS v4                │
│  Monaco Editor • Mermaid Diagrams • MarkdownRenderer • WebRTC UI     │
│  Deployed on Cloudflare Workers via @opennextjs/cloudflare           │
└──────────────────────────────────┬───────────────────────────────────┘
                                   │
                                   │ HTTPS / Same-Origin Proxy (/api/v1)
                                   │ WebRTC Signaling / SSE Streams
                                   ▼
┌──────────────────────────────────────────────────────────────────────┐
│                        API LAYER (apps/api)                          │
│                                                                      │
│  NestJS 12 • Express 5 • 40 Domain Modules                           │
│  AuthOriginGuard • AuthenticationGuard • ThrottlerGuard • Helmet     │
│  ValidationPipe • AI Gateway • Execution Queue Adapter               │
└──────────────┬───────────────────────────────────┬───────────────────┘
               │                                   │
               ▼                                   ▼
┌─────────────────────────────┐     ┌──────────────────────────────────┐
│     PERSISTENCE & QUEUE     │     │       AI & EXECUTION LAYER       │
│                             │     │                                  │
│  PostgreSQL + Prisma 7      │     │  Multi-Provider AI Gateway       │
│  Redis (ioredis) + BullMQ   │     │  (Gemini, Groq, OpenRouter,      │
│  Users, Problems, Contests, │     │   Mistral, Voyage, Cloudflare)   │
│  Submissions, AI Reviews,   │     │                                  │
│  Passports, Interviews      │     │  apps/worker + AAEI / AI Workers │
│                             │     │  Local Runner / Judge0 / E2B     │
└─────────────────────────────┘     └──────────────────────────────────┘
```

---

## End-to-End Workflow

```text
                    USER OPENS WORKSPACE
                             │
                             ▼
                ┌────────────────────────┐
                │ Auth (Cookie / OAuth)  │
                └────────────┬───────────┘
                             │
                             ▼
                ┌────────────────────────┐
                │ Load Problem / Lab     │
                │ Statement & Test Cases │
                └────────────┬───────────┘
                             │
             ┌───────────────┼───────────────┐
             ▼               ▼               ▼
       Think & Plan     AI Assistant     Edit Code
     (Notes/Diagram)   (Explain/Hints)   (Monaco IDE)
             │               │               │
             └───────────────┼───────────────┘
                             ▼
                ┌────────────────────────┐
                │ Run / Submit Solution  │
                └────────────┬───────────┘
                             │
                             ▼
                ┌────────────────────────┐
                │ Queue / Worker / Judge │
                └────────────┬───────────┘
                             │
              ┌──────────────┴──────────────┐
              ▼                             ▼
       Verdict & Metrics             AI Code Review
     (XP, Rating, Streak)          (Optimization/Trade-offs)
              │                             │
              └──────────────┬──────────────┘
                             ▼
                Skill Graph & Passport Update
```

---

## Working Pipelines

### Code Execution Pipeline

```text
User clicks Run / Submit
         ↓
ExecutionRateLimitGuard (Run: 20/min, Submit: 10/min)
         ↓
Idempotency & Payload Validation (max 50 test cases)
         ↓
CodeExecutionService.execute()
    ├── Local Runner (if enabled & available)
    └── Judge0 / E2B / BullMQ Worker Queue
         ↓
TestCaseEngineService & VerdictEngineService
         ↓
ProblemSubmission + XP/Rating/SolveSession Persistence
```

### AI Gateway Pipeline

```text
User triggers AI Action (Explain / Hint / Translate / Review / Chat)
         ↓
AiUserThrottlerGuard + Prompt Size / Safety Policy Validation
         ↓
AiProviderClient.completeForTask(task)
    ├── Task-ordered provider selection (Gemini / Groq / OpenRouter / Mistral / Cloudflare)
    ├── Primary execution + automatic provider fallback
    └── Token & cost accounting
         ↓
Structured Output Validation & Cache / Private History Save
         ↓
Frontend <MarkdownRenderer /> (formatted headings, code, tables, math)
```

---

## Application Flow

```text
Landing Page (/)
     ↓
Login / Register / Verify Email (/login, /register, /verify-email)
     ↓
Dashboard & Home (/home)
     ├── Problems & Workspace (/problems, /problems/[slug])
     ├── Daily Challenge (/daily-challenge)
     ├── Contests & Leaderboards (/contests, /contests/[slug])
     ├── Simulation Arena (/simulation-arena, /simulation-arena/[code])
     ├── Engineering Labs (/engineering-lab, /sql-workspace, /dbms, /oop, /system-design)
     ├── AI Mock Interview (/interview)
     ├── Collaboration Room (/collaboration)
     ├── Project Workspace & Builder (/workspace, /projects)
     ├── Progress, Skill Graph & Passport (/progress, /skill-graph, /passport)
     └── Admin Portal (/admin/*)
```

---

## Monorepo Folder Structure

```text
skill-drill-code/
├── apps/
│   ├── api/                        # NestJS 12 REST API (/api/v1) & worker entrypoints
│   │   ├── src/
│   │   │   ├── modules/            # 40 domain modules (auth, ai-gateway, problems, video, etc.)
│   │   │   ├── main.ts             # Express/NestJS bootstrap
│   │   │   ├── worker.ts           # Background job worker
│   │   │   ├── aaei-worker.ts      # Execution engine worker
│   │   │   └── ai-worker.ts        # Async AI job worker
│   │   ├── test/                   # Node test runner suite (363 tests)
│   │   ├── Dockerfile              # Production container image for Render
│   │   └── package.json
│   │
│   ├── web/                        # Next.js 16 App Router frontend (Cloudflare Workers)
│   │   ├── app/                    # 80+ App Router pages (problems, labs, interview, admin, etc.)
│   │   ├── components/             # Shared UI, Monaco, MarkdownRenderer, AI Assistant, Video
│   │   ├── lib/                    # API clients, math formatting, execution & parsing helpers
│   │   ├── public/                 # PWA manifest icons & service worker (sw.js)
│   │   ├── next.config.ts          # Security headers, CSP & /api/v1 proxy config
│   │   ├── wrangler.jsonc          # Cloudflare Workers OpenNext deployment config
│   │   └── package.json
│   │
│   └── worker/                     # Standalone background execution worker boundary
│       ├── src/
│       ├── test/
│       └── package.json
│
├── packages/
│   ├── config/                     # Shared configuration helpers
│   ├── database/                   # Prisma 7 client generation & database utilities
│   ├── execution-protocol/         # Shared execution protocol types & contracts
│   ├── language-registry/          # Supported coding language definitions
│   ├── schemas/                    # Shared validation schemas
│   ├── types/                      # Shared TypeScript types
│   └── ui/                         # Shared UI primitives
│
├── database/                       # Prisma schema (schema.prisma) & SQL migrations
├── tests/
│   ├── smoke/                      # Workspace & web shell smoke tests
│   └── ...                         # Playwright E2E configuration & specs
├── .env.example                    # Root environment variable template
├── package.json                    # Root pnpm workspace scripts
├── pnpm-workspace.yaml             # Workspace package globs
├── playwright.config.ts            # End-to-end test configuration
└── render.yaml                     # Render blueprint for apps/api
```

---

## Technology Stack

| Layer | Technologies |
|---|---|
| **Frontend (`apps/web`)** | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Monaco Editor, Mermaid, Vitest, Testing Library |
| **Backend (`apps/api`)** | NestJS 12, Express 5, TypeScript, Prisma 7, Argon2, BullMQ, ioredis, Helmet, Nodemailer, Jest / `node:test` |
| **Worker (`apps/worker`)** | Node.js, TypeScript |
| **Shared Packages** | `@algoarenaai/database`, `@algoarenaai/execution-protocol`, `@algoarenaai/language-registry`, `@algoarenaai/config`, `@algoarenaai/schemas`, `@algoarenaai/types`, `@algoarenaai/ui` |
| **Database & Cache** | PostgreSQL (Prisma 7), Redis (`ioredis` + BullMQ) |
| **AI Providers** | Gemini, Groq, OpenRouter, Mistral, Voyage AI, Cloudflare Workers AI |
| **Code Execution** | Local Runner, Judge0, E2B Sandbox (`e2b`) |
| **Realtime & Media** | WebRTC (STUN/TURN/LiveKit optional), Server-Sent Events (SSE) |
| **Deployment** | Cloudflare Workers (`@opennextjs/cloudflare` + `wrangler`) for Web, Render (Docker) for API |

---

## Frontend Architecture

- **Framework**: Next.js 16 App Router (`apps/web/app/`) with 88 prerendered/dynamic routes.
- **Same-Origin API Proxy**: Production client requests target `/api/v1` (`NEXT_PUBLIC_API_BASE_URL`), proxied to `API_INTERNAL_URL` so HTTP-only authentication cookies remain first-party.
- **Rich Renderers**:
  - `ProblemStatementRenderer`: Parses problem statements, headings, lists, math powers, and Mermaid/LeetCode visual diagrams.
  - `MarkdownRenderer` (`apps/web/components/markdown-renderer.tsx`): Safely renders headings (`#`–`######`), bold, italic, strikethrough, inline code, fenced code blocks, tables, blockquotes, lists, horizontal rules, and safe links across all AI panels.
- **PWA Support**: Includes `app/manifest.ts`, `public/sw.js`, `public/icon.svg`, `/mobile`, and `/offline`.

---

## Backend Architecture

`apps/api` is a modular NestJS 12 application (`@Controller` + `@Injectable` services) organized into **40 domain modules**:

| Domain | Modules |
|---|---|
| **Auth & Security** | `auth`, `admin`, `integrity`, `hardening` |
| **Coding & Execution** | `problems`, `execution`, `contests`, `simulation-arena`, `workspace`, `projects` |
| **AI & Generation** | `ai-gateway`, `question-generation`, `recommendations` |
| **Engineering Labs** | `engineering`, `sql-workspace`, `dbms`, `oop`, `system-design`, `company-bank` |
| **Interviews & Realtime** | `interview`, `collaboration`, `video`, `playback` |
| **Growth & Community** | `profile`, `skills`, `roadmap`, `social-gamification`, `passport`, `community`, `community-hub`, `bookmarks` |
| **Platform & Operations** | `assessments`, `billing`, `career`, `recruiter`, `onboarding`, `notifications`/`platform-ux`, `settings`, `health` |

---

## AI Development & Learning Layer

The `ai-gateway` module provides a unified abstraction over multiple OpenAI-compatible and native providers:

- **Task-Based Routing & Fallback**: `completeForTask()` orders configured providers by task and falls back automatically when a provider is rate-limited or unavailable.
- **Safety & Bounds**: `applyAiSafetyPolicy()`, `validateAiUserPrompt()`, `validateAiOutput()`, and bounded output tokens (`512`–`4096`).
- **Idempotency & Quotas**: Request hashing, per-user daily limits, and `AiUserThrottlerGuard`.
- **Cost & Token Accounting**: Tracks `promptTokens`, `completionTokens`, `totalTokens`, and estimated USD cost when pricing is configured.

---

## Code Execution & Worker Pipeline

- **Multi-Runner Support**: Supports local compilation/execution (with `localArtifactCache`), Judge0 (`EXECUTION_RUNNER=judge0`), and E2B sandboxes.
- **Queue & Admission Control**: BullMQ-backed `ExecutionQueueAdapterService` with priority ordering (`QUICK_RUN > CONTEST > SUBMISSION`), per-user active job limits, global queue depth checks, and dead-letter queue (DLQ) recording on retry exhaustion.
- **Verdict Engine**: Normalizes LeetCode-style stdin, evaluates test case comparators, and strips hidden test-case outputs from user responses.

---

## Real-Time Collaboration & Video Engine

- **Collaboration Rooms**: Multi-user coding sessions with `PRIVATE` / invited access checks, presence tracking, and project persistence.
- **WebRTC Video Engine**: Built-in peer-to-peer audio, video, and screen sharing using Google STUN by default, with optional `ICE_TURN_*` or `LIVEKIT_*` configuration for restrictive NAT environments.

---

## Security Architecture

- **Authentication**: Argon2id password hashing, HTTP-only session cookies, Email OTP verification, and Google OAuth 2.0.
- **CSRF & Origin Protection**: `AuthOriginGuard` validates `Origin` and `Sec-Fetch-Site` on state-changing requests against `WEB_ORIGIN` and `APP_ORIGIN`.
- **RBAC**: 8 platform roles with anti-escalation checks in `admin-rbac.utils.ts`.
- **SQL & SSRF Safety**: `validateSafeUserSql()` blocks destructive/privileged SQL keywords (`ATTACH`, `PRAGMA`, etc.), and `validateAuthorizedSourceUrl()` blocks SSRF/private IPs in Company Bank imports.
- **Strict Headers & CSP**: Configured in `apps/web/next.config.ts` (`X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`, `Content-Security-Policy`).

---

## API Overview

All API endpoints are served under `/api/v1`:

| Area | Example Route Prefix |
|---|---|
| **Health** | `GET /api/v1/health` |
| **Auth** | `/api/v1/auth/*` (register, login, OTP, Google OAuth, logout) |
| **Problems & Execution** | `/api/v1/problems/*`, `/api/v1/execution/*` |
| **AI Gateway** | `/api/v1/ai/*` (explanations, hints, translation, code review, optimization, assistant) |
| **Contests & Daily** | `/api/v1/contests/*`, `/api/v1/daily-challenge/*` |
| **Progress & Profile** | `/api/v1/gamification/me`, `/api/v1/profile/*`, `/api/v1/passport/*` |
| **Labs & Interviews** | `/api/v1/interview/*`, `/api/v1/collaboration/*`, `/api/v1/workspace/*`, `/api/v1/simulation-arena/*` |
| **Admin** | `/api/v1/admin/*` |

---

## Local Development Setup

### Prerequisites

- **Node.js** `20+` (or `22+`)
- **pnpm** `10.0.0` (`corepack enable`)
- **PostgreSQL** and **Redis** (local or managed)

### 1. Clone & Install

```bash
git clone https://github.com/rudrak2005/skill-drill-code.git
cd skill-drill-code
pnpm install
```

### 2. Configure Environment Variables

```bash
cp .env.example .env
```

Fill in your database, Redis, auth, and AI provider credentials in `.env` (never commit `.env` files containing real secrets).

### 3. Build Shared Packages & Generate Prisma Client

```bash
pnpm --filter @algoarenaai/execution-protocol build
pnpm --filter @algoarenaai/database build
```

### 4. Start Development Servers

Run all apps (`web`, `api`, `worker`) in parallel:

```bash
pnpm dev
```

Or run apps individually:

```bash
pnpm --filter api dev
pnpm --filter web dev
pnpm --filter worker dev
```

- **Frontend**: `http://localhost:3000`
- **Backend API**: `http://localhost:4000/api/v1`

---

## Environment Variables

Key environment variable groups (see `.env.example` for the full template):

| Group | Variables |
|---|---|
| **Core & Origins** | `PORT` / `API_PORT`, `WEB_ORIGIN`, `APP_ORIGIN`, `NEXT_PUBLIC_API_BASE_URL`, `API_INTERNAL_URL` |
| **Database & Queue** | `DATABASE_URL`, `DIRECT_URL`, `REDIS_URL` |
| **Email OTP** | `BREVO_API_KEY`, `BREVO_FROM` (optional fallback: `RESEND_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`) |
| **OAuth** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` |
| **AI Providers** | `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `MISTRAL_API_KEY`, `VOYAGE_API_KEY`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` |
| **Code Execution** | `EXECUTION_RUNNER`, `SANDBOX_PROVIDER`, `E2B_API_KEY`, `JUDGE0_URL` |
| **Video (Optional)** | `ICE_TURN_URLS`, `ICE_TURN_USERNAME`, `ICE_TURN_CREDENTIAL`, `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` |

---

## Deployment

```text
                     INTERNET
                         │
             ┌───────────┴───────────┐
             │                       │
             ▼                       ▼
   Cloudflare Workers             Render
   (apps/web OpenNext)      (apps/api Docker)
             │                       │
             │                       │
             └──────────┬────────────┘
                        │
                        ▼
               PostgreSQL + Redis
```

### Frontend (`apps/web` on Cloudflare Workers)

Configured via [apps/web/wrangler.jsonc](apps/web/wrangler.jsonc):

```bash
pnpm install
pnpm --filter web exec opennextjs-cloudflare build
pnpm --filter web exec wrangler deploy
```

### Backend (`apps/api` on Render)

Configured via [render.yaml](render.yaml) and `apps/api/Dockerfile`:

- **Health Check Path**: `/api/v1/health`
- **Runtime**: Docker (`PORT=8080`, `NODE_ENV=production`)

---

## Testing and Validation

All workspace test suites and static checks are run via pnpm scripts:

| Command | Scope | Latest Verified Result |
|---|---|---|
| `pnpm test` | API (`node --test`), Worker (`node --test`), Smoke (`tests/smoke/*.test.mjs`) | **367/367 passed** (`363` API + `1` Worker + `3` Smoke) |
| `pnpm --filter web test` | Frontend unit & component tests (Vitest + Testing Library) | **34/34 passed** (`13` test files) |
| `pnpm typecheck` | Recursive TypeScript check across workspace packages | **10/10 workspace projects passed** |
| `pnpm lint` | ESLint on `apps/web` | **0 errors** |
| `pnpm --filter web build` | Next.js production webpack build (`next build --webpack`) | **88/88 static pages compiled** |
| `pnpm e2e` | Playwright end-to-end suite (`playwright.config.ts`) | Available for full-stack browser runs |

---

## Future Scope

- Expanded Playwright E2E coverage across authenticated interview and collaboration flows.
- Additional isolated execution runtimes and language profiles.
- Deeper AST-aware static analysis and automated test-oracle verification.
- Enhanced CRDT/offline-resilient collaborative editing in `/collaboration` and `/workspace`.
- Extended recruiter analytics and automated Skill Passport verification APIs.

---

## Project Links

| Resource | Link |
|---|---|
| **Live Web App** | https://code.skill-drill-code.workers.dev |
| **GitHub Repository** | https://github.com/rudrak2005/skill-drill-code |
| **API Health Endpoint** | https://skill-drill-code.onrender.com/api/v1/health |

---

## Conclusion

**SkillDrillCode** brings together the full lifecycle of technical mastery in one monorepo:

```text
PRACTICE & ENGINEERING LABS
            +
SANDBOXED MULTI-LANGUAGE EXECUTION
            +
MULTI-PROVIDER AI GUIDANCE & REVIEW
            +
REAL-TIME COLLABORATION & WEBRTC INTERVIEWS
            +
VERIFIED SKILL PASSPORTS
            =
      SKILLDRILLCODE
```

---

<div align="center">

**SkillDrillCode — Drill · Code · Grow.**

Private repository — All rights reserved.

</div>
