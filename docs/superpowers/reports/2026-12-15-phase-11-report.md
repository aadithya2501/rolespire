# Phase 11 — Privacy & deletion: review outcome, rulings and deferred minors

Branch `phase-11`; design note `docs/superpowers/specs/2026-12-15-privacy-deletion-design.md`
(approved with the samples); plan `docs/superpowers/plans/2026-12-15-privacy-deletion.md`;
decisions 79–81.

Built: `/privacy` and `/terms` (plain-language drafts, operator details from settings shown as
"[to be added]" until set), a required "I agree…" box at sign-up with the consent recorded,
"Download your data" (a ZIP), and "Delete account" (password-confirmed; nothing personal left;
employers keep a "Deleted applicant" trace). Also fixed: `/admin` answered 404 on a direct load,
and the production settings template lacked the support address.

A fresh whole-branch review (Opus) found no critical issues, 3 important and 9 minor ones, and said
"ready with fixes". All important ones are fixed with a test that failed first; one minor (a false
promise in the policy) was re-graded and fixed. The screenshot pass found one more bug, fixed.

Checks at the end: backend 330 tests, Pint, `composer audit` clean; frontend 472 tests, ESLint,
build, first-load JavaScript 125.9 of 126.0 kB, `npm audit` 0.

## Fixed after the review

- A resume file the disk couldn't delete was left silently (the disks return false instead of
  throwing): now logged as a warning.
- The privacy policy now names the robot check's provider (and its cookies) when the captcha is on.
- The policy says what stays after an employer deletes (company name, job titles and messages in
  applicants' records; listing text for moderators).
- The policy no longer says email addresses can be changed in the app ("write to us").
- Screenshot pass: after deleting, people landed on the sign-in page instead of home (the account
  page's guard saw them signed out before the page left). Fixed; verified in the browser.

## For you before going live

- Fill in the six privacy settings (`docs/deployment.md`), and have a lawyer check `/privacy` and
  `/terms`. The policy promises no fixed reply time for complaints; the lawyer may want one.
- Set backups to be deleted after 30 days and keep daily logs at 14 days, as the policy states.

## Rulings

- `Application` links to its job and applicant include deleted rows, so job seekers' records and
  employers' traces survive. Cost if wrong: a query that relied on excluding them (none found).
- Deleting uses the password limiter (5 a minute).
- The record entry "Deleted their account" is written only when the employer had open reports or
  moderated listings. Cost if wrong: a plain employer deletion leaves no admin trace.
- "Your data" lives in the account page's chunk (already loaded on demand).
- The "account deleted" message is a toast on the home page rather than a box.
- Fixed a flaky phase-10 test (account search for "ravi" also matched random names like "Travis").
- Reviewer's set-asides that stand as specified: deleted applicants keep their stage and counts;
  held listings stay held when taken down; custom skill names stay shared; report notes and
  moderation reasons are kept; the export leaves out the resume copies sent with applications.

## Deferred minors

- Emails about an applicant who deleted before the queue ran still reach the employer
  ("Deleted account").
- The all-applicants search matches traces on "deleted" or "invalid".
- The employer's delete dialog counts listings without the archived ones.
- The employer export lacks listing skills, industry and the formatted description.
- The export's temporary ZIP can stay behind if the download is interrupted.
- A save in a second tab while the account is being deleted could leave a new row.
- Web-server access logs and `failed_jobs` aren't covered by the 14-day promise yet.
- The policy pages show "…" for the operator's details if reference data fails to load.
- Front-end tests: one "install as an app" test timed out once under full load (passes alone and on
  rerun).
- First-load JavaScript has 0.1 kB of room left.
