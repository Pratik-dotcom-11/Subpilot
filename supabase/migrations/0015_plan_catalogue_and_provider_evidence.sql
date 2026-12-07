-- ==============================================================================
-- 0015_plan_catalogue_and_provider_evidence.sql
-- Adds:
--   1. `public.service_plans` regional plan catalogue linked to `subscription_services`
--      with verified source attributions, currency, cycle, features, and direct checkout capability
--   2. `public.subscription_evidence` audit table for Gmail & provider evidence verification
--   3. `public.subscriptions` links (`service_id`, `plan_id`, `evidence_status`, `last_evidence_checked_at`)
--   4. Expanded activity log source allowlist (`service_discovery`, `provider_adapter`)
--   5. Seed regional plans for major directory services (`IN`/`INR`, `US`/`USD`, `GB`/`GBP`)
-- ==============================================================================

-- 1. Regional Plan Catalogue linked to subscription_services
create table if not exists public.service_plans (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.subscription_services(id) on delete cascade,
  plan_slug text not null,
  plan_name text not null,
  billing_cycle text not null check (billing_cycle in ('weekly', 'monthly', 'quarterly', 'half_yearly', 'annual')),
  region_code text not null default 'IN' check (region_code in ('IN', 'US', 'EU', 'GB', 'CA', 'AU')),
  currency text not null check (currency in ('INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD')),
  price_cents integer not null check (price_cents >= 0),
  features text[] not null default array[]::text[],
  source_label text not null,
  source_url text not null check (source_url ~* '^https?://'),
  last_verified_at date not null default current_date,
  supports_direct_checkout boolean not null default false,
  created_at timestamptz not null default now(),
  unique (service_id, plan_slug, region_code, billing_cycle)
);

create index if not exists service_plans_service_region_idx
  on public.service_plans(service_id, region_code, currency);

-- 2. Extend public.subscriptions with directory/plan foreign keys and evidence tracking
alter table public.subscriptions
  add column if not exists service_id uuid references public.subscription_services(id) on delete set null,
  add column if not exists plan_id uuid references public.service_plans(id) on delete set null,
  add column if not exists evidence_status text not null default 'unverified',
  add column if not exists last_evidence_checked_at timestamptz;

alter table public.subscriptions drop constraint if exists subscriptions_evidence_status_check;
alter table public.subscriptions
  add constraint subscriptions_evidence_status_check
  check (evidence_status in ('gmail_verified', 'provider_api_verified', 'manual_unverified', 'external_unverified', 'unverified'));

create index if not exists subscriptions_service_idx on public.subscriptions(service_id);
create index if not exists subscriptions_plan_idx on public.subscriptions(plan_id);

-- 3. Subscription Evidence Records (verifiable provenance from Gmail / Provider / Checkout)
create table if not exists public.subscription_evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription_id uuid references public.subscriptions(id) on delete cascade,
  service_id uuid references public.subscription_services(id) on delete set null,
  source_type text not null check (source_type in ('gmail_email', 'provider_api', 'manual_receipt', 'checkout_verified')),
  detected_status text not null check (detected_status in ('active', 'trial', 'paused', 'canceled', 'payment_failed', 'unverified')),
  confidence text not null default 'medium' check (confidence in ('high', 'medium', 'low')),
  evidence_summary text not null,
  message_id text,
  sender_email text,
  subject text,
  observed_at timestamptz not null default now(),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists subscription_evidence_user_idx
  on public.subscription_evidence(user_id, observed_at desc);
create index if not exists subscription_evidence_sub_idx
  on public.subscription_evidence(subscription_id);
create index if not exists subscription_evidence_service_idx
  on public.subscription_evidence(service_id);

drop trigger if exists enforce_subscription_evidence_owner on public.subscription_evidence;
create trigger enforce_subscription_evidence_owner
  before insert or update on public.subscription_evidence
  for each row execute function public.enforce_row_owner();

-- 4. Expand activity log source constraint cleanly
alter table public.subscription_activity_logs drop constraint if exists subscription_activity_logs_source_check;
alter table public.subscription_activity_logs
  add constraint subscription_activity_logs_source_check
  check (source in ('user', 'gmail_discovery', 'service_discovery', 'provider_adapter', 'razorpay_webhook', 'ai_advisor'));

-- 5. RLS Policies & Least-Privilege Grants
alter table public.service_plans enable row level security;
alter table public.subscription_evidence enable row level security;

