-- Subpilot Price Change Intelligence Module
-- Creates public.subscription_price_history with strict currency and amount constraints,
-- RLS policies preserving historical records, and user_preferences.price_change_alerts_enabled.

create table if not exists public.subscription_price_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subscription_id uuid not null references public.subscriptions (id) on delete cascade,
  previous_amount numeric(12, 2) not null check (previous_amount >= 0),
  new_amount numeric(12, 2) not null check (new_amount >= 0),
  currency text not null check (currency in ('INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD')),
  effective_date date not null default current_date,
  created_at timestamptz not null default now(),
  constraint subscription_price_history_changed_amount check (previous_amount <> new_amount)
);

create index if not exists subscription_price_history_user_sub_idx
  on public.subscription_price_history (user_id, subscription_id, effective_date desc, created_at desc);

alter table public.subscription_price_history enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'subscription_price_history'
      and policyname = 'Users can read own subscription price history'
  ) then
    create policy "Users can read own subscription price history"
      on public.subscription_price_history for select
      using (auth.uid() = user_id);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'subscription_price_history'
      and policyname = 'Users can insert own subscription price history'
  ) then
    create policy "Users can insert own subscription price history"
      on public.subscription_price_history for insert
      with check (auth.uid() = user_id);
  end if;
end
$$;

-- Backfill any existing rows from legacy price_history if present
insert into public.subscription_price_history (
  user_id,
  subscription_id,
  previous_amount,
  new_amount,
  currency,
  effective_date,
  created_at
)
select
  ph.user_id,
  ph.subscription_id,
  round((ph.previous_amount_cents / 100.0)::numeric, 2),
  round((ph.new_amount_cents / 100.0)::numeric, 2),
  case
    when ph.currency in ('INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD') then ph.currency
    else 'INR'
  end,
  ph.effective_on,
  ph.created_at
from public.price_history ph
where ph.previous_amount_cents <> ph.new_amount_cents
  and not exists (
    select 1 from public.subscription_price_history sph
    where sph.user_id = ph.user_id
      and sph.subscription_id = ph.subscription_id
      and sph.created_at = ph.created_at
  );

alter table public.user_preferences
  add column if not exists price_change_alerts_enabled boolean not null default true;
