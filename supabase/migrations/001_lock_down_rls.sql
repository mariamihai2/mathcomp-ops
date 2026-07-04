-- Migration: lock down RLS with organizer auth.
--
-- Run this if you already deployed with the old "allow all v1" policies.
-- It's the same security section from schema.sql, pulled out on its own so
-- you don't have to re-run the whole schema (table creation is skipped
-- here since your tables already exist).
--
-- Safe to run more than once.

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

create policy "organizers full access" on competitions
  for all using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

create policy "public can register" on students
  for insert with check (true);
create policy "organizers can view students" on students
  for select using (auth.role() = 'authenticated');
create policy "organizers can edit students" on students
  for update using (auth.role() = 'authenticated');
create policy "organizers can delete students" on students
  for delete using (auth.role() = 'authenticated');

create policy "organizers full access" on judges
  for all using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
create policy "organizers full access" on problems
  for all using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
create policy "organizers full access" on problem_sets
  for all using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');
create policy "organizers full access" on scores
  for all using (auth.role() = 'authenticated')
  with check (auth.role() = 'authenticated');

drop policy if exists "allow all v1 read" on storage.objects;
drop policy if exists "allow all v1 write" on storage.objects;
drop policy if exists "public read problem sets" on storage.objects;
drop policy if exists "organizers upload problem sets" on storage.objects;

create policy "public read problem sets" on storage.objects
  for select using (bucket_id = 'problem-sets');
create policy "organizers upload problem sets" on storage.objects
  for insert with check (bucket_id = 'problem-sets' and auth.role() = 'authenticated');
