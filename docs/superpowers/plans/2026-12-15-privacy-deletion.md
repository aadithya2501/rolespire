# Privacy and Deletion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Privacy policy and terms pages, consent at sign-up, "Download your data", and "Delete account" that leaves nothing personal behind (employers keep an empty trace).

**Architecture:** Consent is two columns on users. The policy facts are settings exposed through reference data. Export is an action that builds the person's own data as an array, streamed as a ZIP with their resume files. Deletion is one action (`DeleteAccount`) that scrubs and soft-deletes the account in a transaction, then removes files and sends the confirmation outside it; every place that shows an applicant treats a soft-deleted one as "Deleted applicant".

**Tech Stack:** Laravel 12 (PHPUnit, Pint, ZipArchive), React 19 + react-router 8 (Vitest, Testing Library), SCSS modules.

**Spec:** `docs/superpowers/specs/2026-12-15-privacy-deletion-design.md` (approved with `.superpowers/payfirst-sheets/privacy-samples/index.html`).

## Global Constraints

- Branch `phase-11`; merge into `main` only on the owner's word.
- WCAG 2.2 AA; Pay-first design; copy as in the approved samples.
- First-load JavaScript ≤ 126.0 kB (`npm run build && npm run budget`); the policy pages and the "Your data" card load on demand.
- Policy version `2026-12-15`; "Last updated 15 December 2026".
- Settings (blank → shown as "[to be added]"): `ROLESPIRE_LEGAL_NAME`, `ROLESPIRE_LEGAL_ADDRESS`, `ROLESPIRE_GRIEVANCE_NAME`, `ROLESPIRE_GRIEVANCE_EMAIL` (default: the support address), `ROLESPIRE_HOSTING`, `ROLESPIRE_EMAIL_PROVIDER`.
- Sign-up message: "Please agree to the Terms of use and the Privacy policy to create an account."
- Delete: password required ("That password isn’t right."); admins refused ("Admin accounts can’t be deleted here."); after success "Your account has been deleted. We’ve emailed you a confirmation."
- Erased on deletion (spec §9.1): name, email, password, avatar (file), consent, email settings; profile + skills; resumes (rows + files); saved jobs; sessions; reset tokens; on applications: resume copy (file), its name and type, cover letter, employer notes, stage-event notes. Employer: company description, website, logo (file); company and listings soft-deleted; resume copies sent to them (files) and employer notes. Kept: company name, listing text, reports, moderation record.
- A deleted account gets no email; the confirmation goes to the old address straight away, not queued.

## Review Focus

1. A queued email (new applicant, status update) for an account deleted moments before it runs → dropped, not sent to a scrubbed address (Task 3, `test_queued_emails_to_a_deleted_account_are_dropped`).
2. An employer's applicant search, board, overview and lists with a deleted applicant among them → no crash, "Deleted applicant" shown (Task 3, `test_employers_see_an_empty_trace_everywhere`).
3. Deleting twice / a deleted session still open on another device → the other session is gone and the account can't sign in (Task 3, `test_a_deleted_account_cannot_sign_in_anywhere`).
4. A resume file shared by path between a saved resume and an application copy, or already missing on disk → deletion still completes (Task 3, `test_missing_files_do_not_stop_deletion`).
5. Export for a person with a removed or deleted job among their applications, or an employer whose listings are held → still builds, no other person's data (Task 2, `test_export_never_contains_other_people`).

---

### Task 1: Consent, policy settings and public pages (back end)

**Files:**
- Create: `backend/database/migrations/2026_12_15_000100_add_consent_to_users.php`
- Modify: `backend/config/jobportal.php` (`policy_version`, `legal` block), `backend/app/Http/Requests/Auth/RegisterRequest.php` (`accept_terms`), `backend/app/Actions/Auth/RegisterUser.php`, `backend/app/Models/User.php` (casts, properties), `backend/app/Http/Controllers/Api/V1/ReferenceDataController.php` (`legal`, `policy_version`), `backend/config/spa.php` (known paths `privacy`, `terms`, `admin`; noindex `admin`; page titles), `backend/app/Http/Controllers/SeoFilesController.php` (sitemap), `backend/database/seeders/DatabaseSeeder.php` (demo consent), `backend/.env.example`
- Test: `backend/tests/Feature/Privacy/ConsentAndPagesTest.php`

