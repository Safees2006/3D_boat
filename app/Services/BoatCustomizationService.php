<?php

namespace App\Services;

use App\Enums\CustomizationAssetType;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\CustomizationRequestAsset;
use App\Models\DesignPattern;
use App\Models\Sticker;
use App\Models\User;
use App\Policies\CustomizationRequestAssetPolicy;
use Illuminate\Validation\ValidationException;

class BoatCustomizationService
{
    public const ALLOWED_FONT_FAMILIES = [
        'sans',
        'serif',
        'display',
        'mono',
        'tamil',
        'sinhala',
    ];

    public const ALLOWED_FONT_WEIGHTS = ['400', '600', '700', '800'];

    public const ALLOWED_SIDES = ['left', 'right', 'both'];

    public const ALLOWED_PATTERNS = [
        'plain',
        'classic_stripe',
        'wave',
        'arrow',
        'shark',
        'multi_colour',
    ];

    public const ALLOWED_STICKER_IDS = [
        'fish-sailfish',
        'fish-tuna',
        'shark-great-white',
        'shark-fin',
        'dolphin-leap',
        'dolphin-twin',
        'anchor-classic',
        'anchor-shield',
        'marine-compass',
        'marine-wheel',
        'decorative-wave-ribbon',
        'decorative-star-crest',
    ];

    public const DEFAULT_PART_KEYS = [
        'Hull_Main',
        'Hull_Bottom',
        'Interior',
        'Bow',
        'Stern',
        'Gunwale',
        'Rubber_Beading',
        'Design_01',
        'Design_02',
        'Design_03',
    ];

    public function __construct(
        private CustomizationRequestAssetPolicy $assetPolicy,
    ) {}

