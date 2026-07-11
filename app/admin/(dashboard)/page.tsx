'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { AdminNav } from '@/components/AdminNav';
import { cleanOptionalText, requireText } from '@/lib/security';
import type { Competition } from '@/lib/types';

function slugify(name: string) {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export default function MyCompetitionsPage() {
  const router = useRouter();
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [form, setForm] = useState({ name: '', season: '' });
  const [creating, setCreating] = useState(false);

  async function load() {
    setLoading(true);
    // Only competitions the signed-in user organizes are returned here —
    // RLS on competition_organizers means this query naturally can't see
    // other organizers' competitions.
    const { data: memberships, error: memErr } = await supabase
      .from('competition_organizers')
      .select('competition_id');

    if (memErr) {
      setError(memErr.message);
      setLoading(false);
      return;
    }

    const ids = (memberships ?? []).map((m) => m.competition_id);
    if (ids.length === 0) {
      setCompetitions([]);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('competitions')
      .select('*')
      .in('id', ids)
      .order('created_at', { ascending: false });

    if (error) setError(error.message);
    else setCompetitions(data ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError('');

    let name;
    let season;
    try {
      name = requireText(form.name, 'Competition name', 120);
      season = cleanOptionalText(form.season, 80);
    } catch (err) {
      setCreating(false);
      setError(err instanceof Error ? err.message : 'Check the competition fields.');
      return;
    }

    const slug = slugify(name);
    // create_competition is a database function that inserts the
    // competition and adds the caller as its first organizer in one
    // atomic step — see supabase/schema.sql.
    const { data, error } = await supabase.rpc('create_competition', {
      comp_name: name,
      comp_season: season,
      comp_slug: slug,
    });

    setCreating(false);
    if (error) {
      setError(error.message);
      return;
    }

    router.push(`/admin/${data.id}`);
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="max-w-3xl mx-auto">
        <h1 className="font-display text-3xl font-semibold text-navy mb-1">
          My Competitions
        </h1>
        <p className="text-ink/60 mb-6 text-sm">
          Each competition&apos;s data is fully isolated — you only ever see
          the ones you organize.
        </p>

        <AdminNav />

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-sm px-3 py-2 mb-6">
            {error}
          </p>
        )}

        <section className="mb-10">
          <h2 className="font-display text-lg font-semibold text-navy mb-3">
            Create a new competition
          </h2>
          <form
            onSubmit={handleCreate}
            className="border border-navy/10 rounded-sm p-5 grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <label className="block sm:col-span-2">
              <span className="block text-xs font-medium text-ink/70 mb-1.5">
                Competition name *
              </span>
              <input
                required
                type="text"
                placeholder="Canadian Girls' Math Competition"
                value={form.name}
                maxLength={120}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-ink/70 mb-1.5">
                Season
              </span>
              <input
                type="text"
                placeholder="Fall 2026"
                value={form.season}
                maxLength={80}
                onChange={(e) => setForm({ ...form, season: e.target.value })}
                className="input"
              />
            </label>
            <button
              type="submit"
              disabled={creating || !form.name}
              className="sm:col-span-3 bg-navy text-paper px-5 py-2.5 rounded-sm text-sm font-medium hover:bg-navy-light transition-colors disabled:opacity-50 justify-self-start"
            >
              {creating ? 'Creating…' : 'Create competition'}
            </button>
          </form>
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-navy mb-3">
            Your competitions
          </h2>
          {loading ? (
            <p className="text-ink/50">Loading…</p>
          ) : competitions.length === 0 ? (
            <div className="border border-dashed border-navy/20 rounded-sm px-6 py-12 text-center">
              <p className="text-ink/60">
                No competitions yet — create your first one above.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {competitions.map((c) => (
                <button
                  key={c.id}
                  onClick={() => router.push(`/admin/${c.id}`)}
                  className="w-full text-left border border-navy/10 rounded-sm px-5 py-4 hover:border-navy/30 hover:bg-navy/[0.02] transition-colors flex items-center justify-between"
                >
                  <div>
                    <p className="font-display font-semibold text-navy">{c.name}</p>
                    <p className="text-xs text-ink/50 mt-0.5">
                      {c.season ?? 'No season set'} &middot; Registration link:{' '}
                      /register/{c.slug}
                    </p>
                  </div>
                  <span className="text-navy/40 text-sm">Open &rarr;</span>
                </button>
              ))}
            </div>
          )}
        </section>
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
