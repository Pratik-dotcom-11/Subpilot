-- Subpilot Signature Feature: Subscription Value Engine Upgrade
-- Expands usage_frequency (6 levels), importance (4 levels), satisfaction (4 levels),
-- monthly cost snapshot, weighted score breakdown, classification, and insights.

-- 1. Migrate legacy usage_frequency & importance labels safely before updating constraints
update public.subscription_usage
set usage_frequency = 'never'
where usage_frequency = 'unused';

update public.subscription_usage
set importance = case
  when importance = 'high' then 'essential'
  when importance = 'medium' then 'important'
  when importance = 'low' then 'not_important'
  else importance
end
where importance in ('high', 'medium', 'low');

-- 2. Update check constraints on subscription_usage and add satisfaction + monthly_cost_cents
alter table public.subscription_usage
  drop constraint if exists subscription_usage_usage_frequency_check;

alter table public.subscription_usage
  add constraint subscription_usage_usage_frequency_check
  check (
    usage_frequency in (
      'daily',
      'several_times_a_week',
      'weekly',
      'monthly',
      'rarely',
      'never'
    )
  );

alter table public.subscription_usage
  drop constraint if exists subscription_usage_importance_check;

alter table public.subscription_usage
  add constraint subscription_usage_importance_check
  check (
    importance in (
      'essential',
      'important',
      'optional',
      'not_important'
    )
  );

alter table public.subscription_usage
  add column if not exists satisfaction text not null default 'satisfied'
    check (satisfaction in ('very_satisfied', 'satisfied', 'neutral', 'unsatisfied')),
  add column if not exists monthly_cost_cents integer not null default 0
    check (monthly_cost_cents >= 0);

-- Backfill satisfaction from legacy 1..5 estimated_value_rating
update public.subscription_usage
set satisfaction = case
  when estimated_value_rating >= 5 then 'very_satisfied'
  when estimated_value_rating = 4 then 'satisfied'
  when estimated_value_rating = 3 then 'neutral'
  when estimated_value_rating is not null and estimated_value_rating <= 2 then 'unsatisfied'
  else 'satisfied'
end
where estimated_value_rating is not null;

-- 3. Expand subscription_health_scores with classification, weighted breakdown, insights, and cost snapshot
alter table public.subscription_health_scores
  add column if not exists classification text
    check (classification is null or classification in ('High Value', 'Good Value', 'Review', 'Low Value')),
  add column if not exists breakdown jsonb not null default '[]'::jsonb,
  add column if not exists insights text[] not null default '{}'::text[],
  add column if not exists monthly_cost_cents integer not null default 0 check (monthly_cost_cents >= 0),
  add column if not exists annualized_cost_cents integer not null default 0 check (annualized_cost_cents >= 0),
  add column if not exists budget_cents_snapshot integer check (budget_cents_snapshot is null or budget_cents_snapshot >= 0);
