<?php

namespace App\Services\Admin;

use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\DesignPattern;
use App\Support\PublicMediaStorage;
use Illuminate\Validation\ValidationException;

class BoatPublishingValidator
{
    /**
     * Evaluate publishing readiness requirements for a boat model without mutating state.
     *
     * @return array{
     *     is_ready: bool,
     *     checks: list<array{
     *         key: string,
     *         label: string,
     *         passed: bool,
     *         message: string|null
     *     }>
     * }
     */
    public function checklist(BoatModel $boat): array
    {
        $boat->loadMissing(['category', 'activeAsset.parts', 'activeAsset.defaultConfiguration', 'images', 'designPatterns']);
        $asset = $boat->activeAsset;

        $checks = [
            $this->checkBoatInfo($boat),
            $this->checkCategory($boat),
            $this->checkGlbAsset($asset),
            $this->checkPartMappings($asset),
            $this->checkDefaultConfiguration($asset),
            $this->checkDesignAssets($boat, $asset),
            $this->checkPreviewMedia($boat),
        ];

        $isReady = collect($checks)->every(fn (array $check) => $check['passed'] === true);

        return [
            'is_ready' => $isReady,
            'checks' => $checks,
        ];
    }

    /**
     * Throw a clear validation exception if any publishing requirement is unsatisfied.
     */
    public function ensurePublishable(BoatModel $boat): void
    {
        $result = $this->checklist($boat);
        if ($result['is_ready']) {
            return;
        }

        $messages = collect($result['checks'])
            ->filter(fn (array $check) => ! $check['passed'] && is_string($check['message']))
            ->pluck('message')
            ->values()
            ->all();

        throw ValidationException::withMessages([
            'is_published' => $messages !== [] ? $messages : ['Boat model does not meet publishing requirements.'],
        ]);
    }

    /**
     * @return array{key: string, label: string, passed: bool, message: string|null}
     */
    private function checkBoatInfo(BoatModel $boat): array
    {
        $passed = $boat->is_active
            && trim((string) $boat->name) !== ''
            && trim((string) $boat->model_number) !== '';

        $message = null;
        if (! $boat->is_active) {
            $message = 'Activate the boat model before publishing it to the customer catalogue.';
        } elseif (! $passed) {
            $message = 'Required boat name and unique model number must be configured before publishing.';
        }

        return [
            'key' => 'boat_info',
            'label' => 'Active boat model & basic information',
            'passed' => $passed,
            'message' => $message,
        ];
    }

    /**
     * @return array{key: string, label: string, passed: bool, message: string|null}
     */
    private function checkCategory(BoatModel $boat): array
    {
        $passed = $boat->category !== null && (bool) $boat->category->is_active;

        return [
            'key' => 'category',
            'label' => 'Valid active boat category assigned',
            'passed' => $passed,
            'message' => $passed ? null : 'Assign an active boat category before publishing this boat model.',
        ];
    }

    /**
     * @return array{key: string, label: string, passed: bool, message: string|null}
     */
    private function checkGlbAsset(?BoatModelAsset $asset): array
    {
        $fileExists = $asset !== null
            && trim((string) $asset->glb_path) !== ''
            && PublicMediaStorage::exists($asset->glb_path);

        return [
            'key' => 'glb_asset',
            'label' => 'Active GLB 3D asset uploaded and verified',
            'passed' => $fileExists,
            'message' => $fileExists
                ? null
                : 'Upload and activate a valid GLB 3D model asset before publishing this boat.',
        ];
    }

    /**
     * @return array{key: string, label: string, passed: bool, message: string|null}
     */
    private function checkPartMappings(?BoatModelAsset $asset): array
    {
        if ($asset === null) {
            return [
                'key' => 'part_mappings',
                'label' => 'Customizable part mappings configured',
                'passed' => false,
                'message' => 'Configure at least one customizable part mapping on the active 3D asset before publishing.',
            ];
        }

        $activePartsCount = $asset->parts
            ->filter(fn ($part) => $part->is_active && is_array($part->mesh_names) && $part->mesh_names !== [])
            ->count();

        $schemaParts = $asset->customization_schema['parts'] ?? [];
        $hasSchemaParts = is_array($schemaParts) && count($schemaParts) > 0;
        $passed = $activePartsCount > 0 || $hasSchemaParts;

        return [
            'key' => 'part_mappings',
            'label' => 'Customizable part mappings configured',
            'passed' => $passed,
            'message' => $passed
                ? null
                : 'Map at least one active customizable boat part to detected GLB meshes before publishing.',
        ];
    }

