import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col">
      <header className="border-b border-navy/10 px-6 py-5 flex items-center justify-between">
        <span className="font-display text-lg font-semibold text-navy">
          Competition Ops
        </span>
        <Link
          href="/admin"
          className="text-sm font-medium text-navy/70 hover:text-navy transition-colors"
        >
          Organizer login
        </Link>
      </header>

      <section className="flex-1 flex items-center">
        <div className="max-w-3xl mx-auto px-6 py-20 text-center">
          <span className="bib mb-6 inline-block">ROUND 1 · REGISTRATION OPEN</span>
          <h1 className="font-display text-5xl md:text-6xl font-semibold text-navy leading-[1.05] mb-6">
            Run your math competition
            <br />
            without the spreadsheet chaos.
          </h1>
          <p className="text-lg text-ink/70 max-w-xl mx-auto mb-10">
            Registration, problem distribution, scoring, and conflict-of-interest
            checks for judges &mdash; in one place, built by someone who&apos;s
            actually run one of these.
          </p>
          <div className="flex items-center justify-center gap-4">
            <Link
              href="/admin"
              className="bg-navy text-paper px-6 py-3 rounded-sm font-medium hover:bg-navy-light transition-colors"
            >
              Organizer dashboard
            </Link>
            <Link
              href="/register"
              className="border border-navy text-navy px-6 py-3 rounded-sm font-medium hover:bg-navy hover:text-paper transition-colors"
            >
              I have a registration link
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-navy/10 px-6 py-4 text-center text-xs text-ink/40">
        Built for small and mid-size competitions.
      </footer>
    </main>
  );
}
