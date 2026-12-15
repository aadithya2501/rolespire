# API Reference — `/api/v1`

All requests/responses are JSON. Authenticated requests use the Sanctum session cookie;
the SPA must first call `GET /sanctum/csrf-cookie` and send the `X-XSRF-TOKEN` header.

**Error envelope**
```json
{ "message": "The given data was invalid.", "errors": { "email": ["The email has already been taken."] } }
```
Status codes: `200/201` success, `204` no content, `401` unauthenticated, `403` forbidden,
`404` not found, `409` conflict (e.g. duplicate application), `422` validation, `429` rate limited.

**Pagination** — list endpoints accept `page`, `per_page` (max 50) and return:
```json
{ "data": [], "meta": { "current_page": 1, "last_page": 4, "per_page": 20, "total": 73 } }
```

## Endpoints

| Method | Endpoint | Access | Phase |
|---|---|---|---|
| GET | `/health` | public | 0 |
| POST | `/auth/register` | guest | 1 |
| POST | `/auth/login` | guest | 1 |
| POST | `/auth/logout` | auth | 1 |
| GET | `/auth/me` | auth | 1 |
| POST | `/auth/forgot-password` | guest | 1 |
| POST | `/auth/reset-password` | guest | 1 |
| GET | `/jobs` | public | 3 |
| GET | `/jobs/{slug}` | public | 3 |
| GET | `/reference-data` | public | 2 |
| GET | `/skills?q=` | public | 2 |
| GET | `/search-suggestions?q=&field=` | public | 9 |
| GET | `/companies/{slug}` | public | 3 |
| GET / PUT | `/employer/company` | employer | 2 |
| GET | `/employer/jobs?status=` | employer | 2 |
| POST | `/employer/jobs` | employer | 2 |
| GET / PUT | `/employer/jobs/{id}` | owner | 2 |
| PATCH | `/employer/jobs/{id}/status` | owner | 2 |
| GET | `/employer/jobs/{id}/applications?status=&per_page=` | owner | 5 |
| GET | `/employer/applications/{id}` | owner | 5 |
| PATCH | `/employer/applications/{id}/status` | owner | 4 |
| GET | `/employer/applications/{id}/resume` | owner | 4 |
| GET | `/employer/stats` | employer | 5 |
| GET / PUT | `/seeker/profile` | seeker | 5 |
| GET / POST | `/seeker/resumes` | seeker | 4 |
| PATCH / DELETE | `/seeker/resumes/{id}` | owner | 4 |
| GET | `/seeker/resumes/{id}/download` | owner | 4 |
| POST | `/jobs/{id}/apply` | seeker | 4 |
| GET | `/seeker/applications` | seeker | 4 |
| GET | `/seeker/applications/{id}` | owner | 4 |
| PATCH | `/seeker/applications/{id}/withdraw` | owner | 4 |
| GET / POST / DELETE | `/seeker/saved-jobs` | seeker | 6 |

### `GET /jobs` query parameters
| param | type | example |
|---|---|---|
| `q` | string | `react developer` |
| `country` | ISO alpha-2 | `IN` |
| `location` | string (city/state, partial match; `Remote` = remote jobs) | `Bengaluru` |
| `employment_type[]` | enum | `full_time` |
| `work_mode[]` | enum | `remote` |
| `industry[]` | slug | `information-technology` |
| `experience_level[]` | enum | `mid` |
| `currency` | ISO 4217 (default `INR`) | `INR` |
| `salary_min`, `salary_max` | int, annual, in `currency` | `600000` |
| `pay_shown` | boolean: only jobs whose employer shows an amount | `1` |
| `sort` | `relevance` (default with `q`) \| `newest` (default) \| `salary` | `newest` |
| `page` | int, 20 per page | `2` |
| `per_page` | int 1–20 (default 20); smaller pages only, e.g. `1` to read `meta.total` | `1` |

Rules: only **open** jobs (published and not past `expires_at`). Keywords use MySQL FULLTEXT on
title + description (LIKE fallback for words under 3 characters) and also match company names.
A salary filter compares **yearly** amounts in **one** currency and matches any overlap; jobs
with a hidden salary never match a salary filter and sort last by salary.

