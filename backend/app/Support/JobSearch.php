<?php

declare(strict_types=1);

namespace App\Support;

use App\Enums\JobStatus;
use App\Enums\WorkMode;
use App\Models\JobListing;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Builds the public job search query from validated filters.
 *
 * Rules worth knowing:
 * - Only open jobs: published and not past their expiry (even if the hourly
 *   close-expired task hasn't run yet).
 * - Keywords use MySQL FULLTEXT (title + description). Other databases (the
 *   SQLite test suite) fall back to LIKE, which matches the same jobs for
 *   simple words.
 * - Salary filters compare yearly amounts within ONE currency, and match any
 *   overlap with the job's range. Jobs with a hidden salary never match a
 *   salary filter, so searching by pay can't reveal a hidden salary.
 */
final class JobSearch
{
    public const SORTS = ['relevance', 'newest', 'salary'];

    /** Shortest keyword MySQL's InnoDB FULLTEXT index can match. */
    private const MIN_FULLTEXT_LENGTH = 3;

    /**
     * @param  array<string, mixed>  $filters  validated SearchJobsRequest data
     * @return Builder<JobListing>
     */
    public function query(array $filters): Builder
    {
        $query = JobListing::query()
            ->with(['company', 'industry'])
            ->whereHas('company') // excludes soft-deleted companies
            ->where('status', JobStatus::Published->value)
            ->where(fn (Builder $q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()));

        $keywords = trim((string) ($filters['q'] ?? ''));
        $usesFullText = $keywords !== '' && $this->applyKeywords($query, $keywords);

        $this->applyLocation($query, $filters);
        $this->applyEnumFilters($query, $filters);
        $this->applySalary($query, $filters);
        $this->applySort($query, $filters['sort'] ?? null, $usesFullText ? $keywords : null);

        return $query;
    }

    /** @return bool true when MySQL FULLTEXT relevance is available for sorting */
    private function applyKeywords(Builder $query, string $keywords): bool
    {
        $useFullText = in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)
            && mb_strlen($keywords) >= self::MIN_FULLTEXT_LENGTH;

        $like = '%'.addcslashes($keywords, '%_\\').'%';

        $query->where(function (Builder $q) use ($useFullText, $keywords, $like): void {
            if ($useFullText) {
                $q->whereFullText(['title', 'description_text'], $keywords);
            } else {
                $q->where('title', 'like', $like)->orWhere('description_text', 'like', $like);
            }

            // Company names aren't in the index; match them too ("kaveri").
            $q->orWhereHas('company', fn (Builder $c) => $c->where('name', 'like', $like));
        });

        return $useFullText;
    }

    private function applyLocation(Builder $query, array $filters): void
    {
        if (! empty($filters['country'])) {
            $query->where('location_country', $filters['country']);
        }

        $location = trim((string) ($filters['location'] ?? ''));
        if ($location === '') {
            return;
        }

        // "Remote" in the location box means remote jobs, wherever they are.
        if (mb_strtolower($location) === 'remote') {
            $query->where('work_mode', WorkMode::Remote->value);

            return;
        }

        $like = '%'.addcslashes($location, '%_\\').'%';
        $query->where(fn (Builder $q) => $q->where('location_city', 'like', $like)->orWhere('location_state', 'like', $like));
    }

    private function applyEnumFilters(Builder $query, array $filters): void
    {
        foreach (['employment_type', 'work_mode', 'experience_level'] as $field) {
            if (! empty($filters[$field])) {
                $query->whereIn($field, $filters[$field]);
            }
        }

        if (! empty($filters['industry'])) {
            $query->whereHas('industry', fn (Builder $q) => $q->whereIn('slug', $filters['industry']));
        }
    }

    private function applySalary(Builder $query, array $filters): void
    {
        $min = $filters['salary_min'] ?? null;
        $max = $filters['salary_max'] ?? null;

        if ($min === null && $max === null) {
            return;
        }

        $query->where('salary_currency', $filters['currency'] ?? config('jobportal.default_currency'))
            ->where('salary_visible', true)
            ->where(fn (Builder $q) => $q->whereNotNull('salary_min_annual')->orWhereNotNull('salary_max_annual'));

        // Overlap: the job's top must reach the filter's bottom, and the job's
        // bottom must not exceed the filter's top. A one-sided job range uses
        // its single figure for both ends.
        if ($min !== null) {
            $query->whereRaw('COALESCE(salary_max_annual, salary_min_annual) >= ?', [(int) $min]);
        }
        if ($max !== null) {
            $query->whereRaw('COALESCE(salary_min_annual, salary_max_annual) <= ?', [(int) $max]);
        }
    }

    private function applySort(Builder $query, ?string $sort, ?string $fullTextKeywords): void
    {
        if ($sort === 'salary') {
            // Hidden salaries sort last, so their position reveals nothing.
            $query->orderByRaw('CASE WHEN salary_visible THEN COALESCE(salary_max_annual, salary_min_annual) END IS NULL')
                ->orderByRaw('CASE WHEN salary_visible THEN COALESCE(salary_max_annual, salary_min_annual) END DESC');
        } elseif (($sort === null || $sort === 'relevance') && $fullTextKeywords !== null) {
            $query->orderByRaw('MATCH(title, description_text) AGAINST (?) DESC', [$fullTextKeywords]);
        }

        $query->orderByDesc('published_at')->orderByDesc('id');
    }
}
