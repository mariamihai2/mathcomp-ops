'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/admin', label: 'Registrants' },
  { href: '/admin/judges', label: 'Judges' },
  { href: '/admin/problems', label: 'Problems' },
  { href: '/admin/scoring', label: 'Scoring' },
  { href: '/admin/rankings', label: 'Rankings' },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1 mb-8 border-b border-navy/10">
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
    </nav>
  );
}
