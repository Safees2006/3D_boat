# 3D Model Guidelines — BoatCraft (Blender & GLB/GLTF)

These standards ensure every 3D boat model and accessory exported from Blender integrates reliably with **Three.js**, **React Three Fiber**, **React Three Drei**, and mobile WebView/Flutter viewers.

## 1. File Format & Export Settings

- **Required Format**: Binary **GLB (`.glb`)** (glTF 2.0 binary with embedded textures/buffers, or Draco/Meshopt compressed `.glb` once decoder assets are configured in Phase 05).
- **Coordinate System & Scale**:
  - **Up Axis**: `+Y` up (Blender glTF exporter `+Y Up` enabled).
  - **Units**: `1 Blender unit = 1 meter`.
  - **Orientation**: Boat bow facing `+Z` (or standardized consistently across all models), beam centered on `X = 0`, nominal waterline at `Y = 0`.
- **Transforms**: Apply all object transforms (`Ctrl+A` -> Scale & Rotation) before export so scale = `(1, 1, 1)` on root nodes.

## 2. Mesh & Node Naming Conventions

Dynamic color, material, and accessory swapping relies on predictable node/mesh names inside the GLB scene graph:

### Customizable Boat Zones
Use lowercase `snake_case` mesh/group prefixes so the configurator can target materials deterministically:

- `hull_main` — Primary exterior hull shell
- `hull_accent` — Exterior boot stripe / accent graphics
- `deck_floor` — Main deck flooring (e.g., teak, synthetic foam, non-skid fiberglass)
- `cabin_exterior` — Hardtop / cabin superstructure
- `upholstery_primary` — Main seating cushions
- `upholstery_accent` — Seat piping / bolster accents
- `console_dash` — Helm station / dashboard housing
- `trim_metal` — Railings, cleats, windshield frame

### Accessory Mount Points (Empty Nodes)
Define empty transform nodes (`Empty` in Blender) where optional 3D accessories attach cleanly without intersecting hull geometry:

- `mount_t_top` — T-top / hardtop canopy
- `mount_tower` — Wakeboard / fishing tower
- `mount_outboard_left`, `mount_outboard_right`, `mount_outboard_center` — Engine mounts
- `mount_bimini` — Bimini shade frame
- `mount_radar` — Radar / antenna arch

## 3. Materials, UVs & Performance Budgets

- **PBR Workflow**: Use Blender's **Principled BSDF** (`Base Color`, `Metallic`, `Roughness`, `Normal Map`) so glTF 2.0 exports clean standard PBR materials.
- **UV Mapping**: All customizable surfaces (`deck_floor`, `upholstery_*`, `hull_*`) must have non-overlapping, cleanly scaled UVs so swappable tileable textures (teak grain, marine vinyl, carbon fiber) map accurately.
- **Performance Targets**:
  - **Polygon Budget (Primary Boat)**: Target `80k–180k` triangles per complete boat for smooth 60 FPS across desktop and mobile browsers.
  - **Polygon Budget (Accessory)**: Target `5k–25k` triangles per accessory.
  - **Texture Size**: Max `2048x2048` (`1024x1024` preferred for mobile), power-of-two dimensions, WebP/PNG/JPEG packed appropriately.
  - **File Size Target**: Keep each `.glb` under `10–15 MB` after compression.

## 4. Storage, Upload & Security Conventions

- **Uploaded 3D Models**: Stored on Laravel's `public` disk under `storage/app/public/models/` and served via `/storage/models/...` (`public/storage` symlink connected in Phase 01).
- **Static / Demo Models**: Placed in `public/models/` if bundled directly with the repository.
- **Upload Validation (Phase 03)**:
  - Validate file size limits, extension (`.glb`), and binary magic header (`glTF` = `0x46546C67`) rather than trusting client-supplied filenames or MIME headers alone.
  - Generate randomized/UUID storage filenames for user/admin uploads.

## 5. Prototype Model Notes (`fishing_boat_prototype.glb`)

