<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\JobStatus;
use App\Http\Controllers\Api\V1\PublicJobController;
use App\Http\Middleware\SecurityHeaders;
use App\Models\Company;
use App\Support\Captcha;
use App\Support\JobPostingSchema;
use App\Support\JobShare;
use App\Support\PageMeta;
use App\Support\ShareImage;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

/**
 * Serves the React app's index.html for page URLs, with head tags for the
 * specific page. The React app still renders everything in the browser;
 * this only makes titles, link previews and Google for Jobs data visible to
 * clients that don't run JavaScript (WhatsApp, LinkedIn, crawlers).
 */
final class SpaController extends Controller
{
    private const DESCRIPTION_LENGTH = 155;

    /** Any page without its own handler. Unknown paths get a real 404 status. */
    public function page(Request $request): Response
    {
        $path = trim($request->path(), '/');
        $segments = $path === '' ? [''] : explode('/', $path);
        $first = $segments[0];

        // /jobs/{slug} and /companies/{slug} have their own handlers, so a
        // deeper or malformed path under them (/jobs/a/b, /jobs/Foo_Bar) is a 404.
        $known = in_array($first, config('spa.known_paths'), true)
            && ! (in_array($first, ['jobs', 'companies'], true) && count($segments) > 1);
        $noindex = in_array($first, config('spa.noindex_paths'), true);

        if (! $known) {
            return $this->render(new PageMeta(
                title: 'Page not found · '.config('app.name'),
                description: 'The page you are looking for does not exist or has moved.',
                url: PageMeta::absoluteUrl($path),
                noindex: true,
            ), 404);
        }

        return $this->render(PageMeta::defaults($path, $noindex));
    }

    /**
     * /sw.js: the built service worker (phase 9 design §4). Served from the root so it may look
     * after every page, never cached so an update reaches people on their next visit, and with
     * its own policy: a worker obeys the policy sent with its script, and needs to reach the site.
     */
    public function serviceWorker(): Response
    {
        $path = config('spa.service_worker_path');

        if (! is_string($path) || ! is_file($path)) {
            return response('Not found', 404, ['Content-Type' => 'text/plain; charset=UTF-8']);
        }

        return response((string) file_get_contents($path), 200, [
            'Content-Type' => 'text/javascript; charset=UTF-8',
            'Cache-Control' => 'no-cache',
            'Content-Security-Policy' => "default-src 'self'",
        ]);
    }

    /** /jobs/{slug}: job title, summary and JobPosting data. */
    public function job(string $slug): Response
    {
        $job = PublicJobController::findPublic($slug);

        if ($job === null) {
            return $this->render(new PageMeta(
                title: 'Job not found · '.config('app.name'),
                description: 'This job does not exist or is no longer listed.',
                url: PageMeta::absoluteUrl("jobs/{$slug}"),
                noindex: true,
            ), 404);
        }

        $isOpen = $job->status === JobStatus::Published && ($job->expires_at === null || $job->expires_at->isFuture());
        $place = $job->location_city ?? ($job->work_mode?->label() ?? '');
        $summary = JobShare::summary($job);
        $lead = $summary !== '' ? "{$summary}. " : '';
        $picture = ShareImage::supports($job);

        return $this->render(new PageMeta(
            title: trim("{$job->title} at {$job->company->name}".($place !== '' ? ", {$place}" : '')).' · '.config('app.name'),
            // Pay first, then place, work mode and type (spec 6.7), then the job's own words.
            description: Str::limit($lead.(preg_replace('/\s+/u', ' ', (string) $job->description_text) ?? ''), self::DESCRIPTION_LENGTH),
            url: PageMeta::absoluteUrl("jobs/{$job->slug}"),
            type: 'article',
            // Closed jobs stay viewable for people who saved the link, but
            // must leave search results and Google for Jobs.
            noindex: ! $isOpen,
            // The drawn picture when it can show this job's text; otherwise the company logo.
            image: $picture ? ShareImage::url($job) : $job->company->logoUrl(),
            structuredData: $isOpen ? JobPostingSchema::for($job) : null,
            imageAlt: $picture ? JobShare::headline($job) : null,
            shareImage: $picture,
        ), preload: [
            // The app's first request on this page: start it with the scripts, not after them.
            // Same URL and credentials as the app's fetch, so the browser hands it the response.
            '<link rel="preload" as="fetch" crossorigin="use-credentials" href="'.e('/api/v1/jobs/'.rawurlencode($job->slug)).'">',
        ]);
    }

