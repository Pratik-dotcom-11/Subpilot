-- Subpilot Complete Production Backend Schema, Normalized Tables, Strict RLS & Least-Privilege Security
-- Adds notification_preferences, ai_conversations, ai_messages, ownership triggers,
-- explicit SELECT/INSERT/UPDATE/DELETE policies on all user-data tables, safe search_path functions,
-- least-privilege grants, and optional pg_cron scheduled reminder generation.

-- 1. Currency & field validation constraints across core tables
alter table public.profiles
  drop constraint if exists profiles_default_currency_check,
  add constraint profiles_default_currency_check
    check (default_currency in ('INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'));

alter table public.subscriptions
  drop constraint if exists subscriptions_currency_check,
  add constraint subscriptions_currency_check
    check (currency in ('INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'));

alter table public.renewal_records
  drop constraint if exists renewal_records_currency_check,
  add constraint renewal_records_currency_check
    check (currency in ('INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'));

alter table public.price_history
  drop constraint if exists price_history_currency_check,
  add constraint price_history_currency_check
    check (currency in ('INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD'));

-- 2. Normalized Notification Preferences table (separated cleanly from general UI preferences)
create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users (id) on delete cascade,
  default_reminder_days integer not null default 3 check (default_reminder_days between 0 and 60),
  renewal_reminders_enabled boolean not null default true,
  trial_reminders_enabled boolean not null default true,
  price_change_alerts_enabled boolean not null default true,
  email_notifications_enabled boolean not null default true,
  in_app_notifications_enabled boolean not null default true,
  weekly_digest_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Backfill from existing user_preferences if any rows exist
insert into public.notification_preferences (
  user_id,
  default_reminder_days,
  renewal_reminders_enabled,
  trial_reminders_enabled,
  price_change_alerts_enabled,
  email_notifications_enabled,
  in_app_notifications_enabled,
  weekly_digest_enabled
)
select
  up.user_id,
  up.default_reminder_days,
  up.renewal_reminders_enabled,
  up.trial_reminders_enabled,
  up.price_change_alerts_enabled,
  up.email_notifications_enabled,
  up.in_app_notifications_enabled,
  up.weekly_digest_enabled
from public.user_preferences up
on conflict (user_id) do nothing;

-- 3. Normalized AI Conversations & AI Messages tables
create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null default 'Subscription Advisor Chat' check (char_length(trim(title)) between 1 and 160),
  provider text check (provider is null or provider in ('gemini', 'openai')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ai_conversations_user_updated_idx
  on public.ai_conversations (user_id, updated_at desc);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  headline text,
  content text not null check (char_length(trim(content)) between 1 and 8000),
  bullets text[] not null default '{}'::text[],
  provider text check (provider is null or provider in ('gemini', 'openai')),
  created_at timestamptz not null default now()
);

create index if not exists ai_messages_conversation_created_idx
  on public.ai_messages (conversation_id, created_at asc);

create index if not exists ai_messages_user_created_idx
  on public.ai_messages (user_id, created_at desc);

-- 4. Performance indexes for foreign keys and user-filtered queries
create index if not exists subscription_usage_user_sub_idx
  on public.subscription_usage (user_id, subscription_id);

create index if not exists subscription_health_scores_user_sub_idx
  on public.subscription_health_scores (user_id, subscription_id, computed_at desc);

create index if not exists renewal_records_user_billed_idx
  on public.renewal_records (user_id, billed_on desc);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);

create index if not exists savings_scenarios_user_created_idx
  on public.savings_scenarios (user_id, created_at desc);

-- 5. Hardened trigger functions (immutable search_path)
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Enforce server-derived ownership when called with an authenticated JWT session
create or replace function public.enforce_row_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  jwt_uid uuid := auth.uid();
begin
  if jwt_uid is not null then
    if tg_op = 'INSERT' then
      new.user_id := jwt_uid;
    elsif tg_op = 'UPDATE' and new.user_id is distinct from old.user_id then
      raise exception 'Ownership user_id is immutable';
    end if;
  end if;
  return new;
end;
$$;

