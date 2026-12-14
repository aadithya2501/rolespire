<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\ModerationActionType;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use LogicException;

/**
 * The moderation record: who did what to which job or account, why and when.
 * Append-only: rows are never changed or deleted by the app.
 *
 * @property int $id
 * @property int|null $admin_id null for automatic actions (the hold)
 * @property ModerationActionType $action
 * @property string $subject_type job | account
 * @property int $subject_id
 * @property string $reason
 * @property Carbon $created_at
 */
class ModerationAction extends Model
{
    public const UPDATED_AT = null;

    public const SUBJECT_JOB = 'job';

    public const SUBJECT_ACCOUNT = 'account';

    /** @var list<string> */
    protected $guarded = ['*'];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'action' => ModerationActionType::class,
            'created_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('The moderation record cannot be changed.'));
        static::deleting(fn () => throw new LogicException('The moderation record cannot be deleted.'));
    }

    public static function record(?User $admin, ModerationActionType $action, JobListing|User $subject, string $reason): self
    {
        $entry = new self;
        $entry->forceFill([
            'admin_id' => $admin?->id,
            'action' => $action,
            'subject_type' => $subject instanceof JobListing ? self::SUBJECT_JOB : self::SUBJECT_ACCOUNT,
            'subject_id' => $subject->id,
            'reason' => $reason,
            'created_at' => now(),
        ])->save();

        return $entry;
    }

    /** @return BelongsTo<User, $this> */
    public function admin(): BelongsTo
    {
        return $this->belongsTo(User::class, 'admin_id')->withTrashed();
    }
}
