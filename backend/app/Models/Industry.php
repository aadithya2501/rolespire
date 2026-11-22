<?php

declare(strict_types=1);

namespace App\Models;

use Database\Factories\IndustryFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $name
 * @property string $slug
 */
class Industry extends Model
{
    /** @use HasFactory<IndustryFactory> */
    use HasFactory;

    /** @var list<string> */
    protected $fillable = ['name', 'slug'];

    /** @return HasMany<JobListing, $this> */
    public function jobListings(): HasMany
    {
        return $this->hasMany(JobListing::class);
    }
}