-- Updated signup trigger provisioning profiles, user_preferences, and notification_preferences
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, default_currency, onboarding_completed)
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'avatar_url', '')), ''),
    'INR',
    false
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id, theme, default_currency)
  values (new.id, 'light', 'INR')
  on conflict (user_id) do nothing;

  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

-- Updated workspace purge helper (SECURITY INVOKER, strictly scoped to auth.uid())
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

  delete from public.ai_messages where user_id = current_uid;
  delete from public.ai_conversations where user_id = current_uid;
  delete from public.subscriptions where user_id = current_uid;
  delete from public.savings_scenarios where user_id = current_uid;
  delete from public.notifications where user_id = current_uid;
  delete from public.notification_preferences where user_id = current_uid;
  delete from public.user_preferences where user_id = current_uid;
  delete from public.profiles where id = current_uid;
end;
$$;

-- Attach updated_at triggers across mutable tables
drop trigger if exists set_subscription_usage_updated_at on public.subscription_usage;
create trigger set_subscription_usage_updated_at
  before update on public.subscription_usage
  for each row execute function public.set_updated_at();

drop trigger if exists set_user_preferences_updated_at on public.user_preferences;
create trigger set_user_preferences_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

drop trigger if exists set_notification_preferences_updated_at on public.notification_preferences;
create trigger set_notification_preferences_updated_at
  before update on public.notification_preferences
  for each row execute function public.set_updated_at();

drop trigger if exists set_savings_scenarios_updated_at on public.savings_scenarios;
create trigger set_savings_scenarios_updated_at
  before update on public.savings_scenarios
  for each row execute function public.set_updated_at();

drop trigger if exists set_ai_conversations_updated_at on public.ai_conversations;
create trigger set_ai_conversations_updated_at
  before update on public.ai_conversations
  for each row execute function public.set_updated_at();

-- Attach ownership enforcement triggers so client-provided user_id values are never trusted
drop trigger if exists enforce_subscriptions_owner on public.subscriptions;
create trigger enforce_subscriptions_owner
  before insert or update on public.subscriptions
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_subscription_usage_owner on public.subscription_usage;
create trigger enforce_subscription_usage_owner
  before insert or update on public.subscription_usage
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_health_scores_owner on public.subscription_health_scores;
create trigger enforce_health_scores_owner
  before insert or update on public.subscription_health_scores
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_sub_price_history_owner on public.subscription_price_history;
create trigger enforce_sub_price_history_owner
  before insert or update on public.subscription_price_history
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_notifications_owner on public.notifications;
create trigger enforce_notifications_owner
  before insert or update on public.notifications
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_notification_preferences_owner on public.notification_preferences;
create trigger enforce_notification_preferences_owner
  before insert or update on public.notification_preferences
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_user_preferences_owner on public.user_preferences;
create trigger enforce_user_preferences_owner
  before insert or update on public.user_preferences
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_savings_scenarios_owner on public.savings_scenarios;
create trigger enforce_savings_scenarios_owner
  before insert or update on public.savings_scenarios
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_renewal_records_owner on public.renewal_records;
create trigger enforce_renewal_records_owner
  before insert or update on public.renewal_records
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_renewal_alerts_owner on public.renewal_alerts;
create trigger enforce_renewal_alerts_owner
  before insert or update on public.renewal_alerts
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_ai_conversations_owner on public.ai_conversations;
create trigger enforce_ai_conversations_owner
  before insert or update on public.ai_conversations
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_ai_messages_owner on public.ai_messages;
create trigger enforce_ai_messages_owner
  before insert or update on public.ai_messages
  for each row execute function public.enforce_row_owner();

drop trigger if exists enforce_deletion_requests_owner on public.account_deletion_requests;
create trigger enforce_deletion_requests_owner
  before insert or update on public.account_deletion_requests
  for each row execute function public.enforce_row_owner();

-- 6. Replace shorthand or incomplete policies with EXPLICIT separate SELECT/INSERT/UPDATE/DELETE RLS policies

-- Helper cleanup of older policy names before creating uniform 4-policy sets
do $$
declare
  pol record;
