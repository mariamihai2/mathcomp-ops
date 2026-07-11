'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { useSession } from '@/lib/useSession';
import { cleanEmail } from '@/lib/security';

export default function LoginPage() {
  const router = useRouter();
  const { session, loading: sessionLoading } = useSession();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'submitting' | 'error'>('idle');
  const [errorMsg, setErrorMsg] = useState('');
  const [needsStepUp, setNeedsStepUp] = useState(false);

  useEffect(() => {
    if (!session) {
      setNeedsStepUp(false);
      return;
    }
    supabase.auth.mfa.getAuthenticatorAssuranceLevel().then(({ data }) => {
      if (data && data.nextLevel === 'aal2' && data.currentLevel !== 'aal2') {
        setNeedsStepUp(true);
        router.replace('/admin/verify-2fa');
      }
    });
  }, [session, router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus('submitting');
    setErrorMsg('');

    const cleanedEmail = cleanEmail(email);
    if (!cleanedEmail) {
      setStatus('error');
      setErrorMsg('Enter a valid email and password.');
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: cleanedEmail,
      password,
    });

    if (error) {
      setStatus('error');
      setErrorMsg('Enter a valid email and password.');
      return;
    }

    // Password is correct, but if this account has 2FA enrolled, the
    // session is only at aal1 (password only) until a TOTP code is also
    // verified. currentLevel/nextLevel differing means a step-up is
    // required before the account should be treated as fully signed in.
    const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
      router.push('/admin/verify-2fa');
      return;
    }

    router.push('/admin');
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  if (sessionLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-ink/40 text-sm">Loading…</p>
      </main>
    );
  }

  if (session && needsStepUp) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-ink/40 text-sm">Redirecting to verification&hellip;</p>
      </main>
    );
  }

  if (session && !needsStepUp) {
    return (
      <main className="min-h-screen flex items-center justify-center px-6">
        <div className="max-w-sm text-center">
          <span className="bib mb-6 inline-block">SIGNED IN</span>
          <h1 className="font-display text-2xl font-semibold text-navy mb-3">
            You&apos;re signed in
          </h1>
          <p className="text-ink/60 mb-6 text-sm">{session.user.email}</p>
          <div className="flex items-center justify-center gap-4">
            <Link
              href="/admin"
              className="bg-navy text-paper px-5 py-2.5 rounded-sm text-sm font-medium hover:bg-navy-light transition-colors"
            >
              Go to dashboard
            </Link>
            <button
              onClick={handleSignOut}
              className="border border-navy/30 text-navy px-5 py-2.5 rounded-sm text-sm font-medium hover:bg-navy/5 transition-colors"
            >
              Sign out
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-sm w-full">
        <Link href="/" className="text-sm text-ink/50 hover:text-ink mb-6 inline-block">
          &larr; Back
        </Link>
        <span className="bib mb-4 inline-block">ORGANIZER SIGN IN</span>
        <h1 className="font-display text-2xl font-semibold text-navy mb-6">
          Sign in to manage your competition
        </h1>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block">
            <span className="block text-sm font-medium text-ink/80 mb-1.5">Email</span>
            <input
              required
              type="email"
              value={email}
              maxLength={254}
              onChange={(e) => setEmail(e.target.value)}
              className="input"
              autoComplete="email"
            />
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-ink/80 mb-1.5">Password</span>
            <input
              required
              type="password"
              value={password}
              minLength={8}
              onChange={(e) => setPassword(e.target.value)}
              className="input"
              autoComplete="current-password"
            />
          </label>

          {status === 'error' && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-sm px-3 py-2">
              {errorMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={status === 'submitting'}
            className="w-full bg-navy text-paper px-6 py-3 rounded-sm font-medium hover:bg-navy-light transition-colors disabled:opacity-50"
          >
            {status === 'submitting' ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <p className="text-xs text-ink/40 mt-6">
          Organizer accounts are created in the Supabase dashboard under
          Authentication → Users. See the README for setup instructions.
        </p>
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
