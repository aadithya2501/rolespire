# Rolespire "Pay-first" redesign

Status: draft for approval (builder check done) · 2026-12-12 · replaces the Phase 3 "newspaper
jobs column" design.

**Visual target:** the approved samples in `docs/design/payfirst-samples/` (desktop search,
phone home and job page, public home, sign-in, job seeker home, employer board). Screens with
a sample are built to match it; the rest follow this document's design language.

## 1. Intent

The owner is not satisfied with the current UI/UX "at all" and asked for a complete change:
new layouts, navigation, components, type and colour, held to international standards. After
reviewing 10 concepts they approved **Pay-first**: a design built around one promise, *pay
transparency*, that is phone-first for job seekers, fast on desktop, accessible (WCAG 2.2 AA),
and ready for Indian scripts.

Why pay-first: many Indian job ads hide the salary. Making pay the first thing on every card,
badging jobs that show it, and offering "Pay shown only" as the first filter gives Rolespire a
product identity, not just a look.

## 2. Goals, non-goals, anti-goals

**Goals**
- Every screen, both roles, phone and desktop, light and dark: rebuilt in the new system.
- New information architecture: signed-in app shell (left rail on desktop, bottom tabs on
  phones); search with the job beside the list on desktop; employer applicant board.
- WCAG 2.2 AA everywhere (AAA for body text where the palette allows); verified by tests.
- Performance budget (section 9) met on the production build.
- Fonts that cover Latin and Devanagari, so a later Hindi UI needs no redesign.

**Non-goals (this project)**
- Hindi or other translated UI. The samples showed an "EN · हिं" switch; it is **not built**
  until translations exist (a dead switch would fail usability). Fonts and layout are ready.
- Right-to-left (Arabic) UI. Styles use logical properties so it can come later.
- New back-end features beyond the small ones listed in section 8.
- Swipe-deck mode, maps, photos of people, illustrations.

**Anti-goals (would make this a failure even if it "works")**
- Any text or control below WCAG 2.2 AA contrast, in light or dark mode.
- Any action reachable only by drag, swipe or hover.
- Looking like a generic template: purple/blue gradients, glows, emoji labels, uppercase
  tracked labels, stock illustrations.
- Layout shift on load (CLS ≥ 0.1) or a slower first page than today.
- Breaking existing behaviour: every current feature and API flow keeps working.

## 3. Constraints

- Stack stays: React 19, react-router, SCSS modules, hand-built components, no UI kit, no new
  runtime libraries (vanilla-first). Fonts via `@fontsource*` packages (self-hosted).
- Laravel serves the built app and injects per-page head tags; the API is unchanged except
  section 8.
- The owner approves visual changes from samples before they ship (one sample round per
  build phase, section 11).
- Existing tests check behaviour by accessible names; names may change but every behaviour
  test must still exist and pass.

## 4. Approaches considered

| | Approach | Trade-off | Decision |
|---|---|---|---|
| A | Restyle in place: change tokens and components, keep layouts | Fast, low risk, but the owner explicitly rejected "just colours" | Rejected |
| B | Rewrite the frontend from scratch | Clean slate, but throws away working, tested behaviour (auth, apply, uploads, saved jobs, emails) | Rejected |
| C | **Rebuild the design system and every layout, keep the data and behaviour layer** (API modules, hooks, providers, routes, form logic) | Full new UI/UX at the cost of touching every page; behaviour stays tested | **Chosen** |

Among the 10 visual concepts, Pay-first was approved; it combines concept 3's phone-first app
structure, concept 1's desktop split view and applicant board, and concept 4's palette, plus
pay transparency, Indian-script fonts and verified accessibility.

## 5. Design language

### 5.1 Colour tokens (replace `styles/base/_tokens.scss` values; token *names* kept where possible)

Light (default):

