# Rolespire

[![Tests](https://github.com/aadithya2501/rolespire/actions/workflows/tests.yml/badge.svg)](https://github.com/aadithya2501/rolespire/actions/workflows/tests.yml)

**A full-stack job portal for India and beyond.** Job seekers search, save and apply with a
resume; employers post jobs and move applicants through a hiring board; admins moderate scam
listings. Pay is shown first on every job, in rupees or any currency.

Laravel 12 API + React 19 single-page app, built with as few libraries as possible: no UI kit,
no icon, date or state library. 330 backend and 472 frontend tests.

![Job search with filters](docs/screenshots/02-search.png)

| Job page | On a phone | Applicant board |
|---|---|---|
| ![Job page](docs/screenshots/03-job.png) | ![Job page on a phone](docs/screenshots/04-job-phone.png) | ![Employer's applicant board](docs/screenshots/07-applicant-board.png) |
| **Job seeker's home** | **Employer overview** | **Admin: reported jobs** |
| ![Job seeker home](docs/screenshots/05-seeker-home.png) | ![Employer overview](docs/screenshots/06-employer-overview.png) | ![Admin reports queue](docs/screenshots/08-admin-reports.png) |

## What it does

- **Job seekers:**
  - search by keyword, city, pay, job type, work mode, experience and industry, with suggestions as they type;
  - save jobs, keep up to five resumes (PDF/DOCX), apply in a minute, and follow each application's stages;
  - see a profile-strength score with tips.
- **Employers:**
  - a company page, a rich-text job editor, publish / close / reopen / archive, and auto-expiry;
  - an applicant board (drag or keyboard) with notes, and a dashboard.
- **Admins:**
  - a queue of reported jobs (held automatically after three reports);
  - remove or restore listings, suspend or restore accounts, and an append-only activity record.
- **Privacy:**
  - consent at sign-up, "Download your data" (a ZIP) and "Delete account";
  - deletion erases every personal field and file, while employers keep an empty "Deleted applicant" trace.
- **Everywhere:**
  - email notifications with per-type settings and one-click unsubscribe;
  - sharing with pay-first link previews and a generated picture per job;
  - installable as an app, light and dark themes, WCAG 2.2 AA.

## Engineering highlights

- **One visibility rule** decides every public place (search, job pages, sitemap, share pictures,
  saved jobs…), so a held or removed listing can't leak anywhere; a test walks every place.
- **Security:**
  - Sanctum cookie sessions with CSRF, per-record policies, and rate limits on every change;
  - a content security policy with a per-request nonce;
  - resumes checked by content and stored privately;
  - job descriptions sanitised on the server and again in the browser;
  - a honeypot plus an optional captcha.
- **Concurrency:** row locks make three simultaneous reports hold a listing exactly once; the
  database enforces one application per job.
- **Performance budget:** first-load JavaScript stays under 126 kB (gzip), checked by
  `npm run budget`; pages and rarely used parts load on demand.
- **Accessibility:**
  - the board, combobox and dialogs all work by keyboard;
  - focus goes back to what opened a dialog;
  - errors are announced to screen readers.
- **Documented decisions:** 81 numbered decisions with their reasons
  ([docs/decisions.md](docs/decisions.md)), and a design note, plan, review and report for each
  phase ([docs/superpowers](docs/superpowers)).

## Tech stack

| | |
|---|---|
| Backend | PHP 8.3, Laravel 12, Sanctum, MySQL (FULLTEXT search), queues, scheduler |
| Frontend | React 19, React Router 8, Vite, SCSS modules, design tokens |
| Testing | PHPUnit (SQLite + MySQL), Vitest + Testing Library, Pint, ESLint |

## Documentation

- Architecture & schema: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- API reference: [docs/api.md](docs/api.md)
- **Putting it on a server: [docs/deployment.md](docs/deployment.md)**
- Roadmap: [docs/ROADMAP.md](docs/ROADMAP.md)
- Decisions: [docs/decisions.md](docs/decisions.md)

## Requirements

PHP 8.3+ (with `fileinfo`, `zip`, `intl`, and `gd` with FreeType for the share pictures),
Composer 2, Node 20+, MySQL 8.

## Setup

```powershell
# Backend
cd backend
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan storage:link
php artisan serve --host=localhost --port=8010
# optional, closes expired listings hourly:
php artisan schedule:work
# optional, sends queued emails (they are written to storage/logs/laravel.log in development):
php artisan queue:work

# Frontend (second terminal)
cd frontend
npm install
npm run dev     # http://localhost:5173 (hot reload, talks to the API on :8010)
```

**Two ways to run the site:**
- **Development:** `npm run dev` and open http://localhost:5173.
- **As in production:** `npm run build` in `frontend` writes the app to `backend/public/spa`;
  Laravel then serves the whole site at http://localhost:8010, adding per-page titles, link
  previews and Google for Jobs data. Rebuild after frontend changes.

Create the databases first: `job_portal` (app) and `job_portal_test` (MySQL-specific tests).

Demo accounts (`php artisan db:seed`, never created in production): `seeker@jobportal.test`
and `employer@jobportal.test`, both with the password `Password1`. The employer owns
"Kaveri Labs" with six demo jobs; the job seeker has a profile, a resume and two applications
(one at the interview stage). Both are already email-confirmed.

Emails (confirm email, password reset, applicant and application updates) are queued: run
`php artisan queue:work` and they are written to `backend/storage/logs/laravel.log` in
development (mail driver `log`). Production sends them over SMTP; see
[docs/deployment.md](docs/deployment.md).

## Tests & quality

```powershell
cd backend;  php artisan test;  vendor\bin\pint --test;  composer audit
cd frontend; npm test;          npm run lint;            npm audit --omit=dev
cd frontend; npm run build;     npm run budget    # first-load JavaScript stays within 126.0 kB
```

The backend suite runs on SQLite, except `tests/Feature/MySql`, which needs the
`job_portal_test` MySQL database (it is skipped when MySQL is unreachable).

## Project layout

```
backend/
  app/Actions/        one class per business operation (apply, change stage, save job…)
  app/Http/           controllers (thin), form requests (validation), resources (JSON shape)
  app/Policies/       who may see or change what
  app/Support/        search, LIKE escaping, resume storage, page tags, deployment helpers
  routes/api.php      every endpoint, grouped by role
  tests/Feature/      API, page and production-safety tests
frontend/src/
  api/                fetch-based API client (cookies + CSRF) and one module per area
  components/         hand-built UI kit (buttons, fields, dialogs, tabs, timeline…)
  features/           pages by area: jobs, seeker, employer, admin, account, legal, auth, home
  styles/             design tokens (light and dark), base styles
docs/                 architecture, API, decisions, roadmap, deployment
```

## Security in brief

Cookie sessions with CSRF protection (Sanctum); roles and per-record policies on every
endpoint; resumes checked by content and stored privately; job descriptions sanitised on
the server and again in the browser; a content security policy with a per-request nonce and
the usual security headers; rate limits on sign-in, uploads, applying, password changes and
every other change. Details: [docs/decisions.md](docs/decisions.md) and
[docs/deployment.md](docs/deployment.md).

## Licence

[MIT](LICENSE) © 2026 Aadithya S Bhaskar
