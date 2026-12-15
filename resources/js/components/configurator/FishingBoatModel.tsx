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
    type BoatNameConfig,
    type BoatPartColors,
    type BoatPartKey,
    type CustomLogoConfig,
    type DesignPatternId,
    type PlacedStickerConfig,
} from '@/types/configurator';
import { useGLTF } from '@react-three/drei';
import { type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

interface FishingBoatModelProps {
    modelUrl: string;
    colors: BoatPartColors;
    patternId: DesignPatternId;
    boatName: BoatNameConfig;
    stickers: readonly PlacedStickerConfig[];
    customLogo: CustomLogoConfig | null;
    customLogoImage: HTMLImageElement | null;
    onSelectPart?: (partKey: BoatPartKey) => void;
    onModelReady?: (mappedParts: BoatPartKey[]) => void;
}

const DESIGN_PART_KEYS: ReadonlySet<BoatPartKey> = new Set(['Design_01', 'Design_02', 'Design_03']);

export function FishingBoatModel({
    modelUrl,
    colors,
    patternId,
    boatName,
    stickers,
    customLogo,
    customLogoImage,
    onSelectPart,
    onModelReady,
}: FishingBoatModelProps) {
    const gltf = useGLTF(modelUrl);
    const [stickerLoadVersion, setStickerLoadVersion] = useState(0);
    const [fontsReadyVersion, setFontsReadyVersion] = useState(0);

    const loadedStickerImagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
    const activePatternTexturesRef = useRef<{
        left: THREE.CanvasTexture | null;
        right: THREE.CanvasTexture | null;
    }>({ left: null, right: null });
    const activeOverlayTexturesRef = useRef<{
        left: THREE.CanvasTexture | null;
        right: THREE.CanvasTexture | null;
    }>({ left: null, right: null });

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

    const {
        clonedScene,
        partMaterials,
        partMeshes,
        hullMainMeshes,
        overlayMeshes,
        overlayMaterials,
        overlayGeometries,
        clonedHullGeometries,
        meshPartLookup,
        mappedParts,
    } = useMemo(() => {
        const sceneClone = gltf.scene.clone(true);
        const materialsByPart = new Map<BoatPartKey, THREE.MeshStandardMaterial[]>();
        const meshesByPart = new Map<BoatPartKey, THREE.Mesh[]>();
        const hullSides: Partial<Record<HullSide, { mesh: THREE.Mesh; material: THREE.MeshStandardMaterial }>> = {};
        const overlays: Partial<Record<HullSide, THREE.Mesh>> = {};
        const overlayMats: Partial<Record<HullSide, THREE.MeshStandardMaterial>> = {};
        const overlayGeos: THREE.BufferGeometry[] = [];
        const hullGeos: THREE.BufferGeometry[] = [];
        const lookup = new Map<THREE.Object3D, BoatPartKey>();

        const collectedMeshes: THREE.Mesh[] = [];
        sceneClone.traverse((object) => {
            if (object instanceof THREE.Mesh) {
                collectedMeshes.push(object);
            }
        });

        for (const mesh of collectedMeshes) {
            mesh.castShadow = true;
            mesh.receiveShadow = true;

            const partKey = MESH_NAME_TO_PART_KEY[mesh.name];
            if (!partKey) {
                continue;
            }

            lookup.set(mesh, partKey);

            const meshesList = meshesByPart.get(partKey) ?? [];
            meshesList.push(mesh);
            meshesByPart.set(partKey, meshesList);

            const originalMaterial = mesh.material;
            let primaryClonedMat: THREE.MeshStandardMaterial | null = null;

            if (Array.isArray(originalMaterial)) {
                const clonedArray = originalMaterial.map((mat) => mat.clone());
                mesh.material = clonedArray;

                for (const clonedMat of clonedArray) {
                    if (clonedMat instanceof THREE.MeshStandardMaterial) {
                        if (!primaryClonedMat) {
                            primaryClonedMat = clonedMat;
                        }
                        const list = materialsByPart.get(partKey) ?? [];
                        list.push(clonedMat);
                        materialsByPart.set(partKey, list);
                    }
                }
            } else if (originalMaterial) {
                const clonedMaterial = originalMaterial.clone();
                mesh.material = clonedMaterial;

                if (clonedMaterial instanceof THREE.MeshStandardMaterial) {
                    primaryClonedMat = clonedMaterial;
                    const list = materialsByPart.get(partKey) ?? [];
                    list.push(clonedMaterial);
                    materialsByPart.set(partKey, list);
                }
            }

            // Prepare curved UVs and overlay graphics surfaces on Hull_Main_Port & Starboard
            if ((mesh.name === 'Hull_Main_Port' || mesh.name === 'Hull_Main_Starboard') && primaryClonedMat) {
                const side: HullSide = mesh.name === 'Hull_Main_Port' ? 'left' : 'right';

                const clonedGeometry = mesh.geometry.clone();
                applyCurvedHullUVs(clonedGeometry, side);
                mesh.geometry = clonedGeometry;
                hullGeos.push(clonedGeometry);

                hullSides[side] = { mesh, material: primaryClonedMat };

                const overlayGeometry = createCurvedOverlayGeometry(clonedGeometry, side, 0.015);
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
                overlayMesh.name = `Hull_Overlay_${side === 'left' ? 'Port' : 'Starboard'}`;
                overlayMesh.visible = false;
                overlayMesh.renderOrder = 4;
                mesh.parent?.add(overlayMesh);

                overlays[side] = overlayMesh;
                overlayMats[side] = overlayMaterial;
                lookup.set(overlayMesh, 'Hull_Main');
            }
        }

        return {
            clonedScene: sceneClone,
            partMaterials: materialsByPart,
            partMeshes: meshesByPart,
            hullMainMeshes: hullSides,
            overlayMeshes: overlays,
            overlayMaterials: overlayMats,
            overlayGeometries: overlayGeos,
            clonedHullGeometries: hullGeos,
            meshPartLookup: lookup,
            mappedParts: Array.from(materialsByPart.keys()),
        };
    }, [gltf.scene]);

    useEffect(() => {
        onModelReady?.(mappedParts);
    }, [mappedParts, onModelReady]);

    // Update colours, pattern visibility, and pattern textures on Hull_Main
    useEffect(() => {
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

        const sides: HullSide[] = ['left', 'right'];
        const needsPatternMap = patternId !== 'plain' && patternId !== 'classic_stripe';

        for (const side of sides) {
            const entry = hullMainMeshes[side];
            if (!entry) {
                continue;
            }

            const prevTexture = activePatternTexturesRef.current[side];
            if (prevTexture) {
                prevTexture.dispose();
                activePatternTexturesRef.current[side] = null;
            }

            if (needsPatternMap) {
                const texture = renderHullPatternTexture({
                    side,
                    patternId,
                    hullColor: colors.Hull_Main,
                    primaryColor: colors.Design_01,
                    secondaryColor: colors.Design_02,
                    accentColor: colors.Design_03,
                });
                activePatternTexturesRef.current[side] = texture;
                entry.material.map = texture;
                entry.material.color.set('#FFFFFF');
            } else {
                entry.material.map = null;
                entry.material.color.set(colors.Hull_Main);
            }

            entry.material.needsUpdate = true;
        }
    }, [colors, hullMainMeshes, partMaterials, partMeshes, patternId]);

    // Ensure sticker SVG images are loaded before rendering graphics overlay
    useEffect(() => {
        let cancelled = false;

        const pendingKeys = stickers.filter((sticker) => {
            const cacheKey = `${sticker.stickerId}:${sticker.color.toUpperCase()}:${sticker.imageUrl ?? ''}`;
            return !loadedStickerImagesRef.current.has(cacheKey);
        });

        if (pendingKeys.length === 0) {
            return;
        }

        Promise.all(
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

    // Render curved graphics overlay (Boat Name, Stickers, Custom Logo)
    useEffect(() => {
        const sides: HullSide[] = ['left', 'right'];
        const hasName = boatName.text.trim().length > 0;

        for (const side of sides) {
            const overlayMesh = overlayMeshes[side];
            const overlayMat = overlayMaterials[side];
            if (!overlayMesh || !overlayMat) {
                continue;
            }

            const prevTexture = activeOverlayTexturesRef.current[side];
            if (prevTexture) {
                prevTexture.dispose();
                activeOverlayTexturesRef.current[side] = null;
            }

            const hasNameOnSide = hasName && (boatName.side === 'both' || boatName.side === side);
            const hasStickerOnSide = stickers.some((s) => s.side === 'both' || s.side === side);
            const hasLogoOnSide = Boolean(customLogo && customLogoImage) && (customLogo?.side === 'both' || customLogo?.side === side);

            if (!hasNameOnSide && !hasStickerOnSide && !hasLogoOnSide) {
                overlayMat.map = null;
                overlayMat.needsUpdate = true;
                overlayMesh.visible = false;
                continue;
            }

            const texture = renderHullGraphicsTexture({
                side,
                boatName,
                stickers,
                stickerImages: loadedStickerImagesRef.current,
                customLogo,
                customLogoImage,
            });

            activeOverlayTexturesRef.current[side] = texture;
            overlayMat.map = texture;
            overlayMat.needsUpdate = true;
            overlayMesh.visible = true;
        }
    }, [boatName, customLogo, customLogoImage, fontsReadyVersion, overlayMaterials, overlayMeshes, stickerLoadVersion, stickers]);

    // Cleanup all dynamically created GPU resources on unmount
    useEffect(() => {
        const patternTextures = activePatternTexturesRef.current;
        const overlayTextures = activeOverlayTexturesRef.current;

        return () => {
            for (const side of ['left', 'right'] as const) {
                patternTextures[side]?.dispose();
                overlayTextures[side]?.dispose();
            }
            for (const materials of partMaterials.values()) {
                for (const material of materials) {
                    material.dispose();
                }
            }
            for (const mat of Object.values(overlayMaterials)) {
                mat?.dispose();
            }
            for (const geo of overlayGeometries) {
                geo.dispose();
            }
            for (const geo of clonedHullGeometries) {
                geo.dispose();
            }
        };
    }, [clonedHullGeometries, overlayGeometries, overlayMaterials, partMaterials]);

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