**Public job object**
```json
{ "id": 1, "slug": "senior-react-developer-bengaluru-hu7tfk", "title": "Senior React Developer",
  "company": { "name": "Kaveri Labs", "slug": "kaveri-labs", "logo_url": null },
  "industry": { "name": "Information Technology & Software", "slug": "information-technology-software" },
  "employment_type": "full_time", "employment_type_label": "Full-time",
  "work_mode": "hybrid", "work_mode_label": "Hybrid",
  "experience_level": "senior", "experience_level_label": "Senior (5–10 yrs)",
  "location_city": "Bengaluru", "location_state": "Karnataka", "location_country": "IN",
  "salary": { "min": 1800000, "max": 2800000, "currency": "INR", "period": "year" },
  "excerpt": "Join the team building…", "is_open": true,
  "published_at": "…", "expires_at": "…" }
```
`salary` is `null` when hidden or not given. Lists carry `excerpt`; the job page carries
`description` (sanitised HTML) and `skills` instead.

### `GET /jobs/{slug}`
`{ "data": Job, "more_from_company": [Job], "viewer_application": null | { id, status, status_label, applied_at } }`
(up to 4 related; `viewer_application` is set for a signed-in job seeker who applied). Published **and closed** jobs are
viewable (`is_open: false` for closed); drafts and archived jobs are `404`.

### `GET /companies/{slug}`
`{ "data": { name, slug, industry, size_label, website, logo_url, description, headquarters_* },
"jobs": [Job] }` — open jobs only, newest first.

## Pages served by Laravel (Phase 3)

Laravel serves the built React app (`frontend` → `backend/public/spa`) for every page URL and
adds page-specific head tags, so link previews and crawlers see real content:

| URL | Head tags | Status |
|---|---|---|
| `/jobs/{slug}` (open) | job title, description, canonical, Open Graph, **JobPosting JSON-LD** | 200 |
| `/jobs/{slug}` (closed) | as above, `noindex`, no JSON-LD | 200 |
| `/jobs/{slug}` (other) | "Job not found", `noindex` | 404 |
| `/companies/{slug}` | company name and description | 200 / 404 |
| `/employer/*`, `/seeker`, sign-in pages | defaults, `noindex` | 200 |
| unknown paths | "Page not found", `noindex` | 404 |
| `/robots.txt` | private areas disallowed, `Sitemap:` line | 200 |
| `/sitemap.xml` | home, `/jobs`, every open job and its company | 200 |

---

## Authentication (Phase 1)

Session-based (Sanctum SPA mode). Every write first needs the CSRF cookie:
`GET /sanctum/csrf-cookie` → sets `XSRF-TOKEN`; send it back as `X-XSRF-TOKEN`.
Requests must come from a stateful origin (`SANCTUM_STATEFUL_DOMAINS`) with `credentials: 'include'`.

**User object** (returned as `{ "data": User }`)
```json
{
  "id": 7,
  "name": "Priya Nair",
  "email": "priya@example.com",
  "role": "employer",
  "role_label": "Employer",
  "avatar_url": null,
  "email_verified": false,
  "created_at": "2026-11-22T06:10:00+00:00"
}
```

### `POST /auth/register` — guest · throttle 10/min/IP
```json
{ "name": "Priya Nair", "email": "priya@example.com", "password": "Secret123",
  "password_confirmation": "Secret123", "role": "employer" }
```
`201` → `{ "data": User }` and the user is signed in.
`422` on validation (`role` must be `seeker` or `employer`; password ≥ 8 chars, mixed case, a number; email unique).
`409` if already signed in.
Also: `website` must be empty or absent (a field people never see; bots fill it → `422`); when the
robot check is on (`CAPTCHA_PROVIDER`), `captcha_token` is required and checked with the provider (`422` on `captcha_token` otherwise).

### `POST /auth/login` — guest · throttle 10/min/IP + 5 failures/min per email+IP
```json
{ "email": "priya@example.com", "password": "Secret123", "remember": true }
```
`200` → `{ "data": User }`. Wrong credentials → `422` with `errors.email` (same message
whether or not the email exists). Too many failures → `429`. Already signed in → `409`.

### `POST /auth/logout` — auth
`204`. Invalidates the session and rotates the CSRF token.

### `GET /auth/me` — auth
`200` → `{ "data": User }`, or `401` when signed out.

