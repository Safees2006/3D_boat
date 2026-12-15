<?php

namespace Database\Seeders;

use App\Models\BoatDefaultConfiguration;
use App\Models\BoatModel;
use App\Models\BoatPart;
use App\Models\Color;
use App\Models\DesignPattern;
use App\Models\Sticker;
use App\Services\Admin\AdminBoatPartService;
use App\Services\Admin\AdminDesignPatternService;
use App\Services\Admin\AdminStickerService;
use Illuminate\Database\Seeder;

class DynamicDesignSeeder extends Seeder
{
    /**
     * Seed marine colour catalogue, prototype customizable parts, procedural
     * design patterns, sticker library records, and default boat configuration.
     */
    public function run(): void
    {
        $colors = [
            ['code' => 'GELCOAT-WHITE', 'name' => 'Gelcoat White', 'hex_code' => '#FFFFFF'],
            ['code' => 'PEARL-IVORY', 'name' => 'Pearl Ivory', 'hex_code' => '#F1F5F9'],
            ['code' => 'CEYLON-BLUE', 'name' => 'Ceylon Ocean Blue', 'hex_code' => '#2563EB'],
            ['code' => 'HARBOR-NAVY', 'name' => 'Deep Harbor Navy', 'hex_code' => '#172554'],
            ['code' => 'LAGOON-CYAN', 'name' => 'Lagoon Cyan', 'hex_code' => '#06B6D4'],
            ['code' => 'SKY-SURF', 'name' => 'Sky Surf', 'hex_code' => '#4EACE5'],
            ['code' => 'SEAFOAM-TEAL', 'name' => 'Seafoam Teal', 'hex_code' => '#0D9488'],
            ['code' => 'EMERALD-COAST', 'name' => 'Emerald Coast', 'hex_code' => '#059669'],
            ['code' => 'SIGNAL-RED', 'name' => 'Signal Red', 'hex_code' => '#DC2626'],
            ['code' => 'BEACON-ORANGE', 'name' => 'Beacon Orange', 'hex_code' => '#EA580C'],
            ['code' => 'SUNBURST-YELLOW', 'name' => 'Sunburst Yellow', 'hex_code' => '#EAB308'],
            ['code' => 'SLATE-GRAPHITE', 'name' => 'Slate Graphite', 'hex_code' => '#334155'],
            ['code' => 'RUBBER-CHARCOAL', 'name' => 'Rubber Charcoal', 'hex_code' => '#181C21'],
            ['code' => 'JET-BLACK', 'name' => 'Jet Black', 'hex_code' => '#0F172A'],
        ];

        $colorIds = [];
        foreach ($colors as $idx => $entry) {
            $color = Color::query()->updateOrCreate(
                ['code' => $entry['code']],
                [
                    'name' => $entry['name'],
                    'hex_code' => $entry['hex_code'],
                    'description' => 'Marine-grade FRP gelcoat finish.',
                    'sort_order' => $idx + 1,
                    'is_active' => true,
                ],
            );
            $colorIds[] = $color->id;
        }

        $boat = BoatModel::query()
            ->with('activeAsset')
            ->where('slug', 'fishing-boat-prototype')
            ->first();

        $patternIds = [];
        foreach (AdminDesignPatternService::INITIAL_TEMPLATES as $idx => $tpl) {
            $pattern = DesignPattern::query()->updateOrCreate(
                ['code' => $tpl['code']],
                [
                    'name' => $tpl['name'],
                    'description' => $tpl['description'],
                    'renderer_type' => 'procedural',
                    'primary_default_color' => $tpl['primary'],
                    'secondary_default_color' => $tpl['secondary'],
                    'accent_default_color' => $tpl['accent'],
                    'customizable_channels' => ['primary', 'secondary', 'accent'],
                    'sort_order' => $idx + 1,
                    'is_active' => true,
                ],
            );
            $patternIds[] = $pattern->id;
        }

        $stickerIds = [];
        foreach (AdminStickerService::BUILT_IN_STICKERS as $idx => $stk) {
            $sticker = Sticker::query()->updateOrCreate(
                ['code' => $stk['code']],
                [
                    'name' => $stk['name'],
                    'category' => $stk['category'],
                    'default_scale' => 1.0,
                    'default_rotation' => 0,
                    'supports_color_customization' => true,
                    'sort_order' => $idx + 1,
                    'is_active' => true,
                ],
            );
            $stickerIds[] = $sticker->id;
        }

        if ($boat === null || $boat->activeAsset === null) {
            return;
        }

        $asset = $boat->activeAsset;
        if (BoatPart::query()->where('boat_model_asset_id', $asset->id)->doesntExist()) {
            app(AdminBoatPartService::class)->seedDetectedGroups($asset);
        }

        // Attach approved marine colours cleanly to every prototype part without wiping custom assignments
        $parts = $asset->parts()->get();
        foreach ($parts as $part) {
            if ($part->colors()->doesntExist()) {
                $part->colors()->syncWithoutDetaching($colorIds);
            }
        }

        $boat->designPatterns()->syncWithoutDetaching(
            collect($patternIds)->mapWithKeys(fn ($id) => [$id => ['boat_model_asset_id' => $asset->id]])->all()
        );
        $boat->stickers()->syncWithoutDetaching(
            collect($stickerIds)->mapWithKeys(fn ($id) => [$id => ['boat_model_asset_id' => $asset->id]])->all()
        );

        BoatDefaultConfiguration::query()->firstOrCreate(
            ['boat_model_asset_id' => $asset->id],
            [
                'boat_model_id' => $boat->id,
                'default_camera_view' => 'perspective',
                'configuration' => [
                    'schemaVersion' => 2,
                    'boatModelSlug' => $boat->slug,
                    'modelVersion' => $asset->asset_version,
                    'colors' => [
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
                    ],
                    'designPattern' => [
                        'patternId' => 'classic_stripe',
                        'primaryColor' => '#06B6D4',
                        'secondaryColor' => '#FFFFFF',
                        'accentColor' => '#DC2626',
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
            ],
        );
    }
}
