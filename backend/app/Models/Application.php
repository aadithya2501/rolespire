<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ApplicationStatus;
use Database\Factories\ApplicationFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $job_listing_id
 * @property int $user_id
 * @property int|null $resume_id
 * @property string $resume_snapshot_path
 * @property string $resume_original_name
 * @property string $resume_mime_type
 * @property string|null $cover_letter
 * @property ApplicationStatus $status
 * @property string|null $employer_notes
 */
class Application extends Model
{
    /** @use HasFactory<ApplicationFactory> */
    use HasFactory;

    /**
     * Nothing is mass assignable: actions set every field explicitly, so a
     * request can never set status, notes or ownership by itself.
     *
     * @var list<string>
     */
    protected $fillable = [];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'status' => ApplicationStatus::class,
        ];
    }

    /**
     * The job, even once its employer deleted their account: the job seeker's
     * record still shows it.
     *
     * @return BelongsTo<JobListing, $this>
     */
    public function jobListing(): BelongsTo
    {
        return $this->belongsTo(JobListing::class)->withTrashed();
    }

    /**
     * The person who applied, even once they deleted their account (then an
     * empty trace: see isFromDeletedApplicant()).
     *
     * @return BelongsTo<User, $this>
     */
    public function applicant(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id')->withTrashed();
    }

    /** The applicant deleted their account: employers see only the stage and dates. */
    public function isFromDeletedApplicant(): bool
    {
        return $this->applicant === null || $this->applicant->trashed();
    }

    /** @return BelongsTo<Resume, $this> */
    public function resume(): BelongsTo
    {
        return $this->belongsTo(Resume::class);
    }

    /** @return HasMany<ApplicationStatusEvent, $this> */
    public function events(): HasMany
    {
        return $this->hasMany(ApplicationStatusEvent::class)->orderByDesc('created_at')->orderByDesc('id');
    }
}