| Token | Value | Use |
|---|---|---|
| `--color-bg` | `#FAF9F6` paper | page |
| `--color-surface` | `#FFFFFF` | cards, panes, bars |
| `--color-surface-muted` | `#F2F0EB` | chips, skeletons, quiet fills |
| `--color-border` | `#E4E1DA` | decorative card edges |
| `--color-border-strong` | `#8C877D` | control edges that must be seen (3.6:1) |
| `--color-text` | `#14161B` ink | text (17:1 on paper) |
| `--color-text-muted` | `#4A4F59` | secondary text (8.2:1) |
| `--color-accent` | `#0B6B6F` peacock | primary actions, links, pay figures (6.3:1 with white) |
| `--color-accent-hover` | `#08575A` | |
| `--color-accent-soft` | `#E3F1F1` | selected states, logo tiles |
| `--color-on-accent` | `#FFFFFF` | |
| `--color-signature` (new) | `#F5B301` marigold | search button, "pay shown" mark; always with ink text (9.8:1) |
| `--color-signature-soft` (new) | `#FFF3CC` | badges; text `#5C4300` (8.4:1) |
| `--color-success` / `-soft` | `#1E7A4C` / `#E3F2EA` | |
| `--color-warning` / `-soft` | `#8A5A00` / `#FBF0D9` | |
| `--color-danger` / `-soft` | `#B42318` / `#FBE6E4` | |
| `--color-focus` | `#0B6B6F` | focus ring (2px + 2px offset) |

Dark: bg `#0F1114`, surface `#171A1F`, surface-muted `#1F232A`, border `#2A2F37`,
border-strong `#6B727E`, text `#EEF0F2`, text-muted `#AEB4BE`, accent `#5CC3C3` (on-accent
`#0F1114`), accent-soft `rgb(92 195 195 / 14%)`, signature stays `#F5B301` with ink text,
signature-soft `rgb(245 179 1 / 16%)` with text `#F5C94A`; success/warning/danger lightened
to ≥ 4.5:1 on `#171A1F`.

Rules: marigold is never text on light backgrounds and never a large fill behind body copy;
peacock is the only action colour; status colours only for status.

### 5.2 Type

- **Anek Latin** (variable, Ek Type) for headings, the logo and pay figures. Weights 600–800,
  tracking −0.015em at ≥ 24px.
- **Mukta** (Ek Type) for all other text: 400, 500, 600, 700. Includes Devanagari; fontsource's
  `unicode-range` means Devanagari files download only when Devanagari text is on the page.
- Scale (rem, 16px root): 13 (smallest anywhere), 14, 16 (body), 18, 20, 24, 30, 38, display
  `clamp(38px, 5vw, 56px)`. Body line height 1.6; headings 1.1–1.2.
- Pay figures: Anek 800 with `font-variant-numeric: tabular-nums`; the unit ("a year", "LPA",
  "/mo") in Mukta 600 muted.
- Figtree and Bricolage packages are removed.

### 5.3 Space, shape, depth, motion

- 4px base, steps 4/8/12/16/24/32/48/64/96 (existing `--space-*` names kept).
- Radius: 10px controls, 12–14px cards, 999px chips/pills only.
- Depth: borders, not shadows; one shadow level for overlays (menus, sheets, dialogs, toasts).
- Motion: 150ms (state) / 200ms (panels); ease `cubic-bezier(0.2, 0.7, 0.2, 1)`; detail pane
  and sheets slide 8px + fade; all motion off under `prefers-reduced-motion`.
- Touch targets ≥ 44×44px for every interactive element (chips 32px tall get 44px hit areas).
- Icons: the existing hand-drawn 24px stroke set, stroke 1.75, plus new icons needed (home,
  compass, briefcase-stage, grip, columns, list, filter, share, check-circle).

### 5.4 Signature details

- **Pay first:** every job card starts with the pay line; "Pay not shown" in muted Anek when
  hidden. The job page puts pay directly under the title.
- **"Pay shown by employer"** badge (signature-soft) on job pages with visible pay.
- **Marigold search button** everywhere a search box appears.
- **Progress bars** for applications: Applied → Review → Interview → Offer (4 segments;
  "Not selected"/"Withdrawn"/"Hired" are end states shown as a labelled badge instead).

## 6. Information architecture and screens

### 6.1 Shells

- **Public shell:** top bar (logo, search box on desktop for search and job pages, links
  "Find jobs" and "For employers", then Sign in + Get started, or the account menu), footer.
  No "Companies" link: there is no company directory, so it would lead nowhere. Phones: logo,
  search icon, menu.
