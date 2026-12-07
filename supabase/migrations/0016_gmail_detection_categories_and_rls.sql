-- ==============================================================================
-- 0016_gmail_detection_categories_and_rls.sql
-- Security & Gmail Discovery Upgrades:
--   1. Enable explicit RLS on `private.connected_email_secrets` (zero browser/PostgREST access;
--      only Supabase Edge Functions using service_role access encrypted OAuth tokens)
--   2. Add numeric `confidence_score` (0..100), `evidence_date`, and canonical 5-state
--      `detection_category_status` ('verified_active', 'likely_active', 'possibly_expired',
--      'cancelled', 'unknown') to `public.detected_subscriptions`
--   3. Expand `subscription_evidence.detected_status` check constraint cleanly
-- ==============================================================================

-- 1. Defense-in-depth RLS on encrypted OAuth secrets table
alter table private.connected_email_secrets enable row level security;
revoke all on private.connected_email_secrets from public, anon, authenticated;

-- 2. Upgrade `public.detected_subscriptions` with score, evidence_date, and 5-category status
alter table public.detected_subscriptions
  add column if not exists confidence_score integer not null default 50,
  add column if not exists evidence_date timestamptz not null default now(),
  add column if not exists detection_category_status text not null default 'unknown';

alter table public.detected_subscriptions drop constraint if exists detected_subscriptions_confidence_score_check;
alter table public.detected_subscriptions
  add constraint detected_subscriptions_confidence_score_check
  check (confidence_score >= 0 and confidence_score <= 100);

alter table public.detected_subscriptions drop constraint if exists detected_subscriptions_category_status_check;
alter table public.detected_subscriptions
  add constraint detected_subscriptions_category_status_check
  check (detection_category_status in ('verified_active', 'likely_active', 'possibly_expired', 'cancelled', 'unknown'));

-- Backfill existing rows cleanly without losing records
update public.detected_subscriptions
set
  confidence_score = case
    when confidence = 'high' then 88
    when confidence = 'medium' then 62
    else 35
  end,
  detection_category_status = case
    when detected_status = 'canceled' then 'cancelled'
    when detected_status = 'payment_failed' then 'possibly_expired'
    when email_category = 'receipt' and confidence = 'high' then 'verified_active'
    when detected_status in ('active', 'trial') then 'likely_active'
    else 'unknown'
  end
where confidence_score = 50 and detection_category_status = 'unknown';

-- 3. Expand subscription_evidence.detected_status to accept all 5 detection categories cleanly
alter table public.subscription_evidence drop constraint if exists subscription_evidence_detected_status_check;
alter table public.subscription_evidence
  add constraint subscription_evidence_detected_status_check
  check (detected_status in (
    'active', 'trial', 'paused', 'canceled', 'payment_failed', 'unverified',
    'verified_active', 'likely_active', 'possibly_expired', 'cancelled', 'unknown'
  ));
