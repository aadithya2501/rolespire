# Roadmap

Each phase follows: **Plan → Feedback → Execute → Unit/feature tests → Review → Iterate.**

| # | Phase | Scope | Status |
|---|---|---|---|
| 0 | Foundation | Scaffold backend + frontend, Sanctum/CORS, design tokens, base primitives, fetch client, smoke tests | Done |
| 1 | Auth & roles | Register (seeker/employer), login/logout, `/auth/me`, role guards (API + SPA), password reset (log mailer) | Done |
| 2 | Employer job management | Company profile + logo, rich-text job editor, publish/close/reopen/archive/restore, auto-expiry, employer listings table | Done |
| 3 | Job search | Public search (FULLTEXT, location, type, mode, level, industry, salary + currency, sorting, URL filters), job and company pages, Laravel-served app with JobPosting data + sitemap, design pass | Done |
| 4 | Applications & resumes | Resume upload/manage (PDF/DOCX), apply flow, resume snapshot, status stages + timeline, domain events, employer applicant list + detail (pulled forward from 5) | Done |
| 5 | Dashboards | Seeker overview + profile, employer overview with pipeline, applicants across jobs, account (name, password) | Done |
| 6 | Polish | Saved jobs, For employers page, safe downloads, portable search escaping, contrast + keyboard check (light and dark), asset caching | Done |
| 7 | Hardening | Dependency patches (7 advisories), security headers + CSP nonce, rate limit on every change, trusted proxies, production guard + env template, no demo data in production, security review, README, deployment guide | Done |
| 8 | **Email & notifications** | Queued email (SMTP), email confirmation gating applying and publishing, new-applicant / withdrew / listing-expired / application-update / receipt / password emails, per-role settings, one-click unsubscribe, branded templates | Done |
| R | **Redesign: Pay-first** | New look (Anek Latin + Mukta, peacock + marigold, pay first), signed-in shell with rail and bottom tabs, search with the job beside the list, phone Save · Share · Apply bar, applicant board, loading/empty/error states with retry everywhere, sharing with pay-first link previews and a picture per job, fonts preloaded, first-load budget kept | Done |
| 9 | Polish & reach | Wider working pages, profile strength, search suggestions, install as an app, bot protection (honeypot; optional captcha) | Done |
| 10 | **Moderation** | Report a job, automatic hold after three reports, admin area (reports queue, job review, accounts, activity), remove/restore listings, suspend/restore accounts, append-only record, employer and applicant notices, `rolespire:admin` command | Done |
| 11 | **Privacy & deletion** | Privacy policy and terms pages, consent at sign-up, download your data, delete your account (employers keep an empty trace) | Done |

## Deferred (post-MVP)
- Multi-recruiter company teams
- Meilisearch via Laravel Scout
- Employer ↔ applicant messaging
- Currency conversion for cross-currency salary filtering
