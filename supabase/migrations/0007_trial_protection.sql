-- Subpilot Free Trial Protection Schema Extension
-- Adds explicit trial expiration date and explicit conversion opt-in flag
-- so trials never automatically assume paid conversion without user input.

alter table public.subscriptions
  add column if not exists trial_ends_at date,
  add column if not exists trial_converts_to_paid boolean not null default false;

create index if not exists subscriptions_trial_idx
  on public.subscriptions (user_id, status, next_billing_date);