    /**
     * @return array{key: string, label: string, passed: bool, message: string|null}
     */
    private function checkDefaultConfiguration(?BoatModelAsset $asset): array
    {
        if ($asset === null) {
            return [
                'key' => 'default_configuration',
                'label' => 'Default customization configuration valid',
                'passed' => false,
                'message' => 'A valid default colour and design configuration requires an active 3D asset.',
            ];
        }

        $defaultConfig = $asset->defaultConfiguration;
        if ($defaultConfig !== null) {
            $colors = $defaultConfig->configuration['colors'] ?? null;
            $passed = is_array($colors) && $colors !== [] && $this->allHexValid($colors);

            return [
                'key' => 'default_configuration',
                'label' => 'Default customization configuration valid',
                'passed' => $passed,
                'message' => $passed ? null : 'Saved default configuration contains invalid or missing part colour HEX codes.',
            ];
        }

        $schemaColors = $asset->customization_schema['default_colors'] ?? null;
        $passed = is_array($schemaColors) && $schemaColors !== [] && $this->allHexValid($schemaColors);

        return [
            'key' => 'default_configuration',
            'label' => 'Default customization configuration valid',
            'passed' => $passed,
            'message' => $passed ? null : 'Configure valid default part colours before publishing this boat model.',
        ];
    }

    /**
     * @return array{key: string, label: string, passed: bool, message: string|null}
     */
    private function checkDesignAssets(BoatModel $boat, ?BoatModelAsset $asset): array
    {
        if ($asset === null) {
            return [
                'key' => 'design_assets',
                'label' => 'Associated design assets valid & compatible',
                'passed' => false,
                'message' => 'Associate an active GLB 3D asset to validate design pattern compatibility.',
            ];
        }

        $hasUvMap = (bool) ($asset->inspection_metadata['has_uv_map'] ?? false);

        /** @var list<DesignPattern> $patterns */
        $patterns = $boat->designPatterns
            ->filter(function (DesignPattern $pattern) use ($asset) {
                if (! $pattern->is_active) {
                    return false;
                }
                $pivotAssetId = $pattern->pivot?->boat_model_asset_id;

                return $pivotAssetId === null || (int) $pivotAssetId === (int) $asset->id;
            })
            ->all();

        foreach ($patterns as $pattern) {
            if ($pattern->renderer_type === 'uv_mask' && ! $hasUvMap) {
                return [
                    'key' => 'design_assets',
                    'label' => 'Associated design assets valid & compatible',
                    'passed' => false,
                    'message' => "Design pattern \"{$pattern->name}\" uses a UV mask texture, which is incompatible with the active GLB asset (no UV map detected).",
                ];
            }

            if ($pattern->mask_image_path && ! PublicMediaStorage::exists($pattern->mask_image_path)) {
                return [
                    'key' => 'design_assets',
                    'label' => 'Associated design assets valid & compatible',
                    'passed' => false,
                    'message' => "Texture mask asset for design pattern \"{$pattern->name}\" is missing from storage.",
                ];
            }
        }

        return [
            'key' => 'design_assets',
            'label' => 'Associated design assets valid & compatible',
            'passed' => true,
            'message' => null,
        ];
    }

    /**
     * @return array{key: string, label: string, passed: bool, message: string|null}
     */
    private function checkPreviewMedia(BoatModel $boat): array
    {
        $hasThumb = trim((string) ($boat->thumbnail_path ?? '')) !== '';
        $hasGallery = $boat->images->isNotEmpty();
        $passed = $hasThumb || $hasGallery;

        return [
            'key' => 'preview_media',
            'label' => 'Boat thumbnail or gallery preview image',
            'passed' => $passed,
            'message' => $passed ? null : 'Upload a boat thumbnail or at least one gallery preview image before publishing.',
        ];
    }

    /**
     * @param  array<mixed, mixed>  $colors
     */
    private function allHexValid(array $colors): bool
    {
        foreach ($colors as $hex) {
            if (! is_string($hex) || ! preg_match('/^#[0-9A-Fa-f]{6}$/', trim($hex))) {
                return false;
            }
        }

        return true;
    }
}