revoke all on public.service_plans, public.subscription_evidence from public, anon, authenticated;
grant select on public.service_plans to authenticated;
grant select, insert, update, delete on public.subscription_evidence to authenticated;

drop policy if exists "service_plans_select_authenticated" on public.service_plans;
create policy "service_plans_select_authenticated"
  on public.service_plans for select to authenticated
  using (true);

drop policy if exists "subscription_evidence_select_own" on public.subscription_evidence;
create policy "subscription_evidence_select_own"
  on public.subscription_evidence for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "subscription_evidence_insert_own" on public.subscription_evidence;
create policy "subscription_evidence_insert_own"
  on public.subscription_evidence for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "subscription_evidence_update_own" on public.subscription_evidence;
create policy "subscription_evidence_update_own"
  on public.subscription_evidence for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "subscription_evidence_delete_own" on public.subscription_evidence;
create policy "subscription_evidence_delete_own"
  on public.subscription_evidence for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 6. Seed Reliable Regional Plans for Curated Directory Services
with plan_seed(service_slug, plan_slug, plan_name, billing_cycle, region_code, currency, price_cents, features, source_label, source_url, supports_direct_checkout) as (
  values
    -- Netflix
    ('netflix', 'mobile', 'Mobile', 'monthly', 'IN', 'INR', 14900, array['480p SD streaming', '1 mobile or tablet device', 'Offline downloads'], 'Netflix Help Center — India Plans', 'https://help.netflix.com/en/node/24926/in', false),
    ('netflix', 'basic', 'Basic', 'monthly', 'IN', 'INR', 19900, array['720p HD streaming', '1 supported device at a time', 'TV, phone & laptop'], 'Netflix Help Center — India Plans', 'https://help.netflix.com/en/node/24926/in', false),
    ('netflix', 'standard', 'Standard', 'monthly', 'IN', 'INR', 49900, array['1080p Full HD', '2 simultaneous screens', 'Ad-free catalog'], 'Netflix Help Center — India Plans', 'https://help.netflix.com/en/node/24926/in', false),
    ('netflix', 'premium', 'Premium 4K', 'monthly', 'IN', 'INR', 64900, array['4K Ultra HD + HDR', '4 simultaneous screens', 'Spatial audio'], 'Netflix Help Center — India Plans', 'https://help.netflix.com/en/node/24926/in', false),
    ('netflix', 'standard-ads', 'Standard with Ads', 'monthly', 'US', 'USD', 699, array['1080p Full HD', '2 supported devices'], 'Netflix US Plans', 'https://help.netflix.com/en/node/24926/us', false),
    ('netflix', 'standard', 'Standard', 'monthly', 'US', 'USD', 1549, array['1080p Full HD', '2 screens ad-free'], 'Netflix US Plans', 'https://help.netflix.com/en/node/24926/us', false),
    ('netflix', 'premium', 'Premium 4K', 'monthly', 'US', 'USD', 2299, array['4K Ultra HD + Spatial Audio', '4 screens ad-free'], 'Netflix US Plans', 'https://help.netflix.com/en/node/24926/us', false),

    -- Spotify
    ('spotify', 'individual', 'Premium Individual', 'monthly', 'IN', 'INR', 11900, array['Ad-free music listening', 'Download to listen offline', 'High audio quality'], 'Spotify India Premium Plans', 'https://www.spotify.com/in-en/premium/', false),
    ('spotify', 'duo', 'Premium Duo', 'monthly', 'IN', 'INR', 14900, array['2 Premium accounts', 'Duo Mix playlist', 'Ad-free & offline'], 'Spotify India Premium Plans', 'https://www.spotify.com/in-en/premium/', false),
    ('spotify', 'family', 'Premium Family', 'monthly', 'IN', 'INR', 17900, array['Up to 6 Premium accounts', 'Parental controls', 'Ad-free & offline'], 'Spotify India Premium Plans', 'https://www.spotify.com/in-en/premium/', false),
    ('spotify', 'student', 'Premium Student', 'monthly', 'IN', 'INR', 5900, array['Verified college discount', 'Ad-free offline playback'], 'Spotify India Premium Plans', 'https://www.spotify.com/in-en/student/', false),
    ('spotify', 'individual', 'Premium Individual', 'monthly', 'US', 'USD', 1199, array['Ad-free music', '15h audiobook listening/mo', 'Offline mode'], 'Spotify US Premium Plans', 'https://www.spotify.com/us/premium/', false),
    ('spotify', 'family', 'Premium Family', 'monthly', 'US', 'USD', 1999, array['Up to 6 family accounts', 'Kids filter controls'], 'Spotify US Premium Plans', 'https://www.spotify.com/us/premium/', false),

    -- YouTube Premium
    ('youtube-premium', 'individual', 'Individual', 'monthly', 'IN', 'INR', 14900, array['Ad-free YouTube', 'YouTube Music included', 'Background play & downloads'], 'YouTube Premium Official Plans', 'https://www.youtube.com/premium', false),
    ('youtube-premium', 'family', 'Family (Up to 5)', 'monthly', 'IN', 'INR', 29900, array['Share with up to 5 family members', 'Ad-free YouTube + Music'], 'YouTube Premium Official Plans', 'https://www.youtube.com/premium', false),
    ('youtube-premium', 'individual-annual', 'Individual Annual', 'annual', 'IN', 'INR', 149000, array['12 months prepaid individual access', 'Ad-free YouTube + Music'], 'YouTube Premium Official Plans', 'https://www.youtube.com/premium', false),
    ('youtube-premium', 'individual', 'Individual', 'monthly', 'US', 'USD', 1399, array['Ad-free YouTube & Music', 'Offline downloads'], 'YouTube US Membership', 'https://www.youtube.com/premium', false),

    -- Amazon Prime
    ('amazon-prime', 'monthly', 'Prime Monthly', 'monthly', 'IN', 'INR', 29900, array['1-day & 2-day delivery', 'Prime Video + Prime Music', 'Prime Reading'], 'Amazon India Prime Membership', 'https://www.amazon.in/prime', false),
    ('amazon-prime', 'quarterly', 'Prime Quarterly', 'quarterly', 'IN', 'INR', 59900, array['3 months Prime benefits', 'Free fast delivery & Video'], 'Amazon India Prime Membership', 'https://www.amazon.in/prime', false),
    ('amazon-prime', 'annual', 'Prime Annual', 'annual', 'IN', 'INR', 149900, array['Full 12 months Prime access', 'Best value annual rate'], 'Amazon India Prime Membership', 'https://www.amazon.in/prime', false),
    ('amazon-prime', 'annual', 'Prime Annual', 'annual', 'US', 'USD', 13900, array['Free fast shipping', 'Prime Video + Music'], 'Amazon US Prime Plans', 'https://www.amazon.com/amazonprime', false),

    -- Google One
    ('google-one', 'basic-100gb', 'Basic 100 GB', 'monthly', 'IN', 'INR', 13000, array['100 GB Drive/Gmail/Photos', 'Share with up to 5 users'], 'Google One Plans', 'https://one.google.com/about/plans', false),
    ('google-one', 'standard-200gb', 'Standard 200 GB', 'monthly', 'IN', 'INR', 21000, array['200 GB Drive/Gmail/Photos', 'Google Store rewards'], 'Google One Plans', 'https://one.google.com/about/plans', false),
    ('google-one', 'premium-2tb', 'Premium 2 TB', 'monthly', 'IN', 'INR', 65000, array['2 TB cloud storage', 'Google Workspace premium features'], 'Google One Plans', 'https://one.google.com/about/plans', false),
    ('google-one', 'ai-premium', 'Google One AI Premium', 'monthly', 'US', 'USD', 1999, array['2 TB storage', 'Gemini Advanced in Workspace'], 'Google One Plans', 'https://one.google.com/about/plans', false),

    -- Microsoft 365
    ('microsoft-365', 'personal', 'Microsoft 365 Personal', 'monthly', 'IN', 'INR', 48900, array['1 TB OneDrive cloud', 'Word, Excel, PowerPoint, Outlook'], 'Microsoft 365 Compare Plans', 'https://www.microsoft.com/en-in/microsoft-365/buy/compare-all-microsoft-365-products', false),
    ('microsoft-365', 'family', 'Microsoft 365 Family', 'annual', 'IN', 'INR', 619900, array['Up to 6 people (6 TB total)', 'Office apps across devices'], 'Microsoft 365 Compare Plans', 'https://www.microsoft.com/en-in/microsoft-365/buy/compare-all-microsoft-365-products', false),

    -- Notion, ChatGPT Plus, Figma, iCloud+, GitHub Copilot, Canva Pro, JioHotstar, Adobe CC
    ('notion', 'plus', 'Notion Plus', 'monthly', 'US', 'USD', 1200, array['Unlimited blocks for teams', '30-day page history'], 'Notion Pricing', 'https://www.notion.so/pricing', false),
    ('chatgpt-plus', 'plus', 'ChatGPT Plus', 'monthly', 'US', 'USD', 2000, array['Priority GPT-4o & o-series', 'Deep research & image generation'], 'OpenAI ChatGPT Pricing', 'https://openai.com/chatgpt/pricing/', false),
    ('figma', 'professional', 'Professional Design', 'monthly', 'US', 'USD', 1500, array['Unlimited Figma files', 'Dev Mode & team libraries'], 'Figma Pricing', 'https://www.figma.com/pricing/', false),
    ('apple-icloud', '50gb', 'iCloud+ 50 GB', 'monthly', 'IN', 'INR', 7500, array['50 GB encrypted storage', 'Hide My Email & Private Relay'], 'Apple iCloud+ India Pricing', 'https://support.apple.com/en-in/108047', false),
    ('apple-icloud', '200gb', 'iCloud+ 200 GB', 'monthly', 'IN', 'INR', 21900, array['200 GB shared storage', 'Family Sharing supported'], 'Apple iCloud+ India Pricing', 'https://support.apple.com/en-in/108047', false),
    ('hotstar', 'super', 'JioHotstar Super', 'quarterly', 'IN', 'INR', 29900, array['Full HD 1080p', '2 devices (TV + Mobile)', 'Live Sports + Movies'], 'JioHotstar Plans', 'https://www.hotstar.com/in/subscribe/get-started', false),
    ('github-copilot', 'individual', 'Copilot Pro', 'monthly', 'US', 'USD', 1000, array['IDE completions & chat', 'Multi-model agent requests'], 'GitHub Copilot Plans', 'https://github.com/features/copilot/plans', false),
    ('canva-pro', 'pro-monthly', 'Canva Pro', 'monthly', 'IN', 'INR', 49900, array['Unlimited premium templates', 'Magic Resize & Brand Kits'], 'Canva India Pricing', 'https://www.canva.com/pricing/', false),
    ('adobe-cc', 'all-apps', 'Creative Cloud All Apps', 'monthly', 'IN', 'INR', 167500, array['20+ Adobe apps (Photoshop, Premiere, Illustrator)', '100 GB cloud'], 'Adobe Creative Cloud India Plans', 'https://www.adobe.com/in/creativecloud/plans.html', false),

    -- Subpilot Pro (Authorized Direct Razorpay Sandbox Integration)
    ('subpilot-pro', 'pro-monthly', 'Subpilot Pro Monthly', 'monthly', 'IN', 'INR', 19900, array['Direct Razorpay / UPI Sandbox checkout demo', 'Unlimited receipt archival & priority alerts'], 'Subpilot Authorized Sandbox Tier', 'https://subpilot-navy.vercel.app/payments', true),
    ('subpilot-pro', 'pro-annual', 'Subpilot Pro Annual', 'annual', 'IN', 'INR', 199900, array['2 months free vs monthly', 'Direct Razorpay / UPI Sandbox checkout demo'], 'Subpilot Authorized Sandbox Tier', 'https://subpilot-navy.vercel.app/payments', true),
    ('subpilot-pro', 'pro-monthly-us', 'Subpilot Pro Monthly (USD)', 'monthly', 'US', 'USD', 500, array['Direct Razorpay Sandbox checkout demo', 'Global USD tier'], 'Subpilot Authorized Sandbox Tier', 'https://subpilot-navy.vercel.app/payments', true)
)
insert into public.service_plans (
  service_id, plan_slug, plan_name, billing_cycle, region_code, currency,
  price_cents, features, source_label, source_url, supports_direct_checkout
)
select
  s.id,
  p.plan_slug,
  p.plan_name,
  p.billing_cycle,
  p.region_code,
  p.currency,
  p.price_cents,
  p.features,
  p.source_label,
  p.source_url,
  p.supports_direct_checkout
from plan_seed p
join public.subscription_services s on s.slug = p.service_slug
on conflict (service_id, plan_slug, region_code, billing_cycle) do nothing;