### `POST /auth/forgot-password` — throttle 10/min/IP
`{ "email": "priya@example.com" }` → always `200`
`{ "message": "If an account exists for that email, we have sent a link to reset the password." }`.
The emailed link opens `FRONTEND_URL/reset-password?token=…&email=…`. Tokens expire after 60 minutes.
The same `website` and `captcha_token` rules as sign-up apply.

### `POST /auth/reset-password` — throttle 10/min/IP
```json
{ "token": "…", "email": "priya@example.com", "password": "NewSecret1", "password_confirmation": "NewSecret1" }
```
`200` → `{ "message": "Your password has been reset." }` and every existing session for the
account is ended. Invalid/expired token → `422` with `errors.email`.

---

## Reference data (Phase 2)

### `GET /reference-data` — public, cacheable (5 min)
Every dropdown option in one request. Country/currency **names** are rendered client-side
with `Intl.DisplayNames`, so only codes are sent.
```json
{ "data": {
  "industries": [{ "id": 1, "name": "Information Technology & Software", "slug": "information-technology-software" }],
  "currencies": ["INR", "USD", "EUR", "…"],
  "countries": ["AD", "AE", "…", "IN", "…"],
  "india_states": ["Andhra Pradesh", "…", "Puducherry"],
  "defaults": { "country": "IN", "currency": "INR" },
  "listing_expiry": { "default": 30, "min": 7, "max": 90 },
  "max_skills_per_job": 15,
  "employment_types": [{ "value": "full_time", "label": "Full-time" }],
  "work_modes": [], "experience_levels": [], "salary_periods": [], "company_sizes": []
} }
```
(This replaces the separate `/industries` and `/currencies` endpoints planned earlier.)

### `GET /skills?q=react` — public · throttle 60/min
`{ "data": ["React", "React Native"] }` — up to 10 names, most-used first. Aliases match
(`reactjs` → React).

### `GET /search-suggestions?q=rea&field=what` — public · throttle 60/min
Suggestions while typing in the job search boxes. `field`: `what` (default) or `where`; `q`: up to
60 characters, fewer than 2 return `[]`. `{ "data": [{ "kind": "title", "label": "React Developer" }, …] }`.
`what`: up to 4 job titles from open jobs (most open jobs first), 3 vetted skills, 2 companies with open
jobs. `where`: up to 6 cities with open jobs (by prefix), plus "Remote" when it matches. Each label once.

## Employer: company (Phase 2) — `auth:sanctum` + `role:employer`

### `GET /employer/company`
`{ "data": Company }`, or `{ "data": null }` until the company is set up.

### `PUT /employer/company`
Creates on first save (`201`), updates afterwards (`200`). The slug never changes.
```json
{ "name": "Kaveri Labs", "industry_id": 1, "size_range": "51-200", "website": "kaveri-labs.example",
  "description": "…", "headquarters_city": "Bengaluru", "headquarters_state": "Karnataka",
  "headquarters_country": "IN" }
```
`website` without a scheme gets `https://`. For `IN`, the state must be one of `india_states`.

**Company object**
```json
{ "id": 1, "name": "Kaveri Labs", "slug": "kaveri-labs", "industry_id": 1, "industry": { … },
  "size_range": "51-200", "website": "https://kaveri-labs.example", "logo_url": "http://localhost:8010/storage/logos/….png",
  "description": "…", "headquarters_city": "Bengaluru", "headquarters_state": "Karnataka",
  "headquarters_country": "IN", "updated_at": "…" }
```

### `POST /employer/company/logo` (multipart, field `logo`) · `DELETE /employer/company/logo`
PNG/JPG/WebP only (no SVG), ≤ 2 MB, 64–4000 px per side. Replaces/deletes the old file.
Returns `{ "data": Company }`. `409` if the company isn't set up yet.

## Employer: job listings (Phase 2)

### `GET /employer/jobs?status=&q=&page=`
`status`: `all` (default — everything except archived) | `draft` | `published` | `closed` | `archived`.
`q` searches titles. 20 per page. `meta.counts` gives the tab badges:
```json
{ "data": [Job], "meta": { "current_page": 1, "last_page": 1, "total": 5,
  "counts": { "all": 5, "draft": 1, "published": 3, "closed": 1, "archived": 0 } } }
```

