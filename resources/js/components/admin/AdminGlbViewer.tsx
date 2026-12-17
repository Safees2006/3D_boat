import { CameraRig } from '@/components/configurator/CameraRig';
import { ViewerErrorBoundary } from '@/components/configurator/ViewerErrorBoundary';
import { CAMERA_VIEW_PRESETS } from '@/config/fishing-boat-config';
import { AssetOrientation } from '@/types/admin';
import { type CameraCommand, type CameraViewPreset } from '@/types/configurator';
import { ContactShadows, Environment, Lightformer, useGLTF, useProgress } from '@react-three/drei';
import { Canvas, type ThreeEvent } from '@react-three/fiber';
import { Compass, Loader2, Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';

interface AdminGlbViewerProps {
    modelUrl: string;
    modelName: string;
    orientation?: AssetOrientation;
    scale?: number;
    highlightedMeshes?: readonly string[];
    meshColorOverrides?: Readonly<Record<string, string>>;
    onSelectMesh?: (meshName: string) => void;
    heightClassName?: string;
}

const CAMERA_BUTTONS: Array<{ id: CameraViewPreset; label: string }> = [
    { id: 'perspective', label: 'Perspective' },
    { id: 'front', label: 'Front' },
    { id: 'back', label: 'Rear' },
    { id: 'left', label: 'Left' },
    { id: 'right', label: 'Right' },
    { id: 'top', label: 'Top' },
];

function AdminGlbSceneModel({
    modelUrl,
    orientation,
    scale = 1,
    highlightedMeshes = [],
    meshColorOverrides = {},
    onSelectMesh,
}: {
    modelUrl: string;
    orientation?: AssetOrientation;
    scale?: number;
    highlightedMeshes?: readonly string[];
    meshColorOverrides?: Readonly<Record<string, string>>;
    onSelectMesh?: (meshName: string) => void;
}) {
    const gltf = useGLTF(modelUrl);

    const { clonedScene, meshMaterialMap, centerOffset } = useMemo(() => {
        const scene = gltf.scene.clone(true);
        const map = new Map<string, Array<{ material: THREE.MeshStandardMaterial; baseColor: THREE.Color; baseEmissive: THREE.Color }>>();

        scene.traverse((obj) => {
            if (!(obj instanceof THREE.Mesh)) return;
            obj.castShadow = true;
            obj.receiveShadow = true;

            const meshKey = obj.name || 'UnnamedMesh';
            const rawMats = Array.isArray(obj.material) ? obj.material : [obj.material];
            const clonedMats = rawMats.map((mat) => {
                const cloned = mat ? mat.clone() : new THREE.MeshStandardMaterial({ color: '#cbd5e1' });
                if (cloned instanceof THREE.MeshStandardMaterial) {
                    const list = map.get(meshKey) ?? [];
                    list.push({
                        material: cloned,
                        baseColor: cloned.color.clone(),
                        baseEmissive: cloned.emissive ? cloned.emissive.clone() : new THREE.Color('#000000'),
                    });
                    map.set(meshKey, list);
                }
                return cloned;
            });

            obj.material = Array.isArray(obj.material) ? clonedMats : clonedMats[0];
        });

        const box = new THREE.Box3().setFromObject(scene);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const fitFactor = maxDim > 0 ? 4.4 / maxDim : 1;

        return {
            clonedScene: scene,
            meshMaterialMap: map,
            centerOffset: {
                x: -center.x * fitFactor,
                y: -box.min.y * fitFactor,
                z: -center.z * fitFactor,
                fitFactor,
            },
        };
    }, [gltf.scene]);

    // Apply live highlight & colour preview overrides without cloning again
    useEffect(() => {
        const highlighted = new Set(highlightedMeshes);

        meshMaterialMap.forEach((entries, meshName) => {
            const isHighlighted = highlighted.has(meshName);
            const overrideHex = meshColorOverrides[meshName];

            entries.forEach(({ material, baseColor, baseEmissive }) => {
                if (overrideHex) {
                    material.color.set(overrideHex);
                } else {
                    material.color.copy(baseColor);
                }

                if (isHighlighted) {
                    material.emissive.set('#0891B2');
                    material.emissiveIntensity = 0.45;
                } else {
                    material.emissive.copy(baseEmissive);
                    material.emissiveIntensity = 0;
                }
                material.needsUpdate = true;
            });
        });
    }, [meshMaterialMap, highlightedMeshes, meshColorOverrides]);

    useEffect(() => {
        return () => {
            meshMaterialMap.forEach((entries) => {
                entries.forEach(({ material }) => material.dispose());
            });
        };
    }, [meshMaterialMap]);

    const rotX = THREE.MathUtils.degToRad(orientation?.rotationX ?? 0);
    const rotY = THREE.MathUtils.degToRad(orientation?.rotationY ?? 0);
    const rotZ = THREE.MathUtils.degToRad(orientation?.rotationZ ?? 0);
    const effectiveScale = centerOffset.fitFactor * Math.max(scale, 0.05);

    const handleClick = (e: ThreeEvent<MouseEvent>) => {
        if (!onSelectMesh) return;
        e.stopPropagation();
        if (e.object?.name) {
            onSelectMesh(e.object.name);
        }
    };

    return (
        <group rotation={[rotX, rotY, rotZ]}>
            <primitive
                object={clonedScene}
                scale={effectiveScale}
                position={[centerOffset.x * Math.max(scale, 0.05), centerOffset.y * Math.max(scale, 0.05), centerOffset.z * Math.max(scale, 0.05)]}
                onClick={handleClick}
            />
        </group>
    );
}

function ViewerLoaderOverlay() {
    const { active, progress } = useProgress();
    if (!active) return null;

    return (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-900/55 backdrop-blur-xs">
            <Loader2 className="h-7 w-7 animate-spin text-sky-400" />
            <p className="mt-2 text-xs font-medium text-white">Loading 3D GLB Asset... {Math.round(progress)}%</p>
        </div>
    );
}

export function AdminGlbViewer({
    modelUrl,
    modelName,
    orientation,
    scale = 1,
    highlightedMeshes = [],
    meshColorOverrides = {},
    onSelectMesh,
    heightClassName = 'h-[430px] sm:h-[500px]',
}: AdminGlbViewerProps) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [activeView, setActiveView] = useState<CameraViewPreset>('perspective');
    const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);

    useEffect(() => {
        const handleFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
        document.addEventListener('fullscreenchange', handleFsChange);
        return () => document.removeEventListener('fullscreenchange', handleFsChange);
    }, []);

    const issueView = (preset: CameraViewPreset) => {
        setActiveView(preset);
        setCameraCommand({ type: 'view', preset, nonce: Date.now() });
    };

    const issueZoom = (factor: number) => {
        setCameraCommand({ type: 'zoom', factor, nonce: Date.now() });
    };

    const toggleFullscreen = async () => {
        if (!containerRef.current) return;
        try {
            if (!document.fullscreenElement) {
                await containerRef.current.requestFullscreen();
            } else {
                await document.exitFullscreen();
            }
        } catch {
            setIsFullscreen((prev) => !prev);
        }
    };

    return (
        <div
            ref={containerRef}
            className={`relative flex w-full min-w-0 flex-col overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-b from-[#092D40] via-[#0e4260] to-[#081d2c] shadow-sm dark:border-slate-800 ${
                isFullscreen ? 'fixed inset-0 z-50 h-screen rounded-none' : heightClassName
            }`}
        >
            {/* Top Viewer Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-slate-950/35 px-3 py-2 text-white">
                <div className="flex min-w-0 items-center gap-2 text-xs font-medium">
                    <Compass className="h-4 w-4 shrink-0 text-[#0891B2]" />
                    <span className="truncate">{modelName}</span>
                </div>

                <div className="flex flex-wrap items-center gap-1">
                    {CAMERA_BUTTONS.map((btn) => (
                        <button
                            key={btn.id}
                            type="button"
                            onClick={() => issueView(btn.id)}
                            className={`rounded-md px-2 py-1 text-[11px] font-medium transition ${
                                activeView === btn.id ? 'bg-[#0891B2] text-white' : 'bg-white/10 text-sky-100 hover:bg-white/20'
                            }`}
                        >
                            {btn.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* 3D Canvas */}
            <div className="relative min-h-0 min-w-0 flex-1">
                <ViewerErrorBoundary>
                    <ViewerLoaderOverlay />
                    <Canvas
                        shadows={{ type: THREE.PCFShadowMap }}
                        dpr={[1, 2]}
                        camera={{
                            position: CAMERA_VIEW_PRESETS.perspective.position,
                            fov: 40,
                            near: 0.1,
                            far: 120,
                        }}
                    >
                        <ambientLight intensity={0.6} />
                        <directionalLight position={[6, 9, 6]} intensity={1.35} castShadow shadow-mapSize={[1024, 1024]} />
                        <directionalLight position={[-6, 4, -5]} intensity={0.45} />

                        <Environment resolution={256}>
                            <Lightformer intensity={2} position={[0, 5, -3]} scale={[8, 2, 1]} />
                            <Lightformer intensity={1.2} position={[5, 2, 2]} rotation={[0, -Math.PI / 2, 0]} scale={[6, 2, 1]} />
                        </Environment>

                        <Suspense fallback={null}>
                            <AdminGlbSceneModel
                                modelUrl={modelUrl}
                                orientation={orientation}
                                scale={scale}
                                highlightedMeshes={highlightedMeshes}
                                meshColorOverrides={meshColorOverrides}
                                onSelectMesh={onSelectMesh}
                            />
                        </Suspense>

                        <ContactShadows position={[0, -0.02, 0]} opacity={0.45} scale={12} blur={2.2} far={4} />
                        <CameraRig command={cameraCommand} />
                    </Canvas>
                </ViewerErrorBoundary>

                {/* Bottom Floating Controls */}
                <div className="pointer-events-none absolute right-3 bottom-3 left-3 flex items-center justify-between gap-2">
                    <span className="rounded-md bg-slate-950/65 px-2.5 py-1 text-[11px] text-sky-100 backdrop-blur-xs">
                        Drag to orbit 360° · Scroll to zoom{onSelectMesh ? ' · Click mesh to highlight' : ''}
                    </span>

                    <div className="pointer-events-auto flex items-center gap-1 rounded-lg bg-slate-950/75 p-1 text-white backdrop-blur-xs">
                        <button type="button" onClick={() => issueZoom(0.8)} title="Zoom In" className="rounded p-1.5 hover:bg-white/15">
                            <ZoomIn className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => issueZoom(1.25)} title="Zoom Out" className="rounded p-1.5 hover:bg-white/15">
                            <ZoomOut className="h-3.5 w-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => issueView('perspective')}
                            title="Reset Camera"
                            className="rounded p-1.5 hover:bg-white/15"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={toggleFullscreen}
                            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen Preview'}
                            className="rounded p-1.5 hover:bg-white/15"
                        >
                            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
