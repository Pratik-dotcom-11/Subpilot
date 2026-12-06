<div align="center">

<img src="src/assets/subpilot-logo.svg" alt="Subpilot Logo" width="52" height="52" />

# Subpilot

**Your subscriptions. Your money. Your decisions.**

An intelligent personal subscription management platform that brings recurring payments, renewal tracking, spending insights, savings simulations, and subscription value analysis into one organized workspace.

![React](https://img.shields.io/badge/React-19-17171E?style=flat-square&logo=react&logoColor=8B5CF6)
![TypeScript](https://img.shields.io/badge/TypeScript-7C3AED?style=flat-square&logo=typescript&logoColor=FFFFFF)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-17171E?style=flat-square&logo=tailwindcss&logoColor=8B5CF6)
![Supabase](https://img.shields.io/badge/Supabase-16C172?style=flat-square&logo=supabase&logoColor=FFFFFF)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-17171E?style=flat-square&logo=postgresql&logoColor=16C172)
![Vercel](https://img.shields.io/badge/Vercel-111116?style=flat-square&logo=vercel&logoColor=FFFFFF)

[Problem & Solution](#the-problem--solution) · [Features](#key-features) · [Workflow](#how-subpilot-works) · [Architecture](#system-architecture) · [Structure](#project-structure) · [Getting Started](#getting-started) · [Security](#security-and-data-privacy)

</div>

---

## The Problem & Solution

Recurring subscriptions across entertainment, productivity, cloud storage, and software quickly fragment across billing dates and currencies.

- **The Problem:** Users lose track of upcoming renewals, forget free trials before charges occur, lack a consolidated monthly spend view, and keep paying for low-value services.
- **The Solution:** Subpilot unifies every recurring plan into one dashboard with normalized monthly/annualized totals, a 0–100 **Health Score**, a what-if **Savings Simulator**, and server-verified **AI Advisor** insights.

---

## Key Features

- **Subscription Management (`/subscriptions`)** — Full CRUD ledger with cycle normalization (`weekly`, `monthly`, `quarterly`, `half_yearly`, `annual`, `one_time`), multi-currency totals (`INR`, `USD`, `EUR`, `GBP`, `CAD`, `AUD`), filters, and CSV export.
- **Renewal Calendar & Trial Protection (`/calendar`)** — Monthly/weekly schedules, trial countdowns, and configurable reminder lead times without silent trial-to-paid conversion assumptions.
- **Analytics & Reports (`/analytics`, `/insights`)** — Interactive Recharts views (line, bar, area, pie, donut), category/provider breakdowns, date-range presets, and user-scoped monthly CSV reports.
- **Subscription Value Engine (`/value-engine`)** — Computes transparent 0–100 Health Scores from usage frequency, importance, satisfaction, and optional budget affordability.
- **Savings Simulator & Price Intelligence (`/simulator`)** — Models monthly/annual savings when reconsidering plans alongside recorded `subscription_price_history` tracking.
- **AI Subscription Advisor (`/advisor`)** — Grounded Q&A powered by the JWT-protected `ai-advisor` Edge Function using server-computed, PII-stripped metrics (`GEMINI_API_KEY` or `OPENAI_API_KEY` configured in Supabase Edge Function Secrets).
- **Gmail Authentication & Workspace (`/auth`, `/settings`)** — Gmail + Password and Gmail One-Time Code auth, password visibility toggle, onboarding preferences, theme persistence, and account deletion (`delete-account`).

---

## How Subpilot Works

```mermaid
flowchart TD
    A["Gmail Authentication"] --> B["Personal Workspace"] --> C["Add Subscriptions"]
    C --> D["Track Renewals & Trials"] --> E["Analyze Spending & Value"] --> F["Simulate Savings & Decide"]

    style A fill:#17171E,stroke:#7C3AED,color:#FFFFFF
    style B fill:#17171E,stroke:#8B5CF6,color:#FFFFFF
    style C fill:#17171E,stroke:#8B5CF6,color:#FFFFFF
    style D fill:#17171E,stroke:#FF641C,color:#FFFFFF
    style E fill:#17171E,stroke:#16C172,color:#FFFFFF
    style F fill:#7C3AED,stroke:#8B5CF6,color:#FFFFFF
```

---

## System Architecture

```mermaid
flowchart TD
    U["User Browser"] --> FE["Subpilot Frontend (React + TypeScript + Vite)"]
    FE --> SC["Supabase JS Client (PKCE)"]
    SC --> AUTH["Supabase Auth"]
    SC --> DB["PostgreSQL 17 (15 Tables + RLS)"]
    SC --> EF["Supabase Edge Functions (Deno)"]

    style U fill:#111116,stroke:#A1A1AA,color:#FFFFFF
    style FE fill:#17171E,stroke:#7C3AED,color:#FFFFFF
    style SC fill:#17171E,stroke:#8B5CF6,color:#FFFFFF
    style AUTH fill:#17171E,stroke:#FF641C,color:#FFFFFF
    style DB fill:#17171E,stroke:#16C172,color:#FFFFFF
    style EF fill:#17171E,stroke:#8B5CF6,color:#FFFFFF
```

---

## Technology Stack

![Vite](https://img.shields.io/badge/Vite-7C3AED?style=flat-square&logo=vite&logoColor=FFFFFF)
![Framer Motion](https://img.shields.io/badge/Framer_Motion-17171E?style=flat-square&logo=framer&logoColor=8B5CF6)
![Recharts](https://img.shields.io/badge/Recharts-FF641C?style=flat-square&logoColor=FFFFFF)
![Playwright](https://img.shields.io/badge/Playwright-16C172?style=flat-square&logo=playwright&logoColor=FFFFFF)
![Git](https://img.shields.io/badge/Git-17171E?style=flat-square&logo=git&logoColor=FF641C)
![GitHub](https://img.shields.io/badge/GitHub-111116?style=flat-square&logo=github&logoColor=FFFFFF)

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Radix UI / shadcn/ui, Framer Motion, Recharts
- **Backend & Data:** Supabase PostgreSQL 17, Supabase Auth, 3 Deno Edge Functions (`ai-advisor`, `delete-account`, `renewal-digest`)
- **Quality & Hosting:** `node --test` (32 unit/integration/security tests), `oxlint`, Playwright E2E, Vercel (`vercel.json`)

---

## Project Structure

```text
Subpilot/
├── public/                 # Static favicon SVG copied into the production bundle
├── src/
│   ├── animations/         # Framer Motion variants and viewport animation wrappers
│   ├── assets/             # Subpilot SVG brand mark
│   ├── components/         # Recharts charts, common widgets, navigation shell, shadcn/ui primitives
│   ├── contexts/           # Auth, Theme, and Notification React providers
│   ├── features/           # Domain modules (advisor, analytics, auth, calendar, landing, simulator, subscriptions, value-engine)
│   ├── hooks/              # Shared hooks (useAuth, useTheme, useNotifications, useAsync, useDebounce)
│   ├── integrations/       # Supabase client initialization and typed database types
│   ├── layouts/            # AppLayout and AuthLayout wrappers
│   ├── lib/                # Env validation, route constants, design tokens, utilities
│   ├── pages/              # Route views (Landing, Auth, Overview, Subscriptions, Calendar, Analytics, Simulator, Advisor, Settings)
│   ├── services/           # Supabase queries, Edge Function calls, and auth services
│   ├── types/              # Strict TypeScript domain contracts
│   └── utils/              # Currency, date, error, URL, and CSV sanitization helpers
├── supabase/
│   ├── functions/          # Deno Edge Functions (ai-advisor, delete-account, renewal-digest)
│   ├── migrations/         # PostgreSQL schema migrations, triggers, cron jobs, and RLS policies
│   ├── templates/          # Subpilot HTML email templates for signup confirmation, OTP, and recovery
│   └── config.toml         # Local Supabase CLI project and auth configuration
├── tests/                  # Unit, integration, security test suites and Playwright E2E runner
├── .env.example            # Frontend Vite environment variable template
├── package.json            # Dependencies and npm scripts
└── vercel.json             # Vercel SPA rewrites and HTTP security headers
```

---

## Getting Started

**Prerequisites:** Node.js 20+, npm, and an existing Supabase project with `supabase/migrations/` applied.

```bash
git clone https://github.com/Pratik-dotcom-11/Subpilot.git
cd Subpilot
npm install
cp .env.example .env.local
```

Add your Supabase project URL and public key to `.env.local` (never place service-role or AI keys in `VITE_*` variables):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-or-anon-key
```

Run `npm run dev` to start Vite locally, or use `npm run build` (`tsc -b && vite build`), `npm run lint` (`oxlint`), `npm test`, and `npm run preview`.

---

## Security and Data Privacy

- **Row Level Security:** Enabled on all 15 `public` PostgreSQL tables with explicit `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies scoped to `auth.uid()` and zero anonymous table grants.
- **Auth & Secret Hygiene:** Uses Supabase PKCE authentication with protected workspace routes (`ProtectedRoute`); sensitive backend operations (`ai-advisor`, `delete-account`, `renewal-digest`) run server-side in JWT-verified Edge Functions.
- **Input & Export Hardening:** Validates `http:`/`https:` URLs, sanitizes internal redirects, and neutralizes spreadsheet formulas in CSV exports.

---

## Roadmap

- [ ] Sync Custom SMTP and Subpilot email templates in hosted Supabase Auth for branded OTP delivery
- [ ] Add server-side currency exchange rate conversion for multi-currency dashboards
- [ ] Support bulk subscription CSV import with field validation
- [ ] Automate Playwright end-to-end checks in GitHub Actions CI

---

<div align="center">

**Subpilot** — *Your subscriptions. Your money. Your decisions.*
Take control of your recurring expenses. Make every subscription count. · [GitHub Repository](https://github.com/Pratik-dotcom-11/Subpilot)

</div>
