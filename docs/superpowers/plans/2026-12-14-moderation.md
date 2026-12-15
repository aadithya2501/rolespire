# Moderation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Job seekers can report a job; three reports hide it; admins review reports, remove listings, suspend accounts, and every action is recorded.

**Architecture:** A moderation state on listings (`moderation`: null | held | removed) and a suspension on users (`suspended_at`), both independent of the employer's own status. One visibility rule on `JobListing` (scopes `open` and `viewable`, method `isOpen`) is the only place public queries decide what is shown. Actions in `app/Actions/Moderation` change state, close reports and append to `moderation_actions`; an admin API and a lazily loaded admin area sit on top.

**Tech Stack:** Laravel 12 (PHPUnit, Pint), React 19 + react-router 8 (Vitest, Testing Library), SCSS modules.

**Spec:** `docs/superpowers/specs/2026-12-14-moderation-design.md` (approved with the samples in `.superpowers/payfirst-sheets/moderation-samples/index.html`).

## Global Constraints

- Branch `phase-10`; merge into `main` only on the owner's word.
- WCAG 2.2 AA; Pay-first design system; copy as in the approved samples.
- First-load JavaScript ≤ 126.0 kB (`npm run build && npm run budget`); the admin area and the report dialog load on demand.
- Reasons for admin actions: required, 10–500 characters. Report note: ≤ 500 characters; required when the reason is "Something else".
- Reports: email-confirmed accounts only; one open report per account per job; 10 reports per account per day; hold at 3 open reports from different, non-suspended, email-confirmed accounts.
- Support address: `config('jobportal.support_email')` from `ROLESPIRE_SUPPORT_EMAIL` (default `support@rolespire.in`).
- Suspended sign-in message: "This account is suspended. If you think this is a mistake, write to {support address}."
- Applicant warning: "Rolespire removed this listing. Never pay to apply for a job. If you paid anyone, contact your bank and report it at cybercrime.gov.in."
- The moderation record is append-only: no update/delete routes; the model throws on update and delete.
- Reporters are never exposed: no reporter id, name or email in any employer or admin response.

## Review Focus

1. Two reports arriving at the same moment as the third → the listing is held exactly once and one `held` action is recorded (Task 3, `test_concurrent_third_reports_hold_once`).
2. An employer editing or re-publishing a held or removed listing through the API to escape review → refused (Task 5, `test_held_and_removed_listings_are_locked_for_the_employer`).
3. A suspended account with a live session or remember-me cookie → refused on its next request and signed out (Task 2, `test_a_live_session_is_refused_once_suspended`).
4. An employer downloading a resume from a removed listing's applicant by URL → 403 (Task 5, `test_removed_listing_applicants_are_closed_to_the_employer`).
5. Two admins acting on the same job (already removed / already dismissed) → a clear 409, no second record (Task 4, `test_acting_on_a_stale_state_is_refused`).

---

### Task 1: Moderation data and the single visibility rule

**Files:**
- Create: `backend/database/migrations/2026_12_14_000100_add_moderation.php`, `backend/app/Enums/ListingModeration.php`, `backend/app/Enums/ReportReason.php`, `backend/app/Enums/ModerationActionType.php`, `backend/app/Models/JobReport.php`, `backend/app/Models/ModerationAction.php`, `backend/database/factories/JobReportFactory.php`
- Modify: `backend/app/Models/JobListing.php`, `backend/app/Models/User.php`, `backend/app/Support/JobSearch.php`, `backend/app/Http/Controllers/Api/V1/PublicJobController.php`, `backend/app/Http/Controllers/Api/V1/PublicCompanyController.php`, `backend/app/Http/Controllers/SeoFilesController.php`, `backend/app/Http/Controllers/SpaController.php`, `backend/app/Http/Controllers/Api/V1/Seeker/SavedJobController.php`, `backend/app/Http/Resources/PublicJobResource.php`, `backend/config/jobportal.php`, `backend/database/factories/JobListingFactory.php` (states `held()`, `removed()`), `backend/database/factories/UserFactory.php` (state `suspended()`)
- Test: `backend/tests/Feature/Moderation/PublicVisibilityTest.php`

