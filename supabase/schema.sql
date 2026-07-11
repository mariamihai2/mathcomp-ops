-- Run this in the Supabase SQL editor (or via `supabase db push`) to set up
-- the schema from scratch. If you already have a deployment from before
-- multi-tenant support, use supabase/migrations/002_multi_tenant_isolation.sql
-- instead — it upgrades an existing database without losing data.

create table if not exists competitions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  season text, -- e.g. "Fall 2026"
  slug text not null unique, -- used in the public registration URL: /register/{slug}
  created_at timestamptz not null default now()
);

-- Membership table: which authenticated users (organizers) can manage
-- which competition. This is the source of truth for data isolation —
-- every other table's RLS policy checks membership here.
create table if not exists competition_organizers (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (competition_id, user_id)
);

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions(id) on delete cascade,
  full_name text not null,
  school text not null,
  grade text not null,
  division text not null, -- "Junior", "Intermediate", or "Senior"
  team_name text, -- null if competing individually
  email text,
  created_at timestamptz not null default now()
);

create table if not exists judges (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions(id) on delete cascade,
  full_name text not null,
  school_affiliation text, -- used for conflict-of-interest checks
  email text,
  created_at timestamptz not null default now()
);

create table if not exists problems (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions(id) on delete cascade,
  division text not null,
  round text not null, -- e.g. "Round 1"
  problem_number int not null,
  max_score int not null default 7,
  answer_key text -- null for proof-based problems
);

-- Reference to an uploaded problem set PDF (the document itself, separate
-- from the individual gradable `problems` rows above).
create table if not exists problem_sets (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions(id) on delete cascade,
  division text not null,
  round text not null,
  file_url text not null,
  file_name text not null,
  uploaded_at timestamptz not null default now()
);

create table if not exists scores (
  id uuid primary key default gen_random_uuid(),
  student_id uuid references students(id) on delete cascade,
  problem_id uuid references problems(id) on delete cascade,
  judge_id uuid references judges(id) on delete set null,
  competition_id uuid not null references competitions(id) on delete cascade,
  score numeric not null,
  comment text,
  created_at timestamptz not null default now(),
  unique (student_id, problem_id)
);

create table if not exists certificate_templates (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions(id) on delete cascade,
  division text, -- null = competition-wide default; non-null for per-division overrides
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create unique index if not exists certificate_templates_competition_default
  on certificate_templates (competition_id)
  where division is null;

create unique index if not exists certificate_templates_competition_division
  on certificate_templates (competition_id, division)
  where division is not null;

-- Conflict-of-interest helper: flags true if a judge shares a school
-- affiliation with a student they'd be grading. Enforce this check in the
-- app layer when assigning judges to problems/students, using this view
-- as the source of truth.
create or replace view judge_conflicts as
select
  j.id as judge_id,
  s.id as student_id,
  j.school_affiliation = s.school as is_conflict
from judges j
cross join students s
where j.competition_id = s.competition_id;

-- ---------------------------------------------------------------------
-- Multi-tenant isolation
-- ---------------------------------------------------------------------
-- Model:
--   - `students` INSERT (registration) stays open to the public — anyone
--     with a competition's registration link can register, no account
--     needed.
--   - `competitions` is readable by anyone (needed so the public
--     registration page can look up a competition by its slug), but only
--     organizers of that specific competition can update/delete it or
--     manage anything inside it.
--   - Every other table (and every other action) is scoped to
--     `competition_id`, checked against `competition_organizers`. An
--     organizer of Competition A can never see Competition B's students,
--     judges, problems, or scores — even though they share one database.
--
-- `is_organizer_of` is `security definer`, meaning it runs with elevated
-- privileges and bypasses RLS on `competition_organizers` itself. This is
-- required to avoid infinite recursion (a policy on
-- `competition_organizers` that queries `competition_organizers` would
-- otherwise call itself).
create or replace function is_organizer_of(comp_id uuid)
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from competition_organizers
    where competition_id = comp_id and user_id = auth.uid()
  );
