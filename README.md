# Subpilot

**Your subscriptions. Your money. Your decisions.**

Subpilot is a Personal Subscription Intelligence Platform built with React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Recharts, and Supabase, ready for Vercel deployment.

## Architecture

```text
src/
├── assets/          # Brand logo & static visual assets
├── components/
│   ├── charts/      # Recharts wrappers (ChartCard, SpendTrendChart, CategoryBreakdownChart)
│   ├── common/      # Reusable UI primitives (DataTable, Modal, FormField, StatCard, States, Toast)
│   ├── navigation/  # Responsive Sidebar & Navbar
│   └── ui/          # shadcn/ui + Radix primitives
├── contexts/        # Auth, Theme, and Notification providers
├── features/        # Modular domain slices (subscriptions, analytics, alerts, auth)
├── hooks/           # Shared React hooks (useAuth, useTheme, useNotifications, useAsync, useDebounce)
├── integrations/    # Supabase client & typed database schema
├── layouts/         # AppLayout & AuthLayout shells
├── lib/             # Env validation, constants, design tokens, class utilities
├── pages/           # Route-level page views
├── services/        # Data access & error-normalized service layer
├── types/           # Strict TypeScript domain & UI types
└── utils/           # Pure currency, date, error, and validation helpers

supabase/
├── config.toml      # Supabase CLI local configuration
├── migrations/      # PostgreSQL schema & Row Level Security (RLS) policies
└── functions/       # Supabase Edge Functions (Deno)
```

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env.local` and set your public Supabase project values:
   ```bash
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```
   > Never place `SUPABASE_SERVICE_ROLE_KEY` in client `VITE_*` variables.
3. Start the development server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start Vite development server
- `npm run build` — Run TypeScript project check (`tsc -b`) and Vite production build
- `npm run lint` — Run `oxlint`
- `npm run preview` — Preview production build locally

## Supabase Auth & Google OAuth Setup

1. **Create a Supabase Project**
   - Sign in at [supabase.com](https://supabase.com) and create a new project.
   - Run the SQL migrations in `supabase/migrations/` (`0001_initial_schema.sql` through `0004_auth_onboarding.sql`) inside the Supabase SQL Editor.
   - Copy **Project URL** (`VITE_SUPABASE_URL`) and **anon public key** (`VITE_SUPABASE_ANON_KEY`) from **Project Settings → API** into `.env.local` (and Vercel Project Environment Variables for production).

2. **Configure Google Cloud OAuth Credentials**
   - Open [Google Cloud Console](https://console.cloud.google.com/) → **APIs & Services → OAuth consent screen**, configure your app name (`Subpilot`), support email, and scopes (`openid`, `email`, `profile`).
   - Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID** and choose **Web application**.
   - Under **Authorized JavaScript origins**, add:
     - `http://localhost:5173`
     - Your production URL (e.g. `https://your-app.vercel.app`)
   - Under **Authorized redirect URIs**, add your Supabase Auth callback endpoint:
     - `https://<YOUR-SUPABASE-PROJECT-REF>.supabase.co/auth/v1/callback`
   - Copy the generated **Client ID** and **Client Secret**.

3. **Enable Google Provider & Callback URLs in Supabase**
   - In Supabase Dashboard, go to **Authentication → Providers → Google**, toggle it **On**, and paste your Google **Client ID** and **Client Secret**.
   - Go to **Authentication → URL Configuration**:
     - Set **Site URL** to your production domain (e.g. `https://your-app.vercel.app`) or `http://localhost:5173` during local development.
     - Add both of the following under **Redirect URLs**:
       - `http://localhost:5173/auth/callback`
       - `https://your-app.vercel.app/auth/callback`
