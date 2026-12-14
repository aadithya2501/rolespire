<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ReportReason;
use App\Enums\ReportStatus;
use Database\Factories\JobReportFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Someone's report about a job. Who sent it is never shown to the employer
 * or in the admin area.
 *
 * @property int $id
 * @property int $job_listing_id
 * @property int $user_id
 * @property ReportReason $reason
 * @property string|null $note
 * @property ReportStatus $status
 * @property int|null $open_slot
 * @property int|null $resolved_by
 * @property Carbon|null $resolved_at
 * @property Carbon|null $created_at
 */
class JobReport extends Model
{
    /** @use HasFactory<JobReportFactory> */
    use HasFactory;

    /** @var list<string> */
    protected $guarded = ['*'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'reason' => ReportReason::class,
            'status' => ReportStatus::class,
            'resolved_at' => 'datetime',
        ];
    }

    /** @return BelongsTo<JobListing, $this> */
    public function job(): BelongsTo
    {
        return $this->belongsTo(JobListing::class, 'job_listing_id');
    }

    /** @return BelongsTo<User, $this> */
    public function reporter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @param  Builder<JobReport>  $query */
    public function scopeOpen(Builder $query): void
    {
        $query->where('status', ReportStatus::Open->value);
    }

    /**
     * Open reports that count (towards a hold, and in the admin queue): from
     * people with a confirmed email who aren't suspended (spec §5.1, §5.5).
     *
     * @param  Builder<JobReport>  $query
     */
    public function scopeCounting(Builder $query): void
    {
        $query->open()->whereHas('reporter', fn (Builder $people) => $people
            ->whereNull('suspended_at')
            ->whereNotNull('email_verified_at'));
    }

    /**
     * Close every open report on a job (or on many jobs).
     *
     * @param  int|list<int>  $jobIds
     */
    public static function close(int|array $jobIds, ReportStatus $as, ?User $admin): int
    {
        return self::query()->open()
            ->whereIn('job_listing_id', (array) $jobIds)
            ->update([
                'status' => $as->value,
                'open_slot' => null,
                'resolved_by' => $admin?->id,
                'resolved_at' => now(),
                'updated_at' => now(),
            ]);
    }
}