$$;

-- Creates a competition and makes the calling user its first organizer,
-- atomically. This is the only way competitions get created — there's no
-- direct INSERT policy on `competitions`, so this function (also security
-- definer) is the sole entry point, which guarantees every competition
-- always has at least one organizer from the moment it exists.
create or replace function create_competition(comp_name text, comp_season text, comp_slug text)
returns competitions
language plpgsql
security definer
as $$
declare
  new_comp competitions;
begin
  if auth.uid() is null then
    raise exception 'Must be signed in to create a competition';
  end if;

  insert into competitions (name, season, slug)
  values (comp_name, comp_season, comp_slug)
  returning * into new_comp;

  insert into competition_organizers (competition_id, user_id)
  values (new_comp.id, auth.uid());

  return new_comp;
end;
$$;

alter table competitions enable row level security;
alter table competition_organizers enable row level security;
alter table students enable row level security;
alter table judges enable row level security;
alter table problems enable row level security;
alter table problem_sets enable row level security;
alter table scores enable row level security;
alter table certificate_templates enable row level security;

-- Drop old/previous policies by name so this file is safe to re-run.
drop policy if exists "allow all v1" on competitions;
drop policy if exists "allow all v1" on students;
drop policy if exists "allow all v1" on judges;
drop policy if exists "allow all v1" on problems;
drop policy if exists "allow all v1" on problem_sets;
drop policy if exists "allow all v1" on scores;
drop policy if exists "organizers full access" on competitions;
drop policy if exists "public can register" on students;
drop policy if exists "organizers can view students" on students;
drop policy if exists "organizers can edit students" on students;
drop policy if exists "organizers can delete students" on students;
drop policy if exists "organizers full access" on judges;
drop policy if exists "organizers full access" on problems;
drop policy if exists "organizers full access" on problem_sets;
drop policy if exists "organizers full access" on scores;
drop policy if exists "organizers full access" on certificate_templates;
drop policy if exists "public can view competitions" on competitions;
drop policy if exists "organizers can update their competition" on competitions;
drop policy if exists "organizers can delete their competition" on competitions;
drop policy if exists "members can view their own memberships" on competition_organizers;

-- competitions: anyone can read (needed for public /register/{slug} lookup);
-- only organizers of that specific competition can update/delete it.
create policy "public can view competitions" on competitions
  for select using (true);
create policy "organizers can update their competition" on competitions
  for update using (is_organizer_of(id));
create policy "organizers can delete their competition" on competitions
  for delete using (is_organizer_of(id));

-- competition_organizers: a user can see their own memberships (used to
-- build the "My Competitions" list), and organizers of a competition can
-- see fellow organizers of that same competition.
create policy "members can view their own memberships" on competition_organizers
  for select using (user_id = auth.uid() or is_organizer_of(competition_id));

-- students: public can INSERT (register) against any real competition_id;
-- only organizers of that competition can read/edit/delete.
create policy "public can register" on students
  for insert with check (
    exists (select 1 from competitions c where c.id = competition_id)
  );
create policy "organizers can view students" on students
  for select using (is_organizer_of(competition_id));
create policy "organizers can edit students" on students
  for update using (is_organizer_of(competition_id));
create policy "organizers can delete students" on students
  for delete using (is_organizer_of(competition_id));

-- judges, problems, problem_sets, scores: scoped to organizers of that
-- specific competition_id — this is the actual data isolation boundary.
create policy "organizers full access" on judges
  for all using (is_organizer_of(competition_id))
  with check (is_organizer_of(competition_id));
create policy "organizers full access" on problems
  for all using (is_organizer_of(competition_id))
  with check (is_organizer_of(competition_id));
create policy "organizers full access" on problem_sets
  for all using (is_organizer_of(competition_id))
  with check (is_organizer_of(competition_id));
