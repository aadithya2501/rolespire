# Privacy and deletion: policy pages, consent, download your data, delete your account

Owner's request (2026-12-15): "Privacy & deletion", on the design proposed in conversation. When a
job seeker deletes their account, employers keep an empty trace ("An empty trace stays").

## 1. Why

Rolespire holds resumes, phone numbers, work history and applications. Before it is public, people
need to know what is kept and why, be able to take a copy, and be able to remove it. India's
Digital Personal Data Protection Act (2023) expects a clear notice, a way to correct and erase
personal data, and a contact for complaints. Today there are no privacy or terms pages, sign-up
asks for no agreement, and accounts can't be deleted at all.

Success: anyone can read in plain language what Rolespire keeps, agrees to it at sign-up, can
download their data in one click, and can delete their account themselves, after which nothing
personal about them remains in the database or the file store.

## 2. Goals

1. A **Privacy policy** page (`/privacy`) and a **Terms of use** page (`/terms`), in plain language,
   describing what the site actually does. The operator's legal name, address and grievance
   contact come from settings and show as clearly marked blanks until set.
2. Links to both in the site footer, on sign-up and on the Account page.
3. Sign-up has an unticked, required box: "I agree to the Terms of use and the Privacy policy".
   The time and the policy version are stored with the account (a record of consent).
4. **Download your data** on the Account page: a ZIP with the person's own data as JSON and, for
   job seekers, their resume files.
5. **Delete account** on the Account page: confirmed with the password; the page first says what
   will happen for that role; deletion happens at once; the person is signed out and emailed a
   confirmation (to the address they had).
6. After deletion nothing personal remains: names, emails, phone, profile, links, avatar, resumes
   (rows and files), resume copies sent with applications, cover letters, employer notes and stage
   notes about them, saved jobs, email settings, sessions and password-reset tokens.
7. Employers keep an **empty trace** of applications from deleted job seekers: "Deleted applicant",
   the stage and dates only. No name, contact, resume, cover letter or notes; no actions.

## 3. Non-goals

- A waiting period before deletion (owner accepted immediate deletion).
- Deleting inactive accounts automatically after some time (a retention schedule).
- Asking existing accounts to agree again (none are public yet); re-consent when the policy
  changes later.
- A cookie banner: the site sets only cookies it needs to work (sign-in session, CSRF), which the
  policy says.
- Deleting accounts on someone's behalf from the admin area.
- Legal review: the policy text is a plain-language draft; the owner has it checked by a lawyer.

## 4. Anti-goals (failure even if it works)

- A deleted person's resume still on disk, or their name, email or phone anywhere in the database.
- An employer's board or counts breaking, or a crash on a "Deleted applicant".
- A suspended account escaping moderation by deleting itself, or the moderation record losing what
  happened.
- One person's download containing anyone else's personal data (another applicant, a reporter).
- Deleting by accident: one click, no password, no explanation of what happens.

## 5. Behaviour

### 5.1 Policy pages

- Public pages `/privacy` and `/terms`, readable signed in or out, served with proper page titles
  (and listed in the sitemap). "Last updated" date and a version string (`2026-12-15`).
- Privacy policy covers, in plain words: who runs Rolespire (legal name, address); what is collected
  per role (accounts, job-seeker profiles and resumes, applications, employer companies and
  listings, reports, technical data like IP for rate limits and logs); why (to run job search and
  applications, to keep the site safe, to send the emails the person chose); who sees what (an
  employer sees an applicant's profile, resume copy and cover letter only for their own jobs;
  the public sees listings and company pages; reporters are never shown); where it is stored and
  for how long (until the account is deleted; backups roll over; the moderation record is kept);
  the person's rights (see, download, correct, delete, complain) and how; cookies (only the
  necessary ones); children (18+ only); the grievance contact and that they may complain to the
  Data Protection Board of India; changes to the policy.
