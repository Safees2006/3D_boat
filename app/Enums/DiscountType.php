<?php

namespace App\Enums;

enum DiscountType: string
{
    case None = 'none';
    case Fixed = 'fixed';
    case Percentage = 'percentage';

    public function label(): string
    {
        return match ($this) {
            self::None => 'No Discount',
            self::Fixed => 'Fixed Amount',
            self::Percentage => 'Percentage (%)',
        };
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $c): string => $c->value, self::cases());
    }
}
