<?php

declare(strict_types=1);

namespace App\Actions\Jobs;

use App\Enums\JobStatus;
use App\Enums\SalaryPeriod;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\User;
use App\Support\HtmlSanitizer;
use App\Support\SalaryNormalizer;
use App\Support\UniqueSlug;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Creates or updates a job listing from validated editor input.
 *
 * - Description HTML is sanitised and a plain-text copy is stored for search.
 * - Salary is normalised to yearly amounts for filtering.
 * - The slug is regenerated from the title only while the job has never been
 *   published, so public links stay stable afterwards.
 * - A published listing must stay publishable: edits that remove required
 *   content are rejected instead of leaving a broken live job.
 */
final class SaveJobListing
{
    public function __construct(
        private readonly HtmlSanitizer $sanitizer,
        private readonly SyncJobSkills $syncSkills,
    ) {}

    /** @param array<string, mixed> $data Validated fields (see SaveJobListingRequest) */
    public function handle(Company $company, User $author, array $data, ?JobListing $job = null): JobListing
    {
        // Held or removed by Rolespire: no editing a listing out of review.
        if (($lock = $job?->moderationLock()) !== null) {
            throw ValidationException::withMessages(['job' => $lock]);
        }

        return DB::transaction(function () use ($company, $author, $data, $job): JobListing {
            $job ??= new JobListing(['status' => JobStatus::Draft]);
            $isNew = ! $job->exists;

            $job->fill(collect($data)->except(['description', 'skills'])->all());

            if (array_key_exists('description', $data)) {
                $job->description_html = $this->sanitizer->clean($data['description']) ?: null;
                $job->description_text = $this->sanitizer->toPlainText($job->description_html) ?: null;
            }

            $period = $job->salary_period ?? SalaryPeriod::Year;
            $job->salary_min_annual = SalaryNormalizer::annual($job->salary_min, $period);
            $job->salary_max_annual = SalaryNormalizer::annual($job->salary_max, $period);

            if ($isNew) {
                $job->company_id = $company->id;
                $job->posted_by = $author->id;
                $job->status = JobStatus::Draft;

                // A new model doesn't see the database column defaults until it
                // is reloaded, so set them explicitly (India-first defaults).
                $job->location_country ??= config('jobportal.default_country');
                $job->salary_currency ??= config('jobportal.default_currency');
                $job->salary_period ??= SalaryPeriod::Year;
                $job->salary_visible ??= true;
                $job->applications_count = 0;
            }

            if ($isNew || ($job->isDirty('title') && ! $job->hasEverBeenPublished())) {
                $job->slug = UniqueSlug::for(
                    JobListing::class,
                    trim($job->title.' '.($job->location_city ?? '')),
                    alwaysSuffix: true,
                );
            }

            if ($job->status === JobStatus::Published && ($missing = $job->missingForPublishing()) !== []) {
                throw ValidationException::withMessages(
                    collect($missing)->mapWithKeys(fn (string $field) => [
                        $field => 'This is required while the job is published.',
                    ])->all(),
                );
            }

            $job->save();

            if (array_key_exists('skills', $data)) {
                $this->syncSkills->handle($job, $data['skills'] ?? []);
            }

            return $job->load(['skills', 'industry']);
        });
    }
}
