'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let mounted = true;

    async function check() {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      if (!data.session) {
        router.replace('/admin/login');
        return;
      }

      // A session existing isn't enough on its own — if this account has
      // 2FA enrolled, the session needs to be stepped up to aal2 before
      // it's treated as fully authenticated. Without this check, someone
      // with only a password-verified (aal1) session could navigate
      // straight here and skip entering a code entirely.
      const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
        router.replace('/admin/verify-2fa');
        return;
      }

      setChecked(true);
    }

    check();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) router.replace('/admin/login');
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [router]);

  if (!checked) {
    return (
      <main className="min-h-screen flex items-center justify-center">
        <p className="text-ink/50 text-sm">Checking access&hellip;</p>
      </main>
    );
  }

  return <>{children}</>;
}
