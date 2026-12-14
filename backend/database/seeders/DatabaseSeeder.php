<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Local development data. Demo accounts all use the password "Password1".
 * Reference data (industries, skills) is idempotent and also needed in production:
 *   php artisan db:seed --class=IndustrySeeder
 *   php artisan db:seed --class=SkillSeeder
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call([IndustrySeeder::class, SkillSeeder::class]);

        // Demo accounts have a published password: never create them on a live site.
        if (app()->isProduction()) {
            $this->command?->warn('Production: seeded reference data only (no demo accounts, jobs or applications).');

            return;
        }

        // The email goes in both arrays: the factory's random email in `raw()`
        // would otherwise override the lookup value when the user is created.
        foreach ([
            ['seeker@jobportal.test', 'Asha Verma', 'seeker'],
            ['employer@jobportal.test', 'Rohan Mehta', 'employer'],
        ] as [$email, $name, $role]) {
            User::firstOrCreate(['email' => $email], User::factory()->{$role}()->raw([
                'name' => $name,
                'email' => $email,
                'terms_accepted_at' => now(),
                'terms_version' => config('jobportal.policy_version'),
            ]));
        }

        $this->call([DemoJobsSeeder::class, DemoApplicationsSeeder::class]);
    }
}
