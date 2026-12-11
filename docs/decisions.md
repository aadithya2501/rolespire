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
| 18 | 2026-11-23 | Rich-text job descriptions with a **hand-built** editor (contenteditable + `execCommand`) and a server-side DOM allowlist sanitizer | User chose rich text; built without libraries to stay vanilla-first. `execCommand` is deprecated but universally supported; it is isolated in one component. |
| 19 | 2026-11-23 | One `description_html` field (+ plain `description_text` for search) instead of separate requirements/benefits columns | The editor's starter template provides the sections; simpler schema and form. |
| 20 | 2026-11-23 | Drafts may be incomplete; completeness is enforced when publishing | Employers can save early; the editor shows a live "Ready to publish" checklist. |
| 21 | 2026-11-23 | Description minimum (100 chars) counts body text only, not headings | Otherwise the template headings alone nearly satisfy it. |
| 22 | 2026-11-23 | Free-form skills with normalised slugs (`reactjs` = `React.js` = React; `C++` ≠ `C#` ≠ `C`) | Matches the "free tags + suggestions" choice without duplicate skills. |
| 23 | 2026-11-23 | Listings expire after 7–90 days (default 30); hourly `jobs:close-expired` | Keeps search fresh; fires `JobListingExpired` for Phase 8 emails. |
| 24 | 2026-11-23 | Single `GET /reference-data` endpoint instead of `/industries` + `/currencies` | One cacheable request for every form; names come from `Intl.DisplayNames`. |
| 25 | 2026-11-23 | Company logos on the public disk (raster only, no SVG) | Logos are public by nature; SVG can carry scripts. Requires `php artisan storage:link`. |
| 26 | 2026-11-23 | Laravel serves the built React app (one origin) and injects per-page head tags | Shared job links and Google for Jobs need real content without JavaScript; one origin also removes CORS preflights in production. |
| 27 | 2026-11-23 | Hidden salaries never match a salary filter and sort last | Otherwise searching or sorting by pay would reveal a salary the employer hid. |
| 28 | 2026-11-23 | Closed jobs stay viewable (with `noindex`, no JSON-LD); drafts/archived are 404 | People who saved a link see "no longer accepting applications" instead of an error. |
| 29 | 2026-11-23 | Public search and job pages stay in the main bundle | They are where visitors land; lazy-loading them would add a request to the first view. |
| 30 | 2026-11-23 | Design direction "newspaper jobs column": salary set as the main figure, mono dateline as signature, ink-blue accent | From the unslop pass; replaced the sparkle pill, colour glow, italic accent word, greeting titles, uppercase labels and invented quote. |
| 31 | 2026-11-23 | `APP_NAME=Hireline` (was "Job Portal") | Server-rendered titles must match the brand the app shows. |
| 32 | 2026-11-23 | Fonts: Figtree (all text) + Bricolage Grotesque (headings and salary figures), self-hosted; replaces Fraunces + Manrope | Chosen by the user for readability after trying Bricolage + Geist and Host Grotesk + JetBrains Mono. Datelines use Figtree with tabular figures instead of a monospace. |
| 33 | 2026-11-23 | Readability floor: smallest text 13px, secondary text in a grey with ≥ 4.5:1 contrast, heading tracking -0.015em | The earlier 12px meta in a ~4:1 grey and tight tracking made any font hard to read. |
| 34 | 2026-12-09 | Each application keeps its own copy of the resume file | Seekers can rename, replace or delete resumes without changing what an employer already received. |
| 35 | 2026-12-09 | Employers may move an application to any stage, including back; withdrawn is final; every change is an append-only timeline entry | Hiring is not linear and misclicks happen; the timeline keeps an honest history either way. |
| 36 | 2026-12-09 | Resume files are checked by content (PDF magic bytes; DOCX must be a Word package without macros), stored privately and served only as attachments with `nosniff` | A renamed executable or macro document must never reach an employer. |
| 37 | 2026-12-09 | One application per job per seeker (unique index); no reapplying after withdrawing | Keeps the employer's list clean; the index also stops double-submits racing each other. |
| 38 | 2026-12-09 | Employer applicant list and detail built in Phase 4 rather than Phase 5 | Applying is only useful once someone can read the applications. |
| 39 | 2026-12-10 | A seeker's profile is private; employers see it (including phone and links) only for applications to their own jobs, and see the current profile, not a copy | Applying is the act of sharing; the resume copy already records what was sent. |
| 40 | 2026-12-10 | "Jobs for you" is plain matching: shared skills first, then preferred job type, then newest; jobs already applied to are left out | Predictable and explainable ("Matches React"); no scoring model to tune. |
| 41 | 2026-12-10 | Changing password signs out every other session | Same reason as a reset: someone else may know the old password. |
| 42 | 2026-12-11 | Saved-job state is loaded once per job seeker and layered onto cards in the browser, instead of adding a per-viewer flag to public job responses | Public job responses stay identical for everyone (and cacheable); one request serves every save button. |
| 43 | 2026-12-11 | Saved jobs that are later taken down stay in the list as "No longer available", with only title and company | Silently disappearing bookmarks are confusing; showing no link avoids sending people to a 404. |
| 44 | 2026-12-11 | LIKE searches escape with `!` (`App\Support\Like`) | Backslash is MySQL's default escape but not SQLite's; `!` behaves the same on both. |
| 45 | 2026-12-11 | Protected files download through `fetch` + a blob link, not a plain `<a href>` | A missing file or lost permission becomes a readable message instead of a raw JSON page. |
| 46 | 2026-12-11 | Main bundle left at ~127 KB gzipped (React DOM + router are most of it) — superseded by 65 | Marking source as side-effect free only moved code into a chunk the first page loads anyway; not worth the risk. |
| 47 | 2026-12-11 | Content Security Policy with a per-request nonce, added by Laravel when it serves the page | The page has one small inline script (the theme, before first paint); a nonce allows it without allowing any other inline script. `style-src-attr 'unsafe-inline'` stays for React `style={{…}}` widths. |
| 48 | 2026-12-11 | One "writes" rate limit (60/min per account) on every state-changing route, on top of the specific limits | Simple to reason about; generous for people, tight for scripts. Reads are not counted. |
| 49 | 2026-12-11 | Trusted proxies come from `TRUSTED_PROXIES` and are off by default | Trusting forwarded headers from anyone would let a client pick its own IP (and dodge rate limits). |
| 50 | 2026-12-11 | The app refuses to start in production with `APP_DEBUG=true`, and the seeder never creates demo accounts there | Both mistakes are easy to make on a first deploy and expose data or a known password. |
| 51 | 2026-12-11 | A per-account login lock (20 failures/hour) on top of the per-IP one | Guessing one account's password from many addresses gets nowhere; a real user is locked out at worst for an hour. A breach-list check (`uncompromised()`) was not added: it sends a hash prefix to an outside service, which is your call. |
| 52 | 2026-12-11 | At most 50 applications per job seeker in any 24 hours | Each application stores a resume copy; this stops scripted spam without affecting real job hunting. |
| 53 | 2026-12-11 | Only curated or job-used skills are suggested | Anyone can type a skill into a profile; suggestions shown to everyone shouldn't carry spam. |
| 54 | 2026-12-12 | Every email is queued (database queue, systemd worker in production) | Pages never wait on the mail server, a mail outage doesn't break applying, and asking for a password reset takes the same time whether or not the account exists. |
| 55 | 2026-12-12 | Sign-up signs you in at once; confirming your email is required only to apply or publish | Least friction for browsing and drafting; the actions that reach other people need a real address. |
| 56 | 2026-12-12 | Application-update emails wait 2 minutes and go out only if still the latest change | An employer clicking through stages or fixing a misclick sends one email about where it ended up. |
| 57 | 2026-12-12 | Email settings live in a JSON column on users, storing only changed choices | Defaults can change later without a migration; four switches don't need their own table. |
| 58 | 2026-12-12 | Unsubscribe links are signed and don't expire; opening one only asks, a POST turns the email off | Old emails must keep working; corporate link scanners open every link, so a GET must not unsubscribe anyone; the worst a leaked link can do is stop an email the person can turn back on. |
| 59 | 2026-12-12 | Names, job titles and notes are escaped as plain text in emails (`App\Support\MailText`) | Emails are Markdown; without it a name like `[Verify](https://…)` became a real link in a Hireline-branded email. |
| 60 | 2026-12-12 | Email jobs carry ids and reload when sent; missing records drop the email | A job deleted (or an account removed) before the queue runs shouldn't leave failed jobs. |
| 61 | 2026-12-12 | "Pay-first" redesign: Anek Latin (headings, pay) + Mukta (text), peacock actions and a marigold signature, pay shown first on every job | Chosen by the owner from ten rendered concepts; pay is what people scan for first, and Mukta covers Indian scripts. Checked against WCAG 2.2 AA by calculation and in the browser. |
| 62 | 2026-12-12 | Signed-in pages share one shell (left rail from 1024px, bottom tabs on phones); public pages keep the header | One place for an account's areas on every screen size; the shell isn't rebuilt between areas, so focus and scroll stay put. |
| 63 | 2026-12-12 | Search shows the chosen job beside the list on computers (`?job=` in the URL), its own page on phones | Comparing jobs without losing the list; the URL keeps the choice shareable and Back-able. |
| 64 | 2026-12-12 | The applicant board asks before moving a card (with an optional message to the applicant) and moves it at once, undoing on failure | Moves send emails; a confirm step prevents accidental drags, and the instant move keeps the board quick. |
| 65 | 2026-12-11 | First-load JavaScript must not exceed the pre-redesign build: 126.0 kB, checked by `npm run budget` (supersedes 46) | Measured on the old `main` with the same script; Vite's own report reads ~1.2% higher. Stylesheets are the only import side effects, class names are short in the build, and code a first visit doesn't use (apply form, share menu, signed-in layout, account menu, For employers and company pages) loads on demand, fetched early where it will be needed. The budget is for a first visit; signed-in people also fetch the signed-in layout (~5 kB) right after. |
| 66 | 2026-12-11 | Laravel adds preload links for the first-paint fonts (from the build manifest) and for a job page's own data; the stand-in font is Arial sized to each web font | The page's largest text and the job arrive sooner, and nothing moves when the fonts swap in. |
| 67 | 2026-12-11 | Public pages keep a screen of height above the footer, and browsers never signed in see the home page without waiting for the session check | A footer that showed and then jumped away was most of the layout shift on phones; a small "was signed in" note (no data) keeps signed-in people from seeing the guest page flash. |
| 68 | 2026-12-11 | Sharing: the phone's own share sheet on touch screens, a menu (WhatsApp, LinkedIn, X, Email, Copy link) elsewhere; job links preview pay first with a 1200 × 630 picture drawn per job by the server (GD), cached until what it shows changes | People share where they already talk; a picture with the pay makes the link worth opening. The picture uses Mukta because GD draws TrueType only and Anek ships as WOFF2; GD can't shape Indian or Arabic scripts, so jobs with such text get no picture (their preview shows the company logo). |
| 69 | 2026-12-12 | The redesign was built on one branch and merged once, at the owner's word | Each phase was reviewed and approved from screenshots without half-redesigned pages reaching `main`. |
