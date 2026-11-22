<?php

declare(strict_types=1);

namespace Database\Factories;

use App\Models\Skill;
use App\Support\SkillName;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Skill>
 */
class SkillFactory extends Factory
{
    /** @return array<string, mixed> */
    public function definition(): array
    {
        $name = ucfirst(fake()->unique()->word());

        return ['name' => $name, 'slug' => SkillName::slug($name)];
    }
}
