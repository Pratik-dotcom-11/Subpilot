-- ==============================================================================
-- 0018_subscription_intelligence_engine.sql
-- Subscription Intelligence Engine (Parts A - E):
--   1. Add unified verification & intelligence metadata to `public.subscriptions`:
--      integration_state, verification_confidence, verification_confidence_score,
--      verification_evidence_ref, next_verification_at, verification_error_code,
--      verification_error_message, status_conflict_summary
--   2. Expand `subscription_activity_logs.source` for 'intelligence_engine' & 'background_sync'
--   3. Create `public.subscription_sync_jobs` with strict owner RLS & rate-limit metadata
--   4. Add server-side `mark_outdated_verifications()` helper & update purge function
-- ==============================================================================

-- 1. Extend public.subscriptions with Intelligence Engine verification fields
alter table public.subscriptions
  add column if not exists integration_state text not null default 'manual_tracking_only',
  add column if not exists verification_confidence text not null default 'low',
  add column if not exists verification_confidence_score integer not null default 35,
  add column if not exists verification_evidence_ref text,
  add column if not exists next_verification_at timestamptz default (now() + interval '7 days'),
  add column if not exists verification_error_code text,
  add column if not exists verification_error_message text,
  add column if not exists status_conflict_summary text;

alter table public.subscriptions drop constraint if exists subscriptions_integration_state_check;
alter table public.subscriptions
  add constraint subscriptions_integration_state_check
  check (integration_state in ('direct_provider_available', 'gmail_discovery_available', 'manual_tracking_only'));

alter table public.subscriptions drop constraint if exists subscriptions_verification_confidence_check;
alter table public.subscriptions
  add constraint subscriptions_verification_confidence_check
  check (verification_confidence in ('high', 'medium', 'low'));

alter table public.subscriptions drop constraint if exists subscriptions_verification_score_check;
alter table public.subscriptions
  add constraint subscriptions_verification_score_check
  check (verification_confidence_score >= 0 and verification_confidence_score <= 100);

alter table public.subscriptions drop constraint if exists subscriptions_verification_error_code_check;
alter table public.subscriptions
  add constraint subscriptions_verification_error_code_check
  check (
    verification_error_code is null or verification_error_code in (
      'EXPIRED_TOKEN',
      'REVOKED_PERMISSION',
      'PROVIDER_UNAVAILABLE',
      'INVALID_RESPONSE',
      'MISSING_SUBSCRIPTION_INFO',
      'OUTDATED_INFORMATION',
      'CONFLICTING_STATUS'
    )
  );

update public.subscriptions
set
  integration_state = case
    when payment_integration_status = 'direct_razorpay' then 'direct_provider_available'
    when evidence_status = 'gmail_verified' or source = 'gmail_discovery' then 'gmail_discovery_available'
    else 'manual_tracking_only'
  end,
  verification_confidence = case
    when evidence_status in ('provider_api_verified', 'gmail_verified') then 'high'
    when status_source = 'user_confirmed' then 'medium'
    else 'low'
  end,
  verification_confidence_score = case
    when evidence_status = 'provider_api_verified' then 98
    when evidence_status = 'gmail_verified' then 82
    when status_source = 'user_confirmed' then 65
    else 40
  end,
  next_verification_at = coalesce(next_verification_at, now() + interval '7 days');

create index if not exists subscriptions_next_verification_idx
  on public.subscriptions(user_id, next_verification_at)
  where archived_at is null;

-- Expand subscription_evidence.source_type & subscription_activity_logs.source
alter table public.subscription_evidence drop constraint if exists subscription_evidence_source_type_check;
alter table public.subscription_evidence
  add constraint subscription_evidence_source_type_check
  check (source_type in ('gmail_email', 'provider_api', 'manual_receipt', 'checkout_verified', 'payment_history', 'user_confirmed'));

alter table public.subscription_activity_logs drop constraint if exists subscription_activity_logs_source_check;
alter table public.subscription_activity_logs
  add constraint subscription_activity_logs_source_check
  check (source in ('user', 'gmail_discovery', 'service_discovery', 'provider_adapter', 'razorpay_webhook', 'ai_advisor', 'intelligence_engine', 'background_sync'));

