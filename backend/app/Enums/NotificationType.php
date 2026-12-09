<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Emails people can switch off. Account emails (confirm email, password
 * reset, password changed) are not listed: they always go out.
 */
enum NotificationType: string
{
    case ApplicantReceived = 'applicant_received';
    case ListingExpired = 'listing_expired';
    case ApplicationUpdates = 'application_updates';
    case ApplicationReceipts = 'application_receipts';

    public function label(): string
    {
        return match ($this) {
            self::ApplicantReceived => 'New applicants',
            self::ListingExpired => 'Expired listings',
            self::ApplicationUpdates => 'Application updates',
            self::ApplicationReceipts => 'Application receipts',
        };
    }

    public function description(): string
    {
        return match ($this) {
            self::ApplicantReceived => 'When someone applies to one of your jobs, or withdraws',
            self::ListingExpired => 'When a job reaches its closing date and closes',
            self::ApplicationUpdates => 'When an employer moves your application, with their message',
            self::ApplicationReceipts => 'A copy of each application you send',
        };
    }

    public function enabledByDefault(): bool
    {
        return $this !== self::ApplicationReceipts;
    }

    public function role(): UserRole
    {
        return match ($this) {
            self::ApplicantReceived, self::ListingExpired => UserRole::Employer,
            self::ApplicationUpdates, self::ApplicationReceipts => UserRole::Seeker,
        };
    }

    /** @return list<self> */
    public static function forRole(UserRole $role): array
    {
        return array_values(array_filter(self::cases(), fn (self $type) => $type->role() === $role));
    }
}
