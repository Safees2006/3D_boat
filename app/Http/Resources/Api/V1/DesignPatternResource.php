<?php

namespace App\Http\Resources\Api\V1;

use App\Models\DesignPattern;
use App\Support\PublicAssetUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin DesignPattern */
class DesignPatternResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'code' => $this->code,
            'description' => $this->description,
            'preview_image_url' => PublicAssetUrl::absolute($this->preview_image_path),
            'renderer_type' => $this->renderer_type,
            'mask_image_url' => PublicAssetUrl::absolute($this->mask_image_path),
            'primary_default_color' => $this->primary_default_color,
            'secondary_default_color' => $this->secondary_default_color,
            'accent_default_color' => $this->accent_default_color,
            'customizable_channels' => $this->customizable_channels ?? ['primary' => true, 'secondary' => true, 'accent' => true],
            'sort_order' => $this->sort_order,
        ];
    }
}
