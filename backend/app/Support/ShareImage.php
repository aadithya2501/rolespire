<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\JobListing;
use GdImage;
use RuntimeException;

/**
 * The 1200 × 630 picture chat apps and social sites show for a shared job link
 * (spec 6.7): company, title, pay, place and type, and the Rolespire mark. Drawn
 * with GD once per version of what it shows, then served from disk.
 */
final class ShareImage
{
    public const WIDTH = 1200;

    public const HEIGHT = 630;

    /** Bump when the picture's layout changes, so every job gets a new picture and URL. */
    private const DESIGN = 1;

    /** Drawn at twice the size and scaled down, for smooth edges. */
    private const SCALE = 2;

    private const PAPER = 0xFAF9F6;

    private const INK = 0x14161B;

    private const MUTED = 0x4A4F59;

    private const PEACOCK = 0x0B6B6F;

    private const MARIGOLD = 0xF5B301;

    private const TILE = 0xEFECE6;

    /**
     * Characters the picture can draw properly: Latin text, common punctuation and the € and ₹
     * signs. GD has no text shaping, so Indian and Arabic scripts would come out malformed (and
     * CJK as boxes); jobs that need them get no picture and their preview uses the company logo.
     */
    private const DRAWABLE = '/^[\x{0020}-\x{007E}\x{00A0}-\x{00FF}\x{2000}-\x{206F}\x{20AC}\x{20B9}\x{2122}]*$/u';

    /** Whether everything the picture would show can be drawn properly. */
    public static function supports(JobListing $job): bool
    {
        foreach ([$job->title, $job->company->name, PayText::forJob($job) ?? '', JobShare::details($job)] as $text) {
            if (preg_match(self::DRAWABLE, $text) !== 1) {
                return false;
            }
        }

        return true;
    }

    /** Changes whenever the picture would look different. */
    public static function version(JobListing $job): string
    {
        $shown = [self::DESIGN, $job->title, $job->company->name, PayText::forJob($job), JobShare::details($job)];

        return substr(sha1((string) json_encode($shown)), 0, 8);
    }

    public static function url(JobListing $job): string
    {
        return PageMeta::absoluteUrl("jobs/{$job->slug}/share.png").'?v='.self::version($job);
    }

    /** Path of the job's picture on disk, drawing it first if needed (older versions are removed). */
    public static function file(JobListing $job): string
    {
        $dir = rtrim((string) config('spa.share_image_path'), '/\\');
        $path = "{$dir}/job-{$job->id}-".self::version($job).'.png';

        if (! is_file($path)) {
            if (! is_dir($dir) && ! mkdir($dir, 0775, true) && ! is_dir($dir)) {
                throw new RuntimeException("Cannot create {$dir}");
            }
            foreach (glob("{$dir}/job-{$job->id}-*.png") ?: [] as $old) {
                @unlink($old);
            }
            // Written aside and renamed, so a second request never reads half a file.
            $temporary = $path.'.'.bin2hex(random_bytes(4)).'.tmp';
            file_put_contents($temporary, self::draw($job));
            rename($temporary, $path);
        }

        return $path;
    }

