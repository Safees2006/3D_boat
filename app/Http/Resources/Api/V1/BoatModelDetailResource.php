<?php

namespace App\Http\Resources\Api\V1;

use App\Models\BoatModel;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BoatModel */
class BoatModelDetailResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            ...(new BoatModelResource($this->resource))->toArray($request),
            'images' => BoatModelImageResource::collection($this->whenLoaded('images')),
            'active_asset' => $this->whenLoaded('activeAsset', function () {
                return $this->activeAsset !== null
                    ? new BoatModelAssetResource($this->activeAsset)
                    : null;
            }),
        ];
    }
}
