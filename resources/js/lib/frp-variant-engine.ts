import { renderNativeFrpHullTexture } from '@/lib/hull-graphics-renderer';
import {
    type BoatNameConfig,
    type BoatPartKey,
    type CustomLogoConfig,
    type DesignPatternId,
    type DynamicBoatPartOption,
    type PlacedStickerConfig,
} from '@/types/configurator';
import * as THREE from 'three';

export interface GltfAssociationMeta {
    meshes?: number;
    primitives?: number;
    nodes?: number;
}

interface RawGltfJson {
    nodes?: Array<{ name?: string; mesh?: number }>;
    meshes?: Array<{
        name?: string;
        primitives?: Array<{
            material?: number;
            attributes?: Record<string, number>;
            extensions?: {
                KHR_materials_variants?: {
                    mappings?: Array<{
                        variants?: number[];
                        material?: number;
                    }>;
                };
            };
        }>;
    }>;
    materials?: Array<{
        name?: string;
        pbrMetallicRoughness?: {
            baseColorFactor?: number[];
            baseColorTexture?: { index?: number };
            metallicFactor?: number;
            roughnessFactor?: number;
        };
        normalTexture?: { index?: number; scale?: number };
        extensions?: {
            KHR_materials_clearcoat?: {
                clearcoatFactor?: number;
                clearcoatRoughnessFactor?: number;
            };
        };
    }>;
    extensions?: {
        KHR_materials_variants?: {
            variants?: Array<{ name?: string }>;
        };
    };
}

export interface GltfParserLike {
    json?: RawGltfJson;
    associations?: Map<THREE.Object3D, GltfAssociationMeta>;
    getDependencies: (type: string) => Promise<unknown[]>;
}

export interface FrpMeshSlot {
    mesh: THREE.Mesh;
    partKey: BoatPartKey | undefined;
    rawNodeName: string;
    rawMeshName: string;
    rawMaterialName: string;
    hasNativeUv0: boolean;
    defaultMatIndex: number | null;
    variantMatIndices: Record<number, number>;
    /** Cloned default material (variant 0 base) */
    baseMaterial: THREE.MeshStandardMaterial;
    /** Clean Plain Boat material (baked graphic textures stripped, normalMap + clearcoat preserved) */
    plainMaterial: THREE.MeshStandardMaterial;
    /** Per-variant cloned materials keyed by variant index (0..5) */
    variantMaterials: Map<number, THREE.MeshStandardMaterial>;
    /** Original Image source extracted from variant textures so patterns/names layer cleanly onto variants */
    variantBaseImages: Map<number, CanvasImageSource>;
}

export const FRP_PLAIN_NEUTRAL_COLORS: Record<string, string> = {
    hull_port: '#F4F7FA',
    hull_starboard: '#F4F7FA',
    keel: '#CBD5E1',
    transom: '#F4F7FA',
    rubbing_strake: '#1C1F25',
    inside_hull_port: '#E2E8F0',
    inside_hull_stb: '#E2E8F0',
    sole: '#CBD5E1',
    interior_frames: '#E2E8F0',
    locker: '#F1F5F9',
    rolled_gunwale: '#F8FAFC',
    brow_pinline: '#94A3B8',
    spray_deflector: '#F8FAFC',
    cambered_foredeck: '#E2E8F0',
    flared_bow_rail: '#F8FAFC',
    stern_wings: '#F8FAFC',
    motor_splashwell: '#E2E8F0',
};

