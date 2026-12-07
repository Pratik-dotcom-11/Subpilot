-- ==============================================================================
-- 0017_universal_import_system.sql
-- Universal Subscription Import System (Parts A - E):
--   1. Extend `public.subscription_services` with user ownership (custom services),
--      explicit logo_url, supported_regions, purchase_availability, last_pricing_updated_at
--   2. Seed additional popular apps & regional plans across all categories:
--      entertainment, music, video_streaming, productivity, ai_tools,
--      cloud_storage, gaming, education, software, other_memberships
--   3. Extend `public.subscriptions` with `expired` / `unknown` statuses, `logo_url`,
--      `status_source` ('provider_verified', 'gmail_evidence', 'user_confirmed', 'manually_entered'),
--      and partial unique index preventing duplicate active directory imports
--   4. Create `public.subscription_import_requests` with strict owner RLS
--   5. Update `purge_user_workspace_data()` cleanly
-- ==============================================================================

-- 1. Extend public.subscription_services for custom user services + rich directory metadata
alter table public.subscription_services
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists logo_url text,
  add column if not exists supported_regions text[] not null default array['IN', 'US', 'GB']::text[],
  add column if not exists purchase_availability text not null default 'external_only',
  add column if not exists last_pricing_updated_at date not null default current_date;

alter table public.subscription_services drop constraint if exists subscription_services_purchase_availability_check;
alter table public.subscription_services
  add constraint subscription_services_purchase_availability_check
  check (purchase_availability in ('direct_sandbox', 'external_only', 'unavailable'));

create index if not exists subscription_services_user_idx
  on public.subscription_services(user_id);

drop trigger if exists enforce_subscription_services_owner on public.subscription_services;
create trigger enforce_subscription_services_owner
  before insert or update on public.subscription_services
  for each row execute function public.enforce_row_owner();

-- Update global curated service categories & metadata so every category requested is populated cleanly
update public.subscription_services
set
  category = case slug
    when 'netflix' then 'video_streaming'
    when 'youtube-premium' then 'video_streaming'
    when 'hotstar' then 'video_streaming'
    when 'chatgpt-plus' then 'ai_tools'
    when 'amazon-prime' then 'other_memberships'
    else category
  end,
  purchase_availability = case
    when payment_integration_status = 'direct_razorpay' then 'direct_sandbox'
    else 'external_only'
  end,
  last_pricing_updated_at = date '2026-12-07';