    /**
     * Validate customization configuration strictly against the boat model's
     * active 3D asset schema and return a clean normalized array.
     *
     * @param  array<string, mixed>  $configuration
     * @param  list<string>  $guestTokens
     * @return array{normalized: array<string, mixed>, logoAsset: ?CustomizationRequestAsset}
     */
    public function validateAndNormalize(
        BoatModel $boatModel,
        BoatModelAsset $asset,
        array $configuration,
        ?User $user = null,
        array $guestTokens = [],
    ): array {
        $schema = $asset->customization_schema ?? [];

        $schemaVersion = (int) ($configuration['schemaVersion'] ?? 2);
        if ($schemaVersion !== 2) {
            throw ValidationException::withMessages([
                'configuration.schemaVersion' => ['Unsupported customization schema version.'],
            ]);
        }

        $submittedModelVersion = (string) ($configuration['modelVersion'] ?? $asset->asset_version);
        if ($submittedModelVersion !== $asset->asset_version) {
            throw ValidationException::withMessages([
                'configuration.modelVersion' => ['Customization model version does not match the active 3D boat asset.'],
            ]);
        }

        // Validate Colors against model parts
        /** @var BoatConfiguratorOptionsService $optionsService */
        $optionsService = app(BoatConfiguratorOptionsService::class);
        $resolvedParts = $optionsService->resolveParts($asset);
        $partsByKey = collect($resolvedParts)->keyBy('key');

        $allowedPartKeys = $resolvedParts !== []
            ? array_values($partsByKey->keys()->map(fn ($k) => (string) $k)->all())
            : $this->resolveAllowedPartKeys($schema);

        $defaultColors = $schema['default_colors'] ?? [];
        foreach ($resolvedParts as $part) {
            if (isset($part['key'], $part['defaultColor'])) {
                $defaultColors[(string) $part['key']] = strtoupper((string) $part['defaultColor']);
            }
        }

        $submittedColors = $configuration['colors'] ?? null;

        if (! is_array($submittedColors)) {
            throw ValidationException::withMessages([
                'configuration.colors' => ['Boat part colours are required.'],
            ]);
        }

        $normalizedColors = [];
        $designPatternColorsEnabled = ($schema['features']['design_patterns'] ?? true) !== false;
        foreach ($submittedColors as $partKey => $hex) {
            if (! in_array($partKey, $allowedPartKeys, true)) {
                $isUnmappedPatternChannel = $designPatternColorsEnabled
                    && in_array($partKey, ['Design_01', 'Design_02', 'Design_03'], true);

                if (! $isUnmappedPatternChannel) {
                    throw ValidationException::withMessages([
                        "configuration.colors.{$partKey}" => ["Part '{$partKey}' is not supported by this boat model."],
                    ]);
                }
            }

            $normalizedHex = $this->normalizeHex($hex, "configuration.colors.{$partKey}");
            $partMeta = $partsByKey->get($partKey);
            if (is_array($partMeta) && ($partMeta['isCustomizable'] ?? true) === false) {
                $fixedColor = strtoupper((string) ($partMeta['defaultColor'] ?? $normalizedHex));
                if ($normalizedHex !== $fixedColor) {
                    throw ValidationException::withMessages([
                        "configuration.colors.{$partKey}" => ["Part '{$partKey}' is locked and cannot be recoloured."],
                    ]);
                }
            } elseif (
                is_array($partMeta)
                && ($partMeta['allowCustomHex'] ?? true) === false
                && ! empty($partMeta['allowedColors'])
            ) {
                $allowedHexes = array_map(
                    fn ($c) => strtoupper((string) ($c['hex'] ?? '')),
                    $partMeta['allowedColors'],
                );
                if (! in_array($normalizedHex, $allowedHexes, true)) {
                    throw ValidationException::withMessages([
                        "configuration.colors.{$partKey}" => ["Selected colour {$normalizedHex} is not enabled for {$partKey}. Choose from the approved swatches."],
                    ]);
                }
            }

            $normalizedColors[$partKey] = $normalizedHex;
        }

        foreach ($allowedPartKeys as $requiredKey) {
            if (! array_key_exists($requiredKey, $normalizedColors) && isset($defaultColors[$requiredKey])) {
                $normalizedColors[$requiredKey] = strtoupper((string) $defaultColors[$requiredKey]);
            }
        }

        // Validate Design Pattern dynamically against DB & asset compatibility
        $hasDbPatterns = DesignPattern::query()->exists() || $boatModel->designPatterns()->exists();
        if ($hasDbPatterns) {
            $supportedPatterns = collect($optionsService->resolveDesignPatterns($boatModel, $asset))
                ->pluck('code')
                ->map(fn ($code) => (string) $code)
                ->all();
        } else {
            $supportedPatterns = $schema['supported_patterns'] ?? self::ALLOWED_PATTERNS;
        }

        $pattern = $configuration['designPattern'] ?? [];
        if (! is_array($pattern)) {
            throw ValidationException::withMessages([
                'configuration.designPattern' => ['Invalid design pattern configuration.'],
            ]);
        }

        $patternId = (string) ($pattern['patternId'] ?? ($supportedPatterns[0] ?? 'classic_stripe'));
        $isKnownPattern = $hasDbPatterns
            ? in_array($patternId, $supportedPatterns, true)
            : (in_array($patternId, $supportedPatterns, true) && in_array($patternId, self::ALLOWED_PATTERNS, true));

        if (! $isKnownPattern) {
            throw ValidationException::withMessages([
                'configuration.designPattern.patternId' => ["Design pattern '{$patternId}' is not supported or active for this boat model."],
            ]);
        }

        $normalizedPattern = [
            'patternId' => $patternId,
            'primaryColor' => $this->normalizeHex(
                $pattern['primaryColor'] ?? $normalizedColors['Design_01'] ?? '#06B6D4',
                'configuration.designPattern.primaryColor',
            ),
            'secondaryColor' => $this->normalizeHex(
                $pattern['secondaryColor'] ?? $normalizedColors['Design_02'] ?? '#FFFFFF',
                'configuration.designPattern.secondaryColor',
            ),
            'accentColor' => $this->normalizeHex(
                $pattern['accentColor'] ?? $normalizedColors['Design_03'] ?? '#DC2626',
                'configuration.designPattern.accentColor',
            ),
        ];

        // Validate Boat Name
        $boatName = $this->validateBoatName($configuration['boatName'] ?? []);

        // Validate Stickers against active DB / built-in sticker codes
        $stickers = $this->validateStickers($configuration['stickers'] ?? [], $boatModel, $asset, $optionsService);

        // Validate optional KHR_materials_variants preset selection ('plain' or 'variant:<idx>')
        $materialVariant = null;
        if (isset($configuration['materialVariant']) && $configuration['materialVariant'] !== null && $configuration['materialVariant'] !== '') {
            $requestedVariant = trim((string) $configuration['materialVariant']);
            $allowedVariantCodes = collect($asset->inspection_metadata['material_variants'] ?? [])
                ->pluck('code')
                ->filter(fn ($v) => is_string($v) && $v !== '')
                ->values()
                ->all();

            if ($requestedVariant !== 'plain' && ! in_array($requestedVariant, $allowedVariantCodes, true)) {
                throw ValidationException::withMessages([
                    'configuration.materialVariant' => ["Unsupported material variant '{$requestedVariant}' for this 3D boat asset."],
                ]);
            }

            $materialVariant = $requestedVariant;
        }

        // Validate Custom Logo Metadata & Ownership
        [$normalizedLogo, $logoAsset] = $this->validateCustomLogo(
            $configuration['customLogo'] ?? null,
            $user,
            $guestTokens,
        );

        return [
            'normalized' => [
                'schemaVersion' => 2,
                'boatModelSlug' => $boatModel->slug,
                'modelVersion' => $asset->asset_version,
                'materialVariant' => $materialVariant,
                'colors' => $normalizedColors,
                'designPattern' => $normalizedPattern,
                'boatName' => $boatName,
                'stickers' => $stickers,
                'customLogo' => $normalizedLogo,
                'updatedAt' => now()->toIso8601String(),
            ],
            'logoAsset' => $logoAsset,
        ];
    }

