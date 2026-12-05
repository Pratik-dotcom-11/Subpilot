-- Subpilot Scheduled Daily Renewal & Free-Trial Reminder Job (Supabase pg_cron)
-- Enqueues deduplicated in-app notifications for upcoming renewals and trial expirations
-- strictly honoring each user's configured timezone and notification_preferences.

create extension if not exists pg_cron with schema extensions;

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
        and n.created_at >= user_today::timestamptz
    ) then
      insert into public.notifications (user_id, title, body, category)
      values (sub_rec.user_id, notif_title, notif_body, 'renewal');
    end if;
  end loop;
end;
$$;

revoke all on function public.enqueue_daily_subscription_reminders() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    perform cron.unschedule('subpilot-daily-reminders')
    where exists (
      select 1 from cron.job where jobname = 'subpilot-daily-reminders'
    );
    perform cron.schedule(
      'subpilot-daily-reminders',
      '15 0 * * *',
      'select public.enqueue_daily_subscription_reminders();'
    );
  end if;
end
$$;
