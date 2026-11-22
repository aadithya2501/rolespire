<?php

declare(strict_types=1);

namespace App\Enums;

/**
 * Account roles. `Admin` is reserved for internal use and can never be chosen
 * through public registration.
 */
enum UserRole: string
{
    case Seeker = 'seeker';
    case Employer = 'employer';
    case Admin = 'admin';

    /** @return list<string> */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /** Roles a visitor may pick when signing up. */
    public static function selfRegisterable(): array
    {
        return [self::Seeker, self::Employer];
    }

    /** @return list<string> */
    public static function selfRegisterableValues(): array
    {
        return array_map(fn (self $role): string => $role->value, self::selfRegisterable());
    }

    public function label(): string
    {
        return match ($this) {
            self::Seeker => 'Job seeker',
            self::Employer => 'Employer',
            self::Admin => 'Administrator',
        };
    }
}
