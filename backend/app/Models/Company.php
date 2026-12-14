<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\CompanySize;
use Database\Factories\CompanyFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Facades\Storage;

/**
 * @property int $id
 * @property int $user_id
 * @property int|null $industry_id
 * @property string $name
 * @property string $slug
 * @property string|null $website
 * @property string|null $logo_path
 * @property CompanySize|null $size_range
 * @property string|null $description
 * @property string|null $headquarters_city
 * @property string|null $headquarters_state
 * @property string $headquarters_country
 */
class Company extends Model
{
    /** @use HasFactory<CompanyFactory> */
    use HasFactory, SoftDeletes;

    /** Disk for publicly served company logos. */
    public const LOGO_DISK = 'public';

    /** @var list<string> */
    protected $fillable = [
        'industry_id',
        'name',
        'website',
        'size_range',
        'description',
        'headquarters_city',
        'headquarters_state',
        'headquarters_country',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'size_range' => CompanySize::class,
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return BelongsTo<Industry, $this> */
    public function industry(): BelongsTo
    {
        return $this->belongsTo(Industry::class);
    }

    /** @return HasMany<JobListing, $this> */
    public function jobListings(): HasMany
    {
        return $this->hasMany(JobListing::class);
    }

    /**
     * Companies the public may see: the owner isn't suspended. (SoftDeletes
     * already leaves out deleted companies.)
     *
     * @param  Builder<Company>  $query
     */
    public function scopeListed(Builder $query): void
    {
        $query->whereDoesntHave('owner', fn (Builder $owner) => $owner->whereNotNull('suspended_at'));
    }

    public function logoUrl(): ?string
    {
        return $this->logo_path ? Storage::disk(self::LOGO_DISK)->url($this->logo_path) : null;
    }
}
