-- Migration: enforce two-factor authentication at the database level.
--
-- The app's login flow and dashboard layout already redirect organizers to
-- a TOTP step-up screen (/admin/verify-2fa) when their account has 2FA
-- enrolled but the current session hasn't completed it. That's a UI
-- convenience, not real enforcement: a session token that's only reached
-- aal1 (password verified, code not yet verified) is still a technically
-- valid, signed session token. Anyone using that token to call the
-- Supabase API directly — bypassing the app's pages entirely — would slip
-- past the UI redirect completely, and 2FA would provide no real
-- protection against a stolen token.
--
-- This migration closes that gap using Postgres "restrictive" RLS
-- policies. A restrictive policy is ANDed with the existing permissive
-- policies rather than replacing them: an organizer still has to pass the
-- existing "are you a member of this competition" checks AND this new
-- "if you have 2FA enrolled, is your session actually at aal2" check.
-- Accounts that have never enrolled 2FA are completely unaffected.
--
-- Safe to run more than once.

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

-- competitions/competition_organizers: organizers reading or managing
-- their own competitions need aal2 if they've enrolled 2FA. Registration
-- (public, unauthenticated) is untouched since these policies only apply
-- "to authenticated".
create policy "require mfa if enrolled" on competitions
  as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());

create policy "require mfa if enrolled" on competition_organizers
  as restrictive for all to authenticated
  using (public.mfa_satisfied())
  with check (public.mfa_satisfied());

-- students: registration inserts happen as the anon role and are
-- untouched. Only organizer reads/edits/deletes are gated.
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
