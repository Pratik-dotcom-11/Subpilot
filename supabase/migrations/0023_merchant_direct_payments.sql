-- ==============================================================================
-- 0023_merchant_direct_payments.sql
-- Merchant-Direct Subscription Purchasing & Payment Management System:
--   1. public.payment_providers (gateway & external checkout provider metadata)
--   2. public.merchant_integrations (Level A / B / C / D capability registry)
--   3. public.subscription_orders (validated merchant-direct & external orders)
--   4. public.merchant_checkout_sessions (server-tracked checkout destinations & TTL)
--   5. public.payment_authorizations (explicit checkout & recurring mandate consents)
--   6. public.payment_audit_logs (immutable state-transition & verification history)
--   7. Extend public.payment_transactions with lifecycle states & verification sources
--   8. Strict RLS policies (`auth.uid() = user_id`) + FK indexes on all tables
-- ==============================================================================

-- 1. Payment Providers registry (public catalog metadata)
create table if not exists public.payment_providers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  provider_type text not null check (provider_type in ('gateway_direct', 'merchant_hosted', 'external_portal', 'manual')),
  regions text[] not null default array['IN']::text[],
  supported_methods text[] not null default '{}'::text[],
  supports_recurring_mandates boolean not null default false,
  supports_webhooks boolean not null default false,
  supports_refunds boolean not null default false,
  is_sandbox boolean not null default true,
  is_active boolean not null default true,
  compliance_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.payment_providers enable row level security;

drop policy if exists payment_providers_read on public.payment_providers;
create policy payment_providers_read on public.payment_providers
  for select to anon, authenticated using (true);

insert into public.payment_providers (
  slug, name, provider_type, regions, supported_methods,
  supports_recurring_mandates, supports_webhooks, supports_refunds,
  is_sandbox, is_active, compliance_notes
)
values
  (
    'razorpay_india',
    'Razorpay India (UPI / Cards / e-Mandate)',
    'gateway_direct',
    array['IN', 'US', 'GB'],
    array['UPI / UPI AutoPay', 'Credit Card', 'Debit Card', 'NetBanking', 'Wallets'],
    true, true, true, true, true,
    'Operates strictly in Sandbox/Test mode unless authorized merchant KYC, RBI Payment Aggregator compliance, and Razorpay Subscriptions live webhooks are provisioned.'
  ),
  (
    'official_hosted_checkout',
    'Official Merchant Hosted Checkout',
    'merchant_hosted',
    array['IN', 'US', 'GB', 'EU', 'CA', 'AU'],
    array['Merchant-Supported Payment Methods'],
    true, true, true, false, true,
    'Requires an approved partner checkout session or hosted payment link API from the merchant.'
  ),
  (
    'merchant_external_portal',
    'Official Merchant Website / Billing Portal',
    'external_portal',
    array['IN', 'US', 'GB', 'EU', 'CA', 'AU'],
    array['Completed Directly on Merchant Website'],
    false, false, false, false, true,
    'Direct third-party checkout API is unavailable; redirects users safely to the official merchant subscription page without collecting credentials.'
  ),
  (
    'manual_tracking',
    'Manual Payment Record',
    'manual',
    array['IN', 'US', 'GB', 'EU', 'CA', 'AU'],
    array['Self-Reported Receipt / Statement'],
    false, false, false, false, true,
    'User-entered external billing confirmation clearly labeled as manually recorded and unverified by gateway.'
  )
on conflict (slug) do update set
  name = excluded.name,
  provider_type = excluded.provider_type,
  regions = excluded.regions,
  supported_methods = excluded.supported_methods,
  supports_recurring_mandates = excluded.supports_recurring_mandates,
  supports_webhooks = excluded.supports_webhooks,
  supports_refunds = excluded.supports_refunds,
  is_sandbox = excluded.is_sandbox,
  is_active = excluded.is_active,
  compliance_notes = excluded.compliance_notes,
  updated_at = now();

