# Competition Ops

A registration + admin dashboard for running math competitions, built to
replace the Google Forms + spreadsheet combo most small competitions use.
Supports hosting multiple competitions from one deployment, each fully
isolated from the others.

Live in this app:
- Self-serve competition creation — organizers sign in and create their own
  competition, each getting its own registration link (`/admin`)
- Per-competition public registration, looked up by a unique slug
  (`/register/{slug}`), with Junior / Intermediate / Senior divisions
- Organizer dashboard listing registrants with CSV export
  (`/admin/{competitionId}`)
- Judge management with school affiliation tracking
  (`/admin/{competitionId}/judges`)
- Problem definitions per division/round, plus PDF problem-set upload
  (`/admin/{competitionId}/problems`)
- Scoring entry with automatic conflict-of-interest blocking, so a judge
  can't be saved against a student from their own school
  (`/admin/{competitionId}/scoring`)
- Live rankings per division computed from saved scores, with ties handled
  correctly, plus one-click certificate PDF generation for every registrant
  (`/admin/{competitionId}/rankings`)
- Organizer sign-in (`/admin/login`) gating every admin page

Not yet built: email delivery of certificates, a UI for adding a second
organizer to an existing competition (currently a manual SQL step).

**Sign in and create your first competition**: visit `/admin`, sign in,
   then use the "Create a new competition" form. This gives you a
   registration link at `/register/{slug}` to share with students.

## Multi-competition data isolation

Each competition's data — students, judges, problems, scores — is scoped to
that competition and invisible to organizers of any other competition, even
though everyone shares one database and one deployment.

How it works:
- Every data table (`students`, `judges`, `problems`, `problem_sets`,
  `scores`) has a `competition_id` column.
- A `competition_organizers` table is the source of truth for who can
  access what — it maps signed-in users to the competitions they organize.
- Postgres Row Level Security policies check that mapping on every read and
  write. An organizer of Competition A literally cannot query Competition
  B's data — not because the UI hides it, but because the database itself
  rejects the request.
- Competitions are only ever created through a `create_competition`
  database function, which atomically creates the competition and adds the
  caller as its first organizer — so there's never a moment where a
  competition exists with no owner.
- Uploaded problem-set PDFs are stored under a path starting with the
  competition's ID, and the storage upload policy checks organizer
  membership against that same path — so one organizer can't upload into
  another competition's folder even though they share one storage bucket.
- `/register` with no slug is just an explainer page — registration always
  happens at a competition-specific link, `/register/{slug}`, which is
  public (no login needed, since students register without accounts).

## Adding a second organizer to a competition

There's no UI for this yet. Run this in the Supabase SQL editor, using the
competition's `id` (visible in the URL when you're on its dashboard) and
the new organizer's email (they need an account already — see step 7 in
Setup):

```sql
insert into competition_organizers (competition_id, user_id)
select 'YOUR_COMPETITION_ID', id from auth.users where email = 'their-email@example.com';
```

## Security model

- `/register/{slug}` stays open to the public — no login needed.
- Every admin page requires signing in at `/admin/login`.
- Enforcement is at the database level via Row Level Security (see
  "Multi-competition data isolation" above), not just a UI gate.

## Next steps

With registration, judging, certificates, auth, and multi-tenant isolation
all working, the natural next step is running a couple of real competitions
through it end to end and fixing whatever breaks under real usage. After
that: email delivery of certificates, and a proper UI for managing
organizers instead of the manual SQL step above.