The active Phase 02 prototype at `public/models/boats/fishing_boat_prototype.glb` (`268,912` bytes, exported via `trimesh`) has the following verified characteristics:
- **Orientation & Bounds**: Length `5.30m` along `X` (`-2.65` Stern to `+2.65` Bow), height `1.44m` along `Y` (`-0.15` to `+1.29`), beam `2.09m` along `Z` (`-1.04` to `+1.04`). Camera presets in `resources/js/config/fishing-boat-config.ts` account for this `+X`-bow prototype orientation.
- **UV Mapping Gap & Runtime Projection**: Binary inspection confirmed hull shells in both `fishing_boat_prototype.glb` (`v1.0.0-prototype`, `23` meshes) and `v1.1.0` (`59` meshes, where only wooden benches have `TEXCOORD_0` and mesh nodes carry `-90°` X matrices + opposite Port/Starboard Z-signs) omit hull `TEXCOORD_0` attributes. To support curved hull patterns, text, stickers, and logos across ANY DB-mapped GLB:
  - `BoatCanvasViewer.tsx` and `FishingBoatModel.tsx` resolve part mappings dynamically from DB `boatModel.parts` (`mesh_names` + `material_names`) rather than hardcoding prototype mesh names, falling back to aliases only when `parts` is empty.
  - `FishingBoatModel.tsx` and `resources/js/lib/hull-graphics-renderer.ts` transform vertices and normals into boat root space via `mesh.matrixWorld`, detect exterior `Port`/`Starboard` `Hull_Main` side panels dynamically (keeping transom panels in solid `Hull_Main` colour), determine `outwardZSign` from `centerZ`, enforce readable left-to-right `u` orientation on both `+Z` and `-Z` sides, and copy `mesh.position/quaternion/scale` onto each `Hull_Overlay_*` (`+0.015m` outward displacement) so graphics never clip or mirror regardless of GLB node transforms.
  - Future production Blender GLBs should include native non-overlapping `TEXCOORD_0` UVs on hull exterior zones as specified in Section 3.
- **Mesh Groups (23 meshes mapped to 10 customizable parts)**:
  - `Hull_Main`: `Hull_Main_Port`, `Hull_Main_Starboard`
  - `Hull_Bottom`: `Hull_Bottom_Port`, `Hull_Bottom_Starboard`
  - `Interior`: `Interior_Port`, `Interior_Starboard`, `Stern_Interior`, `Bench_1`, `Bench_2`, `Bench_3`
  - `Bow`: `Bow_Port`, `Bow_Starboard`
  - `Stern`: `Stern`
  - `Gunwale`: `Gunwale_Port`, `Gunwale_Starboard`
  - `Rubber_Beading`: `Rubber_Beading_Port`, `Rubber_Beading_Starboard`
  - `Design_01`: `Design_01_Port`, `Design_01_Starboard`
  - `Design_02`: `Design_02_Port`, `Design_02_Starboard`
  - `Design_03`: `Design_03_Port`, `Design_03_Starboard`
