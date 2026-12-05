-- 0012_rls_initplan_and_fk_indexes.sql
-- Optimize all 60 RLS policies using `(select auth.uid())` initplan caching
-- and add covering indexes for all 7 unindexed foreign keys flagged by Supabase Advisor.

-- 1. Covering indexes for foreign keys
create index if not exists price_history_subscription_id_idx
  on public.price_history (subscription_id);

create index if not exists price_history_user_id_idx
  on public.price_history (user_id);

create index if not exists renewal_alerts_subscription_id_idx
  on public.renewal_alerts (subscription_id);

create index if not exists renewal_records_subscription_id_idx
  on public.renewal_records (subscription_id);

create index if not exists subscription_health_scores_subscription_id_idx
  on public.subscription_health_scores (subscription_id);

create index if not exists subscription_price_history_subscription_id_idx
  on public.subscription_price_history (subscription_id);

create index if not exists subscription_usage_subscription_id_idx
  on public.subscription_usage (subscription_id);

-- 2. Rewrite RLS policies with `(select auth.uid())` so Postgres evaluates once per query

-- profiles
drop policy if exists "profiles_select_own" on public.profiles;
drop policy if exists "profiles_insert_own" on public.profiles;
drop policy if exists "profiles_update_own" on public.profiles;
drop policy if exists "profiles_delete_own" on public.profiles;

create policy "profiles_select_own"
  on public.profiles for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles_insert_own"
  on public.profiles for insert to authenticated
  with check ((select auth.uid()) = id);

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy "profiles_delete_own"
  on public.profiles for delete to authenticated
  using ((select auth.uid()) = id);

-- user_preferences
drop policy if exists "user_preferences_select_own" on public.user_preferences;
drop policy if exists "user_preferences_insert_own" on public.user_preferences;
drop policy if exists "user_preferences_update_own" on public.user_preferences;
drop policy if exists "user_preferences_delete_own" on public.user_preferences;

create policy "user_preferences_select_own"
  on public.user_preferences for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "user_preferences_insert_own"
  on public.user_preferences for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "user_preferences_update_own"
  on public.user_preferences for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "user_preferences_delete_own"
  on public.user_preferences for delete to authenticated
  using ((select auth.uid()) = user_id);

-- notification_preferences
drop policy if exists "notification_preferences_select_own" on public.notification_preferences;
drop policy if exists "notification_preferences_insert_own" on public.notification_preferences;
drop policy if exists "notification_preferences_update_own" on public.notification_preferences;
drop policy if exists "notification_preferences_delete_own" on public.notification_preferences;

create policy "notification_preferences_select_own"
  on public.notification_preferences for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "notification_preferences_insert_own"
  on public.notification_preferences for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "notification_preferences_update_own"
  on public.notification_preferences for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "notification_preferences_delete_own"
  on public.notification_preferences for delete to authenticated
  using ((select auth.uid()) = user_id);

-- subscriptions
drop policy if exists "subscriptions_select_own" on public.subscriptions;
drop policy if exists "subscriptions_insert_own" on public.subscriptions;
drop policy if exists "subscriptions_update_own" on public.subscriptions;
drop policy if exists "subscriptions_delete_own" on public.subscriptions;

create policy "subscriptions_select_own"
  on public.subscriptions for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "subscriptions_insert_own"
  on public.subscriptions for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "subscriptions_update_own"
  on public.subscriptions for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "subscriptions_delete_own"
  on public.subscriptions for delete to authenticated
  using ((select auth.uid()) = user_id);

-- subscription_usage
drop policy if exists "subscription_usage_select_own" on public.subscription_usage;
drop policy if exists "subscription_usage_insert_own" on public.subscription_usage;
drop policy if exists "subscription_usage_update_own" on public.subscription_usage;
drop policy if exists "subscription_usage_delete_own" on public.subscription_usage;

create policy "subscription_usage_select_own"
  on public.subscription_usage for select to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "subscription_usage_insert_own"
  on public.subscription_usage for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "subscription_usage_update_own"
  on public.subscription_usage for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "subscription_usage_delete_own"
  on public.subscription_usage for delete to authenticated
  using ((select auth.uid()) = user_id);

-- subscription_health_scores
drop policy if exists "health_scores_select_own" on public.subscription_health_scores;
drop policy if exists "health_scores_insert_own" on public.subscription_health_scores;
drop policy if exists "health_scores_update_own" on public.subscription_health_scores;
drop policy if exists "health_scores_delete_own" on public.subscription_health_scores;

create policy "health_scores_select_own"
  on public.subscription_health_scores for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "health_scores_insert_own"
  on public.subscription_health_scores for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "health_scores_update_own"
  on public.subscription_health_scores for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "health_scores_delete_own"
  on public.subscription_health_scores for delete to authenticated
  using ((select auth.uid()) = user_id);

-- subscription_price_history
drop policy if exists "sub_price_history_select_own" on public.subscription_price_history;
drop policy if exists "sub_price_history_insert_own" on public.subscription_price_history;
drop policy if exists "sub_price_history_update_own" on public.subscription_price_history;
drop policy if exists "sub_price_history_delete_own" on public.subscription_price_history;

create policy "sub_price_history_select_own"
  on public.subscription_price_history for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "sub_price_history_insert_own"
  on public.subscription_price_history for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "sub_price_history_update_own"
  on public.subscription_price_history for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "sub_price_history_delete_own"
  on public.subscription_price_history for delete to authenticated
  using ((select auth.uid()) = user_id);

