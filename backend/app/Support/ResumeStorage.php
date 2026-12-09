<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\Resume;
use App\Rules\ResumeFile;
use Illuminate\Contracts\Filesystem\Filesystem;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Where resume files live and how they are served. Everything is on the
 * private disk under random names; files are only ever returned through
 * download() after the caller has been authorised.
 */
final class ResumeStorage
{
    public static function disk(): Filesystem
    {
        return Storage::disk(Resume::DISK);
    }

    /** Stores an upload under $directory; returns [path, mime]. */
    public static function storeUpload(UploadedFile $file, string $directory): array
    {
        $mime = ResumeFile::detectMime($file);
        $extension = $mime === ResumeFile::PDF ? 'pdf' : 'docx';
        $path = $file->storeAs($directory, Str::uuid().'.'.$extension, Resume::DISK);

        return [$path, $mime];
    }

    /** Copies a stored file to $directory; returns the new path. */
    public static function copy(string $from, string $directory): string
    {
        $extension = pathinfo($from, PATHINFO_EXTENSION);
        $to = $directory.'/'.Str::uuid().'.'.$extension;
        self::disk()->copy($from, $to);

        return $to;
    }

    public static function delete(?string $path): void
    {
        if ($path) {
            self::disk()->delete($path);
        }
    }

    /**
     * Sends the file as a download (never displayed inline), with a filename
     * reduced to safe characters.
     */
    public static function download(string $path, string $originalName, string $mime): StreamedResponse
    {
        abort_unless(self::disk()->exists($path), 404, 'This file is no longer available.');

        $extension = pathinfo($path, PATHINFO_EXTENSION);
        $base = Str::of(pathinfo($originalName, PATHINFO_FILENAME))->ascii()->replaceMatches('/[^A-Za-z0-9._ -]+/', '')->trim()->limit(80, '');
        $filename = ($base->isEmpty() ? 'resume' : (string) $base).'.'.$extension;

        return self::disk()->download($path, $filename, [
            'Content-Type' => $mime,
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }
}
