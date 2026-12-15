# Phase 9: wider pages, profile strength, search suggestions, install as an app, bot protection

Requested by the owner after the Pay-first redesign: "go with your recommendations" (page width)
and "profile strength checker, suggestions, option to install this as an app from browser,
google recaptcha if needed", then "go ahead" (build on the implementer's reading, screenshots
before merge). Branch `phase-9`. Design system, accessibility bar (WCAG 2.2 AA) and the
first-load budget (126.0 kB, `npm run budget`) from the Pay-first spec still apply.

## 1. Wider working pages (done: decision 70)

Search, employer overview, job list, applicant pages and the seeker's home use a 1536px
container; the site header and footer match. Forms and reading pages keep their widths.

## 2. Profile strength (job seekers)

Why: the six-item checklist only says whether a field is filled. A strength score that also
judges quality, with concrete tips, gets profiles that match more jobs and read better to
employers.

- `App\Support\ProfileStrength` replaces `ProfileChecklist`. Twelve checks worth 100 points:
  headline (10) and a specific one of 3+ words (5); a skill (10) and 5+ skills (10); city (10);
  years of experience (10); a summary (10) of 200+ characters (5); a resume (15) updated in the
  last 12 months (5); the kind of job wanted (5); a LinkedIn or portfolio link (5).
- Levels: under 40 "Getting started", 40–69 "Good", 70–89 "Strong", 90+ "Excellent".
- API: `strength: { score, level, tips: [{ key, label, hint, points, target }] }` on
  `GET /seeker/overview` and in `GET|PUT /seeker/profile` meta, tips ordered by points, `target`
  is `profile` or `resumes`. `checklist` is removed (only this app used it).
- UI: the home tile shows the score ring, the level and the top tip; the profile page shows a
  "Profile strength" panel with the score, the level and up to three tips, each linking to the
  field (or the resumes page). It updates after saving.
- Non-goals: employer-side scoring, comparing seekers, sharing the score with employers.

## 3. Search suggestions as you type

Why: people type partial words; suggestions turn "reac" into "React Developer" and avoid empty
results from typos.

- `GET /api/v1/search-suggestions?q=…&field=what|where` (public, throttled 60/min, `q` 2–60
  characters). `what`: up to 4 job titles from open jobs (most common first), 3 skills (curated
  or used by jobs), 2 companies with open jobs. `where`: up to 6 cities from open jobs, plus
  "Remote" when it matches. Only data already public.
- UI: both boxes of the shared SearchBox become WAI-ARIA 1.2 comboboxes (list popup, arrow keys,
  Enter, Escape, `aria-activedescendant`); after 2 characters, debounced 200ms; choosing fills
  the box and searches. Grouped by kind with a small label. Works with touch and screen readers.
- Must stay within the first-load budget.

## 4. Install as an app

Why: people who check jobs every day get an icon on their phone or desktop and a full-screen
window, without an app store.

- Web app manifest (`/spa/manifest.webmanifest`): name Rolespire, standalone, start `/`, theme
  colours from the palette, PNG icons 192 / 512 / maskable 512 and an apple-touch-icon, drawn
  from the site's peacock "H" logo mark (implementer's call: the header logo and loading screen are peacock; marigold appears only in emails and share pictures) (the favicon gets the same mark; it was still the pre-redesign
  indigo).
- A small service worker at `/sw.js` (served by Laravel so it can control the whole site): it
  caches only an offline page and shows it when a page can't load offline. Everything else goes
  to the network, so a deploy can never leave people on stale code.
- "Install app" appears where the browser offers installation (Chrome, Edge, Android): in the
  site footer, the phone menu and the signed-in account menu. On iPhone/iPad Safari (no install
  prompt exists) it shows how to use Share → Add to Home Screen. Hidden when already installed.

## 5. Bot protection

Why: stop scripted sign-ups and password-reset spam without slowing real people down.

- Now: a hidden "website" field (a honeypot) on sign-up and forgot-password; the API refuses a
  filled one (`prohibited`). Rate limits and the per-account lock already exist.
- Ready, off by default: a captcha on the same two forms, switched on by setting
  `CAPTCHA_PROVIDER` (`turnstile` recommended, or `recaptcha` for Google reCAPTCHA v2),
  `CAPTCHA_SITE_KEY` and `CAPTCHA_SECRET`. The server verifies the token with the provider; the
  page loads the provider's script only when it is on, and the content security policy allows
  that provider only then. Off: nothing is loaded and no data goes to a third party.
- Implementer's call: not Google reCAPTCHA by default, because it sends every visitor's data to
  Google and the current limits are enough at this size; the switch is there if abuse appears.

## Done means

Each feature has tests that failed first; both suites, lint, build and budget pass; a fresh
whole-branch review; screenshots to the owner; merge only on their word.
