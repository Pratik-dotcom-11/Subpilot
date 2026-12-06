<div align="center">

<img src="./src/assets/subpilot-logo.svg" alt="Subpilot Logo" width="76" height="76" />

# Subpilot

### *Your subscriptions. Your money. Your decisions.*

**An intelligent personal subscription management, Gmail discovery, renewal protection, and payment tracking platform.**

<p>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=0B0B0F" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-7.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Vite-8.4-7C3AED?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4" />
  <img src="https://img.shields.io/badge/Supabase-Postgres_%2B_RLS-22C55E?style=for-the-badge&logo=supabase&logoColor=white" alt="Supabase" />
  <img src="https://img.shields.io/badge/Vercel-SPA_Deploy-0B0B0F?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
</p>

<p>
  <img src="https://img.shields.io/badge/Gmail_Discovery-Read--Only_OAuth-EA4335?style=flat-square&logo=gmail&logoColor=white" alt="Gmail Discovery" />
  <img src="https://img.shields.io/badge/Payments-Razorpay_Sandbox_%2B_External-F97316?style=flat-square&logo=razorpay&logoColor=white" alt="Razorpay Sandbox" />
  <img src="https://img.shields.io/badge/AI_Advisor-Gemini_%2F_OpenAI-8B5CF6?style=flat-square&logo=googlegemini&logoColor=white" alt="AI Advisor" />
  <img src="https://img.shields.io/badge/Security-AES--256--GCM_%2B_HMAC-10B981?style=flat-square&logo=shield&logoColor=white" alt="Security" />
</p>

<p>
  <a href="#-why-subpilot">Why Subpilot</a> •
  <a href="#-core-features">Core Features</a> •
  <a href="#-architecture">Architecture</a> •
  <a href="#-security--privacy">Security</a> •
  <a href="#-quick-start">Quick Start</a> •
  <a href="#-verification">Verification</a>
</p>

</div>

---

## 🎯 Why Subpilot?

Recurring expenses quietly compound across streaming platforms, SaaS tools, cloud storage, and forgotten free trials. Subpilot replaces scattered spreadsheets with **one verified ledger** combining:

- 📬 **Automatic Discovery (with Human Control)** — Connect Gmail in strictly read-only mode (`gmail.readonly`) or import from the built-in service directory. Every detected subscription enters a **Review Queue** before touching your ledger.
- 🛡️ **Trial & Renewal Protection** — Timezone-accurate calendar timelines track upcoming renewals, trial expirations (`7d / 3d / 1d / 0d`), and failed payment alerts.
- 💳 **Honest Payment Management** — Initiate server-verified **Razorpay Sandbox** checkouts where supported, or launch official merchant portals with explicit `"External payment"` labels and manual audit records.
- 🧠 **Grounded Spend Intelligence** — Score every plan's true worth with the 4-factor **Subscription Value Engine**, simulate cancellation savings, and consult the server-verified **AI Advisor**.

---

## ✨ Core Features

