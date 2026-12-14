<?php

declare(strict_types=1);

namespace App\Actions\Account;

use App\Models\Application;
use App\Models\ApplicationStatusEvent;
use App\Models\JobListing;
use App\Models\JobReport;
use App\Models\Resume;
use App\Models\User;

/**
 * "Download your data" (privacy spec §5.3): the person's own data, as an array
 * for data.json, plus their saved resume files. Nothing about other people:
 * no applicants for employers, no reporters, no employer private notes.
 */
final class ExportPersonalData
{
    /** @return array<string, mixed> */
    public function data(User $user): array
    {
        $data = ['account' => [
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role->value,
            'joined_at' => $user->created_at?->toIso8601String(),
            'email_confirmed' => $user->email_verified_at !== null,
            'terms_accepted_at' => $user->terms_accepted_at?->toIso8601String(),
            'terms_version' => $user->terms_version,
            'email_settings' => $user->notificationChoices(),
        ]];

        if ($user->isSeeker()) {
            $data += $this->seeker($user);
        } elseif ($user->isEmployer()) {
            $data += $this->employer($user);
        }

        return $data;
    }

    /**
     * The person's saved resume files: name inside the ZIP => path on the resume disk.
     *
     * @return array<string, string>
     */
    public function files(User $user): array
    {
        if (! $user->isSeeker()) {
            return [];
        }

        $files = [];
        foreach ($user->resumes()->orderBy('id')->get() as $resume) {
            $name = 'resumes/'.$this->safeName($resume->original_name);
            for ($n = 2; isset($files[$name]); $n++) {
                $name = 'resumes/'.pathinfo($resume->original_name, PATHINFO_FILENAME)." ({$n}).".pathinfo($resume->original_name, PATHINFO_EXTENSION);
            }
            $files[$name] = $resume->stored_path;
        }

        return $files;
    }

    /** @return array<string, mixed> */
    private function seeker(User $user): array
    {
        $profile = $user->seekerProfile()->with('skills')->first();

        return [
            'profile' => $profile ? [
                'headline' => $profile->headline,
                'bio' => $profile->bio,
                'phone' => $profile->phone,
                'location_city' => $profile->location_city,
                'location_state' => $profile->location_state,
                'location_country' => $profile->location_country,
                'years_experience' => $profile->years_experience,
                'desired_employment_type' => $profile->desired_employment_type?->value,
                'desired_salary_min' => $profile->desired_salary_min,
                'desired_salary_currency' => $profile->desired_salary_currency,
                'is_open_to_work' => $profile->is_open_to_work,
                'linkedin_url' => $profile->linkedin_url,
                'portfolio_url' => $profile->portfolio_url,
                'skills' => $profile->skills->pluck('name')->values()->all(),
                'updated_at' => $profile->updated_at?->toIso8601String(),
            ] : null,
            'resumes' => $user->resumes()->orderBy('id')->get()->map(fn (Resume $resume): array => [
                'label' => $resume->label,
                'file_name' => $resume->original_name,
                'size_bytes' => $resume->size_bytes,
                'is_default' => $resume->is_default,
                'uploaded_at' => $resume->created_at?->toIso8601String(),
            ])->all(),
            'applications' => $user->applications()
                ->with([
                    'jobListing' => fn ($query) => $query->withTrashed(),
                    'jobListing.company' => fn ($query) => $query->withTrashed(),
                    'events' => fn ($query) => $query->orderBy('id'),
                ])
                ->orderBy('id')
                ->get()
                ->map(fn (Application $application): array => [
                    'job_title' => $application->jobListing?->title,
                    'company_name' => $application->jobListing?->company?->name,
                    'status' => $application->status->label(),
                    'applied_at' => $application->created_at?->toIso8601String(),
                    'updated_at' => $application->updated_at?->toIso8601String(),
                    'resume_file_name' => $application->resume_original_name,
                    'cover_letter' => $application->cover_letter,
                    // The stage history with the notes the employer chose to show (never their private notes).
                    'history' => $application->events->map(fn (ApplicationStatusEvent $event): array => [
                        'stage' => $event->to_status->label(),
                        'note' => $event->note,
                        'at' => $event->created_at?->toIso8601String(),
                    ])->values()->all(),
                ])->all(),
            'saved_jobs' => $user->savedJobs()->withTrashed()
                ->with(['company' => fn ($query) => $query->withTrashed()])
                ->orderByPivot('created_at')
                ->get()
                ->map(fn (JobListing $job): array => [
                    'job_title' => $job->title,
                    'company_name' => $job->company?->name,
                    'saved_at' => $job->pivot->created_at ? (string) $job->pivot->created_at : null,
                ])->all(),
            'reports' => JobReport::query()->where('user_id', $user->id)
                ->with(['job' => fn ($query) => $query->withTrashed()])
                ->orderBy('id')
                ->get()
                ->map(fn (JobReport $report): array => [
                    'job_title' => $report->job?->title,
                    'reason' => $report->reason->label(),
                    'note' => $report->note,
                    'status' => $report->status->value,
                    'sent_at' => $report->created_at?->toIso8601String(),
                ])->all(),
        ];
    }

    /** @return array<string, mixed> */
    private function employer(User $user): array
    {
        $company = $user->company()->with('industry')->first();

        return [
            'company' => $company ? [
                'name' => $company->name,
                'website' => $company->website,
                'description' => $company->description,
                'size_range' => $company->size_range?->value,
                'industry' => $company->industry?->name,
                'headquarters_city' => $company->headquarters_city,
                'headquarters_state' => $company->headquarters_state,
                'headquarters_country' => $company->headquarters_country,
                'created_at' => $company->created_at?->toIso8601String(),
            ] : null,
            // Listings with their application counts only: applicants are other people.
            'listings' => $company ? $company->jobListings()->orderBy('id')->get()->map(fn (JobListing $job): array => [
                'title' => $job->title,
                'status' => $job->status->value,
                'moderation' => $job->moderation?->value,
                'employment_type' => $job->employment_type?->value,
                'work_mode' => $job->work_mode?->value,
                'experience_level' => $job->experience_level?->value,
                'location_city' => $job->location_city,
                'location_state' => $job->location_state,
                'location_country' => $job->location_country,
                'salary_currency' => $job->salary_currency,
                'salary_period' => $job->salary_period->value,
                'salary_min' => $job->salary_min,
                'salary_max' => $job->salary_max,
                'salary_visible' => $job->salary_visible,
                'description' => $job->description_text,
                'published_at' => $job->published_at?->toIso8601String(),
                'expires_at' => $job->expires_at?->toIso8601String(),
                'applications_count' => $job->applications_count,
            ])->all() : [],
        ];
    }

    /** A file name that is safe inside a ZIP (no folders, no control characters). */
    private function safeName(string $name): string
    {
        $name = preg_replace('/[\x00-\x1F\/\\\\:*?"<>|]+/u', '_', basename($name)) ?? 'resume';

        return $name !== '' ? $name : 'resume';
    }
}
