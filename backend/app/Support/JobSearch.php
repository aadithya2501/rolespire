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
 * - Keywords use MySQL FULLTEXT (title + description) plus phrase matching;
 *   see applyKeywords(). Other databases (the SQLite test suite) use the
 *   phrase matching only.
 * - Salary sort ranks the chosen currency first (amounts aren't converted).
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
        $this->applyPayShown($query, $filters);
        $this->applySort(
            $query,
            $filters['sort'] ?? null,
            $usesFullText ? $keywords : null,
            $filters['currency'] ?? config('jobportal.default_currency'),
        );

        return $query;
    }

    /**
     * Keyword matching. FULLTEXT is used only when at least one word is long
     * enough for InnoDB's index (it drops words under 3 characters, splits on
     * "+", "/" and ".", and ignores stopwords like "the"). Every query also
     * matches the exact phrase in titles, descriptions and company names, and
     * multi-word queries match titles containing every word, so "C++",
     * "UI UX" and "The Analyst" still find what people expect.
     *
     * @return bool true when MySQL FULLTEXT relevance is available for sorting
     */
    private function applyKeywords(Builder $query, string $keywords): bool
    {
        $words = preg_split('/[^\p{L}\p{N}]+/u', $keywords, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $hasIndexableWord = collect($words)->contains(fn (string $word) => mb_strlen($word) >= self::MIN_FULLTEXT_LENGTH);

        $useFullText = $hasIndexableWord && in_array(DB::getDriverName(), ['mysql', 'mariadb'], true);
        $query->where(function (Builder $q) use ($useFullText, $keywords, $words): void {
            if ($useFullText) {
                $q->whereFullText(['title', 'description_text'], $keywords);
            }

            Like::where($q, 'title', $keywords, 'or');
            Like::where($q, 'description_text', $keywords, 'or');
            // Company names aren't in the index; match them too ("kaveri").
            $q->orWhereHas('company', fn (Builder $c) => Like::where($c, 'name', $keywords));

            if (count($words) > 1) {
                $q->orWhere(function (Builder $all) use ($words): void {
                    foreach ($words as $word) {
                        Like::where($all, 'title', $word);
                    }
                });
            }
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

        $query->where(fn (Builder $q) => Like::where(Like::where($q, 'location_city', $location), 'location_state', $location, 'or'));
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

    /**
     * "Pay shown only": jobs whose employer shows an amount. A job with the
     * visible flag but no figures doesn't count; people want a number.
     */
    private function applyPayShown(Builder $query, array $filters): void
    {
        if (! filter_var($filters['pay_shown'] ?? false, FILTER_VALIDATE_BOOLEAN)) {
            return;
        }

        $query->where('salary_visible', true)
            ->where(fn (Builder $q) => $q->whereNotNull('salary_min')->orWhereNotNull('salary_max'));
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

    private function applySort(Builder $query, ?string $sort, ?string $fullTextKeywords, string $currency): void
    {
        if ($sort === 'salary') {
            // Amounts are only comparable within one currency (no FX conversion),
            // so the chosen currency ranks first, highest pay first. Hidden
            // salaries sort last, so their position reveals nothing.
            $query->orderByRaw('CASE WHEN salary_currency = ? THEN 0 ELSE 1 END', [$currency])
                ->orderByRaw('CASE WHEN salary_visible THEN COALESCE(salary_max_annual, salary_min_annual) END IS NULL')
                ->orderByRaw('CASE WHEN salary_visible THEN COALESCE(salary_max_annual, salary_min_annual) END DESC');
        } elseif (($sort === null || $sort === 'relevance') && $fullTextKeywords !== null) {
            $query->orderByRaw('MATCH(title, description_text) AGAINST (?) DESC', [$fullTextKeywords]);
        }

        $query->orderByDesc('published_at')->orderByDesc('id');
    }
}