    /** /companies/{slug}: company name and description. */
    public function company(string $slug): Response
    {
        $company = Company::query()->where('slug', $slug)->first();

        if ($company === null) {
            return $this->render(new PageMeta(
                title: 'Company not found · '.config('app.name'),
                description: 'This company does not exist or is no longer listed.',
                url: PageMeta::absoluteUrl("companies/{$slug}"),
                noindex: true,
            ), 404);
        }

        return $this->render(new PageMeta(
            title: "Jobs at {$company->name} · ".config('app.name'),
            description: Str::limit($company->description ?: "Open roles at {$company->name}.", self::DESCRIPTION_LENGTH),
            url: PageMeta::absoluteUrl("companies/{$company->slug}"),
            image: $company->logoUrl(),
        ));
    }

    /** @param list<string> $preload extra preload links for this page */
    private function render(PageMeta $meta, int $status = 200, array $preload = []): Response
    {
        $path = config('spa.index_path');

        if (! is_file($path)) {
            return response(
                'The frontend is not built. Run "npm run build" in /frontend, or use the Vite dev server.',
                503,
                ['Content-Type' => 'text/plain; charset=UTF-8'],
            );
        }

        $html = (string) file_get_contents($path);

        // Drop the build's generic head tags; the page-specific set replaces them.
        $html = preg_replace(
            [
                '#\s*<title>.*?</title>#is',
                '#\s*<meta\s+name="description"[^>]*>#i',
                '#\s*<meta\s+property="og:[^"]*"[^>]*>#i',
                '#\s*<meta\s+name="twitter:[^"]*"[^>]*>#i',
            ],
            '',
            $html,
        ) ?? $html;

        // The page's own scripts and inline style get this request's CSP nonce (see
        // SecurityHeaders). Done before the page tags go in, so only the build's are stamped.
        $nonce = app()->bound(SecurityHeaders::NONCE) ? app(SecurityHeaders::NONCE) : null;
        if ($nonce !== null) {
            $html = str_replace(['<script', '<style'], ['<script nonce="'.$nonce.'"', '<style nonce="'.$nonce.'"'], $html);
        }

        // Plain string insertion: preg_replace() would treat "$1" or "\" in job
        // text as backreferences and corrupt titles and the JSON-LD.
        $headEnd = stripos($html, '</head>');
        if ($headEnd !== false) {
            $preloads = implode("\n    ", array_filter([$this->fontPreloads(), ...$preload, $this->captchaTags()]));
            $html = substr_replace($html, '    '.($preloads !== '' ? $preloads."\n    " : '').$meta->toHtml()."\n  ", $headEnd, 0);
        }

        return response($html, $status, ['Content-Type' => 'text/html; charset=UTF-8']);
    }

    /** Tells the app which captcha to show, when one is switched on (phase 9 design §5). */
    private function captchaTags(): string
    {
        if (! Captcha::enabled()) {
            return '';
        }

        return '<meta name="captcha-provider" content="'.e((string) Captcha::provider()).'" />'
            ."\n    ".'<meta name="captcha-site-key" content="'.e(Captcha::siteKey()).'" />';
    }

    /**
     * Preload links for the fonts the first paint uses, found in the build's manifest
     * by name (their file names carry a content hash). Empty without a manifest.
     */
    private function fontPreloads(): string
    {
        $path = config('spa.manifest_path');
        if (! is_string($path) || ! is_file($path)) {
            return '';
        }

        $manifest = json_decode((string) file_get_contents($path), true);
        if (! is_array($manifest)) {
            return '';
        }

        $links = [];
        foreach ($manifest as $entry) {
            $file = is_array($entry) ? ($entry['file'] ?? null) : null;
            if (! is_string($file) || ! str_ends_with($file, '.woff2')) {
                continue;
            }

            foreach (config('spa.preload_fonts') as $prefix) {
                if (str_starts_with(basename($file), $prefix.'-')) {
                    $links[$file] = '<link rel="preload" as="font" type="font/woff2" crossorigin href="'.e(config('spa.base_url').$file).'">';
                }
            }
        }

        return implode("\n    ", $links);
    }
}
