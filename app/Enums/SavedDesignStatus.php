<?php

namespace App\Enums;

enum SavedDesignStatus: string
{
    case Draft = 'draft';
    case Approved = 'approved';
    case Ordered = 'ordered';
    case Archived = 'archived';

    public function label(): string
    {
        return match ($this) {
            self::Draft => 'Draft',
            self::Approved => 'Approved',
            self::Ordered => 'Ordered',
            self::Archived => 'Archived',
        };
    }

    public function tone(): string
    {
        return match ($this) {
            self::Draft => 'warning',
            self::Approved => 'success',
            self::Ordered => 'info',
            self::Archived => 'neutral',
        };
    }
}