-- 2. Background Synchronization Jobs table: public.subscription_sync_jobs
create table if not exists public.subscription_sync_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  trigger_type text not null default 'manual' check (trigger_type in ('scheduled', 'manual', 'webhook')),
  status text not null default 'running' check (status in ('running', 'completed', 'partial', 'failed', 'rate_limited')),
  services_checked integer not null default 0 check (services_checked >= 0),
  statuses_updated integer not null default 0 check (statuses_updated >= 0),
  conflicts_detected integer not null default 0 check (conflicts_detected >= 0),
  failures_count integer not null default 0 check (failures_count >= 0),
  error_code text,
  error_summary text,
  rate_limited_until timestamptz,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists subscription_sync_jobs_user_idx
  on public.subscription_sync_jobs(user_id, started_at desc);

drop trigger if exists enforce_subscription_sync_jobs_owner on public.subscription_sync_jobs;
create trigger enforce_subscription_sync_jobs_owner
  before insert or update on public.subscription_sync_jobs
  for each row execute function public.enforce_row_owner();

alter table public.subscription_sync_jobs enable row level security;
revoke all on public.subscription_sync_jobs from public, anon, authenticated;
grant select, insert, update, delete on public.subscription_sync_jobs to authenticated;

drop policy if exists "subscription_sync_jobs_select_own" on public.subscription_sync_jobs;
create policy "subscription_sync_jobs_select_own"
  on public.subscription_sync_jobs for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "subscription_sync_jobs_insert_own" on public.subscription_sync_jobs;
create policy "subscription_sync_jobs_insert_own"
  on public.subscription_sync_jobs for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "subscription_sync_jobs_update_own" on public.subscription_sync_jobs;
create policy "subscription_sync_jobs_update_own"
  on public.subscription_sync_jobs for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "subscription_sync_jobs_delete_own" on public.subscription_sync_jobs;
create policy "subscription_sync_jobs_delete_own"
  on public.subscription_sync_jobs for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 3. Server-side outdated verification marker for daily pg_cron maintenance
create or replace function public.mark_outdated_verifications()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.subscriptions
  set
    verification_error_code = coalesce(verification_error_code, 'OUTDATED_INFORMATION'),
    verification_error_message = coalesce(
      verification_error_message,
      'Verification data is older than 30 days. Run Intelligence Sync to refresh evidence.'
    )
  where archived_at is null
    and status in ('active', 'trial')
    and (
      last_evidence_checked_at is null and updated_at < (now() - interval '30 days')
      or last_evidence_checked_at < (now() - interval '30 days')
    )
    and verification_error_code is null;
end;
$$;

revoke all on function public.mark_outdated_verifications() from public, anon, authenticated;

-- 4. Update purge_user_workspace_data() cleanly
create or replace function public.purge_user_workspace_data()
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Authentication required to purge workspace data.' using errcode = '42501';
  end if;

  delete from public.subscription_sync_jobs where user_id = v_uid;
  delete from public.subscription_import_requests where user_id = v_uid;
  delete from public.subscription_evidence where user_id = v_uid;
  delete from public.subscription_activity_logs where user_id = v_uid;
  delete from public.payment_transactions where user_id = v_uid;
  delete from public.payment_methods where user_id = v_uid;
  delete from public.detected_subscriptions where user_id = v_uid;
  delete from public.email_sync_jobs where user_id = v_uid;
  delete from public.connected_email_accounts where user_id = v_uid;
  delete from public.ai_messages where user_id = v_uid;
  delete from public.ai_conversations where user_id = v_uid;
  delete from public.renewal_alerts where user_id = v_uid;
  delete from public.renewal_records where user_id = v_uid;
  delete from public.subscription_price_history where user_id = v_uid;
  delete from public.price_history where user_id = v_uid;
  delete from public.subscription_health_scores where user_id = v_uid;
  delete from public.subscription_usage where user_id = v_uid;
  delete from public.subscriptions where user_id = v_uid;
  delete from public.subscription_services where user_id = v_uid;
  delete from public.savings_scenarios where user_id = v_uid;
  delete from public.notifications where user_id = v_uid;
  delete from public.notification_preferences where user_id = v_uid;
  delete from public.user_preferences where user_id = v_uid;
  delete from public.profiles where id = v_uid;

  update public.account_deletion_requests
  set email = 'redacted@deleted.local',
      reason = null
  where user_id = v_uid;
end;
$$;
