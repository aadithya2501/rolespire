# Job Portal — Architecture

> Status: **Approved** (2026-11-22). Changes are recorded in [decisions.md](decisions.md).

## 1. Overview

A job portal with two primary roles — **Job Seekers** and **Employers** — built as a
decoupled SPA + API:

| Layer     | Technology                                   |
|-----------|----------------------------------------------|
| Backend   | Laravel 12 (PHP 8.3), REST JSON API `/api/v1` |
| Auth      | Laravel Sanctum — SPA cookie session + CSRF  |
| Database  | MySQL 8.4 (InnoDB, utf8mb4)                  |
| Frontend  | React 19 + Vite, React Router, SCSS Modules  |
| Files     | Laravel Storage, private local disk (S3-ready) |
| Tests     | PHPUnit (backend), Vitest + Testing Library (frontend) |

Primary market is **India** (default country `IN`, default currency `INR`, Indian
number formatting), but jobs may be posted for any country in any currency.

```
React SPA (Vite :5173) ──HTTPS JSON + session cookie──▶ Laravel API (:8010)
                                                         ├── MySQL 8.4
                                                         └── storage/app/private (resumes, logos)
```

## 2. Repository layout

```
JOB PORTAL/
├── backend/     Laravel API only (no Blade UI)
├── frontend/    React SPA
└── docs/        Architecture, API reference, roadmap, decisions
```

## 3. Backend design

Request flow: **Route → Middleware (auth, role) → Form Request (validation) →
Controller (thin) → Service/Action (business rules) → Model → API Resource (output).**

```
app/
├── Enums/          UserRole, JobStatus, ApplicationStatus, EmploymentType, WorkMode,
│                   ExperienceLevel, SalaryPeriod, CompanySize
├── Http/
│   ├── Controllers/Api/V1/{Auth,Public,Employer,Seeker}/
│   ├── Middleware/EnsureRole.php
│   ├── Requests/   one FormRequest per write endpoint
│   └── Resources/  JSON shape for every model
├── Models/
├── Policies/       JobListingPolicy, ApplicationPolicy, ResumePolicy, CompanyPolicy
├── Services/       JobSearchService, ResumeStorageService, SalaryNormalizer
├── Actions/        SubmitApplication, ChangeApplicationStatus, ArchiveJobListing ...
└── Events/         Domain events (ApplicationSubmitted, ApplicationStatusChanged, ...)
```

Principles:
- PSR-12 code style, strict types, typed properties/returns, PHP backed enums.
- Controllers never contain business logic or queries beyond a single service call.
- All authorization through Policies; role checks through `EnsureRole` middleware.
- **Domain events are dispatched from day one** even with no listeners, so the
  notifications phase only adds listeners (see §8).
- Consistent error envelope: `{ "message": string, "errors"?: { field: [msg] } }`.

## 4. Frontend design

```
src/
├── api/          client.js (fetch wrapper: CSRF, JSON, error normalisation), per-domain modules
├── app/          App, router, providers (Auth, Toast), RequireRole guard, layouts
├── components/   Handwritten primitives: Button, Field, Select, RangeSlider, FileDropzone,
│                 Modal, Toast, Badge, Pagination, Skeleton, EmptyState, Icon
├── features/     auth/ jobs/ search/ applications/ seeker/ employer/
├── hooks/        useFetch, useDebounce, useQueryParams, useForm
├── lib/          format.js (currency, salary, dates — via built-in Intl APIs)
└── styles/       tokens, mixins, base, themes (light/dark)
```

- Component styles: **SCSS Modules** (`Button.module.scss`); global design tokens as
  CSS custom properties so themes switch at runtime.
- State: React Context + `useReducer` (no Redux). Server data via a small `useFetch` hook.
- Search filters live in the URL query string (shareable, refresh-safe).
- Formatting uses the browser's built-in `Intl.NumberFormat` / `Intl.DateTimeFormat`
  (`en-IN` locale → ₹12,50,000 and "12.5 LPA" style), no date/number libraries.

## 5. Security

