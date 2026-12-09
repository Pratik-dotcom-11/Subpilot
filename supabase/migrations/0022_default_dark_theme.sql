-- Subpilot Default Dark Theme Migration
-- Sets dark theme as the workspace default for new and existing users.

alter table public.user_preferences
  alter column theme set default 'dark';

update public.user_preferences
  set theme = 'dark'
  where theme = 'light';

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
  values (new.id, 'dark', 'INR')
  on conflict (user_id) do nothing;

  insert into public.notification_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;