- Terms of use cover: who may use it (18+), honest listings and profiles, no fees from job seekers,
  what gets reported and removed, suspension, no guarantee of jobs or hires, the content people
  post stays theirs but Rolespire may show it to do its job, limits of liability, contact.
- Settings: `ROLESPIRE_LEGAL_NAME`, `ROLESPIRE_LEGAL_ADDRESS`, `ROLESPIRE_GRIEVANCE_NAME`,
  `ROLESPIRE_GRIEVANCE_EMAIL` (defaults to the support address). Unset values show as
  "[to be added]" on the pages.

### 5.2 Consent at sign-up

- The box is required for both roles; without it the form says "Please agree to the Terms of use and
  the Privacy policy to create an account." The links open the pages in a new tab.
- Stored on the user: `terms_accepted_at`, `terms_version`.
- Accounts made by `rolespire:admin` record no consent (the owner runs it); seeded demo accounts get
  it set.

### 5.3 Download your data

- Account page, "Your data" card: "Download your data" (any role, including admins).
- A ZIP named `rolespire-data-YYYY-MM-DD.zip` with `data.json` and, for job seekers, `resumes/`.
- `data.json`: the account (name, email, role, joined, email confirmed, consent time and version,
  email settings); job seekers: profile and skills, resumes (labels, names, sizes, dates),
  applications (job title, company, stage, dates, cover letter, the stage history with the notes
  the employer chose to show) and saved jobs, reports they sent (job title, reason, note, date);
  employers: the company profile and their listings (all fields they entered) with application
  counts only; admins: the account only.
- Nothing about other people: no applicant names for employers, no reporter identities, no employer
  private notes.
- Rate-limited (3 per hour per account). Built on request and streamed; nothing is kept on disk
  afterwards.

### 5.4 Delete your account

- Account page, "Your data" card: "Delete account" (danger) opens a dialog that says what will
  happen for the role, asks for the password, and has "Delete my account".
  - Job seeker: "Your profile, resumes, saved jobs and settings are erased. Employers you applied
    to keep only a 'Deleted applicant' entry with the stage and dates."
  - Employer: "Your company page and all N listings are taken down for good, and the resumes
    people sent you are erased. People who applied keep their own record of having applied."
- Wrong password: "That password isn’t right." and nothing happens.
- Admins don't see the button ("Admin accounts can’t be deleted here."); the API refuses (403).
- Suspended accounts can't sign in, so they can't delete; the policy says to write to the
  grievance contact.
- On success: every session ends, the person lands on the home page with "Your account has been
  deleted.", and an email "Your Rolespire account has been deleted" goes to the address they had.
- The email address is free for a new sign-up afterwards.

### 5.5 What deletion does

Job seeker:
- Account row kept but scrubbed: name "Deleted account", email replaced with a unique unusable
  address, password and remember token random, avatar file deleted, email confirmation and
  notification settings cleared, consent fields cleared; marked deleted (soft delete), so it is
  gone from every query.
- Profile and skills deleted; resumes deleted (rows and files); saved jobs deleted; sessions and
  password-reset tokens deleted.
- Applications kept as traces: resume copy file deleted, cover letter, original file name and
  employer notes cleared, notes on stage history cleared; flagged as from a deleted applicant.
- Reports they sent stay (they never showed who sent them) and stop counting toward holds (a
  deleted reporter counts like a suspended one).

Employer:
- Account row scrubbed and marked deleted as above.
- Company marked deleted (its page and listings disappear everywhere public — the existing rule
  already hides listings of a deleted company); logo file deleted.
- Listings marked deleted. Applications to them stay for the job seekers, but the resume copies
  sent to this employer are deleted (files) and employer notes cleared; seekers still see the job
  title, company name, stage history and their own cover letter.

Everyone:
- The moderation record keeps its entries (needed to fight fraud); a deleted account shows as
  "Deleted account".

### 5.6 Deleted applicants for employers