- Sanctum SPA auth: httpOnly, SameSite=Lax session cookie + XSRF token. No tokens in JS storage.
- Rate limiting on `auth/*` and `apply` endpoints.
- Passwords hashed with bcrypt (Laravel default); password rules: min 8, mixed case, number.
- Uploads: `mimes:pdf,docx` + server-side MIME sniffing (`fileinfo`), max 5 MB,
  random stored filename, private disk, streamed only through authorized endpoints.
- Mass assignment guarded via explicit `$fillable`; all output through API Resources.
- CORS restricted to the SPA origin.

## 6. Database schema

### ERD

```mermaid
erDiagram
    users ||--o| seeker_profiles : has
    users ||--o| companies : owns
    users ||--o{ resumes : uploads
    users ||--o{ applications : submits
    users ||--o{ saved_jobs : bookmarks
    companies ||--o{ job_listings : publishes
    industries ||--o{ companies : categorizes
    industries ||--o{ job_listings : categorizes
    job_listings ||--o{ applications : receives
    job_listings }o--o{ skills : requires
    seeker_profiles }o--o{ skills : has
    applications ||--o{ application_status_events : logs
    resumes ||--o{ applications : "source of"
```

### Tables

**users**
| column | type | notes |
|---|---|---|
| id | bigint PK | |
| name | varchar(120) | |
| email | varchar(191) unique | |
| password | varchar(255) | hashed |
| role | enum(seeker, employer, admin) | indexed; `admin` reserved, no UI in MVP |
| avatar_path | varchar null | |
| email_verified_at | timestamp null | column now; enforcement in Phase 8 |
| remember_token, timestamps, deleted_at | | soft delete |

**seeker_profiles** — 1:1 with seeker
`id, user_id FK unique, headline varchar(160), bio text, phone varchar(30),
location_city varchar(100), location_state varchar(100), location_country char(2) default 'IN',
years_experience tinyint unsigned, desired_salary_min bigint unsigned null,
desired_salary_currency char(3) default 'INR', desired_employment_type enum null,
is_open_to_work bool default true, linkedin_url, portfolio_url, timestamps`

**companies** — 1:1 with employer (MVP)
`id, user_id FK unique, industry_id FK null, name varchar(160), slug unique, website,
logo_path, size_range enum(1-10, 11-50, 51-200, 201-1000, 1000+), description text,
headquarters_city, headquarters_state, headquarters_country char(2), timestamps, deleted_at`

**industries** — seeded lookup: `id, name, slug unique`

**job_listings**
| column | type | notes |
|---|---|---|
| id | bigint PK | |
| company_id | FK companies | indexed |
| posted_by | FK users | |
| industry_id | FK industries | indexed |
| title | varchar(160) | |
| slug | varchar(191) unique | |
| description_html | text null | sanitised rich text (p, br, strong, em, h3, ul, ol, li, a) |
| description_text | text null | plain-text copy for FULLTEXT search and snippets |
| employment_type | enum(full_time, part_time, contract, internship, temporary) | indexed |
| work_mode | enum(onsite, hybrid, remote) | indexed |
| experience_level | enum(entry, mid, senior, lead) | indexed |
| location_city, location_state | varchar(100) null | |
| location_country | char(2) | ISO 3166-1 alpha-2 |
| salary_currency | char(3) | ISO 4217, default `INR` |
| salary_period | enum(year, month, hour) | default `year` |
| salary_min, salary_max | bigint unsigned null | whole currency units, as entered |
| salary_min_annual, salary_max_annual | bigint unsigned null | normalized to yearly (month×12, hour×2080) for filtering/sorting |
| salary_visible | bool default true | |
| status | enum(draft, published, closed, archived) | |
| published_at, expires_at, archived_at | timestamp null | |
| applications_count | int unsigned default 0 | denormalized |
| timestamps, deleted_at | | |

Indexes: `(status, published_at)`, `(location_country, location_city)`,
`(salary_currency, salary_min_annual, salary_max_annual)`, `FULLTEXT(title, description)`.

**skills** `id, name unique, slug unique`
Pivots: **job_listing_skill** `(job_listing_id, skill_id)` PK; **seeker_profile_skill** `(seeker_profile_id, skill_id)` PK.

