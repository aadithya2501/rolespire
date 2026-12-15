<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\EmploymentType;
use App\Enums\ExperienceLevel;
use App\Enums\JobStatus;
use App\Enums\ListingModeration;
use App\Enums\SalaryPeriod;
use App\Enums\WorkMode;
use Database\Factories\JobListingFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $company_id
 * @property int $posted_by
 * @property int|null $industry_id
 * @property string $title
 * @property string $slug
 * @property string|null $description_html
 * @property string|null $description_text
 * @property EmploymentType|null $employment_type
 * @property WorkMode|null $work_mode
 * @property ExperienceLevel|null $experience_level
 * @property string|null $location_city
 * @property string|null $location_state
 * @property string $location_country
 * @property string $salary_currency
 * @property SalaryPeriod $salary_period
 * @property int|null $salary_min
 * @property int|null $salary_max
 * @property int|null $salary_min_annual
 * @property int|null $salary_max_annual
 * @property bool $salary_visible
 * @property JobStatus $status
 * @property ListingModeration|null $moderation
 * @property Carbon|null $moderated_at
 * @property string|null $moderation_reason
 * @property Carbon|null $published_at
 * @property Carbon|null $expires_at
 * @property Carbon|null $archived_at
 * @property int $applications_count
 */
class JobListing extends Model
{
    /** @use HasFactory<JobListingFactory> */
    use HasFactory, SoftDeletes;

    /**
     * Only employer-editable content is fillable. Ownership, slug, status,
     * dates, normalised salary and description columns are set by actions.
     *
     * @var list<string>
     */
    protected $fillable = [
        'industry_id',
        'title',
        'employment_type',
        'work_mode',
        'experience_level',
        'location_city',
        'location_state',
        'location_country',
        'salary_currency',
        'salary_period',
        'salary_min',
        'salary_max',
        'salary_visible',
    ];

