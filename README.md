<!-- readme-architect:start(hero) -->
<div align="center">

# when-ya

> **Collaborative Financial Goal & Milestone Roadmap — Turning couple saving targets into exact completion dates, interactive What-If simulations, and shared milestone clarity.**

[![Next.js 15](https://img.shields.io/badge/Next.js-15.5-7aa2f7?style=for-the-badge&logo=nextdotjs&logoColor=white)](./package.json)
[![TypeScript Strict](https://img.shields.io/badge/TypeScript-Strict-7aa2f7?style=for-the-badge&logo=typescript&logoColor=white)](./tsconfig.json)
[![Neon PostgreSQL](https://img.shields.io/badge/Neon-PostgreSQL%2016-9ece6a?style=for-the-badge&logo=postgresql&logoColor=white)](./src/db/schema.ts)
[![Vitest: 15 Passing](https://img.shields.io/badge/Vitest-15%20Passing-9ece6a?style=for-the-badge&logo=vitest&logoColor=white)](./src/lib/finance/__tests__/engine.test.ts)
[![License: MIT](https://img.shields.io/badge/License-MIT-bb9af7?style=for-the-badge)](#license--copyright)

<p align="center">
  <a href="#overview">Overview</a> •
  <a href="#key-features">Key Features</a> •
  <a href="#system-architecture">Architecture</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#api-reference">API Reference</a> •
  <a href="#troubleshooting">FAQ</a>
</p>

---

</div>
<!-- readme-architect:end(hero) -->

---

<!-- readme-architect:start(overview) -->
<span id="overview"></span>
## Overview & Problem Statement

Couples planning major life milestones—such as an emergency fund, wedding, or first-home down payment (DP)—often face anxiety and friction because timelines feel vague (*"maybe in 2–3 years"*), priorities compete silently, and spreadsheets break on mobile phones.

**when-ya** solves this by replacing retrospective expense trackers and brittle spreadsheets with a calm, mobile-first financial roadmap built for coffee-date planning:

- **Exact Completion Dates:** Converts current balances, monthly saving capacities, and expected annual yields (e.g., 5% p.a. RDPU / Money Market Funds) into exact calendar dates (e.g., `14 Aug 2028`).
- **Clear Priority Sequencing:** Supports both sequential **Waterfall** cascades and parallel **Percentage Split** allocations without losing historical contribution records.
- **Zero-Friction Couple Transparency:** Gives both partners clarity via a dedicated **Partner Mode** Magic Link and verified monthly deposit logs.
- **Resilient Forecasting:** Missing a month or logging an emergency withdrawal never breaks the plan—the engine recalculates the new date and offers 3-month and 6-month recovery plans.

For full product specifications, user personas, and mathematical formulas, see [prd.md](./prd.md).
<!-- readme-architect:end(overview) -->

---

<!-- readme-architect:start(features) -->
<span id="key-features"></span>
## Key Features

| Module | Capability | Details |
| :--- | :--- | :--- |
| **Priority Matrix** | Waterfall & Percentage Split | Drag-and-drop or keyboard-reorder priorities (`1..N`); Waterfall cascades same-month partial overflow automatically; Percentage Split redistributes completed goal weights (`proportional` or `highest_priority`). |
| **Exact Date Engine** | Deterministic Math (`FV` / `NPER` / `PMT`) | Pure UTC month-by-month simulation with day-level interpolation, optional inflation buffer escalation, and a 600-month (50-year) horizon cap. |
| **What-If Simulator** | Real-Time Coffee-Date Sandbox | Non-destructive Zustand drawer with monthly adjustment slider + direct numeric input (`-IDR 5M` to `+IDR 15M`), discretionary cut chips, one-time/annual THR lump-sum injector, yield overrides, WhatsApp summary copy, and live **Time Saved** delta. |
| **Partner Mode** | Read-Only Magic Link & Invites | 256-bit random tokens (`SHA-256` hashed in DB), optional 4–6 digit PIN (`scrypt` + Upstash rate limiting), expiry & instant revoke, plus Co-Owner workspace invitations. |
| **Visual Roadmap & Chart** | Vertical, Gantt & Projected vs. Actual | Mobile-first vertical sub-milestone checkpoints, desktop Gantt timeline, and Recharts multi-series trajectory comparing Baseline Plan, Actual Logged, and Dynamic Forecast. |
| **Check-in & Guardrails** | Proof Logs & Reverse-Calculator | Atomic deposit/withdrawal/yield logging with client-side WebP receipt compression (EXIF GPS stripped), plus deadline-to-PMT reverse calculator with a 60% combined net income guardrail. |
<!-- readme-architect:end(features) -->

---

<!-- readme-architect:start(architecture) -->
<span id="system-architecture"></span>
## System Architecture & Execution Flow

```mermaid
%%{init: {'theme': 'base', 'themeVariables': { 'primaryColor': '#24283b', 'primaryTextColor': '#c0caf5', 'primaryBorderColor': '#7aa2f7', 'lineColor': '#7dcfff'}}}%%
flowchart TB
    subgraph Client["Web Client (Next.js App Router + React 19)"]
        UI["Roadmap & Partner UI"]
        Sim["What-If Simulator (Zustand)"]
        CalcClient["Shared Finance Engine (TS)"]
        UI --> Sim
        Sim --> CalcClient
        UI --> CalcClient
    end

    subgraph Edge["Vercel Serverless Route Handlers"]
        API["/api/v1/* & Better Auth Guard (Zod)"]
        MagicGate["/api/v1/partner/[token]/view + Upstash Rate Limit"]
        CalcServer["Shared Finance Engine (TS)"]
        API --> CalcServer
    end

    subgraph Infra["Neon & Storage Infrastructure"]
        PG[("Neon Serverless PostgreSQL 16 (Drizzle ORM)")]
        Demo[("In-Memory Demo Store (when DATABASE_URL empty)")]
        Storage[("Cloudflare R2 / Vercel Blob (Receipts)")]
    end

    UI -->|"Authenticated Requests"| API
    UI -->|"Read-Only Magic Link"| MagicGate
    API -->|"DATABASE_URL Set"| PG
    API -->|"Demo Fallback"| Demo
    API -->|"Presigned / Multipart Upload"| Storage
    MagicGate -->|"Scoped Snapshot"| PG
    MagicGate -->|"Demo Snapshot"| Demo
```

> **Flow Accessibility Summary:** Architecture diagram illustrating requests flowing from the Next.js web client and local What-If Simulator (sharing the pure TypeScript finance engine) to Vercel route handlers protected by Better Auth or Magic Link rate-limiting, backed by Neon PostgreSQL via Drizzle ORM (or an automatic in-memory demo store when `DATABASE_URL` is unset) and Cloudflare R2 or Vercel Blob for receipt proofs.
<!-- readme-architect:end(architecture) -->

---

<!-- readme-architect:start(directory) -->
<span id="repository-structure"></span>
## Project Directory Structure

```text
├── 📄 .env.example                 # Environment variable template (Neon, Auth, R2/Blob, Upstash)
├── ⚙️ .gitignore                   # Ignores node_modules, .next, .env*, and *.tsbuildinfo
├── ⚙️ drizzle.config.ts            # Drizzle Kit PostgreSQL migration configuration
├── ⚙️ eslint.config.mjs            # ESLint flat config (Next.js + strict no-explicit-any)
├── ⚙️ next.config.ts               # Next.js 15 config with outputFileTracingRoot
├── 📦 package.json                 # Dependencies and verified npm scripts
├── ⚙️ postcss.config.mjs           # Tailwind CSS v4 PostCSS plugin
├── 📄 prd.md                       # Complete Product Requirements Document
├── 📁 src
│   ├── 📁 app                      # Next.js App Router pages & /api/v1 + /api/auth endpoints
│   │   ├── 📁 api                  # REST handlers (workspaces, goals, contributions, receipts, partner)
│   │   ├── 📄 globals.css          # Calm fintech CSS tokens & Tailwind v4 theme
│   │   ├── 📁 invite               # Partner Co-Owner invite acceptance page (/invite/[token])
│   │   ├── 📄 layout.tsx           # Root layout with bundled @fontsource Inter & Plus Jakarta Sans
│   │   ├── 📁 login                # Production Better Auth Sign-In / Sign-Up / Google OAuth page
│   │   ├── 📄 page.tsx             # Main dashboard entrypoint (Demo auto-load or Auth redirect)
│   │   └── 📁 partner              # Read-only Partner Mode page (/partner/[token])
│   ├── 📁 components               # Modular feature UI (checkin, guardrails, partner, roadmap, settings, simulator, ui)
│   ├── 📁 db                       # Drizzle schema (9 tables + Better Auth), Neon pooler, and seed script
│   ├── 📁 hooks                    # TanStack Query hooks for roadmap & mutations
│   ├── 📁 lib                      # Pure TS finance engine, Zod schemas, Better Auth config, receipt compressor
│   ├── 📁 server                   # Session/membership guards, crypto/rate-limit, R2/Blob adapter, repositories
│   └── 📁 stores                   # Zustand transient What-If Simulator store
├── ⚙️ tsconfig.json                # TypeScript strict + noUncheckedIndexedAccess config
└── ⚙️ vitest.config.ts             # Vitest test runner configuration
```
<!-- readme-architect:end(directory) -->

---

<!-- readme-architect:start(techstack) -->
## Technology Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Framework** | Next.js 15 (`App Router`), React 19, TypeScript (strict) | Full-stack SSR/API routes and responsive UI |
| **Styling & UI** | Tailwind CSS v4, Radix UI Primitives, Lucide Icons | Accessible calm fintech UI, sliders, dialogs, and tabs |
| **Typography** | `@fontsource/plus-jakarta-sans`, `@fontsource/inter` | Offline-safe bundled fonts with tabular numeric alignment |
| **Charts & State** | Recharts, Zustand, TanStack Query, Zod | Trajectory visualization, What-If sandbox, and strict schema validation |
| **Database & ORM** | Neon Serverless PostgreSQL 16 + Drizzle ORM | Pooled serverless transactions and PR database branching |
| **Auth & Security** | Better Auth, Node `crypto` (`scrypt` / `SHA-256`), Upstash Redis | Email/Password + Google OAuth, Magic Link PIN hashing, and rate limiting |
| **Object Storage** | Cloudflare R2 (`@aws-sdk/client-s3`) or Vercel Blob | Private transfer receipt proofs with EXIF-stripped WebP compression |
| **Testing** | Vitest | Deterministic financial engine and cryptographic helper unit tests |
<!-- readme-architect:end(techstack) -->

---

<!-- readme-architect:start(setup) -->
<span id="quick-start"></span>
## Prerequisites & Installation

### Prerequisites
- **Node.js** `>= 20.x` (verified on `v24.22.3`)
- **npm** `>= 10.x`
- *(Optional for Live Mode)* A **Neon PostgreSQL** database, **Cloudflare R2** or **Vercel Blob** bucket, and **Upstash Redis** instance

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/hanifalkauni/when-ya.git
cd when-ya
npm install
```

### 2. Run Instantly in Demo Mode (Zero Setup)
When `DATABASE_URL` is not configured, **when-ya** runs with an in-memory seeded workspace (*Raka & Nadia Future Plan*):
```bash
npm run dev
```
- **Main Dashboard:** `http://localhost:3000`
- **Instant Partner Mode Preview:** `http://localhost:3000/partner/raka-nadia-demo`

### 3. Connect Neon PostgreSQL (Live Production Mode)
Copy [`.env.example`](./.env.example) to `.env.local`, set `DATABASE_URL` (use Neon's `-pooler` connection string) and `BETTER_AUTH_SECRET`, then push the schema and seed initial data:
```bash
npm run db:push
npm run db:seed
npm run dev
```
<!-- readme-architect:end(setup) -->

---

<!-- readme-architect:start(env) -->
## Environment Variables

All environment variables are documented in [`.env.example`](./.env.example). When `DATABASE_URL` is omitted, Demo Mode activates automatically; once `DATABASE_URL` is set, Better Auth and strict `workspace_members` authorization are enforced.

| Variable | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Connection String | Optional (Live only) | `""` (Demo Mode) | Neon PostgreSQL pooled connection string (`-pooler`). |
| `BETTER_AUTH_SECRET` | String (32+ bytes) | Live Mode | `""` | Secret key used by Better Auth to sign session tokens. |
| `BETTER_AUTH_URL` | URL | Optional | `http://localhost:3000` | Canonical application base URL for Better Auth callbacks. |
| `GOOGLE_CLIENT_ID` | String | Optional | `""` | Google OAuth Client ID (enables "Continue with Google"). |
| `GOOGLE_CLIENT_SECRET` | String | Optional | `""` | Google OAuth Client Secret. |
| `R2_ACCOUNT_ID` | String | Optional | `""` | Cloudflare R2 account ID for presigned receipt URLs. |
| `R2_ACCESS_KEY_ID` | String | Optional | `""` | Cloudflare R2 S3-compatible access key ID. |
| `R2_SECRET_ACCESS_KEY` | String | Optional | `""` | Cloudflare R2 S3-compatible secret access key. |
| `R2_BUCKET_NAME` | String | Optional | `""` | Private Cloudflare R2 bucket name for receipt images. |
| `BLOB_READ_WRITE_TOKEN` | String | Optional | `""` | Vercel Blob token (used if R2 credentials are not set). |
| `UPSTASH_REDIS_REST_URL` | URL | Optional | `""` | Upstash Redis REST endpoint for Partner Mode PIN rate limiting. |
| `UPSTASH_REDIS_REST_TOKEN` | String | Optional | `""` | Upstash Redis REST bearer token. |
<!-- readme-architect:end(env) -->

---

<!-- readme-architect:start(api) -->
<span id="api-reference"></span>
## Usage & API Reference

All application endpoints live under `/api/v1` and validate JSON inputs via Zod (`src/lib/validation/schemas.ts`), while authentication endpoints live under `/api/auth/[...all]`.

<details>
<summary><b>View All 17 REST & Auth Endpoints</b></summary>

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/auth/[...all]` | Public | Better Auth handlers (Email/Password Sign In & Sign Up, Google OAuth, session lookup). |
| `GET` / `POST` | `/api/v1/workspaces` | Authenticated | List user workspaces or create a new couple workspace with a default Waterfall rule. |
| `PATCH` | `/api/v1/workspaces/:id` | Member | Update partner labels, monthly capacities, optional net incomes, payday, `planStartDate`, or inflation settings. |
| `GET` | `/api/v1/workspaces/:id/roadmap` | Member | Fetch workspace, goals, milestones, allocation rules, contribution ledger, Partner breakdown, and server-computed projections. |
| `POST` | `/api/v1/workspaces/:id/goals` | Member | Create a financial goal with optional sub-milestones. |
| `PATCH` | `/api/v1/workspaces/:id/goals/reorder` | Member | Atomically reorder goal `priority_rank` values. |
| `PATCH` / `DELETE` | `/api/v1/workspaces/:id/goals/:goalId` | Member | Update goal (recalculates `completed`/`active` status) or delete and rebalance Split weights. |
| `PUT` | `/api/v1/workspaces/:id/allocation` | Member | Switch between `waterfall` and `percentage_split` (weights must sum to `10000` bps) and set overflow strategy. |
| `GET` / `POST` | `/api/v1/workspaces/:id/contributions` | Member | List paginated logs or record a deposit/withdrawal/yield adjustment inside an atomic transaction. |
| `POST` | `/api/v1/workspaces/:id/receipts/presign` | Member | Generate an R2 presigned `PUT` URL or handle `multipart/form-data` upload to Vercel Blob (`<= 5 MB`). |
| `GET` | `/api/v1/workspaces/:id/receipts/:logId` | Member or Partner Token | Return a short-lived signed URL for an attached transfer proof. |
| `POST` | `/api/v1/workspaces/:id/reverse-calc` | Member | Calculate required monthly (`PMT`), weekly, and daily savings for a target date + 60% income guardrail check. |
| `GET` / `POST` | `/api/v1/workspaces/:id/invitations` | Owner / Member | List sent co-owner invitations or mint a 7-day invitation link. |
| `POST` | `/api/v1/invitations/:token/accept` | Authenticated | Accept an invitation and bind the user's `partner_a` / `partner_b` slot (rejects slot conflicts). |
| `GET` / `POST` | `/api/v1/workspaces/:id/share-links` | Owner / Member | List active/past links or mint a 256-bit Partner Mode Magic Link with optional 4–6 digit PIN. |
| `DELETE` | `/api/v1/workspaces/:id/share-links/:linkId` | Owner | Immediately revoke a Partner Mode Magic Link. |
| `POST` | `/api/v1/partner/:token/view` | Public + Token | Verify token (+ rate-limited PIN if set) and return sanitized read-only Partner Mode snapshot. |

</details>
<!-- readme-architect:end(api) -->

---

<!-- readme-architect:start(testing) -->
## Testing & Quality Assurance

### How-To Recipes: Running Verification & Workflows

Follow these practical task-oriented recipes to verify financial calculations, run production builds, or push Neon database migrations:

```bash
# Recipe 1: Run deterministic financial engine & crypto unit tests (15 tests)
npm run test

# Recipe 2: Run strict TypeScript typecheck & ESLint verification
npm run typecheck && npm run lint

# Recipe 3: Create an optimized production build
npm run build

# Recipe 4: Push Drizzle schema & seed Raka & Nadia demo data to Neon
npm run db:push && npm run db:seed
```

All financial projection formulas (`simulateRoadmap`, `calculateRequiredMonthlySavings`, `calculateRecoveryPlan`, and `computeTrajectoryComparison`) share one zero-dependency TypeScript implementation between browser and server to guarantee zero drift.
<!-- readme-architect:end(testing) -->

---

<!-- readme-architect:start(deployment) -->
## Deployment (Vercel + Neon)

**when-ya** is architected for zero-config deployment on **Vercel** paired with **Neon Serverless PostgreSQL**:

1. Connect the [hanifalkauni/when-ya](https://github.com/hanifalkauni/when-ya) repository in the Vercel dashboard.
2. Add your Neon pooled `DATABASE_URL` and `BETTER_AUTH_SECRET` (plus optional R2/Blob, Google OAuth, and Upstash Redis variables) in Vercel Project Environment Variables.
3. Push schema migrations to Neon before or during release:
   ```bash
   npm run db:push
   ```
4. *(Optional)* Pair **Neon Database Branching** with Vercel Preview Deployments to test Drizzle schema changes against isolated branches per pull request.
<!-- readme-architect:end(deployment) -->

---

<!-- readme-architect:start(troubleshooting) -->
<span id="troubleshooting"></span>
## Troubleshooting & FAQ

<details>
<summary><b>View Common Questions & Solutions</b></summary>

### 1. Why does the app load directly as "Raka & Nadia" without a login screen?
When `DATABASE_URL` is empty, **when-ya** automatically starts in **Demo Mode** using an in-memory repository so you can explore the roadmap, What-If Simulator, and Partner Mode (`/partner/raka-nadia-demo`) immediately. As soon as `DATABASE_URL` is configured, `/` enforces Better Auth sessions and redirects unauthenticated visitors to `/login`.

### 2. Which Neon connection string should I use?
Use Neon's **pooled** connection string (containing `-pooler` in the hostname). The database client in [`src/db/index.ts`](./src/db/index.ts) uses `@neondatabase/serverless` `Pool` so multi-step ledger/balance updates run inside real interactive PostgreSQL transactions.

### 3. How are transfer receipts kept private?
Client uploads are compressed to `.webp` via HTML5 Canvas before leaving the browser (automatically stripping EXIF GPS metadata). In production, files are written either to a private **Cloudflare R2** bucket (served via 5-minute presigned URLs) or **Vercel Blob** via [`/api/v1/workspaces/[id]/receipts/presign`](./src/app/api/v1/workspaces/[id]/receipts/presign/route.ts), and access is gated by workspace membership or an active Magic Link with `showReceipts: true`.

</details>
<!-- readme-architect:end(troubleshooting) -->

---

<!-- readme-architect:start(license) -->
## Security & Contributing

- **No Bank Scraping Credentials:** **when-ya** uses manual check-ins with optional receipt proofs to eliminate Open Banking credential exposure.
- **Cryptographic Controls:** Magic Link and invitation tokens are hashed with `SHA-256` before persistence; optional Partner Mode PINs use `scrypt` with `crypto.timingSafeEqual` and sliding-window rate limiting (`10 attempts / 15 min`).
- **Contributions:** Open an issue or pull request on [hanifalkauni/when-ya](https://github.com/hanifalkauni/when-ya) and ensure `npm run test`, `npm run typecheck`, `npm run lint`, and `npm run build` pass before submitting.

---

## License & Copyright

Distributed under the **MIT** License.

```text
SPDX-License-Identifier: MIT
Copyright (c) 2026 Muhammad Hanif. All rights reserved.
```
<!-- readme-architect:end(license) -->
