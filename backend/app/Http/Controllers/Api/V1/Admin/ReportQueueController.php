<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\ListingModeration;
use App\Enums\ReportReason;
use App\Enums\ReportStatus;
use App\Http\Controllers\Controller;
use App\Models\JobListing;
use App\Models\JobReport;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Validation\Rule;

/**
 * GET /admin/reports?state=open|dismissed|removed — the admin's home.
 * Open: held jobs first, then most open reports, then newest report.
 */
final class ReportQueueController extends Controller
{
    private const PER_PAGE = 20;

    public function __invoke(Request $request): JsonResponse
    {
        $state = $request->validate(['state' => ['nullable', Rule::in(['open', 'dismissed', 'removed'])]])['state'] ?? 'open';

        // Which reports a row counts: in the open queue, those that still count
        // (not from suspended people); in the other tabs, the closed ones.
        $counted = fn (Builder $reports): Builder => match ($state) {
            'open' => $reports->counting(),
            'dismissed' => $reports->where('status', ReportStatus::Dismissed->value),
            'removed' => $reports->where('status', ReportStatus::Actioned->value),
        };

        $query = match ($state) {
            'open' => self::needsDecision(JobListing::query())
                ->orderByRaw('case when moderation = ? then 0 else 1 end', [ListingModeration::Held->value])
                ->orderByDesc('report_count')
                ->orderByDesc('latest_report_at'),
            'dismissed' => JobListing::query()
                ->whereHas('reports', fn (Builder $q) => $q->where('status', ReportStatus::Dismissed->value))
                ->whereDoesntHave('reports', fn (Builder $q) => $q->open())
                ->whereNull('moderation')
                ->orderByDesc('latest_report_at'),
            'removed' => JobListing::query()
                ->where('moderation', ListingModeration::Removed->value)
                ->orderByDesc('moderated_at'),
        };

        $page = $query
            ->with('company')
            ->withCount(['reports as report_count' => $counted])
            ->withMax(['reports as latest_report_at' => $counted], 'created_at')
            ->orderByDesc('id')
            ->paginate(self::PER_PAGE)
            ->withQueryString();

        $reasons = $counted(JobReport::query())
            ->whereIn('job_listing_id', $page->getCollection()->modelKeys())
            ->selectRaw('job_listing_id, reason, count(*) as aggregate')
            ->groupBy('job_listing_id', 'reason')
            ->orderByDesc('aggregate')
            ->get()
            ->groupBy('job_listing_id');

        return response()->json([
            'data' => $page->getCollection()->map(fn (JobListing $job): array => [
                'job' => [
                    'id' => $job->id,
                    'title' => $job->title,
                    'slug' => $job->slug,
                    'company_name' => $job->company?->name,
                    'location' => $job->location_city ?? $job->work_mode?->label(),
                ],
                'status' => $job->status->value,
                'moderation' => $job->moderation?->value,
                'moderated_at' => $job->moderated_at?->toIso8601String(),
                // Open reports in the open queue; the closed ones in the other tabs.
                'open_reports' => (int) $job->getAttribute('report_count'),
                'reasons' => ($reasons->get($job->id) ?? collect())->map(fn (JobReport $row): array => [
                    'reason' => $row->reason->value,
                    'label' => $row->reason->label(),
                    'count' => (int) $row->getAttribute('aggregate'),
                ])->values(),
                'latest_report_at' => self::iso($job->getAttribute('latest_report_at')),
            ])->values(),
            'links' => ['next' => $page->nextPageUrl(), 'prev' => $page->previousPageUrl()],
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'total' => $page->total(),
                'open_jobs' => self::needsDecision(JobListing::query())->count(),
                'held_jobs' => JobListing::query()->where('moderation', ListingModeration::Held->value)->count(),
                'reasons' => ReportReason::options(),
            ],
        ]);
    }

    /**
     * Jobs waiting for a decision: held, or with open reports that count (and not removed).
     *
     * @param  Builder<JobListing>  $query
     * @return Builder<JobListing>
     */
    public static function needsDecision(Builder $query): Builder
    {
        return $query->where(fn (Builder $q) => $q
            ->where('moderation', ListingModeration::Held->value)
            ->orWhere(fn (Builder $live) => $live
                ->whereNull('moderation')
                ->whereHas('reports', fn (Builder $reports) => $reports->counting())));
    }

    private static function iso(mixed $value): ?string
    {
        return $value === null ? null : Carbon::parse($value)->toIso8601String();
    }
}
