<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Actions\Company\SaveCompanyProfile;
use App\Actions\Jobs\ChangeJobListingStatus;
use App\Actions\Jobs\SaveJobListing;
use App\Enums\CompanySize;
use App\Enums\JobStatus;
use App\Models\Industry;
use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * A demo company and listings for the seeded employer, created through the
 * real actions so the data looks exactly like user-entered data.
 */
class DemoJobsSeeder extends Seeder
{
    public function run(
        SaveCompanyProfile $saveCompany,
        SaveJobListing $saveJob,
        ChangeJobListingStatus $changeStatus,
    ): void {
        $employer = User::where('email', 'employer@jobportal.test')->first();

        if ($employer === null || $employer->company !== null) {
            return;
        }

        $it = Industry::where('slug', 'information-technology-software')->firstOrFail();

        $company = $saveCompany->handle($employer, [
            'name' => 'Kaveri Labs',
            'industry_id' => $it->id,
            'size_range' => CompanySize::Medium->value,
            'website' => 'https://kaveri-labs.example',
            'description' => 'Kaveri Labs builds payments and lending software for small businesses across India.',
            'headquarters_city' => 'Bengaluru',
            'headquarters_state' => 'Karnataka',
            'headquarters_country' => 'IN',
        ]);

        foreach ($this->jobs($it->id) as [$data, $status]) {
            $job = $saveJob->handle($company, $employer, $data);

            if ($status !== JobStatus::Draft) {
                $changeStatus->handle($job, JobStatus::Published, 30);
            }
            if ($status === JobStatus::Closed) {
                $changeStatus->handle($job, JobStatus::Closed);
            }
        }
    }

    /** @return list<array{0: array<string, mixed>, 1: JobStatus}> */
    private function jobs(int $industryId): array
    {
        $description = fn (string $intro, array $tasks, array $needs) => '<p>'.$intro.'</p>'
            .'<h3>What you will do</h3><ul><li>'.implode('</li><li>', $tasks).'</li></ul>'
            .'<h3>What we are looking for</h3><ul><li>'.implode('</li><li>', $needs).'</li></ul>'
            .'<h3>Benefits</h3><ul><li>Health insurance for you and your family</li><li>Learning budget every year</li></ul>';

        $base = ['industry_id' => $industryId, 'location_country' => 'IN', 'salary_currency' => 'INR', 'salary_period' => 'year'];

        return [
            [array_merge($base, [
                'title' => 'Senior React Developer',
                'employment_type' => 'full_time', 'work_mode' => 'hybrid', 'experience_level' => 'senior',
                'location_city' => 'Bengaluru', 'location_state' => 'Karnataka',
                'salary_min' => 1_800_000, 'salary_max' => 2_800_000,
                'skills' => ['React', 'TypeScript', 'GraphQL'],
                'description' => $description(
                    'Join the team building the merchant dashboard used by 40,000 small businesses.',
                    ['Lead front-end architecture for the dashboard', 'Mentor two mid-level engineers', 'Work closely with design on a shared component library'],
                    ['5+ years of professional React experience', 'Strong TypeScript and testing habits', 'Care for accessibility and performance'],
                ),
            ]), JobStatus::Published],
            [array_merge($base, [
                'title' => 'Laravel Backend Engineer',
                'employment_type' => 'full_time', 'work_mode' => 'remote', 'experience_level' => 'mid',
                'salary_min' => 1_200_000, 'salary_max' => 1_800_000,
                'skills' => ['PHP', 'Laravel', 'MySQL', 'Redis'],
                'description' => $description(
                    'Help us scale the lending APIs that process thousands of loan applications every day.',
                    ['Design and build REST APIs', 'Improve query performance on large MySQL tables', 'Own features from design to production'],
                    ['3+ years with PHP and Laravel', 'Solid SQL fundamentals', 'Comfortable working remotely across time zones'],
                ),
            ]), JobStatus::Published],
            [array_merge($base, [
                'title' => 'Product Design Intern',
                'employment_type' => 'internship', 'work_mode' => 'onsite', 'experience_level' => 'entry',
                'location_city' => 'Pune', 'location_state' => 'Maharashtra',
                'salary_period' => 'month', 'salary_min' => 25_000, 'salary_max' => 35_000,
                'skills' => ['Figma', 'UI Design', 'UX Research'],
                'description' => $description(
                    'A six-month internship with our design team, working on real features from day one.',
                    ['Design flows for our mobile app', 'Run usability sessions with merchants', 'Contribute to the design system'],
                    ['A portfolio showing your process', 'Working knowledge of Figma', 'Curiosity about how small businesses work'],
                ),
            ]), JobStatus::Published],
            [[
                'title' => 'Data Analyst (Dubai office)',
                'industry_id' => $industryId,
                'employment_type' => 'full_time', 'work_mode' => 'onsite', 'experience_level' => 'mid',
                'location_city' => 'Dubai', 'location_country' => 'AE',
                'salary_currency' => 'AED', 'salary_period' => 'month', 'salary_min' => 14_000, 'salary_max' => 18_000,
                'skills' => ['SQL', 'Power BI', 'Python'],
                'description' => $description(
                    'Our Gulf expansion team needs an analyst to turn transaction data into decisions.',
                    ['Build dashboards for the regional leadership team', 'Analyse merchant growth and churn', 'Partner with finance on forecasting'],
                    ['3+ years in an analytics role', 'Strong SQL and a BI tool such as Power BI', 'Clear written communication'],
                ),
            ], JobStatus::Published],
            [array_merge($base, [
                'title' => 'DevOps Engineer',
                'employment_type' => 'contract', 'work_mode' => 'hybrid', 'experience_level' => 'senior',
                'location_city' => 'Hyderabad', 'location_state' => 'Telangana',
                'salary_min' => 2_000_000, 'salary_max' => 3_000_000,
                'skills' => ['AWS', 'Kubernetes', 'Terraform'],
                'description' => $description(
                    'A 12-month contract to move our platform to Kubernetes with zero downtime.',
                    ['Plan and run the migration to EKS', 'Codify infrastructure with Terraform', 'Set up observability and on-call runbooks'],
                    ['Hands-on Kubernetes in production', 'Strong AWS networking knowledge', 'Experience with large migrations'],
                ),
            ]), JobStatus::Closed],
            [array_merge($base, [
                'title' => 'Customer Success Manager',
                'employment_type' => 'full_time', 'work_mode' => 'onsite', 'experience_level' => 'mid',
                'location_city' => 'Kochi', 'location_state' => 'Kerala',
                'salary_visible' => false,
                'skills' => ['Customer Support', 'Communication', 'Hindi'],
                'description' => null,
            ]), JobStatus::Draft],
        ];
    }
}
