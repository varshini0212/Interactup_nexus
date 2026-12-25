-- InteractUp: initiatives, projects, events. Run once in the EXISTING Supabase project.
-- Uses auth.users only; no profiles table. Fails (and rolls back) if a table name already exists.
begin;

create table public.initiatives (
  id bigint generated always as identity primary key,
  sort_order int not null unique,
  category text not null check (category in ('Soft Skills','Careers','Execution','Community')),
  title text not null unique,
  description text not null
);
create table public.initiative_members (
  initiative_id bigint not null references public.initiatives(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (initiative_id, user_id)
);
create table public.projects (
  id bigint generated always as identity primary key,
  title text not null unique,
  description text not null,
  status text not null default 'open' check (status in ('draft','open','closed')),
  created_at timestamptz not null default now()
);
create table public.project_applications (
  project_id bigint not null references public.projects(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  applied_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create table public.events (
  id bigint generated always as identity primary key,
  title text not null unique,
  description text not null,
  starts_at timestamptz not null,
  is_published boolean not null default true
);
create table public.event_registrations (
  event_id bigint not null references public.events(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  registered_at timestamptz not null default now(),
  primary key (event_id, user_id)   -- blocks duplicate registrations
);

alter table public.initiatives enable row level security;
alter table public.initiative_members enable row level security;
alter table public.projects enable row level security;
alter table public.project_applications enable row level security;
alter table public.events enable row level security;
alter table public.event_registrations enable row level security;

revoke all on public.initiatives, public.initiative_members, public.projects,
  public.project_applications, public.events, public.event_registrations from anon, authenticated;
grant select on public.initiatives, public.projects, public.events to anon, authenticated;
grant select on public.initiative_members, public.project_applications, public.event_registrations to authenticated;
-- users may send only the target id, so they cannot set status or another user_id
grant insert (initiative_id) on public.initiative_members to authenticated;
grant insert (project_id) on public.project_applications to authenticated;
grant insert (event_id) on public.event_registrations to authenticated;

create policy "read initiatives" on public.initiatives for select using (true);
create policy "read open projects" on public.projects for select using (status = 'open');
create policy "read published events" on public.events for select using (is_published);

create policy "own memberships read" on public.initiative_members for select to authenticated using (user_id = auth.uid());
create policy "own membership insert" on public.initiative_members for insert to authenticated with check (user_id = auth.uid());

create policy "own applications read" on public.project_applications for select to authenticated using (user_id = auth.uid());
create policy "apply to open project" on public.project_applications for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending'
    and exists (select 1 from public.projects p where p.id = project_id and p.status = 'open'));

create policy "own registrations read" on public.event_registrations for select to authenticated using (user_id = auth.uid());
create policy "register for upcoming event" on public.event_registrations for insert to authenticated
  with check (user_id = auth.uid()
    and exists (select 1 from public.events e where e.id = event_id and e.is_published and e.starts_at > now()));

insert into public.initiatives (sort_order, category, title, description) values
(1,'Community','Core Student Community','Learn, compete and prepare for opportunities.'),
(2,'Careers','InteractUp Professionals','Connect across industries and career paths.'),
(3,'Soft Skills','Fluency & Weekend Sessions','Improve fluency and interpersonal skills.'),
(4,'Careers','Mind Nutrients','Explore AI, finance, valuations and strategy.'),
(5,'Execution','Live Projects','Experience audits, research and corporate assignments.'),
(6,'Careers','InspireTalk','Learn from industry leaders and founders.'),
(7,'Soft Skills','Theatre Group','Develop expression, storytelling and stage presence.'),
(8,'Careers','LinkedIn Personal Branding','Strengthen your professional presence.'),
(9,'Execution','Blueprint Syndicate','Design and test business ideas.'),
(10,'Execution','Start-Up Group','Explore startup ecosystems and pitching opportunities.'),
(11,'Community','Connect Circle','Build meaningful friendships and supportive networks.'),
(12,'Community','InteractUp Social','Participate in grassroots social initiatives.'),
(13,'Community','InteractUp International','Connect through global youth conferences.');

insert into public.projects (title, description) values
('Mystery Audit','Evaluate customer experiences.'),
('Fixed Asset Audit','Verify and reconcile physical assets.'),
('Stock Audit','Support inventory verification.'),
('Market & Youth Research','Gather consumer insights.'),
('Campus Activation','Drive outreach and awareness.'),
('Corporate Collaborations','Participate in competitions and collaborative projects.');

-- Titles/descriptions come from the page. The DATES ARE PLACEHOLDERS: set real ones.
insert into public.events (title, description, starts_at) values
('Public Speaking Showcases','Open stage rounds with peer & mentor feedback.', now() + interval '14 days'),
('Impromptu & Extempore','Think on your feet in timed speaking challenges.', now() + interval '21 days'),
('Structured Debates','Sharpen critical thinking and persuasive argument.', now() + interval '28 days'),
('Community Events','Explore Event Gallery & live announcements.', now() + interval '35 days');

commit;
