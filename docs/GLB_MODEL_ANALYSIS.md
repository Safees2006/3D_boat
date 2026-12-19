# GLB Model Analysis — `FRP_Fishing_Boat(1).glb` (`frp-fishing-boat-v1.glb`)

## 1. Source Verification & Deployment

- **Deployed Path**: `storage/app/public/boat-models/assets/frp-fishing-boat-v1.glb` (served publicly to authenticated Admin Studio sessions via `/storage/boat-models/assets/frp-fishing-boat-v1.glb`)
- **File Size**: `6,159,068` bytes (~`5.87 MiB`)
- **SHA-256 Digest**: `3987C5843A65CEFA32EA1739B84E6B40589417BFAABC8EA4F8D0E3FF5BF9A3F1` (exact byte-for-byte unmodified copy of original `FRP_Fishing_Boat(1).glb`)
- **glTF Version & Generator**: `2.0` (`Khronos glTF Blender I/O v4.3.47`)
- **glTF Asset Extras**: `"Photo-based FRP fishing boat with six selectable finishes. Nominal 21 ft length. Inferred geometry, for visualization."`
- **Important Spec Limitation**: Dimensions are inferred visualization bounds, **not** verified manufacturing CAD tolerances (`boat_models.{length,width,height}` remain `null` in DB).

## 2. Structural & Binary Counts

Verified independently via both `App\Services\GlbInspector` (`PHP`) and Node glTF binary parser:

| Metric | Verified Count |
| --- | ---: |
| Scenes | `1` |
| Root Node | `FRP 21  |  Entire boat` |
| Nodes | `135` |
| Meshes | `127` |
| Mesh Primitives | `138` |
| Materials | `141` |
| Embedded Textures | `45` |
| Embedded PNG Images | `45` |
| Triangles | `119,095` |
| Primitives with `TEXCOORD_0` | `38` |
| Animations | `0` |
| Skins | `0` |
| glTF Extensions Used | `KHR_materials_variants`, `KHR_materials_clearcoat` |

## 3. World Bounding Box & Orientation

- **Minimum Bounds (`[X, Y, Z]`)**: `[-3.2004, 0.0000, -0.9844]` m
- **Maximum Bounds (`[X, Y, Z]`)**: `[+3.2004, +1.2265, +0.9844]` m
- **Total Size (`L × H × B`)**: `6.4008m × 1.2265m × 1.9688m`
- **Orientation**: Stern at `-X` (`-3.20m`), Bow at `+X` (`+3.20m`), Vertical Up at `+Y` (keel at `0.00m`), Port at `-Z`, Starboard at `+Z`.

## 4. Hierarchical Component Groups (7 Top-Level Groups)

1. **`01   Hull and transom`** (`N5`): `Foot of transom`, `Moulded transom  /  aft graphics`, `Outer shell  /  port` (2 primitives: `Hull port` + `Keel`), `Outer shell  /  starboard` (2 primitives: `Hull starboard` + `Keel`), `Stem end`.
2. **`02   Rubber fender`** (`N7`): `Continuous perimeter rubbing strake` (2 primitives: `D fender` + `Fender bead`).
3. **`03   Cockpit and frames`** (`N74`): `Aft deck support`, `Channelled self-draining sole`, `Forepeak anti-slip panel*` (×2), `Forepeak locker base`, `Frame 01`–`Frame 06` sub-parts (`arch`, `inner turns`, `limber edge*`, `limber soffit`, `outer turns`, `return*`), `Inner motor board`, `Inside hull  /  PORT`, `Inside hull  /  STB`, `Locker cover`, `Motor knee*` (×2), `Motor well doubler`, `Outboard load pad`, `Peak closure`, `Side stringer PORT 1..2`, `Side stringer STB 1..2`.
4. **`04   Gunwales and cowling`** (`N89`): `Brow pinline  /  PORT*`, `Brow pinline  /  STB*`, `Brow traction inlay  /  PORT 1..2`, `Brow traction inlay  /  STB 1..2`, `Inside gunwale bead  /  PORT`, `Inside gunwale bead  /  STB`, `Rolled gunwale  /  PORT` (2 primitives), `Rolled gunwale  /  STB` (2 primitives), `Spray deflector  /  PORT` (2 primitives), `Spray deflector  /  STB` (2 primitives).
5. **`05   Foredeck and stem`** (`N97`): `Cambered foredeck  /  fan nonskid`, `Flared bow rail  /  PORT`, `Flared bow rail  /  STB`, `Foredeck return  /  PORT`, `Foredeck return  /  STB`, `Foredeck underside`, `Recurved prow tip`.
6. **`06   Aft splashwell`** (`N111`): `Engine wear pad`, `Moulded motor splashwell`, `Rounded taffrail corner*`, `Splashwell  /  traction pad*`, `Splashwell shoulders*`, `Stern bridge  /  rolled edge`, `Stern step  /  non-skid`, `Transom protector  /  outer face`, `Transom wing  /  PORT` (3 primitives), `Transom wing  /  STB` (3 primitives).
7. **`07   Marine fittings`** (`N133`): `Bilge drain  /  bore*`, `flange*`, `seal*`, `Bow fairlead socket bezel/centre/lip`, `Clamp pad fastener*/slot*`, `Deck socket -1 & 1 bezel/centre/lip`, `Stern eye  /  compression washer`, `Stern tow eye`.

## 5. UV & Texture Audit

- Only **38 of 138 primitives** have `TEXCOORD_0` (transom, outer hull port/starboard & keel, sole, anti-slip pads, locker cover, brow inlays, spray deflectors, cambered foredeck, flared bow rails, engine wear pad, splashwell pads, stern step, transom protector, transom wings, clamp pad slots).
- The remaining **100 primitives** (interior frames, liner walls, rolled gunwales, stringers, rubber fender, marine fittings) have **no `TEXCOORD_0`** and use solid PBR materials (some sharing tangent-space normal maps on textured pads).
- **Port vs Starboard Hull UV Orientation**: Both `Outer shell / port` (`p0`) and `Outer shell / starboard` (`p0`) map `u = 0` at Stern to `u = 1` at Bow and `v = 0` at sheerline to `v = 1` at keel (`flipY = false`). Port lettering & logos flip locally around their anchor (`scale(-aspectX, 1)`) so they render upright left-to-right when viewed from `-Z`.
- **Normal Maps Preserved**: `Diamond` (`128×128`) and `Grip0`–`Grip3` (`2048×1872`) provide physical non-skid diamond and fan-grip relief on foredeck, scuff pads, and coaming inlays. Plain Boat and colour overrides preserve `normalMap` and `normalScale` while stripping baked decorative PNG color maps.
