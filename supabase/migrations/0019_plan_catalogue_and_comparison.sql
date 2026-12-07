-- ==============================================================================
-- 0019_plan_catalogue_and_comparison.sql
-- Subscription Plans & Pricing Catalogue (Parts A - F):
--   1. Extend `public.service_plans` with:
--      user_id (nullable: global vs user-managed admin entries),
--      plan_description, is_active, pricing_unavailable, tier_rank, updated_at
--   2. Backfill descriptions & tier ranks + seed comprehensive multi-tier plans
--      prioritizing India (IN/INR) alongside global regions (US/GB/EU)
--   3. RLS policies + triggers for Catalogue Administration (create/edit/disable)
--   4. Update purge_user_workspace_data() cleanly
-- ==============================================================================

-- 1. Extend public.service_plans schema
alter table public.service_plans
  add column if not exists user_id uuid references auth.users(id) on delete cascade,
  add column if not exists plan_description text,
  add column if not exists is_active boolean not null default true,
  add column if not exists pricing_unavailable boolean not null default false,
  add column if not exists tier_rank integer not null default 1,
  add column if not exists updated_at timestamptz not null default now();

alter table public.service_plans drop constraint if exists service_plans_tier_rank_check;
alter table public.service_plans
  add constraint service_plans_tier_rank_check check (tier_rank >= 1);

create index if not exists service_plans_user_idx
  on public.service_plans(user_id);

drop trigger if exists enforce_service_plans_owner on public.service_plans;
create trigger enforce_service_plans_owner
  before insert or update on public.service_plans
  for each row execute function public.enforce_row_owner();

drop trigger if exists set_service_plans_updated_at on public.service_plans;
create trigger set_service_plans_updated_at
  before update on public.service_plans
  for each row execute function public.set_updated_at();

-- 2. Backfill descriptions and tier ranks across existing curated plans
update public.service_plans
set
  plan_description = coalesce(
    plan_description,
    plan_name || ' subscription billed ' || replace(billing_cycle, '_', '-') || ' (' || region_code || ').'
  ),
  tier_rank = case
    when plan_slug in ('student', 'mobile', '50gb', 'basic-100gb', 'essential', 'photography') then 1
    when plan_slug in ('basic', 'individual', 'standard-ads', 'personal', 'super', 'plus', 'pro-monthly', 'pro-monthly-us', 'standard-200gb', '200gb', 'extra') then 2
    when plan_slug in ('duo', 'standard', 'professional', 'all-apps', 'plus-2tb', 'family', 'pro-annual', 'individual-annual', 'annual') then 3
    when plan_slug in ('premium', 'premium-2tb', 'ai-premium', 'deluxe', 'ultimate', 'team') then 4
    else 2
  end;

-- 3. Seed multi-tier & India-first regional plans so every service supports rich side-by-side comparison
insert into public.service_plans (
  service_id, plan_slug, plan_name, plan_description, billing_cycle, region_code, currency,
  price_cents, features, source_label, source_url, last_verified_at, supports_direct_checkout,
  is_active, pricing_unavailable, tier_rank
)
select
  s.id, v.plan_slug, v.plan_name, v.plan_description, v.billing_cycle, v.region_code, v.currency,
  v.price_cents, v.features, v.source_label, v.source_url, date '2026-12-07',
  (s.payment_integration_status = 'direct_razorpay'), true, v.pricing_unavailable, v.tier_rank