export function normalizeGltfName(name: string): string {
    return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function buildGltfMaterialColorHex(factor?: number[]): string {
    if (!factor || factor.length < 3) {
        return '#FFFFFF';
    }
    const c = new THREE.Color(factor[0], factor[1], factor[2]);
    return '#' + c.getHexString(THREE.SRGBColorSpace).toUpperCase();
}

export function modelHasVariantExtension(parser?: GltfParserLike): boolean {
    const variants = parser?.json?.extensions?.KHR_materials_variants?.variants;
    return Array.isArray(variants) && variants.length > 0;
}

/**
 * Traverse source scene and cloned scene in identical child order so every cloned
 * `THREE.Mesh` inherits the exact `GLTFLoader` glTF mesh & primitive index association.
 */
export function copyGltfAssociations(
    origRoot: THREE.Object3D,
    clonedRoot: THREE.Object3D,
    associations?: Map<THREE.Object3D, GltfAssociationMeta>,
): void {
    if (!associations) {
        return;
    }

    const assoc = associations.get(origRoot);
    if (assoc) {
        clonedRoot.userData.gltfAssociation = { ...assoc };
    }

    const origChildren = origRoot.children;
    const cloneChildren = clonedRoot.children;
    const count = Math.min(origChildren.length, cloneChildren.length);
    for (let i = 0; i < count; i += 1) {
        copyGltfAssociations(origChildren[i], cloneChildren[i], associations);
    }
}

export function resolveSlotPartKey(
    rawNodeName: string,
    rawMeshName: string,
    rawMaterialName: string,
    threeMeshName: string,
    parts: readonly DynamicBoatPartOption[],
): BoatPartKey | undefined {
    const candidateNames = new Set(
        [rawNodeName, rawMeshName, threeMeshName]
            .filter(Boolean)
            .map((n) => normalizeGltfName(n)),
    );
    const matNorm = normalizeGltfName(rawMaterialName);

    let bestKey: BoatPartKey | undefined;
    let bestScore = 0;

    for (const part of parts) {
        const meshMatch = (part.meshes ?? []).some((m) => candidateNames.has(normalizeGltfName(m)));
        const partMats = part.materials ?? [];
        const matMatch = partMats.length > 0 && partMats.some((m) => normalizeGltfName(m) === matNorm);

        let score = 0;
        if (meshMatch && matMatch) {
            score = 3;
        } else if (meshMatch && partMats.length === 0) {
            score = 2;
        } else if (meshMatch) {
            // Mesh name matches (useful when multi-variant shifts prefix e.g. '02 | ...')
            const roleSuffix = matNorm.includes('|') ? matNorm.split('|').slice(1).join('|').trim() : matNorm;
            const roleMatch = partMats.some((pm) => {
                const pmNorm = normalizeGltfName(pm);
                const pmSuffix = pmNorm.includes('|') ? pmNorm.split('|').slice(1).join('|').trim() : pmNorm;
                return pmSuffix === roleSuffix;
            });
            score = roleMatch ? 3 : 1;
        }

        if (score > bestScore) {
            bestScore = score;
            bestKey = part.key;
        }
    }

    return bestKey;
}

/**
 * Resolve & clone all variant materials cleanly for one independent Studio session
 * without ever mutating gltf.parser's globally cached materials or geometries.
 */
export async function hydrateFrpSlotVariants(
    slots: FrpMeshSlot[],
    parser: GltfParserLike,
    cancelledRef: { current: boolean },
): Promise<boolean> {
    const rawMats = (await parser.getDependencies('material')) as THREE.Material[];
    if (cancelledRef.current) {
        return false;
    }

    for (const slot of slots) {
        for (const [vIdxStr, matIdx] of Object.entries(slot.variantMatIndices)) {
            const vIdx = Number(vIdxStr);
            if (slot.variantMaterials.has(vIdx)) {
                continue;
            }
            const sourceMat = rawMats[matIdx];
            if (!(sourceMat instanceof THREE.MeshStandardMaterial)) {
                continue;
            }
            const cloned = sourceMat.clone();
            cloned.userData.originalMap = cloned.map ?? null;
            cloned.userData.originalColorHex = '#' + cloned.color.getHexString(THREE.SRGBColorSpace).toUpperCase();
            cloned.userData.hasBakedMap = Boolean(cloned.map);
            slot.variantMaterials.set(vIdx, cloned);

            const img = cloned.map?.image;
            if (img && (img instanceof HTMLImageElement || (typeof ImageBitmap !== 'undefined' && img instanceof ImageBitmap))) {
                slot.variantBaseImages.set(vIdx, img);
            }
        }
    }

    return true;
}

/**
 * Apply the active variant (`'plain'` or `'variant:0'..'variant:5'`), explicit colour overrides,
 * and UV-composed Hull graphics (Pattern, Boat Name, Stickers, Custom Logo) to every FRP slot.
 */
export function applyFrpAppearanceToSlots(params: {
    slots: readonly FrpMeshSlot[];
    activeVariantCode: string | null | undefined;
    colors: Record<string, string>;
    parts: readonly DynamicBoatPartOption[];
    patternId: DesignPatternId;
    boatName: BoatNameConfig;
    stickers: readonly PlacedStickerConfig[];
    stickerImages: ReadonlyMap<string, HTMLImageElement>;
    customLogo: CustomLogoConfig | null;
    customLogoImage: HTMLImageElement | null;
    maskImage: HTMLImageElement | null;
    generatedTexturesOut: THREE.CanvasTexture[];
}): void {
    const {
        slots,
        activeVariantCode,
        colors,
        parts,
        patternId,
        boatName,
        stickers,
        stickerImages,
        customLogo,
        customLogoImage,
        maskImage,
        generatedTexturesOut,
    } = params;

    const isPlainMode = !activeVariantCode || activeVariantCode === 'plain';
    const parsedVariantIdx =
        !isPlainMode && activeVariantCode.startsWith('variant:')
            ? Number(activeVariantCode.slice('variant:'.length))
            : null;
    const activeVariantIdx =
        parsedVariantIdx !== null && Number.isInteger(parsedVariantIdx) && parsedVariantIdx >= 0
            ? parsedVariantIdx
            : null;

    const partDefaultsByKey = new Map<string, string>();
    for (const part of parts) {
        partDefaultsByKey.set(part.key, part.defaultColor.toUpperCase());
    }

    const hasName = boatName.text.trim().length > 0;
    const hasHullGraphicsForSide = (side: 'left' | 'right'): boolean => {
        if (patternId !== 'plain') return true;
        if (hasName && (boatName.side === 'both' || boatName.side === side)) return true;
        if (stickers.some((s) => s.side === 'both' || s.side === side)) return true;
        if (customLogo && customLogoImage && (customLogo.side === 'both' || customLogo.side === side)) return true;
        return false;
    };

    const cachedHullTextures = new Map<'left' | 'right', THREE.CanvasTexture>();

    for (const slot of slots) {
        const key = slot.partKey;

        // 1. Pick baseline cloned material: Plain Material vs Variant Material
        let activeMat: THREE.MeshStandardMaterial;
        if (isPlainMode || activeVariantIdx === null) {
            activeMat = slot.plainMaterial;
        } else {
            activeMat = slot.variantMaterials.get(activeVariantIdx) ?? slot.baseMaterial;
        }

        // Preserve non-customizable rubber/metal fittings strictly from their baseline/variant
        if (!key) {
            slot.mesh.material = activeMat;
            continue;
        }

        const requestedHex = colors[key]?.toUpperCase();
        const plainDefaultHex = FRP_PLAIN_NEUTRAL_COLORS[key] ?? partDefaultsByKey.get(key) ?? '#F4F7FA';
        const isHullSide = key === 'hull_port' || key === 'hull_starboard';

        if (isHullSide) {
            const side: 'left' | 'right' = key === 'hull_port' ? 'left' : 'right';
            const hullColorHex = requestedHex || plainDefaultHex;
            const hullColorOverridden = !isPlainMode && Boolean(requestedHex && requestedHex !== plainDefaultHex);
            const graphicsActive = hasHullGraphicsForSide(side);

            if (graphicsActive) {
                const useVariantImg =
                    !isPlainMode && !hullColorOverridden && activeVariantIdx !== null
                        ? (slot.variantBaseImages.get(activeVariantIdx) ?? null)
                        : null;

                // Always generate per-side texture if independent colours or different base variant images exist
                let tex = cachedHullTextures.get(side);
                if (!tex) {
                    tex = renderNativeFrpHullTexture({
                        side,
                        baseVariantImage: useVariantImg,
                        solidHullColor: hullColorHex,
                        patternId,
                        primaryColor: colors.Design_01 ?? '#06B6D4',
                        secondaryColor: colors.Design_02 ?? '#FFFFFF',
                        accentColor: colors.Design_03 ?? '#DC2626',
                        maskImage,
                        boatName,
                        stickers,
                        stickerImages,
                        customLogo,
                        customLogoImage,
                    });
                    cachedHullTextures.set(side, tex);
                    generatedTexturesOut.push(tex);
                }

                // Mutate cloned slot material so each variant retains clean base state until customized
                const targetMat = isPlainMode ? slot.plainMaterial : (slot.variantMaterials.get(activeVariantIdx!) ?? slot.baseMaterial);
                targetMat.map = tex ?? null;
                targetMat.color.set('#FFFFFF');
                targetMat.needsUpdate = true;
                slot.mesh.material = targetMat;
                continue;
            }

            if (!isPlainMode && activeVariantIdx !== null && !hullColorOverridden) {
                // Restore original KHR variant PNG texture & color (#FFFFFF)
                const varMat = slot.variantMaterials.get(activeVariantIdx);
                if (varMat) {
                    varMat.map = (varMat.userData.originalMap as THREE.Texture | null) ?? varMat.map;
                    varMat.color.set('#FFFFFF');
                    varMat.needsUpdate = true;
                    slot.mesh.material = varMat;
                    continue;
                }
            }

            // Plain Boat solid hull colour OR variant with explicitly overridden hull colour (clear baked PNG!)
            slot.plainMaterial.map = null;
            slot.plainMaterial.color.set(hullColorHex);
            slot.plainMaterial.needsUpdate = true;
            slot.mesh.material = slot.plainMaterial;
            continue;
        }

        // Non-hull-side customizable parts:
        const hasBakedTexture = Boolean(activeMat.userData.originalMap ?? activeMat.map);
        const colorOverriddenInVariant = !isPlainMode && Boolean(requestedHex && requestedHex !== plainDefaultHex);

        if (isPlainMode) {
            // Plain Boat: clean neutral/customizable colour on plainMaterial (no baked variant PNGs, physical normalMap kept)
            slot.plainMaterial.color.set(requestedHex || plainDefaultHex);
            slot.plainMaterial.needsUpdate = true;
            slot.mesh.material = slot.plainMaterial;
        } else if (hasBakedTexture) {
            // Textured variant part (e.g. Transom, Foredeck, Bow rail, Spray deflector, Stern wing):
            // If Admin overrode colour, switch to clean clearcoat gelcoat colour; otherwise keep exact variant texture
            if (colorOverriddenInVariant && requestedHex) {
                slot.plainMaterial.color.set(requestedHex);
                slot.plainMaterial.needsUpdate = true;
                slot.mesh.material = slot.plainMaterial;
            } else {
                const origMap = (activeMat.userData.originalMap as THREE.Texture | null) ?? activeMat.map;
                activeMat.map = origMap;
                activeMat.color.set('#FFFFFF');
                activeMat.needsUpdate = true;
                slot.mesh.material = activeMat;
            }
        } else {
            // Solid non-textured variant part (Keel, Sole, Frames, Liner, Gunwale, Locker, Rubbing strake, Splashwell, Brow pinline):
            // Apply explicit override if changed away from Plain neutral, else keep authentic variant pigment
            if (colorOverriddenInVariant && requestedHex) {
                activeMat.color.set(requestedHex);
            } else if (activeMat.userData.originalColorHex) {
                activeMat.color.set(activeMat.userData.originalColorHex as string);
            }
            activeMat.needsUpdate = true;
            slot.mesh.material = activeMat;
        }
    }
}

export function applyPartHighlightToMeshes(
    meshes: THREE.Mesh[],
    savedEmissive: Map<THREE.MeshStandardMaterial, { color: number; intensity: number }>,
): void {
    clearPartHighlight(savedEmissive);

    for (const mesh of meshes) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
            if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
            if (!savedEmissive.has(mat)) {
                savedEmissive.set(mat, {
                    color: mat.emissive.getHex(),
                    intensity: mat.emissiveIntensity,
                });
            }
            mat.emissive.set('#0891B2');
            mat.emissiveIntensity = 0.32;
            mat.needsUpdate = true;
        }
    }
}

export function clearPartHighlight(
    savedEmissive: Map<THREE.MeshStandardMaterial, { color: number; intensity: number }>,
): void {
    for (const [mat, prev] of savedEmissive.entries()) {
        mat.emissive.setHex(prev.color);
        mat.emissiveIntensity = prev.intensity;
        mat.needsUpdate = true;
    }
    savedEmissive.clear();
}
