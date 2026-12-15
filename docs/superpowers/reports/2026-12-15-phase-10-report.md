# Phase 10 — Moderation: review outcome, rulings and deferred minors

Branch `phase-10`; design note `docs/superpowers/specs/2026-12-14-moderation-design.md` (approved with
the screen samples); plan `docs/superpowers/plans/2026-12-14-moderation.md`; decisions 75–78.

Built: reporting a job, the automatic hold after three reports, the admin area (Reports, job review,
Accounts, Activity), remove/restore listings, suspend/restore accounts, the append-only record,
employer and applicant notices, the suspended sign-in message and `php artisan rolespire:admin`.
One visibility rule decides every public place.

A fresh whole-branch review (Opus) found no critical issues, 2 important and 11 minor ones, and said
"ready with fixes". Both important ones are fixed, each with a test that failed first; three minors
were re-graded by their effect on people and fixed too.

Checks at the end: backend 307 tests passed, Pint clean, `composer audit` clean; frontend 455 tests
passed, ESLint clean, build OK, first-load JavaScript 125.7 kB of 126.0 kB, `npm audit` 0. Every
screen was checked in the running app (screenshots in the conversation).

## Fixed after the review

- **Admin command (security):** `rolespire:admin` no longer promotes an account whose email isn't
  confirmed (anyone can sign up with an address they don't own) or that is suspended.
- **Keyboard focus (WCAG 2.4.3):** closing a dialog or sheet, including one taken off the page while
  open, returns focus to what opened it (shared `useModalDialog`). When a decision removes its own
  button, focus goes to the page heading; after reporting, to "Reported".
- **Re-graded:** the "X withdrew" email no longer names applicants of a removed listing, and no
  longer reaches suspended employers.
- **Re-graded:** reports from suspended people stop counting in the admin queue, its counts and the
  menu badge, as they already did for the hold (one `JobReport::counting()` rule).
- **Re-graded:** the report form's reasons are a radio group and its error is announced to screen
  readers.
- Screenshot pass: "3 reports" on one line; no double full stop in the removal notice; no closing
  date on a removed listing; no "Its 0 applicants…" sentence.

## For you to decide

- **Closed jobs can't be reported** (the spec says "the job must be published"). A scam listing its
  employer has closed stays publicly viewable, and an admin can only reach it through that
  employer's other listings. Reports could cover closed listings too; it is a small change.

## Rulings

- One rule everywhere: the public job resource asks the listing's own `isOpen()`, so lists load the
  company owner with them. Cost if wrong: one extra small query per list.
- An existing, confirmed account promoted to admin keeps its password and gets no email (new admins
  get the set-password link). Cost if wrong: the owner uses Forgot password once.
- A suspended session's next API request is refused (with the message) even on a public page, then
  it browses as a visitor ("any request they still make is refused"). Cost: one refused request.
- The 10-reports-a-day cap counts real reports, like the applications cap, so failed or duplicate
  attempts don't use it up. Cost if wrong: none for people; scripts still meet the writes limit.
- The five admin decisions live in two classes (listing, account) sharing their locking.
- Restoring a held listing also closes its open reports; otherwise the next report would hold it
  again at once. Cost if wrong: reports needing a second look are closed by a restore.
- Restoring an account sends no email (the spec names emails only for removal and suspension).
  Cost if wrong: the employer finds out by signing in.
- The open queue is held jobs, or unmoderated jobs with counting reports, whatever the employer's
  status. Cost if wrong: a few closed jobs appear in the queue.
- A held or removed listing refuses changes with 422 and a message, like the editor's other errors.
- A removed listing's applicants also leave the employer's overview (latest applicants, pipeline
  counts). Cost if wrong: the counts drop when a listing is removed.
- The job page API says `viewer_is_owner` so the job's own employer gets no Report link.
- The admin menu's waiting count is fetched on each admin page change; the counted link is named
  "Reports, 2 waiting".
- The suspended sign-in message is a form-level notice (`errors.account`), not an email-field error.
- `support_email` is in reference data so notices can name it.
- The applicant warning is on the application page (the spec's "on their application"), not the
  list. Cost if wrong: one click later.
- The report link loads just after the job page (like Share), keeping the first load under budget.
  Cost if wrong: the link appears a moment after the page.

Set aside by the reviewer, and ruled to stand: three confirmed accounts can hold a real listing (your
decision 77); re-posting removed content as a new listing isn't blocked (suspension is the tool for
repeat offenders); share pictures keep their day-long public caching; the record is append-only at
the model, not the database; admins can open drafts by id; the daily report cap is checked outside
the lock (at most an 11th report); a second admin can undo another's decision (last one wins, both
recorded).

## Deferred minors

- The listing-expired email still says "You can reopen it" to a held, removed or suspended employer.
- In a locked editor the description field can still be typed into (it can't be saved).
- The admin badge says "Live" for closed or archived listings, and for a suspended employer's.
- The suspension email has no send-time check (restored before the queue runs: still sent).
- Tests: the concurrent-hold test could hold one stale model; the remember-me path after suspension
  has no test (the token is rotated and the middleware refuses it).
- The review page can't show whether a listing was edited after it was reported.
- Small front-end polish: the signed-in layout stays until the next request after a suspension
  refusal; the admin count refreshes only on page change (the queue is fetched twice on `/admin`);
  a 409 shows as the reason's error without reloading; Activity links accounts by name, not email;
  Accounts can't filter role and state together (the API can).
- First-load JavaScript has 0.3 kB of room left (125.7 of 126.0 kB).
