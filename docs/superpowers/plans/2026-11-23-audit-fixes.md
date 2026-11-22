# Plan: Phase 2 audit fixes (all 13)

Source: the `/ponytail-audit` report of 2026-11-23 (findings 1–13). The user chose to fix all 13
before committing Phase 2. Branch: `phase-2-company-jobs`.

Global constraints: vanilla-first (no new dependencies), every behaviour fix gets a test that
fails first, backend style via Pint, frontend lint clean.

| Task | Finding | Change | Proof |
|---|---|---|---|
| 1 | 1 | `GET /reference-data` is no longer publicly cacheable | Feature test: no `public` in Cache-Control |
| 2 | 2 | Auth limiter: 60/min per IP **and** 10/min per IP+email | Feature test: 11 different emails from one IP are not throttled |
| 3 | 3 | CORS `max_age` 7200 | Feature test: preflight returns `Access-Control-Max-Age: 7200` |
| 4 | 10 | Expiry task lock expires after 10 minutes | Test: scheduled event mutex expiry is 10 |
| 5 | 4 | Per-page titles (`usePageTitle`), `robots.txt`, Open Graph tags | Vitest: title changes per route |
| 6 | 6 | API status dot only in development | Vitest with `DEV=false`: no `/health` request |
| 7 | 7 | Lazy-load employer and auth routes | Build emits separate chunks; app tests still pass |
| 8 | 5 | Header links visible on phones | Browser check at 375 px |
| 9 | 8 | Labels from the API (`status_label`, reference data); drop unused `job_statuses` | Vitest: badge shows API label |
| 10 | 9 | "Keep me signed in" unchecked by default | Vitest: login body has `remember: false` |
| 11 | 13 | One "Post a job" button on the Jobs page | Vitest |
| 12 | 11 | Delete `htmlToText`, `scopeWithStatus`, `ICON_NAMES`, unused tokens migration | Grep + suites green |
| 13 | 12 | `TextField` built on `FieldShell` | Existing field tests green |
