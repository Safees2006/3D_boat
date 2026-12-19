# GLB Material & Part Mapping — `frp-fishing-boat-v1.glb`

## 1. Multi-Primitive Resolution Strategy

Three.js `GLTFLoader` splits glTF meshes with multiple primitives into separate child `THREE.Mesh` objects (`<name>_0`, `<name>_1`, ...) and may sanitize whitespace or slashes. Relying solely on `mesh.name` would collide `Hull` vs `Keel` (both live inside `Outer shell / port` and `Outer shell / starboard`) and `Stern wings` vs `Gunwale aft`.

`resources/js/lib/frp-variant-engine.ts` preserves `gltf.parser.associations` (`{ meshes, primitives, nodes }`) across scene clones (`copyGltfAssociations()`) and scores every runtime mesh against DB `boat_parts` using `(rawNodeName / rawMeshName) ∩ (rawMaterialName)`:
- **Score 3**: Both node/mesh name AND glTF material name match (`Outer shell / port` + `01 | Hull port` -> `hull_port`; `Outer shell / port` + `01 | Keel` -> `keel`).
- **Score 2**: Mesh match when `materials` list is empty (backward compatibility with historical `v1.0.0` / `v1.1.0` prototype assets).
- **Score 1**: Structural fallback match.

## 2. Registered DB Customizable Parts (`boat_parts` for `FRP-21` v1.0.0)

| # | `part_key` | Display Label | Source Mesh / Node Group(s) | Material Role(s) | Plain Default | Sync Group |
| ---: | --- | --- | --- | --- | --- | --- |
| 1 | `hull_port` | Outer shell / port | `Outer shell  /  port` (p0) | `01  |  Hull port` | `#F4F7FA` | `hull` L/R |
| 2 | `hull_starboard` | Outer shell / starboard | `Outer shell  /  starboard` (p0) | `01  |  Hull starboard` | `#F4F7FA` | `hull` L/R |
| 3 | `keel` | Keel | `Outer shell  /  port` (p1), `Outer shell  /  starboard` (p1) | `01  |  Keel` | `#CBD5E1` | Shared |
| 4 | `transom` | Moulded transom | `Moulded transom  /  aft graphics`, `Foot of transom` | `01  |  Transom` | `#F4F7FA` | Shared |
| 5 | `rubbing_strake` | Continuous perimeter rubbing strake | `Continuous perimeter rubbing strake` (p0, p1) | `01  |  D fender`, `01  |  Fender bead` | `#1C1F25` | Preserved rubber |
| 6 | `inside_hull_port` | Inside hull / PORT | `Inside hull  /  PORT`, `Foredeck return  /  PORT`, `Foredeck underside`, `Peak closure`, `Outboard load pad` | `01  |  Liner` | `#E2E8F0` | `inside` L/R |
| 7 | `inside_hull_stb` | Inside hull / STB | `Inside hull  /  STB`, `Foredeck return  /  STB` | `01  |  Liner` | `#E2E8F0` | `inside` L/R |
| 8 | `sole` | Channelled self-draining sole | `Channelled self-draining sole` | `01  |  Sole` | `#CBD5E1` | Shared |
| 9 | `interior_frames` | Interior frames | `Frame 01..06 *`, `Side stringer *`, `Motor knee*`, `Motor well doubler`, `Aft deck support`, `Inner motor board` | `01  |  Frames`, `01  |  Sump`, `01  |  Inner transom` | `#E2E8F0` | Shared |
| 10 | `locker` | Locker | `Forepeak locker base`, `Locker cover` | `01  |  Locker` | `#F1F5F9` | Shared |
| 11 | `rolled_gunwale` | Rolled gunwale | `Rolled gunwale  /  PORT*`, `STB*`, `Inside gunwale bead  /  PORT*`, `STB*`, `Stem end`, `Recurved prow tip` | `01  |  Gunwale aft`, `01  |  Gunwale fore` | `#F8FAFC` | Shared |
| 12 | `brow_pinline` | Brow pinline | `Brow pinline  /  PORT*`, `STB*`, `Brow traction inlay  /  PORT*`, `STB*` | `01  |  Racing stripe`, `01  |  Coaming inlay` | `#94A3B8` | Shared |
| 13 | `spray_deflector` | Spray deflector | `Spray deflector  /  PORT`, `Spray deflector  /  STB` | `01  |  Fairing`, `01  |  Fairing graphics` | `#F8FAFC` | Shared |
| 14 | `cambered_foredeck` | Cambered foredeck | `Cambered foredeck  /  fan nonskid`, `Forepeak anti-slip panel*` | `01  |  Foredeck`, `01  |  Non skid` | `#E2E8F0` | Preserves `Grip` normalMap |
| 15 | `flared_bow_rail` | Flared bow rail | `Flared bow rail  /  PORT`, `Flared bow rail  /  STB` | `01  |  Bow registration` | `#F8FAFC` | Shared |
| 16 | `stern_wings` | Stern wings | `Transom wing  /  PORT`, `STB`, `Splashwell  /  traction pad*`, `Stern step  /  non-skid` | `01  |  Stern wing PORT/STB`, `01  |  Gunwale aft`, `01  |  Scuff pads` | `#F8FAFC` | Shared |
| 17 | `motor_splashwell` | Moulded motor splashwell | `Moulded motor splashwell`, `Rounded taffrail corner*`, `Splashwell shoulders*`, `Stern bridge  /  rolled edge` | `01  |  Gunwale aft` | `#E2E8F0` | Shared |

## 3. Preserved Non-Custom Hardware Materials

`07 Marine fittings` + engine pad materials (`Mount plate`, `Graphite`, `Aperture`, `Brush steel`, `Bronze`, `Inox`, `Seal`) are kept as hardware metals/rubber without variant overrides so metallic sheen and seal contrast remain authentic.
