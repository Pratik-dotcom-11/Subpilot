-- Subpilot Intelligence & User Preferences Schema
-- Extends 0001_initial_schema.sql with usage, health scores, scenarios, renewals, price history, notifications, and preferences.

create table if not exists public.subscription_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  usage_frequency text not null default 'weekly' check (usage_frequency in ('daily', 'weekly', 'monthly', 'rarely', 'unused')),
  last_used_at timestamptz,
  estimated_value_rating integer check (estimated_value_rating is null or (estimated_value_rating between 1 and 5)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscription_usage enable row level security;
create policy "Users can manage own subscription usage"
  on public.subscription_usage for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.subscription_health_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  score integer not null check (score between 0 and 100),
  rationale text,
  computed_at timestamptz not null default now()
);

alter table public.subscription_health_scores enable row level security;
create policy "Users can manage own health scores"
  on public.subscription_health_scores for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.savings_scenarios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  excluded_subscription_ids uuid[] not null default '{}',
  projected_annual_savings_cents integer not null default 0 check (projected_annual_savings_cents >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.savings_scenarios enable row level security;
create policy "Users can manage own savings scenarios"
  on public.savings_scenarios for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.renewal_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  billed_on date not null,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'USD',
  status text not null default 'scheduled' check (status in ('scheduled', 'paid', 'skipped', 'failed')),
  created_at timestamptz not null default now()
);

alter table public.renewal_records enable row level security;
create policy "Users can manage own renewal records"
  on public.renewal_records for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.price_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  previous_amount_cents integer not null check (previous_amount_cents >= 0),
  new_amount_cents integer not null check (new_amount_cents >= 0),
  currency text not null default 'USD',
  effective_on date not null,
  created_at timestamptz not null default now()
);

alter table public.price_history enable row level security;
create policy "Users can manage own price history"
  on public.price_history for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text,
  category text not null default 'renewal' check (category in ('renewal', 'price_change', 'advisor', 'system')),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;
create policy "Users can manage own notifications"
  on public.notifications for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  theme text not null default 'dark' check (theme in ('dark', 'light', 'system')),
  default_currency text not null default 'USD',
  default_reminder_days integer not null default 3 check (default_reminder_days between 0 and 60),
  weekly_digest_enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.user_preferences enable row level security;
create policy "Users can manage own preferences"
  on public.user_preferences for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
