# Product Requirements Document (PRD): when-ya

> **Document Version:** 1.0 (Production-Ready Specification)  
> **Product Name:** when-ya — Collaborative Financial Goal & Milestone Roadmap  
> **Target Market:** Indonesia-first (IDR default, RDPU/Money Market yields, THR support), globally extensible (multi-currency ready)  
> **Prepared By:** Senior Product Manager & Principal Software Architect  
> **Status:** Ready for Engineering & Design Kickoff  

---

## Table of Contents

1. [Executive Summary & Success Metrics](#1-executive-summary--success-metrics)
2. [User Personas](#2-user-personas)
3. [Detailed Functional Requirements & Acceptance Criteria](#3-detailed-functional-requirements--acceptance-criteria)
4. [Edge Cases & System Behavior Matrix](#4-edge-cases--system-behavior-matrix)
5. [Technical Architecture & Stack](#5-technical-architecture--stack)
6. [Data Models & Database Schema](#6-data-models--database-schema)
7. [API Specification](#7-api-specification)
8. [Financial Calculation Engine (Formulas & Pseudocode)](#8-financial-calculation-engine-formulas--pseudocode)
9. [UI/UX Direction & Design System](#9-uiux-direction--design-system)
10. [Security, Privacy & Non-Functional Requirements](#10-security-privacy--non-functional-requirements)
11. [Phased Delivery Plan (MVP v1 vs. v2)](#11-phased-delivery-plan-mvp-v1-vs-v2)

---

## 1. Executive Summary & Success Metrics

### 1.1 Problem Statement
Couples planning major life milestones—such as an emergency fund, wedding, or house down payment (DP)—frequently experience relational friction, financial anxiety, and decision paralysis. Existing personal finance apps focus on **retrospective expense tracking** (categorizing past coffee purchases) rather than **prospective goal roadmapping**. Meanwhile, spreadsheets are brittle, intimidating on mobile devices, and rarely shared transparently between partners. As a result:
- Timelines feel vague (*"maybe in 2–3 years"*) rather than concrete.
- Priorities compete silently without an agreed funding order.
- One partner carries the mental load of financial modeling while the other feels disconnected or anxious about whether they are "on track."

### 1.2 Core Solution
**when-ya** is a calm, transparent, mobile-first web application that transforms a couple's financial targets and monthly saving capacity into an **exact, living milestone roadmap**. Both partners can see exact target completion dates, simulate "What-If" acceleration scenarios together in real time, log monthly deposits with proof, and adjust gracefully whenever life happens.

### 1.3 Product Principles
1. **Clarity over Complexity:** Every goal resolves to a single, unmistakable completion date badge (e.g., `14 Aug 2028`).
2. **Shared Truth, Zero Friction:** Viewing the roadmap as a partner requires zero onboarding friction (one-tap Magic Link / Partner Mode).
3. **Resilient by Default:** Missing a month never "breaks" the plan; the engine calmly recalculates the new date and shows how to recover.
4. **Coffee-Date Ergonomics:** Designed mobile-first so two people can open it side-by-side over coffee and slide "What-If" levers together.

### 1.4 Success Metrics (KPIs)

| Category | Metric | Target (90 Days Post-MVP) | Measurement Method |
| :--- | :--- | :--- | :--- |
| **North Star** | **Active Roadmaps with >= 2 Consecutive Monthly Check-ins** | 40% of activated workspaces | `contribution_logs` cohort query |
| **Activation** | Time to First Complete Roadmap (>= 2 goals + allocation set) | < 5 minutes median | Funnel analytics |
| **Collaboration** | % of Workspaces with Partner Mode Viewed or Partner Joined | >= 65% within 7 days | `share_links` / `workspace_members` |
| **Engagement** | "What-If" Simulator Interactions per Active Session | >= 2.5 slider adjustments | Client telemetry events |
| **Retention** | Month-2 Workspace Retention (at least 1 check-in in M2) | >= 50% | Monthly active workspace cohort |
| **Guardrail** | Calculation Engine Drift (UI vs. Server Recalculation) | 0 IDR / 0 days discrepancy | Automated parity tests |

---

## 2. User Personas

### Persona A: "The Planner" (Primary Creator & Modeler)
- **Profile:** Raka (27), Software Engineer in Jakarta. Income: IDR 15M/month. Detail-oriented, currently maintains a messy Google Sheet with `FV()` formulas that breaks whenever he adds a bonus.
- **Goals:** Wants to sequence an Emergency Fund (IDR 30M), Wedding Fund (IDR 100M), and House DP (IDR 80M) without losing sanity. Wants to model RDPU (Money Market Fund) yields (~5% p.a.) and annual THR bonuses.
- **Frustrations:** Spreadsheets look terrible on mobile; his partner rarely opens them; recalculating dates after an unexpected car repair is tedious.
- **Key Need:** A deterministic financial engine with fast scenario sliders and clean monthly logging.

### Persona B: "The Partner Seeking Clarity" (Co-Owner / Viewer)
- **Profile:** Nadia (26), Brand Marketer in Jakarta. Income: IDR 11M/month. Financially responsible and committed, but gets overwhelmed by dense tables and complex finance jargon.
- **Goals:** Wants to know *when* they can realistically get married, how much she needs to set aside each payday, and whether their joint savings are actually growing as promised.
- **Frustrations:** Feels anxious when timelines are vague; doesn't want to download a heavy app or set up bank-scraping credentials just to check progress.
- **Key Need:** A calm, clutter-free Partner Mode dashboard showing exact countdowns, clear Person A vs. Person B commitment splits, and visible milestones (e.g., *"Venue DP ready in 4 months!"*).

---

## 3. Detailed Functional Requirements & Acceptance Criteria

### Module 1: Multi-Goal Priority Matrix & Sequential/Parallel Allocation

**User Stories:**
- *As The Planner*, I want to create multiple prioritized financial goals with target amounts, starting balances, and optional expected annual yields so that all our life milestones live in one ordered roadmap.
- *As The Planner*, I want to switch between **Waterfall Mode** and **Percentage Split Mode** so we can decide whether to knock out goals one by one or fund them in parallel.
- *As a Couple*, we want to see the **exact calendar date** each goal will be achieved so our timeline feels tangible and real.

**Functional Requirements:**
- **FR-1.1 Goal CRUD & Ordering:** Create, edit, archive, delete, and drag-and-drop reorder goals (`priority_rank`: 1..N). Each goal includes:
  - `title` (e.g., "Emergency Fund", "Wedding Fund", "House DP")
  - `category` (`emergency`, `wedding`, `housing`, `education`, `travel`, `custom`)
  - `target_amount` (IDR, positive integer)
  - `initial_balance` (IDR, >= 0)
  - `expected_annual_yield_bps` (basis points, e.g., `500` = 5.00% p.a. for RDPU; default `0`)
  - `yield_compounding` (`monthly` default; `none` when yield = 0)
  - Workspace-level `inflation_buffer_bps` (optional, e.g., `400` = 4.00% p.a., toggled per workspace in MVP v1)
- **FR-1.2 Workspace Monthly Capacity:** Configure total monthly saving capacity split by partner (`partner_a_monthly`, `partner_b_monthly`) and payday day-of-month (`contribution_day`, e.g., `25` or `1`).
- **FR-1.3 Waterfall Allocation Mode:**
  - 100% of total monthly capacity flows to the highest-priority incomplete goal (`priority_rank = 1`).
  - Once Goal 1 reaches `target_amount`, any **partial-month surplus** immediately cascades to Goal 2 in the same month, and 100% of subsequent monthly capacity flows to Goal 2, and so on.
  - Note: Existing balances in lower-priority goals *still compound* with their own `expected_annual_yield_bps` while waiting in queue.
- **FR-1.4 Percentage Split Allocation Mode:**
  - Each active goal is assigned an allocation percentage (`allocation_pct_bps`, sum across active goals must equal `10000` = 100.00%).
  - When any goal completes, its freed percentage is automatically redistributed proportionally among remaining incomplete goals (or optionally cascades to the next highest-priority goal—configurable via `overflow_strategy`: `proportional` | `highest_priority`).
- **FR-1.5 Exact Date Engine:**
  - Computes exact completion date (e.g., `14 August 2028`) using day-level linear interpolation within the final completion month.
  - Displays countdown badges (e.g., `1 yr 8 mos left`, `Target Achieved: 14 Aug 2028`).

**Acceptance Criteria:**
- [ ] Reordering goals in Waterfall Mode recalculates all downstream completion dates in < 50ms client-side.
- [ ] Switching between Waterfall and Percentage Split preserves goal definitions and immediately updates the roadmap without mutating historical `contribution_logs`.
- [ ] In Percentage Split Mode, the UI prevents saving if active weights do not sum to 100% (with a one-click "Auto-balance" helper).
- [ ] Partial-month spillover in Waterfall Mode is accurately reflected so no rupiah is lost or double-counted.

---

### Module 2: Interactive "What-If" Accelerator Simulator

**User Stories:**
- *As a Couple*, we want to drag sliders for extra monthly savings, one-time/annual bonuses (THR), or spending cuts to immediately see how many months we shave off our timeline.
- *As The Planner*, I want to experiment freely without corrupting our live plan, and optionally click **"Apply to Roadmap"** if we both agree on the new commitment.

**Functional Requirements:**
- **FR-2.1 Non-Destructive Sandbox State:** Opening the simulator clones the active workspace parameters into transient client state. No database writes occur until explicitly committed.
- **FR-2.2 Real-Time Levers:**
  - **Monthly Top-Up Slider:** `-IDR 5,000,000` to `+IDR 15,000,000` (step `IDR 250,000`, plus direct numeric input).
  - **Lump-Sum / Bonus (THR) Injector:** Add 1 or more lump sums with `{ amount, target_month, recurrence: 'once' | 'annual', target_goal: 'follow_allocation' | goal_id }`.
  - **Yield Rate Adjustment:** `0%` to `12%` p.a. (step `0.5%`, with presets: *Bank Savings 0.5%*, *RDPU 5.0%*, *SBN/ORI 6.5%*).
  - **Discretionary Cut Presets:** Quick-toggle chips (e.g., *"Cook 2x more/week (+IDR 600k/mo)"*, *"Pause 2 subscriptions (+IDR 250k/mo)"*).
- **FR-2.3 Delta Comparison Banner:**
  - Displays baseline date vs. simulated date for both the **Selected Goal** and the **Full Roadmap Completion**.
  - Highlights **"Time Saved"** (e.g., `7 months, 12 days faster — New Date: 02 Jan 2028`) and **"Extra Yield Earned"** (e.g., `+IDR 4,250,000 from compounding`).
- **FR-2.4 Commit / Share Scenario:**
  - "Apply to Plan" updates workspace monthly capacity and/or schedules planned bonuses (with confirmation modal).
  - "Save Snapshot" (v2) or "Share Scenario Summary" generates a clean copyable text/image summary for WhatsApp.

**Acceptance Criteria:**
- [ ] Moving any slider updates all goal completion dates, charts, and Time Saved deltas at 60fps (< 16ms calculation time for up to 10 goals over 360 months).
- [ ] Closing or resetting the simulator cleanly restores the persisted baseline with zero side effects.

---

### Module 3: Couple Transparency & Shared View ("Partner Mode")

**User Stories:**
- *As The Planner*, I want to generate a clean, read-only Magic Link so my partner can check our progress anytime without needing to configure settings.
- *As The Partner*, I want to see our countdown, how much each of us has contributed, and proof of monthly transfers so I feel 100% confident and aligned.

**Functional Requirements:**
- **FR-3.1 Partner Invite (Full Co-Owner):** Invite partner via email/link to join the `workspace` with `role = 'partner'`. Both partners can log contributions, edit goals (configurable permissions), and view the full roadmap.
- **FR-3.2 Read-Only Shareable Magic Link ("Partner Mode"):**
  - Generates a cryptographically secure, unguessable token (`>= 256-bit` URL-safe random token).
  - Optional **4–6 digit Passcode Gate** and optional **Expiry Date** (e.g., 7 days, 30 days, Never).
  - Instant **Revoke / Regenerate** button from workspace settings.
  - **Clean Partner View UI:** Strips out complex configuration forms; surfaces:
    1. Hero countdown card for the current active priority goal.
    2. Visual milestone roadmap & overall % funded.
    3. Commitment breakdown: Person A vs. Person B (Planned vs. Actual monthly contribution & cumulative share).
    4. Recent verified deposit feed (with receipt thumbnails if enabled).
    5. Optional toggle: Allow viewer to play with the read-only "What-If" simulator (cannot save).
- **FR-3.3 Monthly Check-in & Proof Log:**
  - Guided monthly check-in flow: *"Did you both make your November deposit?"*
  - Fields: `goal_id`, `contributor` (Partner A / Partner B / Joint / Bonus), `amount` (IDR), `contribution_date`, `entry_type` (`deposit`, `withdrawal`, `yield_adjustment`), `note`, and optional `receipt_url` (image/PDF up to 5MB, stored in private bucket with signed URLs).
  - Logging a deposit immediately updates the goal's `current_balance` (derived or cached via ledger) and recalculates the projected completion date.

**Acceptance Criteria:**
- [ ] Accessing a revoked or expired Magic Link returns a clean `404 / Link Expired` state without leaking workspace existence or data.
- [ ] Receipt attachments are never publicly indexable; they are served strictly via short-lived signed URLs authorized by session or valid Magic Link token.
- [ ] Every deposit logged appears immediately in the Actual vs. Planned trajectory chart and updates the Person A vs. Person B commitment ledger.

---

### Module 4: Visual Roadmap & Milestone Breakdown

**User Stories:**
- *As a Couple*, we want to break large goals (like a IDR 100M Wedding) into intermediate sub-milestones (e.g., 25% Venue DP, 50% Vendor Booking) so we celebrate progress along the way.
- *As a Couple*, we want a Projected vs. Actual chart that honestly shows if we fell behind last month and automatically adjusts our future finish line.

**Functional Requirements:**
- **FR-4.1 Sub-Milestones per Goal:**
  - Users can attach checkpoints to any goal defined either by **percentage** (e.g., `25%`) or **fixed amount** (e.g., `IDR 25,000,000`), with a label (e.g., "Venue DP").
  - The engine computes the exact projected date for every sub-milestone.
  - Sub-milestones automatically transition to `achieved` (with `achieved_at` timestamp) once the goal's actual balance crosses the threshold.
- **FR-4.2 Dual-View Roadmap Visualization:**
  - **Vertical Milestone Roadmap (Default on Mobile):** Chronological cards showing Active, Upcoming, and Completed goals + sub-milestones with exact dates and progress rings.
  - **Horizontal Gantt-Style Timeline (Desktop / Landscape):** Stacked timeline bars showing sequential cascades (Waterfall) or overlapping parallel bars (Percentage Split) across calendar years/quarters.
- **FR-4.3 Projected vs. Actual Growth Chart:**
  - **Baseline Plan Line (Dashed):** Original target trajectory from workspace start date.
  - **Actual Balance Line (Solid):** Historical cumulative balance from `contribution_logs`.
  - **Updated Forecast Line (Dotted/Area):** Dynamic forward projection starting from *today's actual balance* using current monthly commitment.
  - **Variance Badge:** Clearly states status: `On Track`, `Ahead by 1 mo 10 days`, or `Behind by 24 days (New Date: 08 Sep 2028)`.

**Acceptance Criteria:**
- [ ] If a couple logs IDR 0 in a month (missed deposit), the Forecast Line smoothly shifts right from the current month onward, showing the exact new completion date without throwing errors or distorting historical actuals.
- [ ] Hovering/tapping any month on the chart shows exact breakdown: Starting Balance, Contributions, Estimated Yield, and Ending Balance.

---

### Module 5: Actionable Budget & Habit Guardrails

**User Stories:**
- *As The Planner*, I want to enter a hard deadline (e.g., *"We must be ready by December 2027"*) and have when-ya tell me the exact monthly, weekly, and daily saving rate required.
- *As a Couple*, we want gentle feasibility guardrails so we know if a target date is realistic given our current capacity.

**Functional Requirements:**
- **FR-5.1 Reverse-Calculator ("Target Date to Required Savings"):**
  - Inputs: `target_amount`, `current_balance`, `desired_target_date`, `expected_annual_yield_bps`, optional `inflation_buffer_bps`.
  - Outputs:
    - **Required Monthly Contribution (`PMT`)**
    - **Weekly Equivalent** (`PMT / 4.333`) & **Daily Equivalent** (`PMT / 30.4375`)
    - **Feasibility Delta:** Compares `required_pmt` against current workspace monthly capacity (e.g., *"Needs +IDR 1,250,000/mo more than your current plan"* or *"Achievable with IDR 400,000/mo to spare"*).
- **FR-5.2 Habit Guardrail Nudges:**
  - Soft warning if required monthly savings exceeds 60% of combined stated net income (optional income field).
  - "Recovery Plan" button when a couple falls behind schedule: automatically calculates the temporary monthly top-up needed over the next 3 or 6 months to get back to the original target date.

**Acceptance Criteria:**
- [ ] Reverse-calculator handles both 0% yield (linear division) and >0% yield (exact `PMT` formula) with <= IDR 1,000 rounding accuracy when fed back into the forward engine.
- [ ] Selecting a past date or today's date when `current_balance < target_amount` gracefully displays an inline validation message rather than returning `Infinity` or `NaN`.

---

## 4. Edge Cases & System Behavior Matrix

| Edge Case | Expected System Behavior |
| :--- | :--- |
| **Missed Deposit (IDR 0 logged in a month)** | Actual balance remains flat (plus any manual yield adjustment). Forward engine recalculates from *today's* actual balance. Status badge updates to *"Behind by X days — New Date: [Date]"* and offers a 3-month "Catch-Up Plan". |
| **Underfunded / Overfunded Month** | Actual ledger records the exact amount deposited. Overfunding pulls the completion date earlier and celebrates *"Ahead by X days"*. Underfunding pushes the date back proportionally. |
| **Emergency Withdrawal from a Goal** | Supported via `entry_type = 'withdrawal'` (stored as negative `amount_delta` or positive amount with type sign). Never deletes past deposit history; balance decreases and completion date recalculates transparently. |
| **Inflation Buffer Toggle Enabled** | Target amount escalates monthly at `(1 + inflation_annual)^(1/12) - 1` during projection simulation, OR uses Fisher-adjusted real return rate. UI clearly displays both **Today's Value** (e.g., IDR 100M) and **Inflation-Adjusted Target at Completion** (e.g., IDR 108.4M). |
| **Reordering Priorities Mid-Plan** | Historical `contribution_logs` remain attached to their respective goals (balances never move automatically). Future monthly allocations immediately reroute according to the new `priority_rank`. |
| **Partial-Month Overflow (Waterfall)** | If Goal 1 needs IDR 2M to finish and monthly capacity is IDR 5M, Goal 1 completes at `2/5` of the month (approx. day 12), and the remaining IDR 3M flows into Goal 2 in the *same* month. |
| **Goal Completion in Percentage Split** | Freed percentage weight automatically redistributes to remaining active goals based on `overflow_strategy` (`proportional` by default). If all goals are funded, surplus is labeled *"Unallocated Surplus"*. |
| **Zero Monthly Contribution (`PMT = 0`)** | If `yield > 0` and `current_balance > 0`, engine still calculates compounding-only completion date (capped at 50 years / 600 months). If `yield = 0` or `current_balance = 0`, displays *"Paused — Set a monthly contribution to calculate date"*. |
| **Unreachable Horizon (> 50 Years)** | Simulation loop hard-caps at `MAX_MONTHS = 600` (50 years) to prevent infinite loops and displays `> 50 years (Adjust target or savings)`. |
| **Floating-Point Precision (IDR)** | All persisted monetary values are stored as `BIGINT` (integer Rupiah). Yield calculations use IEEE-754 double precision in-memory and round half-up to nearest integer Rupiah at monthly boundaries. |
| **Already Completed Goal (`balance >= target`)** | Marked `completed`, completion date = date threshold was crossed, receives `0` future allocation, and displays 100%+ badge. |

---

## 5. Technical Architecture & Stack

### 5.1 Recommended Tech Stack
- **Frontend Framework:** Next.js 15+ (App Router), React 19, TypeScript (strict mode)
- **Styling & Component System:** Tailwind CSS v4 + shadcn/ui (Radix UI primitives for accessible sliders, dialogs, and drawers)
- **Data Visualization:** Recharts (responsive SVG charts with custom tooltips, dashed/solid multi-series lines, and accessible ARIA labels)
- **State & Data Fetching:** TanStack Query (server state & optimistic updates) + Zustand (transient What-If Simulator sandbox state)
- **Shared Calculation Package:** Pure, zero-dependency TypeScript module (`packages/finance-engine` or `src/lib/finance/`) shared identically between Client (instant 60fps What-If sliders) and Server (authoritative persistence & validation).
- **Database & ORM:** **Neon (Serverless PostgreSQL 16)** accessed via `@neondatabase/serverless` + **Drizzle ORM** (type-safe queries, pooled connections, and Neon Database Branching synced with Vercel Preview Deployments)
- **Authentication:** **Better Auth** (or Auth.js / NextAuth v5) supporting Google OAuth & Email Magic Link with database-backed sessions in Neon
- **File Storage (Receipts):** **Cloudflare R2** (S3-compatible private bucket with short-lived presigned URLs) or **Vercel Blob** (proxied through authenticated Next.js route handlers)
- **Rate Limiting:** **Upstash Redis** (via Vercel Marketplace) for Magic Link passcode brute-force protection
- **Hosting & CI/CD:** **Vercel** (Edge/Node serverless routes) + GitHub Actions (Vitest unit tests for financial math parity, Playwright E2E)

### 5.2 High-Level System Architecture

```mermaid
flowchart TB
    subgraph Client["Web App (Next.js + React + Tailwind on Vercel)"]
        UI["Roadmap & Partner UI"]
        Sim["What-If Simulator (Zustand)"]
        CalcClient["Shared Finance Engine (TS)"]
        UI --> Sim
        Sim --> CalcClient
        UI --> CalcClient
    end

    subgraph Edge["Vercel Serverless / Route Handlers"]
        API["REST API & Auth Guard (Zod + Better Auth)"]
        MagicGate["Magic Link Token Verifier + Upstash Rate Limit"]
        CalcServer["Shared Finance Engine (TS)"]
        API --> CalcServer
    end

    subgraph Data["Neon & Storage Infrastructure"]
        PG["Neon Serverless PostgreSQL 16 (Drizzle ORM)"]
        Storage["Private Object Storage (Cloudflare R2 / Vercel Blob)"]
    end

    UI -->|"Authenticated Requests"| API
    UI -->|"Partner Read-Only Link"| MagicGate
    API -->|"Parameterized Queries (Pooler)"| PG
    API -->|"Presigned / Proxied Upload"| Storage
    MagicGate -->|"Scoped Read-Only Query"| PG
    MagicGate -->|"Short-Lived Signed URL"| Storage
```

---

## 6. Data Models & Database Schema

### 6.1 Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o{ workspace_members : "belongs to"
    workspaces ||--o{ workspace_members : "has"
    workspaces ||--o{ workspace_invitations : "invites via"
    workspaces ||--o{ financial_goals : "contains"
    workspaces ||--|| allocation_rules : "configured by"
    workspaces ||--o{ share_links : "exposes via"
    financial_goals ||--o{ goal_milestones : "broken into"
    financial_goals ||--o{ contribution_logs : "funded by"
    users ||--o{ contribution_logs : "logged by"

    users {
        uuid id PK
        text email
        text full_name
        text avatar_url
        timestamptz created_at
    }

    workspaces {
        uuid id PK
        text name
        text currency_code
        text partner_a_label
        text partner_b_label
        bigint partner_a_monthly
        bigint partner_b_monthly
        bigint partner_a_income
        bigint partner_b_income
        int contribution_day
        date plan_start_date
        boolean inflation_enabled
        int inflation_rate_bps
        timestamptz created_at
    }

    workspace_invitations {
        uuid id PK
        uuid workspace_id FK
        text invited_email
        text partner_slot
        text token_hash UK
        timestamptz expires_at
        timestamptz accepted_at
        timestamptz created_at
    }

    workspace_members {
        uuid workspace_id PK,FK
        uuid user_id PK,FK
        text role
        text partner_slot
        timestamptz joined_at
    }

    allocation_rules {
        uuid id PK
        uuid workspace_id UK,FK
        text mode
        text overflow_strategy
        jsonb goal_weights
        timestamptz updated_at
    }

    financial_goals {
        uuid id PK
        uuid workspace_id FK
        text title
        text category
        int priority_rank
        bigint target_amount
        bigint initial_balance
        bigint current_balance
        int expected_annual_yield_bps
        text status
        date target_date_override
        timestamptz created_at
    }

    goal_milestones {
        uuid id PK
        uuid goal_id FK
        text label
        bigint threshold_amount
        int sort_order
        timestamptz achieved_at
    }

    contribution_logs {
        uuid id PK
        uuid workspace_id FK
        uuid goal_id FK
        uuid logged_by_user_id FK
        text contributor_slot
        text entry_type
        bigint amount
        date contribution_date
        text note
        text receipt_storage_path
        timestamptz created_at
    }

    share_links {
        uuid id PK
        uuid workspace_id FK
        text token_hash UK
        text passcode_hash
        boolean allow_simulator
        boolean show_receipts
        timestamptz expires_at
        timestamptz revoked_at
        timestamptz created_at
    }
```

### 6.2 Core PostgreSQL Table Specifications

> [!NOTE]
> All monetary columns use `BIGINT` representing minor-unit-free IDR (e.g., `30000000` = IDR 30,000,000). Interest/yield and inflation rates use `INTEGER` basis points (`bps`), where `500` = `5.00%` p.a., avoiding floating-point drift in persistence.

```sql
-- 1. Users (managed by Better Auth / Auth.js)
CREATE TABLE public.users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       TEXT NOT NULL UNIQUE,
  full_name   TEXT NOT NULL,
  avatar_url  TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Workspaces (Couple Space)
CREATE TABLE public.workspaces (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name               TEXT NOT NULL DEFAULT 'Our Future Plan',
  currency_code      CHAR(3) NOT NULL DEFAULT 'IDR',
  partner_a_label    TEXT NOT NULL DEFAULT 'Partner A',
  partner_b_label    TEXT NOT NULL DEFAULT 'Partner B',
  partner_a_monthly  BIGINT NOT NULL DEFAULT 0 CHECK (partner_a_monthly >= 0),
  partner_b_monthly  BIGINT NOT NULL DEFAULT 0 CHECK (partner_b_monthly >= 0),
  partner_a_income   BIGINT CHECK (partner_a_income >= 0), -- Optional net monthly income for 60% habit guardrail
  partner_b_income   BIGINT CHECK (partner_b_income >= 0),
  contribution_day   SMALLINT NOT NULL DEFAULT 25 CHECK (contribution_day BETWEEN 1 AND 28),
  plan_start_date    DATE NOT NULL DEFAULT CURRENT_DATE, -- Anchor date for Baseline Plan chart line
  inflation_enabled  BOOLEAN NOT NULL DEFAULT false,
  inflation_rate_bps INT NOT NULL DEFAULT 400 CHECK (inflation_rate_bps BETWEEN 0 AND 3000),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Workspace Members (Role & Partner Slot Binding)
CREATE TABLE public.workspace_members (
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role         TEXT NOT NULL CHECK (role IN ('owner', 'partner')),
  partner_slot TEXT NOT NULL CHECK (partner_slot IN ('partner_a', 'partner_b')),
  joined_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, user_id),
  UNIQUE (workspace_id, partner_slot)
);

-- 4. Financial Goals
CREATE TABLE public.financial_goals (
  id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id              UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  title                     TEXT NOT NULL,
  category                  TEXT NOT NULL DEFAULT 'custom'
                            CHECK (category IN ('emergency','wedding','housing','education','travel','custom')),
  priority_rank             INT NOT NULL CHECK (priority_rank >= 1),
  target_amount             BIGINT NOT NULL CHECK (target_amount > 0),
  initial_balance           BIGINT NOT NULL DEFAULT 0 CHECK (initial_balance >= 0),
  current_balance           BIGINT NOT NULL DEFAULT 0 CHECK (current_balance >= 0),
  expected_annual_yield_bps INT NOT NULL DEFAULT 0 CHECK (expected_annual_yield_bps BETWEEN 0 AND 5000),
  status                    TEXT NOT NULL DEFAULT 'active'
                            CHECK (status IN ('active', 'completed', 'archived')),
  target_date_override      DATE, -- Optional user-desired deadline for guardrail comparison
  created_at                TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_goals_workspace_rank ON public.financial_goals(workspace_id, priority_rank);

-- 5. Sub-Milestones per Goal
CREATE TABLE public.goal_milestones (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  goal_id          UUID NOT NULL REFERENCES public.financial_goals(id) ON DELETE CASCADE,
  label            TEXT NOT NULL,
  threshold_amount BIGINT NOT NULL CHECK (threshold_amount > 0),
  sort_order       INT NOT NULL DEFAULT 1,
  achieved_at      TIMESTAMPTZ
);

-- 6. Allocation Rules (1-to-1 with Workspace)
CREATE TABLE public.allocation_rules (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id      UUID NOT NULL UNIQUE REFERENCES public.workspaces(id) ON DELETE CASCADE,
  mode              TEXT NOT NULL DEFAULT 'waterfall'
                    CHECK (mode IN ('waterfall', 'percentage_split')),
  overflow_strategy TEXT NOT NULL DEFAULT 'proportional'
                    CHECK (overflow_strategy IN ('proportional', 'highest_priority')),
  -- Map of { "<goal_uuid>": weight_bps } e.g. {"uuid1": 6000, "uuid2": 4000}; sum = 10000
  goal_weights      JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. Contribution Logs (Immutable Ledger; atomic Drizzle TX updates goal balance & milestones)
CREATE TABLE public.contribution_logs (
  id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id         UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  goal_id              UUID NOT NULL REFERENCES public.financial_goals(id) ON DELETE CASCADE,
  logged_by_user_id    UUID REFERENCES public.users(id) ON DELETE SET NULL,
  contributor_slot     TEXT NOT NULL CHECK (contributor_slot IN ('partner_a', 'partner_b', 'joint', 'bonus')),
  entry_type           TEXT NOT NULL DEFAULT 'deposit'
                       CHECK (entry_type IN ('deposit', 'withdrawal', 'yield_adjustment')),
  amount               BIGINT NOT NULL CHECK (amount > 0),
  contribution_date    DATE NOT NULL DEFAULT CURRENT_DATE,
  note                 TEXT,
  receipt_storage_path TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_logs_workspace_date ON public.contribution_logs(workspace_id, contribution_date DESC);
CREATE INDEX idx_logs_goal ON public.contribution_logs(goal_id);

-- 8. Shareable Magic Links ("Partner Mode")
CREATE TABLE public.share_links (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id    UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  token_hash      TEXT NOT NULL UNIQUE, -- SHA-256 hex digest of raw URL token
  passcode_hash   TEXT,                 -- Optional Argon2/bcrypt hash for 4-6 digit PIN
  allow_simulator BOOLEAN NOT NULL DEFAULT true,
  show_receipts   BOOLEAN NOT NULL DEFAULT true,
  expires_at      TIMESTAMPTZ,
  revoked_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. Workspace Invitations (Partner Co-Owner Onboarding)
CREATE TABLE public.workspace_invitations (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id  UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  invited_email TEXT NOT NULL,
  partner_slot  TEXT NOT NULL CHECK (partner_slot IN ('partner_a', 'partner_b')),
  token_hash    TEXT NOT NULL UNIQUE,
  expires_at    TIMESTAMPTZ NOT NULL,
  accepted_at   TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

### 6.3 Authorization, Connection Pooling & Neon Strategy
- **Server-Side Workspace Authorization Guard:** All database access runs exclusively through Next.js Route Handlers / Server Actions (never directly from the browser). A shared `requireWorkspaceMember(workspaceId, userId)` middleware verifies membership in `workspace_members` before executing any Drizzle ORM query.
- **Neon Serverless Pooling:** Use the Neon pooled connection string (`-pooler`) with `@neondatabase/serverless` to prevent connection exhaustion across concurrent Vercel serverless invocations.
- **Neon Branching for Preview Environments:** Each Pull Request on GitHub spins up an isolated Neon database branch paired with its Vercel Preview Deployment, enabling safe schema migration testing without touching production data.
- **Partner Mode Magic Links:** A dedicated Next.js API route (`/api/v1/partner/:token/view`) hashes the incoming token (`SHA-256`), checks `revoked_at IS NULL` and `expires_at`, verifies the optional passcode (rate-limited via Upstash Redis), and returns a strictly curated, read-only JSON projection without issuing a session cookie.

---

## 7. API Specification

All endpoints live under `/api/v1` and use JSON payloads validated with Zod.

| Method | Endpoint | Auth | Purpose |
| :--- | :--- | :--- | :--- |
| `POST` | `/workspaces` | User | Create a new couple workspace & default waterfall rule |
| `GET` | `/workspaces/:id/roadmap` | Member | Fetch workspace, goals, milestones, allocation rules, ledger summary, and server-computed projection |
| `PATCH` | `/workspaces/:id` | Member | Update partner labels, monthly saving capacities, payday, or inflation settings |
| `POST` | `/workspaces/:id/goals` | Member | Create a financial goal + optional sub-milestones |
| `PATCH` | `/workspaces/:id/goals/reorder` | Member | Atomically update `priority_rank` array for drag-and-drop |
| `PATCH` | `/workspaces/:id/goals/:goalId` | Member | Update goal details, target, yield, or status |
| `DELETE` | `/workspaces/:id/goals/:goalId` | Member | Archive or delete a goal & rebalance remaining weights |
| `PUT` | `/workspaces/:id/allocation` | Member | Switch between `waterfall` and `percentage_split` + weights |
| `POST` | `/workspaces/:id/contributions` | Member | Log monthly deposit/withdrawal/yield (atomic TX updates balance & milestones) |
| `GET` | `/workspaces/:id/contributions` | Member | Paginated ledger filterable by goal, partner slot, or month |
| `POST` | `/workspaces/:id/receipts/presign` | Member | Generate short-lived R2/Blob upload URL for receipt attachment |
| `GET` | `/workspaces/:id/receipts/:logId` | Member / Token | Serve short-lived signed URL or proxied receipt image |
| `POST` | `/workspaces/:id/reverse-calc` | Member | Compute required monthly/daily savings for a target date |
| `POST` | `/workspaces/:id/invitations` | Owner | Send Partner Co-Owner invite email & mint invitation token |
| `POST` | `/invitations/:token/accept` | User | Accept partner invite and bind `workspace_members` slot |
| `POST` | `/workspaces/:id/share-links` | Owner | Mint a new Partner Mode Magic Link (returns raw token **once**) |
| `DELETE` | `/workspaces/:id/share-links/:linkId` | Owner | Revoke an active Magic Link immediately |
| `POST` | `/partner/:token/view` | Public + Token | Verify token (+ optional passcode) and return read-only Partner Mode snapshot |

---

## 8. Financial Calculation Engine (Formulas & Pseudocode)

This section provides the exact mathematical definitions and deterministic simulation algorithms so Frontend and Backend produce bit-for-bit identical outputs.

### 8.1 Mathematical Formulas

Let:
- $P$ = Current principal / starting balance (`current_balance`, in IDR)
- $FV_{target}$ = Target goal amount (`target_amount`, in IDR)
- $C$ = Monthly contribution (`PMT`, in IDR)
- $r_{annual}$ = Expected annual yield (`expected_annual_yield_bps / 10000`)
- $r = \frac{r_{annual}}{12}$ = Monthly periodic yield rate (nominal compounded monthly, standard for Indonesian RDPU / deposits)
- $n$ = Number of months

#### A. Linear Savings ($r = 0$)
1. **Future Value after $n$ months:**
   $$FV(n) = P + C \cdot n$$
2. **Months to Goal (`NPER`):**
   $$n = \frac{FV_{target} - P}{C} \quad (\text{for } C > 0,\; FV_{target} > P)$$
3. **Reverse Calculator — Required Monthly Savings (`PMT`):**
   $$C = \frac{FV_{target} - P}{n}$$

#### B. Compound Monthly Yield ($r > 0$, Ordinary Annuity — Contribution at End of Month)
1. **Future Value after $n$ months (`FV`):**
   $$FV(n) = P(1 + r)^n + C \cdot \frac{(1 + r)^n - 1}{r}$$
2. **Months to Goal (`NPER`):**
   $$n = \frac{\ln\left(\frac{FV_{target} \cdot r + C}{P \cdot r + C}\right)}{\ln(1 + r)} \quad (\text{valid when } P \cdot r + C > 0)$$
3. **Reverse Calculator — Required Monthly Savings (`PMT`):**
   $$C = \frac{FV_{target} - P(1 + r)^n}{\frac{(1 + r)^n - 1}{r}}$$

#### C. Inflation-Adjusted Target Escalation (Optional Toggle)
When inflation rate $i_{annual}$ is enabled, the monthly inflation rate is $i_m = (1 + i_{annual})^{1/12} - 1$. At month $t$, the escalated target is:
$$FV_{target}(t) = FV_{target}(0) \cdot (1 + i_m)^t$$
*(Because $FV_{target}(t)$ moves each month and Waterfall/Bonus cashflows are piecewise non-constant, when-ya uses a **month-by-month discrete simulation engine** as the single source of truth for multi-goal roadmaps, and uses closed-form `PMT` for single-goal reverse calculations.)*

#### D. Exact Calendar Date Interpolation
When a goal crosses its target during month index $m$ (where balance before contribution/yield is $B_{m-1} < T_m$ and ending balance is $B_m \ge T_m$):
$$\text{fraction} = \text{clamp}\left(\frac{T_m - B_{m-1}}{B_m - B_{m-1}},\; 0,\; 1\right)$$
$$\text{ExactDate} = \text{MonthStartDate}(m) + \text{round}\left(\text{fraction} \times \text{DaysInMonth}(m)\right) \text{ days}$$

### 8.2 Deterministic Multi-Goal Simulation Engine (TypeScript Pseudocode)

```typescript
export interface SimGoalInput {
  id: string;
  priorityRank: number;
  targetAmount: number;          // IDR integer
  currentBalance: number;        // IDR integer
  expectedAnnualYieldBps: number; // e.g., 500 = 5.00%
  weightBps?: number;            // Used in percentage_split (sum = 10000)
  milestones: { id: string; thresholdAmount: number }[];
}

export interface LumpSumEvent {
  monthOffset: number;           // 1 = next month
  amount: number;
  recurrence: 'once' | 'annual';
  targetGoalId?: string;         // Optional; if omitted, follows allocation mode
}

export interface SimulationConfig {
  startDate: Date;               // Anchor date (e.g., today)
  monthlyCapacity: number;       // partnerA + partnerB + whatIfDelta
  mode: 'waterfall' | 'percentage_split';
  overflowStrategy: 'proportional' | 'highest_priority';
  inflationEnabled: boolean;
  inflationRateBps: number;
  lumpSums: LumpSumEvent[];
  maxMonths?: number;            // Default: 600 (50 years)
}

export function simulateRoadmap(
  goalsInput: SimGoalInput[],
  config: SimulationConfig
) {
  const MAX_MONTHS = config.maxMonths ?? 600;
  const monthlyInflation = config.inflationEnabled
    ? Math.pow(1 + config.inflationRateBps / 10000, 1 / 12) - 1
    : 0;

  // Sort by priorityRank ascending
  const states = [...goalsInput]
    .sort((a, b) => a.priorityRank - b.priorityRank)
    .map((g) => ({
      ...g,
      balance: g.currentBalance,
      effectiveTarget: g.targetAmount,
      monthlyRate: (g.expectedAnnualYieldBps / 10000) / 12,
      completedDate: g.currentBalance >= g.targetAmount ? config.startDate : null,
      milestoneDates: new Map<string, Date>(),
      totalContributed: 0,
      totalYieldEarned: 0,
    }));

  const timelineSnapshots: Array<{
    monthOffset: number;
    date: Date;
    totalBalance: number;
    goalBalances: Record<string, number>;
  }> = [];

  for (let m = 1; m <= MAX_MONTHS; m++) {
    const activeGoals = states.filter((g) => g.completedDate === null);
    if (activeGoals.length === 0) break;

    const monthStart = addMonths(config.startDate, m - 1);
    const daysInMonth = getDaysInMonth(monthStart);

    // 1. Apply monthly yield & inflation escalation to all incomplete goals
    const prevBalances = new Map<string, number>();
    for (const g of activeGoals) {
      prevBalances.set(g.id, g.balance);
      if (monthlyInflation > 0) {
        g.effectiveTarget = Math.round(g.effectiveTarget * (1 + monthlyInflation));
      }
      const yieldEarned = Math.round(g.balance * g.monthlyRate);
      g.balance += yieldEarned;
      g.totalYieldEarned += yieldEarned;
    }

    // 2. Compute total cash pool available this month (monthly capacity + matching lump sums)
    let sharedPool = Math.max(0, config.monthlyCapacity);
    for (const ls of config.lumpSums) {
      const triggersThisMonth =
        ls.recurrence === 'once'
          ? ls.monthOffset === m
          : m >= ls.monthOffset && (m - ls.monthOffset) % 12 === 0;

      if (!triggersThisMonth) continue;

      if (ls.targetGoalId) {
        const directGoal = activeGoals.find((g) => g.id === ls.targetGoalId);
        if (directGoal) {
          const needed = Math.max(0, directGoal.effectiveTarget - directGoal.balance);
          const applied = Math.min(ls.amount, needed);
          directGoal.balance += applied;
          directGoal.totalContributed += applied;
          sharedPool += ls.amount - applied; // Spillover goes to shared pool
        } else {
          sharedPool += ls.amount;
        }
      } else {
        sharedPool += ls.amount;
      }
    }

    // 3. Allocate sharedPool according to mode (with spillover loop)
    let remainingPool = sharedPool;

    if (config.mode === 'waterfall') {
      for (const g of activeGoals) {
        if (remainingPool <= 0) break;
        const needed = Math.max(0, g.effectiveTarget - g.balance);
        if (needed === 0) continue;

        const contribution = Math.min(remainingPool, needed);
        g.balance += contribution;
        g.totalContributed += contribution;
        remainingPool -= contribution;
      }
    } else {
      // Percentage Split with iterative spillover redistribution
      let safety = 0;
      while (remainingPool > 1 && safety < 20) {
        safety++;
        const unfunded = activeGoals.filter((g) => g.balance < g.effectiveTarget);
        if (unfunded.length === 0) break;

        if (config.overflowStrategy === 'highest_priority' && safety > 1) {
          // Route spillover strictly to highest-priority unfunded goal
          const top = unfunded[0];
          const needed = top.effectiveTarget - top.balance;
          const applied = Math.min(remainingPool, needed);
          top.balance += applied;
          top.totalContributed += applied;
          remainingPool -= applied;
        } else {
          const totalWeight = unfunded.reduce((acc, g) => acc + (g.weightBps ?? 0), 0);
          let spentThisPass = 0;

          for (const g of unfunded) {
            const share =
              totalWeight > 0
                ? Math.floor(remainingPool * ((g.weightBps ?? 0) / totalWeight))
                : Math.floor(remainingPool / unfunded.length);
            const needed = Math.max(0, g.effectiveTarget - g.balance);
            const applied = Math.min(share, needed);
            g.balance += applied;
            g.totalContributed += applied;
            spentThisPass += applied;
          }

          if (spentThisPass === 0) {
            // Assign rounding remainder (<= unfunded.length IDR) to highest priority
            unfunded[0].balance += remainingPool;
            unfunded[0].totalContributed += remainingPool;
            remainingPool = 0;
          } else {
            remainingPool -= spentThisPass;
          }
        }
      }
    }

    // 4. Interpolate exact dates for crossed sub-milestones & goal completion
    for (const g of activeGoals) {
      const startBal = prevBalances.get(g.id) ?? g.balance;
      const monthDelta = g.balance - startBal;

      for (const ms of g.milestones) {
        if (!g.milestoneDates.has(ms.id) && g.balance >= ms.thresholdAmount) {
          const frac = monthDelta > 0
            ? Math.min(1, Math.max(0, (ms.thresholdAmount - startBal) / monthDelta))
            : 1;
          g.milestoneDates.set(
            ms.id,
            addDays(monthStart, Math.round(frac * daysInMonth))
          );
        }
      }

      if (g.balance >= g.effectiveTarget) {
        const frac = monthDelta > 0
          ? Math.min(1, Math.max(0, (g.effectiveTarget - startBal) / monthDelta))
          : 1;
        g.completedDate = addDays(monthStart, Math.round(frac * daysInMonth));
      }
    }

    // 5. Record monthly snapshot for charting
    timelineSnapshots.push({
      monthOffset: m,
      date: addMonths(config.startDate, m),
      totalBalance: states.reduce((sum, g) => sum + g.balance, 0),
      goalBalances: Object.fromEntries(states.map((g) => [g.id, g.balance])),
    });
  }

  return { goals: states, timelineSnapshots };
}
```

### 8.3 Reverse-Calculator Pseudocode (`PMT`)

```typescript
export function calculateRequiredMonthlySavings(params: {
  targetAmount: number;
  currentBalance: number;
  monthsRemaining: number; // Fractional months allowed (days / 30.4375)
  expectedAnnualYieldBps: number;
  inflationRateBps?: number;
}) {
  const { targetAmount, currentBalance, monthsRemaining, expectedAnnualYieldBps, inflationRateBps = 0 } = params;

  if (currentBalance >= targetAmount) {
    return { requiredMonthly: 0, requiredWeekly: 0, requiredDaily: 0, adjustedTarget: targetAmount };
  }
  if (monthsRemaining <= 0) {
    throw new Error('TARGET_DATE_IN_PAST');
  }

  const iMonth = Math.pow(1 + inflationRateBps / 10000, 1 / 12) - 1;
  const adjustedTarget = Math.round(targetAmount * Math.pow(1 + iMonth, monthsRemaining));

  const r = (expectedAnnualYieldBps / 10000) / 12;
  let requiredMonthly: number;

  if (r === 0) {
    requiredMonthly = (adjustedTarget - currentBalance) / monthsRemaining;
  } else {
    const growthFactor = Math.pow(1 + r, monthsRemaining);
    const futurePrincipal = currentBalance * growthFactor;
    if (futurePrincipal >= adjustedTarget) {
      requiredMonthly = 0; // Compounding alone covers the goal
    } else {
      requiredMonthly = (adjustedTarget - futurePrincipal) / ((growthFactor - 1) / r);
    }
  }

  const monthlyRounded = Math.ceil(requiredMonthly / 1000) * 1000; // Round up to nearest IDR 1,000
  return {
    requiredMonthly: monthlyRounded,
    requiredWeekly: Math.ceil(monthlyRounded / 4.333),
    requiredDaily: Math.ceil(monthlyRounded / 30.4375),
    adjustedTarget,
  };
}
```

---

## 9. UI/UX Direction & Design System

### 9.1 Aesthetic Philosophy: "Calm Modern Fintech"
Financial conversations between couples are emotionally charged. when-ya must feel like a **calm, reassuring sanctuary**—never like a stressful stock trading terminal or a rigid corporate spreadsheet.
- **Visual Tone:** Generous whitespace, soft neutral surfaces, crisp tabular numerals (`font-variant-numeric: tabular-nums`), and warm emerald/teal accents that communicate steady growth and trust.
- **Color Palette:**
  - **Canvas / Surface:** Warm Off-White (`#F8FAFC`) / Pure White Cards (`#FFFFFF`) with subtle `1px` Slate borders (`#E2E8F0`).
  - **Primary Accent (Growth & Trust):** Deep Emerald (`#0F766E` / `#059669`) for progress bars, achieved milestones, and "Time Saved" pills.
  - **Secondary Accent (Partner B / Comparison):** Soft Indigo (`#4F46E5`) to distinguish Partner A vs. Partner B contributions cleanly without gender stereotypes.
  - **Status Semantics:** Amber (`#D97706`) for *"Slightly Behind — Catch-Up Available"* (avoid harsh alarming reds for minor delays; reserve Rose `#E11D48` strictly for destructive actions).
- **Typography:** `Plus Jakarta Sans` (headings, friendly modern geometric) + `Inter` (body & tabular financial figures).

### 9.2 Key UI Patterns & Mobile-First Ergonomics
1. **The "Date Badge" Hero:** Every goal card prominently displays a pill badge: `Target: 14 Aug 2028` alongside a calm countdown (`1 yr 8 mos`).
2. **Coffee-Date Simulator Drawer:** On mobile, the "What-If" simulator opens as a smooth bottom sheet with thumb-friendly sliders and a sticky top banner showing the live **"Time Saved"** delta (`-7 mos -> Jan 2028`) so the couple can watch the date jump as they slide.
3. **Partner Mode Layout:** Zero navigation clutter. Opens directly to:
   - Couple Header (*"Raka & Nadia's Roadmap"*)
   - Active Priority Goal Hero Card with sub-milestone checkpoints
   - Visual Vertical Roadmap
   - Contribution Split Bar (Partner A vs. Partner B)
   - Recent Deposit Proofs
4. **Accessibility:** WCAG 2.2 AA contrast ratios (>= 4.5:1), full keyboard navigation for drag-and-drop goal reordering (up/down buttons), and screen-reader summaries for charts.

---

## 10. Security, Privacy & Non-Functional Requirements

### 10.1 Security & Privacy
- **No Bank Credentials Required:** when-ya is manual-first with proof logging, eliminating Open Banking credential risk and accelerating user trust.
- **Magic Link Hardening:**
  - Raw tokens are 32 bytes of cryptographically secure randomness (`crypto.randomBytes(32)`), base64url-encoded.
  - Only the `SHA-256` hash is stored in PostgreSQL; raw tokens are never logged.
  - Rate limiting on `/partner/:token/view` (max 10 passcode attempts per IP per 15 minutes) to prevent brute-forcing 4–6 digit PINs.
- **Receipt Storage:** Stored in a private object storage bucket (Cloudflare R2 or Vercel Blob) scoped by path (`/{workspace_id}/{log_id}.webp`). Images are compressed client-side and stripped of EXIF GPS metadata before upload, and served strictly via short-lived presigned URLs (R2) or an authenticated/token-verified proxy route (Vercel Blob).

### 10.2 Non-Functional Requirements (NFRs)
- **Performance:** What-If Simulator recalculation < 16ms; LCP < 1.8s on 4G mobile; API p95 latency < 250ms.
- **Reliability:** Calculation engine must maintain 100% unit test coverage across linear, compound, waterfall spillover, percentage redistribution, inflation, and leap-year date boundaries.
- **Localization Ready:** Currency formatting via `Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 })` abstracted so USD/SGD/MYR can be toggled cleanly in v2.

---

## 11. Phased Delivery Plan (MVP v1 vs. v2)

### Phase 1: MVP v1 (Target: 6 Weeks — Core Clarity & Partner Trust)
- **Week 1–2 (Foundation & Engine):**
  - Auth (Better Auth / Auth.js with Google & Email Magic Link), Workspace creation, Neon PostgreSQL schema + Drizzle ORM migrations + server-side auth guards.
  - Shared TypeScript Financial Calculation Engine (`simulateRoadmap`, `calculateRequiredMonthlySavings`) + comprehensive Vitest suite.
- **Week 3–4 (Core Roadmap & Simulator):**
  - Multi-Goal Priority Matrix with Drag-and-Drop reordering.
  - Waterfall Mode & Percentage Split Mode with exact date engine.
  - Interactive "What-If" Accelerator Simulator (monthly delta + THR lump-sum + yield slider + Time Saved delta).
  - Reverse-Calculator ("Target Date -> Required Monthly/Daily Savings").
- **Week 5 (Partner Mode & Tracking):**
  - Read-Only Shareable Magic Link (with optional PIN & instant revoke) + Partner Invite.
  - Monthly Check-in & Proof Log (deposit/withdrawal + receipt upload).
  - Vertical Milestone Roadmap & Projected vs. Actual Recharts visualization.
- **Week 6 (Polish & Launch):**
  - Mobile-first QA, inflation buffer toggle, edge-case hardening, and production deployment.

### Phase 2: v2 Enhancements (Post-Validation)
- **Automated Monthly Reminders:** WhatsApp / Email payday nudges (*"Payday! Ready to log your November deposit?"*).
- **Saved Scenarios & Comparison:** Side-by-side comparison of *"Conservative Plan"* vs. *"Aggressive Plan"*.
- **Gantt Desktop Timeline & Export:** Printable / shareable PDF & Instagram-story-sized milestone celebration cards (*"50% Wedding Fund Reached!"*).
- **Variable Income / Seasonal Cashflow Planner:** Support for freelancers or commission-based earners with non-uniform monthly savings.
- **Multi-Currency & Inflation Presets:** Support for couples saving in USD/SGD alongside IDR, with historical Indonesian CPI presets.
