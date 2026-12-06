-- ==============================================================================
-- 0014_gmail_discovery_and_payments.sql
-- Adds:
--   1. Server-only encrypted OAuth token storage (`private.connected_email_secrets`)
--   2. Gmail connection metadata (`connected_email_accounts`), sync jobs (`email_sync_jobs`),
--      and discovery review queue (`detected_subscriptions`)
--   3. Searchable subscription directory (`subscription_services`) with curated catalog
--   4. Payment methods (`payment_methods`), payment ledger (`payment_transactions`),
--      server-only webhook deduplication (`payment_webhook_events`), and audit logs (`subscription_activity_logs`)
--   5. `subscriptions` extensions (`plan_name`, `payment_failed` status, `source`, `payment_integration_status`,
--      `billing_day`, `receipt_storage_path`) + private `subscription-receipts` storage bucket
-- ==============================================================================

-- 1. Private schema for encrypted OAuth tokens (never accessible via PostgREST/browser)
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- 2. Extend public.subscriptions cleanly while preserving existing records
alter table public.subscriptions
  add column if not exists plan_name text,
  add column if not exists source text not null default 'manual',
  add column if not exists payment_integration_status text not null default 'external_only',
  add column if not exists billing_day integer,
  add column if not exists receipt_storage_path text;

alter table public.subscriptions drop constraint if exists subscriptions_status_check;
alter table public.subscriptions
  add constraint subscriptions_status_check
  check (status in ('active', 'trial', 'paused', 'canceled', 'payment_failed'));

alter table public.subscriptions drop constraint if exists subscriptions_source_check;
alter table public.subscriptions
  add constraint subscriptions_source_check
  check (source in ('manual', 'directory', 'gmail_discovery'));

alter table public.subscriptions drop constraint if exists subscriptions_payment_integration_check;
alter table public.subscriptions
  add constraint subscriptions_payment_integration_check
  check (payment_integration_status in ('direct_razorpay', 'external_only'));

alter table public.subscriptions drop constraint if exists subscriptions_billing_day_check;
alter table public.subscriptions
  add constraint subscriptions_billing_day_check
  check (billing_day is null or (billing_day >= 1 and billing_day <= 31));

-- 3. Connected Email Accounts (browser-visible metadata only — zero tokens stored here)
create table if not exists public.connected_email_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null default 'gmail' check (provider in ('gmail')),
  email text not null,
  scopes text[] not null default array['https://www.googleapis.com/auth/gmail.readonly']::text[],
  status text not null default 'connected' check (status in ('connected', 'expired', 'revoked', 'error', 'disconnected')),
  token_expires_at timestamptz,
  last_synced_at timestamptz,
  last_history_id text,
  error_message text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider, email)
);

create index if not exists connected_email_accounts_user_idx
  on public.connected_email_accounts(user_id);

-- Encrypted OAuth tokens live strictly in private schema (service_role only)
create table if not exists private.connected_email_secrets (
  account_id uuid primary key references public.connected_email_accounts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  access_token_ciphertext text not null,
  refresh_token_ciphertext text,
  iv text not null,
  updated_at timestamptz not null default now()
);
revoke all on private.connected_email_secrets from public, anon, authenticated;

-- 4. Email Sync Jobs
create table if not exists public.email_sync_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid not null references public.connected_email_accounts(id) on delete cascade,
  status text not null default 'running' check (status in ('running', 'completed', 'failed', 'rate_limited')),
  messages_scanned integer not null default 0 check (messages_scanned >= 0),
  detections_created integer not null default 0 check (detections_created >= 0),
  next_page_token text,
  error_message text,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists email_sync_jobs_user_idx on public.email_sync_jobs(user_id, started_at desc);
create index if not exists email_sync_jobs_account_idx on public.email_sync_jobs(account_id);

-- 5. Gmail Detected Subscriptions Review Queue
create table if not exists public.detected_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  account_id uuid references public.connected_email_accounts(id) on delete set null,
  source_message_id text not null,
  source_thread_id text,
  sender_email text not null,
  subject text not null,
  service_name text not null,
  logo_url text,
  plan_name text,
  amount_cents integer check (amount_cents is null or amount_cents >= 0),
  currency text check (currency is null or currency in ('INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD')),
  billing_cycle text check (billing_cycle is null or billing_cycle in ('weekly', 'monthly', 'quarterly', 'half_yearly', 'annual', 'one_time')),
  next_billing_date date,
  last_payment_date date,
  detected_status text not null default 'active' check (detected_status in ('active', 'trial', 'paused', 'canceled', 'payment_failed')),
  payment_method text,
  category text not null default 'other',
  email_category text not null check (email_category in (
    'confirmation', 'receipt', 'recurring_billing', 'renewal_reminder',
    'trial_ending', 'cancellation', 'invoice', 'billing_failure', 'plan_change'
  )),
  confidence text not null check (confidence in ('high', 'medium', 'low')),
  review_status text not null default 'pending' check (review_status in ('pending', 'confirmed', 'ignored', 'not_subscription')),
  raw_excerpt text,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  detected_at timestamptz not null default now(),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source_message_id)
);

