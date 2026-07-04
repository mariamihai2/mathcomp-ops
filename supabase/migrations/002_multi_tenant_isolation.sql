-- Migration: multi-tenant data isolation.
--
-- Run this if you already deployed before multi-competition support
-- existed. It upgrades your existing database in place — nothing is
-- deleted, and your existing competition/students/judges/etc. are kept
-- and automatically assigned to whichever organizer account runs this
-- migration.
--
-- IMPORTANT: run this while signed in to Supabase, and replace
-- 'YOUR_EMAIL_HERE' below with the email of the organizer account that
-- should own your existing competition data (the one you use to sign in
-- at /admin/login).
--
-- Safe to run more than once.

-- 1. New tables and columns.
create table if not exists competition_organizers (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (competition_id, user_id)
);

alter table competitions add column if not exists slug text;

alter table scores add column if not exists competition_id uuid references competitions(id) on delete cascade;

-- 2. Backfill: if you have existing competitions without a slug, or
-- existing scores without a competition_id, fill those in now.
update competitions
set slug = lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g')) || '-' || substr(id::text, 1, 8)
where slug is null;

update scores s
set competition_id = p.competition_id
from problems p
where s.problem_id = p.id and s.competition_id is null;

-- Existing students/judges/problems/problem_sets from before multi-tenant
-- support also have a null competition_id. Assign them all to whichever
-- competition already exists — this assumes you had exactly one
-- competition before this migration (true for any single-competition
-- deployment). If you somehow have more than one competition already and
-- need different rows assigned to different ones, do that manually before
-- continuing instead of running this block.
update students set competition_id = (select id from competitions order by created_at asc limit 1)
where competition_id is null;
update judges set competition_id = (select id from competitions order by created_at asc limit 1)
where competition_id is null;
update problems set competition_id = (select id from competitions order by created_at asc limit 1)
where competition_id is null;
update problem_sets set competition_id = (select id from competitions order by created_at asc limit 1)
where competition_id is null;

-- 3. Make the new columns required now that they're backfilled.
alter table competitions alter column slug set not null;
do $$ begin
  if not exists (
    select 1 from pg_constraint where conname = 'competitions_slug_key'
  ) then
    alter table competitions add constraint competitions_slug_key unique (slug);
  end if;
end $$;

alter table students alter column competition_id set not null;
alter table judges alter column competition_id set not null;
alter table problems alter column competition_id set not null;
alter table problem_sets alter column competition_id set not null;
alter table scores alter column competition_id set not null;

-- 4. Assign yourself as organizer of every existing competition, so you
-- don't lose access to data you already created. Replace the email below.
insert into competition_organizers (competition_id, user_id)
select c.id, u.id
from competitions c
cross join auth.users u
where u.email = 'YOUR_EMAIL_HERE'
on conflict (competition_id, user_id) do nothing;

-- 5. Functions (same as in schema.sql).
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

-- 6. RLS policies — replaces the "any authenticated user" policies from
-- the previous security update with ones scoped to competition_organizers.
alter table competition_organizers enable row level security;

drop policy if exists "organizers full access" on competitions;
drop policy if exists "public can view competitions" on competitions;
drop policy if exists "organizers can update their competition" on competitions;
drop policy if exists "organizers can delete their competition" on competitions;
drop policy if exists "members can view their own memberships" on competition_organizers;
drop policy if exists "public can register" on students;
drop policy if exists "organizers can view students" on students;
drop policy if exists "organizers can edit students" on students;
drop policy if exists "organizers can delete students" on students;
drop policy if exists "organizers full access" on judges;
drop policy if exists "organizers full access" on problems;
drop policy if exists "organizers full access" on problem_sets;
drop policy if exists "organizers full access" on scores;

create policy "public can view competitions" on competitions
  for select using (true);
create policy "organizers can update their competition" on competitions
  for update using (is_organizer_of(id));
create policy "organizers can delete their competition" on competitions
  for delete using (is_organizer_of(id));

create policy "members can view their own memberships" on competition_organizers
  for select using (user_id = auth.uid() or is_organizer_of(competition_id));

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

-- 7. Storage: problem-set PDFs now need a competition_id as the first
-- folder segment in their upload path. Existing uploaded files won't be
-- reorganized automatically — re-upload them via /admin/{competitionId}/problems
-- after this migration if you have any.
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
