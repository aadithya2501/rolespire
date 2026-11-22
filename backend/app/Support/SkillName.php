<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Support\Str;

/**
 * Normalises free-text skill names so variants share one canonical record:
 * "React", "reactjs" and "React.js" → slug "react"; "C++" ≠ "C" ≠ "C#".
 */
final class SkillName
{
    public const MAX_LENGTH = 50;

    /** Common spellings mapped to one canonical slug. */
    private const ALIASES = [
        'reactjs' => 'react',
        'react-js' => 'react',
        'react-dot-js' => 'react',
        'nodejs' => 'node-dot-js',
        'node-js' => 'node-dot-js',
        'node' => 'node-dot-js',
        'vuejs' => 'vue-dot-js',
        'vue-js' => 'vue-dot-js',
        'vue' => 'vue-dot-js',
        'nextjs' => 'next-dot-js',
        'next-js' => 'next-dot-js',
        'angularjs' => 'angular',
        'golang' => 'go',
        'js' => 'javascript',
        'ts' => 'typescript',
        'k8s' => 'kubernetes',
        'postgres' => 'postgresql',
        'ml' => 'machine-learning',
    ];

    /** Display form: trimmed, single-spaced, capped in length. */
    public static function clean(string $name): string
    {
        $name = preg_replace('/\s+/u', ' ', trim($name)) ?? '';

        return mb_substr($name, 0, self::MAX_LENGTH);
    }

    public static function slug(string $name): string
    {
        // Keep symbols that distinguish languages before slugging strips them.
        $prepared = str_replace(['+', '#', '.'], [' plus ', ' sharp ', ' dot '], mb_strtolower(self::clean($name)));
        $slug = Str::slug($prepared);

        return self::ALIASES[$slug] ?? $slug;
    }
}
