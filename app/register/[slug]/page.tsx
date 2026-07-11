'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import {
  cleanEmail,
  cleanOptionalText,
  requireOneOf,
  requireText,
} from '@/lib/security';
import type { Competition } from '@/lib/types';

const DIVISIONS = ['Junior', 'Intermediate', 'Senior'] as const;
const GRADES = ['7', '8', '9', '10', '11', '12'] as const;

export default function RegisterForCompetitionPage() {
  const params = useParams();
  const slug = params.slug as string;

  const [competition, setCompetition] = useState<Competition | null>(null);
  const [lookupStatus, setLookupStatus] = useState<'loading' | 'found' | 'not-found'>(
    'loading'
  );

  const [form, setForm] = useState({
    fullName: '',
    school: '',
    grade: '',
    division: '',
    teamName: '',
    email: '',
  });
  const [status, setStatus] = useState<'idle' | 'submitting' | 'done' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let mounted = true;
    async function lookup() {
      const { data } = await supabase
        .from('competitions')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();
      if (!mounted) return;
      setCompetition(data ?? null);
      setLookupStatus(data ? 'found' : 'not-found');
    }
    lookup();
    return () => {
      mounted = false;
    };
  }, [slug]);

  function update(field: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!competition) return;
    setStatus('submitting');
    setErrorMsg('');

    let payload;
    try {
      const email = cleanEmail(form.email);
      if (form.email.trim() && !email) {
        throw new Error('Enter a valid email address, or leave it blank.');
      }
      payload = {
        competition_id: competition.id,
        full_name: requireText(form.fullName, 'Full name', 120),
        school: requireText(form.school, 'School', 160),
        grade: requireOneOf(form.grade, GRADES, 'Grade'),
        division: requireOneOf(form.division, DIVISIONS, 'Division'),
        team_name: cleanOptionalText(form.teamName, 120),
        email,
      };
    } catch (err) {
      setStatus('error');
      setErrorMsg(err instanceof Error ? err.message : 'Check the registration fields.');
      return;
    }

    const { error } = await supabase.from('students').insert(payload);

    if (error) {
      setStatus('error');
      setErrorMsg(error.message);
      return;
    }

    setStatus('done');
  }

  if (lookupStatus === 'loading') {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-ink/40 text-sm">Loading…</p>
      </main>
    );
  }

  if (lookupStatus === 'not-found') {
    return (
      <main className="min-h-screen flex items-center justify-center px-6">
        <div className="max-w-sm text-center">
          <span className="bib mb-6 inline-block">NOT FOUND</span>
          <h1 className="font-display text-2xl font-semibold text-navy mb-3">
            Registration link not recognized
          </h1>
          <p className="text-ink/60 mb-6 text-sm">
            Double-check the link your organizer gave you, or contact them
            directly &mdash; this competition may not be set up yet.
          </p>
          <Link href="/" className="text-navy font-medium underline underline-offset-4">
            Back to home
          </Link>
        </div>
      </main>
    );
  }

  if (status === 'done') {
    return (
      <main className="min-h-screen flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <span className="bib mb-6 inline-block">REGISTERED</span>
          <h1 className="font-display text-3xl font-semibold text-navy mb-3">
            You&apos;re on the roster.
          </h1>
          <p className="text-ink/70 mb-8">
            {form.fullName} is registered for {competition?.name}, {form.division}{' '}
            division. A confirmation will follow by email if one was provided.
          </p>
          <Link href="/" className="text-navy font-medium underline underline-offset-4">
            Back to home
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen px-6 py-16">
      <div className="max-w-lg mx-auto">
        <Link href="/" className="text-sm text-ink/50 hover:text-ink mb-8 inline-block">
          &larr; Back
        </Link>
        <span className="bib mb-4 inline-block">STUDENT REGISTRATION</span>
        <h1 className="font-display text-3xl font-semibold text-navy mb-1">
          Register for {competition?.name}
        </h1>
        {competition?.season && (
          <p className="text-ink/50 text-sm mb-8">{competition.season}</p>
        )}
        {!competition?.season && <div className="mb-8" />}

        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="Full name" required>
            <input
              required
              type="text"
              value={form.fullName}
              maxLength={120}
              onChange={(e) => update('fullName', e.target.value)}
              className="input"
            />
          </Field>

          <Field label="School" required>
            <input
              required
              type="text"
              value={form.school}
              maxLength={160}
              onChange={(e) => update('school', e.target.value)}
              className="input"
            />
          </Field>

          <div className="grid grid-cols-2 gap-4">
            <Field label="Grade" required>
              <select
                required
                value={form.grade}
                onChange={(e) => update('grade', e.target.value)}
                className="input"
              >
                <option value="" disabled>
                  Select
                </option>
                {GRADES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Division" required>
              <select
                required
                value={form.division}
                onChange={(e) => update('division', e.target.value)}
                className="input"
              >
                <option value="" disabled>
                  Select
                </option>
                {DIVISIONS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Team name (leave blank if competing individually)">
            <input
              type="text"
              value={form.teamName}
              maxLength={120}
              onChange={(e) => update('teamName', e.target.value)}
              className="input"
            />
          </Field>

          <Field label="Email (optional, for confirmation)">
            <input
              type="email"
              value={form.email}
              maxLength={254}
              autoComplete="email"
              onChange={(e) => update('email', e.target.value)}
              className="input"
            />
          </Field>

          {status === 'error' && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-sm px-3 py-2">
              Registration didn&apos;t go through: {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={status === 'submitting'}
            className="w-full bg-navy text-paper px-6 py-3 rounded-sm font-medium hover:bg-navy-light transition-colors disabled:opacity-50"
          >
            {status === 'submitting' ? 'Submitting…' : 'Submit registration'}
          </button>
        </form>
      </div>

      <style jsx global>{`
        .input {
          width: 100%;
          border: 1px solid rgba(27, 42, 74, 0.2);
          border-radius: 2px;
          padding: 0.6rem 0.75rem;
          background: white;
          font-size: 0.95rem;
        }
        .input:focus {
          border-color: #1b2a4a;
        }
      `}</style>
    </main>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-ink/80 mb-1.5">
        {label}
        {required && <span className="text-gold ml-1">*</span>}
      </span>
      {children}
    </label>
  );
}
