# Decision Log

| # | Date | Decision | Rationale |
|---|---|---|---|
| 1 | 2026-11-22 | MySQL 8.4 | Installed locally (service `MySQL84`); native FULLTEXT search. |
| 2 | 2026-11-22 | One employer account = one company (MVP) | Simpler ownership; teams deferred. |
| 3 | 2026-11-22 | `admin` role reserved, no admin UI in MVP | Avoids migration later. |
| 4 | 2026-11-22 | `react-router` for routing | Mission-critical navigation/history; not worth hand-rolling. |
| 5 | 2026-11-22 | Multi-currency, India-first (default `IN` / `INR`) | Jobs may be posted from anywhere; no FX conversion in MVP. |
| 6 | 2026-11-22 | Email & notifications planned as Phase 8 (required) | Schema column + domain events added early so it is not retrofitted. |
| 7 | 2026-11-22 | Sanctum SPA cookie auth | No tokens exposed to JavaScript. |
| 8 | 2026-11-22 | Table name `job_listings` | `jobs` is reserved for Laravel's queue. |
| 9 | 2026-11-22 | Backend tests on SQLite in-memory; FULLTEXT search tests (Phase 3) on a MySQL test database | Fast default test runs; DB-specific features tested on the real engine. |
| 10 | 2026-11-22 | API dev server on port **8010** | Port 8000 is used by another local PHP project. |
| 11 | 2026-11-22 | Self-hosted fonts via `@fontsource-variable/manrope` + `fraunces` | Static font files only (no JS); avoids a Google Fonts runtime request. |
| 12 | 2026-11-22 | `useFetch(loader, key)` takes a primitive key instead of a deps array | Satisfies React Compiler lint rules; keys map naturally to URL query strings. |
| 13 | 2026-11-22 | "Hireline" is a working brand name | Placeholder, defined once in `frontend/src/config.js`. |
| 14 | 2026-11-22 | Employers add company details after signup (Phase 2 onboarding), not on the register form | Keeps signup fast and identical for both roles. |
| 15 | 2026-11-22 | `role` is not mass assignable; only `RegisterUser` sets it | A crafted request can never self-assign `admin`. |
| 16 | 2026-11-22 | Password reset signs the account out of all sessions | A reset usually means the old password may be known to someone else. |
| 17 | 2026-11-22 | Required-field asterisk drawn with CSS, not in label text | Keeps accessible names clean ("Email", not "Email *"); `required` is announced natively. |
