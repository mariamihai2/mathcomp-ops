'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';

export default function Verify2faPage() {
  const router = useRouter();
  const [factorId, setFactorId] = useState<string | null>(null);
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'submitting' | 'error'>(
    'loading'
  );
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let mounted = true;

    async function start() {
      // Confirm there's actually a password-verified session first — this
      // page is meaningless without one, since it needs an existing aal1
      // session to step up from.
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData.session) {
        router.replace('/admin/login');
        return;
      }

      const { data: factorsData, error: factorsErr } = await supabase.auth.mfa.listFactors();
      if (!mounted) return;

      if (factorsErr) {
        setErrorMsg(factorsErr.message);
        setStatus('error');
        return;
      }

      const totpFactor = factorsData.totp.find((f) => f.status === 'verified');
      if (!totpFactor) {
        // No verified factor — nothing to step up to, so this account
        // doesn't actually require 2FA. Just continue in.
        router.replace('/admin');
        return;
      }

      const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({
        factorId: totpFactor.id,
      });
      if (!mounted) return;

      if (challengeErr) {
        setErrorMsg(challengeErr.message);
        setStatus('error');
        return;
      }

      setFactorId(totpFactor.id);
      setChallengeId(challenge.id);
      setStatus('ready');
    }

    start();
    return () => {
      mounted = false;
    };
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!factorId || !challengeId) return;

    setStatus('submitting');
    setErrorMsg('');

    const { error } = await supabase.auth.mfa.verify({
      factorId,
      challengeId,
      code: code.trim(),
    });

    if (error) {
      setStatus('ready');
      setErrorMsg('That code didn\'t work — check your authenticator app and try again.');
      return;
    }

    router.push('/admin');
  }

  async function handleCancel() {
    await supabase.auth.signOut();
    router.push('/admin/login');
  }

  if (status === 'loading') {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-ink/40 text-sm">Loading&hellip;</p>
      </main>
    );
  }

  if (status === 'error' && !factorId) {
    return (
      <main className="min-h-screen flex items-center justify-center px-6">
        <div className="max-w-sm text-center">
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-sm px-3 py-2 mb-4">
            {errorMsg}
          </p>
          <Link href="/admin/login" className="text-navy font-medium underline underline-offset-4">
            Back to sign in
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-sm w-full">
        <span className="bib mb-4 inline-block">TWO-FACTOR VERIFICATION</span>
        <h1 className="font-display text-2xl font-semibold text-navy mb-3">
          Enter your authenticator code
        </h1>
        <p className="text-ink/60 text-sm mb-6">
          Open your authenticator app and enter the 6-digit code for this
          account.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            required
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, ''))}
            className="input text-center text-2xl tracking-[0.5em] font-medium"
            placeholder="000000"
          />

          {errorMsg && status === 'ready' && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-sm px-3 py-2">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={status === 'submitting' || code.length !== 6}
            className="w-full bg-navy text-paper px-6 py-3 rounded-sm font-medium hover:bg-navy-light transition-colors disabled:opacity-50"
          >
            {status === 'submitting' ? 'Verifying…' : 'Verify'}
          </button>
        </form>

        <button
          onClick={handleCancel}
          className="text-xs text-ink/40 hover:text-ink mt-6 block mx-auto"
        >
          Not you? Sign out
        </button>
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