create policy "organizers full access" on scores
  for all using (is_organizer_of(competition_id))
  with check (is_organizer_of(competition_id));
create policy "organizers full access" on certificate_templates
  for all using (is_organizer_of(competition_id))
  with check (is_organizer_of(competition_id));

-- Storage bucket for uploaded problem set PDFs. Files are stored under a
-- path like `{competitionId}/{division}/{round}/{filename}`, and the
-- upload policy checks organizer membership against that first path
-- segment — so one organizer can't upload into another competition's
-- folder even though they share one bucket.
insert into storage.buckets (id, name, public)
values ('problem-sets', 'problem-sets', true)
on conflict (id) do nothing;

drop policy if exists "allow all v1 read" on storage.objects;
drop policy if exists "allow all v1 write" on storage.objects;
drop policy if exists "public read problem sets" on storage.objects;
drop policy if exists "organizers upload problem sets" on storage.objects;

create policy "public read problem sets" on storage.objects
  for select using (bucket_id = 'problem-sets');
create policy "organizers upload problem sets" on storage.objects
  for insert with check (
    bucket_id = 'problem-sets'
    and is_organizer_of((storage.foldername(name))[1]::uuid)
  );

-- Storage bucket for certificate images (logo, signature, background).
insert into storage.buckets (id, name, public)
values ('certificate-assets', 'certificate-assets', true)
on conflict (id) do nothing;

drop policy if exists "public read certificate assets" on storage.objects;
drop policy if exists "organizers upload certificate assets" on storage.objects;

create policy "public read certificate assets" on storage.objects
  for select using (bucket_id = 'certificate-assets');
create policy "organizers upload certificate assets" on storage.objects
  for insert with check (
    bucket_id = 'certificate-assets'
    and is_organizer_of((storage.foldername(name))[1]::uuid)
  );

-- Two-factor authentication enforcement.
--
-- The app redirects organizers to a TOTP step-up screen when 2FA is
-- enrolled but not yet verified for the current session — but that's a UI
-- convenience, not real enforcement, since a valid-but-aal1 session token
-- could still be used to call the Supabase API directly and skip the
-- redirect. These restrictive policies close that gap at the database
-- level: they're ANDed with the policies above, so an organizer must pass
-- the existing membership checks AND (be at aal2, if they've enrolled
-- 2FA). Accounts without 2FA enrolled are unaffected.
create or replace function public.mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    coalesce((select auth.jwt() ->> 'aal'), 'aal1') = 'aal2'
    or not exists (
      select 1 from auth.mfa_factors
      where user_id = auth.uid() and status = 'verified'
    );
$$;

drop policy if exists "require mfa if enrolled" on competitions;
drop policy if exists "require mfa if enrolled" on competition_organizers;
drop policy if exists "require mfa if enrolled select" on students;
drop policy if exists "require mfa if enrolled update" on students;
drop policy if exists "require mfa if enrolled delete" on students;
drop policy if exists "require mfa if enrolled" on judges;
drop policy if exists "require mfa if enrolled" on problems;
drop policy if exists "require mfa if enrolled" on problem_sets;
drop policy if exists "require mfa if enrolled" on scores;
drop policy if exists "require mfa if enrolled" on certificate_templates;

create policy "require mfa if enrolled" on competitions
  as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());
create policy "require mfa if enrolled" on competition_organizers
  as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());
create policy "require mfa if enrolled select" on students
  as restrictive for select to authenticated
  using (public.mfa_satisfied());
create policy "require mfa if enrolled update" on students
  as restrictive for update to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());
create policy "require mfa if enrolled delete" on students
  as restrictive for delete to authenticated
  using (public.mfa_satisfied());
create policy "require mfa if enrolled" on judges
  as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());
create policy "require mfa if enrolled" on problems
  as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());
create policy "require mfa if enrolled" on problem_sets
  as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());
create policy "require mfa if enrolled" on scores
  as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());
create policy "require mfa if enrolled" on certificate_templates
  as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());
