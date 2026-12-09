<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\EmploymentType;
use Database\Factories\SeekerProfileFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * A job seeker's profile (1:1 with the user). Public to nobody: shown only to
 * the seeker and to employers whose jobs they applied to.
 */
class SeekerProfile extends Model
{
    /** @use HasFactory<SeekerProfileFactory> */
    use HasFactory;

    public const MAX_SKILLS = 20;

    /** @var list<string> */
    protected $fillable = [
        'headline', 'bio', 'phone', 'location_city', 'location_state', 'location_country',
        'years_experience', 'desired_employment_type', 'desired_salary_min', 'desired_salary_currency',
        'is_open_to_work', 'linkedin_url', 'portfolio_url',
    ];

    /** @var array<string, mixed> */
    protected $attributes = [
        'location_country' => 'IN',
        'desired_salary_currency' => 'INR',
        'is_open_to_work' => true,
    ];

    protected function casts(): array
    {
        return [
            'desired_employment_type' => EmploymentType::class,
            'years_experience' => 'integer',
            'desired_salary_min' => 'integer',
            'is_open_to_work' => 'boolean',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsToMany<Skill, $this> */
    public function skills(): BelongsToMany
    {
        return $this->belongsToMany(Skill::class)->orderBy('name');
    }
}
