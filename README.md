 <div align="center">

# 🟣 SUBPILOT

### Your subscriptions. Your money. Your decisions.

**Turn subscription chaos into financial clarity.**

A smarter way to manage recurring payments, track renewals, analyze spending and make better subscription decisions — all from one intelligent workspace.

<br/>

<img src="https://img.shields.io/badge/SMARTER_SUBSCRIPTIONS-7C3AED?style=for-the-badge" />
<img src="https://img.shields.io/badge/FINANCIAL_CLARITY-FF641C?style=for-the-badge" />
<img src="https://img.shields.io/badge/BUILT_FOR_CONTROL-16C172?style=for-the-badge" />

<br/><br/>

<img src="https://img.shields.io/badge/Platform-Web-8B5CF6?style=flat-square" />
<img src="https://img.shields.io/badge/Backend-Supabase-3ECF8E?style=flat-square" />
<img src="https://img.shields.io/badge/Database-PostgreSQL-336791?style=flat-square" />
<img src="https://img.shields.io/badge/Deployment-Vercel-FFFFFF?style=flat-square" />

</div>

---

## 💭 Why Subpilot?

<div align="center">

### Too many subscriptions.
### Too many renewal dates.
### Too much money slipping through the cracks.

</div>

Managing multiple subscriptions across different platforms can quickly become overwhelming.

People often forget renewal dates, overlook recurring expenses and continue paying for services they barely use.

**Subpilot addresses this problem by bringing subscription management and financial intelligence into one centralized workspace.**

### 🔴 The Problem

- 💸 Unnoticed recurring expenses.
- 📅 Forgotten renewal dates.
- 🔄 Free trials turning into unexpected payments.
- 📊 No clear picture of total subscription spending.
- ⚠️ Difficulty identifying subscriptions that offer little value.

### 🟢 The Solution

Subpilot helps users organize subscriptions, monitor upcoming renewals, understand spending patterns and evaluate the value of their recurring services.

> **The goal isn't just to track subscriptions. It's to help people make better decisions about their money.**

---

## ✨ What Makes Subpilot Different?

A subscription manager should do more than display a list of payments.

Subpilot brings management, visibility and decision-making together.

### 📦 Subscription Management
Organize subscriptions, manage billing frequencies, monitor payment amounts and keep everything accessible in one place.

### 📅 Renewal Intelligence
Keep track of upcoming renewal dates and understand which recurring payments are approaching.

### 📊 Spending Analytics
Get a clearer picture of monthly expenses, annualized costs and subscription spending patterns.

### 🧠 Subscription Value Engine
Evaluate subscription usefulness and identify services that may deserve another look.

### 💰 Savings Simulator
Explore potential savings by reviewing recurring expenses and considering which subscriptions to retain.

### 🤖 AI Advisor
Get intelligent subscription-related insights and recommendations based on available subscription information.

### 🔐 Personal Workspace
Access a dedicated workspace with authenticated, user-specific subscription information.

---

## ⚡ How It Works

A simple journey from subscription chaos to financial clarity.

```mermaid
flowchart TD
    A["👤 Sign In"] --> B["🏠 Personal Workspace"]
    B --> C["📦 Add Subscriptions"]
    C --> D["📅 Monitor Renewals"]
    D --> E["📊 Analyze Spending"]
    E --> F["🧠 Evaluate Subscription Value"]
    F --> G["💰 Make Better Decisions"]

    style A fill:#7C3AED,color:#fff,stroke:#7C3AED
    style B fill:#242430,color:#fff,stroke:#8B5CF6
    style C fill:#242430,color:#fff,stroke:#8B5CF6
    style D fill:#242430,color:#fff,stroke:#8B5CF6
    style E fill:#242430,color:#fff,stroke:#8B5CF6
    style F fill:#242430,color:#fff,stroke:#8B5CF6
    style G fill:#16C172,color:#fff,stroke:#16C172
```

---

## 🏗️ Under The Hood

Subpilot follows a frontend-to-backend architecture with Supabase providing authentication and database infrastructure.