- **Database-Driven Asset Registry & Version Preservation (Phases 04–07)**:
  - Active 3D assets are stored in `boat_model_assets` (`asset_version`, `glb_path`, `file_size`, `orientation`, `scale`, `inspection_metadata`, `customization_schema`, `is_active`, `notes`, `uploaded_by`) linked to `boat_models`.
  - **Server-Side GLB Validation & Parsing (Phase 07.3)**: `App\Services\GlbInspector` parses uploaded `.glb` binaries on the server (`glTF` magic bytes, JSON + BIN chunks), rejects external HTTP/relative URI buffers or oversized files/geometry (`config/boatcraft.php`: `max_glb_size_kb`, `max_glb_meshes`, `max_glb_materials`), extracts verified mesh names, material names, and `has_uv_map` (`TEXCOORD_0`), and rejects non-UV-mapped GLBs when assigning `uv_mask` design patterns (`AdminDesignPatternService`, `BoatPublishingValidator`).
  - **Dynamic Parts, Palettes & Default Configurations (Phases 07.4–07.9)**: `boat_parts` + `boat_part_colors` map logical customization keys cleanly to inspected meshes/materials with `allow_custom_hex` & `is_customizable` flags; `boat_default_configurations` persists initial colours, pattern, boat name, stickers, and camera view per asset version; `AdminGlbViewer.tsx` supports inspecting uploaded GLBs and highlighting individual part meshes live in Admin before publishing.
  - `/boats/{slug}/customize` (including `?draft={id}`), `/admin/customization-requests/{reference}` (Read-Only Admin 3D Viewer), and `/api/boat-models/{slug}/customization-options` resolve the exact referenced `glb_path`, orientation/scale transform, and dynamic schema options dynamically (`BoatConfiguratorOptionsService`), preserving historical `boat_model_asset_id` bindings on drafts and submitted requests (`restrictOnDelete()`). Never delete, overwrite, or silently substitute newer active versions when viewing historical drafts or submitted requests; display an explicit unavailable error state if missing.
- **Private Logo, Preview Render & PDF Handling (Phases 05–06)**:
  - Customer logos and 6-angle 3D canvas renders (`perspective`, `front`, `back`, `left`, `right`, `top`) are stored on the private `local` disk (`storage/app/private/customization-assets/`) and served via signed/policy-protected customer or admin URLs.
  - Note: Client preview capture uses JPEG (`image/jpeg`) when generating submitted request previews so Dompdf (`CustomizationSummaryPdfService`) can embed them natively even when PHP `ext-gd` is disabled; PNG/WebP logo embedding in PDF summaries activates automatically when `ext-gd` is enabled.
- **3D Packages Installed**: `three`, `@react-three/fiber`, `@react-three/drei`, and `@types/three` are installed and configured with local procedural `<Environment>` lighting (no external HDRI CDN dependency), lazy-loaded via `React.lazy` on customer and admin 3D viewer pages so catalogue cards and admin request table rows never load 3D bundles (`BoatCanvasViewer` also includes fullscreen support).


## 6. Authoritative FRP 21 GLB Asset (`frp-fishing-boat-v1.glb`)

The production primary model deployed at `storage/app/public/boat-models/assets/frp-fishing-boat-v1.glb` (`SHA-256: 3987C5843A65CEFA32EA1739B84E6B40589417BFAABC8EA4F8D0E3FF5BF9A3F1`, `6,159,068` bytes) replaces the prototype boat in active Studio customization while keeping earlier prototype versions intact in `boat_model_assets` for historical lookups:
- **Verified Counts**: `glTF 2.0`, `1` scene, `135` nodes, `127` meshes, `138` primitives, `141` materials (`max_glb_materials` raised to `256` in `config/boatcraft.php`), `45` textures/PNGs, `119,095` triangles, `38` `TEXCOORD_0` primitives, `0` animations/skins, root node `FRP 21  |  Entire boat`.
- **Extensions**: `KHR_materials_variants` (`6` variants: `01 Lagoon 6672`, `02 Sunburst 9156`, `03 Pearl 46`, `04 Ave Maria`, `05 Reef Shark`, `06 Royal Dolphin`) and `KHR_materials_clearcoat`.
- **Multi-Primitive Association & Variant Engine**: Multi-primitive meshes (`Outer shell / port`, `Outer shell / starboard`, `Continuous perimeter rubbing strake`, `Rolled gunwale`, `Spray deflector`, `Transom wing`) preserve `gltf.parser.associations` across scene clones (`resources/js/lib/frp-variant-engine.ts`) so `Keel`, `Hull port/starboard`, `Stern wings`, and `Gunwales` customize independently without sharing references or cloning the 119k-triangle vertex buffers.
- **Documentation References**: See `docs/GLB_MODEL_ANALYSIS.md`, `docs/GLB_MATERIAL_MAPPING.md`, `docs/CUSTOMIZATION_ENGINE.md`, and `docs/DESIGN_PRESETS.md`.
