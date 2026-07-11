'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';
import { AdminNav } from '@/components/AdminNav';
import { useCompetition } from '@/lib/useCompetition';
import {
  assertPdf,
  cleanOptionalText,
  requireInteger,
  requireOneOf,
  requireText,
  safeFileName,
} from '@/lib/security';
import type { Problem, ProblemSet } from '@/lib/types';

const DIVISIONS = ['Junior', 'Intermediate', 'Senior'] as const;

export default function ProblemsPage() {
  const params = useParams();
  const competitionId = params.competitionId as string;
  const { competition } = useCompetition(competitionId);

  const [problems, setProblems] = useState<Problem[]>([]);
  const [problemSets, setProblemSets] = useState<ProblemSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    division: '',
    round: '',
    problemNumber: '',
    maxScore: '7',
    answerKey: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const [uploadForm, setUploadForm] = useState({ division: '', round: '' });
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  async function load() {
    setLoading(true);
    const [{ data: probData, error: probErr }, { data: setData, error: setErr }] =
      await Promise.all([
        supabase
          .from('problems')
          .select('*')
          .eq('competition_id', competitionId)
          .order('division', { ascending: true })
          .order('round', { ascending: true })
          .order('problem_number', { ascending: true }),
        supabase
          .from('problem_sets')
          .select('*')
          .eq('competition_id', competitionId)
          .order('uploaded_at', { ascending: false }),
      ]);
    if (probErr) setError(probErr.message);
    else setProblems(probData ?? []);
    if (setErr) setError((prev) => prev || setErr.message);
    else setProblemSets(setData ?? []);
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
      payload = {
        competition_id: competitionId,
        division: requireOneOf(form.division, DIVISIONS, 'Division'),
        round: requireText(form.round, 'Round', 80),
        problem_number: requireInteger(form.problemNumber, 'Problem number', 1, 500),
        max_score: requireInteger(form.maxScore, 'Max score', 1, 1000),
        answer_key: cleanOptionalText(form.answerKey, 500),
      };
    } catch (err) {
      setSubmitting(false);
      setError(err instanceof Error ? err.message : 'Check the problem fields.');
      return;
    }

    const { error } = await supabase.from('problems').insert(payload);
    setSubmitting(false);
    if (error) {
      setError(error.message);
      return;
    }
    setForm({ division: '', round: '', problemNumber: '', maxScore: '7', answerKey: '' });
    load();
  }

  async function handleUpload(e: React.FormEvent) {
    e.preventDefault();
    if (!file) return;
    setUploading(true);
    setError('');

    let path;
    let round;
    let division;
    let fileName;
    try {
      assertPdf(file);
      division = requireOneOf(uploadForm.division, DIVISIONS, 'Division');
      round = requireText(uploadForm.round, 'Round', 80);
      fileName = safeFileName(file.name);
      path = `${competitionId}/${division}/${safeFileName(round)}/${Date.now()}-${fileName}`;
    } catch (err) {
      setUploading(false);
      setError(err instanceof Error ? err.message : 'Check the upload fields.');
      return;
    }

    // Path starts with the competition id so storage RLS can check
    // organizer membership for this exact competition on upload.
    const { error: uploadErr } = await supabase.storage
      .from('problem-sets')
      .upload(path, file, { contentType: 'application/pdf' });

    if (uploadErr) {
      setUploading(false);
      setError(
        `Upload failed: ${uploadErr.message}. Make sure the "problem-sets" storage bucket exists (see README).`
      );
      return;
    }

    const { data: urlData } = supabase.storage.from('problem-sets').getPublicUrl(path);

    const { error: insertErr } = await supabase.from('problem_sets').insert({
      competition_id: competitionId,
      division,
      round,
      file_url: urlData.publicUrl,
      file_name: fileName,
    });

    setUploading(false);
    if (insertErr) {
      setError(insertErr.message);
      return;
    }
    setFile(null);
    setUploadForm({ division: '', round: '' });
    load();
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="max-w-3xl mx-auto">
        <span className="bib mb-2 inline-block">{competition?.name ?? '…'}</span>
        <h1 className="font-display text-3xl font-semibold text-navy mb-1">Problems</h1>
        <p className="text-ink/60 mb-6 text-sm">
          Define gradable problems for scoring, and optionally upload the full
          problem set PDF for a division/round.
        </p>

        <AdminNav />

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-sm px-3 py-2 mb-6">
            {error}
          </p>
        )}

        <section className="mb-10">
          <h2 className="font-display text-lg font-semibold text-navy mb-3">
            Add a problem
          </h2>
          <form
            onSubmit={handleSubmit}
            className="border border-navy/10 rounded-sm p-5 grid grid-cols-2 sm:grid-cols-5 gap-3 items-end"
          >
            <label className="block">
              <span className="block text-xs font-medium text-ink/70 mb-1.5">Division *</span>
              <select
                required
                value={form.division}
                onChange={(e) => setForm({ ...form, division: e.target.value })}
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
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-ink/70 mb-1.5">Round *</span>
              <input
                required
                type="text"
                placeholder="Round 1"
                value={form.round}
                maxLength={80}
                onChange={(e) => setForm({ ...form, round: e.target.value })}
                className="input"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-ink/70 mb-1.5">Problem # *</span>
              <input
                required
                type="number"
                min={1}
                max={500}
                value={form.problemNumber}
                onChange={(e) => setForm({ ...form, problemNumber: e.target.value })}
                className="input"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-ink/70 mb-1.5">Max score *</span>
              <input
                required
                type="number"
                min={1}
                max={1000}
                value={form.maxScore}
                onChange={(e) => setForm({ ...form, maxScore: e.target.value })}
                className="input"
              />
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-ink/70 mb-1.5">
                Answer key
              </span>
              <input
                type="text"
                placeholder="Blank if proof-based"
                value={form.answerKey}
                maxLength={500}
                onChange={(e) => setForm({ ...form, answerKey: e.target.value })}
                className="input"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="col-span-2 sm:col-span-5 bg-navy text-paper px-5 py-2.5 rounded-sm text-sm font-medium hover:bg-navy-light transition-colors disabled:opacity-50 justify-self-start"
            >
              {submitting ? 'Adding…' : 'Add problem'}
            </button>
          </form>
        </section>

        <section className="mb-10">
          {loading ? (
            <p className="text-ink/50">Loading…</p>
          ) : problems.length === 0 ? (
            <div className="border border-dashed border-navy/20 rounded-sm px-6 py-10 text-center">
              <p className="text-ink/60">No problems added yet.</p>
            </div>
          ) : (
            <div className="border border-navy/10 rounded-sm overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-navy text-paper text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">Division</th>
                    <th className="px-4 py-3 font-medium">Round</th>
                    <th className="px-4 py-3 font-medium">#</th>
                    <th className="px-4 py-3 font-medium">Max score</th>
                    <th className="px-4 py-3 font-medium">Answer key</th>
                  </tr>
                </thead>
                <tbody>
                  {problems.map((p, i) => (
                    <tr key={p.id} className={i % 2 === 0 ? 'bg-white' : 'bg-paper'}>
                      <td className="px-4 py-3">
                        <span className="bib">{p.division}</span>
                      </td>
                      <td className="px-4 py-3">{p.round}</td>
                      <td className="px-4 py-3">{p.problem_number}</td>
                      <td className="px-4 py-3">{p.max_score}</td>
                      <td className="px-4 py-3 text-ink/60">{p.answer_key ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section>
          <h2 className="font-display text-lg font-semibold text-navy mb-3">
            Upload problem set PDF
          </h2>
          <form
            onSubmit={handleUpload}
            className="border border-navy/10 rounded-sm p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end mb-4"
          >
            <label className="block">
              <span className="block text-xs font-medium text-ink/70 mb-1.5">Division *</span>
              <select
                required
                value={uploadForm.division}
                onChange={(e) => setUploadForm({ ...uploadForm, division: e.target.value })}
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
            </label>
            <label className="block">
              <span className="block text-xs font-medium text-ink/70 mb-1.5">Round *</span>
              <input
                required
                type="text"
                placeholder="Round 1"
                value={uploadForm.round}
                maxLength={80}
                onChange={(e) => setUploadForm({ ...uploadForm, round: e.target.value })}
                className="input"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="block text-xs font-medium text-ink/70 mb-1.5">PDF file *</span>
              <input
                required
                type="file"
                accept="application/pdf"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="input"
              />
            </label>
            <button
              type="submit"
              disabled={uploading || !file}
              className="sm:col-span-4 bg-navy text-paper px-5 py-2.5 rounded-sm text-sm font-medium hover:bg-navy-light transition-colors disabled:opacity-50 justify-self-start"
            >
              {uploading ? 'Uploading…' : 'Upload'}
            </button>
          </form>

          {problemSets.length > 0 && (
            <ul className="space-y-2">
              {problemSets.map((ps) => (
                <li
                  key={ps.id}
                  className="flex items-center justify-between border border-navy/10 rounded-sm px-4 py-2.5 text-sm"
                >
                  <span>
                    <span className="bib mr-2">{ps.division}</span>
                    {ps.round} &middot; {ps.file_name}
                  </span>
                  <a
                    href={ps.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-navy underline underline-offset-4"
                  >
                    View
                  </a>
                </li>
              ))}
            </ul>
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
