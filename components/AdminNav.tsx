'use client';

import Link from 'next/link';
import { usePathname, useRouter, useParams } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';

export function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();
  const params = useParams();
  const competitionId = params?.competitionId as string | undefined;

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push('/admin/login');
  }

  const links = competitionId
    ? [
        { href: `/admin/${competitionId}`, label: 'Registrants' },
        { href: `/admin/${competitionId}/judges`, label: 'Judges' },
        { href: `/admin/${competitionId}/problems`, label: 'Problems' },
        { href: `/admin/${competitionId}/scoring`, label: 'Scoring' },
        { href: `/admin/${competitionId}/certificates`, label: 'Certificates' },
        { href: `/admin/${competitionId}/rankings`, label: 'Rankings' },
      ]
    : [];

  return (
    <nav className="flex items-center justify-between mb-8 border-b border-navy/10">
      <div className="flex items-center gap-1">
        {competitionId && (
          <Link
            href="/admin"
            className="px-4 py-2.5 text-sm font-medium text-ink/40 hover:text-ink transition-colors"
          >
            &larr; All competitions
          </Link>
        )}
        {links.map((link) => {
          const active = pathname === link.href;
          return (
            <Link
              key={link.href}
              href={link.href}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors ${
                active
                  ? 'border-navy text-navy'
                  : 'border-transparent text-ink/50 hover:text-ink'
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </div>
      <div className="flex items-center gap-3">
        <Link
          href="/admin/settings"
          className={`text-sm px-4 py-2.5 transition-colors ${
            pathname === '/admin/settings'
              ? 'text-navy font-medium'
              : 'text-ink/50 hover:text-ink'
          }`}
        >
          Security
        </Link>
        <button
          onClick={handleSignOut}
          className="text-sm text-ink/50 hover:text-ink px-4 py-2.5"
        >
          Sign out
        </button>
      </div>
    </nav>
  );
}
