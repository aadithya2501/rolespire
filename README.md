# Hireline

A job portal for India and beyond: job seekers search jobs (by city, pay, job type and work
mode, with salaries in rupees or any currency), save them, apply with a resume and follow each
application; employers post jobs and move applicants through stages. Pay is shown first on
every job, and job links can be shared to WhatsApp, LinkedIn, X or email, previewing with the
pay and a picture of the job.

Laravel 12 API + React 19 app, built with as few libraries as possible (no UI kit, no icon
or date library). Laravel serves the built app, so the whole site is one origin.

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
  features/           pages by area: jobs, seeker, employer, account, auth, home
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
