<?php

namespace App\Services;

use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\Color;
use App\Models\DesignPattern;
use App\Models\Sticker;
use App\Support\PublicAssetUrl;
use Illuminate\Support\Collection;

class BoatConfiguratorOptionsService
{
    /**
     * Resolve dynamic customizable parts, colours, design patterns, stickers,
     * and default configuration for a boat model and asset version.
     *
     * @return array<string, mixed>
     */
    public function resolveForBoat(BoatModel $boat, ?BoatModelAsset $asset = null, bool $apiUrls = false): array
    {
        $asset ??= $boat->activeAsset;
        $schema = is_array($asset?->customization_schema) ? $asset->customization_schema : [];
        $parts = $asset ? $this->resolveParts($asset) : [];
        $patterns = $this->resolveDesignPatterns($boat, $asset, $apiUrls);
        $stickers = $this->resolveStickers($boat, $asset, $apiUrls);
        $defaultConfig = $this->resolveDefaultConfiguration($boat, $asset, $parts, $patterns);

        $variants = is_array($asset?->inspection_metadata['material_variants'] ?? null)
            ? array_values($asset->inspection_metadata['material_variants'])
            : [];

        return [
            'parts' => $parts,
            'default_colors' => $this->resolveDefaultColorsMap($parts, $schema),
            'material_variants' => $variants,
            'design_patterns' => $patterns,
            'supported_patterns' => collect($patterns)->pluck('code')->values()->all(),
            'stickers' => $stickers,
            'default_configuration' => $defaultConfig['configuration'],
            'default_camera_view' => $defaultConfig['default_camera_view'],
            'features' => $schema['features'] ?? [
                'design_patterns' => true,
                'boat_name' => true,
                'stickers' => true,
                'custom_logo' => true,
            ],
        ];
    }

    /**
     * Resolve active customizable parts for a 3D model asset, with allowed colours.
     *
     * @return list<array<string, mixed>>
     */
    public function resolveParts(BoatModelAsset $asset): array
    {
        $asset->loadMissing(['parts.colors']);
        $globalColors = Color::query()->active()->ordered()->get();

        $activeParts = $asset->parts
            ->filter(fn ($part) => $part->is_active)
            ->sortBy([['sort_order', 'asc'], ['id', 'asc']])
            ->values();

        if ($activeParts->isNotEmpty()) {
            return $activeParts->map(function ($part) use ($globalColors) {
                $partColors = $part->colors
                    ->filter(fn (Color $color) => $color->is_active)
                    ->sortBy([['sort_order', 'asc'], ['id', 'asc']])
                    ->values();

                $effectiveColors = $partColors->isNotEmpty() ? $partColors : $globalColors;

                return [
                    'key' => $part->part_key,
                    'label' => $part->display_name,
                    'category' => str_starts_with($part->part_key, 'Design_') ? 'design' : 'structure',
                    'meshes' => $part->mesh_names ?? [],
                    'materials' => $part->material_names ?? [],
                    'defaultColor' => strtoupper((string) $part->default_color),
                    'allowCustomHex' => (bool) $part->allow_custom_hex,
                    'isCustomizable' => (bool) $part->is_customizable,
                    'allowedColors' => $effectiveColors->map(fn (Color $c) => [
                        'id' => $c->id,
                        'name' => $c->name,
                        'code' => $c->code,
                        'hex' => strtoupper((string) $c->hex_code),
                    ])->values()->all(),
                ];
            })->all();
        }

        $schema = is_array($asset->customization_schema) ? $asset->customization_schema : [];
        $schemaParts = $schema['parts'] ?? [];
        $schemaDefaults = $schema['default_colors'] ?? [];

        if (! is_array($schemaParts) || $schemaParts === []) {
            return [];
        }

        $globalSwatches = $globalColors->map(fn (Color $c) => [
            'id' => $c->id,
            'name' => $c->name,
            'code' => $c->code,
            'hex' => strtoupper((string) $c->hex_code),
        ])->values()->all();

        $result = [];
        foreach ($schemaParts as $part) {
            if (! is_array($part) || ! isset($part['key']) || ! is_string($part['key'])) {
                continue;
            }
            $key = $part['key'];
            $result[] = [
                'key' => $key,
                'label' => (string) ($part['label'] ?? $key),
                'category' => (string) ($part['category'] ?? (str_starts_with($key, 'Design_') ? 'design' : 'structure')),
                'meshes' => array_values(array_filter($part['meshes'] ?? [], 'is_string')),
                'materials' => [],
                'defaultColor' => strtoupper((string) ($schemaDefaults[$key] ?? '#2563EB')),
                'allowCustomHex' => (bool) ($part['allow_custom_hex'] ?? true),
                'isCustomizable' => (bool) ($part['is_customizable'] ?? true),
                'allowedColors' => $globalSwatches,
            ];
        }

        return $result;
    }

