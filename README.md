# Job Portal

Laravel 12 API + React 19 SPA. India-first, multi-currency job portal for job seekers and employers.

- Architecture & schema: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- API reference: [docs/api.md](docs/api.md)
- Roadmap: [docs/ROADMAP.md](docs/ROADMAP.md)
- Decisions: [docs/decisions.md](docs/decisions.md)

## Requirements

PHP 8.3+, Composer 2, Node 20+, MySQL 8.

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

# Frontend (second terminal)
cd frontend
npm install
npm run dev     # http://localhost:5173
```

Create the databases first: `job_portal` (app) and `job_portal_test` (MySQL-specific tests).

Demo accounts (`php artisan db:seed`): `seeker@jobportal.test` and `employer@jobportal.test`,
both with the password `Password1`. The employer owns "Kaveri Labs" with six demo jobs
(published, closed and draft; INR and AED; yearly and monthly pay). Password-reset emails are written to
`backend/storage/logs/laravel.log` in development (mail driver `log`).

## Tests & quality

```powershell
cd backend;  php artisan test;  vendor\bin\pint --test
cd frontend; npm test;          npm run lint
```