### `POST /employer/jobs` · `PUT /employer/jobs/{id}`
Always saves as a **draft-capable** record: only `title` is required; completeness is checked
when publishing. `409` if the company isn't set up. Owner only (`403` otherwise).
```json
{ "title": "Senior React Developer", "industry_id": 1,
  "description": "<h3>About the role</h3><p>…</p>",
  "employment_type": "full_time", "work_mode": "hybrid", "experience_level": "senior",
  "location_country": "IN", "location_state": "Karnataka", "location_city": "Bengaluru",
  "salary_currency": "INR", "salary_period": "year", "salary_min": 1800000, "salary_max": 2800000,
  "salary_visible": true, "skills": ["React", "TypeScript"] }
```
- `description` is sanitised server-side to `p, br, strong, em, h3, ul, ol, li, a[href]`.
- Salaries are whole currency units; yearly equivalents are stored for filtering.
- `skills`: up to 15 names; unknown skills are created, variants merged.
- The slug is regenerated from the title until the job is first published, then frozen.
- Editing a **published** job may not remove required content (`422`).

**Job object (employer view)**
```json
{ "id": 7, "title": "…", "slug": "…", "status": "draft", "status_label": "Draft",
  "allowed_transitions": ["published", "archived"], "can_delete": true,
  "industry_id": 1, "industry": { … }, "description": "<p>…</p>",
  "employment_type": "full_time", "work_mode": "hybrid", "experience_level": "senior",
  "location_city": "…", "location_state": "…", "location_country": "IN",
  "salary_currency": "INR", "salary_period": "year", "salary_min": 1800000, "salary_max": 2800000,
  "salary_visible": true, "skills": ["React"], "missing_for_publishing": ["work_mode"],
  "applications_count": 0, "published_at": null, "expires_at": null, "archived_at": null,
  "created_at": "…", "updated_at": "…" }
```

### `PATCH /employer/jobs/{id}/status`
`{ "status": "published", "expires_in_days": 30 }` (`expires_in_days` 7–90, publishing only).

| From | Allowed to |
|---|---|
| draft | published, archived |
| published | closed, archived |
| closed | published (reopen), archived |
| archived | draft (restore) |

Publishing requires: industry, job type, work mode, experience level, city (unless remote) and
**100+ characters of description body text (headings not counted)**. Otherwise `422` with
`errors.status` and `errors.missing` (list of field names). Publishing sets `published_at`
(first time only) and a fresh `expires_at`.

### `DELETE /employer/jobs/{id}`
Only drafts that were never published (`204`); anything else is archived instead (`403`).

### Expiry
`php artisan jobs:close-expired` (scheduled hourly) closes published jobs past `expires_at` and
fires `JobListingExpired` for each — the hook for Phase 8's "your listing expired" email.

### Role-gated routes
Middleware `role:employer` / `role:seeker` (after `auth:sanctum`) returns `403`
`{ "message": "Your account does not have access to this area." }` for other roles.

## Resumes (Phase 4) — `auth:sanctum` + `role:seeker`

PDF or Word (.docx), up to 5 MB, at most 5 per seeker. Checked by content: renamed files,
fake DOCX and DOCX with macros are rejected (`422` on `file`). Files are private.

| Method | Path | Notes |
|---|---|---|
| GET | `/seeker/resumes` | Default first. `meta.max` = 5 |
| POST | `/seeker/resumes` | multipart `file`, `label?`, `is_default?` · throttle 10/min/user. First resume becomes the default |
| PATCH | `/seeker/resumes/{id}` | `{ label?, is_default? }` |
| DELETE | `/seeker/resumes/{id}` | `204`. Deleting the default promotes the newest remaining one. Past applications keep their copy |
| GET | `/seeker/resumes/{id}/download` | Attachment, `nosniff`, `no-store` |

Resume: `{ id, label, original_name, format: "PDF"|"DOCX", size_bytes, is_default, created_at }`.

## Applications (Phase 4)

### `POST /jobs/{id}/apply` — `role:seeker` · throttle 10/min/user
Either `resume_id` (a saved resume, `403` if not yours) **or** multipart `file` (also saved to
your resumes), plus `cover_letter?` (≤ 3000). The resume is copied, so later changes don't
affect the application. `422` on `job` if the job is not open; `409` if you already applied.
Fires `ApplicationSubmitted`.