| Module | Color Focus | Highlights |
| :--- | :---: | :--- |
| 📊 **Overview Dashboard** | ![#7C3AED](https://img.shields.io/badge/-6_KPI_Cards-7C3AED?style=flat-square) | Normalized monthly spend, annualized forecast, active/trial count, 14-day renewals, payment failure alerts, and potential savings. |
| 📥 **Import & Gmail Discovery** | ![#EA4335](https://img.shields.io/badge/-Read--Only_OAuth-EA4335?style=flat-square) | 3-tab hub: **Search Directory** (`subscription_services`), **Gmail Discovery** (`confirm` / `edit` / `ignore` / `not a subscription` + duplicate matching), and **Custom Plan** with private invoice uploads. |
| 💳 **Payment Center** | ![#F97316](https://img.shields.io/badge/-Razorpay_%2B_Portals-F97316?style=flat-square) | Upcoming/due/failed queues, idempotent Razorpay Sandbox orders, HMAC webhook verification, `"External payment"` billing portal links, and masked card/UPI labels. |
| 💚 **Value Engine** | ![#22C55E](https://img.shields.io/badge/-Health_Score_0--100-22C55E?style=flat-square) | Transparent weighted scoring across **Usage Frequency**, **Importance**, **Satisfaction**, and **Budget Affordability** (`High Value`, `Good Value`, `Review`, `Low Value`). |
| 📅 **Calendar & Trial Shield** | ![#0EA5E9](https://img.shields.io/badge/-Timezone_Aware-0EA5E9?style=flat-square) | Monthly & weekly grids projecting recurring renewals, expiring trials (never assuming paid conversion without consent), and payment failures. |
| 🎛️ **Simulator & Price History** | ![#A855F7](https://img.shields.io/badge/-What--If_Savings-A855F7?style=flat-square) | Interactive cancellation savings scenarios alongside historical price-increase percentage tracking (`₹` / `$` / `€` / `£` / `CAD` / `AUD`). |
| 📈 **Analytics & CSV Export** | ![#06B6D4](https://img.shields.io/badge/-Safe_Exports-06B6D4?style=flat-square) | Category/provider charts, custom date presets, and formula-injection-hardened CSV report exports. |
| ✨ **AI Subscription Advisor** | ![#8B5CF6](https://img.shields.io/badge/-Grounded_LLM-8B5CF6?style=flat-square) | Server-side Supabase Edge Function computing strict `VERIFIED_METRICS` (zero PII sent to LLMs), rate-limited per user, with explicit confirmation before any plan pause. |

---

## 🏗 Architecture

Subpilot enforces a clean separation between browser UI state, PostgreSQL RLS data isolation, and privileged Edge Functions:

```mermaid
flowchart LR
    U["Browser SPA<br/>React 19 · Vite 8 · Tailwind 4"] -->|Supabase Auth JWT + RLS| DB[("Supabase PostgreSQL<br/>23 Tables + Private Bucket")]

    subgraph EF_GROUP["Server-Side Edge Functions (Deno)"]
        GO["gmail-oauth<br/>HMAC State · AES-256-GCM"]
        GS["gmail-sync<br/>Token Refresh · Email Parser"]
        PC["payment-checkout<br/>Idempotent Orders · HMAC Verify"]
        PW["payment-webhook<br/>Signature Check · Dedup"]
        AI["ai-advisor<br/>Zero-PII Verified Metrics"]
    end

    U -->|JWT Bearer| GO
    U -->|JWT Bearer| GS
    U -->|JWT Bearer| PC
    U -->|JWT Bearer| AI

    GO -->|gmail.readonly| GMAIL["Google OAuth & Gmail API"]
    GS -->|gmail.readonly| GMAIL
    PC -->|HMAC-SHA256| RZP["Razorpay Sandbox API"]
    RZP -->|Webhook| PW
    PW -->|Service Role| DB
    AI -->|Verified JSON| LLM["Gemini 2.5 Flash / OpenAI"]
    GO -->|Encrypted Tokens| PRIV[("private.connected_email_secrets")]
```

---

## 🔒 Security & Privacy

Subpilot is engineered so no browser bundle or AI prompt ever receives privileged credentials:

- **Strict Row-Level Security (RLS)** — Every user table scopes `SELECT / INSERT / UPDATE / DELETE` to `auth.uid() = user_id`; `payment_webhook_events` and `private.connected_email_secrets` are inaccessible to browser clients.
- **Minimal OAuth Scope & Encrypted Tokens** — Gmail integration requests strictly `https://www.googleapis.com/auth/gmail.readonly`, `openid`, and `email`. OAuth tokens are encrypted at rest via `AES-256-GCM` in `private.connected_email_secrets`.
- **No Raw Card / CVV Storage** — `payment_methods` only stores safe labels, card `last4`, brand, and masked UPI handles; checkout signatures & webhooks are verified via constant-time HMAC-SHA256.
- **Zero-PII AI Grounding** — `ai-advisor` computes totals server-side and prompts the model strictly with anonymized metrics (`VERIFIED_METRICS`), blocking hallucinated savings or automatic cancellations.
- **XSS, Redirect & CSV Protection** — External merchant links pass HTTP(S) sanitization (`sanitizeExternalHttpUrl`), redirects reject unsafe protocols/CR/LF, and CSV exports escape spreadsheet formula prefixes (`=`, `+`, `-`, `@`).

---

## 🧰 Tech Stack

<div align="center">

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS 4, Radix UI, Framer Motion, Recharts, Lucide Icons |
| **Backend & DB** | Supabase PostgreSQL 17, Row-Level Security (RLS), Private Storage (`subscription-receipts`), Deno Edge Functions |
| **Integrations** | Google OAuth 2.0 + Gmail API (`gmail.readonly`), Razorpay Sandbox Checkout & Webhooks, Gemini / OpenAI API |
| **Testing & Tooling** | Node Built-in Test Runner (`node --test`), `oxlint`, Playwright, Vercel SPA Hosting (`vercel.json`) |

</div>

---

## 🚀 Quick Start

### 1. Clone & Install

```bash
git clone https://github.com/Pratik-dotcom-11/Subpilot.git
cd Subpilot
npm install
```

### 2. Configure Frontend Environment (`.env.local`)

Only public Supabase values belong in frontend `VITE_*` variables:

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_your_key
```

> Never place `SUPABASE_SERVICE_ROLE_KEY`, OAuth client secrets, Razorpay secrets, or AI keys in `VITE_*` variables.

### 3. Configure Server Secrets (Supabase Edge Function Secrets)

Set optional live-integration secrets cleanly on the server:

```bash
# AI Advisor
supabase secrets set GEMINI_API_KEY=your_gemini_key

# Gmail Read-Only Discovery
supabase secrets set GOOGLE_OAUTH_CLIENT_ID=your_google_client_id
supabase secrets set GOOGLE_OAUTH_CLIENT_SECRET=your_google_client_secret

# Razorpay Sandbox Payments & Webhooks
supabase secrets set RAZORPAY_KEY_ID=rzp_test_your_key
supabase secrets set RAZORPAY_KEY_SECRET=your_razorpay_secret
supabase secrets set RAZORPAY_WEBHOOK_SECRET=your_webhook_secret
```

### 4. Run Locally

```bash
npm run dev
```

---

## 📁 Project Structure

```text
Subpilot/
├── src/
│   ├── animations/          # Ambient glows, staggered motion, marquee tracks
│   ├── components/          # Shared UI primitives, charts, layout & navigation
│   ├── features/
│   │   ├── advisor/         # Grounding helpers & rate-limit guards
│   │   ├── analytics/       # Spend aggregation, trajectory, CSV exports
│   │   ├── auth/            # Auth guards, OTP / email verification flows
│   │   ├── calendar/        # Timezone-safe renewal, trial & failure schedules
│   │   ├── import/          # Gmail multi-format email parser & duplicate check
│   │   ├── landing/         # Obsidian & violet landing showcase sections
│   │   ├── payments/        # Razorpay Sandbox & External portal adapters
│   │   ├── subscriptions/   # Cards, detail drawers & subscription forms
│   │   └── value-engine/    # 4-factor weighted Health Score calculator
│   ├── pages/               # /overview, /subscriptions, /import, /payments, /calendar, /advisor, ...
│   └── services/            # Typed Supabase & Edge Function clients
├── supabase/
│   ├── functions/           # gmail-oauth, gmail-sync, payment-checkout, payment-webhook, ai-advisor
│   └── migrations/          # SQL schema, RLS policies & directory seeds
└── tests/                   # 37 automated unit & security test assertions
```

---

## ✅ Verification

| Command | Purpose | Latest Result |
| :--- | :--- | :--- |
| `npm test` | Runs all 11 test suites (`tests/*.test.ts`) | **37 / 37 passing** |
| `npm run lint` | Runs `oxlint` across `src/` and `tests/` | **0 warnings, 0 errors** |
| `npm run build` | Typechecks (`tsc -b`) and builds production bundle (`vite build`) | **Passing** |

---

<div align="center">

Built with precision for personal financial clarity by [**Pratik-dotcom-11**](https://github.com/Pratik-dotcom-11)

</div>