create index if not exists detected_subscriptions_user_status_idx
  on public.detected_subscriptions(user_id, review_status, detected_at desc);
create index if not exists detected_subscriptions_account_idx
  on public.detected_subscriptions(account_id);

-- 6. Searchable Subscription Services Directory
create table if not exists public.subscription_services (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  category text not null,
  website_url text not null check (website_url ~* '^https?://'),
  billing_portal_url text check (billing_portal_url is null or billing_portal_url ~* '^https?://'),
  logo_domain text not null,
  default_currency text not null default 'INR' check (default_currency in ('INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD')),
  supported_cycles text[] not null default array['monthly', 'annual']::text[],
  typical_monthly_cents integer check (typical_monthly_cents is null or typical_monthly_cents >= 0),
  payment_integration_status text not null default 'external_only' check (payment_integration_status in ('direct_razorpay', 'external_only')),
  description text,
  created_at timestamptz not null default now()
);

-- 7. Payment Methods (masked metadata only; zero raw PAN or CVV ever stored)
create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  method_type text not null check (method_type in ('upi', 'card', 'netbanking', 'wallet', 'bank_transfer')),
  brand text,
  last4 text check (last4 is null or char_length(last4) = 4),
  upi_handle text,
  provider text not null default 'manual' check (provider in ('razorpay', 'manual', 'external')),
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payment_methods_user_idx on public.payment_methods(user_id);

-- 8. Payment Transactions Ledger
create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  payment_method_id uuid references public.payment_methods(id) on delete set null,
  amount_cents integer not null check (amount_cents >= 0),
  currency text not null default 'INR' check (currency in ('INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD')),
  status text not null default 'upcoming' check (status in ('upcoming', 'due', 'pending', 'completed', 'failed', 'refunded')),
  verification_source text not null default 'manual_user_record' check (verification_source in ('razorpay_verified', 'manual_user_record', 'gmail_detected')),
  provider text not null default 'manual' check (provider in ('razorpay', 'external', 'manual')),
  provider_order_id text,
  provider_payment_id text,
  idempotency_key text not null,
  due_date date,
  paid_at timestamptz,
  failure_reason text,
  receipt_url text check (receipt_url is null or receipt_url ~* '^https?://'),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, idempotency_key)
);

create index if not exists payment_transactions_user_status_idx
  on public.payment_transactions(user_id, status, due_date);
create index if not exists payment_transactions_sub_idx
  on public.payment_transactions(subscription_id);

-- 9. Payment Webhook Events (server-only deduplication log)
create table if not exists public.payment_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('razorpay')),
  event_id text not null,
  event_type text not null,
  signature_verified boolean not null default false,
  payload_summary jsonb not null default '{}'::jsonb,
  processed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (provider, event_id)
);

