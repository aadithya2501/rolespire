# Pay-first Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Rolespire's whole UI/UX with the approved Pay-first design (new tokens, fonts, components, shells, every screen) while keeping all behaviour and tests working.

**Architecture:** Keep the data and behaviour layer (API modules, hooks, providers, form logic, routes' URLs). Rebuild the design tokens and shared components first, then a role-aware app shell (left rail ≥ 1024px, bottom tabs below), then each area's screens. Two small back-end additions (search `pay_shown`, per-job applicants `per_page`) and the mail theme.

**Tech Stack:** React 19, react-router 8, SCSS modules, Vitest + Testing Library; Laravel 12, PHPUnit; fonts via `@fontsource-variable/anek-latin` and `@fontsource/mukta`.

**Spec:** `docs/superpowers/specs/2026-12-12-payfirst-redesign-design.md` · visual target `docs/design/payfirst-samples/`

## Global Constraints

- Branch `redesign-payfirst`; phases add up there; one merge into `main` at the end, only when the owner says so.
- End of each phase: screenshots (phone 375px and desktop 1280px, light and dark) shown to the owner; their changes are made before the next phase.
- No new runtime dependencies except `@fontsource-variable/anek-latin` and `@fontsource/mukta`; remove `@fontsource-variable/figtree` and `@fontsource-variable/bricolage-grotesque`.
- WCAG 2.2 AA: text 4.5:1 (3:1 at ≥ 24px or 19px bold), control edges and focus 3:1, focus visible and never hidden by sticky bars, every drag has a click/keyboard alternative, targets ≥ 44×44px, reflow at 320px, `prefers-reduced-motion` turns motion off.
- Smallest text 13px; body 16px Mukta, line height 1.6; headings and pay in Anek Latin.
- Colour values exactly as spec §5.1 (light and dark). Marigold `#F5B301` is never text on light backgrounds; peacock is the only action colour.
- Copy: plain, sentence case, no exclamation marks, no emoji, no uppercase tracked labels.
- Shapes: 10px controls, 12–14px cards, pills only for chips; borders not shadows (one shadow level for overlays); motion 150ms / 200ms.
- The "EN · हिं" switch from the samples is not built.
- Every existing behaviour test keeps existing (rename queries where names change); `npm test`, `npm run lint`, `npm run build`, `php artisan test`, `vendor/bin/pint --test` pass at the end of every task.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Long job titles, long company names and wide pay ranges ("AED 140,000–180,000 a year") at 320px must wrap, not overflow or overlap the save button → checked in Task 9's verification step with a long-content fixture test asserting the full text renders, plus the 320px manual check.
2. `?job=<slug>` pointing to a job that is missing, closed or not in the current results → the pane shows "This job is no longer listed" (or the closed state) and the list still works → test in Task 10.
3. Changing filters or the query while a job is open in the pane → `?job` is dropped and the pane closes; browser Back restores the previous selection → test in Task 10.
4. A board move rejected by the server (applicant withdrew meanwhile → 422) → the card returns to its column and the server's message is shown → test in Task 16.
5. An unconfirmed account on a phone (banner + bottom tabs + sticky Apply bar) → banner sits inside the shell above content and never covers the tab bar; focused fields scroll clear of the sticky bars → test in Task 6 (banner placement) and Task 11 (`scroll-padding-bottom` set when the bar is shown).

---

## Phase 1 · Foundations

### Task 1: Fonts, tokens and the contrast test

**Files:**
- Modify: `frontend/package.json`, `frontend/src/main.jsx`, `frontend/src/styles/base/_tokens.scss`, `frontend/src/styles/base/_base.scss`
- Create: `frontend/src/lib/contrast.js`, `frontend/src/styles/tokens.contrast.test.js`

**Interfaces:**
- Produces: tokens `--color-signature` `#F5B301`, `--color-signature-soft` (`#FFF3CC` / dark `rgb(245 179 1 / 16%)`), `--color-signature-text` (`#5C4300` / dark `#F5C94A`), `--color-on-signature` `#14161B`; all spec §5.1 values in the existing names; `--font-sans: 'Mukta', …`; `--font-display: 'Anek Latin Variable', …`; `--weight-display: 800`; `--radius-sm: 10px`; `--radius-md: 14px`; `--duration-base: 200ms`.
- Produces: `contrastRatio(foreground: string, background: string): number` and `parseThemeTokens(scss: string): { light: Record<string,string>, dark: Record<string,string> }` and `flatten(color: string, over: string): string` (resolves `rgb(r g b / a%)` over a hex) in `lib/contrast.js`.

- [ ] **Step 1: Write the failing test** `styles/tokens.contrast.test.js`: read `_tokens.scss` with `node:fs`, parse both themes, and for each theme assert every pair meets its minimum:
  - text/bg 4.5, text/surface 4.5, text-muted/surface 4.5, text-muted/bg 4.5, text-muted/surface-muted 4.5
  - accent/surface 4.5, on-accent/accent 4.5, accent/accent-soft (flattened over surface) 4.5
  - on-signature/signature 4.5, signature-text/signature-soft (flattened over surface) 4.5
  - success/surface, warning/warning-soft, danger/danger-soft 4.5
  - border-strong/surface 3, focus/bg 3
  Plus `contrastRatio('#FFFFFF', '#0B6B6F')` toBeCloseTo(6.28, 1).
- [ ] **Step 2: Run** `npx vitest run src/styles/tokens.contrast.test.js` — expected FAIL (module `lib/contrast` missing / old values).
- [ ] **Step 3: Implement** `lib/contrast.js` (WCAG relative luminance) and replace token values with spec §5.1 (light in `light-theme`, dark in `dark-theme` mixins); swap font packages (`npm i @fontsource-variable/anek-latin @fontsource/mukta`, uninstall the two old ones), import `@fontsource-variable/anek-latin` and `@fontsource/mukta/{400,500,600,700}.css` in `main.jsx`; set the type scale from spec §5.2 (13/14/16/18/20/24/30/38, display `clamp(2.375rem, 5vw, 3.5rem)`) and heading tracking −0.015em in `_base.scss`.
- [ ] **Step 4: Run** the contrast test — PASS; then `npm test` (all), `npm run lint`, `npm run build` — all pass.
- [ ] **Step 5: Commit** `Pay-first foundations: fonts, colour tokens, contrast test`.

### Task 2: Controls restyled (buttons and form fields)

**Files:**
- Modify: `components/Button/*`, `components/Field/*` (TextField, SelectField, TextareaField, PasswordField, FieldShell), `components/Checkbox/*`, `components/CheckboxGroup/*`, `components/Switch/*`, `components/RangeSlider/*`, `components/TagInput/*`, `components/FileDropzone/*`
- Test: `components/components.test.jsx`, `components/inputs.test.jsx`

**Interfaces:**
- Produces: `Button` variants `primary` (peacock fill), `secondary` (1.5px ink outline, was tinted), `ghost`, `danger`, new `signature` (marigold fill, ink text, for search submit); sizes keep `sm|md|lg` with min heights 36/44/52px (sm only inside dense tables, given a 44px hit area via padding).
- Produces: fields with a 1.5px `--color-border-strong` edge, 44px min height, focus = 2px peacock ring with 2px offset.

- [ ] **Step 1: Write the failing test** in `components.test.jsx`: `renders the signature variant` — `render(<Button variant="signature">Search</Button>)`; expect the button's class list to contain the module class for `signature`.
- [ ] **Step 2: Run** `npx vitest run src/components/components.test.jsx` — FAIL.
- [ ] **Step 3: Implement** the variant and restyle all listed components to spec §5.3/§6.1a (radius tokens, borders, sizes, focus ring); no markup changes beyond the new variant.
- [ ] **Step 4: Run** `npm test`, `npm run lint` — PASS. Open `/register` and `/employer/jobs/new` in the browser (light and dark): fields, buttons, tags, dropzone, slider look like the samples; Tab shows a visible ring on each.
- [ ] **Step 5: Commit** `Pay-first controls: buttons and form fields`.

### Task 3: Surfaces and overlays restyled

**Files:**
- Modify: `components/Alert/*`, `components/Badge/*` (+ `ApplicationStatusBadge.jsx`), `components/Tabs/*`, `components/Sheet/*`, `components/ConfirmDialog/*`, `components/DropdownMenu/*`, `components/Toast/*`, `components/Skeleton/*`, `components/Pagination/*`, `components/Timeline/*`
- Test: `components/components.test.jsx`

**Interfaces:**
- Produces: `Badge` tone `signature` (signature-soft background, signature-text colour); Sheet as bottom sheet < 768px and centred dialog ≥ 768px (already) with 200ms slide; overlays use the single overlay shadow.

- [ ] **Step 1: Write the failing test** `renders a signature badge`: `render(<Badge tone="signature">Pay shown by employer</Badge>)`; expect the signature class.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** the tone and restyle the listed components.
- [ ] **Step 4: Run** `npm test`, `npm run lint` — PASS; check a dialog (withdraw), a menu (resume actions), a toast and tabs in the browser, light and dark.
- [ ] **Step 5: Commit** `Pay-first surfaces and overlays`.

### Task 4: New shared pieces: PayLine, ProgressSteps, icons

**Files:**
- Create: `components/PayLine/PayLine.jsx` + `.module.scss`, `components/ProgressSteps/ProgressSteps.jsx` + `.module.scss`
- Modify: `components/index.js`, `components/Icon/Icon.jsx`
- Test: `components/payfirst.test.jsx`

**Interfaces:**
- Consumes: `jobSalary(job)` and the period wording from `features/jobs/components/JobCard.jsx` (move `jobSalary` to `lib/pay.js` and re-export from JobCard for existing imports).
- Produces: `PayLine({ job, size = 'md' | 'lg' })` → shows the formatted pay plus a unit (`a year`, `a month`, `an hour`; INR yearly shows "LPA" figures with unit `a year`) or "Pay not shown"; `ProgressSteps({ status })` → an `ol` labelled "Application progress" with four items Applied, Review, Interview, Offer, `aria-current="step"` on the current one, and for end states (`hired`, `rejected`, `withdrawn`) renders nothing (callers show the badge); `stageIndex(status): -1..3` exported.
- Produces: icons `home`, `compass`, `users`, `layout`, `columns`, `list`, `filter`, `share`, `grip`, `checkCircle`.

- [ ] **Step 1: Write the failing tests:**
  - `PayLine shows the pay and the unit` → for `makePublicJob()` expect text `₹18–28 LPA` and `a year`;
  - `PayLine says when pay is hidden` → `salary: null` → `Pay not shown`;
  - `PayLine keeps very long ranges whole` → AED 140000–180000 yearly → the full formatted string is in the document (Review Focus 1);
  - `ProgressSteps marks the current stage` → status `interview` → item "Interview" has `aria-current="step"`, three items before it are marked done (data attribute `data-done`);
  - `stageIndex` maps submitted→0, reviewing→1, shortlisted→1, interview→2, offered→3, hired/rejected/withdrawn→−1.
- [ ] **Step 2: Run** `npx vitest run src/components/payfirst.test.jsx` — FAIL.
- [ ] **Step 3: Implement** both components and the icons (24px stroke, 1.75).
- [ ] **Step 4: Run** `npm test`, `npm run lint`, `npm run build` — PASS.
- [ ] **Step 5: Commit** `Pay-first shared pieces: PayLine, ProgressSteps, icons`.
- [ ] **Step 6: Phase 1 checkpoint:** fresh review of the phase diff (separate reviewer; findings fixed with failing tests first), then screenshots of `/register`, `/jobs`, `/seeker/resumes`, `/employer/jobs/new` (phone + desktop, light + dark) for the owner; apply requested changes.

## Phase 2 · Shells

### Task 5: Public header and footer

**Files:**
- Modify: `app/layouts/SiteHeader.jsx` + `.module.scss`, `app/layouts/SiteFooter.jsx` + `.module.scss`, `features/auth/components/UserMenu.jsx`
- Test: `app/layouts/shell.test.jsx` (create)

**Interfaces:**
- Produces: header nav labelled "Primary" with links "Find jobs" (`/jobs`) and "For employers" (`/employers`), then "Sign in" + "Get started" (guest) or the account menu; theme toggle kept; on < 768px a menu button opens a Sheet with the same links.

- [ ] **Step 1: Write the failing tests:** guest on `/employers` sees links "Find jobs", "For employers", "Sign in", "Get started" (href `/register`); there is no "Companies" link; on a narrow viewport (mock `matchMedia` false for `(min-width: 48rem)`) the "Menu" button opens a dialog containing "Find jobs".
- [ ] **Step 2: Run** `npx vitest run src/app/layouts/shell.test.jsx` — FAIL.
- [ ] **Step 3: Implement** to sample `03-home-and-sign-in.html` (logo mark, 64px bar, marigold not used in the header). Add `hooks/useMediaQuery.js` → `useMediaQuery(query: string): boolean` (matchMedia + change listener) and a `matchMedia` stub in `test/setup.js` that returns `matches: false` unless a test overrides it.
- [ ] **Step 4: Run** `npm test`, `npm run lint` — PASS.
- [ ] **Step 5: Commit** `Pay-first public header and footer`.

### Task 6: Signed-in shell (rail + bottom tabs) for both roles

**Files:**
- Create: `app/layouts/AppShell.jsx` + `.module.scss`, `app/layouts/navigation.js`
- Modify: `features/seeker/SeekerLayout.jsx`, `features/employer/EmployerLayout.jsx`, `features/auth/components/VerifyEmailBanner.jsx`
- Delete: `components/SectionBar/*`
- Test: `app/layouts/shell.test.jsx`

**Interfaces:**
- Consumes: `useMediaQuery` (Task 5), `useAuth`, `VerifyEmailBanner`.
- Produces: `navigation.js` exports `navFor(role): { rail: NavItem[], tabs: NavItem[], more: NavItem[], action?: {to,label} }` where `NavItem = { to, label, icon, end?, count? }`. Seeker rail: Home `/seeker` (end), Jobs `/jobs`, Saved `/seeker/saved`, Applications `/seeker/applications`, Resumes `/seeker/resumes`, Profile `/seeker/profile`; seeker tabs: Home, Jobs, Saved, Me; seeker more (inside "Me"): Applications, Resumes, Profile, Account. Employer rail: Overview `/employer` (end), Jobs `/employer/jobs`, Applicants `/employer/applicants`, Company `/employer/company`, action "Post a job" `/employer/jobs/new`; employer tabs: Overview, Jobs, Applicants, More; more: Company, Account.
- Produces: `AppShell({ children })` renders, ≥ 1024px, `<nav aria-label="Main">` rail with the account block at the bottom (name, "Account", "Sign out"); < 1024px a top bar and `<nav aria-label="Main">` bottom tab bar (only one rendered at a time, chosen by `useMediaQuery('(min-width: 64rem)')`); the "Me"/"More" tab opens a Sheet listing `more` + "Sign out". Reads `useMatches()` and hides the tab bar when any match has `handle.hideTabs`. The banner renders inside `main`, above the page.

- [ ] **Step 1: Write the failing tests:**
  - desktop seeker (`matchMedia` true) on `/seeker`: navigation "Main" has links Home, Jobs, Saved, Applications, Resumes, Profile; Home has `aria-current="page"`;
  - phone seeker on `/seeker`: navigation "Main" has Home, Jobs, Saved, Me; pressing Me opens a dialog with Applications, Resumes, Profile, Account, Sign out;
  - desktop employer on `/employer/jobs`: Jobs current; link "Post a job" → `/employer/jobs/new`;
  - unconfirmed seeker on phone: the banner text is inside `main` and before the page heading (Review Focus 5);
  - existing tests that queried "Job seeker sections"/"Employer sections" now query navigation "Main".
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** to sample `04-signed-in-desktop.html` and `02-phone.html`; SeekerLayout and EmployerLayout render `AppShell` (EmployerLayout keeps its company context and error alert); remove SectionBar.
- [ ] **Step 4: Run** `npm test`, `npm run lint`, `npm run build` — PASS.
- [ ] **Step 5: Commit** `Pay-first signed-in shell: rail on desktop, bottom tabs on phones`.

### Task 7: Which pages use which shell; `/` for signed-in people

**Files:**
- Modify: `app/routes.jsx`, `app/layouts/AppLayout.jsx`
- Create: `app/layouts/ShellSwitch.jsx`, `features/home/HomeGate.jsx`
- Test: `app/layouts/shell.test.jsx`, `features/auth/auth.test.jsx`

**Interfaces:**
- Consumes: `AppShell` (Task 6), `dashboardPath(role)`.
- Produces: `ShellSwitch` = `AppShell` with `<Outlet/>` when signed in, else the public layout; used for `/jobs`, `/jobs/:slug`, `/companies/:slug`, `/account`. Public layout only: `/employers`, `/verify-email`, `/email/unsubscribe`, auth pages, not found. `HomeGate` on `/`: signed in → `<Navigate to={dashboardPath(role)} replace/>`, loading → nothing, guest → `HomePage`. `/jobs/:slug` route gets `handle: { hideTabs: true }`.

- [ ] **Step 1: Write the failing tests:** signed-in seeker visiting `/` lands on `/seeker`; guest visiting `/` sees the home heading; signed-in seeker on `/jobs` sees navigation "Main" (rail); signed-in seeker on `/employers` sees the public header ("For employers" link) and no "Main" navigation; employer on `/account` sees navigation "Main" with Overview.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** the route regrouping (URLs unchanged).
- [ ] **Step 4: Run** `npm test`, `npm run lint`, `npm run build` — PASS.
- [ ] **Step 5: Commit** `Pay-first shells per page; signed-in home redirect`.
- [ ] **Step 6: Phase 2 checkpoint:** fresh review of the phase diff (separate reviewer; findings fixed with failing tests first), then screenshots of the guest header, seeker and employer shells (rail and tabs, Me/More sheet), light + dark; owner's changes applied.

## Phase 3 · Public screens

### Task 8: Back end: "Pay shown only" search filter

**Files:**
- Modify: `backend/app/Http/Requests/SearchJobsRequest.php`, `backend/app/Support/JobSearch.php`, `docs/api.md`
- Test: `backend/tests/Feature/Api/PublicJobsTest.php`

**Interfaces:**
- Produces: `GET /api/v1/jobs?pay_shown=1` → only jobs with `salary_visible = true` and (`salary_min` or `salary_max` not null); `pay_shown` validated `nullable|boolean`.

- [ ] **Step 1: Write the failing test** `test_pay_shown_only_lists_jobs_that_show_their_pay`: three published jobs (visible pay; hidden pay; visible flag but no amounts) → `?pay_shown=1` returns exactly the first.
- [ ] **Step 2: Run** `php artisan test --filter=pay_shown` — FAIL.
- [ ] **Step 3: Implement** `JobSearch::applyPayShown(Builder $query, array $filters): void`, called from `query()`.
- [ ] **Step 4: Run** `php artisan test`, `vendor/bin/pint --test` — PASS.
- [ ] **Step 5: Commit** `Search: pay shown only filter`.

### Task 9: Job card and home page

**Files:**
- Modify: `features/jobs/components/JobCard.jsx` + `.module.scss`, `features/home/HomePage.jsx` + `.module.scss`
- Test: `features/jobs/jobs.test.jsx`, `features/home/home.test.jsx` (create)

**Interfaces:**
- Consumes: `PayLine`, `SaveJobButton`, `searchJobs`.
- Produces: `JobCard({ job, headingLevel = 3, selected = false, onSelect?: (job) => void })` — pay line first, title, company · place · mode, up to two tags ("New today" if published < 24h ago, signature tone; job type), save button top-right; when `onSelect` is given the card's main link calls it (split view) instead of navigating, and `selected` sets `aria-current="true"` plus the selected style.
- Produces: home sections per sample 03: headline "Every job, with the pay up front.", search (role + place, signature Search button) submitting to `/jobs?q=&location=`, popular chips (Remote, Bengaluru, Internships, "Pay shown only" → `/jobs?pay_shown=1`), "Browse by city" (Bengaluru, Mumbai, Pune, Remote) with live totals from `searchJobs({ location })` (hidden if a request fails), "Latest jobs" (3 newest), the two-audience block.

- [ ] **Step 1: Write the failing tests:** card shows pay text before the title in DOM order; hidden pay card shows "Pay not shown"; a job published 2 hours ago shows "New today"; long title + long company + AED range fixture renders all three strings (Review Focus 1); home renders "Browse by city" with "Bengaluru" and a total "12 jobs" from a mocked `GET jobs?location=Bengaluru` meta.total 12; "Pay shown only" chip links to `/jobs?pay_shown=1`.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** to samples 01 and 03.
- [ ] **Step 4: Run** `npm test`, `npm run lint` — PASS; check `/` and `/jobs` at 320px in the browser with the long-content fixture (no horizontal scroll, save button not overlapped).
- [ ] **Step 5: Commit** `Pay-first job cards and home page`.

### Task 10: Search page: chips and the job beside the list

**Files:**
- Modify: `features/jobs/pages/JobSearchPage.jsx` + `.module.scss`, `features/jobs/components/FilterPanel.jsx`, `lib/jobFilters.js`
- Create: `features/jobs/components/FilterChips.jsx`, `features/jobs/components/JobDetails.jsx`, `features/jobs/components/JobPreviewPane.jsx`
- Test: `features/jobs/jobs.test.jsx`

**Interfaces:**
- Consumes: `JobCard` (`onSelect`, `selected`), `fetchJob`, `useMediaQuery('(min-width: 64rem)')`.
- Produces: `lib/jobFilters.js` adds `pay_shown` (boolean, `'1'` in the URL) to the filters and `toApiQuery`; `job` (slug) is a separate URL key, not a filter.
- Produces: `JobDetails({ job, moreFromCompany, viewerApplication, variant: 'page' | 'pane' })` — header, PayLine size lg, "Pay shown by employer" badge when pay is visible, actions (ApplyPanel + SaveJobButton), facts, description, skills, company card; used by the job page (Task 11) and the pane.
- Produces: `FilterChips` — "Pay shown only" toggle chip first, then Work mode, Job type, Pay, Experience, Industry chips (each opens a popover on desktop with the matching FilterPanel section and Apply/Clear) and "More filters" (opens the existing Sheet on phones, the full panel on desktop); result count and sort on the same row.
- Produces: split view on desktop: clicking a card sets `?job=<slug>` (push), the pane loads it with `fetchJob`; ArrowDown/ArrowUp in the list move focus and selection; Escape closes the pane; changing any filter or query removes `job`. Phones: cards navigate to `/jobs/:slug` as today.

- [ ] **Step 1: Write the failing tests** (desktop tests stub `matchMedia` true):
  - pressing "Pay shown only" sends `pay_shown=1` and the URL shows `pay_shown=1`;
  - clicking the second card sets `?job=<slug>` and the pane heading (level 2, the job title) appears, the card has `aria-current="true"`;
  - ArrowDown from the first card selects the second;
  - `?job=missing` with the job API returning 404 shows "This job is no longer listed" in the pane and the list still renders (Review Focus 2);
  - changing the work-mode filter while a job is open removes `job` from the URL; going Back restores it (Review Focus 3);
  - on phone (`matchMedia` false) clicking a card navigates to `/jobs/<slug>`.
- [ ] **Step 2: Run** `npx vitest run src/features/jobs` — FAIL.
- [ ] **Step 3: Implement** to sample 01.
- [ ] **Step 4: Run** `npm test`, `npm run lint`, `npm run build` — PASS; keyboard-walk `/jobs` in the browser.
- [ ] **Step 5: Commit** `Pay-first search: filter chips, pay shown only, job beside the list`.

### Task 11: Job page with sticky actions on phones

**Files:**
- Modify: `features/jobs/pages/JobDetailPage.jsx` + `.module.scss`, `features/jobs/components/ApplyPanel.jsx` + `.module.scss`
- Test: `features/jobs/jobs.test.jsx`, `features/seeker/applications.test.jsx`

**Interfaces:**
- Consumes: `JobDetails` (variant `page`), `useMediaQuery`, route `handle.hideTabs` (Task 7).
- Produces: on < 1024px a fixed bottom bar with Save (icon, 46px) and the primary action ("Apply in 1 minute", or the guest/applied/unconfirmed variants of ApplyPanel); while shown it sets `document.documentElement.style.scrollPaddingBottom` to the bar's height and removes it on unmount.

- [ ] **Step 1: Write the failing tests:** phone, signed-in seeker on a job page: a "Job actions" region (`role="region"`, `aria-label="Job actions"`) contains "Save job" and "Apply in 1 minute"; `document.documentElement.style.scrollPaddingBottom` is non-empty while mounted and empty after navigating away (Review Focus 5); "Pay shown by employer" appears for a job with pay; existing ApplyPanel tests still pass with the renamed button.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** to sample 02 (job page).
- [ ] **Step 4: Run** `npm test`, `npm run lint` — PASS.
- [ ] **Step 5: Commit** `Pay-first job page and sticky actions`.

### Task 12: Remaining public pages

**Files:**
- Modify: `features/jobs/pages/CompanyPublicPage.*`, `features/home/EmployersPage.*`, `features/auth/AuthLayout.*`, `features/auth/pages/*.module.scss`, `features/misc/NotFoundPage.jsx` + `Placeholder.module.scss`, `app/RouteError.jsx`, `features/account/VerifyEmailPage.jsx`, `features/account/UnsubscribePage.jsx`, `features/account/AccountPage.module.scss`
- Test: existing suites

**Interfaces:**
- Produces: AuthLayout split (form left; peacock panel right with the line "The salary is on the card, not hidden in an interview." and a sample-style JobCard built from a static example job) ≥ 1024px; form only below.

- [ ] **Step 1: Write the failing test** in `features/auth/auth.test.jsx`: the sign-in page shows the text "The salary is on the card" when `matchMedia` is true and not when false.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** the split layout and restyle the listed pages.
- [ ] **Step 4: Run** `npm test`, `npm run lint`, `npm run build` — PASS.
- [ ] **Step 5: Commit** `Pay-first public pages: company, for employers, sign-in, errors`.
- [ ] **Step 6: Phase 3 checkpoint:** fresh review of the phase diff (separate reviewer; findings fixed with failing tests first), then screenshots of home, search (with pane), job page (phone with sticky bar), company, for employers, sign-in, not found; owner's changes applied.

## Phase 4 · Job seeker screens

### Task 13: Seeker home and applications

**Files:**
- Modify: `features/seeker/pages/SeekerOverviewPage.jsx`, `features/seeker/pages/MyApplicationsPage.jsx`, `features/seeker/pages/MyApplicationPage.jsx`, `features/seeker/Dashboard.module.scss`, `features/seeker/Seeker.module.scss`
- Test: `features/seeker/dashboards.test.jsx`, `features/seeker/applications.test.jsx`

**Interfaces:**
- Consumes: `ProgressSteps`, `stageIndex`, `PayLine`, `JobCard`.
- Produces: home per sample 04: greeting, search box (signature button → `/jobs?q=`), "Your applications" tile (up to 3 active from `GET seeker/applications`, each with ProgressSteps), recent updates, "Jobs for you" (JobCard), saved count, profile ring with next checklist item.

- [ ] **Step 1: Write the failing tests:** home shows "Your applications" with an application at interview whose "Interview" step has `aria-current="step"`; application list rows show ProgressSteps for active ones and a badge ("Not selected") for closed ones; application detail shows ProgressSteps above the timeline.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** `npm test`, `npm run lint` — PASS.
- [ ] **Step 5: Commit** `Pay-first job seeker home and applications`.

### Task 14: Saved, resumes, profile, account

**Files:**
- Modify: `features/seeker/pages/SavedJobsPage.jsx`, `ResumesPage.jsx`, `ProfilePage.jsx`, `features/account/AccountPage.jsx`, `features/account/NotificationSettings.jsx`, their styles
- Test: existing suites

- [ ] **Step 1: Write the failing test** in `features/jobs/saved.test.jsx`: saved rows lead with PayLine text ("₹18–28 LPA") before the title.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** (restyle; Saved rows use the card anatomy).
- [ ] **Step 4: Run** `npm test`, `npm run lint`, `npm run build` — PASS.
- [ ] **Step 5: Commit** `Pay-first saved jobs, resumes, profile, account`.
- [ ] **Step 6: Phase 4 checkpoint:** fresh review of the phase diff (separate reviewer; findings fixed with failing tests first), then screenshots of every seeker screen, phone + desktop, light + dark; owner's changes applied.

## Phase 5 · Employer screens

### Task 15: Back end `per_page`; employer pages restyled

**Files:**
- Modify: `backend/app/Http/Controllers/Api/V1/Employer/ApplicantController.php`, `docs/api.md`, `frontend/src/api/employer.js`, `features/employer/pages/{EmployerOverviewPage,EmployerJobsPage,CompanyPage,JobEditorPage,AllApplicantsPage,ApplicantPage}.*`, `features/employer/pages/FormPage.module.scss`
- Test: `backend/tests/Feature/Api/ApplicationsTest.php`, existing frontend suites

**Interfaces:**
- Produces: `GET /employer/jobs/{id}/applications?per_page=` (integer 1–100, default 20); `fetchApplicants(jobId, { status, page, perPage })`.

- [ ] **Step 1: Write the failing test** `test_per_job_applicants_can_be_fetched_in_larger_pages`: 25 applications → `?per_page=100` returns 25 in one page; `?per_page=101` → 422.
- [ ] **Step 2: Run** `php artisan test --filter=larger_pages` — FAIL.
- [ ] **Step 3: Implement** the parameter; restyle the listed employer pages (overview tiles and pipeline in the new tokens; jobs list rows; forms in the new field styles).
- [ ] **Step 4: Run** `php artisan test`, `vendor/bin/pint --test`, `npm test`, `npm run lint` — PASS.
- [ ] **Step 5: Commit** `Employer pages restyled; per-job applicants per_page`.

### Task 16: Applicant board with confirmed moves

**Files:**
- Create: `features/employer/components/ApplicantBoard.jsx` + `.module.scss`, `features/employer/components/MoveConfirm.jsx`
- Modify: `features/employer/pages/ApplicantsPage.jsx`
- Test: `features/employer/board.test.jsx` (create)

**Interfaces:**
- Consumes: `fetchApplicants(jobId, { perPage: 100 })`, `changeApplicantStatus(id, status, note)`, `DropdownMenu`, `useToast`.
- Produces: `ApplicantsPage` toggle "Board" / "List" (radio group named "View"), choice stored in `localStorage['rolespire.applicants.view']` (try/catch). `ApplicantBoard({ applications, statuses, onMoved })`: columns for submitted, reviewing, shortlisted, interview, offered, hired (labels from `statuses`), plus a collapsed "Closed" column (rejected, withdrawn) that expands on click; each card: name (link to `/employer/applicants/:id`), applied date, "Cover letter" mark, "Move to…" menu (all stages except its own, `withdrawn` never offered; no menu for withdrawn cards); cards are `draggable`, columns accept drops. Drop or menu choice opens `MoveConfirm({ applicant, toLabel, onConfirm(note), onCancel })` — a dialog "Move <name> to <stage>?" with an optional "Message to the applicant" field (max 500) and Move / Cancel; Move calls `changeApplicantStatus` and moves the card; failure returns it and toasts the server message. When the total exceeds 100: "Showing 100 of N. Use List to see everyone."

- [ ] **Step 1: Write the failing tests:**
  - board shows a column "Interview" containing "Sara Khan";
  - "Move to…" on Asha → "Interview" → dialog "Move Asha Verma to Interview?" → typing a message → Move sends `{ status: 'interview', note: 'Panel on 12 Dec' }` and Asha now appears in the Interview column;
  - Cancel sends nothing and Asha stays in Applied;
  - dispatching `dragStart` on Asha's card and `drop` on the Interview column (with a stub `dataTransfer`) opens the same dialog;
  - the server answering 422 `{ message: 'The applicant withdrew this application, so it can no longer change.' }` puts Asha back in Applied and shows that message (Review Focus 4);
  - a withdrawn card has no "Move to…" button;
  - choosing "List" shows the list and survives a remount (localStorage).
- [ ] **Step 2: Run** `npx vitest run src/features/employer/board.test.jsx` — FAIL.
- [ ] **Step 3: Implement** to sample 04 (board).
- [ ] **Step 4: Run** `npm test`, `npm run lint`, `npm run build` — PASS; in the browser move a demo applicant by keyboard only and by drag, and confirm the queued email in the log after `php artisan queue:work --stop-when-empty`.
- [ ] **Step 5: Commit** `Applicant board with confirmed moves`.
- [ ] **Step 6: Phase 5 checkpoint:** fresh review of the phase diff (separate reviewer; findings fixed with failing tests first), then screenshots of every employer screen including the board and the confirm dialog; owner's changes applied.

## Phase 6 · Emails, states, standards, review

### Task 17: Email theme

**Files:**
- Modify: `backend/resources/views/vendor/mail/html/themes/rolespire.css`, `backend/resources/views/vendor/mail/html/header.blade.php`
- Test: `backend/tests/Feature/NotificationsTest.php`

- [ ] **Step 1: Write the failing test:** in `test_every_email_renders_with_the_rolespire_template` change the theme assertion from `#2e3a8c` to `#0B6B6F` (case-insensitive) and add an assertion for `#F5B301` (the header mark).
- [ ] **Step 2: Run** `php artisan test --filter=every_email_renders` — FAIL.
- [ ] **Step 3: Implement:** buttons and links peacock, header mark marigold with ink "H", text `#14161B`, footer muted `#4A4F59`, background `#FAF9F6`.
- [ ] **Step 4: Run** `php artisan test`, `vendor/bin/pint --test` — PASS.
- [ ] **Step 5: Commit** `Pay-first email theme`.

### Task 18: Font preload, states sweep, standards pass

**Files:**
- Modify: `frontend/vite.config.js` (`build.manifest: true`), `backend/app/Http/Controllers/SpaController.php`, `backend/config/spa.php`, `frontend/src/styles/base/_base.scss`, any page missing a state
- Test: `backend/tests/Feature/SpaTest.php`, `backend/tests/fixtures/` (add a manifest fixture)

**Interfaces:**
- Produces: when `public/spa/.vite/manifest.json` lists woff2 assets whose names start with `anek-latin-latin-wght` and `mukta-latin-400`, the page head gets `<link rel="preload" as="font" type="font/woff2" crossorigin href="/spa/assets/…">` for each (nonce not needed for links); `config('spa.manifest_path')`.
- Produces: metric-matched fallback faces (`size-adjust`, `ascent-override`) for Anek and Mukta in `_base.scss` so swapping fonts doesn't shift layout.

- [ ] **Step 1: Write the failing test** `test_pages_preload_the_two_first_paint_fonts`: with a fixture manifest, `GET /jobs` contains two `rel="preload" as="font"` links with those hrefs; without a manifest, none.
- [ ] **Step 2: Run** `php artisan test --filter=preload` — FAIL.
- [ ] **Step 3: Implement**; then sweep every data view for the four states (spec §6.5) and fix any gap.
- [ ] **Step 4: Run** all suites and the build; then in the browser: keyboard-only walk of every screen, 320px reflow, dark mode, reduced motion; compare main bundle gzip size to 127 KB (must not exceed it); record LCP, CLS and INP (tap a card, a chip, Apply) from the Performance panel for home, search and the job page; targets LCP ≤ 2.5s, CLS < 0.1, INP ≤ 200ms.
- [ ] **Step 5: Commit** `Font preload, fallback metrics, states sweep`.

### Task 19: Docs, review and merge

**Files:**
- Modify: `docs/decisions.md`, `docs/ROADMAP.md`, `README.md`

- [ ] **Step 1:** Add decisions 61+ (Pay-first adopted; Anek + Mukta; board confirms moves; shells per page; single merge) and a roadmap row "Redesign: Pay-first — Done".
- [ ] **Step 2:** Run every suite, lint, build, `composer audit`, `npm audit --omit=dev`.
- [ ] **Step 3:** Fresh whole-branch review (separate reviewer, most capable model); fix findings with failing tests first.
- [ ] **Step 4:** Final screenshots to the owner; on their word, fast-forward `main` to `redesign-payfirst`.