**Interfaces — Produces:** `users.terms_accepted_at` (timestamp null), `users.terms_version` (string(20) null); `config('jobportal.policy_version')`; `config('jobportal.legal')` = `{name, address, grievance_name, grievance_email, hosting, email_provider}`; reference data `legal` (same keys, null when unset; grievance_email falls back to support_email) and `policy_version`.

- [ ] **Step 1: Write failing tests:** `test_sign_up_needs_the_agreement` (no `accept_terms` → 422, `errors.accept_terms.0` = the sign-up message; `accept_terms: true` → 201, `terms_accepted_at` set, `terms_version` = `2026-12-15`); `test_reference_data_carries_the_policy_facts` (unset → nulls, grievance email = support email; set → values); `test_the_policy_pages_and_admin_open_directly` (GET `/privacy` 200 title "Privacy policy · Rolespire", `/terms` 200 "Terms of use · Rolespire", `/admin` 200 and noindex); `test_the_sitemap_lists_the_policy_pages`.
- [ ] **Step 2: Run** `php artisan test --filter=ConsentAndPagesTest` — Expected: FAIL.
- [ ] **Step 3: Implement** (update existing registration tests' payloads to send `accept_terms: true`).
- [ ] **Step 4: Run** `php artisan test` and `vendor/bin/pint --test` — Expected: pass.
- [ ] **Step 5: Commit** "Consent at sign-up, policy settings, policy pages served".

### Task 2: Download your data

**Files:**
- Create: `backend/app/Actions/Account/ExportPersonalData.php`, `backend/app/Http/Controllers/Api/V1/Account/DataExportController.php`
- Modify: `backend/routes/api.php` (`GET /account/data`, `throttle:data-export`), `backend/app/Providers/AppServiceProvider.php` (limiter `data-export`: 3 per hour per user)
- Test: `backend/tests/Feature/Privacy/DataExportTest.php`

**Interfaces — Produces:** `ExportPersonalData::data(User $user): array` (keys: `account`, and per role `profile`, `resumes`, `applications`, `saved_jobs`, `reports` / `company`, `listings`); `ExportPersonalData::files(User $user): array<string, string>` (zip path => storage path, job seekers' saved resumes); `GET /account/data` → `application/zip`, `Content-Disposition: attachment; filename="rolespire-data-YYYY-MM-DD.zip"`.

- [ ] **Step 1: Write failing tests:** `test_a_job_seeker_downloads_their_data_and_resumes` (zip has `data.json` with account email, profile phone, skills, application with cover letter and stage notes, saved job title, report reason; and `resumes/<name>` bytes equal the stored file); `test_an_employer_gets_their_company_and_listings_but_no_applicants` (company description, listing titles with `applications_count`; no applicant name/email/cover letter anywhere in the JSON); `test_export_never_contains_other_people` (seeker applied to a removed and to a deleted-company job; employer has held listing; JSON contains no `employer_notes`, no other user's email or name, no reporter ids); `test_an_admin_gets_their_account`; `test_four_downloads_an_hour_is_too_many` (4th → 429); `test_guests_get_401`.
- [ ] **Step 2: Run** `php artisan test --filter=DataExportTest` — Expected: FAIL.
- [ ] **Step 3: Implement** with `ZipArchive` into a temp file under `sys_get_temp_dir()`, returned with `response()->download(...)->deleteFileAfterSend()`. Stage history comes from `application_status_events` (status label, note, date). Applications include withTrashed job and company (title, company name).
- [ ] **Step 4: Run** `php artisan test` — Expected: pass.
- [ ] **Step 5: Commit** "Download your data".

### Task 3: Delete your account and the empty trace (back end)

**Files:**
- Create: `backend/database/migrations/2026_12_15_000200_allow_erased_resume_copies.php` (applications `resume_snapshot_path`, `resume_original_name`, `resume_mime_type` nullable), `backend/app/Actions/Account/DeleteAccount.php`, `backend/app/Notifications/AccountDeletedNotification.php`
- Modify: `backend/app/Http/Controllers/Api/V1/Account/AccountController.php` (`destroy`), `backend/routes/api.php` (`DELETE /account`), `backend/app/Models/User.php` (`routeNotificationForMail` null when trashed), `backend/app/Models/Application.php` (`applicant()` withTrashed; `isFromDeletedApplicant(): bool`), `backend/app/Enums/ModerationActionType.php` (`AccountDeleted = 'account_deleted'`, label "Deleted their account"), `backend/app/Http/Resources/EmployerApplicationResource.php`, `backend/app/Http/Controllers/Api/V1/Employer/ApplicantController.php` (410 resume, 409 status/notes), `backend/app/Http/Controllers/Api/V1/Employer/OverviewController.php` (latest applicants shape)
- Test: `backend/tests/Feature/Privacy/DeleteAccountTest.php`

**Interfaces — Produces:** `DELETE /account` `{ password }` → 204 and the session invalidated; `DeleteAccount::handle(User $user): void`; employer application JSON: `applicant: { name: 'Deleted applicant', email: null, deleted: true }`, `resume_original_name: null`, `cover_letter: null`, `employer_notes: null`, `can_change_status: false` for traces (`applicant.deleted: false` otherwise).

- [ ] **Step 1: Write failing tests:**
  - `test_a_wrong_password_deletes_nothing` (422 "That password isn’t right."); `test_admins_cannot_delete_their_account_here` (403).
  - `test_nothing_personal_is_left_of_a_job_seeker` — after deleting a seeker with profile (phone, bio), skills, two resumes (files), an application with cover letter + employer notes + a stage note, a saved job, a session row and a reset token: the users row has name "Deleted account", an email ending `@deleted.invalid`, null avatar/consent/settings, `deleted_at` set; no seeker_profiles, resumes, saved_jobs, sessions, password_reset_tokens rows; the application's cover_letter, employer_notes, resume_* are null and its events' notes null; none of the files exist on disk; and a whole-database scan of `users`, `seeker_profiles`, `applications`, `application_status_events` finds neither the old email nor the phone.
  - `test_the_email_can_sign_up_again` (register with the old email → 201).
  - `test_a_deleted_account_cannot_sign_in_anywhere` (another device's session row deleted; login → usual failure).
  - `test_the_confirmation_goes_to_the_old_address_at_once` (`Notification::fake()`; `assertSentOnDemand(AccountDeletedNotification::class, fn ($n, $channels, $notifiable) => $notifiable->routes['mail'] === 'old@example.com')`; nothing queued — `Queue::fake()` asserts no `SendQueuedNotifications`).
  - `test_queued_emails_to_a_deleted_account_are_dropped` (a `NewApplicantNotification` for a deleted employer sends nothing: `routeNotificationFor('mail')` is null).
  - `test_deleting_an_employer_takes_down_their_company_and_listings` (company and listings soft-deleted, company description/website null, logo file gone, public job page 404, company page 404; resume copies of applications to their jobs gone and employer_notes null; the seeker still sees the application with job title, company name, their cover letter and stage notes; open reports on their listings closed as actioned and one `account_deleted` action recorded).
  - `test_employers_see_an_empty_trace_everywhere` (after a seeker deletes: board/list/detail/all-applicants/overview show "Deleted applicant" with stage and applied date; email null; counts unchanged; resume download 410 "This applicant deleted their account."; status change and notes 409).
  - `test_deleted_reporters_stop_counting` (one open report from an account that is then deleted, plus two live ones → the listing is not held).
  - `test_missing_files_do_not_stop_deletion` (a resume path whose file is already gone → 204, rows erased).
- [ ] **Step 2: Run** `php artisan test --filter=DeleteAccountTest` — Expected: FAIL.
- [ ] **Step 3: Implement:** validate `password` with `current_password:web`; refuse admins (403); in one transaction collect file paths, scrub and delete rows, close the employer's open reports (`JobReport::close(..., Actioned, null)`) and record `AccountDeleted` (admin null, reason "Deleted their account") only when there were reports or moderated listings; after commit delete files (log failures), log the person out, invalidate the session, then `Notification::route('mail', $oldEmail)->notifyNow(new AccountDeletedNotification)`. The scrubbed email is `deleted-{id}@deleted.invalid`.
- [ ] **Step 4: Run** `php artisan test` and `vendor/bin/pint --test` — Expected: pass.
- [ ] **Step 5: Commit** "Delete your account; employers keep an empty trace".

### Task 4: Front end — policy pages, footer links, the sign-up box

**Files:**
- Create: `frontend/src/features/legal/{index.js,PrivacyPage.jsx,TermsPage.jsx,LegalPage.module.scss,Blank.jsx}`, `frontend/src/features/legal/legal.test.jsx`
- Modify: `frontend/src/app/routes.jsx` (lazy `legal` chunk: `privacy`, `terms` under the public layout), `frontend/src/app/layouts/SiteFooter.jsx` (links), `frontend/src/features/auth/pages/RegisterPage.jsx` (checkbox `accept_terms`), `frontend/src/app/layouts/AppShell.jsx` (Privacy · Terms links in the rail's account area and the phone "More" sheet)

- [ ] **Step 1: Write failing tests:** `shows the privacy policy with blanks for missing details` (reference data `legal` nulls → "[to be added]" shown for name/address/grievance name; grievance email link; "Last updated 15 December 2026"); `shows the terms`; `the footer links to both`; `sign-up needs the box` (submit without → message, no request; with → `accept_terms: true` sent; links open in a new tab with `rel="noopener"`).
- [ ] **Step 2–4:** run (FAIL), implement, run all front-end tests, ESLint, build, budget. The policy text covers every item in spec §5.1 and states the retention in spec §9.4 (backups 30 days, logs 14 days); hosting and email provider come from `legal.hosting` / `legal.email_provider`.
- [ ] **Step 5: Commit** "Privacy policy and terms pages; agreeing at sign-up".

### Task 5: Front end — "Your data" (download and delete)

**Files:**
- Create: `frontend/src/features/account/YourData.jsx` (lazy, optional), `frontend/src/features/account/privacy.test.jsx`
- Modify: `frontend/src/api/account.js` (`downloadMyData()`, `deleteAccount(password)`), `frontend/src/features/account/AccountPage.jsx`, `frontend/src/features/auth/AuthProvider.jsx` (clear the signed-in user without calling logout), `frontend/src/features/home/HomeGate.jsx` or the home page (show the deleted notice from navigation state)

- [ ] **Step 1: Write failing tests:** `downloads the data as a file` (GET `account/data`, saved via the existing download helper); `deleting asks for the password and says what happens` (seeker text and employer text with the listing count from the employer's jobs counts; wrong password → "That password isn’t right." in the dialog); `after deleting, the person is signed out on the home page with the notice`; `admins see no delete button` ("Admin accounts can’t be deleted here.").
- [ ] **Step 2–4:** run, implement, run all, lint, build, budget.
- [ ] **Step 5: Commit** "Download your data and delete your account (front end)".

### Task 6: Front end — the empty trace for employers

**Files:**
- Modify: `frontend/src/features/employer/components/ApplicantBoard.jsx`, `frontend/src/features/employer/pages/{ApplicantsPage,ApplicantPage,AllApplicantsPage,EmployerOverviewPage}.jsx`, their SCSS
- Test: `frontend/src/features/employer/deletedApplicant.test.jsx`

- [ ] **Step 1: Write failing tests:** `the board shows a deleted applicant that can't be moved` (dashed card "Deleted applicant", no move menu, not draggable); `the detail page explains and offers nothing to do` (notice "This person deleted their Rolespire account, so their details, resume and cover letter are gone."; no email, no resume link, no stage control, no notes); `lists show no email or resume link for them`.
- [ ] **Step 2–4:** run, implement, run all, lint, build, budget.
- [ ] **Step 5: Commit** "Deleted applicants on employer screens".

### Task 7: Docs, checks, review

**Files:** `docs/api.md` (Privacy section), `docs/decisions.md` (79 scrub-and-mark deletion with an empty trace; 80 consent recorded with a policy version; 81 export as a ZIP built on request), `docs/deployment.md` (the six settings; backups kept 30 days; `LOG_STACK=daily`, `LOG_DAILY_DAYS=14`; checklist), `backend/.env.example`, `docs/ROADMAP.md` (phase 11)

- [ ] **Step 1:** update the docs.
- [ ] **Step 2:** run every suite, Pint, ESLint, build, budget, `composer audit`, `npm audit --omit=dev`.
- [ ] **Step 3:** fresh whole-branch review on the most capable model with this plan's Review Focus; fix Critical/Important with failing tests first.
- [ ] **Step 4:** screenshots to the owner; merge on their word.