- Applicant lists, the board, the all-applicants list and the overview show "Deleted applicant"
  with the stage and applied date; no name, email, resume link, letter or notes.
- Opening one shows the same; resume download answers 410 ("This applicant deleted their account.").
- Moving its stage or editing notes is refused (409) and the actions are hidden.
- Counts stay as they were.

## 6. Constraints

- Design system, WCAG 2.2 AA, and the 126.0 kB first-load budget (`npm run budget`): the policy
  pages and the "Your data" card load on demand.
- Deletion runs in one database transaction; files are deleted after it commits (a failed delete
  leaves no half-deleted account; a file that can't be removed is logged, not fatal).
- Download streams the ZIP; it never writes the person's data to a shared place.
- Every query that shows people (employer lists, admin accounts, activity) treats a deleted account
  correctly; deleted accounts can't sign in.

## 7. Approaches (for erasing an account)

1. **Scrub and mark deleted (chosen).** Keep the account row so applications, reports and the
   moderation record still point somewhere, but overwrite every personal field and set
   `deleted_at`. Matches the owner's "empty trace" choice and the existing soft-delete columns.
2. **Delete the row.** Cleanest, but the database removes the person's applications with it
   (cascade), which erases the trace the owner chose, and the moderation record loses its subject.
3. **Anonymise into a separate archive table.** Moves traces elsewhere; more tables and joins for
   no gain over 1.

## 8. Left to the builder

Column names; JSON field names; the exact layout of the pages and card within the approved
samples; email wording; how the ZIP is streamed.

## 9. Settled after the builder check

Implementer's calls (marked so the owner can check them):

1. **What "nothing personal" covers.** Erased: the account's name, email, password, avatar,
   consent and email settings; the job seeker's profile, skills, resumes (rows and files), saved
   jobs; on their applications the resume copy (file), its file name, the cover letter, employer
   notes and stage notes; for an employer, the company's description, website, links and logo.
   Kept, because they are about jobs and safety rather than the person: the company's name and the
   listings' text (job seekers' own records show the job and company; a removed listing's text is
   evidence), report reasons and notes (never linked to a person on screen), and the moderation
   record (reasons included). The privacy policy says exactly this. The "nothing remains" test
   checks the erased list, on the account, profile, resumes, applications and files.
2. **An employer with reported, held or removed listings can still delete.** Their listings go
   offline either way. Open reports on their listings close as acted on, and the moderation record
   gets an automatic entry "Deleted their account" so the history shows what happened. A suspended
   account still can't (it can't sign in).
3. **Queue, sessions, caches.** Sessions and reset tokens are deleted. A deleted account gets no
   email at all from then on (its mail address resolves to none), so queued emails for it are
   dropped when they run. The confirmation email is sent straight away to the old address, after
   the deletion commits, and is not queued (the address never sits in the queue table). Rate-limit
   counters expire within the hour; server logs keep IP addresses for 14 days (daily logs).
4. **Facts the policy needs that the code doesn't know** (who hosts the site and where, which email
   provider sends mail) are settings shown as clearly marked blanks until set:
   `ROLESPIRE_HOSTING` (e.g. "DigitalOcean, Bengaluru, India") and `ROLESPIRE_EMAIL_PROVIDER`.
   The deployment guide gets the retention the policy states: nightly backups kept 30 days (so
   deleted data leaves backups within 30 days) and daily logs kept 14 days.
5. **A job seeker's record after the employer deletes:** job title, company name, stage history
   with the notes the employer wrote to them, and their own cover letter stay (also in their
   download); the resume copy sent to that employer is erased, so its columns become optional.
   They can still withdraw (nobody is emailed).

## 10. Done means

Tests that failed first for each rule above — in particular that after deleting a job seeker and an
employer no personal value (name, email, phone, cover letter, notes) remains in the database and no
resume file remains on disk — both suites, lint, build and budget green; samples approved before
building; a fresh whole-branch review; screenshots; merge on the owner's word.
