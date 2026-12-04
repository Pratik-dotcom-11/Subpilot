-- Subpilot Initial Schema
-- Personal Subscription Intelligence Platform

create extension if not exists "pgcrypto";

-- Profiles table synced to auth.users
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  default_currency text not null default 'USD',
  monthly_budget_cents integer check (monthly_budget_cents is null or monthly_budget_cents >= 0),
  timezone text not null default 'UTC',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Subscriptions table
create table if not exists public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  vendor text,
  category text not null default 'other',
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'USD',
  billing_cycle text not null default 'monthly'
    check (billing_cycle in ('weekly', 'monthly', 'quarterly', 'annual', 'one_time')),
  status text not null default 'active'
    check (status in ('active', 'trial', 'paused', 'canceled')),
  next_billing_date date not null,
  started_at date,
  canceled_at timestamptz,
  auto_renew boolean not null default true,
  reminder_days_before integer not null default 3 check (reminder_days_before >= 0),
  notes text,
  website_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscriptions_user_id_idx on public.subscriptions (user_id);
create index if not exists subscriptions_next_billing_idx on public.subscriptions (user_id, next_billing_date);

alter table public.subscriptions enable row level security;

create policy "Users can read own subscriptions"
  on public.subscriptions for select
  using (auth.uid() = user_id);

create policy "Users can insert own subscriptions"
  on public.subscriptions for insert
  with check (auth.uid() = user_id);

create policy "Users can update own subscriptions"
  on public.subscriptions for update
  using (auth.uid() = user_id);

create policy "Users can delete own subscriptions"
  on public.subscriptions for delete
  using (auth.uid() = user_id);

-- Renewal alerts table
create table if not exists public.renewal_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  alert_type text not null check (alert_type in ('upcoming_renewal', 'price_change', 'trial_ending')),
  trigger_at timestamptz not null,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists renewal_alerts_user_idx on public.renewal_alerts (user_id, trigger_at);

alter table public.renewal_alerts enable row level security;

create policy "Users can manage own renewal alerts"
  on public.renewal_alerts for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Updated-at trigger helper
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_profiles_updated_at on public.profiles;
create trigger set_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists set_subscriptions_updated_at on public.subscriptions;
create trigger set_subscriptions_updated_at
  before update on public.subscriptions
  for each row execute function public.set_updated_at();