    private static function draw(JobListing $job): string
    {
        $s = self::SCALE;
        $image = imagecreatetruecolor(self::WIDTH * $s, self::HEIGHT * $s);
        imagefilledrectangle($image, 0, 0, self::WIDTH * $s, self::HEIGHT * $s, self::PAPER);
        imagefilledrectangle($image, 0, 0, 26 * $s - 1, self::HEIGHT * $s, self::MARIGOLD);

        $left = 108 * $s;
        $right = (self::WIDTH - 84) * $s;
        $width = $right - $left;

        // Company: its initial on a tile, then the name.
        $top = 76 * $s;
        $tile = 76 * $s;
        self::roundedRect($image, $left, $top, $left + $tile, $top + $tile, 17 * $s, self::TILE);
        $initial = mb_strtoupper(mb_substr(trim($job->company->name), 0, 1));
        self::centered($image, $initial, 40 * $s, '800', self::INK, $left + intdiv($tile, 2), $top + intdiv($tile, 2));
        $nameX = $left + $tile + 24 * $s;
        self::text($image, self::fit($job->company->name, 38 * $s, '400', $right - $nameX), 38 * $s, '400', self::MUTED, $nameX, $top + intdiv($tile, 2) + 13 * $s);

        // Title: up to two lines, smaller for long titles.
        $titleTop = $top + $tile + 46 * $s;
        foreach ([84, 72, 62] as $size) {
            $lines = self::wrap($job->title, $size * $s, '800', $width);
            if (count($lines) <= 2 || $size === 62) {
                break;
            }
        }
        $lines = array_slice($lines, 0, 2);
        if (count(self::wrap($job->title, $size * $s, '800', $width)) > 2) {
            $lines[1] = self::fit(rtrim($lines[1], ' ,;:–-').'…', $size * $s, '800', $width);
        }
        $lineHeight = (int) round($size * 1.08 * $s);
        $baseline = $titleTop + (int) round($size * 0.82 * $s);
        foreach ($lines as $i => $line) {
            self::text($image, $line, $size * $s, '800', self::INK, $left, $baseline + $i * $lineHeight);
        }

        // Pay: the figure in peacock, its period in words after it.
        $payBaseline = $baseline + (count($lines) - 1) * $lineHeight + 96 * $s;
        $pay = PayText::forJob($job);
        if ($pay === null) {
            self::text($image, 'Pay not shown', 52 * $s, '400', self::MUTED, $left, $payBaseline);
        } else {
            [$figure, $unit] = preg_match('/^(.*) (a year|a month|an hour)$/u', $pay, $m) === 1 ? [$m[1], $m[2]] : [$pay, null];
            $figure = self::fit($figure, 68 * $s, '800', $width);
            self::text($image, $figure, 68 * $s, '800', self::PEACOCK, $left, $payBaseline);
            if ($unit !== null) {
                self::text($image, $unit, 34 * $s, '400', self::MUTED, $left + self::width($figure, 68 * $s, '800') + 16 * $s, $payBaseline);
            }
        }

        // Footer: place and type on the left, the Rolespire mark on the right.
        $footer = (self::HEIGHT - 72) * $s;
        $markSize = 60 * $s;
        $brand = 'Rolespire';
        $brandWidth = self::width($brand, 40 * $s, '800');
        $markLeft = $right - $brandWidth - 16 * $s - $markSize;
        self::roundedRect($image, $markLeft, $footer - 46 * $s, $markLeft + $markSize, $footer - 46 * $s + $markSize, 14 * $s, self::MARIGOLD);
        self::centered($image, 'R', 34 * $s, '800', self::INK, $markLeft + intdiv($markSize, 2), $footer - 46 * $s + intdiv($markSize, 2));
        self::text($image, $brand, 40 * $s, '800', self::INK, $right - $brandWidth, $footer);
        $details = JobShare::details($job);
        if ($details !== '') {
            self::text($image, self::fit($details, 36 * $s, '400', $markLeft - $left - 32 * $s), 36 * $s, '400', self::INK, $left, $footer);
        }

        $out = imagecreatetruecolor(self::WIDTH, self::HEIGHT);
        imagecopyresampled($out, $image, 0, 0, 0, 0, self::WIDTH, self::HEIGHT, self::WIDTH * $s, self::HEIGHT * $s);
        ob_start();
        imagepng($out, null, 6);

        return (string) ob_get_clean();
    }

    /** Draws text at a baseline, switching to the Devanagari font for Indian script and ₹. */
    private static function text(GdImage $image, string $text, int $px, string $weight, int $color, int $x, int $y): void
    {
        foreach (self::runs($text, $weight) as [$font, $run]) {
            imagettftext($image, $px * 0.75, 0, $x, $y, $color, $font, $run);
            $x += self::runWidth($run, $px, $font);
        }
    }

