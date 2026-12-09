<?php

declare(strict_types=1);

namespace App\Support;

/**
 * Makes user-written text (names, job titles, employer notes) plain text in
 * notification emails. Email lines are Markdown; Blade only escapes HTML, so
 * without this a name like "[Verify](https://evil.example)" becomes a link,
 * and "![x](https://…)" a tracking image.
 */
final class MailText
{
    /**
     * Backslash-escapes the Markdown punctuation. < > & are left alone: the
     * template escapes them as HTML, and "\&lt;" would show up literally.
     */
    public static function plain(?string $text): string
    {
        return addcslashes((string) $text, '\`*_{}[]()#+-.!|~');
    }
}
