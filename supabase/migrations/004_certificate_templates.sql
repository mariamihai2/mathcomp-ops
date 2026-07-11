-- Certificate template customization: per-competition saved layout config
-- and a storage bucket for logo/signature/background images.

create table if not exists certificate_templates (
  id uuid primary key default gen_random_uuid(),
  competition_id uuid not null references competitions(id) on delete cascade,
  division text, -- null = competition-wide default; non-null for per-division overrides
  config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- One default template per competition (division IS NULL).
create unique index if not exists certificate_templates_competition_default
  on certificate_templates (competition_id)
  where division is null;

-- One template per division when division is set.
create unique index if not exists certificate_templates_competition_division
  on certificate_templates (competition_id, division)
  where division is not null;

alter table certificate_templates enable row level security;

drop policy if exists "organizers full access" on certificate_templates;
create policy "organizers full access" on certificate_templates
  for all using (is_organizer_of(competition_id))
  with check (is_organizer_of(competition_id));

drop policy if exists "require mfa if enrolled" on certificate_templates;
create policy "require mfa if enrolled" on certificate_templates
  as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());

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
