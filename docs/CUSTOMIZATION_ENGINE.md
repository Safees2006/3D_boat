# Customization Engine Architecture — BoatCraft

## 1. Dual-Pipeline Model Support

`resources/js/components/configurator/FishingBoatModel.tsx` automatically inspects `gltf.parser?.json?.extensions?.KHR_materials_variants`:

- **Authoritative `FRP 21` Pipeline (`frp-variant-engine.ts`)**:
  - Activated when `KHR_materials_variants` is present (`frp-fishing-boat-v1.glb`).
  - Preserves shared immutable GPU geometries (`BufferGeometry` is never duplicated across 119,095 triangles).
  - Clones per-session `MeshStandardMaterial` instances cleanly for `plainMaterial`, `baseMaterial`, and hydrated `variantMaterials` (`Map<variantIndex, THREE.MeshStandardMaterial>`).
  - Supports instant **Plain Boat** <-> **6 Factory KHR Variants** switching, solid colour overrides with automatic baked-texture removal (`map = null` while preserving `normalMap` + `clearcoat`), Left/Right hull synchronization, interactive non-destructive selection highlight (`#0891B2` emissive pulse auto-suspended during screenshot/GLB exports), and native-UV `CanvasTexture` composition.
- **Historical Prototype / v1.1.0 Pipeline**:
  - Preserved untouched for legacy `fishing_boat_prototype.glb` and `v1.1.0` assets referenced by older Saved Designs, Requests, and Orders, using `applyCurvedHullUVs` + `createCurvedOverlayGeometry` normal-offset overlays.

## 2. Native UV Graphics Composition (`renderNativeFrpHullTexture`)

- Operates on `Outer shell / port` (`p0`) and `Outer shell / starboard` (`p0`) using their verified native glTF `TEXCOORD_0` UVs (`flipY = false`, `SRGBColorSpace`, `anisotropy = 8`, `2048×512` resolution).
- **Layer Order**:
  1. **Base Layer**: Either active KHR variant PNG (`HTMLImageElement` / `ImageBitmap`) when un-overridden OR solid custom/neutral hull colour (`#F4F7FA`, `#092D40`, etc.).
  2. **Pattern Layer**: Editable procedural patterns (`classic_stripe`, `wave`, `arrow`, `shark`, `multi_colour`) or uploaded `uv_mask` images tinted in `Design_01..03` colours across the topside arc (`v = 0..0.84`).
  3. **Stickers & Uploaded Logo Layer**: Multi-sticker SVG/raster decals and transparent PNG/JPEG/WebP logos with position `(X, Y)`, scale, rotation, and Port/Starboard/Both placement.
  4. **Multilingual Boat Name Layer**: English, Tamil (`Noto Sans Tamil`), and Sinhala (`Noto Sans Sinhala`) text rendering with outline stroke, font weight, font size, rotation, and Port-side horizontal mirror compensation (`scale(-aspectX, 1)`) so both hull sides read left-to-right.
- Graphics on curved meshless exterior regions without UVs (interior frames, gunwales, rubbing strake, marine fittings) remain solid PBR colours; baked graphics inside `Transom`, `Foredeck`, `Bow registration`, `Spray deflector`, and `Stern wings` switch automatically between authentic variant PNG artwork and clean clearcoat solid colours when overridden.

## 3. Session Isolation, Cleanup & Export Fidelity

- **Independent Customer Sessions**: Clicking **New Customization** resets `savedDesignId`, `savedReference`, `customerId`, `materialVariant: 'plain'`, neutral `plainColors`, `patternId: 'plain'`, empty `boatName`, `stickers: []`, `customLogo: null`, active part selection, L/R sync toggle, and Undo/Redo history cleanly after an unsaved-changes confirmation guard.
- **GPU Disposal**: Session-cloned materials and `CanvasTexture`s are explicitly disposed when replaced or unmounted; `gltf.scene` and `useGLTF`-cached geometries/textures are never disposed prematurely.
- **Exports (`design-exporter.ts`, `DesignExportService.php`)**:
  - 6-angle PNG & JPG views (`perspective`, `front`, `back`, `left`, `right`, `top`) framed via bounding-box `computeFramedPresetPose()` with selection highlight temporarily suspended.
  - Dompdf PDF design specification (`saved-design-summary.blade.php`) including Finish Preset, customer details, part colours, patterns, stickers, logo metadata, and JPEG 3D renders.
  - Customized binary `.glb` via Three.js `GLTFExporter` baking active session materials and hull `CanvasTexture`s.
  - JSON configuration (`schemaVersion: 2`) and multi-file `.zip` archive.
