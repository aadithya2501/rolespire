<?php

declare(strict_types=1);

namespace App\Http\Controllers;

use App\Http\Controllers\Api\V1\PublicJobController;
use App\Support\ShareImage;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

/** /jobs/{slug}/share.png: the picture link previews show for a job (spec 6.7). */
final class ShareImageController extends Controller
{
    public function job(string $slug): BinaryFileResponse|Response
    {
        $job = PublicJobController::findPublic($slug);

        if ($job === null || ! ShareImage::supports($job)) {
            return response('Not found', 404, ['Content-Type' => 'text/plain; charset=UTF-8']);
        }

        // The URL carries a version (?v=), so a day's caching never shows a stale picture.
        return response()->file(ShareImage::file($job), [
            'Content-Type' => 'image/png',
            'Cache-Control' => 'public, max-age=86400',
        ]);
    }
}
