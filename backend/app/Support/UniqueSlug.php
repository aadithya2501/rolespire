<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

/**
 * Generates a URL slug that is unique for a model's `slug` column
 * (including soft-deleted rows), using a short random suffix.
 */
final class UniqueSlug
{
    /**
     * @param  class-string<Model>  $modelClass
     */
    public static function for(string $modelClass, string $source, bool $alwaysSuffix = false): string
    {
        $base = Str::limit(Str::slug($source), 150, '') ?: 'item';
        $candidate = $alwaysSuffix ? self::suffixed($base) : $base;

        while (self::exists($modelClass, $candidate)) {
            $candidate = self::suffixed($base);
        }

        return $candidate;
    }

    private static function suffixed(string $base): string
    {
        return $base.'-'.Str::lower(Str::random(6));
    }

    /** @param class-string<Model> $modelClass */
    private static function exists(string $modelClass, string $slug): bool
    {
        $query = $modelClass::query();

        if (method_exists($modelClass, 'withTrashed')) {
            $query = $modelClass::withTrashed();
        }

        return $query->where('slug', $slug)->exists();
    }
}
