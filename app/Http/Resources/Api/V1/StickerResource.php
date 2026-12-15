<?php

namespace App\Http\Resources\Api\V1;

use App\Models\Sticker;
use App\Support\PublicAssetUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Sticker */
class StickerResource extends JsonResource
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
            'category' => $this->category,
            'image_url' => PublicAssetUrl::absolute($this->image_path),
            'default_scale' => $this->default_scale,
            'default_rotation' => $this->default_rotation,
            'supports_color_customization' => $this->supports_color_customization,
            'sort_order' => $this->sort_order,
        ];
    }
}