-- price_history
drop policy if exists "price_history_select_own" on public.price_history;
drop policy if exists "price_history_insert_own" on public.price_history;
drop policy if exists "price_history_update_own" on public.price_history;
drop policy if exists "price_history_delete_own" on public.price_history;

create policy "price_history_select_own"
  on public.price_history for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "price_history_insert_own"
  on public.price_history for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "price_history_update_own"
  on public.price_history for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "price_history_delete_own"
  on public.price_history for delete to authenticated
  using ((select auth.uid()) = user_id);

-- notifications
drop policy if exists "notifications_select_own" on public.notifications;
drop policy if exists "notifications_insert_own" on public.notifications;
drop policy if exists "notifications_update_own" on public.notifications;
drop policy if exists "notifications_delete_own" on public.notifications;

create policy "notifications_select_own"
  on public.notifications for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "notifications_insert_own"
  on public.notifications for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "notifications_update_own"
  on public.notifications for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "notifications_delete_own"
  on public.notifications for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ai_conversations
drop policy if exists "ai_conversations_select_own" on public.ai_conversations;
drop policy if exists "ai_conversations_insert_own" on public.ai_conversations;
drop policy if exists "ai_conversations_update_own" on public.ai_conversations;
drop policy if exists "ai_conversations_delete_own" on public.ai_conversations;

create policy "ai_conversations_select_own"
  on public.ai_conversations for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "ai_conversations_insert_own"
  on public.ai_conversations for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "ai_conversations_update_own"
  on public.ai_conversations for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "ai_conversations_delete_own"
  on public.ai_conversations for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ai_messages
drop policy if exists "ai_messages_select_own" on public.ai_messages;
drop policy if exists "ai_messages_insert_own" on public.ai_messages;
drop policy if exists "ai_messages_update_own" on public.ai_messages;
drop policy if exists "ai_messages_delete_own" on public.ai_messages;

create policy "ai_messages_select_own"
  on public.ai_messages for select to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.user_id = (select auth.uid())
    )
  );

create policy "ai_messages_insert_own"
  on public.ai_messages for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.user_id = (select auth.uid())
    )
  );

create policy "ai_messages_update_own"
  on public.ai_messages for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.ai_conversations c
      where c.id = conversation_id and c.user_id = (select auth.uid())
    )
  );

create policy "ai_messages_delete_own"
  on public.ai_messages for delete to authenticated
  using ((select auth.uid()) = user_id);

-- savings_scenarios
drop policy if exists "savings_scenarios_select_own" on public.savings_scenarios;
drop policy if exists "savings_scenarios_insert_own" on public.savings_scenarios;
drop policy if exists "savings_scenarios_update_own" on public.savings_scenarios;
drop policy if exists "savings_scenarios_delete_own" on public.savings_scenarios;

create policy "savings_scenarios_select_own"
  on public.savings_scenarios for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "savings_scenarios_insert_own"
  on public.savings_scenarios for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "savings_scenarios_update_own"
  on public.savings_scenarios for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "savings_scenarios_delete_own"
  on public.savings_scenarios for delete to authenticated
  using ((select auth.uid()) = user_id);

-- renewal_records
drop policy if exists "renewal_records_select_own" on public.renewal_records;
drop policy if exists "renewal_records_insert_own" on public.renewal_records;
drop policy if exists "renewal_records_update_own" on public.renewal_records;
drop policy if exists "renewal_records_delete_own" on public.renewal_records;

create policy "renewal_records_select_own"
  on public.renewal_records for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "renewal_records_insert_own"
  on public.renewal_records for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "renewal_records_update_own"
  on public.renewal_records for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "renewal_records_delete_own"
  on public.renewal_records for delete to authenticated
  using ((select auth.uid()) = user_id);

-- renewal_alerts
drop policy if exists "renewal_alerts_select_own" on public.renewal_alerts;
drop policy if exists "renewal_alerts_insert_own" on public.renewal_alerts;
drop policy if exists "renewal_alerts_update_own" on public.renewal_alerts;
drop policy if exists "renewal_alerts_delete_own" on public.renewal_alerts;

create policy "renewal_alerts_select_own"
  on public.renewal_alerts for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "renewal_alerts_insert_own"
  on public.renewal_alerts for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "renewal_alerts_update_own"
  on public.renewal_alerts for update to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.subscriptions s
      where s.id = subscription_id and s.user_id = (select auth.uid())
    )
  );

create policy "renewal_alerts_delete_own"
  on public.renewal_alerts for delete to authenticated
  using ((select auth.uid()) = user_id);

-- account_deletion_requests
drop policy if exists "account_deletion_requests_select_own" on public.account_deletion_requests;
drop policy if exists "account_deletion_requests_insert_own" on public.account_deletion_requests;
drop policy if exists "account_deletion_requests_update_own" on public.account_deletion_requests;
drop policy if exists "account_deletion_requests_delete_own" on public.account_deletion_requests;

create policy "account_deletion_requests_select_own"
  on public.account_deletion_requests for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "account_deletion_requests_insert_own"
  on public.account_deletion_requests for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "account_deletion_requests_update_own"
  on public.account_deletion_requests for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "account_deletion_requests_delete_own"
  on public.account_deletion_requests for delete to authenticated
  using ((select auth.uid()) = user_id);
