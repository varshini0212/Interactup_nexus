-- database/member3-schema.sql
-- Member 3: Speaker Booth + Connect Circles + Campus Chapters + Builder Applications
-- Run this AFTER Member 1's schema.sql, in Supabase Dashboard > SQL Editor > New query > Run.
-- Uses auth.users (same as Member 1). Does NOT create another profiles table.

-- ---------------------------------------------------------------
-- 1) Speaker sessions: one row per completed 30-second round
--    No feedback score columns on purpose: scores are stored only
--    once a real speech evaluation exists.
-- ---------------------------------------------------------------
create table if not exists public.speaker_sessions (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  topic            text not null,
  duration_seconds integer not null,
  created_at       timestamptz not null default now(),
  constraint speaker_sessions_topic_length check (char_length(topic) between 1 and 300),
  constraint speaker_sessions_duration_range check (duration_seconds between 1 and 30)
);

create index if not exists speaker_sessions_user_created_idx
  on public.speaker_sessions (user_id, created_at desc);

-- ---------------------------------------------------------------
-- 2) Circles: the list shown to everyone
-- ---------------------------------------------------------------
create table if not exists public.circles (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text not null,
  created_at  timestamptz not null default now(),
  constraint circles_name_length check (char_length(name) between 1 and 120),
  constraint circles_description_length check (char_length(description) between 1 and 300)
);

-- ---------------------------------------------------------------
-- 3) Circle memberships: one row per user per circle
-- ---------------------------------------------------------------
create table if not exists public.circle_members (
  id         uuid primary key default gen_random_uuid(),
  circle_id  uuid not null references public.circles (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  joined_at  timestamptz not null default now(),
  constraint circle_members_no_duplicates unique (circle_id, user_id)
);

create index if not exists circle_members_user_idx on public.circle_members (user_id);

-- ---------------------------------------------------------------
-- 4) Campus chapter applications
-- ---------------------------------------------------------------
create table if not exists public.chapter_applications (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users (id) on delete cascade,
  full_name           text not null,
  email               text not null,
  college_name        text not null,
  application_details text not null,
  status              text not null default 'submitted',
  created_at          timestamptz not null default now(),
  constraint chapter_full_name_length check (char_length(full_name) between 1 and 80),
  constraint chapter_email_format check (email like '%_@_%' and char_length(email) <= 320),
  constraint chapter_college_length check (char_length(college_name) between 1 and 120),
  constraint chapter_details_length check (char_length(application_details) between 1 and 1000),
  constraint chapter_status_valid check (status in ('submitted', 'under_review', 'approved', 'rejected'))
);

create index if not exists chapter_applications_user_idx on public.chapter_applications (user_id);

-- ---------------------------------------------------------------
-- 5) Builder applications (Founder Circles, Pitch Practice)
--    One application per user per program prevents duplicates.
-- ---------------------------------------------------------------
create table if not exists public.builder_applications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  program    text not null,
  status     text not null default 'submitted',
  created_at timestamptz not null default now(),
  constraint builder_program_valid check (program in ('Founder Circles', 'Pitch Practice')),
  constraint builder_status_valid check (status in ('submitted', 'under_review', 'approved', 'rejected')),
  constraint builder_one_application_per_program unique (user_id, program)
);

-- ---------------------------------------------------------------
-- 6) Seed the circles shown on the website (content taken from the page)
-- ---------------------------------------------------------------
insert into public.circles (name, description) values
  ('Peer Support Circle', 'Build meaningful friendships and supportive networks with people who share your curiosity.'),
  ('Professional Communities', 'Connect with people in your industry and career path.'),
  ('Monthly International Meets', 'Meet members from across countries and disciplines every month.'),
  ('Mentor-led Cohorts', 'Grow together in small cohorts guided by a mentor.')
on conflict (name) do nothing;

-- ---------------------------------------------------------------
-- 7) Row Level Security
-- ---------------------------------------------------------------
alter table public.speaker_sessions     enable row level security;
alter table public.circles              enable row level security;
alter table public.circle_members       enable row level security;
alter table public.chapter_applications enable row level security;
alter table public.builder_applications enable row level security;

-- Speaker sessions: a user sees and saves only their own
drop policy if exists "Users view own speaker sessions" on public.speaker_sessions;
create policy "Users view own speaker sessions"
  on public.speaker_sessions for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users save own speaker sessions" on public.speaker_sessions;
create policy "Users save own speaker sessions"
  on public.speaker_sessions for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Circles: anyone (even logged out) can read the list. Nobody can edit it from the website.
drop policy if exists "Anyone can view circles" on public.circles;
create policy "Anyone can view circles"
  on public.circles for select to anon, authenticated
  using (true);

-- Circle memberships: a user sees, joins and leaves only their own memberships
drop policy if exists "Users view own circle memberships" on public.circle_members;
create policy "Users view own circle memberships"
  on public.circle_members for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users join circles as themselves" on public.circle_members;
create policy "Users join circles as themselves"
  on public.circle_members for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users leave own circles" on public.circle_members;
create policy "Users leave own circles"
  on public.circle_members for delete to authenticated
  using ((select auth.uid()) = user_id);

-- Chapter applications: logged-in users submit and view their own
drop policy if exists "Users view own chapter applications" on public.chapter_applications;
create policy "Users view own chapter applications"
  on public.chapter_applications for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users submit own chapter applications" on public.chapter_applications;
create policy "Users submit own chapter applications"
  on public.chapter_applications for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- Builder applications: logged-in users submit and view their own
drop policy if exists "Users view own builder applications" on public.builder_applications;
create policy "Users view own builder applications"
  on public.builder_applications for select to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users submit own builder applications" on public.builder_applications;
create policy "Users submit own builder applications"
  on public.builder_applications for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------
-- 8) Column/table privileges (defence in depth, same idea as Member 1)
-- ---------------------------------------------------------------
revoke all on public.speaker_sessions, public.circles, public.circle_members,
  public.chapter_applications, public.builder_applications from anon, authenticated;

grant select, insert on public.speaker_sessions to authenticated;
grant select on public.circles to anon, authenticated;
grant select, insert, delete on public.circle_members to authenticated;
grant select, insert on public.chapter_applications to authenticated;
grant select, insert on public.builder_applications to authenticated;