    /**
     * @param  array<string, mixed>  $schema
     * @return list<string>
     */
    private function resolveAllowedPartKeys(array $schema): array
    {
        if (! empty($schema['parts']) && is_array($schema['parts'])) {
            $keys = [];
            foreach ($schema['parts'] as $part) {
                if (is_array($part) && isset($part['key']) && is_string($part['key'])) {
                    $keys[] = $part['key'];
                }
            }
            if ($keys !== []) {
                return $keys;
            }
        }

        if (! empty($schema['default_colors']) && is_array($schema['default_colors'])) {
            return array_keys($schema['default_colors']);
        }

        return self::DEFAULT_PART_KEYS;
    }

    private function normalizeHex(mixed $value, string $field): string
    {
        if (! is_string($value) || ! preg_match('/^#[0-9A-Fa-f]{6}$/', trim($value))) {
            throw ValidationException::withMessages([
                $field => ['Colour must be a valid 6-digit HEX code (e.g. #2563EB).'],
            ]);
        }

        return strtoupper(trim($value));
    }

    /**
     * @return array<string, mixed>
     */
    private function validateBoatName(mixed $input): array
    {
        if (! is_array($input)) {
            throw ValidationException::withMessages([
                'configuration.boatName' => ['Invalid boat name configuration.'],
            ]);
        }

        $text = isset($input['text']) ? (string) $input['text'] : '';
        if (mb_strlen($text) > 32) {
            throw ValidationException::withMessages([
                'configuration.boatName.text' => ['Boat name may not exceed 32 characters.'],
            ]);
        }

        $fontFamily = (string) ($input['fontFamily'] ?? 'sans');
        if (! in_array($fontFamily, self::ALLOWED_FONT_FAMILIES, true)) {
            throw ValidationException::withMessages([
                'configuration.boatName.fontFamily' => ['Unsupported boat name font family.'],
            ]);
        }

        $fontWeight = (string) ($input['fontWeight'] ?? '700');
        if (! in_array($fontWeight, self::ALLOWED_FONT_WEIGHTS, true)) {
            throw ValidationException::withMessages([
                'configuration.boatName.fontWeight' => ['Unsupported boat name font weight.'],
            ]);
        }

        $side = (string) ($input['side'] ?? 'both');
        if (! in_array($side, self::ALLOWED_SIDES, true)) {
            throw ValidationException::withMessages([
                'configuration.boatName.side' => ['Invalid boat side selection.'],
            ]);
        }

        $fontSize = (int) ($input['fontSize'] ?? 42);
        $positionX = (float) ($input['positionX'] ?? 52);
        $positionY = (float) ($input['positionY'] ?? 42);
        $rotation = (float) ($input['rotation'] ?? 0);

        if ($fontSize < 12 || $fontSize > 96) {
            throw ValidationException::withMessages([
                'configuration.boatName.fontSize' => ['Boat name font size is out of bounds.'],
            ]);
        }

        if ($positionX < 0 || $positionX > 100 || $positionY < 0 || $positionY > 100) {
            throw ValidationException::withMessages([
                'configuration.boatName.positionX' => ['Boat name position must be between 0 and 100.'],
            ]);
        }

        if ($rotation < -180 || $rotation > 180) {
            throw ValidationException::withMessages([
                'configuration.boatName.rotation' => ['Boat name rotation must be between -180 and 180 degrees.'],
            ]);
        }

        return [
            'text' => $text,
            'fontFamily' => $fontFamily,
            'fontSize' => $fontSize,
            'fontWeight' => $fontWeight,
            'color' => $this->normalizeHex($input['color'] ?? '#FFFFFF', 'configuration.boatName.color'),
            'outlineColor' => $this->normalizeHex($input['outlineColor'] ?? '#0F172A', 'configuration.boatName.outlineColor'),
            'positionX' => $positionX,
            'positionY' => $positionY,
            'rotation' => $rotation,
            'side' => $side,
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function validateStickers(
        mixed $input,
        BoatModel $boatModel,
        BoatModelAsset $asset,
        BoatConfiguratorOptionsService $optionsService,
    ): array {
        if (! is_array($input)) {
            throw ValidationException::withMessages([
                'configuration.stickers' => ['Stickers must be an array.'],
            ]);
        }

        if (count($input) > 25) {
            throw ValidationException::withMessages([
                'configuration.stickers' => ['A maximum of 25 stickers can be placed on a single boat.'],
            ]);
        }

        $hasBoatAssignments = $boatModel->stickers()->exists();
        $hasDbStickers = Sticker::query()->exists() || $hasBoatAssignments;
        if ($hasDbStickers) {
            $dbAllowed = collect($optionsService->resolveStickers($boatModel, $asset))
                ->keyBy('code');
            $allowedCodes = $dbAllowed->keys()->map(fn ($c) => (string) $c)->all();
            if (! $hasBoatAssignments) {
                $inactiveCodes = Sticker::query()
                    ->where('is_active', false)
                    ->pluck('code')
                    ->all();
                $fallbackBuiltIns = array_values(array_diff(self::ALLOWED_STICKER_IDS, $inactiveCodes));
                $allowedCodes = array_values(array_unique([...$allowedCodes, ...$fallbackBuiltIns]));
            }
        } else {
            $dbAllowed = collect();
            $allowedCodes = self::ALLOWED_STICKER_IDS;
        }

        $normalized = [];
        foreach ($input as $index => $sticker) {
            if (! is_array($sticker)) {
                throw ValidationException::withMessages([
                    "configuration.stickers.{$index}" => ['Invalid sticker entry.'],
                ]);
            }

            $stickerId = (string) ($sticker['stickerId'] ?? '');
            if (! in_array($stickerId, $allowedCodes, true)) {
                throw ValidationException::withMessages([
                    "configuration.stickers.{$index}.stickerId" => ["Unsupported or inactive sticker identifier '{$stickerId}'."],
                ]);
            }

            $side = (string) ($sticker['side'] ?? 'both');
            if (! in_array($side, self::ALLOWED_SIDES, true)) {
                throw ValidationException::withMessages([
                    "configuration.stickers.{$index}.side" => ['Invalid sticker side selection.'],
                ]);
            }

            $positionX = (float) ($sticker['positionX'] ?? 50);
            $positionY = (float) ($sticker['positionY'] ?? 50);
            $size = (float) ($sticker['size'] ?? 46);
            $rotation = (float) ($sticker['rotation'] ?? 0);

            if ($positionX < 0 || $positionX > 100 || $positionY < 0 || $positionY > 100 || $size < 5 || $size > 100 || $rotation < -180 || $rotation > 180) {
                throw ValidationException::withMessages([
                    "configuration.stickers.{$index}" => ['Sticker placement or size is out of valid bounds.'],
                ]);
            }

            $matchedMeta = $dbAllowed->get($stickerId);
            $entry = [
                'id' => substr((string) ($sticker['id'] ?? "stk-{$index}"), 0, 64),
                'stickerId' => $stickerId,
                'color' => $this->normalizeHex($sticker['color'] ?? '#FFFFFF', "configuration.stickers.{$index}.color"),
                'positionX' => $positionX,
                'positionY' => $positionY,
                'size' => $size,
                'rotation' => $rotation,
                'side' => $side,
            ];

            if (is_array($matchedMeta) && ! empty($matchedMeta['image_url'])) {
                $entry['imageUrl'] = $matchedMeta['image_url'];
            }

            $normalized[] = $entry;
        }

        return $normalized;
    }

    /**
     * @param  list<string>  $guestTokens
     * @return array{0: ?array<string, mixed>, 1: ?CustomizationRequestAsset}
     */
    private function validateCustomLogo(
        mixed $input,
        ?User $user,
        array $guestTokens,
    ): array {
        if ($input === null) {
            return [null, null];
        }

        if (! is_array($input)) {
            throw ValidationException::withMessages([
                'configuration.customLogo' => ['Invalid custom logo metadata.'],
            ]);
        }

        foreach (['fileName', 'assetId'] as $key) {
            if (isset($input[$key]) && is_string($input[$key]) && (str_starts_with($input[$key], 'blob:') || str_starts_with($input[$key], 'data:'))) {
                throw ValidationException::withMessages([
                    "configuration.customLogo.{$key}" => ['Temporary browser URLs or base64 strings cannot be stored.'],
                ]);
            }
        }

        $asset = null;
        $assetUuid = $input['assetId'] ?? null;

        if ($assetUuid !== null && $assetUuid !== '') {
            $asset = CustomizationRequestAsset::query()
                ->with(['draft', 'customizationRequest'])
                ->where('uuid', (string) $assetUuid)
                ->where('asset_type', CustomizationAssetType::CustomLogo)
                ->first();

            if ($asset === null) {
                throw ValidationException::withMessages([
                    'configuration.customLogo.assetId' => ['Referenced custom logo asset does not exist.'],
                ]);
            }

            if (! $this->assetPolicy->view($user, $asset, $guestTokens)) {
                throw ValidationException::withMessages([
                    'configuration.customLogo.assetId' => ['You do not have permission to use this logo asset.'],
                ]);
            }
        }

        $side = (string) ($input['side'] ?? 'both');
        if (! in_array($side, self::ALLOWED_SIDES, true)) {
            throw ValidationException::withMessages([
                'configuration.customLogo.side' => ['Invalid custom logo side selection.'],
            ]);
        }

        $positionX = (float) ($input['positionX'] ?? 34);
        $positionY = (float) ($input['positionY'] ?? 52);
        $size = (float) ($input['size'] ?? 45);
        $rotation = (float) ($input['rotation'] ?? 0);

        if ($positionX < 0 || $positionX > 100 || $positionY < 0 || $positionY > 100 || $size < 5 || $size > 100 || $rotation < -180 || $rotation > 180) {
            throw ValidationException::withMessages([
                'configuration.customLogo' => ['Custom logo placement or size is out of valid bounds.'],
            ]);
        }

        return [
            [
                'assetId' => $asset?->uuid,
                'fileName' => substr((string) ($input['fileName'] ?? 'logo.png'), 0, 255),
                'mimeType' => $asset?->mime_type ?? (string) ($input['mimeType'] ?? 'image/png'),
                'fileSizeBytes' => $asset?->file_size ?? (int) ($input['fileSizeBytes'] ?? 0),
                'width' => $asset?->width ?? (int) ($input['width'] ?? 0),
                'height' => $asset?->height ?? (int) ($input['height'] ?? 0),
                'positionX' => $positionX,
                'positionY' => $positionY,
                'size' => $size,
                'rotation' => $rotation,
                'side' => $side,
            ],
            $asset,
        ];
    }
}