**Interfaces — Produces:**
- Tables: `job_listings.moderation` (string null), `moderated_at`, `moderation_reason` (text null); `users.suspended_at`, `suspension_reason`; `job_reports` (`job_listing_id`, `user_id`, `reason`, `note`, `status` open|dismissed|actioned, `open_slot` tinyint null = 1 while open, `resolved_by`, `resolved_at`, timestamps; unique `job_listing_id,user_id,open_slot`); `moderation_actions` (`admin_id` null = automatic, `action`, `subject_type` job|account, `subject_id`, `reason`, `created_at`).
- `ListingModeration::{Held, Removed}`; `ReportReason::{AsksForMoney='asks_money', FakeCompany='fake_company', Misleading='misleading', Discriminatory='discriminatory', Spam='spam', Other='other'}` with `label()` as in the samples; `ModerationActionType::{Held, Dismissed, Removed, Restored, Suspended, Unsuspended}`.
- `JobListing::scopeOpen` (published, not expired, `moderation` null, company present, owner not suspended); `JobListing::scopeViewable` (published or closed, same moderation/owner conditions); `JobListing::isOpen(): bool` and `isViewable(): bool` with the same rules; `User::isSuspended(): bool`.
- `ModerationAction::record(?User $admin, ModerationActionType $action, JobListing|User $subject, string $reason): self`; `updating`/`deleting` throw `LogicException`.

- [ ] **Step 1: Write the failing test** `PublicVisibilityTest` with a data provider over `held`, `removed`, `suspended owner`, each asserting the listing is absent or refused in: `GET /api/v1/jobs` (not in data), `GET /api/v1/jobs/{slug}` (404), `GET /jobs/{slug}` (404 page), `GET /jobs/{slug}/share.png` (404), `GET /api/v1/companies/{slug}` (not in jobs; `suspended owner` → 404), `GET /api/v1/search-suggestions?q=…` (title absent), `GET /sitemap.xml` (URL absent), `GET /api/v1/seeker/saved-jobs` (shown as no longer available), `GET /api/v1/seeker/overview` (`jobs_for_you` excludes it), `POST /api/v1/jobs/{id}/apply` (404 or 422, no application row). Plus `test_a_normal_published_listing_is_still_visible_everywhere` as the control.
- [ ] **Step 2: Run** `php artisan test --filter=PublicVisibilityTest` — Expected: FAIL (columns missing).
- [ ] **Step 3: Implement** the migration, enums, models, factories states and scopes; point `JobSearch::query`, `findPublic`, the sitemap, `SpaController::job`, `PublicJobResource` and `SavedJobController` at `open()`/`viewable()`/`isOpen()`/`isViewable()` instead of their own status checks; `PublicCompanyController::show` 404s when the owner is suspended.
- [ ] **Step 4: Run** `php artisan test` — Expected: all pass.
- [ ] **Step 5: Commit** "Moderation data and one visibility rule".

### Task 2: Admin accounts, suspension enforcement

**Files:**
- Create: `backend/app/Console/Commands/MakeAdmin.php`, `backend/app/Http/Middleware/EnsureNotSuspended.php`
- Modify: `backend/bootstrap/app.php` (append the middleware to the api group), `backend/app/Http/Requests/Auth/LoginRequest.php`
- Test: `backend/tests/Feature/Moderation/AdminCommandTest.php`, `backend/tests/Feature/Moderation/SuspensionTest.php`

**Interfaces — Produces:** `php artisan rolespire:admin {email} {name?} {--force}`; `EnsureNotSuspended` (authenticated + suspended → log out, delete the session, 403 `{ message: <suspended message> }`).

