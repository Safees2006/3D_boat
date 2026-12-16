<?php

namespace App\Enums;

enum PricingRuleCategory: string
{
    case BaseBoat = 'base_boat';
    case BodyColour = 'body_colour';
    case InteriorColour = 'interior_colour';
    case DesignPattern = 'design_pattern';
    case Sticker = 'sticker';
    case BoatName = 'boat_name';
    case CustomLogo = 'custom_logo';
    case Other = 'other';

    public function label(): string
    {
        return match ($this) {
            self::BaseBoat => 'Base Boat Price',
            self::BodyColour => 'Body Colour Charge',
            self::InteriorColour => 'Interior Colour Charge',
            self::DesignPattern => 'Design Pattern Charge',
            self::Sticker => 'Sticker Charge',
            self::BoatName => 'Boat Name Printing Charge',
            self::CustomLogo => 'Custom Logo Charge',
            self::Other => 'Other Customization Charge',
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
