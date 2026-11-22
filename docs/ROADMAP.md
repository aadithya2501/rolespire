# Roadmap

Each phase follows: **Plan → Feedback → Execute → Unit/feature tests → Review → Iterate.**

| # | Phase | Scope | Status |
|---|---|---|---|
| 0 | Foundation | Scaffold backend + frontend, Sanctum/CORS, design tokens, base primitives, fetch client, smoke tests | Done — in review |
| 1 | Auth & roles | Register (seeker/employer), login/logout, `/auth/me`, role guards (API + SPA), password reset (log mailer) | Pending |
| 2 | Employer job management | Company profile + logo, create/edit/publish/close/archive listings, employer listings table | Pending |
| 3 | Job search | Public search: keyword (FULLTEXT), location, job type, work mode, salary range + currency, industry, experience; sorting; URL-synced filters; job detail | Pending |
| 4 | Applications & resumes | Resume upload/manage (PDF/DOCX), apply flow, resume snapshot, status state machine + timeline, domain events | Pending |
| 5 | Dashboards | Seeker: profile, resumes, applications. Employer: stats, applicant pipeline, resume download | Pending |
| 6 | Polish | Saved jobs, empty/error states, a11y audit, dark mode, performance | Pending |
| 7 | Hardening | Rate limits review, security review, seeders, README, deployment guide | Pending |
| 8 | **Email & notifications** | SMTP, queue worker, email verification enforcement, new-applicant + status-change emails, HTML templates, notification preferences | **Planned — required** |

## Deferred (post-MVP)
- Admin moderation panel (`admin` role already reserved)
- Multi-recruiter company teams
- Meilisearch via Laravel Scout
- Employer ↔ applicant messaging
- Currency conversion for cross-currency salary filtering
