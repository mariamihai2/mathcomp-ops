# Security Runbook

## Network Edge

Use Cloudflare in front of the Vercel deployment.

- DNS: proxy the production hostname through Cloudflare.
- SSL/TLS: set mode to Full (strict), enable Always Use HTTPS, and keep HSTS enabled.
- WAF: enable the Cloudflare managed ruleset, OWASP Core Ruleset, and exposed-credential checks.
- DDoS: keep Cloudflare HTTP DDoS protection enabled. Layer 3/4 protection is handled by Cloudflare for proxied traffic.
- Bots: enable Bot Fight Mode or Super Bot Fight Mode. Add a managed challenge for suspicious traffic on `/admin/*`, `/admin/login`, and `/register/*`.
- Rate limiting: add Cloudflare rate limiting rules for `/admin/login`, `/admin/verify-2fa`, `/register/*`, and Supabase-facing storage upload paths.

## App Headers

Security headers are set in `next.config.js`, including CSP, HSTS in production, frame denial, MIME sniffing protection, referrer policy, and permissions policy.

## Auth

The app currently uses Supabase Auth with optional TOTP MFA. Organizer data access is enforced by Supabase RLS and MFA-aware restrictive policies.

Keep these Supabase Auth settings enabled:

- Require strong passwords.
- Enable leaked-password protection if available on the project plan.
- Set production site URL and allow-listed redirect URLs only.
- Disable unused external providers.

## Data

Supabase Row Level Security is the primary data boundary. Run migrations through `005_security_hardening.sql` to add database-side field constraints and stricter storage upload checks.

Use Supabase connection strings with TLS enabled for any server-side database access. This app currently uses the Supabase JS API from the browser, which connects over HTTPS.

## Secrets

Do not store production secrets in `.env.local` or GitHub.

- Vercel: store `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, Supabase keys, and Sentry source-map credentials in Project Settings > Environment Variables.
- GitHub: store CI/CD secrets in GitHub Actions Secrets, not repository files.
- Supabase: keep service-role keys out of the frontend. Only the anon key may be exposed to the browser.
- Rotation: rotate Supabase and Sentry tokens after any accidental exposure.

## Monitoring

Sentry is initialized for browser, server, and edge runtime errors. Set the Sentry env vars in Vercel before production deployment.

Recommended alerts:

- Error rate above baseline for 5 minutes.
- New issue in production.
- Repeated auth failures around `/admin/login`.
- Spike in 4xx/5xx traffic from one IP, ASN, or country.