- [ ] **Step 1: Write failing tests:** `test_the_command_creates_a_confirmed_admin_and_sends_a_set_password_link` (role admin, `email_verified_at` set, `ResetPassword` notification sent); `test_promoting_an_existing_account_needs_force_without_a_terminal`; `test_a_suspended_account_cannot_sign_in_even_with_the_right_password` (422, `errors.email.0` = the suspended message); `test_a_wrong_password_on_a_suspended_account_gets_the_usual_error`; `test_a_live_session_is_refused_once_suspended` (signed in, then `suspended_at` set → next `GET /api/v1/auth/me` is 403 with the message, and the following request is 401).
- [ ] **Step 2: Run** `php artisan test --filter="AdminCommandTest|SuspensionTest"` — Expected: FAIL.
- [ ] **Step 3: Implement** the command (random password, `Password::sendResetLink`), the middleware, and the check in `LoginRequest::authenticate()` after a successful attempt (log out, then the suspended message on `email`).
- [ ] **Step 4: Run** `php artisan test` — Expected: all pass.
- [ ] **Step 5: Commit** "Admin command and suspension enforcement".

### Task 3: Reporting and the automatic hold

**Files:**
- Create: `backend/app/Http/Controllers/Api/V1/JobReportController.php`, `backend/app/Http/Requests/ReportJobRequest.php`, `backend/app/Actions/Moderation/ReportJob.php`
- Modify: `backend/routes/api.php` (`POST /jobs/{slug}/reports`, `auth:sanctum`, `verified`, `throttle:reports`), `backend/app/Providers/AppServiceProvider.php` (limiter `reports`: 10 per day per user), `backend/app/Http/Controllers/Api/V1/PublicJobController.php` (`viewer_reported`)
- Test: `backend/tests/Feature/Moderation/ReportJobTest.php`

**Interfaces — Produces:** `ReportJob::handle(User $reporter, JobListing $job, ReportReason $reason, ?string $note): JobReport`; response `201 { data: { reported: true } }`; job detail `viewer_reported: bool`.

- [ ] **Step 1: Write failing tests:** `test_a_confirmed_account_reports_a_job_with_a_reason_and_note`; `test_something_else_needs_a_note`; `test_one_open_report_per_person_per_job` (second → 409 "You’ve already reported this job."); `test_employers_cannot_report_their_own_job` (403); `test_unconfirmed_accounts_cannot_report` (403); `test_the_third_report_from_different_people_holds_the_listing` (moderation held, one `held` action with `admin_id` null and reason "Held after three reports", listing gone from search); `test_reports_from_suspended_or_unconfirmed_accounts_do_not_count`; `test_after_dismissal_people_can_report_again`; `test_eleven_reports_a_day_is_too_many` (11th → 429); `test_viewer_reported_is_true_only_for_the_reporter`; `test_only_published_jobs_can_be_reported` (draft, held, removed → 404); `test_concurrent_third_reports_hold_once`.
- [ ] **Step 2: Run** `php artisan test --filter=ReportJobTest` — Expected: FAIL.
- [ ] **Step 3: Implement** in a transaction that locks the listing row (`lockForUpdate`) before counting, so the hold and its record happen once.
- [ ] **Step 4: Run** `php artisan test` — Expected: all pass.
- [ ] **Step 5: Commit** "Report a job; hold after three reports".

### Task 4: The admin API

**Files:**
- Create: `backend/app/Http/Controllers/Api/V1/Admin/{ReportQueueController,JobReviewController,JobModerationController,AccountController,AccountModerationController,ActivityController}.php`, `backend/app/Actions/Moderation/{DismissReports,RemoveListing,RestoreListing,SuspendAccount,RestoreAccount}.php`, `backend/app/Http/Requests/Admin/ModerationReasonRequest.php`, `backend/app/Notifications/{ListingRemovedNotification,AccountSuspendedNotification}.php`, `backend/app/Http/Resources/Admin/{ReportedJobResource,ModerationActionResource,AdminAccountResource}.php`
- Modify: `backend/routes/api.php` (prefix `admin`, `auth:sanctum` + `role:admin`; POSTs also `throttle:writes`)
- Test: `backend/tests/Feature/Moderation/AdminModerationTest.php`

