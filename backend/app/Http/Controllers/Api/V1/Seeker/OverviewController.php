<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Seeker;

use App\Enums\ApplicationStatus;
use App\Http\Controllers\Controller;
use App\Http\Resources\PublicJobResource;
use App\Models\ApplicationStatusEvent;
use App\Models\JobListing;
use App\Models\SeekerProfile;
use App\Models\User;
use App\Support\ProfileStrength;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** GET /seeker/overview — the job seeker's home page in one request. */
final class OverviewController extends Controller
{
    private const RECENT_UPDATES = 5;

    private const JOBS_FOR_YOU = 4;

    public function __invoke(Request $request): JsonResponse
    {
        $seeker = $request->user();
        $profile = $seeker->seekerProfile()->with('skills')->first();

        return response()->json(['data' => [
            'counts' => $this->counts($seeker),
            'recent_updates' => $this->recentUpdates($seeker),
            'strength' => ProfileStrength::for($seeker, $profile),
            'jobs_for_you' => $this->jobsForYou($seeker, $profile),
        ]]);
    }

    /** @return array{active: int, interview: int, offered: int, closed: int} */
    private function counts(User $seeker): array
    {
        $byStatus = $seeker->applications()->selectRaw('status, count(*) as aggregate')->groupBy('status')->pluck('aggregate', 'status');
        $count = fn (ApplicationStatus ...$statuses) => (int) collect($statuses)->sum(fn ($status) => $byStatus[$status->value] ?? 0);

        return [
            'active' => $count(ApplicationStatus::Submitted, ApplicationStatus::Reviewing, ApplicationStatus::Shortlisted, ApplicationStatus::Interview, ApplicationStatus::Offered),
            'interview' => $count(ApplicationStatus::Interview),
            'offered' => $count(ApplicationStatus::Offered),
            'closed' => $count(ApplicationStatus::Hired, ApplicationStatus::Rejected, ApplicationStatus::Withdrawn),
        ];
    }

    /** Latest stage changes made by employers (not the seeker's own actions). */
    private function recentUpdates(User $seeker): array
    {
        return ApplicationStatusEvent::query()
            ->with(['application.jobListing.company' => fn ($query) => $query->withTrashed()])
            ->whereHas('application', fn ($query) => $query->where('user_id', $seeker->id))
            ->where(fn ($query) => $query->whereNull('changed_by')->orWhere('changed_by', '!=', $seeker->id))
            ->latest('created_at')->latest('id')
            ->limit(self::RECENT_UPDATES)
            ->get()
            ->map(fn (ApplicationStatusEvent $event) => [
                'id' => $event->id,
                'application_id' => $event->application_id,
                'job_title' => $event->application->jobListing->title,
                'company_name' => $event->application->jobListing->company?->name,
                'status' => $event->to_status->value,
                'status_label' => $event->to_status->label(),
                'note' => $event->note,
                'created_at' => $event->created_at?->toIso8601String(),
            ])
            ->all();
    }

    /**
     * Open jobs the seeker hasn't applied to: best skill match first. When no
     * job matches their skills, their preferred job type; failing that, the
     * newest jobs (so the panel isn't empty while jobs are open).
     *
     * @return list<array<string, mixed>>
     */
    private function jobsForYou(User $seeker, ?SeekerProfile $profile): array
    {
        $skillIds = $profile?->skills->pluck('id')->all() ?? [];
        $type = $profile?->desired_employment_type?->value;

        $base = fn (): Builder => JobListing::query()
            ->open()
            ->with(['company.owner', 'industry', 'skills'])
            ->whereDoesntHave('applications', fn (Builder $q) => $q->where('user_id', $seeker->id))
            ->latest('published_at')
            ->limit(self::JOBS_FOR_YOU);

        $jobs = collect();
        if ($skillIds !== []) {
            $jobs = $base()
                ->withCount(['skills as matched_skills' => fn (Builder $q) => $q->whereIn('skills.id', $skillIds)])
                ->whereHas('skills', fn (Builder $q) => $q->whereIn('skills.id', $skillIds))
                ->reorder()->orderByDesc('matched_skills')->latest('published_at')
                ->get();
        }
        if ($jobs->isEmpty() && $type !== null) {
            $jobs = $base()->where('employment_type', $type)->get();
        }
        if ($jobs->isEmpty()) {
            $jobs = $base()->get();
        }

        $mine = $profile?->skills->pluck('name', 'id') ?? collect();

        return $jobs->map(fn (JobListing $job) => [
            ...PublicJobResource::make($job)->resolve(),
            'matched_skills' => $job->skills->filter(fn ($skill) => $mine->has($skill->id))->pluck('name')->values()->all(),
        ])->all();
    }
}
