<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;

/**
 * "Contains" searches where % and _ in the user's text are literal.
 *
 * Uses "!" as the LIKE escape character: backslash is the default on MySQL
 * but not on SQLite, and writing a backslash escape portably is awkward.
 */
final class Like
{
    public static function contains(string $text): string
    {
        return '%'.str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $text).'%';
    }

    /** Adds "(column LIKE %text%)" with the escape clause; $boolean is 'and' or 'or'. */
    public static function where(Builder $query, string $column, string $text, string $boolean = 'and'): Builder
    {
        return $query->whereRaw("{$query->getModel()->qualifyColumn($column)} like ? escape '!'", [self::contains($text)], $boolean);
    }
}