### Stages
`submitted` (Applied) → `reviewing` (Under review) → `shortlisted` → `interview` → `offered` →
`hired`, or `rejected` (Not selected). Employers may set any of these, in any order (moving back
is allowed). `withdrawn` is set only by the seeker, while the stage is not hired/rejected, and is
final. Every change adds a timeline entry and fires `ApplicationStatusChanged`.

### Job seeker — `role:seeker`
| Method | Path | Notes |
|---|---|---|
| GET | `/seeker/applications` | Most recently updated first |
| GET | `/seeker/applications/{id}` | With `events` (newest first) |
| PATCH | `/seeker/applications/{id}/withdraw` | `422` once hired, not selected or withdrawn |

`{ id, status, status_label, can_withdraw, job: { id, slug, title, company_name, is_open },
resume_original_name, cover_letter, events: [{ id, status, status_label, note, created_at }],
applied_at, updated_at }` — employer notes are never included.

### Employer — `role:employer`, own company's jobs only (`403` otherwise)
| Method | Path | Notes |
|---|---|---|
| GET | `/employer/jobs/{id}/applications?status=&per_page=` | `meta.counts` per stage (+ `all`), `meta.job`, `meta.statuses` |
| GET | `/employer/applications/{id}` | With `events`, `cover_letter`, private `employer_notes` |
| PATCH | `/employer/applications/{id}/status` | `{ status, note? }` — the note (≤ 500) is shown to the applicant |
| PATCH | `/employer/applications/{id}` | `{ employer_notes }` (≤ 5000), private |
| GET | `/employer/applications/{id}/resume` | The copy that was sent |

`GET /reference-data` also returns `application_statuses` (the stages an employer can set).

## Dashboards and profile (Phase 5)

### Job seeker — `role:seeker`
| Method | Path | Notes |
|---|---|---|
| GET | `/seeker/overview` | `counts { active, interview, offered, closed }`, `recent_updates` (latest 5 employer changes, with notes), `strength { score, level, tips[] }` (see below), `jobs_for_you` (up to 4 open jobs not applied to, each with `matched_skills`) |
| GET | `/seeker/profile` | Empty defaults before the first save. `meta.strength`, `meta.max_skills` (20) |
| PUT | `/seeker/profile` | Whole profile: `headline, bio (≤2000), phone, location_country, location_state, location_city, years_experience (0–60), desired_employment_type, desired_salary_min, desired_salary_currency, is_open_to_work, linkedin_url, portfolio_url, skills[]` |

**Profile strength** (`strength`): `score` 0–100 from twelve checks (headline, a specific headline of 3+ words, a skill, 5+ skills, city, years of experience, a summary, a summary of 200+ characters, a resume, a resume updated in the last 12 months, the kind of job wanted, a LinkedIn or portfolio link); `level` "Getting started" (under 40), "Good", "Strong" (70+) or "Excellent" (90+); `tips[]` for the checks not met, most points first, each `{ key, label, hint, points, target }` with `target` `profile` or `resumes`. `PUT /seeker/profile` returns the new `meta.strength`.

The profile is never public. `GET /employer/applications/{id}` includes it as `profile` (or `null`).

### Employer — `role:employer`
| Method | Path | Notes |
|---|---|---|
| GET | `/employer/overview` | `counts { new_this_week, waiting_for_review, in_interview, live_jobs }`, `pipeline [{ status, label, count }]`, `live_jobs` (busiest 5, with `new_count`), `latest_applicants` (5). `409` without a company |
| GET | `/employer/applications?status=&job=&q=&page=` | All jobs, newest first, 20 per page. `meta.counts` per stage for the job/search filters, `meta.jobs` for the job filter. `q` matches name or email |

### Account — any signed-in user
| Method | Path | Notes |
|---|---|---|
| PUT | `/account` | `{ name }` → the updated user |
| PUT | `/account/password` | `{ current_password, password, password_confirmation }` · throttled. Signs out other sessions |

## Saved jobs (Phase 6) — `auth:sanctum` + `role:seeker`