from (
  values
    ('netflix', 'mobile', 'Mobile', 'Single-screen mobile & tablet 480p streaming in India.', 'monthly', 'IN', 'INR', 14900, array['480p SD quality', '1 phone or tablet', 'Offline downloads']::text[], 'Netflix Help Center India', 'https://help.netflix.com/en/node/24926', false, 1),
    ('netflix', 'premium', 'Premium 4K + HDR', 'Top-tier Ultra HD streaming for 4 simultaneous screens + spatial audio.', 'monthly', 'GB', 'GBP', 1799, array['4K Ultra HD + HDR', '4 simultaneous devices', 'Spatial audio']::text[], 'Netflix UK Pricing', 'https://help.netflix.com/en/node/24926', false, 4),
    ('spotify', 'individual-annual', 'Premium Individual (Annual)', '12 months prepaid ad-free Spotify music in India.', 'annual', 'IN', 'INR', 118900, array['Ad-free music', 'Offline downloads', 'Annual prepaid discount']::text[], 'Spotify India Plans', 'https://www.spotify.com/in-en/premium/', false, 2),
    ('spotify', 'duo', 'Premium Duo', 'Two Premium accounts for couples under one roof.', 'monthly', 'GB', 'GBP', 1699, array['2 Premium accounts', 'Duo Mix playlist', 'Ad-free audio']::text[], 'Spotify UK Plans', 'https://www.spotify.com/uk/premium/', false, 3),
    ('youtube-premium', 'student', 'Student Plan', 'Discounted ad-free YouTube + YouTube Music for verified students.', 'monthly', 'IN', 'INR', 8900, array['Ad-free videos', 'YouTube Music included', 'Background play']::text[], 'YouTube India Membership', 'https://www.youtube.com/premium', false, 1),
    ('hotstar', 'mobile-annual', 'Mobile (Annual)', 'Ad-supported mobile HD streaming across sports & entertainment.', 'annual', 'IN', 'INR', 49900, array['720p HD on 1 mobile device', 'Live cricket & sports', 'Disney+ & Hotstar originals']::text[], 'JioHotstar India Plans', 'https://www.hotstar.com/in/subscribe/get-started', false, 1),
    ('hotstar', 'premium-quarterly', 'Premium Ad-Free', '4K Dolby Vision ad-free streaming on up to 4 devices.', 'quarterly', 'IN', 'INR', 49900, array['4K 2160p Dolby Vision', '4 concurrent screens', 'Ad-free movies & series']::text[], 'JioHotstar India Plans', 'https://www.hotstar.com/in/subscribe/get-started', false, 3),
    ('chatgpt-plus', 'plus-in', 'ChatGPT Plus (INR)', 'Priority GPT-5 access, image generation, and voice mode localized in INR.', 'monthly', 'IN', 'INR', 199900, array['Priority model access', 'DALL-E & vision', 'Extended voice & data analysis']::text[], 'OpenAI India Store Pricing', 'https://openai.com/chatgpt/pricing/', false, 2),
    ('chatgpt-plus', 'pro-us', 'ChatGPT Pro', 'Unlimited flagship reasoning access for heavy research & engineering.', 'monthly', 'US', 'USD', 20000, array['Unlimited Pro compute', 'Deep research quotas', 'Priority capacity']::text[], 'OpenAI Pricing', 'https://openai.com/chatgpt/pricing/', false, 4),
    ('claude-pro', 'team-annual', 'Claude Team (per seat)', 'Shared team workspace with higher usage limits & admin controls.', 'annual', 'US', 'USD', 30000, array['Higher team usage caps', 'Central billing', 'Priority access']::text[], 'Anthropic Pricing', 'https://www.anthropic.com/pricing', false, 3),
    ('perplexity-pro', 'pro-annual', 'Perplexity Pro (Annual)', 'Annual billing saving over monthly Perplexity Pro.', 'annual', 'US', 'USD', 20000, array['300+ Pro searches/day', 'Multi-model selection', 'Save ~$40/yr']::text[], 'Perplexity Help Center', 'https://www.perplexity.ai/hub', false, 2),
    ('perplexity-pro', 'pro-in', 'Perplexity Pro (India)', 'Direct regional INR billing availability not listed independently on public web page.', 'monthly', 'IN', 'INR', 0, array['Billed in USD ($20/mo) on card/UPI forex unless promotional partner offer applies']::text[], 'Perplexity Pricing Policy', 'https://www.perplexity.ai/hub', true, 2),
    ('notion', 'plus-annual', 'Notion Plus (Annual)', 'Unlimited collaborative blocks & file uploads billed annually.', 'annual', 'US', 'USD', 12000, array['Unlimited blocks', '30-day page history', 'Synced databases']::text[], 'Notion Pricing', 'https://www.notion.so/pricing', false, 2),
    ('notion', 'business', 'Notion Business', 'SAML SSO, private teamspaces, and bulk PDF export.', 'monthly', 'US', 'USD', 1800, array['SAML SSO', 'Private teamspaces', '90-day page history']::text[], 'Notion Pricing', 'https://www.notion.so/pricing', false, 3),
    ('adobe-cc', 'photography', 'Creative Cloud Photography (20GB)', 'Lightroom + Photoshop desktop & iPad photography bundle in India.', 'monthly', 'IN', 'INR', 79800, array['Photoshop', 'Lightroom', '20 GB cloud storage']::text[], 'Adobe India Plans', 'https://www.adobe.com/in/creativecloud/plans.html', false, 1),
    ('adobe-cc', 'all-apps-annual', 'Creative Cloud All Apps (Annual Prepaid)', '20+ Creative Cloud desktop apps prepaid yearly in India.', 'annual', 'IN', 'INR', 1915200, array['20+ Creative Cloud apps', '100 GB cloud storage', 'Adobe Fonts & Portfolio']::text[], 'Adobe India Plans', 'https://www.adobe.com/in/creativecloud/plans.html', false, 3),
    ('canva-pro', 'pro-annual', 'Canva Pro (Annual India)', 'Annual Canva Pro subscription with Brand Kits & Magic Studio.', 'annual', 'IN', 'INR', 399900, array['Brand Kits & fonts', 'Magic Resize & AI tools', '100M+ stock assets']::text[], 'Canva India Pricing', 'https://www.canva.com/pricing/', false, 2),
    ('canva-pro', 'pro-us', 'Canva Pro (US Monthly)', 'Individual Canva Pro monthly plan in US.', 'monthly', 'US', 'USD', 1500, array['Unlimited premium templates', 'Background remover', '1 TB cloud storage']::text[], 'Canva US Pricing', 'https://www.canva.com/pricing/', false, 2),
    ('figma', 'organization', 'Figma Organization', 'Design systems analytics, branching, and org-wide libraries.', 'monthly', 'US', 'USD', 4500, array['Org design systems', 'Branching & merging', 'Centralized admin']::text[], 'Figma Pricing', 'https://www.figma.com/pricing/', false, 3),
    ('github-copilot', 'pro-annual', 'GitHub Copilot Pro (Annual)', 'Annual coding assistant with multi-model completions & chat.', 'annual', 'US', 'USD', 10000, array['IDE autocomplete & chat', 'Agent mode quotas', '2 months free annually']::text[], 'GitHub Copilot Plans', 'https://github.com/features/copilot#pricing', false, 2),
    ('apple-music', 'family', 'Family Plan (India)', 'Access for up to 6 people with personal libraries.', 'monthly', 'IN', 'INR', 14900, array['Up to 6 family members', 'Spatial Audio', 'Lossless streaming']::text[], 'Apple Music India', 'https://www.apple.com/in/apple-music/', false, 3),
    ('apple-music', 'individual-annual', 'Individual (Annual India)', 'Annual discounted individual Apple Music membership.', 'annual', 'IN', 'INR', 99900, array['Lossless & Spatial Audio', 'Offline library', 'Annual savings']::text[], 'Apple Music India', 'https://www.apple.com/in/apple-music/', false, 2),
    ('playstation-plus', 'extra', 'PlayStation Plus Extra (Monthly)', 'Includes Essential perks plus a rotating catalogue of PS4 & PS5 hits.', 'monthly', 'IN', 'INR', 74900, array['Game Catalogue library', 'Online multiplayer', 'Monthly games']::text[], 'PlayStation India', 'https://www.playstation.com/en-in/ps-plus/', false, 3),
    ('playstation-plus', 'deluxe', 'PlayStation Plus Deluxe (Annual)', 'Full PlayStation classic catalogue + game trials in India.', 'annual', 'IN', 'INR', 759900, array['Classics Catalogue', 'Game Trials', 'Full Extra & Essential tiers']::text[], 'PlayStation India', 'https://www.playstation.com/en-in/ps-plus/', false, 4),
    ('xbox-game-pass', 'pc-game-pass', 'PC Game Pass (India)', 'Dedicated Windows PC Game Pass library + EA Play.', 'monthly', 'IN', 'INR', 34900, array['PC game library', 'Day-one releases', 'EA Play membership']::text[], 'Xbox India', 'https://www.xbox.com/en-IN/xbox-game-pass', false, 1),
    ('audible', 'annual', 'Audible Annual Membership (India)', '12 audiobook credits upfront + unlimited Plus Catalogue.', 'annual', 'IN', 'INR', 199000, array['12 audiobook credits', 'Plus Catalogue access', 'Save vs monthly']::text[], 'Audible India', 'https://www.audible.in/', false, 3),
    ('coursera-plus', 'annual', 'Coursera Plus Annual', 'Annual unlimited access to 7,000+ courses & certificates.', 'annual', 'US', 'USD', 39900, array['7,000+ courses', 'Specializations & Certificates', 'Save over monthly']::text[], 'Coursera Help', 'https://www.coursera.org/courseraplus', false, 3)
) as v(service_slug, plan_slug, plan_name, plan_description, billing_cycle, region_code, currency, price_cents, features, source_label, source_url, pricing_unavailable, tier_rank)
join public.subscription_services s on s.slug = v.service_slug
on conflict (service_id, plan_slug, region_code, billing_cycle) do update
set
  plan_description = excluded.plan_description,
  price_cents = excluded.price_cents,
  pricing_unavailable = excluded.pricing_unavailable,
  tier_rank = excluded.tier_rank,
  last_verified_at = excluded.last_verified_at;

-- 4. RLS & Least-Privilege Grants for user-maintained plans + global catalog visibility
revoke all on public.service_plans from public, anon, authenticated;
grant select, insert, update, delete on public.service_plans to authenticated;

drop policy if exists "service_plans_select_authenticated" on public.service_plans;
create policy "service_plans_select_authenticated"
  on public.service_plans for select to authenticated
  using ((user_id is null) or ((select auth.uid()) = user_id));

drop policy if exists "service_plans_insert_own" on public.service_plans;
create policy "service_plans_insert_own"
  on public.service_plans for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "service_plans_update_own" on public.service_plans;
create policy "service_plans_update_own"
  on public.service_plans for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "service_plans_delete_own" on public.service_plans;
create policy "service_plans_delete_own"
  on public.service_plans for delete to authenticated
  using ((select auth.uid()) = user_id);

-- 5. Keep purge_user_workspace_data() clean for user-created plans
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
  delete from public.service_plans where user_id = v_uid;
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
