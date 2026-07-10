'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabaseClient';
import { useSession } from '@/lib/useSession';

type Factor = {
  id: string;
  friendly_name?: string | null;
  factor_type: string;
  status: string;
};

export default function SettingsPage() {
  const { session } = useSession();

  const [factors, setFactors] = useState<Factor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Enrollment flow state
  const [enrolling, setEnrolling] = useState(false);
  const [qrCode, setQrCode] = useState<string | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [pendingFactorId, setPendingFactorId] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyStatus, setVerifyStatus] = useState<'idle' | 'submitting' | 'error'>('idle');

  async function loadFactors() {
    setLoading(true);
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) {
      setError(error.message);
    } else {
      setFactors((data.totp as Factor[]) ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadFactors();
  }, []);

  const verifiedFactor = factors.find((f) => f.status === 'verified');

  async function startEnrollment() {
    setError('');
    setEnrolling(true);
    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'Authenticator app',
    });

    if (error) {
      setError(error.message);
      setEnrolling(false);
      return;
    }

    if (data.type !== 'totp') {
      setError('Unexpected factor type returned from enrollment.');
      setEnrolling(false);
      return;
    }

    setPendingFactorId(data.id);
    setQrCode(data.totp.qr_code);
    setSecret(data.totp.secret);
  }

  async function confirmEnrollment(e: React.FormEvent) {
    e.preventDefault();
    if (!pendingFactorId) return;

    setVerifyStatus('submitting');
    const { data: challenge, error: challengeErr } = await supabase.auth.mfa.challenge({
      factorId: pendingFactorId,
    });

    if (challengeErr) {
      setVerifyStatus('error');
      setError(challengeErr.message);
      return;
    }

    const { error: verifyErr } = await supabase.auth.mfa.verify({
      factorId: pendingFactorId,
      challengeId: challenge.id,
      code: verifyCode.trim(),
    });

    if (verifyErr) {
      setVerifyStatus('error');
      setError("That code didn't match — check your authenticator app and try again.");
      return;
    }

    setVerifyStatus('idle');
    setEnrolling(false);
    setQrCode(null);
    setSecret(null);
    setPendingFactorId(null);
    setVerifyCode('');
    setError('');
    loadFactors();
  }

  async function cancelEnrollment() {
    if (pendingFactorId) {
      await supabase.auth.mfa.unenroll({ factorId: pendingFactorId });
    }
    setEnrolling(false);
    setQrCode(null);
    setSecret(null);
    setPendingFactorId(null);
    setVerifyCode('');
    setError('');
  }

  async function disable2fa() {
    if (!verifiedFactor) return;
    const confirmed = window.confirm(
      'Turn off two-factor authentication for this account? You can turn it back on any time.'
    );
    if (!confirmed) return;

    setError('');
    const { error } = await supabase.auth.mfa.unenroll({ factorId: verifiedFactor.id });
    if (error) {
      setError(error.message);
      return;
    }
    loadFactors();
  }

  return (
    <main className="min-h-screen px-6 py-12">
      <div className="max-w-lg mx-auto">
        <Link href="/admin" className="text-sm text-ink/50 hover:text-ink mb-2 inline-block">
          &larr; Back to competitions
        </Link>
        <h1 className="font-display text-3xl font-semibold text-navy mb-1">
          Account settings
        </h1>
        <p className="text-ink/60 mb-8 text-sm">{session?.user.email}</p>

        {error && (
          <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-sm px-3 py-2 mb-4">
            {error}
          </p>
        )}

        <section className="border border-navy/10 rounded-sm p-5">
          <h2 className="font-display text-lg font-semibold text-navy mb-1">
            Two-factor authentication
          </h2>
          <p className="text-sm text-ink/60 mb-4">
            Adds a second step to sign-in using an authenticator app (Google
            Authenticator, Authy, 1Password, etc.), on top of your password.
          </p>

          {loading ? (
            <p className="text-sm text-ink/50">Loading…</p>
          ) : verifiedFactor && !enrolling ? (
            <div className="flex items-center justify-between">
              <span className="text-sm text-green-800 bg-green-50 border border-green-200 rounded-sm px-3 py-1.5">
                Enabled
              </span>
              <button
                onClick={disable2fa}
                className="text-sm text-red-700 hover:text-red-800 underline underline-offset-4"
              >
                Turn off
              </button>
            </div>
          ) : enrolling && qrCode ? (
            <div>
              <p className="text-sm text-ink/70 mb-3">
                Scan this code with your authenticator app:
              </p>
              {/* qr_code from Supabase is an SVG data URI, safe to render directly */}
              <img
                src={qrCode}
                alt="Two-factor authentication QR code"
                className="border border-navy/10 rounded-sm w-48 h-48 mb-3"
              />
              {secret && (
                <p className="text-xs text-ink/50 mb-4 break-all">
                  Can&apos;t scan it? Enter this key manually:{' '}
                  <span className="font-mono text-ink/70">{secret}</span>
                </p>
              )}

              <form onSubmit={confirmEnrollment} className="space-y-3">
                <label className="block">
                  <span className="block text-sm font-medium text-ink/80 mb-1.5">
                    Enter the 6-digit code from your app
                  </span>
                  <input
                    required
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={verifyCode}
                    onChange={(e) => setVerifyCode(e.target.value.replace(/[^0-9]/g, ''))}
                    className="input text-center text-lg tracking-[0.3em]"
                    placeholder="000000"
                  />
                </label>
                <div className="flex gap-3">
                  <button
                    type="submit"
                    disabled={verifyStatus === 'submitting' || verifyCode.length !== 6}
                    className="bg-navy text-paper px-5 py-2.5 rounded-sm text-sm font-medium hover:bg-navy-light transition-colors disabled:opacity-50"
                  >
                    {verifyStatus === 'submitting' ? 'Confirming…' : 'Confirm and enable'}
                  </button>
                  <button
                    type="button"
                    onClick={cancelEnrollment}
                    className="border border-navy/30 text-navy px-5 py-2.5 rounded-sm text-sm font-medium hover:bg-navy/5 transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <button
              onClick={startEnrollment}
              disabled={enrolling}
              className="bg-navy text-paper px-5 py-2.5 rounded-sm text-sm font-medium hover:bg-navy-light transition-colors disabled:opacity-50"
            >
              Enable two-factor authentication
            </button>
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
