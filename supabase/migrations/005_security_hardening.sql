-- Security hardening: database-side validation for fields that are also
-- validated in the app. Constraints are NOT VALID so existing data is left
-- alone, while new inserts/updates are still checked.

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'competitions_name_length') then
    alter table competitions
      add constraint competitions_name_length
      check (char_length(name) between 1 and 120) not valid;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'competitions_season_length') then
    alter table competitions
      add constraint competitions_season_length
      check (season is null or char_length(season) <= 80) not valid;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'competitions_slug_format') then
    alter table competitions
      add constraint competitions_slug_format
      check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 140) not valid;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'students_safe_fields') then
    alter table students
      add constraint students_safe_fields
      check (
        char_length(full_name) between 1 and 120
        and char_length(school) between 1 and 160
        and grade in ('7', '8', '9', '10', '11', '12')
        and division in ('Junior', 'Intermediate', 'Senior')
        and (team_name is null or char_length(team_name) <= 120)
        and (email is null or (char_length(email) <= 254 and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
      ) not valid;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'judges_safe_fields') then
    alter table judges
      add constraint judges_safe_fields
      check (
        char_length(full_name) between 1 and 120
        and (school_affiliation is null or char_length(school_affiliation) <= 160)
        and (email is null or (char_length(email) <= 254 and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'))
      ) not valid;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'problems_safe_fields') then
    alter table problems
      add constraint problems_safe_fields
      check (
        division in ('Junior', 'Intermediate', 'Senior')
        and char_length(round) between 1 and 80
        and problem_number between 1 and 500
        and max_score between 1 and 1000
        and (answer_key is null or char_length(answer_key) <= 500)
      ) not valid;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'scores_safe_fields') then
    alter table scores
      add constraint scores_safe_fields
      check (
        score >= 0
        and score <= 1000
        and mod(score * 2, 1) = 0
        and (comment is null or char_length(comment) <= 500)
      ) not valid;
  end if;

  if not exists (select 1 from pg_constraint where conname = 'certificate_templates_config_object') then
    alter table certificate_templates
      add constraint certificate_templates_config_object
      check (jsonb_typeof(config) = 'object') not valid;
  end if;
end $$;

drop policy if exists "organizers upload problem sets" on storage.objects;
create policy "organizers upload problem sets" on storage.objects
  for insert with check (
    bucket_id = 'problem-sets'
    and lower(name) like '%.pdf'
    and coalesce((metadata->>'size')::bigint, 0) <= 10485760
    and coalesce(metadata->>'mimetype', 'application/pdf') = 'application/pdf'
    and is_organizer_of((storage.foldername(name))[1]::uuid)
  );

drop policy if exists "organizers upload certificate assets" on storage.objects;
create policy "organizers upload certificate assets" on storage.objects
  for insert with check (
    bucket_id = 'certificate-assets'
    and (
      lower(name) like '%.png'
      or lower(name) like '%.jpg'
      or lower(name) like '%.jpeg'
    )
    and coalesce((metadata->>'size')::bigint, 0) <= 2097152
    and coalesce(metadata->>'mimetype', 'image/png') in ('image/png', 'image/jpeg')
    and is_organizer_of((storage.foldername(name))[1]::uuid)
  );
