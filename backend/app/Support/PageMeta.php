<?php

declare(strict_types=1);

namespace App\Support;

/**
 * Head tags for one server-rendered page shell: title, description, canonical
 * URL, Open Graph, robots and optional JSON-LD structured data.
 */
final class PageMeta
{
    /**
     * @param  array<string, mixed>|null  $structuredData  JSON-LD object
     */
    public function __construct(
        public readonly string $title,
        public readonly string $description,
        public readonly string $url,
        public readonly string $type = 'website',
        public readonly bool $noindex = false,
        public readonly ?string $image = null,
        public readonly ?array $structuredData = null,
        public readonly ?string $imageAlt = null,
        // A 1200 × 630 picture made for sharing (see ShareImage): size tags and a large card.
        public readonly bool $shareImage = false,
    ) {}

    public static function defaults(string $path, bool $noindex = false): self
    {
        $name = (string) config('app.name');
        $page = config("spa.pages.{$path}");

        return new self(
            title: $page ? "{$page['title']} · {$name}" : "{$name} · Jobs that fit your life",
            description: $page['description'] ?? 'Search jobs across India and worldwide by city, salary and work mode, or post a job for free.',
            url: self::absoluteUrl($path),
            noindex: $noindex,
        );
    }

    public static function absoluteUrl(string $path): string
    {
        return rtrim((string) config('app.url'), '/').'/'.ltrim($path, '/');
    }

    /** The tags, escaped and ready to place inside <head>. */
    public function toHtml(): string
    {
        $e = static fn (string $value): string => htmlspecialchars($value, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $siteName = (string) config('app.name');

        $tags = [
            "<title>{$e($this->title)}</title>",
            "<meta name=\"description\" content=\"{$e($this->description)}\" />",
            "<link rel=\"canonical\" href=\"{$e($this->url)}\" />",
            "<meta property=\"og:site_name\" content=\"{$e($siteName)}\" />",
            "<meta property=\"og:type\" content=\"{$e($this->type)}\" />",
            "<meta property=\"og:title\" content=\"{$e($this->title)}\" />",
            "<meta property=\"og:description\" content=\"{$e($this->description)}\" />",
            "<meta property=\"og:url\" content=\"{$e($this->url)}\" />",
            '<meta property="og:locale" content="en_IN" />',
            '<meta name="twitter:card" content="'.($this->image && $this->shareImage ? 'summary_large_image' : 'summary').'" />',
        ];

        if ($this->image) {
            $tags[] = "<meta property=\"og:image\" content=\"{$e($this->image)}\" />";
            if ($this->shareImage) {
                $tags[] = '<meta property="og:image:width" content="'.ShareImage::WIDTH.'" />';
                $tags[] = '<meta property="og:image:height" content="'.ShareImage::HEIGHT.'" />';
                $tags[] = '<meta property="og:image:type" content="image/png" />';
            }
            if ($this->imageAlt) {
                $tags[] = "<meta property=\"og:image:alt\" content=\"{$e($this->imageAlt)}\" />";
            }
        }

        if ($this->noindex) {
            $tags[] = '<meta name="robots" content="noindex" />';
        }

        if ($this->structuredData !== null) {
            // JSON_HEX_TAG escapes "<" and ">", so text can't close the script tag.
            $json = json_encode($this->structuredData, JSON_HEX_TAG | JSON_HEX_AMP | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
            $tags[] = "<script type=\"application/ld+json\">{$json}</script>";
        }

        return implode("\n    ", $tags);
    }
}
