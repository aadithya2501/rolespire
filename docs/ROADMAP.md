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
| 7 | Hardening | Rate limits review, **trusted proxies config** (behind a load balancer/CDN every user would otherwise share one per-IP limit), security review, seeders, README, deployment guide | Pending |
| 8 | **Email & notifications** | SMTP, queue worker, email verification enforcement, new-applicant + status-change emails, "listing expired" email (event exists since Phase 2), HTML templates, notification preferences | **Planned — required** |

## Deferred (post-MVP)
- Admin moderation panel (`admin` role already reserved)
- Multi-recruiter company teams
- Meilisearch via Laravel Scout
- Employer ↔ applicant messaging
- Currency conversion for cross-currency salary filtering
