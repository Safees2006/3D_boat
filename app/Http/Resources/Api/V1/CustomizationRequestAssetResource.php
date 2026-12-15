<?php

namespace App\Http\Resources\Api\V1;

use App\Models\CustomizationRequestAsset;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CustomizationRequestAsset */
class CustomizationRequestAssetResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'uuid' => $this->uuid,
            'asset_type' => $this->asset_type->value,
            'mime_type' => $this->mime_type,
            'file_size' => $this->file_size,
            'width' => $this->width,
            'height' => $this->height,
            'preview_angle' => $this->preview_angle,
            'url' => route('customization-assets.show', ['uuid' => $this->uuid]),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
