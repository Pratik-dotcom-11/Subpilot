# 🟣 Subpilot
### Your subscriptions. Your money. Your decisions.

<p align="center">
  <strong>Turn subscription chaos into financial clarity.</strong>
</p>

<p align="center">
  A smarter way to manage recurring payments, track renewals, understand spending patterns, and make better subscription decisions — all from one workspace.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Status-Active-16C172?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Platform-Web-7C3AED?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Database-Supabase-16C172?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Deployment-Vercel-FFFFFF?style=for-the-badge" />
</p>

---

## 💡 The Problem

Digital subscriptions have become part of everyday life. From entertainment and productivity to cloud storage and design tools, people subscribe to multiple services without having a centralized way to manage them.

As a result:

- 💸 Recurring payments go unnoticed.
- 📅 Renewal dates are easily forgotten.
- 🔄 Free trials turn into unexpected expenses.
- 📊 Monthly subscription spending becomes difficult to track.
- ⚠️ Users continue paying for services they rarely use.

**The problem isn't subscribing. It's losing control of what you're subscribed to.**

## 🚀 The Solution — Subpilot

Subpilot is a centralized subscription management and intelligence platform designed to give users complete visibility into their recurring expenses.

Instead of managing subscriptions across different services and payment records, Subpilot brings everything together in one organized workspace.

Track what you pay, understand when you pay, evaluate what you use, and make smarter financial decisions.

---

## ✨ Key Features

| Feature | Description |
|---|---|
| 📦 Subscription Management | Organize and manage recurring subscriptions in one place. |
| 📅 Renewal Calendar | Keep track of upcoming subscription renewals. |
| 📊 Spending Insights | Understand monthly expenses and subscription spending patterns. |
| 🧠 Subscription Intelligence | Evaluate subscription value and identify services worth reviewing. |
| 💰 Savings Simulator | Explore potential savings by reviewing recurring expenses. |
| 🤖 AI Advisor | Get intelligent subscription-related insights and recommendations. |
| 🔐 Personal Workspace | Access your subscription information through an authenticated workspace. |

---

## ⚡ How Subpilot Works

```mermaid
flowchart TD
    A["👤 User Authentication"] --> B["🏠 Personal Workspace"]
    B --> C["📦 Add Subscriptions"]
    C --> D["📅 Track Renewals"]
    D --> E["📊 Analyze Spending"]
    E --> F["🧠 Evaluate Subscription Value"]
    F --> G["💰 Make Smarter Decisions"]

    style A fill:#7C3AED,color:#fff,stroke:#7C3AED
    style B fill:#242430,color:#fff,stroke:#8B5CF6
    style C fill:#242430,color:#fff,stroke:#8B5CF6
    style D fill:#242430,color:#fff,stroke:#8B5CF6
    style E fill:#242430,color:#fff,stroke:#8B5CF6
    style F fill:#242430,color:#fff,stroke:#8B5CF6
    style G fill:#16C172,color:#fff,stroke:#16C172
```

## 🏗️ System Architecture

Subpilot uses a frontend-to-backend architecture powered by Supabase.

```mermaid
flowchart TB
    U["👤 User"] --> FE["Subpilot Frontend"]

    FE --> AUTH["Supabase Authentication"]
    FE --> API["Supabase Client"]

    API --> DB[("PostgreSQL Database")]

    DB --> SUB["Subscription Records"]
    DB --> PROFILE["User Profiles"]
    DB --> PREF["User Preferences"]

    FE --> DEP["Vercel Deployment"]

    style U fill:#7C3AED,color:#fff
    style FE fill:#242430,color:#fff,stroke:#8B5CF6
    style AUTH fill:#16C172,color:#fff
    style API fill:#242430,color:#fff,stroke:#8B5CF6
    style DB fill:#242430,color:#fff,stroke:#8B5CF6
    style DEP fill:#FF641C,color:#fff
```

---

## 🛠️ Tech Stack

<p align="center">
  <img src="https://skillicons.dev/icons?i=react,ts,tailwind,supabase,postgres,vercel,git,github" />
</p>

| Technology | Purpose |
|---|---|
| React | User interface |
| TypeScript | Application development |
| Tailwind CSS | UI styling |
| Supabase | Backend and authentication |
| PostgreSQL | Relational database |
| Vercel | Application deployment |
| Git & GitHub | Version control |

*Technology badges should reflect the actual dependencies and configuration in the repository.*

---

## 📂 Project Structure

```text
Subpilot/
│
├── public/
│   └── assets/
│
├── src/
│   ├── components/       # Reusable UI components
│   ├── pages/            # Application pages
│   ├── hooks/            # Custom React hooks
│   ├── services/         # Application services
│   ├── lib/              # Supabase and utilities
│   ├── types/            # TypeScript definitions
│   └── styles/           # Global styles
│
├── supabase/
│   └── migrations/       # Database migrations
│
├── .env.example
├── package.json
└── README.md
```

*The tree above is illustrative. Adjust it to match the actual repository.*

---

## ⚙️ Getting Started

Follow these steps to run Subpilot locally.

### 1. Clone the Repository

```bash
git clone YOUR_REPOSITORY_URL
```

```bash
cd Subpilot
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the project root.

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_public_key
```

Use the exact variable names expected by your Supabase client. If your project uses a publishable key, configure that variable instead.

### 4. Configure Supabase

- Create or connect your Supabase project.
- Configure the required database schema.
- Enable the authentication providers you intend to use.
- Configure the appropriate authentication redirect URLs.
- Apply the required database migrations and Row Level Security policies.

### 5. Run the Application

```bash
npm run dev
```

Open the local development URL displayed in your terminal.

---

## 🔐 Security

Subpilot is designed around secure, user-specific subscription management.

Security considerations include:

- Supabase authentication.
- PostgreSQL Row Level Security.
- User-specific data access.
- Environment variable protection.
- Secure handling of application credentials.

---

## 🗺️ Future Roadmap

- [ ] Enhanced subscription intelligence.
- [ ] More detailed spending analytics.
- [ ] Improved renewal notification system.
- [ ] Advanced subscription usage insights.
- [ ] Additional financial intelligence capabilities.

---

## 🌐 Deployment

Subpilot is designed for deployment using **Vercel**, with Supabase providing backend services and database infrastructure.

Production deployment requires the appropriate environment variables and authentication redirect configuration.

---

## 🎯 Our Vision

We believe managing subscriptions should not be complicated.

Subpilot aims to transform scattered recurring payments into clear, actionable financial information.

<p align="center">
  <strong>One workspace. Every subscription. Better decisions.</strong>
</p>

<p align="center">
  Made with 💜 for a smarter subscription experience.
</p>

<p align="center">
  <strong>SUBPILOT</strong> · Your subscriptions. Your money. Your decisions.
</p>