**Interfaces — Produces:**
- `GET /admin/reports?state=open|dismissed|removed` → `{ data: [{ job: {id,title,slug,company_name,location}, moderation, open_reports, reasons: [{reason,label,count}], latest_report_at }], meta: { open_jobs } }`, held first, then most open reports, then newest.
- `GET /admin/jobs/{job}` → `{ data: { job (public fields + moderation, moderation_reason), employer: { id, name, company, joined_at, email_confirmed, other_listings: [{id,title,status,moderation}] }, reports: [{ id, reason, label, note, status, created_at }], history: ModerationAction[] } }`.
- `POST /admin/jobs/{job}/dismiss|remove|restore`, `POST /admin/accounts/{user}/suspend|restore` with `{ reason }` → the updated subject; `GET /admin/accounts?q=&role=&state=` (paginated 20); `GET /admin/activity?action=&admin_id=` (paginated 30).
- Effects: dismiss → open reports `dismissed`, held → moderation null; remove → moderation removed, open reports `actioned`, owner emailed `ListingRemovedNotification`; restore → moderation null; suspend → `suspended_at`, every session row deleted, open reports on their listings `actioned`, emailed `AccountSuspendedNotification`; restore account → `suspended_at` null. Each records one `ModerationAction`.

- [ ] **Step 1: Write failing tests:** `test_only_admins_reach_the_admin_api` (seeker/employer 403, guest 401); `test_the_queue_puts_held_jobs_first_then_most_reported`; `test_reports_never_name_who_sent_them`; `test_dismissing_puts_a_held_job_back_up`; `test_removing_hides_the_job_for_good_and_emails_the_employer`; `test_restoring_brings_a_removed_job_back`; `test_suspending_an_employer_signs_them_out_hides_their_jobs_and_company`; `test_restoring_an_account_brings_everything_back_except_removed_listings`; `test_admins_cannot_be_suspended`; `test_every_action_needs_a_reason_of_ten_characters` (422 on 9); `test_every_action_is_recorded_once_and_cannot_be_changed`; `test_activity_filters_by_action_and_admin`; `test_dismiss_and_restore_only_clear_moderation` (a held listing closed by expiry meanwhile stays closed); `test_acting_on_a_stale_state_is_refused` (remove twice → 409, dismiss with no open reports and not held → 409).
- [ ] **Step 2: Run** `php artisan test --filter=AdminModerationTest` — Expected: FAIL.
- [ ] **Step 3: Implement** controllers thin, actions transactional; notifications queued like the others (MailText escaping for names and reasons).
- [ ] **Step 4: Run** `php artisan test` — Expected: all pass.
- [ ] **Step 5: Commit** "Admin API: queue, review, remove, suspend, activity".

### Task 5: What employers and applicants see

**Files:**
- Modify: `backend/app/Http/Resources/EmployerJobListingResource.php` (`moderation`, `moderation_reason` only when removed; `allowed_transitions` empty when held, `['archived']` when removed), `backend/app/Actions/Jobs/{SaveJobListing,ChangeJobListingStatus}.php` (refuse), `backend/app/Policies/ApplicationPolicy.php` (`manageAsEmployer` false when the listing is removed), `backend/app/Http/Controllers/Api/V1/Employer/AllApplicantsController.php` (exclude removed listings), `backend/app/Http/Resources/SeekerApplicationResource.php` (`job_removed: bool`)
- Test: `backend/tests/Feature/Moderation/EmployerEffectsTest.php`

- [ ] **Step 1: Write failing tests:** `test_held_and_removed_listings_are_locked_for_the_employer` (PUT and status changes → 422 "This listing is under review." / "Rolespire removed this listing."; removed → archive allowed); `test_the_employer_sees_the_state_and_the_removal_reason`; `test_removed_listing_applicants_are_closed_to_the_employer` (list, detail, resume download → 403/absent; held → still allowed); `test_applicants_see_that_a_listing_was_removed` (`job_removed` true); `test_applicants_can_still_withdraw_from_held_or_removed_listings`.
- [ ] **Step 2: Run** `php artisan test --filter=EmployerEffectsTest` — Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** `php artisan test` and `vendor/bin/pint --test` — Expected: all pass.
- [ ] **Step 5: Commit** "Moderation as employers and applicants see it".

### Task 6: Report link and dialog (front end)

**Files:**
- Create: `frontend/src/features/jobs/components/ReportJob.jsx` (eager link), `frontend/src/features/jobs/components/ReportJobDialog.jsx` (lazy, optional), `frontend/src/features/jobs/components/ReportJob.module.scss`
- Modify: `frontend/src/api/jobs.js` (`reportJob(slug, { reason, note })`), `frontend/src/features/jobs/components/JobDetails.jsx`
- Test: `frontend/src/features/jobs/report.test.jsx`