```mermaid
flowchart TD
    U["👤 User"] --> APP["🟣 Subpilot Application"]

    APP --> AUTH["🔐 Supabase Auth"]
    APP --> CLIENT["⚡ Supabase Client"]

    CLIENT --> DB[("🐘 PostgreSQL")]

    DB --> S["Subscription Data"]
    DB --> P["User Profiles"]
    DB --> N["Notifications & Preferences"]

    APP --> V["▲ Vercel Deployment"]

    style U fill:#7C3AED,color:#fff
    style APP fill:#242430,color:#fff,stroke:#8B5CF6
    style AUTH fill:#16C172,color:#fff
    style CLIENT fill:#242430,color:#fff,stroke:#8B5CF6
    style DB fill:#336791,color:#fff
    style V fill:#FF641C,color:#fff
```

---

## 💻 Technology Stack

**Built using modern web technologies.**

<div align="center">

<img src="https://skillicons.dev/icons?i=react,ts,tailwind,supabase,postgres,vercel,git,github&perline=4" />

<br/><br/>

<img src="https://img.shields.io/badge/Frontend-React-61DAFB?style=flat-square&logo=react&logoColor=black" />
<img src="https://img.shields.io/badge/Language-TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" />
<img src="https://img.shields.io/badge/Styling-Tailwind-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" />

<br/>

<img src="https://img.shields.io/badge/Backend-Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white" />
<img src="https://img.shields.io/badge/Database-PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white" />
<img src="https://img.shields.io/badge/Deployment-Vercel-000000?style=flat-square&logo=vercel&logoColor=white" />

</div>

---

## 📂 Project Structure

The application is organized into modular sections for maintainability and scalability.

```text
Subpilot/
│
├── public/
│   └── assets/
│
├── src/
│   ├── components/
│   ├── pages/
│   ├── hooks/
│   ├── services/
│   ├── lib/
│   ├── types/
│   └── styles/
│
├── supabase/
│   └── migrations/
│
├── .env.example
├── package.json
└── README.md
```

| Directory | Responsibility |
|:--|:--|
| `components/` | Reusable interface components |
| `pages/` | Application pages |
| `hooks/` | Custom React hooks |
| `services/` | Application service logic |
| `lib/` | Supabase client and utilities |
| `types/` | TypeScript definitions |
| `supabase/` | Database migrations |

*Directory names should be synchronized with the actual repository.*

---

## 🚀 Getting Started

Want to run Subpilot locally? Follow these steps.

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
cd Subpilot
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env.local` file in the project root.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_supabase_publishable_key
```

Use the exact environment variable names required by your project's Supabase client.

### 4. Configure Supabase

- Connect your Supabase project.
- Apply the required database migrations.
- Configure authentication providers.
- Set up the required Row Level Security policies.
- Configure authentication redirect URLs.

### 5. Start the development server

```bash
npm run dev
```

Open the local development URL shown in your terminal.

---

## 🔐 Security & Privacy

Subpilot is designed with user-specific data access and secure backend integration in mind.

Security considerations include:

- Supabase authentication.
- PostgreSQL Row Level Security.
- User-specific database access.
- Environment variable protection.
- Secure credential management.

---

## 🗺️ What's Next?

The vision for Subpilot continues beyond basic subscription tracking.

- [ ] Enhanced subscription intelligence.
- [ ] More detailed spending analytics.
- [ ] Improved renewal notification experience.
- [ ] Advanced usage-based subscription insights.
- [ ] More personalized financial recommendations.

---

## 🌐 Deployment

Subpilot uses **Vercel** for application deployment and **Supabase** for backend infrastructure.

Production setup requires the appropriate environment variables, database configuration and authentication redirect URLs.

---

<div align="center">

## 🟣 Take Control of Your Subscriptions.

**One workspace. Every subscription. Better decisions.**

<br/>

<img src="https://img.shields.io/badge/BUILT_WITH-💜_AND_PURPOSE-7C3AED?style=for-the-badge" />

<br/><br/>

### SUBPILOT

*Your subscriptions. Your money. Your decisions.*

</div>