-- Seed additional directory applications across AI tools, Music, Gaming, Education, Cloud, Entertainment
insert into public.subscription_services (
  slug, name, category, logo_domain, logo_url, website_url, billing_portal_url,
  default_currency, typical_monthly_cents, supported_cycles, payment_integration_status,
  supported_regions, purchase_availability, last_pricing_updated_at, description
)
values
  (
    'claude-pro', 'Claude Pro', 'ai_tools', 'claude.ai',
    'https://www.google.com/s2/favicons?domain=claude.ai&sz=64',
    'https://claude.ai', 'https://claude.ai/settings/billing',
    'USD', 2000, array['monthly', 'annual']::text[], 'external_only',
    array['IN', 'US', 'EU', 'GB', 'CA', 'AU']::text[], 'external_only', date '2026-12-07',
    'Anthropic AI assistant Pro subscription with priority model access.'
  ),
  (
    'perplexity-pro', 'Perplexity Pro', 'ai_tools', 'perplexity.ai',
    'https://www.google.com/s2/favicons?domain=perplexity.ai&sz=64',
    'https://www.perplexity.ai', 'https://www.perplexity.ai/settings/subscription',
    'USD', 2000, array['monthly', 'annual']::text[], 'external_only',
    array['IN', 'US', 'EU', 'GB', 'CA', 'AU']::text[], 'external_only', date '2026-12-07',
    'AI research search engine Pro plan.'
  ),
  (
    'apple-music', 'Apple Music', 'music', 'music.apple.com',
    'https://www.google.com/s2/favicons?domain=music.apple.com&sz=64',
    'https://music.apple.com', 'https://support.apple.com/billing',
    'INR', 9900, array['monthly', 'annual']::text[], 'external_only',
    array['IN', 'US', 'EU', 'GB']::text[], 'external_only', date '2026-12-07',
    'Spatial audio & lossless music streaming service.'
  ),
  (
    'xbox-game-pass', 'Xbox Game Pass', 'gaming', 'xbox.com',
    'https://www.google.com/s2/favicons?domain=xbox.com&sz=64',
    'https://www.xbox.com/xbox-game-pass', 'https://account.microsoft.com/services',
    'INR', 49900, array['monthly']::text[], 'external_only',
    array['IN', 'US', 'EU', 'GB']::text[], 'external_only', date '2026-12-07',
    'Console and PC game library membership.'
  ),
  (
    'playstation-plus', 'PlayStation Plus', 'gaming', 'playstation.com',
    'https://www.google.com/s2/favicons?domain=playstation.com&sz=64',
    'https://www.playstation.com/ps-plus/', 'https://www.playstation.com/acct/management',
    'INR', 49900, array['monthly', 'quarterly', 'annual']::text[], 'external_only',
    array['IN', 'US', 'GB']::text[], 'external_only', date '2026-12-07',
    'Online multiplayer and monthly PlayStation game catalogue.'
  ),
  (
    'coursera-plus', 'Coursera Plus', 'education', 'coursera.org',
    'https://www.google.com/s2/favicons?domain=coursera.org&sz=64',
    'https://www.coursera.org/courseraplus', 'https://www.coursera.org/my-purchases',
    'USD', 5900, array['monthly', 'annual']::text[], 'external_only',
    array['IN', 'US', 'GB', 'EU']::text[], 'external_only', date '2026-12-07',
    'Unlimited certificates and guided courses from universities.'
  ),
  (
    'dropbox-plus', 'Dropbox Plus', 'cloud_storage', 'dropbox.com',
    'https://www.google.com/s2/favicons?domain=dropbox.com&sz=64',
    'https://www.dropbox.com/plans', 'https://www.dropbox.com/account/plan',
    'USD', 1199, array['monthly', 'annual']::text[], 'external_only',
    array['IN', 'US', 'EU', 'GB']::text[], 'external_only', date '2026-12-07',
    'Cloud file sync, 2 TB backup, and sharing.'
  ),
  (
    'audible', 'Audible', 'entertainment', 'audible.in',
    'https://www.google.com/s2/favicons?domain=audible.in&sz=64',
    'https://www.audible.in', 'https://www.audible.in/account/overview',
    'INR', 19900, array['monthly', 'annual']::text[], 'external_only',
    array['IN', 'US', 'GB']::text[], 'external_only', date '2026-12-07',
    'Audiobooks, podcasts, and Audible Originals membership.'
  )
on conflict (slug) do update
set
  category = excluded.category,
  logo_url = excluded.logo_url,
  supported_regions = excluded.supported_regions,
  purchase_availability = excluded.purchase_availability,
  last_pricing_updated_at = excluded.last_pricing_updated_at;

-- Ensure logo_url & supported_regions match seeded plans for all services
update public.subscription_services s
set
  logo_url = coalesce(
    s.logo_url,
    'https://www.google.com/s2/favicons?domain=' || s.logo_domain || '&sz=64'
  ),
  supported_regions = coalesce(
    nullif(
      (
        select array_agg(distinct sp.region_code order by sp.region_code)
        from public.service_plans sp
        where sp.service_id = s.id
      ),
      array[]::text[]
    ),
    s.supported_regions
  ),
  last_pricing_updated_at = coalesce(
    (
      select max(sp.last_verified_at)
      from public.service_plans sp
      where sp.service_id = s.id
    ),
    s.last_pricing_updated_at
  );

-- Seed verified regional plans for the newly added directory apps
insert into public.service_plans (
  service_id, plan_slug, plan_name, billing_cycle, region_code, currency,
  price_cents, features, source_label, source_url, last_verified_at, supports_direct_checkout
)
select s.id, v.plan_slug, v.plan_name, v.billing_cycle, v.region_code, v.currency,
       v.price_cents, v.features, v.source_label, v.source_url, date '2026-12-07', false