    /**
     * Resolve active, compatible design patterns for the boat model & asset.
     *
     * @return list<array<string, mixed>>
     */
    public function resolveDesignPatterns(BoatModel $boat, ?BoatModelAsset $asset, bool $apiUrls = false): array
    {
        $hasUvMap = (bool) ($asset?->inspection_metadata['has_uv_map'] ?? false);

        /** @var Collection<int, DesignPattern> $patterns */
        $hasBoatAssignments = $boat->designPatterns()->exists();

        if ($hasBoatAssignments) {
            $patterns = $boat->designPatterns()
                ->where('design_patterns.is_active', true)
                ->where(function ($query) use ($asset) {
                    $query->whereNull('boat_model_design_patterns.boat_model_asset_id');
                    if ($asset !== null) {
                        $query->orWhere('boat_model_design_patterns.boat_model_asset_id', $asset->id);
                    }
                })
                ->ordered()
                ->get();
        } else {
            $patterns = DesignPattern::query()->active()->ordered()->get();
        }

        $patterns = $patterns
            ->filter(fn (DesignPattern $pattern) => $pattern->renderer_type !== 'uv_mask' || $hasUvMap)
            ->values();

        if ($patterns->isNotEmpty()) {
            return $patterns->map(fn (DesignPattern $p) => $this->formatPattern($p, $apiUrls))->all();
        }

        if ($hasBoatAssignments) {
            return [];
        }

        // Prototype fallback if design_patterns table has not been seeded yet
        $schemaPatterns = $asset?->customization_schema['supported_patterns'] ?? [
            'plain',
            'classic_stripe',
            'wave',
            'arrow',
            'shark',
            'multi_colour',
        ];

        $fallbackMeta = [
            'plain' => ['Plain Design', 'Clean factory hull gelcoat without hull graphics.', '#2563EB', '#FFFFFF', '#0891B2'],
            'classic_stripe' => ['Classic Stripe Design', 'Traditional twin sheerline stripes along port and starboard hull sides.', '#06B6D4', '#FFFFFF', '#DC2626'],
            'wave' => ['Wave Design', 'Sweeping ocean swell motif tailored for coastal and offshore trawlers.', '#0891B2', '#E0F2FE', '#F59E0B'],
            'arrow' => ['Arrow Design', 'Forward-pointing speed spear tapering smoothly toward the bow.', '#126B9A', '#FFFFFF', '#F59E0B'],
            'shark' => ['Shark Design', 'Bold shark-inspired bow markings for deep-sea fishing vessels.', '#092D40', '#FFFFFF', '#EF4444'],
            'multi_colour' => ['Multi-Colour Design', 'Multi-zone colour blocks spanning sheerline, midsection, and trim.', '#2563EB', '#F59E0B', '#DC2626'],
        ];

        $list = [];
        foreach ((array) $schemaPatterns as $idx => $code) {
            $code = (string) $code;
            $meta = $fallbackMeta[$code] ?? [$code, '', '#06B6D4', '#FFFFFF', '#DC2626'];
            $list[] = [
                'id' => null,
                'code' => $code,
                'name' => $meta[0],
                'description' => $meta[1],
                'preview_image_url' => null,
                'renderer_type' => 'procedural',
                'mask_image_url' => null,
                'primary_default_color' => $meta[2],
                'secondary_default_color' => $meta[3],
                'accent_default_color' => $meta[4],
                'customizable_channels' => ['primary', 'secondary', 'accent'],
                'sort_order' => $idx + 1,
            ];
        }

        return $list;
    }

