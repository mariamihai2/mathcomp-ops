'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { AdminNav } from '@/components/AdminNav';
import { useCompetition } from '@/lib/useCompetition';
import { cleanEmail, cleanOptionalText, requireText } from '@/lib/security';
import type { Judge } from '@/lib/types';

export default function JudgesPage() {
  const params = useParams();
  const competitionId = params.competitionId as string;
  const { competition } = useCompetition(competitionId);

  const [judges, setJudges] = useState<Judge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [form, setForm] = useState({ fullName: '', schoolAffiliation: '', email: '' });
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    setLoading(true);
    const { data, error } = await supabase
      .from('judges')
      .select('*')
      .eq('competition_id', competitionId)
      .order('full_name', { ascending: true });
    if (error) setError(error.message);
    else setJudges(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competitionId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    let payload;
    try {
      const email = cleanEmail(form.email);
      if (form.email.trim() && !email) {
        throw new Error('Enter a valid judge email, or leave it blank.');
      }
      payload = {
        competition_id: competitionId,
        full_name: requireText(form.fullName, 'Full name', 120),
        school_affiliation: cleanOptionalText(form.schoolAffiliation, 160),
        email,
      };
    } catch (err) {
      setSubmitting(false);
      setError(err instanceof Error ? err.message : 'Check the judge fields.');
      return;
    }

    const { error } = await supabase.from('judges').insert(payload);
    setSubmitting(false);
    if (error) {
      setError(error.message);
      return;
    }
    setForm({ fullName: '', schoolAffiliation: '', email: '' });
    load();
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="max-w-3xl mx-auto">
        <span className="bib mb-2 inline-block">{competition?.name ?? '…'}</span>
        <h1 className="font-display text-3xl font-semibold text-navy mb-1">Judges</h1>
        <p className="text-ink/60 mb-6 text-sm">
          School affiliation is used to automatically flag conflicts of interest
          during scoring.
        </p>

        <AdminNav />

        <form
          onSubmit={handleSubmit}
          className="border border-navy/10 rounded-sm p-5 mb-8 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
        >
          <label className="block sm:col-span-1">
            <span className="block text-sm font-medium text-ink/80 mb-1.5">Full name *</span>
            <input
              required
              type="text"
              value={form.fullName}
              maxLength={120}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="input"
            />
          </label>
          <label className="block sm:col-span-1">
            <span className="block text-sm font-medium text-ink/80 mb-1.5">
              School affiliation
            </span>
            <input
              type="text"
              value={form.schoolAffiliation}
              maxLength={160}
              onChange={(e) => setForm({ ...form, schoolAffiliation: e.target.value })}
              className="input"
              placeholder="Leave blank if unaffiliated"
            />
          </label>
          <div className="flex gap-2 sm:col-span-1">
            <label className="block flex-1">
              <span className="block text-sm font-medium text-ink/80 mb-1.5">Email</span>
              <input
                type="email"
                value={form.email}
                maxLength={254}
                autoComplete="email"
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="sm:col-span-3 bg-navy text-paper px-5 py-2.5 rounded-sm text-sm font-medium hover:bg-navy-light transition-colors disabled:opacity-50 justify-self-start"
          >
            {submitting ? 'Adding…' : 'Add judge'}
          </button>
        </form>

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-sm px-3 py-2 mb-4">
            {error}
          </p>
        )}

        {loading ? (
          <p className="text-ink/50">Loading…</p>
        ) : judges.length === 0 ? (
          <div className="border border-dashed border-navy/20 rounded-sm px-6 py-12 text-center">
            <p className="text-ink/60">No judges added yet.</p>
          </div>
        ) : (
          <div className="border border-navy/10 rounded-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-navy text-paper text-left">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">School affiliation</th>
                  <th className="px-4 py-3 font-medium">Email</th>
                </tr>
              </thead>
              <tbody>
                {judges.map((j, i) => (
                  <tr key={j.id} className={i % 2 === 0 ? 'bg-white' : 'bg-paper'}>
                    <td className="px-4 py-3">{j.full_name}</td>
                    <td className="px-4 py-3 text-ink/70">
                      {j.school_affiliation ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-ink/50">{j.email ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <style jsx global>{`
        .input {
          width: 100%;
          border: 1px solid rgba(27, 42, 74, 0.2);
          border-radius: 2px;
          padding: 0.5rem 0.7rem;
          background: white;
          font-size: 0.9rem;
        }
        .input:focus {
          border-color: #1b2a4a;
        }
      `}</style>
    </main>
  );
}