- **Signed-in shell (both roles):** replaces `SectionBar`.
  - Desktop (≥ 1024px): 232px left rail with logo, nav, and the account menu at the bottom;
    content on the right; public pages (search, job) open inside this shell when signed in.
  - Tablet/phone (< 1024px): top bar + **bottom tab bar** (4 tabs, 44px+ targets, labels always
    visible). Overflow items live in the "Me"/"More" tab.
  - Job seeker nav: Home (`/seeker`), Jobs (`/jobs`), Saved, Applications, Resumes, Profile.
    Bottom tabs: Home, Jobs, Saved, Me (Me → Applications, Resumes, Profile, Account, Sign out).
  - Employer nav: Overview, Jobs, Applicants, Company, plus "Post a job" button. Bottom tabs:
    Overview, Jobs, Applicants, More (Company, Account, Sign out).
- The email-confirmation banner sits above content in both shells.
- **Which pages use which shell** (builder check):
  - Signed-in shell (when signed in): `/jobs`, `/jobs/:slug`, `/companies/:slug`, `/account`,
    and the job seeker and employer areas. Signed out, the same pages use the public shell.
  - Always the public shell: `/employers`, sign-in/register/forgot/reset, `/verify-email`,
    `/email/unsubscribe`, not found. These are reached from emails or while signed out.
  - `/` for a signed-in person redirects to their home (`/seeker` or `/employer`); guests see
    the public home page.
  - Phone job page: the bottom tabs hide and the Apply/Save bar takes their place (a back
    arrow returns to the list). Every sticky bar sets `scroll-padding-bottom` to its height so
    focused elements are never hidden behind it (WCAG 2.4.11).

### 6.1a Component anatomy (from the samples)

- **Job card:** pay line first (Anek 800, unit in Mukta muted) or "Pay not shown" (Anek 700,
  muted); title (Mukta 700, 15–16px); company · city · work mode (muted); up to two tags
  ("New today" in signature-soft, job type in surface-muted); save button top-right (44px hit
  area). Whole card is one link (stretched link), the save button sits above it. Selected
  state in split view: 2px peacock border.
- **Search box:** 1.5px ink border, 12–14px radius, two fields (role, place) and a marigold
  "Search" button with ink text; ≥ 44px tall (50–54px on home).
- **Filter chips:** pill, 32px visual / 44px hit; selected = ink fill, white text; each opens a
  popover (desktop) or the filter sheet (phone) with Apply/Clear; "Pay shown only" is a toggle.
- **Rail item:** 44px tall, icon 20px + label, selected = accent-soft fill with accent text;
  counts right-aligned in muted text.
- **Bottom tab:** icon 20px over a 11–12px label, ≥ 46px tall, selected = accent + 700 weight.
- **Progress bar (applications):** 4 equal segments, 6–7px, filled in accent up to the current
  stage, stage labels below on detail and home tiles.
- **Buttons:** primary = peacock fill; secondary = 1.5px ink outline; ghost = text only;
  10px radius; ≥ 44px tall.

### 6.2 Public screens

1. **Home** (`/`): display headline, large search (role + city + marigold button), popular
   searches as chips, "Browse by city" row (live counts from search totals), "Latest jobs"
   (pay-first cards), a two-column block for job seekers / employers. No invented numbers.
2. **Search** (`/jobs`):
   - Top: search box; filter chips row (first chip "Pay shown only", then Work mode, Job type,
     Pay, Experience, Industry, "More filters"); result count; sort.
   - Desktop ≥ 1024px: list (left, 40%) + **detail pane** (right, 60%). Selecting a card loads
     the job into the pane and sets `?job=<slug>` (shareable, back button works). Keyboard: up
     /down moves selection in the list, Enter opens the pane, the pane has its own heading for
     screen readers. The full job page still exists for direct links and SEO.
   - Phone/tablet: list only; a card opens the job page. Filters open in a full-height sheet
     with "Show N jobs".
