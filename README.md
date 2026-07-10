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

## Setup (15 minutes)

1. **Create a Supabase project** at supabase.com (free tier is enough).
2. **Run the schema**: open the SQL editor in your Supabase project, paste in
   the contents of `supabase/schema.sql`, and run it. This creates every
   table, the multi-tenant security functions, and the `problem-sets`
   storage bucket.
3. **Get your API keys**: click **Connect** near the top of your Supabase
   project page (or **Settings → API Keys → Legacy API Keys** if you don't
   see a Connect button) and copy the Project URL and the `anon` public key.
4. **Set up environment variables**: copy `.env.local.example` to `.env.local`
   and fill in the two values from step 3.
5. **Install dependencies**:
   ```
   npm install
   ```
6. **Run locally**:
   ```
   npm run dev
   ```
   Visit http://localhost:3000
7. **Create your organizer account**: in Supabase, go to
   **Authentication → Users → Add user → Create new user**. Enter an email
   and password — this is what you'll use to sign in at `/admin/login`.
8. **Sign in and create your first competition**: visit `/admin`, sign in,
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

If you deployed before multi-competition support existed, run
`supabase/migrations/002_multi_tenant_isolation.sql` in the Supabase SQL
editor — it upgrades your existing database in place without losing data.
Read the comments at the top of that file before running it; you'll need to
fill in your own email address so your existing competition gets assigned
to you as its organizer.

## Adding a second organizer to a competition

There's no UI for this yet. Run this in the Supabase SQL editor, using the
competition's `id` (visible in the URL when you're on its dashboard) and
the new organizer's email (they need an account already — see step 7 in
Setup):

```sql
insert into competition_organizers (competition_id, user_id)
select 'YOUR_COMPETITION_ID', id from auth.users where email = 'their-email@example.com';
```

## Deploying

Push this to a GitHub repo, then import it into Vercel (vercel.com) — it
will auto-detect the Next.js app. Add the same two environment variables from
`.env.local` in the Vercel project settings before your first deploy.

## Security model

- `/register/{slug}` stays open to the public — no login needed.
- Every admin page requires signing in at `/admin/login`.
- Enforcement is at the database level via Row Level Security (see
  "Multi-competition data isolation" above), not just a UI gate.
- Optional two-factor authentication (TOTP, via any standard authenticator
  app) is available per-account at `/admin/settings`. Once enrolled, sign-in
  requires both the password and a 6-digit code before reaching the
  dashboard (`/admin/verify-2fa`).
- 2FA is enforced at the database level too, not just as a UI redirect —
  restrictive RLS policies (added in
  `supabase/migrations/003_enforce_mfa_at_db_level.sql`, and built into
  `schema.sql` for new installs) reject organizer-level reads and writes
  from any session that hasn't completed the 2FA step-up, if that account
  has 2FA enrolled. This matters because a UI redirect alone can't stop a
  valid-but-unverified session token from being used directly against the
  Supabase API.
- If you deployed before 2FA enforcement existed, run
  `supabase/migrations/003_enforce_mfa_at_db_level.sql` in the Supabase SQL
  editor. It's additive and safe to run alongside your existing data —
  accounts that never enroll 2FA are completely unaffected.

## Next steps

With registration, judging, certificates, auth, and multi-tenant isolation
all working, the natural next step is running a couple of real competitions
through it end to end and fixing whatever breaks under real usage. After
that: email delivery of certificates, and a proper UI for managing
organizers instead of the manual SQL step above.
