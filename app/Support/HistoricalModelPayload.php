<?php

namespace App\Support;

use App\Enums\CustomizationAssetType;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\CustomizationRequest;
use Illuminate\Support\Facades\URL;

/**
 * Resolves exact historical 3D GLB payloads and preview/logo URLs without ever substituting
 * a newer active boat asset version when the referenced historical version is missing.
 */
final class HistoricalModelPayload
{
    /**
     * @param  array<string, mixed>  $boatSnapshot
     * @return array{
     *     assetError: string|null,
     *     configuratorModel: array<string, mixed>,
     *     previewImages: list<array<string, mixed>>,
     *     customLogo: array<string, mixed>|null
     * }
     */
    public static function build(
        ?CustomizationRequest $requestRecord,
        ?BoatModelAsset $historicalAsset,
        ?BoatModel $boatModel,
        string $modelVersion,
        array $boatSnapshot,
        bool $useSignedCustomerUrls = false,
    ): array {
        $assetAvailable = $historicalAsset instanceof BoatModelAsset && $historicalAsset->glb_path !== '';
        $assetError = $assetAvailable
            ? null
            : "The original 3D GLB asset version ({$modelVersion}) referenced by this record is unavailable and was not substituted.";

        if ($boatModel !== null) {
            $clonedBoat = clone $boatModel;
            $clonedBoat->setRelation('activeAsset', $historicalAsset);
            $configuratorModel = [
                ...BoatPresenter::configuratorModel($clonedBoat),
                'modelVersion' => $modelVersion,
                'modelUrl' => $assetAvailable ? PublicAssetUrl::web($historicalAsset->glb_path) : null,
                'assetAvailable' => $assetAvailable,
            ];
        } else {
            $schema = $historicalAsset?->customization_schema ?? [];
            $configuratorModel = [
                'slug' => $boatSnapshot['slug'] ?? 'unavailable',
                'modelVersion' => $modelVersion,
                'name' => $boatSnapshot['name'] ?? 'Fishing Boat',
                'modelNumber' => $boatSnapshot['model_number'] ?? 'N/A',
                'category' => $boatSnapshot['category'] ?? 'FRP Fishing Boat',
                'modelUrl' => $assetAvailable ? PublicAssetUrl::web($historicalAsset->glb_path) : null,
                'assetAvailable' => $assetAvailable,
                'dimensions' => [
                    'lengthMeters' => $boatSnapshot['dimensions']['length'] ?? 5.3,
                    'beamMeters' => $boatSnapshot['dimensions']['width'] ?? 2.09,
                    'heightMeters' => $boatSnapshot['dimensions']['height'] ?? 1.44,
                ],
                'defaultColors' => $schema['default_colors'] ?? [],
                'supportedPatterns' => $schema['supported_patterns'] ?? [],
                'parts' => $schema['parts'] ?? [],
                'features' => $schema['features'] ?? [],
            ];
        }

        $previewImages = [];
        $customLogo = null;

        if ($requestRecord !== null) {
            $requestRecord->loadMissing('assets');

            foreach ($requestRecord->assets->where('asset_type', CustomizationAssetType::PreviewImage) as $asset) {
                $url = $useSignedCustomerUrls
                    ? URL::temporarySignedRoute('customization-assets.signed', now()->addHours(4), ['uuid' => $asset->uuid])
                    : route('admin.customization-requests.asset-preview', [
                        'reference' => $requestRecord->reference_number,
                        'uuid' => $asset->uuid,
                    ], false);

                $downloadUrl = $useSignedCustomerUrls
                    ? $url
                    : route('admin.customization-requests.asset-download', [
                        'reference' => $requestRecord->reference_number,
                        'uuid' => $asset->uuid,
                    ], false);

                $previewImages[] = [
                    'uuid' => $asset->uuid,
                    'angle' => $asset->preview_angle ?? 'perspective',
                    'mimeType' => $asset->mime_type,
                    'url' => $url,
                    'downloadUrl' => $downloadUrl,
                ];
            }

            $logoAsset = $requestRecord->assets->firstWhere('asset_type', CustomizationAssetType::CustomLogo);
            if ($logoAsset !== null) {
                $url = $useSignedCustomerUrls
                    ? URL::temporarySignedRoute('customization-assets.signed', now()->addHours(4), ['uuid' => $logoAsset->uuid])
                    : route('admin.customization-requests.asset-preview', [
                        'reference' => $requestRecord->reference_number,
                        'uuid' => $logoAsset->uuid,
                    ], false);

                $customLogo = [
                    'uuid' => $logoAsset->uuid,
                    'mimeType' => $logoAsset->mime_type,
                    'url' => $url,
                ];
            }
        }

        return [
            'assetError' => $assetError,
            'configuratorModel' => $configuratorModel,
            'previewImages' => $previewImages,
            'customLogo' => $customLogo,
        ];
    }
}
