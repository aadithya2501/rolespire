<?php

declare(strict_types=1);

namespace App\Http\Resources\Admin;

use App\Models\JobListing;
use App\Models\ModerationAction;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Collection;

/**
 * One entry of the moderation record. Subjects are attached by withSubjects()
 * (one query per kind), so a page of entries doesn't load them one by one.
 *
 * @mixin ModerationAction
 */
final class ModerationActionResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        /** @var JobListing|User|null $subject */
        $subject = $this->resource->getAttribute('subject');

        return [
            'id' => $this->id,
            'action' => $this->action->value,
            'action_label' => $this->action->label(),
            'admin' => $this->admin ? ['id' => $this->admin->id, 'name' => $this->admin->name] : null,
            'subject' => [
                'type' => $this->subject_type,
                'id' => $this->subject_id,
                'label' => match (true) {
                    $subject instanceof JobListing => $subject->title,
                    $subject instanceof User => $subject->name,
                    default => null,
                },
                'detail' => match (true) {
                    $subject instanceof JobListing => $subject->company?->name,
                    $subject instanceof User => $subject->company?->name ?? $subject->email,
                    default => null,
                },
            ],
            'reason' => $this->reason,
            'created_at' => $this->created_at->toIso8601String(),
        ];
    }

    /**
     * @param  Collection<int, ModerationAction>  $entries
     * @return Collection<int, ModerationAction>
     */
    public static function withSubjects(Collection $entries): Collection
    {
        $ids = fn (string $type) => $entries->where('subject_type', $type)->pluck('subject_id')->unique()->all();

        $jobs = JobListing::withTrashed()->with(['company' => fn ($q) => $q->withTrashed()])->findMany($ids(ModerationAction::SUBJECT_JOB))->keyBy('id');
        $accounts = User::withTrashed()->with(['company' => fn ($q) => $q->withTrashed()])->findMany($ids(ModerationAction::SUBJECT_ACCOUNT))->keyBy('id');

        return $entries->each(fn (ModerationAction $entry) => $entry->setAttribute(
            'subject',
            $entry->subject_type === ModerationAction::SUBJECT_JOB ? $jobs->get($entry->subject_id) : $accounts->get($entry->subject_id),
        ));
    }
}
