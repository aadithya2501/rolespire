<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Company;
use App\Models\JobListing;
use App\Models\Skill;
use App\Support\Like;
use App\Support\SkillName;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * GET /search-suggestions?q=&field=what|where — suggestions while typing in the job
 * search boxes (phase 9 design §3). Only public data: open jobs, their companies and
 * cities, and vetted skill names.
 */
final class SearchSuggestionsController extends Controller
{
    private const MIN_LENGTH = 2;

    private const TITLES = 4;

    private const SKILLS = 3;

    private const COMPANIES = 2;

    private const PLACES = 6;

    public function __invoke(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'q' => ['nullable', 'string', 'max:60'],
            'field' => ['nullable', 'in:what,where'],
        ]);
        $term = trim((string) ($validated['q'] ?? ''));

        if (mb_strlen($term) < self::MIN_LENGTH) {
            return response()->json(['data' => []]);
        }

        $suggestions = ($validated['field'] ?? 'what') === 'where' ? $this->places($term) : $this->what($term);

        return response()->json(['data' => $this->unique($suggestions)]);
    }

    /** @return list<array{kind: string, label: string}> */
    private function what(string $term): array
    {
        $titles = Like::where(JobListing::query()->open(), 'title', $term)
            ->selectRaw('title, count(*) as jobs')
            ->groupBy('title')
            ->orderByDesc('jobs')
            ->orderBy('title')
            ->limit(self::TITLES)
            ->pluck('title');

        // Skills open jobs use (choosing one should find something), most open jobs first.
        $skills = Skill::query()
            ->where(fn ($query) => Like::where(Like::where($query, 'name', $term, 'and', prefix: true), 'slug', SkillName::slug($term), 'or', prefix: true))
            ->whereHas('jobListings', fn ($query) => $query->open())
            ->withCount(['jobListings as open_jobs' => fn ($query) => $query->open()])
            ->orderByDesc('open_jobs')
            ->orderBy('name')
            ->limit(self::SKILLS)
            ->pluck('name');

        $companies = Like::where(Company::query(), 'name', $term)
            ->whereHas('jobListings', fn ($query) => $query->open())
            ->orderBy('name')
            ->limit(self::COMPANIES)
            ->pluck('name');

        return [
            ...$titles->map(fn (string $label) => ['kind' => 'title', 'label' => $label]),
            ...$skills->map(fn (string $label) => ['kind' => 'skill', 'label' => $label]),
            ...$companies->map(fn (string $label) => ['kind' => 'company', 'label' => $label]),
        ];
    }

    /** @return list<array{kind: string, label: string}> */
    private function places(string $term): array
    {
        $cities = Like::where(JobListing::query()->open()->whereNotNull('location_city'), 'location_city', $term, prefix: true)
            ->selectRaw('location_city, count(*) as jobs')
            ->groupBy('location_city')
            ->orderByDesc('jobs')
            ->orderBy('location_city')
            ->limit(self::PLACES)
            ->pluck('location_city')
            ->map(fn (string $label) => ['kind' => 'place', 'label' => $label])
            ->all();

        if (str_starts_with('remote', mb_strtolower($term))) {
            $cities[] = ['kind' => 'place', 'label' => 'Remote'];
        }

        return $cities;
    }

    /**
     * The same words once, whichever kind came first.
     *
     * @param  list<array{kind: string, label: string}>  $suggestions
     * @return list<array{kind: string, label: string}>
     */
    private function unique(array $suggestions): array
    {
        $seen = [];

        return array_values(array_filter($suggestions, function (array $item) use (&$seen): bool {
            $key = mb_strtolower($item['label']);
            if (isset($seen[$key])) {
                return false;
            }

            return $seen[$key] = true;
        }));
    }
}
