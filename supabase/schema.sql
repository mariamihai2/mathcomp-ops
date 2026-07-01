-- Run this in the Supabase SQL editor (or via `supabase db push`) to set up
-- the schema. Tables are intentionally simple for a v1 MVP.

create table if not exists competitions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  season text, -- e.g. "Fall 2026"
  created_at timestamptz not null default now()
);

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid references competitions(id) on delete cascade,
  full_name text not null,
  school text not null,
  grade text not null,
  division text not null, -- e.g. "Junior", "Senior"
  team_name text, -- null if competing individually
  email text,
  created_at timestamptz not null default now()
);

create table if not exists judges (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid references competitions(id) on delete cascade,
  full_name text not null,
  school_affiliation text, -- used for conflict-of-interest checks
  email text,
  created_at timestamptz not null default now()
);

create table if not exists problems (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid references competitions(id) on delete cascade,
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
  competition_id uuid references competitions(id) on delete cascade,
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
  score numeric not null,
  comment text,
  created_at timestamptz not null default now(),
  unique (student_id, problem_id)
);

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

-- Row Level Security: enable and add policies once you have auth set up.
-- Left open in v1 for speed; lock down before handling a real paying
-- competition's data.
alter table competitions enable row level security;
alter table students enable row level security;
alter table judges enable row level security;
alter table problems enable row level security;
alter table problem_sets enable row level security;
alter table scores enable row level security;

create policy "allow all v1" on competitions for all using (true) with check (true);
create policy "allow all v1" on students for all using (true) with check (true);
create policy "allow all v1" on judges for all using (true) with check (true);
create policy "allow all v1" on problems for all using (true) with check (true);
create policy "allow all v1" on problem_sets for all using (true) with check (true);
create policy "allow all v1" on scores for all using (true) with check (true);

-- Storage bucket for uploaded problem set PDFs. Public read so judges/
-- students can open the file via the URL stored in problem_sets.file_url;
-- lock this down before handling sensitive material.
insert into storage.buckets (id, name, public)
values ('problem-sets', 'problem-sets', true)
on conflict (id) do nothing;

create policy "allow all v1 read" on storage.objects
  for select using (bucket_id = 'problem-sets');
create policy "allow all v1 write" on storage.objects
  for insert with check (bucket_id = 'problem-sets');
