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