    /**
     * Resolve active, compatible stickers for the boat model & asset.
     *
     * @return list<array<string, mixed>>
     */
    public function resolveStickers(BoatModel $boat, ?BoatModelAsset $asset, bool $apiUrls = false): array
    {
        $hasBoatAssignments = $boat->stickers()->exists();

        if ($hasBoatAssignments) {
            $stickers = $boat->stickers()
                ->where('stickers.is_active', true)
                ->where(function ($query) use ($asset) {
                    $query->whereNull('boat_model_stickers.boat_model_asset_id');
                    if ($asset !== null) {
                        $query->orWhere('boat_model_stickers.boat_model_asset_id', $asset->id);
                    }
                })
                ->ordered()
                ->get();
        } else {
            $stickers = Sticker::query()->active()->ordered()->get();
        }

        return $stickers->map(function (Sticker $sticker) use ($apiUrls) {
            $imageUrl = $sticker->image_path
                ? ($apiUrls ? PublicAssetUrl::api($sticker->image_path) : PublicAssetUrl::web($sticker->image_path))
                : null;

            return [
                'id' => $sticker->id,
                'code' => $sticker->code,
                'name' => $sticker->name,
                'category' => $sticker->category,
                'image_url' => $imageUrl,
                'default_scale' => (float) $sticker->default_scale,
                'default_rotation' => (int) $sticker->default_rotation,
                'supports_color_customization' => (bool) $sticker->supports_color_customization,
                'sort_order' => (int) $sticker->sort_order,
            ];
        })->values()->all();
    }

