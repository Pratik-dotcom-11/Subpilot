-- Subpilot Auth Onboarding & Default INR Currency Migration
-- Extends profiles with onboarding state and auto-provisions profile rows on user signup.

alter table public.profiles
  alter column default_currency set default 'INR',
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists onboarding_completed_at timestamptz;

alter table public.user_preferences
  alter column default_currency set default 'INR';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, default_currency, onboarding_completed)
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), ''),
    'INR',
    false
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id, theme, default_currency)
  values (new.id, 'light', 'INR')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