-- 10. Subscription Activity & Audit Logs
create table if not exists public.subscription_activity_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete set null,
  event_type text not null,
  summary text not null,
  source text not null default 'user' check (source in ('user', 'gmail_discovery', 'razorpay_webhook', 'ai_advisor')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists subscription_activity_logs_user_idx
  on public.subscription_activity_logs(user_id, created_at desc);
create index if not exists subscription_activity_logs_sub_idx
  on public.subscription_activity_logs(subscription_id);

-- 11. Triggers for row ownership & updated_at timestamps
drop trigger if exists enforce_connected_email_accounts_owner on public.connected_email_accounts;
create trigger enforce_connected_email_accounts_owner
  before insert or update on public.connected_email_accounts
  for each row execute function public.enforce_row_owner();

drop trigger if exists set_connected_email_accounts_updated_at on public.connected_email_accounts;
create trigger set_connected_email_accounts_updated_at
  before update on public.connected_email_accounts
  for each row execute function public.set_updated_at();

drop trigger if exists enforce_email_sync_jobs_owner on public.email_sync_jobs;
create trigger enforce_email_sync_jobs_owner
  before insert or update on public.email_sync_jobs
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_detected_subscriptions_owner on public.detected_subscriptions;
create trigger enforce_detected_subscriptions_owner
  before insert or update on public.detected_subscriptions
  for each row execute function public.enforce_row_owner();

drop trigger if exists set_detected_subscriptions_updated_at on public.detected_subscriptions;
create trigger set_detected_subscriptions_updated_at
  before update on public.detected_subscriptions
  for each row execute function public.set_updated_at();

drop trigger if exists enforce_payment_methods_owner on public.payment_methods;
create trigger enforce_payment_methods_owner
  before insert or update on public.payment_methods
  for each row execute function public.enforce_row_owner();

drop trigger if exists set_payment_methods_updated_at on public.payment_methods;
create trigger set_payment_methods_updated_at
  before update on public.payment_methods
  for each row execute function public.set_updated_at();

drop trigger if exists enforce_payment_transactions_owner on public.payment_transactions;
create trigger enforce_payment_transactions_owner
  before insert or update on public.payment_transactions
  for each row execute function public.enforce_row_owner();

drop trigger if exists set_payment_transactions_updated_at on public.payment_transactions;
create trigger set_payment_transactions_updated_at
  before update on public.payment_transactions
  for each row execute function public.set_updated_at();

drop trigger if exists enforce_subscription_activity_logs_owner on public.subscription_activity_logs;
create trigger enforce_subscription_activity_logs_owner
  before insert or update on public.subscription_activity_logs
  for each row execute function public.enforce_row_owner();

-- 12. Strict Row Level Security & Least-Privilege Grants
alter table public.connected_email_accounts enable row level security;
alter table public.email_sync_jobs enable row level security;
alter table public.detected_subscriptions enable row level security;
alter table public.subscription_services enable row level security;
alter table public.payment_methods enable row level security;
alter table public.payment_transactions enable row level security;
alter table public.payment_webhook_events enable row level security;
alter table public.subscription_activity_logs enable row level security;

revoke all on
  public.connected_email_accounts,
  public.email_sync_jobs,
  public.detected_subscriptions,
  public.subscription_services,
  public.payment_methods,
  public.payment_transactions,
  public.payment_webhook_events,
  public.subscription_activity_logs
from public, anon, authenticated;

grant select, insert, update, delete on
  public.connected_email_accounts,
  public.email_sync_jobs,
  public.detected_subscriptions,
  public.payment_methods,
  public.payment_transactions,
  public.subscription_activity_logs
to authenticated;

-- Directory catalog is read-only for authenticated users
grant select on public.subscription_services to authenticated;

create policy "subscription_services_select_authenticated"
  on public.subscription_services for select
  to authenticated
  using (true);

-- Strict user-ownership RLS policies (InitPlan cached auth.uid())
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'connected_email_accounts',
    'email_sync_jobs',
    'detected_subscriptions',
    'payment_methods',
    'payment_transactions',
    'subscription_activity_logs'
  ]
  loop
    execute format('drop policy if exists "%s_select_own" on public.%I', tbl, tbl);
    execute format('create policy "%s_select_own" on public.%I for select to authenticated using ((select auth.uid()) = user_id)', tbl, tbl);

    execute format('drop policy if exists "%s_insert_own" on public.%I', tbl, tbl);
    execute format('create policy "%s_insert_own" on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)', tbl, tbl);

    execute format('drop policy if exists "%s_update_own" on public.%I', tbl, tbl);
    execute format('create policy "%s_update_own" on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', tbl, tbl);

    execute format('drop policy if exists "%s_delete_own" on public.%I', tbl, tbl);
    execute format('create policy "%s_delete_own" on public.%I for delete to authenticated using ((select auth.uid()) = user_id)', tbl, tbl);
  end loop;
end $$;

-- 13. Update purge_user_workspace_data() to delete new user-owned tables cleanly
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

-- 14. Seed Curated Subscription Services Directory (honest integration availability)
insert into public.subscription_services
  (slug, name, category, website_url, billing_portal_url, logo_domain, default_currency, supported_cycles, typical_monthly_cents, payment_integration_status, description)
