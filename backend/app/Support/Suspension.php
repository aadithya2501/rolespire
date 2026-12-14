<?php

declare(strict_types=1);

namespace App\Support;

/** What a suspended account is told (sign-in and any request it still makes). */
final class Suspension
{
    public static function message(): string
    {
        return 'This account is suspended. If you think this is a mistake, write to '
            .config('jobportal.support_email').'.';
    }
}
