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
