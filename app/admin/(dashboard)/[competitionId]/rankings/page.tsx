'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { AdminNav } from '@/components/AdminNav';
import { useCompetition } from '@/lib/useCompetition';
import { useCertificateTemplate } from '@/lib/useCertificateTemplate';
import { generateCertificates, downloadPdf } from '@/lib/certificates';
import type { Student } from '@/lib/types';

type ScoreRow = { student_id: string; score: number };

type StandingRow = {
  student: Student;
  total: number;
  rank: number;
};

export default function RankingsPage() {
  const params = useParams();
  const competitionId = params.competitionId as string;
  const { competition } = useCompetition(competitionId);
  const { resolvedTemplate, loading: templateLoading } = useCertificateTemplate(
    competitionId,
    competition?.name ?? ''
  );

  const [students, setStudents] = useState<Student[]>([]);
  const [scores, setScores] = useState<ScoreRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    async function load() {
      setLoading(true);
      const [studentsRes, scoresRes] = await Promise.all([
        supabase.from('students').select('*').eq('competition_id', competitionId),
        supabase
          .from('scores')
          .select('student_id, score')
          .eq('competition_id', competitionId),
      ]);
      if (studentsRes.error) setError(studentsRes.error.message);
      else setStudents(studentsRes.data ?? []);

      if (scoresRes.error) setError((p) => p || scoresRes.error!.message);
      else setScores((scoresRes.data as ScoreRow[]) ?? []);

      setLoading(false);
    }
    load();
  }, [competitionId]);

  const standingsByDivision = useMemo(() => {
    const totals = new Map<string, number>();
    for (const row of scores) {
      totals.set(row.student_id, (totals.get(row.student_id) ?? 0) + Number(row.score));
    }

    const byDivision = new Map<string, StandingRow[]>();
    for (const student of students) {
      const total = totals.get(student.id) ?? 0;
      const list = byDivision.get(student.division) ?? [];
      list.push({ student, total, rank: 0 });
      byDivision.set(student.division, list);
    }

    for (const [division, list] of byDivision) {
      list.sort((a, b) => b.total - a.total);
      let rank = 0;
      let lastTotal: number | null = null;
      list.forEach((row, i) => {
        if (row.total !== lastTotal) {
          rank = i + 1;
          lastTotal = row.total;
        }
        row.rank = rank;
      });
      byDivision.set(division, list);
    }

    return byDivision;
  }, [students, scores]);

  async function handleGenerateCertificates() {
    setGenerating(true);
    setError('');
    try {
      const entries = Array.from(standingsByDivision.values())
        .flat()
        .map((row) => ({
          fullName: row.student.full_name,
          school: row.student.school,
          division: row.student.division,
          rank: row.rank,
          total: row.total,
        }));

      if (entries.length === 0) {
        setError('No registrants to generate certificates for yet.');
        setGenerating(false);
        return;
      }

      const bytes = await generateCertificates(entries, resolvedTemplate);
      downloadPdf(bytes, 'certificates.pdf');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate certificates.');
    }
    setGenerating(false);
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="max-w-3xl mx-auto">
        <span className="bib mb-2 inline-block">{competition?.name ?? '…'}</span>
        <h1 className="font-display text-3xl font-semibold text-navy mb-1">Rankings</h1>
        <p className="text-ink/60 mb-6 text-sm">
          Standings are computed live from saved scores, ranked within each
          division. Ties share a rank.
        </p>

        <AdminNav />

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-sm px-3 py-2 mb-4">
            {error}
          </p>
        )}

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-8 border border-navy/10 rounded-sm p-4">
          <div>
            <p className="text-sm text-ink/70">
              Certificates use your saved template design.
            </p>
            <Link
              href={`/admin/${competitionId}/certificates`}
              className="text-sm text-navy underline underline-offset-4 mt-1 inline-block"
            >
              Customize certificate design →
            </Link>
          </div>
          <button
            onClick={handleGenerateCertificates}
            disabled={generating || loading || templateLoading}
            className="bg-navy text-paper px-5 py-2.5 rounded-sm text-sm font-medium hover:bg-navy-light transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {generating ? 'Generating…' : 'Download all certificates (PDF)'}
          </button>
        </div>

        {loading ? (
          <p className="text-ink/50">Loading…</p>
        ) : standingsByDivision.size === 0 ? (
          <div className="border border-dashed border-navy/20 rounded-sm px-6 py-12 text-center">
            <p className="text-ink/60">No registrants yet.</p>
          </div>
        ) : (
          Array.from(standingsByDivision.entries()).map(([division, rows]) => (
            <section key={division} className="mb-10">
              <h2 className="font-display text-lg font-semibold text-navy mb-3">
                <span className="bib mr-2">{division}</span>
                Division
              </h2>
              <div className="border border-navy/10 rounded-sm overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-navy text-paper text-left">
                    <tr>
                      <th className="px-4 py-3 font-medium w-16">Rank</th>
                      <th className="px-4 py-3 font-medium">Name</th>
                      <th className="px-4 py-3 font-medium">School</th>
                      <th className="px-4 py-3 font-medium w-24">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, i) => (
                      <tr
                        key={row.student.id}
                        className={i % 2 === 0 ? 'bg-white' : 'bg-paper'}
                      >
                        <td className="px-4 py-3 font-semibold text-navy">{row.rank}</td>
                        <td className="px-4 py-3">{row.student.full_name}</td>
                        <td className="px-4 py-3 text-ink/60">{row.student.school}</td>
                        <td className="px-4 py-3">{row.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))
        )}
      </div>
    </main>
  );
}