- [ ] **Step 1: Write failing tests:** `guests are sent to sign in and back`; `sends a reason and note, thanks, and shows Reported`; `"Something else" needs a note`; `already reported shows Reported`; `the job's own employer sees no link`.
- [ ] **Step 2: Run** `npx vitest run src/features/jobs/report.test.jsx` — Expected: FAIL.
- [ ] **Step 3: Implement** with the existing ConfirmDialog/Sheet and RadioGroup-style inputs; reasons and labels as in `ReportReason`.
- [ ] **Step 4: Run** `npx vitest run` and `npm run build && npm run budget` — Expected: pass, ≤ 126.0 kB.
- [ ] **Step 5: Commit** "Report a job (front end)".

### Task 7: The admin area (front end)

**Files:**
- Create: `frontend/src/api/admin.js`, `frontend/src/features/admin/{index.js,AdminLayout.jsx,ReportsPage.jsx,JobReviewPage.jsx,AccountsPage.jsx,ActivityPage.jsx,ModerationDialog.jsx,Admin.module.scss}`, `frontend/src/features/admin/admin.test.jsx`
- Modify: `frontend/src/features/auth/roles.js` (`dashboardPath('admin') = '/admin'`), `frontend/src/app/layouts/navigation.js` (admin rail: Reports with open count, Accounts, Activity), `frontend/src/app/routes.jsx` (lazy `admin` chunk under `RequireAuth role admin`)

- [ ] **Step 1: Write failing tests:** `only admins can open the admin area`; `the queue lists held jobs first with their counts and states`; `reviewing shows reports without who sent them`; `removing asks for a reason and updates the job`; `suspending from the review page and from Accounts`; `activity lists actions newest first`; `an admin's home is /admin`.
- [ ] **Step 2: Run** `npx vitest run src/features/admin` — Expected: FAIL.
- [ ] **Step 3: Implement** following the approved samples (rail, chips, list rows, review two-column layout, confirm dialog with reason ≥ 10 characters and a description of what will happen).
- [ ] **Step 4: Run** `npx vitest run`, `npx eslint src --max-warnings=0`, `npm run build && npm run budget`.
- [ ] **Step 5: Commit** "Admin area".

### Task 8: Employer, applicant and sign-in screens (front end)

**Files:**
- Modify: `frontend/src/features/employer/pages/EmployerJobsPage.jsx` (badges "Removed by Rolespire" / "Under review", the removal notice), `frontend/src/features/employer/pages/JobEditorPage.jsx` (locked with the notice), `frontend/src/features/seeker/pages/MyApplicationPage.jsx` (the warning), `frontend/src/features/auth/pages/LoginPage.jsx` (shows the suspended message as a form message)
- Test: extend `frontend/src/features/employer/employer.test.jsx`, `frontend/src/features/seeker/applications.test.jsx`, `frontend/src/features/auth/auth.test.jsx`

- [ ] **Step 1: Write failing tests:** `shows removed and under-review listings with the reason`; `a held or removed listing can't be edited`; `applicants of a removed listing see the warning`; `signing in to a suspended account shows the message`.
- [ ] **Step 2–4:** run, implement, run all suites, lint, build, budget.
- [ ] **Step 5: Commit** "Moderation on employer, applicant and sign-in screens".

### Task 9: Docs, checks, review

**Files:** `docs/api.md` (report endpoint, admin section), `docs/decisions.md` (75–78: moderation state beside status; one visibility rule; hold at three; admin command), `docs/deployment.md` (`ROLESPIRE_SUPPORT_EMAIL`, creating the first admin), `backend/.env.example`, `docs/ROADMAP.md` (moderation done)

- [ ] **Step 1:** update the docs.
- [ ] **Step 2:** run every suite, Pint, ESLint, build, budget, `composer audit`, `npm audit --omit=dev`.
- [ ] **Step 3:** fresh whole-branch review (most capable model) with this plan's Review Focus; fix Critical/Important with failing tests first.
- [ ] **Step 4:** screenshots to the owner; merge on their word.
