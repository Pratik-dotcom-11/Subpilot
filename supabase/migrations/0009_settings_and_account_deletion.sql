-- Subpilot Complete Settings Module & Secure Account Deletion Policy
-- Extends profiles and user_preferences with avatar, dashboard view, billing display,
-- email/in-app notification controls, deletion audit table, and RLS delete policies.

alter table public.profiles
  add column if not exists avatar_url text;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'profiles'
      and policyname = 'Users can delete own profile'
  ) then
    create policy "Users can delete own profile"
      on public.profiles for delete
      using (auth.uid() = id);
  end if;
end
$$;

alter table public.user_preferences
  add column if not exists preferred_dashboard_view text not null default 'overview'
    check (preferred_dashboard_view in ('overview', 'compact', 'analytics')),
  add column if not exists default_billing_display text not null default 'monthly_equivalent'
    check (default_billing_display in ('monthly_equivalent', 'actual_cycle', 'annualized')),
  add column if not exists email_notifications_enabled boolean not null default true,
  add column if not exists in_app_notifications_enabled boolean not null default true;

create table if not exists public.account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  email text not null,
  reason text,
  status text not null default 'completed' check (status in ('pending', 'completed')),
  requested_at timestamptz not null default now()
);

alter table public.account_deletion_requests enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'account_deletion_requests'
      and policyname = 'Users can view and record own deletion requests'
  ) then
    create policy "Users can view and record own deletion requests"
      on public.account_deletion_requests for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end
$$;

-- User-scoped workspace purge helper (runs with caller RLS privileges; never bypasses auth)
create or replace function public.purge_user_workspace_data()
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  current_uid uuid := auth.uid();
begin
  if current_uid is null then
    raise exception 'Authentication required';
  end if;

  delete from public.subscriptions where user_id = current_uid;
  delete from public.savings_scenarios where user_id = current_uid;
  delete from public.notifications where user_id = current_uid;
  delete from public.user_preferences where user_id = current_uid;
  delete from public.profiles where id = current_uid;
end;
$$;
