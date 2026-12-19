# Testing & Verification Report — BoatCraft (`FRP 21` Upgrade)

**Date**: `2026-12-19`

## 1. GLB Asset Integrity & Binary Parsing

- Verified source copy SHA-256 integrity (`3987C5843A65CEFA32EA1739B84E6B40589417BFAABC8EA4F8D0E3FF5BF9A3F1`, `6,159,068` bytes at `storage/app/public/boat-models/assets/frp-fishing-boat-v1.glb` + public symlink).
- Confirmed independent inspection counts: `127` meshes, `138` primitives, `141` materials, `45` textures/images, `119,095` triangles, `38` `TEXCOORD_0` primitives, `6` `KHR_materials_variants`, and `KHR_materials_clearcoat`.
- Synced MySQL `boatcraft` via `FrpFishingBoatSeeder` (`FRP 21 Fishing Boat`, `slug: frp-21-fishing-boat`, `sort_order: 1`, `17` customizable parts) while preserving prototype `fishing-boat-prototype` asset versions intact.

## 2. Automated PHP / Laravel Feature Test Suite (`php artisan test --compact`)

- **Command**: `php artisan test --compact` (SQLite `:memory:` clean migration & seed per test)
- **Result**: **100 passed (1,365 assertions), 0 failed** (`15.98s`)
- Includes `tests/Feature/Admin/FrpFishingBoatIntegrationTest.php` (`3` tests, `96` assertions):
  - Binary parsing verification of actual `frp-fishing-boat-v1.glb` (variants, materials, UVs, triangles, root node).
  - Seeder verification of `17` parts, `Plain Boat` studio default, unverified `length/width/height = null` adherence, and non-destructive preservation of historical prototype versions.
  - Independent Customer A (`04 Ave Maria` + independent L/R hull colours + keel colour + wave pattern + Tamil name + sticker + uploaded PNG logo + PDF export) -> Customer B (`New Customization` neutral `Plain Boat` check + `06 Royal Dolphin`) -> reopen Customer A exact restoration + SHA-1 source GLB immutability check.

## 3. Frontend Build, Type Check & Design System Checks

- **`npm run lint`**: `0` errors, `0` warnings.
- **`npm run build`**: Succeeded (`2m 41s`, `5,543` modules transformed, `public/build/manifest.json` updated cleanly including `BoatCanvasViewer`, `GLTFExporter`, `studio/index`).
- **`npx astryx doctor --built public/build`**: Passed (`pass: 25`, `warn: 1` (`cli-on-path`), `fail: 0`, `info: 11`).
- **`npx tsc --noEmit`**: `0` errors across all BoatCraft source files (`4` pre-existing untouched starter errors in `auth/login.tsx`, `auth/register.tsx`, `auth/reset-password.tsx`, `welcome.tsx`).

## 4. Browser Visual Verification Status & Known Environment Blockers

- **Chrome DevTools MCP Connection Blocker**: Automated live Chrome DevTools inspection via the `browser` subagent could not connect because `C:\Users\Muham\AppData\Local\Google\Chrome\User Data\DevToolsActivePort` was not present (`ENOENT` — Chrome remote debugging not enabled in the local environment).
- **PHP `ext-gd` Note**: `extension_loaded('gd')` is disabled in the local XAMPP PHP binary; JPEG 3D camera views embed cleanly in Dompdf PDFs while PNG logo assets remain bundled in `.zip` exports.
- **Recommended Manual Walkthrough**: Launch `php artisan serve` (or open Chrome with remote debugging enabled at `chrome://inspect/#remote-debugging`), sign in at `/admin/login`, and visually inspect all 6 variants (`01 Lagoon 6672`..`06 Royal Dolphin`), `Plain Boat`, L/R sync toggle, 17 part selections, bilingual names, and `.glb`/`.pdf`/`.zip` downloads on `/admin/studio`.