    /**
     * Resolve the initial default configuration and camera view for a boat model & asset.
     *
     * @param  list<array<string, mixed>>  $parts
     * @param  list<array<string, mixed>>  $patterns
     * @return array{configuration: array<string, mixed>, default_camera_view: string}
     */
    public function resolveDefaultConfiguration(
        BoatModel $boat,
        ?BoatModelAsset $asset,
        array $parts = [],
        array $patterns = [],
    ): array {
        $asset?->loadMissing('defaultConfiguration');

        $schema = is_array($asset?->customization_schema) ? $asset->customization_schema : [];
        $defaultColors = $this->resolveDefaultColorsMap($parts, $schema);
        $firstPatternCode = $patterns[0]['code'] ?? ($schema['supported_patterns'][0] ?? 'classic_stripe');

        $savedDefault = $asset?->defaultConfiguration;
        if ($savedDefault !== null && is_array($savedDefault->configuration)) {
            $cfg = $savedDefault->configuration;

            return [
                'configuration' => [
                    'schemaVersion' => (int) ($cfg['schemaVersion'] ?? 2),
                    'boatModelSlug' => $boat->slug,
                    'modelVersion' => $asset?->asset_version ?? '1.0.0',
                    'colors' => array_merge($defaultColors, is_array($cfg['colors'] ?? null) ? $cfg['colors'] : []),
                    'designPattern' => array_merge([
                        'patternId' => $firstPatternCode,
                        'primaryColor' => $defaultColors['Design_01'] ?? '#06B6D4',
                        'secondaryColor' => $defaultColors['Design_02'] ?? '#FFFFFF',
                        'accentColor' => $defaultColors['Design_03'] ?? '#DC2626',
                    ], is_array($cfg['designPattern'] ?? null) ? $cfg['designPattern'] : []),
                    'boatName' => is_array($cfg['boatName'] ?? null) ? $cfg['boatName'] : [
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
                    'stickers' => is_array($cfg['stickers'] ?? null) ? $cfg['stickers'] : [],
                    'customLogo' => null,
                ],
                'default_camera_view' => (string) ($savedDefault->default_camera_view ?? 'perspective'),
            ];
        }

        return [
            'configuration' => [
                'schemaVersion' => 2,
                'boatModelSlug' => $boat->slug,
                'modelVersion' => $asset?->asset_version ?? '1.0.0',
                'colors' => $defaultColors,
                'designPattern' => [
                    'patternId' => $firstPatternCode,
                    'primaryColor' => $defaultColors['Design_01'] ?? '#06B6D4',
                    'secondaryColor' => $defaultColors['Design_02'] ?? '#FFFFFF',
                    'accentColor' => $defaultColors['Design_03'] ?? '#DC2626',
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
            'default_camera_view' => 'perspective',
        ];
    }

    /**
     * Build a strict neutral, plain original boat configuration without any previous
     * customer name, decorative patterns, stickers, or custom logos.
     *
     * @param  list<array<string, mixed>>  $parts
     * @return array<string, mixed>
     */
    public function resolvePlainStudioDefaults(
        BoatModel $boat,
        ?BoatModelAsset $asset = null,
        array $parts = [],
    ): array {
        $asset ??= $boat->activeAsset;
        $parts = $parts !== [] ? $parts : ($asset ? $this->resolveParts($asset) : []);
        $schema = is_array($asset?->customization_schema) ? $asset->customization_schema : [];
        $defaultColors = $this->resolveDefaultColorsMap($parts, $schema);

        $hasVariants = is_array($asset?->inspection_metadata['material_variants'] ?? null)
            && count($asset->inspection_metadata['material_variants']) > 0;

        return [
            'schemaVersion' => 2,
            'boatModelSlug' => $boat->slug,
            'modelVersion' => $asset?->asset_version ?? '1.0.0',
            'materialVariant' => $hasVariants ? 'plain' : null,
            'colors' => $defaultColors,
            'designPattern' => [
                'patternId' => 'plain',
                'primaryColor' => $defaultColors['Design_01'] ?? '#06B6D4',
                'secondaryColor' => $defaultColors['Design_02'] ?? '#FFFFFF',
                'accentColor' => $defaultColors['Design_03'] ?? '#DC2626',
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
        ];
    }

    /**
     * @param  list<array<string, mixed>>  $parts
     * @param  array<string, mixed>  $schema
     * @return array<string, string>
     */
    private function resolveDefaultColorsMap(array $parts, array $schema): array
    {
        $map = [];
        if (is_array($schema['default_colors'] ?? null)) {
            foreach ($schema['default_colors'] as $key => $hex) {
                if (is_string($key) && is_string($hex)) {
                    $map[$key] = strtoupper($hex);
                }
            }
        }

        foreach ($parts as $part) {
            if (isset($part['key'], $part['defaultColor']) && is_string($part['key']) && is_string($part['defaultColor'])) {
                $map[$part['key']] = strtoupper($part['defaultColor']);
            }
        }

        return $map;
    }

    /**
     * @return array<string, mixed>
     */
    private function formatPattern(DesignPattern $pattern, bool $apiUrls): array
    {
        $previewUrl = $pattern->preview_image_path
            ? ($apiUrls ? PublicAssetUrl::api($pattern->preview_image_path) : PublicAssetUrl::web($pattern->preview_image_path))
            : null;
        $maskUrl = $pattern->mask_image_path
            ? ($apiUrls ? PublicAssetUrl::api($pattern->mask_image_path) : PublicAssetUrl::web($pattern->mask_image_path))
            : null;

        return [
            'id' => $pattern->id,
            'code' => $pattern->code,
            'name' => $pattern->name,
            'description' => $pattern->description,
            'preview_image_url' => $previewUrl,
            'renderer_type' => $pattern->renderer_type,
            'mask_image_url' => $maskUrl,
            'primary_default_color' => strtoupper((string) $pattern->primary_default_color),
            'secondary_default_color' => strtoupper((string) $pattern->secondary_default_color),
            'accent_default_color' => strtoupper((string) $pattern->accent_default_color),
            'customizable_channels' => $pattern->customizable_channels ?? ['primary', 'secondary', 'accent'],
            'sort_order' => (int) $pattern->sort_order,
        ];
    }
}
