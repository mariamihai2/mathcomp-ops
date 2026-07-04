'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { AdminNav } from '@/components/AdminNav';
import { useCompetition } from '@/lib/useCompetition';
import type { Student } from '@/lib/types';

export default function RegistrantsPage() {
  const params = useParams();
  const competitionId = params.competitionId as string;
  const { competition } = useCompetition(competitionId);

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      const { data, error } = await supabase
        .from('students')
        .select('*')
        .eq('competition_id', competitionId)
        .order('created_at', { ascending: false });

      if (error) setError(error.message);
      else setStudents(data ?? []);
      setLoading(false);
    }
    load();
  }, [competitionId]);

  function exportCsv() {
    const header = ['Full name', 'School', 'Grade', 'Division', 'Team', 'Email'];
    const rows = students.map((s) => [
      s.full_name,
      s.school,
      s.grade,
      s.division,
      s.team_name ?? '',
      s.email ?? '',
    ]);
    const csv = [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'registrants.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <div>
            <span className="bib mb-2 inline-block">{competition?.name ?? '…'}</span>
            <h1 className="font-display text-3xl font-semibold text-navy">
              Registrants
            </h1>
            {competition && (
              <p className="text-xs text-ink/50 mt-1">
                Registration link: /register/{competition.slug}
              </p>
            )}
          </div>
          <button
            onClick={exportCsv}
            disabled={students.length === 0}
            className="border border-navy text-navy px-4 py-2 rounded-sm text-sm font-medium hover:bg-navy hover:text-paper transition-colors disabled:opacity-40"
          >
            Export CSV
          </button>
        </div>

        <AdminNav />

        {loading && <p className="text-ink/50">Loading…</p>}

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-sm px-3 py-2 mb-4">
            Couldn&apos;t load registrants: {error}
          </p>
        )}

        {!loading && !error && students.length === 0 && (
          <div className="border border-dashed border-navy/20 rounded-sm px-6 py-16 text-center">
            <p className="text-ink/60">
              No registrations yet. Share the registration link to get started.
            </p>
          </div>
        )}

        {students.length > 0 && (
          <div className="border border-navy/10 rounded-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-navy text-paper text-left">
                <tr>
                  <th className="px-4 py-3 font-medium">Name</th>
                  <th className="px-4 py-3 font-medium">School</th>
                  <th className="px-4 py-3 font-medium">Grade</th>
                  <th className="px-4 py-3 font-medium">Division</th>
                  <th className="px-4 py-3 font-medium">Team</th>
                </tr>
              </thead>
              <tbody>
                {students.map((s, i) => (
                  <tr key={s.id} className={i % 2 === 0 ? 'bg-white' : 'bg-paper'}>
                    <td className="px-4 py-3">{s.full_name}</td>
                    <td className="px-4 py-3">{s.school}</td>
                    <td className="px-4 py-3">{s.grade}</td>
                    <td className="px-4 py-3">
                      <span className="bib">{s.division}</span>
                    </td>
                    <td className="px-4 py-3 text-ink/60">{s.team_name ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
