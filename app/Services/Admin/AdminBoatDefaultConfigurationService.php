<?php

namespace App\Services\Admin;

use App\Models\BoatDefaultConfiguration;
use App\Models\BoatModelAsset;
use App\Models\DesignPattern;
use App\Models\Sticker;
use App\Models\User;
use App\Services\BoatCustomizationService;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminBoatDefaultConfigurationService
{
    public const ALLOWED_CAMERA_VIEWS = [
        'perspective',
        'front',
        'back',
        'left',
        'right',
        'top',
    ];

    public function __construct(
        private BoatCustomizationService $customizationService,
    ) {}

    /**
     * Save or update the default starting configuration for a specific 3D boat asset version.
     * Existing customer drafts and submitted customization requests remain completely untouched.
     *
     * @param  array<string, mixed>  $configuration
     */
    public function upsertForAsset(
        BoatModelAsset $asset,
        array $configuration,
        string $defaultCameraView,
        User $admin,
    ): BoatDefaultConfiguration {
        $asset->loadMissing(['boatModel', 'parts.colors']);
        $boatModel = $asset->boatModel;

        if (! in_array($defaultCameraView, self::ALLOWED_CAMERA_VIEWS, true)) {
            throw ValidationException::withMessages([
                'default_camera_view' => ['Unsupported default camera orientation.'],
            ]);
        }

        // Validate base schema + colors + boatName + stickers + zero customLogo in defaults
        $payloadForValidation = [
            ...$configuration,
            'schemaVersion' => 2,
            'boatModelSlug' => $boatModel->slug,
            'modelVersion' => $asset->asset_version,
            'customLogo' => null,
        ];

        $validated = $this->customizationService->validateAndNormalize(
            boatModel: $boatModel,
            asset: $asset,
            configuration: $payloadForValidation,
            user: $admin,
        );

        $normalized = $validated['normalized'];

        // Verify pattern compatibility against dynamic DB records if DesignPatterns table is populated
        $patternCode = (string) ($normalized['designPattern']['patternId'] ?? 'classic_stripe');
        $dbPattern = DesignPattern::query()->where('code', $patternCode)->first();
        if ($dbPattern !== null) {
            if (! $dbPattern->is_active) {
                throw ValidationException::withMessages([
                    'configuration.designPattern.patternId' => ["Design pattern \"{$dbPattern->name}\" is inactive."],
                ]);
            }

            if (
                $dbPattern->boatModels()->exists()
                && ! $dbPattern->boatModels()->where('boat_models.id', $boatModel->id)->exists()
            ) {
                throw ValidationException::withMessages([
                    'configuration.designPattern.patternId' => ["Design pattern \"{$dbPattern->name}\" is not marked compatible with {$boatModel->name}."],
                ]);
            }
        }

        // Verify any placed default stickers against DB compatibility if Stickers table is populated
        foreach (($normalized['stickers'] ?? []) as $idx => $placedSticker) {
            $code = (string) ($placedSticker['stickerId'] ?? '');
            $dbSticker = Sticker::query()->where('code', $code)->first();
            if ($dbSticker !== null) {
                if (! $dbSticker->is_active) {
                    throw ValidationException::withMessages([
                        "configuration.stickers.{$idx}.stickerId" => ["Sticker \"{$dbSticker->name}\" is inactive."],
                    ]);
                }
                if (
                    $dbSticker->boatModels()->exists()
                    && ! $dbSticker->boatModels()->where('boat_models.id', $boatModel->id)->exists()
                ) {
                    throw ValidationException::withMessages([
                        "configuration.stickers.{$idx}.stickerId" => ["Sticker \"{$dbSticker->name}\" is not compatible with {$boatModel->name}."],
                    ]);
                }
            }
        }

        return DB::transaction(function () use ($boatModel, $asset, $normalized, $defaultCameraView, $admin) {
            $record = BoatDefaultConfiguration::query()->updateOrCreate(
                ['boat_model_asset_id' => $asset->id],
                [
                    'boat_model_id' => $boatModel->id,
                    'configuration' => $normalized,
                    'default_camera_view' => $defaultCameraView,
                    'updated_by' => $admin->id,
                ],
            );

            return $record->load(['boatModel:id,name,slug,model_number', 'asset:id,asset_version', 'updater:id,name']);
        });
    }

    /**
     * Resolve the baseline default configuration array for a given asset version.
     *
     * @return array<string, mixed>
     */
    public function resolveForAsset(BoatModelAsset $asset): array
    {
        $asset->loadMissing(['boatModel', 'parts', 'defaultConfiguration']);

        if ($asset->defaultConfiguration !== null) {
            return [
                'default_camera_view' => $asset->defaultConfiguration->default_camera_view,
                'configuration' => $asset->defaultConfiguration->configuration,
                'is_customized' => true,
                'updated_at' => $asset->defaultConfiguration->updated_at?->toIso8601String(),
            ];
        }

        $colors = [];
        foreach ($asset->parts as $part) {
            if ($part->is_active) {
                $colors[$part->part_key] = $part->default_color;
            }
        }

        if ($colors === []) {
            $colors = $asset->customization_schema['default_colors'] ?? [
                'Hull_Main' => '#2563EB',
                'Hull_Bottom' => '#172554',
                'Interior' => '#4EACE5',
                'Bow' => '#FFFFFF',
                'Stern' => '#2563EB',
                'Gunwale' => '#FFFFFF',
                'Rubber_Beading' => '#181C21',
                'Design_01' => '#06B6D4',
                'Design_02' => '#FFFFFF',
                'Design_03' => '#DC2626',
            ];
        }

        return [
            'default_camera_view' => 'perspective',
            'configuration' => [
                'schemaVersion' => 2,
                'boatModelSlug' => $asset->boatModel?->slug ?? '',
                'modelVersion' => $asset->asset_version,
                'colors' => $colors,
                'designPattern' => [
                    'patternId' => 'classic_stripe',
                    'primaryColor' => $colors['Design_01'] ?? '#06B6D4',
                    'secondaryColor' => $colors['Design_02'] ?? '#FFFFFF',
                    'accentColor' => $colors['Design_03'] ?? '#DC2626',
                ],
                'boatName' => [
                    'text' => '',
                    'fontFamily' => 'sans',
                    'fontSize' => 42,
                    'fontWeight' => '700',
                    'color' => '#FFFFFF',
                    'outlineColor' => '#0F172A',
                    'positionX' => 52,
                    'positionY' => 42,
                    'rotation' => 0,
                    'side' => 'both',
                ],
                'stickers' => [],
                'customLogo' => null,
            ],
            'is_customized' => false,
            'updated_at' => null,
        ];
    }

    public function resetForAsset(BoatModelAsset $asset): void
    {
        BoatDefaultConfiguration::query()->where('boat_model_asset_id', $asset->id)->delete();
    }
}
