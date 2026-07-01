# Competition Ops

A v1 registration + admin dashboard for running a math competition, built to
replace the Google Forms + spreadsheet combo most small competitions use.

Live in this MVP:
- Student registration form (`/register`)
- Organizer dashboard listing registrants with CSV export (`/admin`)
- Judge management with school affiliation tracking (`/admin/judges`)
- Problem definitions per division/round, plus PDF problem-set upload
  (`/admin/problems`)
- Scoring entry with automatic conflict-of-interest blocking, so a judge
  can't be saved against a student from their own school (`/admin/scoring`)
- Live rankings per division computed from saved scores, with ties handled
  correctly, plus one-click certificate PDF generation for every registrant
  (`/admin/rankings`)
- Database schema covering competitions, students, judges, problems,
  problem sets, scores, and a conflict-of-interest view (`supabase/schema.sql`)

Not yet built: multi-competition support in the UI (schema is ready, forms
assume one active competition), email delivery of certificates.

## Setup (15 minutes)

1. **Create a Supabase project** at supabase.com (free tier is enough for v1).
2. **Run the schema**: open the SQL editor in your Supabase project, paste in
   the contents of `supabase/schema.sql`, and run it. This also creates the
   `problem-sets` storage bucket used for PDF uploads.
3. **Get your API keys**: Settings → API → copy the Project URL and the
   `anon` public key.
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

## Seeding your first competition

The schema includes a `competitions` table but the registration form doesn't
yet ask which competition a student is registering for (v1 assumes a single
active competition). To seed one, run in the Supabase SQL editor:

```sql
insert into competitions (name, season) values ('CGMC', 'Fall 2026');
```

If you need to support multiple concurrent competitions, the next step is
adding a `competition_id` selector to the registration form and filtering the
admin dashboard by competition.

## Deploying

Push this to a GitHub repo, then import it into Vercel (vercel.com) — it
will auto-detect the Next.js app. Add the same two environment variables from
`.env.local` in the Vercel project settings before your first deploy.

## Next steps

With registration, judging, and certificates all working, the natural next
step is running a real competition through it end to end (start with
something low-stakes) and fixing whatever breaks under real usage —
that's usually more valuable than building further ahead of actual use.
After that: multi-competition support in the UI, and email delivery of
certificates instead of a single downloaded PDF.
