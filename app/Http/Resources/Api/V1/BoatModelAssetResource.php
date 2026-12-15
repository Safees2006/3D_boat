<?php

namespace App\Http\Resources\Api\V1;

use App\Models\BoatModelAsset;
use App\Support\PublicAssetUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BoatModelAsset */
class BoatModelAssetResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'asset_version' => $this->asset_version,
            'glb_url' => PublicAssetUrl::absolute($this->glb_path),
            'orientation' => $this->orientation ?? ['rotationX' => 0, 'rotationY' => 0, 'rotationZ' => 0],
            'scale' => $this->scale ?? 1.0,
            'customization_schema' => $this->customization_schema ?? [],
            'notes' => $this->notes,
        ];
    }
}
