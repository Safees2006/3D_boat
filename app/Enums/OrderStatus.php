<?php

namespace App\Enums;

enum OrderStatus: string
{
    case Confirmed = 'confirmed';
    case AwaitingProduction = 'awaiting_production';
    case InProduction = 'in_production';
    case QualityInspection = 'quality_inspection';
    case ReadyForDelivery = 'ready_for_delivery';
    case Delivered = 'delivered';
    case Cancelled = 'cancelled';

    public function label(): string
    {
        return match ($this) {
            self::Confirmed => 'Confirmed',
            self::AwaitingProduction => 'Awaiting Production',
            self::InProduction => 'In Production',
            self::QualityInspection => 'Quality Inspection',
            self::ReadyForDelivery => 'Ready for Delivery',
            self::Delivered => 'Delivered',
            self::Cancelled => 'Cancelled',
        };
    }

    /**
     * Explicit server-enforced manufacturing and delivery transitions.
     * Delivered and Cancelled are terminal and never silently reopened.
     *
     * @return list<self>
     */
    public function allowedTransitions(): array
    {
        return match ($this) {
            self::Confirmed => [self::AwaitingProduction, self::InProduction, self::Cancelled],
            self::AwaitingProduction => [self::InProduction, self::Cancelled],
            self::InProduction => [self::QualityInspection, self::Cancelled],
            self::QualityInspection => [self::ReadyForDelivery, self::InProduction, self::Cancelled],
            self::ReadyForDelivery => [self::Delivered, self::Cancelled],
            self::Delivered, self::Cancelled => [],
        };
    }

    public function canTransitionTo(self $next): bool
    {
        return in_array($next, $this->allowedTransitions(), true);
    }

    public function requiresReason(): bool
    {
        return $this === self::Cancelled;
    }

    public function isTerminal(): bool
    {
        return in_array($this, [self::Delivered, self::Cancelled], true);
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $c): string => $c->value, self::cases());
    }
}
