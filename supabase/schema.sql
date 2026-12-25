-- supabase/schema.sql
-- Run in Supabase Dashboard > SQL Editor > New query > Run.
-- Passwords are NEVER stored here: they stay in Supabase's private auth.users table.

-- 1) Profiles table: one row per auth user
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint profiles_email_length check (char_length(email) between 3 and 320),
  constraint profiles_email_format check (email like '%_@_%'),
  constraint profiles_full_name_length check (char_length(full_name) between 1 and 80)
);

-- 2) Keep updated_at current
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

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- 3) Create a profile automatically when a user registers.
--    Runs with elevated rights so it works even when email confirmation
--    means the user has no session yet.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(new.email, '@', 1)
    )
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 4) Row Level Security: a user can only see and update their own row
alter table public.profiles enable row level security;

drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

drop policy if exists "Users can update own profile" on public.profiles;
create policy "Users can update own profile"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- No insert or delete policy: users cannot create or delete profile rows directly.

-- 5) Column-level privileges (defence in depth)
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
-- Users may change only their display name, not id, email or timestamps.
grant update (full_name) on public.profiles to authenticated;
