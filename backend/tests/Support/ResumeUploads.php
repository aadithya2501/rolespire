<?php

declare(strict_types=1);

namespace Tests\Support;

use Illuminate\Http\UploadedFile;
use ZipArchive;

/** Real and fake resume files for upload tests. */
final class ResumeUploads
{
    public static function pdf(string $name = 'Asha_Verma.pdf', int $padBytes = 0): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, "%PDF-1.4\n1 0 obj<<>>endobj\n".str_repeat(' ', $padBytes)."%%EOF\n");
    }

    public static function docx(string $name = 'Asha_Verma.docx', bool $withDocument = true, bool $withMacros = false): UploadedFile
    {
        $path = tempnam(sys_get_temp_dir(), 'docx');
        $zip = new ZipArchive;
        $zip->open($path, ZipArchive::OVERWRITE);
        $zip->addFromString('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>');
        if ($withDocument) {
            $zip->addFromString('word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"/>');
        }
        if ($withMacros) {
            $zip->addFromString('word/vbaProject.bin', 'macro');
        }
        $zip->close();

        return new UploadedFile($path, $name, null, null, true);
    }

    /** A Windows executable renamed to look like a PDF. */
    public static function renamedExecutable(): UploadedFile
    {
        return UploadedFile::fake()->createWithContent('resume.pdf', "MZ\x90\x00\x03\x00\x00\x00".str_repeat("\x00", 64));
    }
}
