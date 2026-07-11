'use client';

import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { AdminNav } from '@/components/AdminNav';
import { useCompetition } from '@/lib/useCompetition';
import { cleanOptionalText, requireScore } from '@/lib/security';
import type { Student, Judge, Problem } from '@/lib/types';

type RecentScore = {
  id: string;
  score: number;
  comment: string | null;
  students: { full_name: string } | null;
  problems: { round: string; problem_number: number } | null;
};

function normalize(s: string | null | undefined) {
  return (s ?? '').trim().toLowerCase();
}

export default function ScoringPage() {
  const params = useParams();
  const competitionId = params.competitionId as string;
  const { competition } = useCompetition(competitionId);

  const [students, setStudents] = useState<Student[]>([]);
  const [judges, setJudges] = useState<Judge[]>([]);
  const [problems, setProblems] = useState<Problem[]>([]);
  const [recentScores, setRecentScores] = useState<RecentScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const [judgeId, setJudgeId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [entries, setEntries] = useState<Record<string, { score: string; comment: string }>>({});
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    setLoading(true);
    const [studentsRes, judgesRes, problemsRes, scoresRes] = await Promise.all([
      supabase
        .from('students')
        .select('*')
        .eq('competition_id', competitionId)
        .order('full_name', { ascending: true }),
      supabase
        .from('judges')
        .select('*')
        .eq('competition_id', competitionId)
        .order('full_name', { ascending: true }),
      supabase
        .from('problems')
        .select('*')
        .eq('competition_id', competitionId)
        .order('division', { ascending: true })
        .order('problem_number', { ascending: true }),
      supabase
        .from('scores')
        .select('id, score, comment, students(full_name), problems(round, problem_number)')
        .eq('competition_id', competitionId)
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    if (studentsRes.error) setError(studentsRes.error.message);
    else setStudents(studentsRes.data ?? []);

    if (judgesRes.error) setError((p) => p || judgesRes.error!.message);
    else setJudges(judgesRes.data ?? []);

    if (problemsRes.error) setError((p) => p || problemsRes.error!.message);
    else setProblems(problemsRes.data ?? []);

    if (!scoresRes.error) setRecentScores((scoresRes.data as unknown as RecentScore[]) ?? []);

    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [competitionId]);

  const selectedJudge = judges.find((j) => j.id === judgeId) ?? null;
  const selectedStudent = students.find((s) => s.id === studentId) ?? null;

  const isConflict = useMemo(() => {
    if (!selectedJudge || !selectedStudent) return false;
    return (
      normalize(selectedJudge.school_affiliation) !== '' &&
      normalize(selectedJudge.school_affiliation) === normalize(selectedStudent.school)
    );
  }, [selectedJudge, selectedStudent]);

  const relevantProblems = useMemo(() => {
    if (!selectedStudent) return [];
    return problems.filter((p) => p.division === selectedStudent.division);
  }, [problems, selectedStudent]);

  function updateEntry(problemId: string, field: 'score' | 'comment', value: string) {
    setEntries((prev) => ({
      ...prev,
      [problemId]: { ...prev[problemId], [field]: value },
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSuccessMsg('');
    setError('');

    if (isConflict) {
      setError(
        'This judge shares a school affiliation with this student. Reassign to a different judge before scoring.'
      );
      return;
    }
    if (!studentId || !judgeId) {
      setError('Select a judge and a student first.');
      return;
    }

    let rows;
    try {
      rows = relevantProblems
        .filter((p) => entries[p.id]?.score !== undefined && entries[p.id]?.score !== '')
        .map((p) => ({
          student_id: studentId,
          problem_id: p.id,
          judge_id: judgeId,
          competition_id: competitionId,
          score: requireScore(entries[p.id].score, p.max_score),
          comment: cleanOptionalText(entries[p.id].comment ?? '', 500),
        }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check the score fields.');
      return;
    }

    if (rows.length === 0) {
      setError('Enter at least one score before submitting.');
      return;
    }

    setSubmitting(true);
    const { error } = await supabase
      .from('scores')
      .upsert(rows, { onConflict: 'student_id,problem_id' });
    setSubmitting(false);

    if (error) {
      setError(error.message);
      return;
    }

    setSuccessMsg(`Saved ${rows.length} score${rows.length > 1 ? 's' : ''} for ${selectedStudent?.full_name}.`);
    setEntries({});
    load();
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="max-w-3xl mx-auto">
        <span className="bib mb-2 inline-block">{competition?.name ?? '…'}</span>
        <h1 className="font-display text-3xl font-semibold text-navy mb-1">Scoring</h1>
        <p className="text-ink/60 mb-6 text-sm">
          Conflicts of interest are checked automatically against school
          affiliation before a score can be saved.
        </p>

        <AdminNav />

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-sm px-3 py-2 mb-4">
            {error}
          </p>
        )}
        {successMsg && (
          <p className="text-sm text-green-800 bg-green-50 border border-green-200 rounded-sm px-3 py-2 mb-4">
            {successMsg}
          </p>
        )}

        {loading ? (
          <p className="text-ink/50">Loading…</p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="block text-sm font-medium text-ink/80 mb-1.5">Judge *</span>
                <select
                  required
                  value={judgeId}
                  onChange={(e) => setJudgeId(e.target.value)}
                  className="input"
                >
                  <option value="" disabled>
                    Select a judge
                  </option>
                  {judges.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.full_name}
                      {j.school_affiliation ? ` (${j.school_affiliation})` : ''}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="block text-sm font-medium text-ink/80 mb-1.5">Student *</span>
                <select
                  required
                  value={studentId}
                  onChange={(e) => {
                    setStudentId(e.target.value);
                    setEntries({});
                  }}
                  className="input"
                >
                  <option value="" disabled>
                    Select a student
                  </option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} &middot; {s.school}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {isConflict && (
              <p className="text-sm text-amber-900 bg-amber-50 border border-amber-300 rounded-sm px-3 py-2">
                Conflict of interest: {selectedJudge?.full_name} is affiliated with{' '}
                {selectedJudge?.school_affiliation}, same as {selectedStudent?.full_name}.
                Choose a different judge.
              </p>
            )}

            {selectedStudent && !isConflict && (
              <div>
                <h2 className="font-display text-lg font-semibold text-navy mb-3">
                  {selectedStudent.division} division problems
                </h2>
                {relevantProblems.length === 0 ? (
                  <p className="text-sm text-ink/50">
                    No problems defined yet for this division. Add some on the Problems
                    tab first.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {relevantProblems.map((p) => (
                      <div
                        key={p.id}
                        className="border border-navy/10 rounded-sm p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-center"
                      >
                        <span className="text-sm font-medium text-navy">
                          {p.round} &middot; #{p.problem_number}
                        </span>
                        <label className="block">
                          <span className="block text-xs text-ink/60 mb-1">
                            Score (0–{p.max_score})
                          </span>
                          <input
                            type="number"
                            min={0}
                            max={p.max_score}
                            step="0.5"
                            value={entries[p.id]?.score ?? ''}
                            onChange={(e) => updateEntry(p.id, 'score', e.target.value)}
                            className="input"
                          />
                        </label>
                        <label className="block sm:col-span-2">
                          <span className="block text-xs text-ink/60 mb-1">
                            Comment (optional)
                          </span>
                          <input
                            type="text"
                            value={entries[p.id]?.comment ?? ''}
                            maxLength={500}
                            onChange={(e) => updateEntry(p.id, 'comment', e.target.value)}
                            className="input"
                          />
                        </label>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || isConflict || !studentId || !judgeId}
              className="bg-navy text-paper px-6 py-3 rounded-sm font-medium hover:bg-navy-light transition-colors disabled:opacity-40"
            >
              {submitting ? 'Saving…' : 'Save scores'}
            </button>
          </form>
        )}

        {recentScores.length > 0 && (
          <section className="mt-12">
            <h2 className="font-display text-lg font-semibold text-navy mb-3">
              Recently scored
            </h2>
            <div className="border border-navy/10 rounded-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-navy text-paper text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">Student</th>
                    <th className="px-4 py-3 font-medium">Problem</th>
                    <th className="px-4 py-3 font-medium">Score</th>
                    <th className="px-4 py-3 font-medium">Comment</th>
                  </tr>
                </thead>
                <tbody>
                  {recentScores.map((s, i) => (
                    <tr key={s.id} className={i % 2 === 0 ? 'bg-white' : 'bg-paper'}>
                      <td className="px-4 py-3">{s.students?.full_name ?? '—'}</td>
                      <td className="px-4 py-3">
                        {s.problems
                          ? `${s.problems.round} #${s.problems.problem_number}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3">{s.score}</td>
                      <td className="px-4 py-3 text-ink/60">{s.comment ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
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
