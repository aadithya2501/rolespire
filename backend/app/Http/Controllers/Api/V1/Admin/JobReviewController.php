<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Controller;
use App\Http\Resources\Admin\ModerationActionResource;
use App\Http\Resources\PublicJobResource;
use App\Models\JobListing;
use App\Models\JobReport;
use App\Models\ModerationAction;
use Illuminate\Http\JsonResponse;

/**
 * GET /admin/jobs/{job} — the listing as job seekers see it, who posted it,
 * the reports (never who sent them) and the job's moderation history.
 */
final class JobReviewController extends Controller
{
    public function __invoke(JobListing $job): JsonResponse
    {
        return response()->json(['data' => self::payload($job)]);
    }

    /** @return array<string, mixed> */
    public static function payload(JobListing $job): array
    {
        $job->loadMissing(['company.owner', 'industry', 'skills']);
        $company = $job->company;
        $owner = $company?->owner;

        $history = ModerationAction::query()->with('admin')
            ->where('subject_type', ModerationAction::SUBJECT_JOB)
            ->where('subject_id', $job->id)
            ->latest('id')
            ->get();

        return [
            'job' => PublicJobResource::make($job)->withDescription()->resolve() + [
                'status' => $job->status->value,
                'status_label' => $job->status->label(),
                'moderation' => $job->moderation?->value,
                'moderation_label' => $job->moderation?->label(),
                'moderation_reason' => $job->moderation_reason,
                'moderated_at' => $job->moderated_at?->toIso8601String(),
                'applications_count' => $job->applications_count,
            ],
            'employer' => $owner ? [
                'id' => $owner->id,
                'name' => $owner->name,
                'email' => $owner->email,
                'joined_at' => $owner->created_at?->toIso8601String(),
                'email_confirmed' => $owner->email_verified_at !== null,
                'suspended' => $owner->isSuspended(),
                'company' => ['id' => $company->id, 'name' => $company->name, 'slug' => $company->slug],
                'other_listings' => $company->jobListings()->whereKeyNot($job->id)->latest('id')->limit(20)
                    ->get(['id', 'title', 'status', 'moderation'])
                    ->map(fn (JobListing $other): array => [
                        'id' => $other->id,
                        'title' => $other->title,
                        'status' => $other->status->value,
                        'moderation' => $other->moderation?->value,
                    ])->values(),
            ] : null,
            // Reason, note, when and state; who sent a report is never part of it.
            'reports' => $job->reports()->latest('id')->get()->map(fn (JobReport $report): array => [
                'id' => $report->id,
                'reason' => $report->reason->value,
                'label' => $report->reason->label(),
                'note' => $report->note,
                'status' => $report->status->value,
                'created_at' => $report->created_at?->toIso8601String(),
            ])->values(),
            'history' => ModerationActionResource::collection(ModerationActionResource::withSubjects($history))->resolve(),
        ];
    }
}