| Method | Path | Notes |
|---|---|---|
| GET | `/seeker/saved-jobs` | Newest first: `[{ job, is_available, saved_at, application: null \| { id, status, status_label } }]`, `meta.max` (200). Taken-down jobs (`is_available: false`) carry only `id`, `title`, `company.name` |
| PUT | `/seeker/saved-jobs/{jobId}` | `204`, idempotent. Published or closed jobs of an active company only (`404` otherwise). `422` on `job` past 200 |
| DELETE | `/seeker/saved-jobs/{jobId}` | `204`, idempotent |

`GET /seeker/saved-jobs?ids=1` returns just `{ data: [jobId, …] }`; the app loads it once per signed-in job seeker for the bookmark buttons, so saved state is not included in public job responses. Jobs deleted by the employer stay in the full list as unavailable.

### Search text
Every "contains" search (job search keywords and location, employer job list, applicants) treats `%` and `_` literally.

## Limits and protections (Phase 7)

| What | Limit |
|---|---|
| Sign-in | 5 failures/min per email + IP, and 20 failures/hour per account from any address; register/forgot/reset 10/min per IP + email, 60/min per IP |
| Every change by a signed-in user (`throttle:writes`) | 60/min per account; reading is not counted |
| Resume uploads, applying | 10/min per account; plus at most 50 applications in any 24 hours (`422` on `job`) |
| Password change | 5/min per account |
| Public pages served by Laravel, robots.txt, sitemap | 120/min per IP |
| `GET /reference-data` | 120/min per IP; `GET /skills` 60/min |

- `GET /employer/jobs/{id}/applications` is paginated (20 per page, `?page=`; `?per_page=` up to 100 for the board), like the cross-job list.
- `POST /auth/reset-password` answers an unknown email exactly like a bad token.
- `GET /skills` suggests only curated (seeded) skills and skills used by a job; skills typed only into profiles are not suggested.

## Email (Phase 8)