values
  ('netflix', 'Netflix', 'entertainment', 'https://www.netflix.com', 'https://www.netflix.com/account', 'netflix.com', 'INR', array['monthly'], 64900, 'external_only', '4K streaming entertainment membership'),
  ('spotify', 'Spotify', 'music', 'https://www.spotify.com', 'https://www.spotify.com/account/', 'spotify.com', 'INR', array['monthly', 'annual'], 11900, 'external_only', 'Ad-free music and podcast streaming'),
  ('youtube-premium', 'YouTube Premium', 'entertainment', 'https://www.youtube.com/premium', 'https://www.youtube.com/paid_memberships', 'youtube.com', 'INR', array['monthly', 'annual'], 14900, 'external_only', 'Ad-free YouTube and YouTube Music'),
  ('amazon-prime', 'Amazon Prime', 'shopping', 'https://www.amazon.in/prime', 'https://www.amazon.in/mc', 'amazon.in', 'INR', array['monthly', 'quarterly', 'annual'], 29900, 'external_only', 'Fast delivery, Prime Video, and Prime Music'),
  ('google-one', 'Google One', 'cloud_storage', 'https://one.google.com', 'https://one.google.com/settings', 'one.google.com', 'INR', array['monthly', 'annual'], 13000, 'external_only', 'Cloud storage across Google Drive, Gmail, and Photos'),
  ('microsoft-365', 'Microsoft 365', 'productivity', 'https://www.microsoft.com/microsoft-365', 'https://account.microsoft.com/services', 'microsoft.com', 'INR', array['monthly', 'annual'], 48900, 'external_only', 'Office desktop apps and OneDrive cloud storage'),
  ('adobe-cc', 'Adobe Creative Cloud', 'software', 'https://www.adobe.com/creativecloud.html', 'https://account.adobe.com/plans', 'adobe.com', 'INR', array['monthly', 'annual'], 167500, 'external_only', 'Creative design and video editing suite'),
  ('notion', 'Notion', 'productivity', 'https://www.notion.so', 'https://www.notion.so/my-account', 'notion.so', 'USD', array['monthly', 'annual'], 1000, 'external_only', 'Connected workspace, docs, and project wiki'),
  ('chatgpt-plus', 'ChatGPT Plus', 'productivity', 'https://chatgpt.com', 'https://chatgpt.com/#settings/Subscription', 'openai.com', 'USD', array['monthly'], 2000, 'external_only', 'OpenAI AI assistant subscription'),
  ('figma', 'Figma', 'software', 'https://www.figma.com', 'https://www.figma.com/settings', 'figma.com', 'USD', array['monthly', 'annual'], 1500, 'external_only', 'Collaborative interface design and prototyping'),
  ('apple-icloud', 'iCloud+', 'cloud_storage', 'https://www.apple.com/icloud/', 'https://appleid.apple.com', 'apple.com', 'INR', array['monthly'], 7500, 'external_only', 'Encrypted Apple device backup and storage'),
  ('hotstar', 'JioHotstar', 'entertainment', 'https://www.hotstar.com', 'https://www.hotstar.com/in/mypage', 'hotstar.com', 'INR', array['quarterly', 'annual'], 29900, 'external_only', 'Live sports, movies, and series streaming'),
  ('github-copilot', 'GitHub Copilot', 'software', 'https://github.com/features/copilot', 'https://github.com/settings/billing', 'github.com', 'USD', array['monthly', 'annual'], 1000, 'external_only', 'AI coding assistant in IDE and GitHub'),
  ('canva-pro', 'Canva Pro', 'software', 'https://www.canva.com/pro/', 'https://www.canva.com/settings/billing-and-teams', 'canva.com', 'INR', array['monthly', 'annual'], 49900, 'external_only', 'Visual design templates and brand kits'),
  ('subpilot-pro', 'Subpilot Pro (Sandbox Test)', 'productivity', 'https://subpilot-navy.vercel.app', 'https://subpilot-navy.vercel.app/payments', 'vercel.com', 'INR', array['monthly', 'annual'], 19900, 'direct_razorpay', 'Authorized Subpilot merchant plan supporting Razorpay & UPI sandbox checkout')
on conflict (slug) do nothing;

-- 15. Private Storage Bucket for Uploaded Receipts
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'subscription-receipts',
  'subscription-receipts',
  false,
  5242880,
  array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
)
on conflict (id) do nothing;

drop policy if exists "receipts_select_own" on storage.objects;
create policy "receipts_select_own"
  on storage.objects for select to authenticated
  using (bucket_id = 'subscription-receipts' and (select auth.uid())::text = (storage.foldername(name))[1]);

drop policy if exists "receipts_insert_own" on storage.objects;
create policy "receipts_insert_own"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'subscription-receipts' and (select auth.uid())::text = (storage.foldername(name))[1]);

drop policy if exists "receipts_update_own" on storage.objects;
create policy "receipts_update_own"
  on storage.objects for update to authenticated
  using (bucket_id = 'subscription-receipts' and (select auth.uid())::text = (storage.foldername(name))[1])
  with check (bucket_id = 'subscription-receipts' and (select auth.uid())::text = (storage.foldername(name))[1]);

drop policy if exists "receipts_delete_own" on storage.objects;
create policy "receipts_delete_own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'subscription-receipts' and (select auth.uid())::text = (storage.foldername(name))[1]);