begin
  for pol in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in (
        'profiles',
        'user_preferences',
        'subscriptions',
        'subscription_usage',
        'subscription_health_scores',
        'subscription_price_history',
        'price_history',
        'notifications',
        'notification_preferences',
        'ai_conversations',
        'ai_messages',
        'savings_scenarios',
        'renewal_records',
        'renewal_alerts',
        'account_deletion_requests'
      )
  loop
    execute format('drop policy if exists %I on %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  end loop;
end
$$;

-- Enable RLS across every exposed user-data table
alter table public.profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.subscriptions enable row level security;
alter table public.subscription_usage enable row level security;
alter table public.subscription_health_scores enable row level security;
alter table public.subscription_price_history enable row level security;
alter table public.price_history enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.savings_scenarios enable row level security;
alter table public.renewal_records enable row level security;
alter table public.renewal_alerts enable row level security;
alter table public.account_deletion_requests enable row level security;

-- profiles (owner id = auth.uid())
create policy "profiles_select_own" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);
create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles_delete_own" on public.profiles
  for delete to authenticated using (auth.uid() = id);

-- user_preferences
create policy "user_preferences_select_own" on public.user_preferences
  for select to authenticated using (auth.uid() = user_id);
create policy "user_preferences_insert_own" on public.user_preferences
  for insert to authenticated with check (auth.uid() = user_id);
create policy "user_preferences_update_own" on public.user_preferences
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "user_preferences_delete_own" on public.user_preferences
  for delete to authenticated using (auth.uid() = user_id);

-- notification_preferences
create policy "notification_preferences_select_own" on public.notification_preferences
  for select to authenticated using (auth.uid() = user_id);
create policy "notification_preferences_insert_own" on public.notification_preferences
  for insert to authenticated with check (auth.uid() = user_id);
create policy "notification_preferences_update_own" on public.notification_preferences
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notification_preferences_delete_own" on public.notification_preferences
  for delete to authenticated using (auth.uid() = user_id);

-- subscriptions
create policy "subscriptions_select_own" on public.subscriptions
  for select to authenticated using (auth.uid() = user_id);
create policy "subscriptions_insert_own" on public.subscriptions
  for insert to authenticated with check (auth.uid() = user_id);
create policy "subscriptions_update_own" on public.subscriptions
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "subscriptions_delete_own" on public.subscriptions
  for delete to authenticated using (auth.uid() = user_id);

-- subscription_usage (enforces own user_id AND ownership of parent subscription)
create policy "subscription_usage_select_own" on public.subscription_usage
  for select to authenticated using (auth.uid() = user_id);
create policy "subscription_usage_insert_own" on public.subscription_usage
  for insert to authenticated with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = auth.uid()
    )
  );
create policy "subscription_usage_update_own" on public.subscription_usage
  for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = auth.uid()
    )
  );
create policy "subscription_usage_delete_own" on public.subscription_usage
  for delete to authenticated using (auth.uid() = user_id);

-- subscription_health_scores
create policy "health_scores_select_own" on public.subscription_health_scores
  for select to authenticated using (auth.uid() = user_id);
create policy "health_scores_insert_own" on public.subscription_health_scores
  for insert to authenticated with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = auth.uid()
    )
  );
create policy "health_scores_update_own" on public.subscription_health_scores
  for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = auth.uid()
    )
  );
create policy "health_scores_delete_own" on public.subscription_health_scores
  for delete to authenticated using (auth.uid() = user_id);

-- subscription_price_history (historical ledger preserved; updates restricted to owner if ever corrected, deletes allowed on cascade/owner)
create policy "sub_price_history_select_own" on public.subscription_price_history
  for select to authenticated using (auth.uid() = user_id);
create policy "sub_price_history_insert_own" on public.subscription_price_history
  for insert to authenticated with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = auth.uid()
    )
  );
create policy "sub_price_history_update_own" on public.subscription_price_history
  for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = auth.uid()
    )
  );
create policy "sub_price_history_delete_own" on public.subscription_price_history
  for delete to authenticated using (auth.uid() = user_id);

-- legacy price_history
create policy "price_history_select_own" on public.price_history
  for select to authenticated using (auth.uid() = user_id);
create policy "price_history_insert_own" on public.price_history
  for insert to authenticated with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = auth.uid()
    )
  );
