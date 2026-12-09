<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Enums\JobStatus;
use App\Models\Company;
use App\Models\JobListing;
use App\Support\PageMeta;
use Illuminate\Http\Response;

/** robots.txt and sitemap.xml, generated so they can use the real site URL. */
final class SeoFilesController extends Controller
{
    public function robots(): Response
    {
        $lines = ['User-agent: *'];

        // Rules match by prefix, so "/employer" is listed as "/employer/" plus an
        // exact "/employer$"; a bare "/employer" would also block "/employers".
        foreach (config('spa.noindex_paths') as $path) {
            $lines[] = $path === 'employer'
                ? "Disallow: /employer/\nDisallow: /employer\$"
                : "Disallow: /{$path}";
        }
        $lines[] = 'Disallow: /api/';
        $lines[] = '';
        $lines[] = 'Sitemap: '.PageMeta::absoluteUrl('sitemap.xml');

        return response(implode("\n", $lines)."\n", 200, ['Content-Type' => 'text/plain; charset=UTF-8']);
    }

    public function sitemap(): Response
    {
        $urls = [
            ['loc' => PageMeta::absoluteUrl(''), 'lastmod' => null],
            ['loc' => PageMeta::absoluteUrl('jobs'), 'lastmod' => null],
            ['loc' => PageMeta::absoluteUrl('employers'), 'lastmod' => null],
        ];

        $openJobs = JobListing::query()
            ->whereHas('company')
            ->where('status', JobStatus::Published->value)
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->orderByDesc('published_at')
            ->get(['slug', 'company_id', 'updated_at']);

        foreach ($openJobs as $job) {
            $urls[] = ['loc' => PageMeta::absoluteUrl("jobs/{$job->slug}"), 'lastmod' => $job->updated_at];
        }

        $companies = Company::query()->whereIn('id', $openJobs->pluck('company_id')->unique())->get(['slug', 'updated_at']);
        foreach ($companies as $company) {
            $urls[] = ['loc' => PageMeta::absoluteUrl("companies/{$company->slug}"), 'lastmod' => $company->updated_at];
        }

        $xml = '<?xml version="1.0" encoding="UTF-8"?>'."\n"
            .'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'."\n";
        foreach ($urls as $url) {
            $xml .= '  <url><loc>'.htmlspecialchars($url['loc'], ENT_XML1).'</loc>'
                .($url['lastmod'] ? '<lastmod>'.$url['lastmod']->toDateString().'</lastmod>' : '')
                ."</url>\n";
        }
        $xml .= "</urlset>\n";

        return response($xml, 200, ['Content-Type' => 'application/xml; charset=UTF-8']);
    }
}