3. **Job page** (`/jobs/:slug`): logo, title, company · city · mode, pay line + badge, Apply
   and Save (sticky bar at the bottom on phones), quick facts, description, skills, company
   card, "More from this company". Apply opens the existing apply flow in a sheet/dialog.
4. **Company page**, **For employers**, **Not found / error**, **Sign in / Register / Forgot /
   Reset**, **Verify email**, **Unsubscribe**: restyled in the new system; sign-in pages use
   a split layout on desktop (form left, a pay-first job card preview right).

### 6.3 Job seeker screens

- **Home** (`/seeker`): greeting, search box, tiles: application progress (latest 3 with
  progress bars), recent employer updates, "Jobs for you" (pay-first), saved count, profile
  completeness ring + next step.
- **Applications**: list with progress bars; filter tabs Active / Closed; detail page with
  the progress bar on top, the existing timeline, what you sent, withdraw.
- **Saved**, **Resumes**, **Profile**, **Account**: restyled; same behaviour.

### 6.4 Employer screens

- **Overview**: stat tiles, pipeline bar, live jobs, latest applicants (as today, restyled).
- **Jobs**: list with status tabs; row actions unchanged.
- **Applicants for one job** (`/employer/jobs/:jobId/applicants`, linked from the jobs list
  and overview): toggle **Board / List** (remembered in `localStorage`).
  - Board: one column per active stage (Applied, Under review, Shortlisted, Interview,
    Offered, Hired) and a collapsed "Closed" column (Not selected, Withdrawn). Cards show name,
    applied date, cover-letter mark. Columns scroll sideways on narrow screens.
  - **Moving is always confirmed** (builder check): dropping a card, or choosing a stage in the
    card's "Move to…" menu (the keyboard and touch path, always available), opens a small
    confirm popover: "Move Asha Verma to Interview?", an optional message to the applicant
    (shown on their timeline and in their email), Move / Cancel. Cancel or Escape puts the card
    back. Reason: every move adds to the applicant's timeline and emails them, and today's UI
    deliberately makes changes explicit ("Move" button) for the same reason.
  - Saving calls the existing status endpoint; a failure puts the card back with a toast.
    Withdrawn cards cannot move.
  - Data: the board loads up to 100 applicants for the job (section 8); beyond that it shows
    "Showing 100 of N. Use List to see everyone."
  - List: today's per-job list, restyled.
- **Applicants across all jobs** (`/employer/applicants`, the rail's "Applicants"): stays a
  list (job, stage and search filters), restyled. A board across different jobs would mix
  candidates for different roles in one stage, so it is not offered there.
- **Applicant detail**, **Company**, **Job editor**: restyled; same behaviour.

### 6.5 States

Every data view designs four states: loading (skeletons matching final layout, no layout
shift), empty (an invitation with one next action), error (message + retry), and success
feedback (toast). Offline/network errors use the existing client messages.

### 6.6 Emails

Mail theme (`resources/views/vendor/mail/html/themes/rolespire.css` + header) switches to
peacock buttons, marigold header mark, ink text; contrast as in 5.1.

### 6.7 Sharing a job (added 2026-12-11; owner approved samples A + P)

- **Share button** next to Save: the job page (phone bar: Save · Share · Apply; computer side panel), the
  job beside the search list, and each open job in the employer's job list. Not on search cards.
- **Phones** (coarse pointer with the Web Share API): the phone's own share sheet. **Computers** (or no Web
  Share): a menu of WhatsApp, LinkedIn, X, Email and Copy link; external targets open in a new tab;
  Copy link confirms with a toast.
- **Message**: "{title} at {company}", then "{pay} · {place} · {work mode}", then the link. Pay as on the
  job page ("₹18–24 LPA", "AED 14,000 – AED 18,000 a month"); left out when the employer hides pay.
- **Link previews** (job pages): the description leads with pay, place, work mode and job type; a
  1200 × 630 PNG drawn on the server for each job (company, title, pay or "Pay not shown", place and type,
  the Rolespire mark) at `/jobs/{slug}/share.png`, cached until the job's shown details change, with
  `og:image` size and alt tags and a large Twitter/X card. Picture text in Mukta (the server can only
  draw TrueType; Anek ships as WOFF2 only).
