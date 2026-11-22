<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Skill;
use App\Support\SkillName;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** GET /skills?q= — autocomplete suggestions, most-used first. */
final class SkillSearchController extends Controller
{
    private const LIMIT = 10;

    public function __invoke(Request $request): JsonResponse
    {
        $term = SkillName::clean((string) $request->query('q', ''));

        if ($term === '') {
            return response()->json(['data' => []]);
        }

        $like = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $term).'%';

        $skills = Skill::query()
            ->where(fn ($query) => $query
                ->where('name', 'like', $like)
                ->orWhere('slug', 'like', SkillName::slug($term).'%'))
            ->withCount('jobListings')
            ->orderByDesc('job_listings_count')
            ->orderBy('name')
            ->limit(self::LIMIT)
            ->pluck('name');

        return response()->json(['data' => $skills]);
    }
}
