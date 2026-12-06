# 🟣 Subpilot

### Your subscriptions. Your money. Your decisions.

<div align="center">

**Turn subscription chaos into financial clarity.**

A smarter way to manage recurring payments, track renewals, understand spending patterns, and make better subscription decisions — all from one workspace.

[🌐 **Explore Live Application**](https://subpilot-navy.vercel.app/)

<br/>

![Status](https://img.shields.io/badge/Status-Active-16C172?style=for-the-badge)
![Platform](https://img.shields.io/badge/Platform-Web-7C3AED?style=for-the-badge)
![Backend](https://img.shields.io/badge/Backend-Supabase-3ECF8E?style=for-the-badge)
![Deployment](https://img.shields.io/badge/Deployment-Vercel-FFFFFF?style=for-the-badge)

</div>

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

**📦 Subscription Management**

Organize and manage recurring subscriptions in one centralized workspace.

**📅 Renewal Calendar**

Keep track of upcoming subscription renewals and important billing dates.

**📊 Spending Insights**

Understand monthly expenses and subscription spending patterns.

**🧠 Subscription Intelligence**

Evaluate subscription value and identify services worth reviewing.

**💰 Savings Simulator**

Explore potential savings by reviewing recurring expenses.

**🤖 AI Advisor**

Get intelligent subscription-related insights and recommendations.

**🔐 Personal Workspace**

Access your subscription information through an authenticated personal workspace.

---

## ⚡ How Subpilot Works

A simple journey from subscription chaos to financial clarity.

1. 👤 **Sign In** — Access your personal Subpilot account.
2. 🏠 **Open Your Workspace** — View your subscription dashboard.
3. 📦 **Add Subscriptions** — Organize your recurring services.
4. 📅 **Monitor Renewals** — Keep track of upcoming billing dates.
5. 📊 **Analyze Spending** — Understand your recurring expenses.
6. 🧠 **Evaluate Subscription Value** — Identify subscriptions worth reviewing.
7. 💰 **Make Better Decisions** — Take control of your recurring expenses.

---

## 🏗️ Under The Hood

Subpilot follows a frontend-to-backend architecture powered by Supabase.

### Application Architecture

```text
              👤 USER
                 |
                 ▼
         🟣 SUBPILOT FRONTEND
                 |
          ┌──────┴──────┐
          ▼             ▼
     🔐 AUTH          ⚡ API
          |             |
          |             ▼
          |       🐘 POSTGRESQL
          |             |
          |      ┌──────┼──────┐
          |      ▼      ▼      ▼
          |   Users   Subs   Preferences
          |
          ▼
     USER SESSION

       ▲
       |
   ▲ VERCEL
   Application Hosting
```

### Core Technologies

- **React + TypeScript:** Frontend application.
- **Supabase Auth:** User authentication.
- **Supabase Client:** Backend communication.
- **PostgreSQL:** Database infrastructure.
- **Vercel:** Application deployment.

### User Workflow

```text
Sign In
   |
   ▼
Personal Workspace
   |
   ▼
Add Subscriptions
   |
   ▼
Track Renewals
   |
   ▼
Analyze Spending
   |
   ▼
Evaluate Subscription Value
   |
   ▼
Make Smarter Decisions
```

---

## 💻 Technology Stack

<div align="center">

<img src="https://skillicons.dev/icons?i=react,ts,tailwind,supabase,postgres,vercel,git,github&perline=4" />

<br/>

![React](https://img.shields.io/badge/React-61DAFB?style=flat-square&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=flat-square&logo=supabase&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Vercel](https://img.shields.io/badge/Vercel-000000?style=flat-square&logo=vercel&logoColor=white)

</div>

---

## 📂 Project Structure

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

| Directory | Purpose |
|:--|:--|
| `components/` | Reusable UI components |
| `pages/` | Application pages |
| `hooks/` | Custom React hooks |
| `services/` | Application services |
| `lib/` | Supabase and utilities |
| `types/` | TypeScript definitions |
| `supabase/` | Database migrations |

*The structure above is illustrative. Update it to match the actual repository.*

---

## ⚙️ Getting Started

### 1. Clone the Repository

```bash
git clone YOUR_REPOSITORY_URL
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

Use the exact variable names expected by your Supabase client.

### 4. Configure Supabase

- Connect your Supabase project.
- Apply the required database migrations.
- Configure authentication providers.
- Set up Row Level Security policies.
- Configure authentication redirect URLs.

### 5. Run Locally

```bash
npm run dev
```

Open the local development URL displayed in your terminal.

---

## 🔐 Security & Privacy

Subpilot is designed around secure, user-specific subscription management.

- 🔑 Supabase authentication.
- 🛡️ PostgreSQL Row Level Security.
- 👤 User-specific database access.
- 🔒 Environment variable protection.
- ⚡ Secure backend integration.

---

## 🗺️ Future Roadmap

- [ ] Enhanced subscription intelligence.
- [ ] More detailed spending analytics.
- [ ] Improved renewal notification system.
- [ ] Advanced subscription usage insights.
- [ ] Additional financial intelligence capabilities.

---

## 🌐 Live Deployment

Experience Subpilot in action.

<div align="center">

### 🟣 SUBPILOT IS LIVE

**Your subscriptions. Your money. Your decisions.**

[![Open Subpilot](https://img.shields.io/badge/OPEN_SUBPILOT-Visit_Live_Application-7C3AED?style=for-the-badge&logo=vercel&logoColor=white)](https://subpilot-navy.vercel.app/)

</div>

---

## 🎯 Our Vision

We believe managing subscriptions should not be complicated.

Subpilot aims to transform scattered recurring payments into clear, actionable financial information.

<div align="center">

### One workspace. Every subscription. Better decisions.

**Made with 💜 for a smarter subscription experience.**

# 🟣 SUBPILOT

*Your subscriptions. Your money. Your decisions.*

</div>
