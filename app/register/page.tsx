import Link from 'next/link';

export default function RegisterIndexPage() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-sm text-center">
        <span className="bib mb-6 inline-block">REGISTRATION</span>
        <h1 className="font-display text-2xl font-semibold text-navy mb-3">
          Looking for a registration link?
        </h1>
        <p className="text-ink/60 mb-6 text-sm">
          Each competition has its own registration link, in the form{' '}
          <code className="text-navy">/register/[competition-name]</code>.
          Check with your competition organizer for the exact link, or
          look for it in an email or announcement.
        </p>
        <Link href="/" className="text-navy font-medium underline underline-offset-4">
          Back to home
        </Link>
      </div>
    </main>
  );
}
