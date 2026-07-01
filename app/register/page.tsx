'use client';

import { useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';

const DIVISIONS = ['Junior', 'Senior'];
const GRADES = ['7', '8', '9', '10', '11', '12'];

export default function RegisterPage() {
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

  function update(field: keyof typeof form, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('submitting');
    setErrorMsg('');

    const { error } = await supabase.from('students').insert({
      full_name: form.fullName,
      school: form.school,
      grade: form.grade,
      division: form.division,
      team_name: form.teamName || null,
      email: form.email || null,
    });

    if (error) {
      setStatus('error');
      setErrorMsg(error.message);
      return;
    }

    setStatus('done');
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
            {form.fullName} is registered for the {form.division} division.
            A confirmation will follow by email if one was provided.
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
        <h1 className="font-display text-3xl font-semibold text-navy mb-8">
          Register for the competition
        </h1>

        <form onSubmit={handleSubmit} className="space-y-5">
          <Field label="Full name" required>
            <input
              required
              type="text"
              value={form.fullName}
              onChange={(e) => update('fullName', e.target.value)}
              className="input"
            />
          </Field>

          <Field label="School" required>
            <input
              required
              type="text"
              value={form.school}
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
              onChange={(e) => update('teamName', e.target.value)}
              className="input"
            />
          </Field>

          <Field label="Email (optional, for confirmation)">
            <input
              type="email"
              value={form.email}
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
