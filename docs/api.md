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
| GET | `/industries` | public | 2 |
| GET | `/skills?q=` | public | 2 |
| GET | `/currencies` | public | 2 |
| GET | `/companies/{slug}` | public | 3 |
| GET / PUT | `/employer/company` | employer | 2 |
| GET | `/employer/jobs?status=` | employer | 2 |
| POST | `/employer/jobs` | employer | 2 |
| GET / PUT | `/employer/jobs/{id}` | owner | 2 |
| PATCH | `/employer/jobs/{id}/status` | owner | 2 |
| GET | `/employer/jobs/{id}/applications?status=` | owner | 5 |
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
| `location` | string (city/state) | `Bengaluru` |
| `employment_type[]` | enum | `full_time` |
| `work_mode[]` | enum | `remote` |
| `industry[]` | slug | `information-technology` |
| `experience_level[]` | enum | `mid` |
| `currency` | ISO 4217 (default `INR`) | `INR` |
| `salary_min`, `salary_max` | int, annual, in `currency` | `600000` |
| `sort` | `relevance` \| `newest` \| `salary_desc` | `newest` |

Detailed request/response examples are added to this file as each phase ships.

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

### `POST /auth/reset-password` — throttle 10/min/IP
```json
{ "token": "…", "email": "priya@example.com", "password": "NewSecret1", "password_confirmation": "NewSecret1" }
```
`200` → `{ "message": "Your password has been reset." }` and every existing session for the
account is ended. Invalid/expired token → `422` with `errors.email`.

### Role-gated routes
Middleware `role:employer` / `role:seeker` (after `auth:sanctum`) returns `403`
`{ "message": "Your account does not have access to this area." }` for other roles.
