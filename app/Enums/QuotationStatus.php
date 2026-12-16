<?php

namespace App\Enums;

enum QuotationStatus: string
{
    case Draft = 'draft';
    case Sent = 'sent';
    case ChangesRequested = 'changes_requested';
    case Accepted = 'accepted';
    case Declined = 'declined';
    case Expired = 'expired';
    case Cancelled = 'cancelled';
    case ConvertedToOrder = 'converted_to_order';

    public function label(): string
    {
        return match ($this) {
            self::Draft => 'Draft',
            self::Sent => 'Sent',
            self::ChangesRequested => 'Changes Requested',
            self::Accepted => 'Accepted',
            self::Declined => 'Declined',
            self::Expired => 'Expired',
            self::Cancelled => 'Cancelled',
            self::ConvertedToOrder => 'Converted to Order',
        };
    }

    /**
     * Allowed administrative status transitions.
     * Customer responses (Accepted / Declined / ChangesRequested) and Order conversion
     * are driven through dedicated transactional workflows.
     *
     * @return list<self>
     */
    public function allowedAdminTransitions(): array
    {
        return match ($this) {
            self::Draft => [self::Sent, self::Cancelled],
            self::Sent => [self::Expired, self::Cancelled],
            self::ChangesRequested => [self::Cancelled],
            self::Accepted => [self::Cancelled],
            self::Declined, self::Expired, self::Cancelled, self::ConvertedToOrder => [],
        };
    }

    public function canEditDraft(): bool
    {
        return $this === self::Draft;
    }

    public function canRevise(): bool
    {
        return in_array($this, [self::Sent, self::ChangesRequested, self::Declined, self::Expired], true);
    }

    public function canCustomerRespond(): bool
    {
        return $this === self::Sent;
    }

    public function canConvertToOrder(): bool
    {
        return $this === self::Accepted;
    }

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $c): string => $c->value, self::cases());
    }
}