- Samples: `.superpowers/sdd/2026-12-12-payfirst-redesign/share-options/index.html` (not committed).

## 7. Accessibility and standards checklist (must pass)

- WCAG 2.2 AA: 1.4.3 contrast 4.5:1 text / 3:1 large text; 1.4.11 non-text contrast 3:1 for
  control boundaries and focus; 2.4.7 + 2.4.11 visible, unobscured focus (sticky bars must not
  hide focused elements: `scroll-padding` set); 2.5.7 dragging alternative (Move to… menu);
  2.5.8 target size (we use 44px); 1.4.10 reflow at 320px; 1.4.12 text spacing; 2.4.3 focus
  order; 4.1.2 names/roles; 1.3.1 landmarks (one `main`, `nav` labelled, rail and tab bar
  labelled distinctly).
- Keyboard: everything reachable and operable; skip link; Escape closes overlays; focus
  returns to the trigger.
- `prefers-reduced-motion`, `prefers-color-scheme` + manual theme switch (kept).
- `lang="en-IN"`; numbers, dates and money via `Intl` (as today).

## 8. Back-end changes (small)

1. Search: `pay_shown=1` filter (published jobs with `salary_visible` and a min or max).
   Feature test.
2. Search: optional `counts_by_city` is **not** added; the home "Browse by city" row uses one
   search request per listed city's total (`per_page=1`) or is dropped if that is too slow
   (builder's call, measured).
3. Mail theme colours (6.6).
4. Per-job applicants (`GET /employer/jobs/{id}/applications`): optional `per_page`
   (20 default, max 100) for the board. Feature test.

No schema changes.

## 9. Performance budget (production build, mid-range phone, 4G)

- LCP ≤ 2.5s, CLS < 0.1, INP ≤ 200ms on home, search and job page.
- Fonts: Anek Latin variable + Mukta 400/500/600/700, Latin subsets preloaded for the two
  used on first paint; `font-display: swap` with metric-matched fallbacks to avoid shift.
- Main JS bundle no larger than today (~127 KB gzipped); new screens lazy-loaded with their
  areas as today.

## 10. Verification

- A **contrast test** (Vitest) that reads the light and dark token values and asserts every
  documented text/background and control pair meets its WCAG ratio.
- Existing behaviour tests updated for new names; new tests for: split view selection and
  `?job=`, board move by menu (and drag via DOM events), bottom tabs, "Pay shown only" filter,
  sticky apply bar.
- Manual checks each phase in the browser: keyboard-only walk, 320px reflow, dark mode,
  reduced motion, screenshots for the owner.
- Fresh code review per phase (as in earlier phases).

## 11. Delivery

On branch `redesign-payfirst`, in phases. Each phase ends with screenshots (phone and desktop,
light and dark) for the owner's approval; changes they ask for are made before the next phase
starts. **Phases add up on the branch and merge into `main` once, at the end, when the owner
says so** (builder check): in-between states mix old layouts with new components and should
not ship. Screens with an approved sample are built to match it, so the screenshots confirm
rather than redesign.

1. Foundations: tokens, fonts, base styles, every shared component restyled, contrast test.
2. Shells: public header/footer, signed-in rail + bottom tabs (both roles), banner.
3. Public screens: home, search with split view + "Pay shown only", job page, company,
   for employers, auth pages, not found.
4. Job seeker screens.
5. Employer screens including the applicant board.
6. Emails, states sweep, accessibility and performance pass, review.

## 12. Decided by the owner / left to the builder

**Decided:** Pay-first direction (palette, fonts, pay transparency, phone-first + desktop split
view + employer board), WCAG 2.2 AA, sample approval before shipping.

**Calls made after the builder check (the owner may override):** moves on the board are always confirmed, with an optional message; the board lives on the per-job applicants page only; which pages use which shell, and `/` sends signed-in people to their home; the phone job page swaps the bottom tabs for the Apply bar; phases merge once at the end.

**Builder's calls (marked as such):** exact breakpoints beyond 1024px; skeleton shapes; icon
drawings; copy wording within the tone (plain, sentence case, no exclamation marks); whether
"Browse by city" is kept (section 8.2); how the board column widths scroll on small screens.