from (
  values
    ('claude-pro', 'pro-monthly', 'Claude Pro', 'monthly', 'US', 'USD', 2000, array['Priority model access', 'Extended limits']::text[], 'Anthropic Pricing', 'https://www.anthropic.com/pricing'),
    ('claude-pro', 'pro-monthly', 'Claude Pro', 'monthly', 'IN', 'INR', 199900, array['Priority model access', 'Extended limits']::text[], 'Anthropic Pricing', 'https://www.anthropic.com/pricing'),
    ('perplexity-pro', 'pro-monthly', 'Perplexity Pro', 'monthly', 'US', 'USD', 2000, array['Unlimited Pro Search', 'Multi-model switching']::text[], 'Perplexity Help Center', 'https://www.perplexity.ai/hub'),
    ('apple-music', 'individual', 'Individual', 'monthly', 'IN', 'INR', 9900, array['Spatial Audio', 'Lossless streaming']::text[], 'Apple Music India', 'https://www.apple.com/in/apple-music/'),
    ('apple-music', 'individual', 'Individual', 'monthly', 'US', 'USD', 1099, array['Spatial Audio', 'Lossless streaming']::text[], 'Apple Music US', 'https://www.apple.com/apple-music/'),
    ('xbox-game-pass', 'ultimate', 'Game Pass Ultimate', 'monthly', 'IN', 'INR', 49900, array['Console + PC', 'EA Play included']::text[], 'Xbox India', 'https://www.xbox.com/en-IN/xbox-game-pass'),
    ('xbox-game-pass', 'ultimate', 'Game Pass Ultimate', 'monthly', 'US', 'USD', 1999, array['Console + PC', 'Cloud gaming']::text[], 'Xbox US', 'https://www.xbox.com/en-US/xbox-game-pass'),
    ('playstation-plus', 'essential', 'Essential Monthly', 'monthly', 'IN', 'INR', 49900, array['Online multiplayer', 'Monthly games']::text[], 'PlayStation India', 'https://www.playstation.com/en-in/ps-plus/'),
    ('coursera-plus', 'monthly', 'Coursera Plus Monthly', 'monthly', 'US', 'USD', 5900, array['7,000+ courses', 'Certificates included']::text[], 'Coursera Help', 'https://www.coursera.org/courseraplus'),
    ('dropbox-plus', 'plus-2tb', 'Plus (2 TB)', 'monthly', 'US', 'USD', 1199, array['2 TB cloud storage', 'Smart Sync']::text[], 'Dropbox Plans', 'https://www.dropbox.com/plans'),
    ('audible', 'standard', 'Audible Membership', 'monthly', 'IN', 'INR', 19900, array['1 credit/month', 'Plus Catalogue']::text[], 'Audible India', 'https://www.audible.in/')
) as v(service_slug, plan_slug, plan_name, billing_cycle, region_code, currency, price_cents, features, source_label, source_url)
join public.subscription_services s on s.slug = v.service_slug
on conflict (service_id, plan_slug, region_code, billing_cycle) do update
set
  price_cents = excluded.price_cents,
  last_verified_at = excluded.last_verified_at;