**resumes**
`id, user_id FK, label varchar(80), original_name, stored_path, mime_type, size_bytes,
is_default bool, timestamps` — max 5 per user (service layer).

**applications**
| column | type | notes |
|---|---|---|
| id | bigint PK | |
| job_listing_id | FK | |
| user_id | FK (seeker) | |
| resume_id | FK null | `SET NULL` on delete |
| resume_snapshot_path | varchar | immutable copy taken at apply time |
| resume_original_name | varchar | |
| cover_letter | text null | |
| status | enum(submitted, reviewing, shortlisted, interview, offered, hired, rejected, withdrawn) | indexed |
| employer_notes | text null | private to employer |
| timestamps | | |
Unique `(job_listing_id, user_id)`.

**application_status_events** (append-only)
`id, application_id FK, from_status null, to_status, changed_by FK users, note varchar(500) null, created_at`

**saved_jobs** `user_id, job_listing_id, created_at` — composite PK (Phase 6).

### Application state machine

```
submitted → reviewing → shortlisted → interview → offered → hired
     any non-final state → rejected      (employer)
     any non-final state → withdrawn     (seeker)
```
Final states: `hired`, `rejected`, `withdrawn`.

### Multi-currency rules

- Each job stores its own ISO 4217 currency; **no FX conversion** in the MVP.
- Salary filter applies within a chosen currency (defaults to `INR`); jobs in other
  currencies are excluded when a salary filter is active.
- Display: INR uses Indian grouping (₹12,50,000) with optional "LPA" shorthand;
  other currencies use `Intl.NumberFormat` for their locale.

## 7. Design system (custom SCSS, no UI kits)

"Pay-first" (spec: `docs/superpowers/specs/2026-12-12-payfirst-redesign-design.md`):

- Type: **Anek Latin** (headings and pay) and **Mukta** (text, Indian scripts), self-hosted; the
  two first-paint files are preloaded, with Arial fallbacks sized to their metrics.
- Colour: peacock teal for actions, marigold as the signature (logo mark, highlights), ink text
  on a warm paper background; light and dark themes from the same tokens.
- Pay comes first on every job: cards, the job page, the phone bar and shared link previews.
- Layout: public pages use the header; signed-in pages use one shell with a left rail from
  1024px and bottom tabs on phones. Job pages on phones keep Save · Share · Apply in a bar.
- Tokens: spacing scale, type scale, radii and motion as CSS custom properties;
  `prefers-reduced-motion` respected; 13px minimum text.
- WCAG 2.2 AA: contrast checked by calculation, full keyboard support, visible focus, 44px targets.
- Every data view has a loading skeleton, an empty state with one next action, an error with
  Try again, and a toast for success.

### Link previews and sharing

Laravel serves the built app's `index.html` with page-specific head tags (`SpaController`): title,
description, Open Graph and JobPosting data. Job pages lead the description with pay, place and
type, and point `og:image` at `/jobs/{slug}/share.png?v=…`, a 1200 × 630 picture drawn with GD
(`App\Support\ShareImage`, Mukta TrueType files in `backend/resources/fonts`) and cached in
`storage/app/share-images` until what it shows changes. GD can't shape Indian or Arabic scripts, so
jobs whose title, company or place uses them get no picture, and their preview uses the company logo. The Share button uses the phone's share
sheet on touch screens and a menu elsewhere.

## 8. Email & notifications (Phase 8)

Built in from the start so nothing is retrofitted:
- `users.email_verified_at` exists from Phase 1; `MustVerifyEmail` enforcement switched on in Phase 8.
- Password reset (Phase 1) uses Laravel's mailer with the `log` driver in development.
- Domain events (`ApplicationSubmitted`, `ApplicationStatusChanged`, `JobListingExpired`)
  are dispatched from Phase 4. Phase 8 adds queued listeners/notifications.
- Phase 8 scope: SMTP config, queue worker (database driver), email verification,
  "new applicant" email to employer, "status changed" email to seeker, branded
  HTML email templates, per-user notification preferences.

See [ROADMAP.md](ROADMAP.md).
