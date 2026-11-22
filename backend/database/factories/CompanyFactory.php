<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Enums\CompanySize;
use App\Models\Company;
use App\Models\Industry;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<Company>
 */
class CompanyFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        $name = fake()->unique()->company();

        return [
            'user_id' => User::factory()->employer(),
            'industry_id' => Industry::factory(),
            'name' => $name,
            'slug' => Str::slug($name).'-'.Str::lower(Str::random(4)),
            'website' => 'https://'.Str::slug($name).'.example',
            'size_range' => fake()->randomElement(CompanySize::cases()),
            'description' => fake()->paragraph(),
            'headquarters_city' => fake()->city(),
            'headquarters_state' => 'Karnataka',
            'headquarters_country' => 'IN',
        ];
    }
}
