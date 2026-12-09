<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\Relation;

/**
 * "Contains" searches where % and _ in the user's text are literal.
 *
 * Uses "!" as the LIKE escape character: backslash is the default on MySQL
 * but not on SQLite, and writing a backslash escape portably is awkward.
 */
final class Like
{
    public static function escape(string $text): string
    {
        return str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $text);
    }

    public static function contains(string $text): string
    {
        return '%'.self::escape($text).'%';
    }

    /**
     * Adds "(column LIKE %text%)" — or "text%" with $prefix — with the escape
     * clause; $boolean is 'and' or 'or'.
     *
     * @template TQuery of Builder|Relation
     *
     * @param  TQuery  $query
     * @return TQuery
     */
    public static function where(Builder|Relation $query, string $column, string $text, string $boolean = 'and', bool $prefix = false): Builder|Relation
    {
        // Wrapped by the grammar, so quoting and any table prefix are applied.
        $column = $query->getQuery()->getGrammar()->wrap($query->getModel()->qualifyColumn($column));
        $pattern = $prefix ? self::escape($text).'%' : self::contains($text);
        $query->whereRaw("{$column} like ? escape '!'", [$pattern], $boolean);

        return $query;
    }
}
