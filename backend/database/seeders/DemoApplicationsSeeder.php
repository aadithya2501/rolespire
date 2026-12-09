<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Actions\Applications\ChangeApplicationStatus;
use App\Actions\Applications\SubmitApplication;
use App\Actions\Resumes\StoreResume;
use App\Actions\Seekers\SaveSeekerProfile;
use App\Enums\ApplicationStatus;
use App\Models\JobListing;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Http\UploadedFile;

/**
 * Gives the demo job seeker a resume and two applications (one already at
 * the interview stage), created through the real actions.
 */
class DemoApplicationsSeeder extends Seeder
{
    public function run(StoreResume $storeResume, SubmitApplication $submit, ChangeApplicationStatus $change): void
    {
        $seeker = User::where('email', 'seeker@jobportal.test')->first();
        $employer = User::where('email', 'employer@jobportal.test')->first();

        if ($seeker === null || $employer === null) {
            return;
        }

        if (! $seeker->seekerProfile()->exists()) {
            app(SaveSeekerProfile::class)->handle($seeker, [
                'headline' => 'Senior frontend engineer · React, TypeScript',
                'bio' => 'Five years building dashboards and design systems for small businesses.',
                'location_country' => 'IN',
                'location_state' => 'Karnataka',
                'location_city' => 'Bengaluru',
                'years_experience' => 5,
                'desired_employment_type' => 'full_time',
                'desired_salary_currency' => 'INR',
                'desired_salary_min' => 1800000,
                'is_open_to_work' => true,
                'skills' => ['React', 'TypeScript', 'Figma'],
            ]);
        }

        if ($seeker->applications()->exists()) {
            return;
        }

        $resume = $storeResume->handle($seeker, $this->demoPdf(), 'Asha Verma — Frontend');

        $react = JobListing::where('title', 'Senior React Developer')->first();
        $intern = JobListing::where('title', 'Product Design Intern')->first();

        if ($react) {
            $application = $submit->handle($seeker, $react, $resume, null, 'I have spent five years building dashboards for small businesses and would love to lead yours.');
            $change->byEmployer($application, ApplicationStatus::Reviewing, $employer);
            $change->byEmployer($application, ApplicationStatus::Shortlisted, $employer);
            $change->byEmployer($application, ApplicationStatus::Interview, $employer, 'Panel round with the dashboard team. We will email a time.');
        }

        if ($intern) {
            $submit->handle($seeker, $intern, $resume, null, null);
        }
    }

    /** A small, valid one-page PDF. */
    private function demoPdf(): UploadedFile
    {
        $text = 'Asha Verma - Senior Frontend Engineer - Bengaluru';
        $stream = "BT /F1 18 Tf 72 720 Td ({$text}) Tj ET";
        $objects = [
            '<< /Type /Catalog /Pages 2 0 R >>',
            '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
            '<< /Length '.strlen($stream)." >>\nstream\n{$stream}\nendstream",
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        ];

        $pdf = "%PDF-1.4\n";
        $offsets = [];
        foreach ($objects as $i => $body) {
            $offsets[] = strlen($pdf);
            $pdf .= ($i + 1)." 0 obj\n{$body}\nendobj\n";
        }
        $xref = strlen($pdf);
        $pdf .= "xref\n0 ".(count($objects) + 1)."\n0000000000 65535 f \n";
        foreach ($offsets as $offset) {
            $pdf .= sprintf("%010d 00000 n \n", $offset);
        }
        $pdf .= 'trailer << /Size '.(count($objects) + 1)." /Root 1 0 R >>\nstartxref\n{$xref}\n%%EOF\n";

        $path = tempnam(sys_get_temp_dir(), 'resume');
        file_put_contents($path, $pdf);

        return new UploadedFile($path, 'Asha_Verma_Resume.pdf', 'application/pdf', null, true);
    }
}