    /** Minimum plain-text description length required to publish. */
    public const MIN_DESCRIPTION_LENGTH = 100;

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'employment_type' => EmploymentType::class,
            'work_mode' => WorkMode::class,
            'experience_level' => ExperienceLevel::class,
            'salary_period' => SalaryPeriod::class,
            'status' => JobStatus::class,
            'moderation' => ListingModeration::class,
            'moderated_at' => 'datetime',
            'salary_min' => 'integer',
            'salary_max' => 'integer',
            'salary_min_annual' => 'integer',
            'salary_max_annual' => 'integer',
            'salary_visible' => 'boolean',
            'published_at' => 'datetime',
            'expires_at' => 'datetime',
            'archived_at' => 'datetime',
            'applications_count' => 'integer',
        ];
    }

    /** @return BelongsTo<Company, $this> */
    public function company(): BelongsTo
    {
        return $this->belongsTo(Company::class);
    }

    /** @return BelongsTo<User, $this> */
    public function poster(): BelongsTo
    {
        return $this->belongsTo(User::class, 'posted_by');
    }

    /** @return BelongsTo<Industry, $this> */
    public function industry(): BelongsTo
    {
        return $this->belongsTo(Industry::class);
    }

    /** @return HasMany<Application, $this> */
    public function applications(): HasMany
    {
        return $this->hasMany(Application::class);
    }

    /** @return HasMany<JobReport, $this> */
    public function reports(): HasMany
    {
        return $this->hasMany(JobReport::class);
    }

    /**
     * Accepting applications: published, not expired, and nothing hides it.
     * The same rule as scopeOpen, for one listing.
     */
    public function isOpen(): bool
    {
        return $this->status === JobStatus::Published
            && ($this->expires_at === null || $this->expires_at->isFuture())
            && $this->isUnhidden();
    }

    /** Anyone may view it (published or closed) and nothing hides it. Same rule as scopeViewable. */
    public function isViewable(): bool
    {
        return in_array($this->status, [JobStatus::Published, JobStatus::Closed], true)
            && $this->isUnhidden();
    }

    /** Not held or removed by Rolespire, company active, its owner not suspended. */
    private function isUnhidden(): bool
    {
        $company = $this->company;

        return $this->moderation === null
            && $company !== null
            && ! $company->trashed()
            && ! ($company->owner?->isSuspended() ?? false);
    }

    /** @return BelongsToMany<Skill, $this> */
    public function skills(): BelongsToMany
    {
        return $this->belongsToMany(Skill::class)->orderBy('name');
    }

    /**
     * Why the employer can't edit or move this listing right now, or null if they can.
     * Held: wait for Rolespire. Removed: only archiving is left (checked by the caller).
     */
    public function moderationLock(): ?string
    {
        return match ($this->moderation) {
            ListingModeration::Held => 'This listing is under review. You can’t change it until Rolespire has checked it.',
            ListingModeration::Removed => 'Rolespire removed this listing. It can’t be edited or republished.',
            null => null,
        };
    }

    /**
     * Where the employer may move this listing: its status rules, narrowed by
     * moderation (held: nowhere; removed: archive only).
     *
     * @return list<JobStatus>
     */
    public function allowedTransitions(): array
    {
        $allowed = $this->status->allowedTransitions();

        return match ($this->moderation) {
            ListingModeration::Held => [],
            ListingModeration::Removed => in_array(JobStatus::Archived, $allowed, true) ? [JobStatus::Archived] : [],
            null => $allowed,
        };
    }

    /**
     * Not removed by Rolespire: its applicants stay with the employer. (Held
     * listings keep them; nothing has been decided yet.)
     *
     * @param  Builder<JobListing>  $query
     */
    public function scopeNotRemoved(Builder $query): void
    {
        $query->where(fn (Builder $q) => $q->whereNull('moderation')->orWhere('moderation', '!=', ListingModeration::Removed->value));
    }

    /**
     * The one public visibility rule (with isOpen): listings accepting
     * applications. Published, not expired, not held or removed, company
     * active and its owner not suspended. Every public list uses this.
     *
     * @param  Builder<JobListing>  $query
     */
    public function scopeOpen(Builder $query): void
    {
        $query->where('status', JobStatus::Published->value)
            ->where(fn (Builder $q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->unhidden();
    }

    /**
     * Listings anyone may view: open ones, and closed ones shown as "no longer
     * accepting applications", under the same moderation and suspension rule.
     *
     * @param  Builder<JobListing>  $query
     */
    public function scopeViewable(Builder $query): void
    {
        $query->whereIn('status', [JobStatus::Published->value, JobStatus::Closed->value])->unhidden();
    }

    /** @param  Builder<JobListing>  $query */
    public function scopeUnhidden(Builder $query): void
    {
        $query->whereNull('moderation')
            ->whereHas('company', fn (Builder $company) => $company->listed());
    }

    /**
     * Published listings whose expiry time has passed.
     *
     * @param  Builder<JobListing>  $query
     */
    public function scopeExpired(Builder $query): void
    {
        $query->where('status', JobStatus::Published->value)
            ->whereNotNull('expires_at')
            ->where('expires_at', '<=', now());
    }

    /**
     * Fields that must be filled before the listing can be published.
     *
     * @return list<string> Field names that are missing or too short
     */
    public function missingForPublishing(): array
    {
        $missing = [];

        foreach (['industry_id', 'employment_type', 'work_mode', 'experience_level', 'location_country'] as $field) {
            if ($this->{$field} === null || $this->{$field} === '') {
                $missing[] = $field;
            }
        }

        if ($this->work_mode !== WorkMode::Remote && blank($this->location_city)) {
            $missing[] = 'location_city';
        }

        if ($this->descriptionBodyLength() < self::MIN_DESCRIPTION_LENGTH) {
            $missing[] = 'description';
        }

        return $missing;
    }

    /**
     * Length of the description's body text, excluding headings — so the
     * editor's starter template headings don't count toward the minimum.
     */
    public function descriptionBodyLength(): int
    {
        $body = preg_replace('#<h3>.*?</h3>#is', ' ', (string) $this->description_html) ?? '';
        $text = html_entity_decode(strip_tags($body), ENT_QUOTES | ENT_HTML5, 'UTF-8');

        return mb_strlen(trim(preg_replace('/\s+/u', ' ', $text) ?? ''));
    }

    public function hasEverBeenPublished(): bool
    {
        return $this->published_at !== null;
    }
}