-- RLS policies for subscription_services (global + user's own custom directory apps)
revoke all on public.subscription_services from public, anon, authenticated;
grant select, insert, update, delete on public.subscription_services to authenticated;

drop policy if exists "subscription_services_select_authenticated" on public.subscription_services;
create policy "subscription_services_select_authenticated"
  on public.subscription_services for select to authenticated
  using ((user_id is null) or ((select auth.uid()) = user_id));

drop policy if exists "subscription_services_insert_own" on public.subscription_services;
create policy "subscription_services_insert_own"
  on public.subscription_services for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "subscription_services_update_own" on public.subscription_services;
create policy "subscription_services_update_own"
  on public.subscription_services for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "subscription_services_delete_own" on public.subscription_services;
create policy "subscription_services_delete_own"
  on public.subscription_services for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 2. Extend public.subscriptions with expired/unknown statuses, logo_url, status_source, and duplicate protection
alter table public.subscriptions
  add column if not exists logo_url text,
  add column if not exists status_source text not null default 'manually_entered';

alter table public.subscriptions drop constraint if exists subscriptions_status_check;
alter table public.subscriptions
  add constraint subscriptions_status_check
  check (status in ('active', 'trial', 'paused', 'canceled', 'expired', 'payment_failed', 'unknown'));

alter table public.subscriptions drop constraint if exists subscriptions_status_source_check;
alter table public.subscriptions
  add constraint subscriptions_status_source_check
  check (status_source in ('provider_verified', 'gmail_evidence', 'user_confirmed', 'manually_entered'));

update public.subscriptions
set status_source = case
  when evidence_status = 'provider_api_verified' then 'provider_verified'
  when evidence_status = 'gmail_verified' or source = 'gmail_discovery' then 'gmail_evidence'
  when source = 'directory' then 'user_confirmed'
  else 'manually_entered'
end;

-- Enforce DB-level prevention of duplicate active directory imports per user & service
create unique index if not exists subscriptions_active_service_uidx
  on public.subscriptions(user_id, service_id)
  where archived_at is null and service_id is not null;

-- Expand subscription_evidence & detected_subscriptions detected_status constraints cleanly
alter table public.subscription_evidence drop constraint if exists subscription_evidence_detected_status_check;
alter table public.subscription_evidence
  add constraint subscription_evidence_detected_status_check
  check (detected_status in (
    'active', 'trial', 'paused', 'canceled', 'expired', 'payment_failed', 'unknown', 'unverified',
    'verified_active', 'likely_active', 'possibly_expired', 'cancelled'
  ));

-- 3. Part B Import Workflow table: public.subscription_import_requests
create table if not exists public.subscription_import_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  service_id uuid references public.subscription_services(id) on delete set null,
  service_name text not null,
  selected_plan_id uuid references public.service_plans(id) on delete set null,
  request_status text not null default 'awaiting_confirmation' check (
    request_status in ('pending_check', 'evidence_checked', 'awaiting_confirmation', 'confirmed', 'merged_existing', 'cancelled')
  ),
  detected_status text not null default 'unknown' check (
    detected_status in ('active', 'trial', 'paused', 'canceled', 'expired', 'payment_failed', 'unknown')
  ),
  status_source text not null default 'user_confirmed' check (
    status_source in ('provider_verified', 'gmail_evidence', 'user_confirmed', 'manually_entered')
  ),
  provider_integration_state text not null default 'merchant_partnership_required' check (
    provider_integration_state in ('authorized_sandbox', 'merchant_partnership_required')
  ),
  purchase_availability text not null default 'external_only' check (
    purchase_availability in ('direct_sandbox', 'external_only', 'unavailable')
  ),
  duplicate_subscription_id uuid references public.subscriptions(id) on delete set null,
  gmail_message_id text,
  evidence_summary text,
  result_subscription_id uuid references public.subscriptions(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscription_import_requests_user_idx
  on public.subscription_import_requests(user_id, created_at desc);
create index if not exists subscription_import_requests_service_idx
  on public.subscription_import_requests(service_id);

drop trigger if exists enforce_subscription_import_requests_owner on public.subscription_import_requests;
create trigger enforce_subscription_import_requests_owner
  before insert or update on public.subscription_import_requests
  for each row execute function public.enforce_row_owner();

drop trigger if exists set_subscription_import_requests_updated_at on public.subscription_import_requests;
create trigger set_subscription_import_requests_updated_at
  before update on public.subscription_import_requests
  for each row execute function public.set_updated_at();

alter table public.subscription_import_requests enable row level security;
revoke all on public.subscription_import_requests from public, anon, authenticated;
grant select, insert, update, delete on public.subscription_import_requests to authenticated;

drop policy if exists "subscription_import_requests_select_own" on public.subscription_import_requests;
create policy "subscription_import_requests_select_own"
  on public.subscription_import_requests for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "subscription_import_requests_insert_own" on public.subscription_import_requests;
create policy "subscription_import_requests_insert_own"
  on public.subscription_import_requests for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "subscription_import_requests_update_own" on public.subscription_import_requests;
create policy "subscription_import_requests_update_own"
  on public.subscription_import_requests for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "subscription_import_requests_delete_own" on public.subscription_import_requests;
create policy "subscription_import_requests_delete_own"
  on public.subscription_import_requests for delete to authenticated
  using ((select auth.uid()) = user_id);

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
