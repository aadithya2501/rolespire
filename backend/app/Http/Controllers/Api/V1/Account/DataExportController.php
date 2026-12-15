<?php

declare(strict_types=1);

namespace App\Http\Controllers\Api\V1\Account;

use App\Actions\Account\ExportPersonalData;
use App\Http\Controllers\Controller;
use App\Support\ResumeStorage;
use Illuminate\Http\Request;
use RuntimeException;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use ZipArchive;

/**
 * GET /account/data — "Download your data": a ZIP with data.json and the
 * person's resumes. Built in a private temp file, deleted once sent.
 */
final class DataExportController extends Controller
{
    public function __invoke(Request $request, ExportPersonalData $export): BinaryFileResponse
    {
        $user = $request->user();
        $path = tempnam(sys_get_temp_dir(), 'rolespire-export-');
        if ($path === false) {
            throw new RuntimeException('Could not create a temporary file for the export.');
        }

        $zip = new ZipArchive;
        $zip->open($path, ZipArchive::OVERWRITE);
        $zip->addFromString('data.json', json_encode(
            $export->data($user),
            JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR,
        ));

        $disk = ResumeStorage::disk();
        foreach ($export->files($user) as $name => $stored) {
            if ($disk->exists($stored)) {
                $zip->addFromString($name, (string) $disk->get($stored));
            }
        }
        $zip->close();

        return response()
            ->download($path, 'rolespire-data-'.now()->format('Y-m-d').'.zip', ['Content-Type' => 'application/zip'])
            ->deleteFileAfterSend();
    }
}