-- 2. Merchant Integrations Capability Registry (Levels A / B / C / D)
create table if not exists public.merchant_integrations (
  id uuid primary key default gen_random_uuid(),
  service_id uuid references public.subscription_services(id) on delete cascade unique,
  merchant_slug text not null unique,
  merchant_name text not null,
  provider_id uuid references public.payment_providers(id) on delete set null,
  integration_level text not null check (
    integration_level in (
      'A_direct_authorized',
      'B_official_hosted_checkout',
      'C_official_external_page',
      'D_manual_tracking'
    )
  ),
  checkout_mode text not null check (
    checkout_mode in ('embedded_gateway', 'hosted_redirect', 'external_portal', 'manual_only')
  ),
  supports_official_api boolean not null default false,
  supports_partner_checkout boolean not null default false,
  supports_hosted_links boolean not null default false,
  supports_payment_verification boolean not null default false,
  supports_webhooks boolean not null default false,
  supports_refund_status boolean not null default false,
  supports_subscription_sync boolean not null default false,
  supports_management_link boolean not null default true,
  supports_recurring_mandate boolean not null default false,
  official_checkout_url text check (official_checkout_url is null or official_checkout_url ~* '^https?://'),
  management_portal_url text check (management_portal_url is null or management_portal_url ~* '^https?://'),
  supported_regions text[] not null default array['IN', 'US']::text[],
  pricing_source_label text not null default 'Official Merchant Public Pricing',
  integration_limitations text[] not null default '{}'::text[],
  compliance_status text not null default 'sandbox_only',
  last_verified_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists merchant_integrations_provider_idx on public.merchant_integrations(provider_id);

alter table public.merchant_integrations enable row level security;

drop policy if exists merchant_integrations_read on public.merchant_integrations;
create policy merchant_integrations_read on public.merchant_integrations
  for select to anon, authenticated using (true);

-- Seed capability registry entries honestly from public.subscription_services
insert into public.merchant_integrations (
  service_id,
  merchant_slug,
  merchant_name,
  provider_id,
  integration_level,
  checkout_mode,
  supports_official_api,
  supports_partner_checkout,
  supports_hosted_links,
  supports_payment_verification,
  supports_webhooks,
  supports_refund_status,
  supports_subscription_sync,
  supports_management_link,
  supports_recurring_mandate,
  official_checkout_url,
  management_portal_url,
  supported_regions,
  pricing_source_label,
  integration_limitations,
  compliance_status
)
select
  s.id,
  s.slug,
  s.name,
  case
    when s.payment_integration_status = 'direct_razorpay'
      then (select id from public.payment_providers where slug = 'razorpay_india' limit 1)
    else (select id from public.payment_providers where slug = 'merchant_external_portal' limit 1)
  end,
  case
    when s.payment_integration_status = 'direct_razorpay' then 'A_direct_authorized'
    else 'C_official_external_page'
  end,
  case
    when s.payment_integration_status = 'direct_razorpay' then 'embedded_gateway'
    else 'external_portal'
  end,
  (s.payment_integration_status = 'direct_razorpay'),
  (s.payment_integration_status = 'direct_razorpay'),
  false,
  (s.payment_integration_status = 'direct_razorpay'),
  (s.payment_integration_status = 'direct_razorpay'),
  (s.payment_integration_status = 'direct_razorpay'),
  (s.payment_integration_status = 'direct_razorpay'),
  true,
  (s.payment_integration_status = 'direct_razorpay'),
  s.website_url,
  coalesce(s.billing_portal_url, s.website_url),
  coalesce(s.supported_regions, array['IN', 'US']::text[]),
  'Verified Subpilot Plan Catalogue & Merchant Portal',
  case
    when s.payment_integration_status = 'direct_razorpay' then array[
      'Authorized Razorpay Sandbox checkout (UPI AutoPay, Cards, NetBanking) with HMAC-SHA256 verification and webhook reconciliation.',
      'Production live charges require merchant KYC, RBI Payment Aggregator compliance, and live Razorpay credentials.'
    ]
    else array[
      s.name || ' does not publish a public third-party purchasing API or open partner checkout endpoint.',
      'Checkout opens the official ' || s.name || ' website so payment is processed strictly by the merchant.',
      'Resulting charges can be manually recorded or verified later when Gmail receipt evidence is available.'
    ]
  end,
  case
    when s.payment_integration_status = 'direct_razorpay' then 'sandbox_authorized'
    else 'external_merchant_only'
  end
from public.subscription_services s
on conflict (merchant_slug) do update set
  service_id = excluded.service_id,
  merchant_name = excluded.merchant_name,
  provider_id = excluded.provider_id,
  integration_level = excluded.integration_level,
  checkout_mode = excluded.checkout_mode,
  supports_official_api = excluded.supports_official_api,
  supports_partner_checkout = excluded.supports_partner_checkout,
  supports_payment_verification = excluded.supports_payment_verification,
  supports_webhooks = excluded.supports_webhooks,
  supports_refund_status = excluded.supports_refund_status,
  supports_subscription_sync = excluded.supports_subscription_sync,
  supports_recurring_mandate = excluded.supports_recurring_mandate,
  official_checkout_url = excluded.official_checkout_url,
  management_portal_url = excluded.management_portal_url,
  supported_regions = excluded.supported_regions,
  integration_limitations = excluded.integration_limitations,
  compliance_status = excluded.compliance_status,
  updated_at = now();

-- 3. Subscription Orders (Order Summary & Merchant Validation Record)
create table if not exists public.subscription_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  service_id uuid references public.subscription_services(id) on delete set null,
  plan_id uuid references public.service_plans(id) on delete set null,
  merchant_integration_id uuid references public.merchant_integrations(id) on delete set null,
  order_reference text not null unique,
  merchant_name text not null,
  plan_name text not null,
  billing_cycle text not null check (billing_cycle in ('weekly', 'monthly', 'quarterly', 'half_yearly', 'annual', 'one_time')),
  expected_amount_cents integer not null check (expected_amount_cents >= 0),
  tax_amount_cents integer not null default 0 check (tax_amount_cents >= 0),
  fee_amount_cents integer not null default 0 check (fee_amount_cents >= 0),
  total_amount_cents integer not null check (total_amount_cents >= 0),
  currency text not null default 'INR' check (currency in ('INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD')),
  pricing_source text not null default 'Verified Catalogue',
  pricing_verified_at timestamptz,
  is_recurring boolean not null default false,
  renewal_terms_summary text,
  integration_level text not null check (
    integration_level in (
      'A_direct_authorized',
      'B_official_hosted_checkout',
      'C_official_external_page',
      'D_manual_tracking'
    )
  ),
  checkout_provider text not null,
  status text not null default 'created' check (
    status in (
      'created', 'checkout_initiated', 'pending', 'processing',
      'successful', 'failed', 'cancelled', 'refunded', 'unverified'
    )
  ),
  explicit_confirmation_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists subscription_orders_user_idx on public.subscription_orders(user_id, created_at desc);
create index if not exists subscription_orders_sub_idx on public.subscription_orders(subscription_id);
create index if not exists subscription_orders_service_idx on public.subscription_orders(service_id);
create index if not exists subscription_orders_plan_idx on public.subscription_orders(plan_id);
create index if not exists subscription_orders_merchant_idx on public.subscription_orders(merchant_integration_id);

alter table public.subscription_orders enable row level security;

drop policy if exists subscription_orders_select on public.subscription_orders;
create policy subscription_orders_select on public.subscription_orders
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists subscription_orders_insert on public.subscription_orders;
create policy subscription_orders_insert on public.subscription_orders
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists subscription_orders_update on public.subscription_orders;
create policy subscription_orders_update on public.subscription_orders
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists subscription_orders_delete on public.subscription_orders;
create policy subscription_orders_delete on public.subscription_orders
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 4. Merchant Checkout Sessions (Backend-issued checkout destinations & TTL)
create table if not exists public.merchant_checkout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id uuid not null references public.subscription_orders(id) on delete cascade,
  merchant_integration_id uuid references public.merchant_integrations(id) on delete set null,
  provider_slug text not null,
  integration_level text not null check (
    integration_level in (
      'A_direct_authorized',
      'B_official_hosted_checkout',
      'C_official_external_page',
      'D_manual_tracking'
    )
  ),
  provider_session_id text,
  checkout_url text check (checkout_url is null or checkout_url ~* '^https?://'),
  state text not null default 'created' check (
    state in (
      'created', 'checkout_initiated', 'pending', 'processing',
      'successful', 'failed', 'cancelled', 'refunded', 'unverified', 'expired'
    )
  ),
  idempotency_key text not null,
  expires_at timestamptz,
  completed_at timestamptz,
  error_code text,
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create index if not exists merchant_checkout_sessions_user_idx on public.merchant_checkout_sessions(user_id, created_at desc);
create index if not exists merchant_checkout_sessions_order_idx on public.merchant_checkout_sessions(order_id);
create index if not exists merchant_checkout_sessions_merchant_idx on public.merchant_checkout_sessions(merchant_integration_id);

alter table public.merchant_checkout_sessions enable row level security;

drop policy if exists merchant_checkout_sessions_select on public.merchant_checkout_sessions;
create policy merchant_checkout_sessions_select on public.merchant_checkout_sessions
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists merchant_checkout_sessions_insert on public.merchant_checkout_sessions;
create policy merchant_checkout_sessions_insert on public.merchant_checkout_sessions
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists merchant_checkout_sessions_update on public.merchant_checkout_sessions;
create policy merchant_checkout_sessions_update on public.merchant_checkout_sessions
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists merchant_checkout_sessions_delete on public.merchant_checkout_sessions;
create policy merchant_checkout_sessions_delete on public.merchant_checkout_sessions
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 5. Payment Authorizations & Recurring Mandate Records
create table if not exists public.payment_authorizations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  merchant_integration_id uuid references public.merchant_integrations(id) on delete set null,
  payment_method_id uuid references public.payment_methods(id) on delete set null,
  authorization_type text not null check (authorization_type in ('one_time_checkout', 'recurring_mandate')),
  mandate_status text not null default 'authorized' check (
    mandate_status in (
      'pending_authorization', 'authorized', 'active', 'paused',
      'revoked', 'failed', 'expired', 'unsupported'
    )
  ),
  mandate_reference text,
  provider text not null default 'razorpay',
  billing_interval text,
  max_amount_cents integer check (max_amount_cents is null or max_amount_cents >= 0),
  currency text not null default 'INR' check (currency in ('INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD')),
  next_payment_date date,
  authorized_at timestamptz not null default now(),
  revoked_at timestamptz,
  failure_reason text,
  consent_summary text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payment_authorizations_user_idx on public.payment_authorizations(user_id, created_at desc);
create index if not exists payment_authorizations_sub_idx on public.payment_authorizations(subscription_id);
create index if not exists payment_authorizations_merchant_idx on public.payment_authorizations(merchant_integration_id);
create index if not exists payment_authorizations_method_idx on public.payment_authorizations(payment_method_id);

alter table public.payment_authorizations enable row level security;

drop policy if exists payment_authorizations_select on public.payment_authorizations;
create policy payment_authorizations_select on public.payment_authorizations
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists payment_authorizations_insert on public.payment_authorizations;
create policy payment_authorizations_insert on public.payment_authorizations
  for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists payment_authorizations_update on public.payment_authorizations;
create policy payment_authorizations_update on public.payment_authorizations
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists payment_authorizations_delete on public.payment_authorizations;
create policy payment_authorizations_delete on public.payment_authorizations
  for delete to authenticated using ((select auth.uid()) = user_id);

-- 6. Extend public.payment_transactions cleanly
alter table public.payment_transactions
  add column if not exists order_id uuid references public.subscription_orders(id) on delete set null,
  add column if not exists session_id uuid references public.merchant_checkout_sessions(id) on delete set null,
  add column if not exists merchant_integration_id uuid references public.merchant_integrations(id) on delete set null,
  add column if not exists authorization_id uuid references public.payment_authorizations(id) on delete set null,
  add column if not exists merchant_name text,
  add column if not exists plan_name text,
  add column if not exists refund_status text,
  add column if not exists refund_reference text;

create index if not exists payment_transactions_order_idx on public.payment_transactions(order_id);
create index if not exists payment_transactions_session_idx on public.payment_transactions(session_id);
create index if not exists payment_transactions_merchant_idx on public.payment_transactions(merchant_integration_id);
create index if not exists payment_transactions_auth_idx on public.payment_transactions(authorization_id);
create index if not exists payment_transactions_method_idx on public.payment_transactions(payment_method_id);

alter table public.payment_transactions drop constraint if exists payment_transactions_status_check;
alter table public.payment_transactions
  add constraint payment_transactions_status_check
  check (status in (
    'created', 'checkout_initiated', 'upcoming', 'due', 'pending', 'processing',
    'successful', 'completed', 'failed', 'cancelled', 'refunded', 'unverified'
  ));

alter table public.payment_transactions drop constraint if exists payment_transactions_verification_source_check;
alter table public.payment_transactions
  add constraint payment_transactions_verification_source_check
  check (verification_source in (
    'merchant_verified',
    'payment_provider_verified',
    'razorpay_verified',
    'external_unverified',
    'manual_user_record',
    'gmail_detected'
  ));

-- 7. Payment Audit Logs (immutable payment state transition history)
create table if not exists public.payment_audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  transaction_id uuid references public.payment_transactions(id) on delete cascade,
  order_id uuid references public.subscription_orders(id) on delete cascade,
  session_id uuid references public.merchant_checkout_sessions(id) on delete set null,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  event_type text not null,
  previous_status text,
  new_status text,
  actor text not null check (actor in ('system', 'webhook', 'provider_api', 'merchant_api', 'user')),
  summary text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists payment_audit_logs_user_idx on public.payment_audit_logs(user_id, created_at desc);
create index if not exists payment_audit_logs_tx_idx on public.payment_audit_logs(transaction_id, created_at desc);
create index if not exists payment_audit_logs_order_idx on public.payment_audit_logs(order_id);
create index if not exists payment_audit_logs_session_idx on public.payment_audit_logs(session_id);
create index if not exists payment_audit_logs_sub_idx on public.payment_audit_logs(subscription_id);

alter table public.payment_audit_logs enable row level security;

drop policy if exists payment_audit_logs_select on public.payment_audit_logs;
create policy payment_audit_logs_select on public.payment_audit_logs
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists payment_audit_logs_insert on public.payment_audit_logs;
create policy payment_audit_logs_insert on public.payment_audit_logs
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- Table privileges make these APIs reachable; RLS above still limits each
-- user's rows. Keep the public catalog read-only and payment records scoped to
-- the authenticated owner.
grant select on public.payment_providers, public.merchant_integrations
  to anon, authenticated;

grant select, insert, update, delete on
  public.subscription_orders,
  public.merchant_checkout_sessions,
  public.payment_authorizations
  to authenticated;

grant select, insert on public.payment_audit_logs to authenticated;

-- Updated-at triggers for new mutable tables
do $$
begin
  if exists (select 1 from pg_proc where proname = 'set_updated_at') then
    drop trigger if exists payment_providers_set_updated_at on public.payment_providers;
    create trigger payment_providers_set_updated_at
      before update on public.payment_providers
      for each row execute function public.set_updated_at();

    drop trigger if exists merchant_integrations_set_updated_at on public.merchant_integrations;
    create trigger merchant_integrations_set_updated_at
      before update on public.merchant_integrations
      for each row execute function public.set_updated_at();

    drop trigger if exists subscription_orders_set_updated_at on public.subscription_orders;
    create trigger subscription_orders_set_updated_at
      before update on public.subscription_orders
      for each row execute function public.set_updated_at();

    drop trigger if exists merchant_checkout_sessions_set_updated_at on public.merchant_checkout_sessions;
    create trigger merchant_checkout_sessions_set_updated_at
      before update on public.merchant_checkout_sessions
      for each row execute function public.set_updated_at();

    drop trigger if exists payment_authorizations_set_updated_at on public.payment_authorizations;
    create trigger payment_authorizations_set_updated_at
      before update on public.payment_authorizations
      for each row execute function public.set_updated_at();
  end if;
end $$;
