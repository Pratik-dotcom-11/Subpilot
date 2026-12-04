-- Subpilot Half-Yearly Billing Cycle Support
-- Updates the subscriptions billing_cycle check constraint to allow 'half_yearly'.

alter table public.subscriptions
  drop constraint if exists subscriptions_billing_cycle_check;

alter table public.subscriptions
  add constraint subscriptions_billing_cycle_check
  check (billing_cycle in ('weekly', 'monthly', 'quarterly', 'half_yearly', 'annual', 'one_time'));
