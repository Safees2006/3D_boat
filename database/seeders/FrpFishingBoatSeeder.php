<?php

namespace Database\Seeders;

use App\Models\BoatCategory;
use App\Models\BoatDefaultConfiguration;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatPart;
use App\Models\Color;
use App\Models\DesignPattern;
use App\Models\Sticker;
use App\Models\User;
use App\Services\Admin\AdminBoatPartService;
use App\Services\BoatConfiguratorOptionsService;
use App\Services\GlbInspector;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class FrpFishingBoatSeeder extends Seeder
{
    public const DEPLOYED_GLB_PATH = 'storage/boat-models/assets/frp-fishing-boat-v1.glb';

    public const MODEL_SLUG = 'frp-21-fishing-boat';

    public function run(): void
    {
        $absolutePath = storage_path('app/public/boat-models/assets/frp-fishing-boat-v1.glb');
        if (! is_file($absolutePath)) {
            $this->command?->warn("Deployed GLB missing at {$absolutePath}. Run deployment copy first.");

            return;
        }

        // Ensure neutral Plain Boat gelcoat swatches exist without overwriting existing swatches
        $neutralColors = [
            ['code' => 'GELCOAT-OFFWHITE', 'name' => 'Gelcoat Off-White', 'hex_code' => '#F4F7FA'],
            ['code' => 'ICE-GREY', 'name' => 'Ice Grey Liner', 'hex_code' => '#E2E8F0'],
            ['code' => 'CHALK-SLATE', 'name' => 'Chalk Slate', 'hex_code' => '#CBD5E1'],
            ['code' => 'NEUTRAL-TRIM', 'name' => 'Neutral Trim Grey', 'hex_code' => '#94A3B8'],
        ];
        foreach ($neutralColors as $idx => $entry) {
            Color::query()->updateOrCreate(
                ['code' => $entry['code']],
                [
                    'name' => $entry['name'],
                    'hex_code' => $entry['hex_code'],
                    'description' => 'Neutral factory Plain Boat FRP finish.',
                    'sort_order' => 20 + $idx,
                    'is_active' => true,
                ],
            );
        }

        $inspector = app(GlbInspector::class);
        $inspection = $inspector->inspectPath($absolutePath);
        if (! is_array($inspection)) {
            throw new \RuntimeException('Failed to inspect frp-fishing-boat-v1.glb');
        }

        $category = BoatCategory::query()->firstOrCreate(
            ['slug' => 'frp-fishing-boats'],
            [
                'name' => 'FRP Fishing Boats',
                'description' => 'Traditional Sri Lankan fiberglass-reinforced plastic fishing vessels.',
                'sort_order' => 1,
                'is_active' => true,
            ],
        );

        $adminId = User::query()
            ->where('role', User::ROLE_ADMIN)
            ->where('is_active', true)
            ->value('id');

        DB::transaction(function () use ($category, $inspection, $adminId) {
            // Keep historical prototype records untouched while ensuring FRP 21 takes default slot #1
            BoatModel::query()
                ->where('slug', 'fishing-boat-prototype')
                ->where('sort_order', '<', 50)
                ->update(['sort_order' => 50]);

            $boat = BoatModel::query()->updateOrCreate(
                ['slug' => self::MODEL_SLUG],
                [
                    'boat_category_id' => $category->id,
                    'name' => 'FRP 21 Fishing Boat',
                    'model_number' => 'FRP-21',
                    'description' => 'Authoritative photo-based 3D visualization model for a 21 ft Sri Lankan FRP fishing vessel with 6 KHR factory finish variants and 17 customizable structural parts.',
                    'material' => 'Fiberglass Reinforced Plastic (FRP)',
                    'capacity' => null,
                    'engine_compatibility' => null,
                    'length' => null,
                    'width' => null,
                    'height' => null,
                    'measurement_unit' => 'm',
                    'specifications' => [
                        'Nominal Class' => '21 ft FRP Fishing Boat (visualization reference; not manufacturing CAD tolerances)',
                        'Source Root Node' => 'FRP 21  |  Entire boat',
                        'Geometry Profile' => '127 meshes / 138 primitives / 119,095 triangles',
                        'UV Decoration Surfaces' => '38 primitives with TEXCOORD_0 (hull shell, transom, foredeck, bow rail, spray deflector, stern wings)',
                    ],
                    'thumbnail_path' => 'images/boats/fishing-boat-prototype-main.jpg',
                    'is_featured' => true,
                    'is_active' => true,
                    'is_published' => true,
                    'sort_order' => 1,
                ],
            );

            BoatModelAsset::query()
                ->where('boat_model_id', $boat->id)
                ->where('asset_version', '!=', '1.0.0')
                ->update(['is_active' => false]);

            $asset = BoatModelAsset::query()->updateOrCreate(
                [
                    'boat_model_id' => $boat->id,
                    'asset_version' => '1.0.0',
                ],
                [
                    'glb_path' => self::DEPLOYED_GLB_PATH,
                    'uploaded_by' => $adminId,
                    'file_size' => (int) ($inspection['file_size'] ?? 6159068),
                    'orientation' => ['rotationX' => 0, 'rotationY' => 0, 'rotationZ' => 0],
                    'scale' => 1.0,
                    'inspection_metadata' => $inspection,
                    'is_active' => true,
                    'notes' => 'Primary authoritative FRP_Fishing_Boat(1).glb with KHR_materials_variants & KHR_materials_clearcoat.',
                ],
            );

            // Detect and register all 17 FRP 21 structural/appearance parts
            $partService = app(AdminBoatPartService::class);
            $partService->seedDetectedGroups($asset);

            $allActiveColorIds = Color::query()->active()->pluck('id')->all();
            $parts = BoatPart::query()->where('boat_model_asset_id', $asset->id)->get();
            foreach ($parts as $part) {
                $part->colors()->sync($allActiveColorIds);
            }
            $partService->syncAssetCustomizationSchema($asset);

            // Attach all active design patterns & stickers to FRP 21
            $patternIds = DesignPattern::query()->where('is_active', true)->pluck('id')->all();
            if ($patternIds !== []) {
                $syncPatterns = [];
                foreach ($patternIds as $pid) {
                    $syncPatterns[$pid] = ['boat_model_asset_id' => $asset->id];
                }
                $boat->designPatterns()->sync($syncPatterns);
            }

            $stickerIds = Sticker::query()->where('is_active', true)->pluck('id')->all();
            if ($stickerIds !== []) {
                $syncStickers = [];
                foreach ($stickerIds as $sid) {
                    $syncStickers[$sid] = ['boat_model_asset_id' => $asset->id];
                }
                $boat->stickers()->sync($syncStickers);
            }

            $plainConfig = app(BoatConfiguratorOptionsService::class)
                ->resolvePlainStudioDefaults($boat, $asset);

            BoatDefaultConfiguration::query()->updateOrCreate(
                ['boat_model_asset_id' => $asset->id],
                [
                    'boat_model_id' => $boat->id,
                    'configuration' => $plainConfig,
                    'default_camera_view' => 'perspective',
                    'updated_by' => $adminId,
                ],
            );
        });
    }
}