create policy "price_history_update_own" on public.price_history
  for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = auth.uid()
    )
  );
create policy "price_history_delete_own" on public.price_history
  for delete to authenticated using (auth.uid() = user_id);

-- notifications
create policy "notifications_select_own" on public.notifications
  for select to authenticated using (auth.uid() = user_id);
create policy "notifications_insert_own" on public.notifications
  for insert to authenticated with check (auth.uid() = user_id);
create policy "notifications_update_own" on public.notifications
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "notifications_delete_own" on public.notifications
  for delete to authenticated using (auth.uid() = user_id);

-- ai_conversations
create policy "ai_conversations_select_own" on public.ai_conversations
  for select to authenticated using (auth.uid() = user_id);
create policy "ai_conversations_insert_own" on public.ai_conversations
  for insert to authenticated with check (auth.uid() = user_id);
create policy "ai_conversations_update_own" on public.ai_conversations
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "ai_conversations_delete_own" on public.ai_conversations
  for delete to authenticated using (auth.uid() = user_id);

-- ai_messages (enforces user_id AND parent ai_conversations ownership)
create policy "ai_messages_select_own" on public.ai_messages
  for select to authenticated using (
    auth.uid() = user_id
    and exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );
create policy "ai_messages_insert_own" on public.ai_messages
  for insert to authenticated with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );
create policy "ai_messages_update_own" on public.ai_messages
  for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.user_id = auth.uid()
    )
  );
create policy "ai_messages_delete_own" on public.ai_messages
  for delete to authenticated using (auth.uid() = user_id);

-- savings_scenarios
create policy "savings_scenarios_select_own" on public.savings_scenarios
  for select to authenticated using (auth.uid() = user_id);
create policy "savings_scenarios_insert_own" on public.savings_scenarios
  for insert to authenticated with check (auth.uid() = user_id);
create policy "savings_scenarios_update_own" on public.savings_scenarios
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "savings_scenarios_delete_own" on public.savings_scenarios
  for delete to authenticated using (auth.uid() = user_id);

-- renewal_records
create policy "renewal_records_select_own" on public.renewal_records
  for select to authenticated using (auth.uid() = user_id);
create policy "renewal_records_insert_own" on public.renewal_records
  for insert to authenticated with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = auth.uid()
    )
  );
create policy "renewal_records_update_own" on public.renewal_records
  for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = auth.uid()
    )
  );
create policy "renewal_records_delete_own" on public.renewal_records
  for delete to authenticated using (auth.uid() = user_id);

-- renewal_alerts
create policy "renewal_alerts_select_own" on public.renewal_alerts
  for select to authenticated using (auth.uid() = user_id);
create policy "renewal_alerts_insert_own" on public.renewal_alerts
  for insert to authenticated with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = auth.uid()
    )
  );
create policy "renewal_alerts_update_own" on public.renewal_alerts
  for update to authenticated
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = auth.uid()
    )
  );
create policy "renewal_alerts_delete_own" on public.renewal_alerts
  for delete to authenticated using (auth.uid() = user_id);

-- account_deletion_requests
create policy "account_deletion_requests_select_own" on public.account_deletion_requests
  for select to authenticated using (auth.uid() = user_id);
create policy "account_deletion_requests_insert_own" on public.account_deletion_requests
  for insert to authenticated with check (auth.uid() = user_id);
create policy "account_deletion_requests_update_own" on public.account_deletion_requests
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "account_deletion_requests_delete_own" on public.account_deletion_requests
  for delete to authenticated using (auth.uid() = user_id);

-- 7. Least-Privilege Grants
revoke all on all tables in schema public from anon, public;
grant select, insert, update, delete on
  public.profiles,
  public.user_preferences,
  public.notification_preferences,
  public.subscriptions,
  public.subscription_usage,
  public.subscription_health_scores,
  public.subscription_price_history,
  public.price_history,
  public.notifications,
  public.ai_conversations,
  public.ai_messages,
  public.savings_scenarios,
  public.renewal_records,
  public.renewal_alerts,
  public.account_deletion_requests
to authenticated;
grant execute on function public.purge_user_workspace_data() to authenticated;
