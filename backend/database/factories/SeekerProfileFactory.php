<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\SeekerProfile;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/** @extends Factory<SeekerProfile> */
class SeekerProfileFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        return [
            'user_id' => User::factory()->seeker(),
            'headline' => 'Frontend engineer',
            'location_city' => 'Bengaluru',
            'location_state' => 'Karnataka',
            'location_country' => 'IN',
            'years_experience' => 5,
        ];
    }
}
