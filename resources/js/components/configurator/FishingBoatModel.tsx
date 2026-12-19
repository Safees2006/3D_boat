import { getCanvasFontFamily } from '@/config/design-patterns';
import { MESH_NAME_TO_PART_KEY } from '@/config/fishing-boat-config';
import {
    applyCurvedHullUVs,
    createCurvedOverlayGeometry,
    getCachedStickerImage,
    type HullSide,
    renderHullGraphicsTexture,
    renderHullPatternTexture,
} from '@/lib/hull-graphics-renderer';
import {
    applyFrpAppearanceToSlots,
    applyPartHighlightToMeshes,
    clearPartHighlight,
    copyGltfAssociations,
    type FrpMeshSlot,
    type GltfAssociationMeta,
    type GltfParserLike,
    hydrateFrpSlotVariants,
    modelHasVariantExtension,
    resolveSlotPartKey,
} from '@/lib/frp-variant-engine';
import {
    type BoatNameConfig,
    type BoatPartColors,
    type BoatPartKey,
    type CustomLogoConfig,
    type DesignPatternId,
    type DynamicBoatPartOption,
    type DynamicDesignPatternOption,
    type PlacedStickerConfig,
} from '@/types/configurator';
import { useGLTF } from '@react-three/drei';
import { type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

import { loadImageFromUrl } from '@/lib/customization-client';

interface FishingBoatModelProps {
    modelUrl: string;
    materialVariant?: string | null;
    colors: BoatPartColors;
    patternId: DesignPatternId;
    boatName: BoatNameConfig;
    stickers: readonly PlacedStickerConfig[];
    customLogo: CustomLogoConfig | null;
    customLogoImage: HTMLImageElement | null;
    parts?: readonly DynamicBoatPartOption[];
    designPatterns?: readonly DynamicDesignPatternOption[];
    activePart?: BoatPartKey | null;
    highlightSelectedPart?: boolean;
    onSelectPart?: (partKey: BoatPartKey) => void;
    onModelReady?: (
        mappedParts: BoatPartKey[],
        bounds?: {
            size: [number, number, number];
            center: [number, number, number];
            minY?: number;
        },
    ) => void;
}

const DESIGN_PART_KEYS: ReadonlySet<BoatPartKey> = new Set(['Design_01', 'Design_02', 'Design_03']);

const FALLBACK_MESH_ALIASES: ReadonlyArray<{ key: BoatPartKey; pattern: RegExp }> = [
    { key: 'Hull_Main', pattern: /^(main_hull|hull_main|transom_blue)/i },
    { key: 'Hull_Bottom', pattern: /^(lower_hull|hull_bottom|transom_lower|keel)/i },
    { key: 'Interior', pattern: /^(interior|transom_interior)/i },
    { key: 'Bow', pattern: /^(foredeck|bow)/i },
    { key: 'Stern', pattern: /^(transom_white|transom_top|stern)/i },
    { key: 'Gunwale', pattern: /^(gunwale|white_topside)/i },
    { key: 'Rubber_Beading', pattern: /^(rubber_beading|black_perimeter_rub_rail|rub_rail|stern_motor_mount_plate)/i },
    { key: 'Design_01', pattern: /^(design_01|accent_cyan)/i },
    { key: 'Design_02', pattern: /^(design_02|accent_white)/i },
    { key: 'Design_03', pattern: /^(design_03|accent_red)/i },
];

interface HullSideTarget {
    side: HullSide;
    outwardZSign: number;
    mesh: THREE.Mesh;
    material: THREE.MeshStandardMaterial;
    overlayMesh: THREE.Mesh;
    overlayMaterial: THREE.MeshStandardMaterial;
}

function resolveMeshBoatSpaceBounds(mesh: THREE.Mesh, matrix: THREE.Matrix4): {
    minX: number;
    maxX: number;
    centerZ: number;
} {
    const pos = mesh.geometry.getAttribute('position');
    if (!pos || pos.count === 0) {
        return { minX: 0, maxX: 0, centerZ: 0 };
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const tmp = new THREE.Vector3();

    for (let i = 0; i < pos.count; i += 1) {
        tmp.fromBufferAttribute(pos, i).applyMatrix4(matrix);
        minX = Math.min(minX, tmp.x);
        maxX = Math.max(maxX, tmp.x);
        minZ = Math.min(minZ, tmp.z);
        maxZ = Math.max(maxZ, tmp.z);
    }

    return {
        minX,
        maxX,
        centerZ: (minZ + maxZ) / 2,
    };
}

function isExteriorHullSidePanel(meshName: string, bounds: { minX: number; maxX: number; centerZ: number }, totalBoatSpanX: number): boolean {
    if (/transom/i.test(meshName)) {
        return false;
    }

    const meshSpanX = bounds.maxX - bounds.minX;
    const hasSideSuffix = /(port|starboard|left|right)/i.test(meshName);
    const spansHull = totalBoatSpanX > 0.5 ? meshSpanX >= totalBoatSpanX * 0.45 : meshSpanX >= 1.2;

    return spansHull && (hasSideSuffix || Math.abs(bounds.centerZ) > 0.15);
}

function inferHullSide(meshName: string, centerZ: number): HullSide {
    if (/(port|left)/i.test(meshName)) {
        return 'left';
    }
    if (/(starboard|right)/i.test(meshName)) {
        return 'right';
    }
    return centerZ >= 0 ? 'left' : 'right';
}

export function FishingBoatModel({
    modelUrl,
    materialVariant,
    colors,
    patternId,
    boatName,
    stickers,
    customLogo,
    customLogoImage,
    parts,
    designPatterns,
    activePart = null,
    highlightSelectedPart = false,
    onSelectPart,
    onModelReady,
}: FishingBoatModelProps) {
    const gltf = useGLTF(modelUrl) as unknown as {
        scene: THREE.Group;
        parser?: GltfParserLike;
    };
    const [stickerLoadVersion, setStickerLoadVersion] = useState(0);
    const [fontsReadyVersion, setFontsReadyVersion] = useState(0);
    const [patternMaskVersion, setPatternMaskVersion] = useState(0);
    const [variantsReadyVersion, setVariantsReadyVersion] = useState(0);

    const loadedStickerImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const loadedPatternMasksRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const activePatternTexturesRef = useRef<THREE.CanvasTexture[]>([]);
    const activeOverlayTexturesRef = useRef<THREE.CanvasTexture[]>([]);
    const savedHighlightRef = useRef<Map<THREE.MeshStandardMaterial, { color: number; intensity: number }>>(new Map());

    useEffect(() => {
        let cancelled = false;
        if (typeof document !== 'undefined' && 'fonts' in document) {
            document.fonts.ready.then(() => {
                if (!cancelled) {
                    setFontsReadyVersion((v) => v + 1);
                }
            });
        }
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        const trimmed = boatName.text.trim();
        if (!trimmed || typeof document === 'undefined' || !('fonts' in document)) {
            return;
        }

        let cancelled = false;
        const family = getCanvasFontFamily(boatName.fontFamily);
        document.fonts
            .load(`${boatName.fontWeight} ${Math.round(boatName.fontSize * 3.1)}px ${family}`, trimmed)
            .then(() => {
                if (!cancelled) {
                    setFontsReadyVersion((v) => v + 1);
                }
            })
            .catch(() => {
                // Keep system font fallback cleanly
            });

        return () => {
            cancelled = true;
        };
    }, [boatName.fontFamily, boatName.fontSize, boatName.fontWeight, boatName.text]);

    // Preload any uv_mask image associated with the active dynamic design pattern
    const activePatternMeta = useMemo(
        () => designPatterns?.find((dp) => dp.code === patternId) ?? null,
        [designPatterns, patternId],
    );

    useEffect(() => {
        const maskUrl = activePatternMeta?.renderer_type === 'uv_mask' ? activePatternMeta.mask_image_url : null;
        if (!maskUrl || loadedPatternMasksRef.current.has(maskUrl)) {
            return;
        }

        let cancelled = false;
        loadImageFromUrl(maskUrl)
            .then((img) => {
                if (!cancelled) {
                    loadedPatternMasksRef.current.set(maskUrl, img);
                    setPatternMaskVersion((v) => v + 1);
                }
            })
            .catch(() => {
                // Fall back to procedural artwork if mask fails to load
            });

        return () => {
            cancelled = true;
        };
    }, [activePatternMeta]);

    const partsSignature = useMemo(() => {
        if (!parts || parts.length === 0) {
            return 'fallback';
        }
        return JSON.stringify(parts.map((p) => ({ k: p.key, m: p.meshes, mat: p.materials ?? [] })));
    }, [parts]);

    const {
        clonedScene,
        isFrpVariantAsset,
        frpSlots,
        partMaterials,
        partMeshes,
        hullSideTargets,
        hullMainSolidMaterials,
        overlayGeometries,
        clonedHullGeometries,
        meshPartLookup,
        mappedParts,
        modelBounds,
    } = useMemo(() => {
        const sceneClone = gltf.scene.clone(true);
        sceneClone.updateMatrixWorld(true);
        copyGltfAssociations(gltf.scene, sceneClone, gltf.parser?.associations);

        const isVariantAsset = modelHasVariantExtension(gltf.parser);
        const rawJson = gltf.parser?.json;
        const collectedMeshes: THREE.Mesh[] = [];
        sceneClone.traverse((object) => {
            if (object instanceof THREE.Mesh) {
                collectedMeshes.push(object);
            }
        });

        const boatBox = new THREE.Box3().setFromObject(sceneClone);
        const totalBoatSpanX = boatBox.max.x - boatBox.min.x;
        const boxSize = new THREE.Vector3();
        const boxCenter = new THREE.Vector3();
        boatBox.getSize(boxSize);
        boatBox.getCenter(boxCenter);

        const materialsByPart = new Map<BoatPartKey, THREE.MeshStandardMaterial[]>();
        const meshesByPart = new Map<BoatPartKey, THREE.Mesh[]>();
        const sideTargets: HullSideTarget[] = [];
        const solidHullMats: THREE.MeshStandardMaterial[] = [];
        const overlayGeos: THREE.BufferGeometry[] = [];
        const hullGeos: THREE.BufferGeometry[] = [];
        const lookup = new Map<THREE.Object3D, BoatPartKey>();
        const frpSlotList: FrpMeshSlot[] = [];

        if (isVariantAsset) {
            const seenParts = new Set<BoatPartKey>();

            for (const mesh of collectedMeshes) {
                mesh.castShadow = true;
                mesh.receiveShadow = true;

                const assoc = (mesh.userData.gltfAssociation ?? {}) as GltfAssociationMeta;
                const meshIdx = assoc.meshes;
                const primIdx = assoc.primitives ?? 0;
                const nodeIdx = assoc.nodes;

                const rawNodeName = nodeIdx !== undefined ? (rawJson?.nodes?.[nodeIdx]?.name ?? '') : '';
                const rawMeshObj = meshIdx !== undefined ? rawJson?.meshes?.[meshIdx] : undefined;
                const rawMeshName = rawMeshObj?.name ?? '';
                const rawPrim = rawMeshObj?.primitives?.[primIdx];
                const defaultMatIdx = rawPrim?.material ?? null;
                const rawMatName = defaultMatIdx !== null ? (rawJson?.materials?.[defaultMatIdx]?.name ?? '') : '';

                const variantMatIndices: Record<number, number> = {};
                for (const mapping of rawPrim?.extensions?.KHR_materials_variants?.mappings ?? []) {
                    if (mapping.material === undefined) continue;
                    for (const vi of mapping.variants ?? []) {
                        variantMatIndices[vi] = mapping.material;
                    }
                }

                const origMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
                if (!(origMat instanceof THREE.MeshStandardMaterial)) {
                    continue;
                }

                const baseMat = origMat.clone();
                baseMat.userData.originalMap = baseMat.map ?? null;
                baseMat.userData.originalColorHex = '#' + baseMat.color.getHexString(THREE.SRGBColorSpace).toUpperCase();

                const plainMat = baseMat.clone();
                if (plainMat.map) {
                    // Strip baked decorative variant textures while preserving normalMap & fiberglass clearcoat
                    plainMat.map = null;
                }
                plainMat.userData.originalMap = null;

                mesh.material = plainMat;

                const partKey = resolveSlotPartKey(rawNodeName, rawMeshName, rawMatName || baseMat.name, mesh.name, parts ?? []);

                const slot: FrpMeshSlot = {
                    mesh,
                    partKey,
                    rawNodeName,
                    rawMeshName,
                    rawMaterialName: rawMatName || baseMat.name,
                    hasNativeUv0: Boolean(rawPrim?.attributes?.TEXCOORD_0 ?? mesh.geometry.getAttribute('uv')),
                    defaultMatIndex: defaultMatIdx,
                    variantMatIndices,
                    baseMaterial: baseMat,
                    plainMaterial: plainMat,
                    variantMaterials: new Map([[0, baseMat]]),
                    variantBaseImages: new Map(),
                };

                const baseImg = baseMat.map?.image;
                if (baseImg && (baseImg instanceof HTMLImageElement || (typeof ImageBitmap !== 'undefined' && baseImg instanceof ImageBitmap))) {
                    slot.variantBaseImages.set(0, baseImg);
                }

                frpSlotList.push(slot);

                if (partKey) {
                    seenParts.add(partKey);
                    lookup.set(mesh, partKey);
                    const list = meshesByPart.get(partKey) ?? [];
                    list.push(mesh);
                    meshesByPart.set(partKey, list);

                    const matList = materialsByPart.get(partKey) ?? [];
                    matList.push(baseMat, plainMat);
                    materialsByPart.set(partKey, matList);
                }
            }

            return {
                clonedScene: sceneClone,
                isFrpVariantAsset: true,
                frpSlots: frpSlotList,
                partMaterials: materialsByPart,
                partMeshes: meshesByPart,
                hullSideTargets: sideTargets,
                hullMainSolidMaterials: solidHullMats,
                overlayGeometries: overlayGeos,
                clonedHullGeometries: hullGeos,
                meshPartLookup: lookup,
                mappedParts: Array.from(seenParts),
                modelBounds: {
                    size: [Number(boxSize.x.toFixed(3)), Number(boxSize.y.toFixed(3)), Number(boxSize.z.toFixed(3))] as [number, number, number],
                    center: [Number(boxCenter.x.toFixed(3)), Number(boxCenter.y.toFixed(3)), Number(boxCenter.z.toFixed(3))] as [number, number, number],
                    minY: Number(boatBox.min.y.toFixed(3)),
                },
            };
        }

        const meshToPartFromDb = new Map<string, BoatPartKey>();
        const materialToPartFromDb = new Map<string, BoatPartKey>();
        const hasDynamicParts = Boolean(parts && parts.length > 0);

        if (parts && parts.length > 0) {
            for (const part of parts) {
                for (const meshName of part.meshes ?? []) {
                    if (!meshToPartFromDb.has(meshName)) {
                        meshToPartFromDb.set(meshName, part.key);
                    }
                }
                for (const matName of part.materials ?? []) {
                    if (!materialToPartFromDb.has(matName)) {
                        materialToPartFromDb.set(matName, part.key);
                    }
                }
            }
        }

        const resolvePartForMesh = (mesh: THREE.Mesh): BoatPartKey | undefined => {
            if (hasDynamicParts) {
                const byMesh = meshToPartFromDb.get(mesh.name);
                if (byMesh) {
                    return byMesh;
                }

                const rawMats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
                for (const mat of rawMats) {
                    if (mat?.name && materialToPartFromDb.has(mat.name)) {
                        return materialToPartFromDb.get(mat.name);
                    }
                }

                return undefined;
            }

            const prototypeMatch = MESH_NAME_TO_PART_KEY[mesh.name];
            if (prototypeMatch) {
                return prototypeMatch;
            }

            for (const alias of FALLBACK_MESH_ALIASES) {
                if (alias.pattern.test(mesh.name)) {
                    return alias.key;
                }
            }

            return undefined;
        };

        for (const mesh of collectedMeshes) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;

            const partKey = resolvePartForMesh(mesh);
            if (!partKey) {
                continue;
            }

            lookup.set(mesh, partKey);

            const meshesList = meshesByPart.get(partKey) ?? [];
            meshesList.push(mesh);
            meshesByPart.set(partKey, meshesList);

            const originalMaterial = mesh.material;
            let primaryClonedMat: THREE.MeshStandardMaterial | null = null;
            const clonedMatsForMesh: THREE.MeshStandardMaterial[] = [];

            if (Array.isArray(originalMaterial)) {
                const clonedArray = originalMaterial.map((mat) => {
                    const cloned = mat.clone();
                    if (cloned instanceof THREE.MeshStandardMaterial) {
                        cloned.userData.originalMap = cloned.map ?? null;
                    }
                    return cloned;
                });
                mesh.material = clonedArray;

                for (const clonedMat of clonedArray) {
                    if (clonedMat instanceof THREE.MeshStandardMaterial) {
                        if (!primaryClonedMat) {
                            primaryClonedMat = clonedMat;
                        }
                        clonedMatsForMesh.push(clonedMat);
                        const list = materialsByPart.get(partKey) ?? [];
                        list.push(clonedMat);
                        materialsByPart.set(partKey, list);
                    }
                }
            } else if (originalMaterial) {
                const clonedMaterial = originalMaterial.clone();
                if (clonedMaterial instanceof THREE.MeshStandardMaterial) {
                    clonedMaterial.userData.originalMap = clonedMaterial.map ?? null;
                }
                mesh.material = clonedMaterial;

                if (clonedMaterial instanceof THREE.MeshStandardMaterial) {
                    primaryClonedMat = clonedMaterial;
                    clonedMatsForMesh.push(clonedMaterial);
                    const list = materialsByPart.get(partKey) ?? [];
                    list.push(clonedMaterial);
                    materialsByPart.set(partKey, list);
                }
            }

            if (partKey === 'Hull_Main' && primaryClonedMat) {
                const meshToRootMatrix = mesh.matrixWorld.clone();
                const bounds = resolveMeshBoatSpaceBounds(mesh, meshToRootMatrix);

                if (isExteriorHullSidePanel(mesh.name, bounds, totalBoatSpanX)) {
                    const side = inferHullSide(mesh.name, bounds.centerZ);
                    const outwardZSign = bounds.centerZ >= 0 ? 1 : -1;

                    const clonedGeometry = mesh.geometry.clone();
                    applyCurvedHullUVs(clonedGeometry, meshToRootMatrix, outwardZSign);
                    mesh.geometry = clonedGeometry;
                    hullGeos.push(clonedGeometry);

                    const overlayGeometry = createCurvedOverlayGeometry(clonedGeometry, meshToRootMatrix, outwardZSign, 0.015);
                    overlayGeos.push(overlayGeometry);

                    const overlayMaterial = new THREE.MeshStandardMaterial({
                        color: '#FFFFFF',
                        transparent: true,
                        opacity: 1,
                        alphaTest: 0.02,
                        depthWrite: false,
                        polygonOffset: true,
                        polygonOffsetFactor: -2,
                        polygonOffsetUnits: -2,
                        roughness: 0.34,
                        metalness: 0,
                        side: THREE.DoubleSide,
                    });

                    const overlayMesh = new THREE.Mesh(overlayGeometry, overlayMaterial);
                    overlayMesh.name = `Hull_Overlay_${mesh.name}`;
                    overlayMesh.position.copy(mesh.position);
                    overlayMesh.quaternion.copy(mesh.quaternion);
                    overlayMesh.scale.copy(mesh.scale);
                    overlayMesh.visible = false;
                    overlayMesh.renderOrder = 4;
                    mesh.parent?.add(overlayMesh);

                    lookup.set(overlayMesh, 'Hull_Main');
                    sideTargets.push({
                        side,
                        outwardZSign,
                        mesh,
                        material: primaryClonedMat,
                        overlayMesh,
                        overlayMaterial,
                    });
                } else {
                    for (const mat of clonedMatsForMesh) {
                        solidHullMats.push(mat);
                    }
                }
            }
        }

        return {
            clonedScene: sceneClone,
            isFrpVariantAsset: false,
            frpSlots: frpSlotList,
            partMaterials: materialsByPart,
            partMeshes: meshesByPart,
            hullSideTargets: sideTargets,
            hullMainSolidMaterials: solidHullMats,
            overlayGeometries: overlayGeos,
            clonedHullGeometries: hullGeos,
            meshPartLookup: lookup,
            mappedParts: Array.from(materialsByPart.keys()),
            modelBounds: {
                size: [
                    Number(boxSize.x.toFixed(3)),
                    Number(boxSize.y.toFixed(3)),
                    Number(boxSize.z.toFixed(3)),
                ] as [number, number, number],
                center: [
                    Number(boxCenter.x.toFixed(3)),
                    Number(boxCenter.y.toFixed(3)),
                    Number(boxCenter.z.toFixed(3)),
                ] as [number, number, number],
                minY: Number(boatBox.min.y.toFixed(3)),
            },
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [gltf.scene, partsSignature]);

    useEffect(() => {
        if (!isFrpVariantAsset || !gltf.parser || frpSlots.length === 0) {
            return;
        }
        const cancelledRef = { current: false };
        hydrateFrpSlotVariants(frpSlots, gltf.parser, cancelledRef)
            .then((ok) => {
                if (ok && !cancelledRef.current) {
                    setVariantsReadyVersion((v) => v + 1);
                }
            })
            .catch((err) => {
                console.warn('[FishingBoatModel] Variant material hydration warning:', err);
            });
        return () => {
            cancelledRef.current = true;
        };
    }, [frpSlots, gltf.parser, isFrpVariantAsset]);

    useEffect(() => {
        onModelReady?.(mappedParts, modelBounds);
    }, [mappedParts, modelBounds, onModelReady]);

    // Update colours, pattern visibility, variants, and hull graphics
    useEffect(() => {
        if (isFrpVariantAsset) {
            for (const prevTexture of activePatternTexturesRef.current) {
                prevTexture.dispose();
            }
            activePatternTexturesRef.current = [];

            const maskUrl = activePatternMeta?.renderer_type === 'uv_mask' ? activePatternMeta.mask_image_url : null;
            const loadedMaskImage = maskUrl ? (loadedPatternMasksRef.current.get(maskUrl) ?? null) : null;

            clearPartHighlight(savedHighlightRef.current);

            applyFrpAppearanceToSlots({
                slots: frpSlots,
                activeVariantCode: materialVariant,
                colors,
                parts: parts ?? [],
                patternId,
                boatName,
                stickers,
                stickerImages: loadedStickerImagesRef.current,
                customLogo,
                customLogoImage,
                maskImage: loadedMaskImage,
                generatedTexturesOut: activePatternTexturesRef.current,
            });

            if (highlightSelectedPart && activePart) {
                applyPartHighlightToMeshes(partMeshes.get(activePart) ?? [], savedHighlightRef.current);
            }
            return;
        }

        clearPartHighlight(savedHighlightRef.current);
        const useMeshStripes = patternId === 'classic_stripe';

        for (const [partKey, meshes] of partMeshes.entries()) {
            if (DESIGN_PART_KEYS.has(partKey)) {
                for (const mesh of meshes) {
                    mesh.visible = useMeshStripes;
                }
            }
        }

        for (const [partKey, materials] of partMaterials.entries()) {
            if (partKey === 'Hull_Main') {
                continue;
            }
            const hex = colors[partKey];
            if (!hex) {
                continue;
            }
            for (const material of materials) {
                material.color.set(hex);
                material.needsUpdate = true;
            }
        }

        if (colors.Hull_Main) {
            for (const mat of hullMainSolidMaterials) {
                mat.color.set(colors.Hull_Main);
                mat.needsUpdate = true;
            }
        }

        for (const prevTexture of activePatternTexturesRef.current) {
            prevTexture.dispose();
        }
        activePatternTexturesRef.current = [];

        const needsPatternMap = patternId !== 'plain' && patternId !== 'classic_stripe';
        const maskUrl = activePatternMeta?.renderer_type === 'uv_mask' ? activePatternMeta.mask_image_url : null;
        const loadedMaskImage = maskUrl ? (loadedPatternMasksRef.current.get(maskUrl) ?? null) : null;

        for (const target of hullSideTargets) {
            if (needsPatternMap) {
                const texture = renderHullPatternTexture({
                    side: target.side,
                    patternId,
                    hullColor: colors.Hull_Main ?? '#2563EB',
                    primaryColor: colors.Design_01 ?? '#06B6D4',
                    secondaryColor: colors.Design_02 ?? '#FFFFFF',
                    accentColor: colors.Design_03 ?? '#DC2626',
                    isNegativeZSide: target.outwardZSign < 0,
                    maskImage: loadedMaskImage,
                });
                activePatternTexturesRef.current.push(texture);
                target.material.map = texture;
                target.material.color.set('#FFFFFF');
            } else {
                target.material.map = (target.material.userData.originalMap as THREE.Texture | null) ?? null;
                target.material.color.set(colors.Hull_Main ?? '#2563EB');
            }

            target.material.needsUpdate = true;
        }

        if (highlightSelectedPart && activePart) {
            applyPartHighlightToMeshes(partMeshes.get(activePart) ?? [], savedHighlightRef.current);
        }
    }, [
        activePart,
        activePatternMeta,
        boatName,
        colors,
        customLogo,
        customLogoImage,
        fontsReadyVersion,
        frpSlots,
        highlightSelectedPart,
        hullMainSolidMaterials,
        hullSideTargets,
        isFrpVariantAsset,
        materialVariant,
        partMaterials,
        partMeshes,
        parts,
        patternId,
        patternMaskVersion,
        stickerLoadVersion,
        stickers,
        variantsReadyVersion,
    ]);

    // Ensure sticker SVG / raster images are loaded before rendering graphics overlay
    useEffect(() => {
        let cancelled = false;

        const pendingKeys = stickers.filter((sticker) => {
            const cacheKey = `${sticker.stickerId}:${sticker.color.toUpperCase()}:${sticker.imageUrl ?? ''}`;
            return !loadedStickerImagesRef.current.has(cacheKey);
        });

        if (pendingKeys.length === 0) {
            return;
        }

        Promise.allSettled(
            pendingKeys.map(async (sticker) => {
                const img = await getCachedStickerImage(sticker.stickerId, sticker.color, sticker.imageUrl);
                if (img) {
                    const cacheKey = `${sticker.stickerId}:${sticker.color.toUpperCase()}:${sticker.imageUrl ?? ''}`;
                    loadedStickerImagesRef.current.set(cacheKey, img);
                }
            }),
        ).then(() => {
            if (!cancelled) {
                setStickerLoadVersion((v) => v + 1);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [stickers]);

    // Render curved graphics overlay (Boat Name, Stickers, Custom Logo) for legacy non-variant models
    useEffect(() => {
        if (isFrpVariantAsset) {
            return;
        }
        const hasName = boatName.text.trim().length > 0;

        for (const prevTexture of activeOverlayTexturesRef.current) {
            prevTexture.dispose();
        }
        activeOverlayTexturesRef.current = [];

        const cachedBySideZ = new Map<string, THREE.CanvasTexture>();

        for (const target of hullSideTargets) {
            const side = target.side;
            const hasNameOnSide = hasName && (boatName.side === 'both' || boatName.side === side);
            const hasStickerOnSide = stickers.some((s) => s.side === 'both' || s.side === side);
            const hasLogoOnSide = Boolean(customLogo && customLogoImage) && (customLogo?.side === 'both' || customLogo?.side === side);

            if (!hasNameOnSide && !hasStickerOnSide && !hasLogoOnSide) {
                target.overlayMaterial.map = null;
                target.overlayMaterial.needsUpdate = true;
                target.overlayMesh.visible = false;
                continue;
            }

            const cacheKey = `${side}:${target.outwardZSign < 0 ? 'neg' : 'pos'}`;
            let texture = cachedBySideZ.get(cacheKey);
            if (!texture) {
                texture = renderHullGraphicsTexture({
                    side,
                    boatName,
                    stickers,
                    stickerImages: loadedStickerImagesRef.current,
                    customLogo,
                    customLogoImage,
                    isNegativeZSide: target.outwardZSign < 0,
                });
                cachedBySideZ.set(cacheKey, texture);
                activeOverlayTexturesRef.current.push(texture);
            }

            target.overlayMaterial.map = texture;
            target.overlayMaterial.needsUpdate = true;
            target.overlayMesh.visible = true;
        }
    }, [boatName, customLogo, customLogoImage, fontsReadyVersion, hullSideTargets, isFrpVariantAsset, stickerLoadVersion, stickers]);

    // Cleanup all dynamically created GPU resources on unmount or scene rebuild
    useEffect(() => {
        const patternTextures = activePatternTexturesRef;
        const overlayTextures = activeOverlayTexturesRef;
        const savedHighlight = savedHighlightRef.current;

        return () => {
            clearPartHighlight(savedHighlight);

            for (const tex of patternTextures.current) {
                tex.dispose();
            }
            patternTextures.current = [];

            for (const tex of overlayTextures.current) {
                tex.dispose();
            }
            overlayTextures.current = [];

            for (const slot of frpSlots) {
                slot.baseMaterial.dispose();
                slot.plainMaterial.dispose();
                for (const vMat of slot.variantMaterials.values()) {
                    vMat.dispose();
                }
            }

            for (const materials of partMaterials.values()) {
                for (const material of materials) {
                    material.dispose();
                }
            }
            for (const target of hullSideTargets) {
                target.overlayMaterial.dispose();
            }
            for (const geo of overlayGeometries) {
                geo.dispose();
            }
            for (const geo of clonedHullGeometries) {
                geo.dispose();
            }
        };
    }, [clonedHullGeometries, frpSlots, hullSideTargets, overlayGeometries, partMaterials]);

    const handlePointerClick = (event: ThreeEvent<MouseEvent>) => {
        if (!onSelectPart || event.delta > 4) {
            return;
        }

        const partKey = meshPartLookup.get(event.object);
        if (partKey) {
            event.stopPropagation();
            onSelectPart(partKey);
        }
    };

    const handlePointerOver = (event: ThreeEvent<PointerEvent>) => {
        if (meshPartLookup.has(event.object)) {
            event.stopPropagation();
            document.body.style.cursor = 'pointer';
        }
    };

    const handlePointerOut = () => {
        document.body.style.cursor = 'auto';
    };

    return <primitive object={clonedScene} onClick={handlePointerClick} onPointerOver={handlePointerOver} onPointerOut={handlePointerOut} />;
}
