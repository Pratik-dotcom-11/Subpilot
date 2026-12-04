-- Subpilot Complete Workspace Fields & Preferences Extension
-- Extends 0001_initial_schema.sql and 0002_intelligence_tables.sql with
-- payment_method, archived_at, importance/affordability evaluation factors,
-- granular notification preferences, date_format, and profile insert RLS.

alter table public.subscriptions
  add column if not exists payment_method text,
  add column if not exists archived_at timestamptz;

create index if not exists subscriptions_archived_idx
  on public.subscriptions (user_id, archived_at);

alter table public.subscription_usage
  add column if not exists importance text not null default 'medium'
    check (importance in ('high', 'medium', 'low')),
  add column if not exists affordability text not null default 'comfortable'
    check (affordability in ('comfortable', 'moderate', 'tight'));

alter table public.user_preferences
  alter column theme set default 'light',
  add column if not exists date_format text not null default 'MMM d, yyyy',
  add column if not exists renewal_reminders_enabled boolean not null default true,
  add column if not exists trial_reminders_enabled boolean not null default true;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'Users can insert own profile'
  ) then
    create policy "Users can insert own profile"
      on public.profiles for insert
      with check (auth.uid() = id);
  end if;
end
$$;
