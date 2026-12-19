# Design Presets & KHR Variants — `FRP 21` (`FRP_Fishing_Boat(1).glb`)

## 1. Studio Default Preset: `Plain Boat`

- **Variant Code**: `'plain'` (default applied on `/admin/studio?fresh=1`, `New Customization`, and `Reset Design`)
- **Purpose**: Gives every walk-in customer a clean, neutral factory FRP vessel free from previous customer names, registration numbers, decals, or multi-tone variant paint while preserving tactile surface relief (`Diamond` & `Grip0` tangent-space normal maps) and `KHR_materials_clearcoat` fiberglass gloss (`0.23` shell clearcoat, `0.06` traction/matte).
- **Plain Neutral Part Palette**:
  - `hull_port`, `hull_starboard`, `transom`: `#F4F7FA` (`Gelcoat Off-White`)
  - `rolled_gunwale`, `spray_deflector`, `flared_bow_rail`, `stern_wings`: `#F8FAFC`
  - `locker`: `#F1F5F9`
  - `inside_hull_port`, `inside_hull_stb`, `interior_frames`, `cambered_foredeck`, `motor_splashwell`: `#E2E8F0`
  - `keel`, `sole`: `#CBD5E1`
  - `brow_pinline`: `#94A3B8`
  - `rubbing_strake`: `#1C1F25` (Matte rubber fender)

## 2. Six Original `KHR_materials_variants` Presets

Parsed server-side by `GlbInspector` into `boat_model_assets.inspection_metadata['material_variants']` and resolved in real time by `frp-variant-engine.ts`:

| Index | Config Code | Label | Key Authentic Characteristics |
| --- | --- | --- | --- |
| `0` | `variant:0` | **01 Lagoon 6672** | Cyan/aqua hull (`Side0`), aft transom registration (`Stern0`), deep ocean keel (`#004DA6`), orange/black bow stripe (`Stem0`), cyan brow graphics (`Brow0`). |
| `1` | `variant:1` | **02 Sunburst 9156** | Golden sunburst hull (`Side1`, `Stern1`), crimson keel (`#D5112A`), teal trim, bow emblem (`Stem1`). |
| `2` | `variant:2` | **03 Pearl 46** | Azure hull (`Side2`, `Stern2`), crisp ice-white keel (`#F0EFFE`) and foredeck/gunwale, pearl transom wing trim (`WingPort2`/`Wing2`). |
| `3` | `variant:3` | **04 Ave Maria** | Green & white graphic livery (`SidePort3`/`Side3`, `Stern3`), deep navy keel (`#172042`), green/white gunwales and stern wings (`WingPort3`/`Wing3`). |
| `4` | `variant:4` | **05 Reef Shark** | Forest green & charcoal tactical marine finish (`Side4`, `Stern4`), dark navy-charcoal keel (`#181A2D`), forest green wings (`WingPort4`/`Wing4`). |
| `5` | `variant:5` | **06 Royal Dolphin** | Royal cobalt blue hull with gold/white accent (`Side5`, `Stern5`), pure white keel (`#FAFAFE`), yellow racing stripe & scuff pads (`#F8BE2C`, `#FFC52E`). |

## 3. Mixing Presets & Customizations

- Selecting any of the 6 variants switches all 138 glTF primitives to their exact cloned variant materials cleanly.
- Adding a custom Boat Name, Stickers, Custom Logo, or Design Pattern layers directly onto `Hull port` / `Hull starboard` using the variant's own `Side*` PNG as the base canvas (unless the Yard Admin overrides `hull_port` or `hull_starboard` colour).
- Overriding any solid or textured part colour applies cleanly with clearcoat preserved; clicking **Reset Part** restores that part back to the preset default cleanly.