    /** Draws text centred on a point (for the letters on tiles). */
    private static function centered(GdImage $image, string $text, int $px, string $weight, int $color, int $cx, int $cy): void
    {
        [$font] = self::runs($text, $weight)[0] ?? [self::font('latin', $weight)];
        $box = imagettfbbox($px * 0.75, 0, $font, $text) ?: [0, 0, 0, 0, 0, 0, 0, 0];
        $x = $cx - intdiv($box[2] - $box[0], 2) - $box[0];
        $y = $cy - intdiv($box[1] + $box[7], 2);
        self::text($image, $text, $px, $weight, $color, $x, $y);
    }

    private static function width(string $text, int $px, string $weight): int
    {
        $total = 0;
        foreach (self::runs($text, $weight) as [$font, $run]) {
            $total += self::runWidth($run, $px, $font);
        }

        return $total;
    }

    private static function runWidth(string $run, int $px, string $font): int
    {
        $box = imagettfbbox($px * 0.75, 0, $font, $run) ?: [0, 0, 0, 0, 0, 0, 0, 0];

        return $box[2] - $box[0];
    }

    /** Shortens text with "…" until it fits. */
    private static function fit(string $text, int $px, string $weight, int $max): string
    {
        if (self::width($text, $px, $weight) <= $max) {
            return $text;
        }
        $chars = mb_str_split(rtrim($text, ' …'));
        while ($chars !== [] && self::width(rtrim(implode('', $chars)).'…', $px, $weight) > $max) {
            array_pop($chars);
        }

        return rtrim(implode('', $chars)).'…';
    }

    /** @return list<string> lines of whole words (a word too long for a line is shortened) */
    private static function wrap(string $text, int $px, string $weight, int $max): array
    {
        $lines = [];
        $line = '';
        foreach (preg_split('/\s+/u', trim($text)) ?: [] as $word) {
            $candidate = $line === '' ? $word : "{$line} {$word}";
            if ($line !== '' && self::width($candidate, $px, $weight) > $max) {
                $lines[] = $line;
                $candidate = $word;
            }
            $line = self::width($candidate, $px, $weight) > $max ? self::fit($candidate, $px, $weight, $max) : $candidate;
        }
        if ($line !== '') {
            $lines[] = $line;
        }

        return $lines;
    }

    /** @return list<array{string, string}> [font file, text] runs */
    private static function runs(string $text, string $weight): array
    {
        $runs = [];
        foreach (mb_str_split($text) as $char) {
            $code = mb_ord($char);
            $script = ($code >= 0x0900 && $code <= 0x097F) || ($code >= 0x1CD0 && $code <= 0x1CFF) || ($code >= 0xA8E0 && $code <= 0xA8FF)
                || in_array($code, [0x20B9, 0x20A8, 0x200C, 0x200D], true) ? 'devanagari' : 'latin';
            $font = self::font($script, $weight);
            $last = array_key_last($runs);
            if ($last !== null && $runs[$last][0] === $font) {
                $runs[$last][1] .= $char;
            } else {
                $runs[] = [$font, $char];
            }
        }

        return $runs;
    }

    private static function font(string $script, string $weight): string
    {
        return resource_path("fonts/Mukta-{$script}-{$weight}.ttf");
    }

    private static function roundedRect(GdImage $image, int $x1, int $y1, int $x2, int $y2, int $radius, int $color): void
    {
        imagefilledrectangle($image, $x1 + $radius, $y1, $x2 - $radius, $y2, $color);
        imagefilledrectangle($image, $x1, $y1 + $radius, $x2, $y2 - $radius, $color);
        foreach ([[$x1 + $radius, $y1 + $radius], [$x2 - $radius, $y1 + $radius], [$x1 + $radius, $y2 - $radius], [$x2 - $radius, $y2 - $radius]] as [$cx, $cy]) {
            imagefilledellipse($image, $cx, $cy, 2 * $radius, 2 * $radius, $color);
        }
    }
}
