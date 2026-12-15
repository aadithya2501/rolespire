<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\NotificationType;
use App\Enums\UserRole;
use App\Notifications\ResetPasswordNotification;
use App\Notifications\VerifyEmailNotification;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property UserRole $role
 * @property string|null $avatar_path
 * @property Carbon|null $email_verified_at
 * @property array<string, bool>|null $notification_settings
 * @property Carbon|null $suspended_at
 * @property string|null $suspension_reason
 * @property Carbon|null $terms_accepted_at
 * @property string|null $terms_version
 */
class User extends Authenticatable implements MustVerifyEmail
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, SoftDeletes;

    /** Whether this person wants this (optional) kind of email. */
    public function wantsEmail(NotificationType $type): bool
    {
        return (bool) ($this->notification_settings[$type->value] ?? $type->enabledByDefault());
    }

    /** @return array<string, bool> every optional email for this person's role, with its current choice */
    public function notificationChoices(): array
    {
        return collect(NotificationType::forRole($this->role))
            ->mapWithKeys(fn (NotificationType $type) => [$type->value => $this->wantsEmail($type)])
            ->all();
    }

    public function sendEmailVerificationNotification(): void
    {
        $this->notify(new VerifyEmailNotification);
    }

    public function sendPasswordResetNotification($token): void
    {
        $this->notify(new ResetPasswordNotification($token));
    }

    /**
     * `role` is intentionally NOT mass assignable: it is set explicitly by the
     * registration action so a request can never escalate itself to admin.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
    ];

    /** @var list<string> */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'suspended_at' => 'datetime',
            'terms_accepted_at' => 'datetime',
            'notification_settings' => 'array',
            'password' => 'hashed',
            'role' => UserRole::class,
        ];
    }

    /** Job seeker's profile (null until they first save it). */
    public function seekerProfile(): HasOne
    {
        return $this->hasOne(SeekerProfile::class);
    }

    /** Employer's company (null until set up, and always null for seekers). */
    public function company(): HasOne
    {
        return $this->hasOne(Company::class);
    }

    /** @return HasMany<Resume, $this> */
    public function resumes(): HasMany
    {
        return $this->hasMany(Resume::class);
    }

    /**
     * Jobs a job seeker bookmarked (pivot `saved_jobs`, newest first via created_at).
     *
     * @return BelongsToMany<JobListing, $this>
     */
    public function savedJobs(): BelongsToMany
    {
        return $this->belongsToMany(JobListing::class, 'saved_jobs')->withPivot('created_at');
    }

    /** @return HasMany<Application, $this> */
    public function applications(): HasMany
    {
        return $this->hasMany(Application::class);
    }

    public function hasRole(UserRole ...$roles): bool
    {
        return in_array($this->role, $roles, true);
    }

    public function isSeeker(): bool
    {
        return $this->role === UserRole::Seeker;
    }

    public function isEmployer(): bool
    {
        return $this->role === UserRole::Employer;
    }

    public function isAdmin(): bool
    {
        return $this->role === UserRole::Admin;
    }

    /** A deleted account gets no email at all (queued ones are dropped when they run). */
    public function routeNotificationForMail(): ?string
    {
        return $this->trashed() ? null : $this->email;
    }

    /** Suspended by Rolespire: can't sign in, and an employer's listings are hidden. */
    public function isSuspended(): bool
    {
        return $this->suspended_at !== null;
    }
}
