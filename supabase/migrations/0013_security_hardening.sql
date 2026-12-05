-- 0013_security_hardening.sql
-- Security hardening from independent application security audit:
-- 1. Strip TRUNCATE/TRIGGER/REFERENCES privileges from authenticated on all public tables.
-- 2. Revoke PUBLIC/anon execute on purge_user_workspace_data() and redact deleted PII emails.
-- 3. Enforce HTTP/HTTPS-only URL checks on profiles.avatar_url and subscriptions.website_url.
-- 4. Fix timezone-accurate daily notification deduplication in enqueue_daily_subscription_reminders().

-- 1. Strict least-privilege table grants (SELECT, INSERT, UPDATE, DELETE only)
revoke all on all tables in schema public from public, anon, authenticated;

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

-- 2. Harden purge_user_workspace_data() ACLs and redact PII email on deletion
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

revoke all on function public.purge_user_workspace_data() from public, anon;
grant execute on function public.purge_user_workspace_data() to authenticated;

revoke all on function public.enforce_row_owner() from public, anon;
revoke all on function public.set_updated_at() from public, anon;

-- 3. Enforce HTTP/HTTPS scheme constraints on stored URLs at the Postgres layer
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_avatar_url_http_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_avatar_url_http_check
      check (avatar_url is null or avatar_url ~* '^https?://');
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'subscriptions_website_url_http_check'
      and conrelid = 'public.subscriptions'::regclass
  ) then
    alter table public.subscriptions
      add constraint subscriptions_website_url_http_check
      check (website_url is null or website_url ~* '^https?://');
  end if;
end $$;

-- 4. Fix timezone-accurate daily notification deduplication
create or replace function public.enqueue_daily_subscription_reminders()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  sub_rec record;
  user_today date;
  days_left integer;
  notif_title text;
  notif_body text;
begin
  for sub_rec in
    select
      s.id as subscription_id,
      s.user_id,
      s.name,
      s.amount_cents,
      s.currency,
      s.status,
      coalesce(s.trial_ends_at, s.next_billing_date) as target_date,
      s.trial_converts_to_paid,
      s.reminder_days_before,
      coalesce(p.timezone, 'Asia/Kolkata') as user_tz,
      coalesce(np.renewal_reminders_enabled, true) as renewal_enabled,
      coalesce(np.trial_reminders_enabled, true) as trial_enabled,
      coalesce(np.in_app_notifications_enabled, true) as in_app_enabled
    from public.subscriptions s
    left join public.profiles p on p.id = s.user_id
    left join public.notification_preferences np on np.user_id = s.user_id
    where s.archived_at is null
      and s.status in ('active', 'trial')
      and coalesce(np.in_app_notifications_enabled, true) = true
  loop
    begin
      user_today := (now() at time zone sub_rec.user_tz)::date;
    exception when others then
      user_today := current_date;
    end;

    days_left := (sub_rec.target_date - user_today);

    if days_left < 0 or days_left > sub_rec.reminder_days_before then
      continue;
    end if;

    if sub_rec.status = 'trial' and not sub_rec.trial_enabled then
      continue;
    end if;

    if sub_rec.status = 'active' and not sub_rec.renewal_enabled then
      continue;
    end if;

    if sub_rec.status = 'trial' then
      notif_title := format('Free trial expiring: %s', sub_rec.name);
      notif_body := case
        when days_left = 0 then format('Trial expires today (%s). Review or cancel directly with the vendor if not keeping.', sub_rec.target_date)
        else format('Trial expires in %s day(s) on %s.', days_left, sub_rec.target_date)
      end;
    else
      notif_title := format('Upcoming renewal: %s', sub_rec.name);
      notif_body := case
        when days_left = 0 then format('Scheduled to renew today for %s %.2f.', sub_rec.currency, sub_rec.amount_cents / 100.0)
        else format('Scheduled to renew in %s day(s) on %s (%s %.2f).', days_left, sub_rec.target_date, sub_rec.currency, sub_rec.amount_cents / 100.0)
      end;
    end if;

    if not exists (
      select 1
      from public.notifications n
      where n.user_id = sub_rec.user_id
        and n.title = notif_title
        and (n.created_at at time zone sub_rec.user_tz)::date = user_today
    ) then
      insert into public.notifications (user_id, title, body, category)
      values (sub_rec.user_id, notif_title, notif_body, 'renewal');
    end if;
  end loop;
end;
$$;

revoke all on function public.enqueue_daily_subscription_reminders() from public, anon, authenticated;
