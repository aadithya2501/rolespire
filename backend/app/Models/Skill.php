<?php

declare(strict_types=1);

namespace App\Models;

use Database\Factories\SkillFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

/**
 * @property int $id
 * @property string $name
 * @property string $slug
 */
class Skill extends Model
{
    /** @use HasFactory<SkillFactory> */
    use HasFactory;

    /** @var list<string> */
    protected $fillable = ['name', 'slug', 'is_curated'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return ['is_curated' => 'boolean'];
    }

    /** @return BelongsToMany<JobListing, $this> */
    public function jobListings(): BelongsToMany
    {
        return $this->belongsToMany(JobListing::class);
    }
}