| Method | Path | Notes |
|---|---|---|
| POST | `/auth/email/verify/{id}/{hash}?expires=&signature=` | The signed link from "Confirm your email" (opened via the app's `/verify-email`). No sign-in needed. `403` if expired or altered. Returns the user |
| POST | `/auth/email/verification-notification` | Signed in: send the link again. 3 per 10 minutes |
| GET | `/account/notifications` | `[{ type, label, description, enabled }]` for your role |
| PUT | `/account/notifications` | `{ "<type>": bool }`; types for other roles are ignored |
| GET, POST | `/email/unsubscribe/{user}/{type}?signature=` | Signed link (signed without the host, so proxies and www/bare domains don't break it) in every optional email. GET changes nothing (link scanners open links) and redirects to the app's `/email/unsubscribe` page, which asks and then POSTs; POST turns the email off (`204`), also used by mail apps' one-click button |

Unconfirmed accounts get `403` from `POST /jobs/{id}/apply` and when publishing a job. `GET /auth/me` has `email_verified`.

Types: `applicant_received` and `listing_expired` (employers), `application_updates` and `application_receipts` (job seekers; receipts off by default). Confirm email, password reset and password changed always go out.

## Moderation (Phase 10)

### Reporting — any signed-in account with a confirmed email

| Method | Path | Notes |
|---|---|---|
| POST | `/jobs/{slug}/reports` | `{ reason, note? }`. Reasons: `asks_money`, `fake_company`, `misleading`, `discriminatory`, `spam`, `other` (`other` needs a note); note ≤ 500 characters. `201 { data: { reported: true } }`. Only open (published, not held or removed) jobs: `404` otherwise. `403` for the job's own employer or an unconfirmed email; `409` "You’ve already reported this job." while your report is open; `429` after 10 reports in 24 hours |

`GET /jobs/{slug}` also returns `viewer_reported` (you have an open report) and `viewer_is_owner` (you are its employer). The third open report from different confirmed, unsuspended accounts holds the listing: it disappears everywhere public, the record gets an automatic `held` entry, and the employer isn't told.

### Admin — `auth:sanctum` + `role:admin` (+ the writes limit)

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/reports?state=open\|dismissed\|removed&page=` | Open: held jobs, and jobs with open reports; held first, then most reports, then newest report. Rows: `{ job: { id, title, slug, company_name, location }, status, moderation, open_reports, reasons: [{ reason, label, count }], latest_report_at }`; `meta.open_jobs`, `meta.held_jobs`. 20 per page |
| GET | `/admin/jobs/{id}` | `{ job (public fields + status, moderation, moderation_reason, applications_count), employer: { id, name, email, joined_at, email_confirmed, suspended, company, other_listings }, reports: [{ id, reason, label, note, status, created_at }], history }`. Reports never say who sent them |
| POST | `/admin/jobs/{id}/dismiss` | `{ reason }` (10–500 characters, all decisions). Closes the open reports; a held job goes live again. `409` if there is nothing to dismiss or it is removed |
| POST | `/admin/jobs/{id}/remove` | Hidden for good (until restored), open reports closed as acted on, the employer emailed the reason. `409` if already removed |
| POST | `/admin/jobs/{id}/restore` | For a held or removed job; closes any open reports. `409` otherwise |
| GET | `/admin/accounts?q=&role=&state=active\|suspended&page=` | Name or email search; `listings: { total, live }` for employers. 20 per page |
| POST | `/admin/accounts/{id}/suspend` | Signed out everywhere, refused on any later request, an employer's listings and company page hidden (not changed), open reports on them closed, emailed the reason. `403` for admin accounts |
| POST | `/admin/accounts/{id}/restore` | Everything comes back as it was; removed listings stay removed |
| GET | `/admin/activity?action=&admin_id=&page=` | The moderation record, newest first, 30 per page; `admin: null` = automatic. It has no update or delete routes |

The job decisions answer with the updated `/admin/jobs/{id}` payload; the account ones with the account.

### What changes elsewhere

- Every public place (search, job and company pages, suggestions, sitemap, share pictures, saved jobs, Jobs for you, applying) uses one rule: published and not expired (or closed, for viewing), not held or removed, company present, owner not suspended.
- `GET/PUT /employer/jobs/{id}`: `moderation` (`held`/`removed`), `moderation_label`, `moderation_reason` (removals only). A held listing can't be edited or moved (`422`); a removed one only archived. A removed listing's applicants and resumes answer `403` and leave the employer's lists.
- `GET /seeker/applications/{id}`: `job_removed`.
- `POST /auth/login` for a suspended account with the right password: `422`, `errors.account` = "This account is suspended. If you think this is a mistake, write to {support address}." A wrong password gets the usual error.
- `GET /reference-data`: `support_email`.


## Privacy (Phase 11)

| Method | Path | Notes |
|---|---|---|
| POST | `/auth/register` | Now also needs `accept_terms: true` (422 "Please agree to the Terms of use and the Privacy policy to create an account." otherwise). The time and the policy version are stored on the account |
| GET | `/account/data` | Signed in. `application/zip` named `rolespire-data-YYYY-MM-DD.zip`: `data.json` with your account, and your profile, resumes, applications (with the stage notes shown to you), saved jobs and reports (job seekers) or your company and listings with application counts (employers); plus `resumes/` for job seekers. Never other people's data or employers' private notes. 3 an hour |
| DELETE | `/account` | `{ password }`. 204, and the session ends. 422 "That password isn’t right."; 403 for admins. Erases the account (see below); 5 a minute (password limiter) |

What deleting does: the account row keeps only its id, with name "Deleted account", an unusable `deleted-{id}@deleted.invalid` email (the real one is free again) and `deleted_at`; profile, skills, resumes (and files), saved jobs, sessions and reset tokens are deleted; the person's applications keep only stage and dates. An employer's company (name kept, description, website and logo erased) and listings are marked deleted, the resume copies sent to them and their notes erased, and open reports on their listings closed (recorded as "Deleted their account"). A confirmation goes to the old address at once; a deleted account gets no other email.

Employers' application JSON: `applicant: { name, email, deleted }`. For a deleted applicant: `name: "Deleted applicant"`, `email: null`, `deleted: true`, `can_change_status: false`, no resume, letter, notes or profile; resume download 410, status and notes changes 409. `GET /employer/overview` latest applicants have `applicant_deleted`.

`GET /reference-data` adds `policy_version` and `legal: { name, address, grievance_name, grievance_email, hosting, email_provider }` (null when not set; the grievance email falls back to the support address). `/privacy` and `/terms` are public pages in the sitemap.
