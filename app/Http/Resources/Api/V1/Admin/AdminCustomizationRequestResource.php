<?php

namespace App\Http\Resources\Api\V1\Admin;

use App\Enums\CustomizationAssetType;
use App\Support\PublicAssetUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminCustomizationRequestResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $previews = $this->whenLoaded('previewImages', function () {
            return $this->previewImages;
        }, fn () => $this->relationLoaded('assets')
            ? $this->assets->where('asset_type', CustomizationAssetType::PreviewImage)
            : collect());

        $primaryPreview = $previews->firstWhere('preview_angle', 'perspective') ?? $previews->first();

        return [
            'id' => $this->id,
            'reference_number' => $this->reference_number,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'model_version' => $this->model_version,
            'schema_version' => $this->schema_version,
            'customer_name' => $this->customer_snapshot['full_name']
                ?? $this->whenLoaded('customer', fn () => $this->customer?->full_name),
            'customer_phone' => $this->customer_snapshot['phone_number']
                ?? $this->whenLoaded('customer', fn () => $this->customer?->phone_number),
            'boat_model' => $this->boat_snapshot['name']
                ?? $this->whenLoaded('boatModel', fn () => $this->boatModel?->name),
            'boat_model_number' => $this->boat_snapshot['model_number']
                ?? $this->whenLoaded('boatModel', fn () => $this->boatModel?->model_number),
            'boat_name' => $this->configuration['boatName']['text'] ?? '',
            'design_pattern' => $this->configuration['designPattern']['patternId'] ?? 'classic_stripe',
            'assigned_reviewer' => $this->whenLoaded('assignedReviewer', fn () => $this->assignedReviewer ? [
                'id' => $this->assignedReviewer->id,
                'name' => $this->assignedReviewer->name,
                'email' => $this->assignedReviewer->email,
            ] : null),
            'preview_url' => $primaryPreview
                ? route('admin.customization-requests.asset-preview', [
                    'reference' => $this->reference_number,
                    'uuid' => $primaryPreview->uuid,
                ])
                : ($this->relationLoaded('boatModel') && $this->boatModel?->thumbnail_path
                    ? PublicAssetUrl::api($this->boatModel->thumbnail_path)
                    : null),
            'customer_snapshot' => $this->customer_snapshot,
            'boat_snapshot' => $this->boat_snapshot,
            'configuration' => $this->configuration,
            'additional_requirements' => $this->additional_requirements,
            'submitted_at' => $this->submitted_at?->toIso8601String(),
            'reviewed_at' => $this->reviewed_at?->toIso8601String(),
            'approved_at' => $this->approved_at?->toIso8601String(),
            'rejected_at' => $this->rejected_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
