# Phase 9 — review outcome, rulings and deferred minors

Branch `phase-9`; design note `docs/superpowers/specs/2026-12-14-phase-9-design.md`; decisions 70–74.
A fresh whole-branch review (Opus) found 1 critical, 6 important and 12 minor issues. All critical
and important ones are fixed, each with a test that failed first; four minors were re-graded by
their effect on people and fixed too.

## Fixed

- **Critical:** the Turnstile widget never rendered (its `ready()` refuses async-loaded scripts), so
  switching on the recommended captcha would have blocked every sign-up and password reset.
  Turnstile now renders straight after its script loads; `ready()` only for reCAPTCHA.
- A filled honeypot left a dead form: the refusal now shows as a form message, the field is
  cleared for the next try, password managers are told to skip it, and sign-up has the friendly
  messages.
- Search suggestions: old options no longer show for new text or after a failed request; typing
  drops the arrow-key choice; input capped at the API's 60 characters.
- Suggestions have their own rate limiter (`suggestions`), no longer sharing the job search's.
- The highlighted suggestion scrolls into view; the list fits all nine; dragging its scrollbar no
  longer closes it.
- The offline page's Try again is a plain link to the same address, so a reset link keeps its
  token.
- The service worker enables navigation preload, so pages don't wait for it to start.
- Re-graded minors: next-step profile tips hidden until the basic one is done (no duplicate
  tips); suggested skills only those open jobs use; arrow keys and Enter left to input methods
  while composing (Hindi, Japanese…); iPhone in-app browsers (WhatsApp, LinkedIn, Instagram,
  Facebook) no longer get Add to Home Screen steps.
- Docs: the design note now says peacock for the app icon (matching the site's logo); a config
  comment moved to its setting.

## Rulings

- Wider pages: the site header and footer widen with the working pages so the logo lines up;
  forms and reading pages keep their widths (decision 70). Cost if wrong: the header is wider
  than the home page's content.
- Profile strength replaces the old checklist in the API (`strength` instead of `checklist`); only
  this app used it. Cost if wrong: a third-party client of the old field breaks.
- First-load budget kept by loading the filter panel on demand and grouping the code every page
  needs into one `core` file (decision 72). Cost if wrong: a renamed core file splits again;
  `npm run budget` catches it.
- App icon and favicon in peacock, like the site's logo; marigold stays for emails and share
  pictures (decision 73).
- Captcha off by default; Turnstile recommended, Google reCAPTCHA supported; an unreachable
  provider counts as a failed check (decision 74). Cost if wrong: during a provider outage,
  sign-ups wait until it is back.
- Four slow or racing existing tests now wait for the signed-in state; one was testing a menu
  that only flashed before a redirect and now checks it on a public page (the reviewer bisected
  these and found no hidden regression).

## Deferred minors

- Punctuation-only input (`--`, `%%`) can still suggest unrelated skills (empty slug matches all).
- Captcha: the verify response's `hostname` isn't checked; reCAPTCHA ignores `theme: 'auto'`; the
  submit button isn't held while a fresh token is pending; a captcha error stays visible after a
  new token arrives.
- The iPhone install-steps sheet renders inside a `<ul>` in two menus (axe `list` rule).
- `beforeinstallprompt` firing before the main script runs on very slow connections isn't caught;
  a rejected `prompt()` isn't caught.
- Browsers re-check `/sw.js` on navigations and those checks count against `throttle:pages`.
- No polite announcement of how many suggestions appeared (iOS VoiceOver).
- ProfileStrength: `strip_tags` undercounts a plain-text summary containing `<`; renaming a
  resume counts as refreshing it.
- The `core` group's pattern isn't anchored to this app's `src/` (a dependency with
  `src/components/Button/…` would join it; the budget check would flag the size).
- Suggestions use `%term%` on titles (no index) and three queries per pause in typing: fine at
  this size; a short cache per term would help later.
