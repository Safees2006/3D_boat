<?php

namespace App\Enums;

enum CustomizationAssetType: string
{
    case CustomLogo = 'custom_logo';
    case PreviewImage = 'preview_image';

    public function label(): string
    {
        return match ($this) {
            self::CustomLogo => 'Custom Logo',
            self::PreviewImage => '3D Preview Image',
        };
    }
}
