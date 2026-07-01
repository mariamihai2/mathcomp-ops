'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';

const LINKS = [
  { href: '/admin', label: 'Registrants' },
  { href: '/admin/judges', label: 'Judges' },
  { href: '/admin/problems', label: 'Problems' },
  { href: '/admin/scoring', label: 'Scoring' },
  { href: '/admin/rankings', label: 'Rankings' },
];

export function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.push('/admin/login');
  }

  return (
    <nav className="flex items-center justify-between mb-8 border-b border-navy/10">
      <div className="flex items-center gap-1">
        {LINKS.map((link) => {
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
      <button
        onClick={handleSignOut}
        className="text-sm text-ink/50 hover:text-ink px-4 py-2.5"
      >
        Sign out
      </button>
    </nav>
  );
}
