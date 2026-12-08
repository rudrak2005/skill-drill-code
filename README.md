# SkillDrillCode (`algoarenaai`)

Full-stack AI-powered coding practice, technical interview simulation, and engineering skill verification monorepo. Built with **Next.js 16**, **NestJS 12**, **Prisma 7**, **PostgreSQL**, **Redis / BullMQ**, **Cloudflare Workers (OpenNext)**, and **WebRTC**.

---

## Key Features

- **Coding & DSA Arena**: Curated and AI-generated problems, daily challenges, contests, leaderboards, and sandboxed code execution (`E2B` / worker queue).
- **AI Mock Interviews & Live Video Engine**: Multi-phase adaptive technical interviews (`Opening`, `Clarification`, `Follow-up`, `Pushback`, `Trade-offs`, `Closing`) with hire-signal reports and built-in **WebRTC HD audio, video, and screen sharing** (`/interview`, `/collaboration`).
- **Real-Time Collaboration Rooms**: Shared code editor with room codes, presence tracking, revision history, line comments, and live WebRTC video/audio calls.
- **Engineering Labs**: Dedicated workspaces for **SQL**, **DBMS**, **OOP**, **System Design**, **Project Builder**, and **Simulation Arena**.
- **Company Bank & Career Readiness**: Company-tagged question banks, skill graphs, verified skill passports (`/passport`), roadmaps, assessments, and recruiter portals.
- **Autonomous Question Generation**: Multi-provider AI gateway supporting **Gemini**, **Groq**, **OpenRouter**, **Mistral**, **Voyage**, and **Cloudflare Workers AI** with automatic fallback and deduplication.
- **Authentication & Security**:
  - Argon2id password hashing and HTTP-only session cookies (`SameSite=Lax` via same-origin `/api/v1` proxy).
  - **6-digit Email OTP** verification and password reset via **Brevo HTTP API** (with Resend and SMTP fallback).
  - **Google OAuth 2.0** cross-domain handoff flow.
  - Rate limiting (`@nestjs/throttler`), Helmet security headers, origin guards, and optional Cloudflare Turnstile verification.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend (`apps/web`)** | Next.js 16 (App Router, React 19), TypeScript, Tailwind CSS v4, Monaco Editor, Mermaid, Vitest |
| **Backend (`apps/api`)** | NestJS 12, Express 5, TypeScript, Prisma 7, Argon2, Nodemailer, BullMQ, Jest |
| **Worker (`apps/worker`)** | Node.js / TypeScript background execution worker |
| **Shared Packages** | `@algoarenaai/database`, `config`, `schemas`, `types`, `ui` |
| **Database & Queue** | PostgreSQL, Redis |
| **Deployment** | Cloudflare Workers (`@opennextjs/cloudflare`) for Web, Render (Docker) for API |

---

## Monorepo Structure

```text
.
├── apps/
│   ├── api/                 # NestJS REST API (/api/v1), Auth, AI Gateway, Video Signaling
│   ├── web/                 # Next.js 16 frontend deployed via OpenNext on Cloudflare Workers
│   └── worker/              # Background job & sandbox execution worker
├── packages/
│   ├── config/              # Shared configuration helpers
│   ├── database/            # Prisma client build & database utilities
│   ├── schemas/             # Shared validation schemas
│   ├── types/               # Shared TypeScript types
│   └── ui/                  # Shared UI components
├── database/                # Prisma schema (schema.prisma) & migrations
├── tests/                   # Smoke & Playwright end-to-end tests
├── .env.example             # Environment variable template
├── package.json             # Root workspace scripts (pnpm@10.0.0)
├── pnpm-workspace.yaml      # pnpm monorepo workspace config
└── render.yaml              # Render Docker service blueprint for apps/api
```

---

## Getting Started

### Prerequisites

- **Node.js** `20+` (or `22+`)
- **pnpm** `10.0.0` (`corepack enable`)
- **PostgreSQL** & **Redis** (local or managed, e.g. Neon / Supabase / Upstash)

### 1. Install Dependencies

```bash
pnpm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` at the repository root and fill in your credentials:

```bash
cp .env.example .env
```

Key variable groups in `.env`:

- **Core & Database**: `DATABASE_URL`, `DIRECT_URL`, `REDIS_URL`, `API_PORT`, `WEB_ORIGIN`, `APP_ORIGIN`, `NEXT_PUBLIC_API_BASE_URL`
- **Email OTP Delivery**:
  - `BREVO_API_KEY` (`xkeysib-...`) & `BREVO_FROM` (`SkillDrillCode <you@gmail.com>`) — recommended HTTPS API delivery
  - Optional fallback: `RESEND_API_KEY` / `RESEND_FROM`, `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM`
- **Google OAuth**: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`
- **AI Providers**: `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`, `AI_BASE_URL`, `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `MISTRAL_API_KEY`, `VOYAGE_API_KEY`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`
- **Code Sandbox**: `SANDBOX_PROVIDER`, `E2B_API_KEY`
- **Video Engine (Optional TURN/LiveKit)**: Built-in WebRTC works out of the box with Google STUN; optionally set `ICE_TURN_URLS`, `ICE_TURN_USERNAME`, `ICE_TURN_CREDENTIAL` or `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`

### 3. Generate Prisma Client & Build Shared Database Package

```bash
pnpm --filter @algoarenaai/database build
```

### 4. Run Locally

Start all workspace apps in development mode:

```bash
pnpm dev
```

Or run individual apps:

```bash
pnpm --filter api dev
pnpm --filter web dev
pnpm --filter worker dev
```

- **Web**: `http://localhost:3000`
- **API**: `http://localhost:4000/api/v1` (Health check: `GET /api/v1/health`)

---

## Scripts

| Command | Description |
| :--- | :--- |
| `pnpm dev` | Run `web`, `api`, and `worker` in parallel dev mode |
| `pnpm build` | Build all packages and apps |
| `pnpm typecheck` | Run TypeScript typechecking across the workspace |
| `pnpm lint` | Run ESLint on `apps/web` |
| `pnpm test` | Run API, worker, and smoke tests |
| `pnpm --filter web test` | Run frontend unit tests (Vitest) |
| `pnpm e2e` | Run Playwright end-to-end tests |
| `pnpm format:check` | Check formatting with Prettier |

---

## Deployment

### Backend (`apps/api` on Render)

Configured via [render.yaml](render.yaml) using `apps/api/Dockerfile`:

- **Health Check Path**: `/api/v1/health`
- **Required Env Vars**: `DATABASE_URL`, `DIRECT_URL`, `REDIS_URL`, `WEB_ORIGIN`, `APP_ORIGIN`, `BREVO_API_KEY`, `BREVO_FROM`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`, and AI/Sandbox keys.

### Frontend (`apps/web` on Cloudflare Workers)

Built with `@opennextjs/cloudflare` and deployed to Cloudflare Workers (`apps/web/wrangler.jsonc`):

- **Build command**:
  ```bash
  pnpm install && pnpm --filter web exec opennextjs-cloudflare build
  ```
- **Deploy command**:
  ```bash
  pnpm --filter web exec wrangler deploy
  ```
- **Variables**: `API_INTERNAL_URL`, `NEXT_PUBLIC_API_BASE_URL`, `NODE_ENV=production`

---

## License

Private repository — All rights reserved.
