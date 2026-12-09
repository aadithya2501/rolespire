<?php

declare(strict_types=1);

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Http\UploadedFile;
use ZipArchive;

/**
 * A resume must be a real PDF or Word (.docx) file of at most 5 MB.
 *
 * The extension alone proves nothing, so the content is checked too:
 * - PDF: detected as application/pdf by its bytes.
 * - DOCX: a ZIP that actually contains a Word document (word/document.xml)
 *   and no macros (vbaProject.bin), since .docm files renamed to .docx can
 *   carry them.
 */
final class ResumeFile implements ValidationRule
{
    public const MAX_KILOBYTES = 5 * 1024;

    public const PDF = 'application/pdf';

    public const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        if (! $value instanceof UploadedFile || ! $value->isValid()) {
            $fail('Upload a PDF or Word (.docx) file.');

            return;
        }

        if ($value->getSize() > self::MAX_KILOBYTES * 1024) {
            $fail('The resume must be 5 MB or smaller.');

            return;
        }

        if (self::detectMime($value) === null) {
            $fail('Upload a PDF or Word (.docx) file. Other formats, including renamed files, are not accepted.');
        }
    }

    /** The resume's real type (PDF or DOCX), or null when it is neither. */
    public static function detectMime(UploadedFile $file): ?string
    {
        $extension = strtolower($file->getClientOriginalExtension());
        $sniffed = (string) (new \finfo(FILEINFO_MIME_TYPE))->file($file->getRealPath());

        if ($extension === 'pdf' && $sniffed === self::PDF) {
            return self::PDF;
        }

        if ($extension === 'docx' && in_array($sniffed, [self::DOCX, 'application/zip', 'application/octet-stream'], true)
            && self::isWordDocument($file->getRealPath())) {
            return self::DOCX;
        }

        return null;
    }

    private static function isWordDocument(string $path): bool
    {
        $zip = new ZipArchive;
        if ($zip->open($path, ZipArchive::RDONLY) !== true) {
            return false;
        }

        $isWord = $zip->locateName('word/document.xml') !== false
            && $zip->locateName('[Content_Types].xml') !== false
            && $zip->locateName('word/vbaProject.bin') === false;
        $zip->close();

        return $isWord;
    }
}
