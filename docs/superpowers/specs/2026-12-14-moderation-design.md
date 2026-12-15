# Moderation: reports, review, takedowns, suspensions, audit trail

Owner's request (2026-12-14): moderation is next ("Moderation"), on the design proposed in
conversation; new employers' jobs go live straight away ("Live straight away"), with reported
jobs hidden automatically after three reports.

## 1. Why

Job sites attract fake listings and scam "employers" (asking for fees, harvesting personal data),
and job scams are common in India. Today nobody can take a listing down or stop an account, and
the `admin` role has no screens. Before Rolespire is public, job seekers need a way to flag a bad
job, and the owner needs a place to review flags, act on them, and see who did what.

Success: a scam listing reported by job seekers is out of sight quickly (automatically after
three reports, or as soon as an admin acts), the employer behind it can be stopped, applicants
are warned, and every action has a who/when/why record.

## 2. Goals

1. Signed-in, email-confirmed accounts can report a published job with a reason and an optional
   note; once per person per job.
2. Three open reports from different accounts hide the listing automatically until an admin
   reviews it ("held").
3. Admins have their own area: a queue of reported jobs, a review page per job, an account
   search with suspend/restore, and an activity log.
4. Admins can dismiss reports, remove a listing (with a reason the employer sees and is emailed),
   restore a held or removed listing, and suspend or restore any non-admin account.
5. A suspended account cannot sign in, is signed out everywhere, and (for employers) all its
   company's listings are hidden; restoring brings everything back as it was.
6. Every moderation action (including the automatic hold) is recorded: who, what, which
   job/account, the reason, when. The record can't be edited or deleted from the app.
7. Applicants of a removed listing see a warning on their application.
8. Admin accounts are created only by a server command, never through sign-up.

## 3. Non-goals

- Holding new employers' jobs for approval (owner's decision: live straight away).
- Verifying employers (documents, GST, domain checks) or automatic scam detection.
- An appeals workflow in the app (employers write to the support address).
- Telling reporters the outcome of their report; emailing applicants about removals (in-app
  warning only, for now).
- Moderating resumes, profiles or company pages separately (suspending the owner covers a
  company).
- Admin access to private data beyond what review needs (no resumes, applications or messages).

## 4. Anti-goals (failure even if it works)

- Real employers slowed down or surprised: nothing changes for them unless reported or removed.
- A reporter revealed to the employer, ever.
- A listing coming back without an admin decision (an employer re-publishing a removed or held
  listing, or editing it to escape review).
- A hidden listing still reachable anywhere public: search, the job page, company pages,
  suggestions, the sitemap, share pictures, saved jobs, "Jobs for you".

## 5. Behaviour

### 5.1 Reporting (job seekers and anyone signed in)

- "Report this job" link on the job page (computer side panel and phone page, not the sticky
  bar); signed-out visitors are sent to sign in and back. Not shown to the job's own employer.
- A dialog: reason (one of: asks for money or fees; fake or impersonated company; misleading pay
  or details; discriminatory; spam or duplicate; something else) and an optional note (≤ 500
  characters). "Something else" requires the note.
- After sending: "Thanks. We'll review this job." The link becomes "Reported" for that person.
- Rules: email-confirmed accounts only; one report per account per job; a limit of 10 reports per
  account per day; the job must be published.
- On the third open report from different accounts, the listing is held (5.4). Reports from
  suspended accounts don't count.

### 5.2 The admin area (`/admin`, admin role only)

Uses the signed-in shell (rail / bottom tabs) with admin navigation; an admin's home is `/admin`.

- **Reports** (home): published or held jobs with open reports, held ones first, then most
  reports, then newest report. Each row: title, company, report count, top reasons, state
  (Live / Held), newest report time.
- **Job review** (`/admin/jobs/{id}`): the listing as job seekers see it, the employer (name,
  company, account age, other listings and their states), the reports (reason, note, when — not
  who), and the job's moderation history. Actions:
  - **Dismiss reports** — closes the open reports; a held listing goes live again.
  - **Remove listing** — reason required (shown to the employer and in the email); hidden for good
    unless restored; open reports close as actioned.
  - **Restore listing** — for a removed or held listing; reason required.
  - **Suspend employer** — reason required; see 5.5.
- **Accounts** (`/admin/accounts`): search by name or email; filter by role and state. Each
  account: role, joined, email confirmed, state, and for employers the company and listing
  counts. Suspend or restore with a reason. Admin accounts can't be suspended here.
- **Activity** (`/admin/activity`): every action, newest first, filterable by action and admin;
  each links to the job or account.

### 5.3 Removed listings

- Hidden everywhere public (anti-goal list in §4). The public job page answers like a missing job
  ("no longer listed", 404 status for the page shell).
- The employer still sees it in their job list with a "Removed by Rolespire" badge and the reason;
  they can't publish, edit-to-republish or reopen it (the API refuses). They can archive it.
- The employer is emailed: which listing, the reason, and the support address.
- Applicants see on their application: "Rolespire removed this listing. Never pay to apply for a
  job." The application keeps its history.

