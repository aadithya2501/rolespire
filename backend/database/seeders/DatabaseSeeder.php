<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;

/**
 * Local development data. Demo accounts all use the password "Password1".
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::factory()->seeker()->create([
            'name' => 'Asha Verma',
            'email' => 'seeker@jobportal.test',
        ]);

        User::factory()->employer()->create([
            'name' => 'Rohan Mehta',
            'email' => 'employer@jobportal.test',
        ]);
    }
}