### 5.4 Held listings

- Hidden from the public exactly like removed ones, until an admin dismisses (live again) or
  removes. The employer sees "Under review" and can't edit or change its status meanwhile.
- No email to the employer on hold (a scammer gets no signal; a real employer usually hears
  nothing before it's cleared).

### 5.5 Suspended accounts

- Can't sign in ("This account is suspended. If you think this is a mistake, write to
  {support address}."), every session ends, and any request they still make is refused.
- Employers: every listing of their company is hidden from the public while suspended (kept as
  it was, not removed one by one), and they're emailed the reason.
- Job seekers: their applications stay visible to employers, unchanged; their open reports stop
  counting.
- Restoring returns everything to how it was (listings that were live are live again unless one
  was removed separately).
- Admins can't suspend themselves or other admins.

### 5.6 Admin accounts

- `php artisan rolespire:admin {email} {name}` creates an admin (or promotes an existing account
  after confirmation) and emails a link to set the password (the reset-password flow).
- The admin role is never offered at sign-up (already true).

## 6. Constraints

- Design system, WCAG 2.2 AA and the 126.0 kB first-load budget (`npm run budget`) apply; the
  admin area loads on demand and costs nothing for other visitors.
- Visibility must be decided in one place every public query uses (§4's list), not repeated per
  query.
- Admin routes: `auth:sanctum` + admin role + the "writes" limit; reasons have a minimum length
  (10 characters) so the record says something.
- The record is append-only (no update or delete routes; the model refuses updates).
- Emails are queued like all others; the support address is a setting
  (`ROLESPIRE_SUPPORT_EMAIL`).

## 7. Approaches (for taking a listing down)

1. **A moderation state beside the employer's status (chosen).** New fields on listings
   (`moderation`: none / held / removed, with the time and reason), separate from
   draft/published/closed/archived. The employer's actions can't touch it; public visibility =
   the employer's status allows it AND moderation is none AND the owner isn't suspended.
2. A new `removed` value in the employer's status. Fewer columns, but every employer transition
   and form must learn to refuse it, and "held" needs its own value too; easy to leak.
3. Derive the state from the actions record only. Clean history, but every public query would
   join the record; slow and easy to get wrong.

## 8. Left to the builder

Table and column names; where the single visibility rule lives (scope, query object); how the
auto-hold runs (inside the report request, after the insert, in a transaction); the admin
screens' exact layout within the samples the owner approves; email wording; pagination sizes.

## 9. Settled after the builder check

Answered by the project:

- One owner per company (`companies.user_id`; multi-recruiter teams are deferred), so "the
  employer" and "the company's owner" are the same account.
- Sessions live in the database (`SESSION_DRIVER=database`, as password changes already use).
- The job detail response already carries a per-viewer field (`viewer_application`); "you
  reported this" follows the same pattern (`viewer_reported`), so nothing per-person is cached
  publicly.
- The page shell (`SpaController`), sitemap and share pictures use the single visibility rule.

Implementer's calls (marked so the owner can check them):

1. **Applications.** A held or removed listing takes no new applications (it isn't public).
   Held: the employer keeps seeing and moving existing applications (nothing is decided yet).
   Removed: the employer can no longer open that listing's applicants or their resumes, so a
   scammer can't keep harvesting data; restoring the listing gives access back. Job seekers can
   always withdraw.
2. **Status, expiry and moderation are independent.** Visible to the public = the employer's
   status allows it (published, not expired) AND moderation is none AND the owner isn't
   suspended. A hold doesn't pause expiry; the hourly expiry job still closes listings. Dismiss
   or Restore only clears moderation: a listing that has meanwhile expired or was closed stays
   that way. While held or removed, the employer can't change status (removed: archive only).
3. **Report cycles.** One *open* report per account per job. Dismissing or acting closes the
   open reports; the same people may report again later. The hold counts open reports from
   different, non-suspended, email-confirmed accounts. Suspending a reporter afterwards doesn't
   lift a hold; only an admin decision does.
4. **Suspension** is both: every session of the account is deleted, and a middleware refuses
   any authenticated request from a suspended account (covers remember-me and any other session
   store). Sign-in answers with the suspended message after a correct password (a wrong password
   gets the usual error, so suspension isn't revealed to guessers). Password-reset emails are
   still sent; signing in stays refused.
5. **Suspending an employer** hides their listings and their public company page, closes open
   reports on their listings as actioned, and is recorded once. Restoring the account doesn't
   reopen those reports. A listing of a suspended employer can still be removed (it stays
   removed after the account is restored).
6. **Admin accounts** made by the command are marked email-confirmed (the set-password link
   proves control of the address). Admin routes don't need the "confirmed email" check beyond that.

## 10. Done means

Tests that failed first for every rule above (including each public place in §4 hiding held,
removed and suspended-owner listings), both suites, lint, build and budget green; samples
approved before building; a fresh whole-branch review; screenshots; merge on the owner's word.
