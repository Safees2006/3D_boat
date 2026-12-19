import { CameraRig, type CameraModelBounds, computeFramedPresetPose } from '@/components/configurator/CameraRig';
import { FishingBoatModel } from '@/components/configurator/FishingBoatModel';
import { ViewerErrorBoundary } from '@/components/configurator/ViewerErrorBoundary';
import { CAMERA_VIEW_PRESETS, FISHING_BOAT_PARTS } from '@/config/fishing-boat-config';
import { downloadDataUrl } from '@/lib/customization-client';
import {
    type BoatNameConfig,
    type BoatPartColors,
    type BoatPartKey,
    type CameraCommand,
    type CameraViewPreset,
    type CustomLogoConfig,
    type DesignPatternId,
    type DynamicBoatPartOption,
    type DynamicDesignPatternOption,
    type PlacedStickerConfig,
    type PreviewCaptureApi,
} from '@/types/configurator';
import { ContactShadows, Environment, Lightformer, useGLTF, useProgress } from '@react-three/drei';
import { Canvas, useThree } from '@react-three/fiber';
import { Camera, Compass, Download, Loader2, Maximize2, Minimize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface BoatCanvasViewerProps {
    modelUrl: string;
    modelName: string;
    materialVariant?: string | null;
    colors: BoatPartColors;
    patternId: DesignPatternId;
    boatName: BoatNameConfig;
    stickers: readonly PlacedStickerConfig[];
    customLogo: CustomLogoConfig | null;
    customLogoImage: HTMLImageElement | null;
    parts?: readonly DynamicBoatPartOption[];
    designPatterns?: readonly DynamicDesignPatternOption[];
    activePart: BoatPartKey;
    highlightSelectedPart?: boolean;
    initialPreset?: CameraViewPreset;
    assetScale?: number;
    assetOrientation?: {
        x?: number;
        y?: number;
        z?: number;
        rotationX?: number;
        rotationY?: number;
        rotationZ?: number;
    };
    readOnly?: boolean;
    embeddedMobile?: boolean;
    onSelectPart?: (partKey: BoatPartKey) => void;
    onRegisterCaptureApi?: (api: PreviewCaptureApi) => void;
    onModelLoaded?: (diagnostics?: {
        mappedPartsCount: number;
        boundingBox?: {
            size: [number, number, number];
            center: [number, number, number];
        };
    }) => void;
    onLoadingProgress?: (progress: number) => void;
    onViewerError?: (message: string) => void;
    externalCameraPreset?: { preset: CameraViewPreset; nonce: number } | null;
}

interface OrbitControlsLike {
    target: THREE.Vector3;
    enableDamping: boolean;
    update: () => void;
}

function temporarilySuspendVesselHighlights(root: THREE.Object3D): () => void {
    const suspended: Array<{ mat: THREE.MeshStandardMaterial; emissiveHex: number; intensity: number }> = [];
    root.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
            if (!(mat instanceof THREE.MeshStandardMaterial)) continue;
            if (mat.emissive.getHex() === 0x0891b2 && mat.emissiveIntensity > 0) {
                suspended.push({
                    mat,
                    emissiveHex: mat.emissive.getHex(),
                    intensity: mat.emissiveIntensity,
                });
                mat.emissive.setHex(0x000000);
                mat.emissiveIntensity = 0;
                mat.needsUpdate = true;
            }
        }
    });

    return () => {
        for (const item of suspended) {
            item.mat.emissive.setHex(item.emissiveHex);
            item.mat.emissiveIntensity = item.intensity;
            item.mat.needsUpdate = true;
        }
    };
}

function CanvasSnapshotBridge({
    modelBounds,
    onRegisterCaptureApi,
}: {
    modelBounds?: CameraModelBounds | null;
    onRegisterCaptureApi?: (api: PreviewCaptureApi) => void;
}) {
    const { gl, scene, camera, controls, size } = useThree();

    useEffect(() => {
        if (!onRegisterCaptureApi) {
            return;
        }

        const applyPoseForCapture = (preset: CameraViewPreset) => {
            const orbit = controls as unknown as OrbitControlsLike | null;
            const pose = computeFramedPresetPose(preset, size.width, size.height, modelBounds);
            camera.position.copy(pose.position);
            if (orbit) {
                orbit.target.copy(pose.target);
                orbit.update();
            } else {
                camera.lookAt(pose.target);
            }
            camera.updateProjectionMatrix();
        };

        const captureAngle = (preset: CameraViewPreset, mimeType: 'image/png' | 'image/jpeg' = 'image/jpeg', quality = 0.9): string | null => {
            const orbit = controls as unknown as OrbitControlsLike | null;
            const prevPos = camera.position.clone();
            const prevTarget = orbit ? orbit.target.clone() : new THREE.Vector3(...CAMERA_VIEW_PRESETS.perspective.target);
            const prevDamping = orbit?.enableDamping ?? false;
            const restoreHighlight = temporarilySuspendVesselHighlights(scene);

            try {
                if (orbit) {
                    orbit.enableDamping = false;
                }

                applyPoseForCapture(preset);
                gl.render(scene, camera);
                const dataUrl = gl.domElement.toDataURL(mimeType, quality);
                if (!dataUrl || !dataUrl.startsWith('data:image/') || dataUrl.length < 100) {
                    return null;
                }
                return dataUrl;
            } catch {
                return null;
            } finally {
                restoreHighlight();
                camera.position.copy(prevPos);
                if (orbit) {
                    orbit.target.copy(prevTarget);
                    orbit.enableDamping = prevDamping;
                    orbit.update();
                } else {
                    camera.lookAt(prevTarget);
                }
                camera.updateProjectionMatrix();
                gl.render(scene, camera);
            }
        };

        const captureAngles = (
            presets: readonly CameraViewPreset[],
            mimeType: 'image/png' | 'image/jpeg' = 'image/jpeg',
            quality = 0.9,
        ): Partial<Record<CameraViewPreset, string>> => {
            const orbit = controls as unknown as OrbitControlsLike | null;
            const prevPos = camera.position.clone();
            const prevTarget = orbit ? orbit.target.clone() : new THREE.Vector3(...CAMERA_VIEW_PRESETS.perspective.target);
            const prevDamping = orbit?.enableDamping ?? false;
            const results: Partial<Record<CameraViewPreset, string>> = {};
            const restoreHighlight = temporarilySuspendVesselHighlights(scene);

            try {
                if (orbit) {
                    orbit.enableDamping = false;
                }

                for (const preset of presets) {
                    applyPoseForCapture(preset);
                    gl.render(scene, camera);

                    const dataUrl = gl.domElement.toDataURL(mimeType, quality);
                    if (dataUrl && dataUrl.startsWith('data:image/') && dataUrl.length >= 100) {
                        results[preset] = dataUrl;
                    }
                }
            } catch {
                // Return only successfully captured views
            } finally {
                restoreHighlight();
                camera.position.copy(prevPos);
                if (orbit) {
                    orbit.target.copy(prevTarget);
                    orbit.enableDamping = prevDamping;
                    orbit.update();
                } else {
                    camera.lookAt(prevTarget);
                }
                camera.updateProjectionMatrix();
                gl.render(scene, camera);
            }

            return results;
        };

        const exportGlb = async (): Promise<Blob | null> => {
            const vesselGroup = scene.getObjectByName('BoatCraftCustomizedVessel');
            if (!vesselGroup) {
                return null;
            }

            const restoreHighlight = temporarilySuspendVesselHighlights(vesselGroup);

            try {
                vesselGroup.updateMatrixWorld(true);
                const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
                const exporter = new GLTFExporter();
                const glbBuffer = await exporter.parseAsync(vesselGroup, {
                    binary: true,
                    onlyVisible: true,
                });

                if (!(glbBuffer instanceof ArrayBuffer)) {
                    return null;
                }

                return new Blob([glbBuffer], { type: 'model/gltf-binary' });
            } catch (error) {
                console.error('[BoatCanvas] Failed to export customized GLB:', error);
                return null;
            } finally {
                restoreHighlight();
            }
        };

        onRegisterCaptureApi({ captureAngle, captureAngles, exportGlb });
    }, [camera, controls, gl, modelBounds, onRegisterCaptureApi, scene, size.height, size.width]);

    return null;
}

const VIEW_PRESET_ORDER: readonly CameraViewPreset[] = ['perspective', 'front', 'back', 'left', 'right', 'top'];

function LoadingOverlay({
    isReady,
    onLoadingProgress,
}: {
    isReady: boolean;
    onLoadingProgress?: (progress: number) => void;
}) {
    const { active, progress } = useProgress();
    const roundedProgress = Math.min(100, Math.round(progress));

    useEffect(() => {
        onLoadingProgress?.(isReady && !active ? 100 : roundedProgress);
    }, [active, isReady, onLoadingProgress, roundedProgress]);

    if (isReady && !active) {
        return null;
    }

    return (
        <div
            className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-slate-950/70 backdrop-blur-sm"
            role="status"
            aria-live="polite"
        >
            <div className="flex items-center gap-2.5 text-sky-200">
                <Loader2 className="size-5 animate-spin text-cyan-400" />
                <span className="text-sm font-medium tracking-wide">Loading 3D Boat Model... {roundedProgress}%</span>
            </div>
            <div className="h-1.5 w-48 overflow-hidden rounded-full bg-slate-800">
                <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all duration-200"
                    style={{ width: `${roundedProgress}%` }}
                />
            </div>
        </div>
    );
}

export function BoatCanvasViewer({
    modelUrl,
    modelName,
    materialVariant = null,
    colors,
    patternId,
    boatName,
    stickers,
    customLogo,
    customLogoImage,
    parts,
    designPatterns,
    activePart,
    highlightSelectedPart = false,
    initialPreset = 'perspective',
    assetScale = 1,
    assetOrientation,
    readOnly = false,
    embeddedMobile = false,
    onSelectPart,
    onRegisterCaptureApi,
    onModelLoaded,
    onLoadingProgress,
    onViewerError,
    externalCameraPreset,
}: BoatCanvasViewerProps) {
    const [activePreset, setActivePreset] = useState<CameraViewPreset>(initialPreset);
    const [cameraCommand, setCameraCommand] = useState<CameraCommand | null>(null);
    const [viewerKey, setViewerKey] = useState(0);
    const [isModelReady, setIsModelReady] = useState(false);
    const [modelBounds, setModelBounds] = useState<CameraModelBounds | null>(null);

    useEffect(() => {
        setIsModelReady(false);
        setModelBounds(null);
    }, [modelUrl]);
    const [webGLSupported, setWebGLSupported] = useState<boolean>(true);
    const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
    const [captureError, setCaptureError] = useState<string | null>(null);
    const [isFullscreen, setIsFullscreen] = useState(false);

    const containerRef = useRef<HTMLDivElement | null>(null);
    const commandNonceRef = useRef(0);
    const captureApiRef = useRef<PreviewCaptureApi | null>(null);

    useEffect(() => {
        const handleFullscreenChange = () => {
            if (document.fullscreenElement === null) {
                setIsFullscreen(false);
            } else if (document.fullscreenElement === containerRef.current) {
                setIsFullscreen(true);
            }
        };

        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, []);

    const handleToggleFullscreen = async () => {
        if (!containerRef.current) {
            return;
        }

        if (document.fullscreenElement === containerRef.current) {
            await document.exitFullscreen().catch(() => setIsFullscreen(false));
            return;
        }

        if (typeof containerRef.current.requestFullscreen === 'function') {
            try {
                await containerRef.current.requestFullscreen();
                setIsFullscreen(true);
                return;
            } catch {
                // Fall back to fixed viewport mode if native fullscreen is blocked
            }
        }

        setIsFullscreen((prev) => !prev);
    };

    useEffect(() => {
        try {
            const canvas = document.createElement('canvas');
            const gl = canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl');
            const supported = Boolean(gl);
            setWebGLSupported(supported);
            if (!supported) {
                onViewerError?.('WebGL is unavailable on this device.');
            }
        } catch {
            setWebGLSupported(false);
            onViewerError?.('WebGL initialization failed.');
        }
    }, [onViewerError]);

    useEffect(() => {
        if (!externalCameraPreset) return;
        setActivePreset(externalCameraPreset.preset);
        setCameraCommand({
            type: 'view',
            preset: externalCameraPreset.preset,
            nonce: externalCameraPreset.nonce,
        });
    }, [externalCameraPreset]);

    const handleRegisterCapture = useCallback(
        (api: PreviewCaptureApi) => {
            captureApiRef.current = api;
            onRegisterCaptureApi?.(api);
        },
        [onRegisterCaptureApi],
    );

    const nextNonce = () => {
        commandNonceRef.current += 1;
        return commandNonceRef.current;
    };

    const handleSelectView = (preset: CameraViewPreset) => {
        setActivePreset(preset);
        setCameraCommand({
            type: 'view',
            preset,
            nonce: nextNonce(),
        });
    };

    const handleResetCamera = () => {
        handleSelectView(initialPreset);
    };

    const handleZoom = (factor: number) => {
        setCameraCommand({
            type: 'zoom',
            factor,
            nonce: nextNonce(),
        });
    };

    const handleModelReady = useCallback(
        (
            mappedParts: BoatPartKey[],
            bounds?: CameraModelBounds,
        ) => {
            if (bounds) {
                setModelBounds(bounds);
            }
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    setIsModelReady(true);
                    console.info('[BoatCanvas] Model ready', {
                        modelUrl,
                        mappedPartsCount: mappedParts.length,
                        boundingBox: bounds,
                    });
                    onModelLoaded?.({
                        mappedPartsCount: mappedParts.length,
                        boundingBox: bounds,
                    });
                });
            });
        },
        [modelUrl, onModelLoaded],
    );

    const handleRetry = () => {
        useGLTF.clear(modelUrl);
        setIsModelReady(false);
        setCaptureError(null);
        setViewerKey((prev) => prev + 1);
    };

    const handleDownloadPreview = (preset: CameraViewPreset, format: 'png' | 'jpeg') => {
        setCaptureError(null);
        setDownloadMenuOpen(false);

        if (!captureApiRef.current || !isModelReady) {
            setCaptureError('Please wait for the 3D boat model to finish loading before downloading a preview.');
            return;
        }

        const mime = format === 'png' ? 'image/png' : 'image/jpeg';
        const dataUrl = captureApiRef.current.captureAngle(preset, mime, 0.92);
        if (!dataUrl) {
            setCaptureError('Unable to capture 3D preview image from the WebGL canvas.');
            return;
        }

        const safeName = modelName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
        downloadDataUrl(dataUrl, `${safeName}-${preset}.${format}`);
    };

    const activePartMeta = FISHING_BOAT_PARTS.find((part) => part.key === activePart);
    const dynamicActivePart = parts?.find((part) => part.key === activePart);
    const activePartLabel = dynamicActivePart?.label ?? activePartMeta?.label;
    const activePartHex = colors[activePart] ?? dynamicActivePart?.defaultColor ?? activePartMeta?.defaultColor ?? '#FFFFFF';

    const rotXDeg = assetOrientation?.rotationX ?? assetOrientation?.x ?? 0;
    const rotYDeg = assetOrientation?.rotationY ?? assetOrientation?.y ?? 0;
    const rotZDeg = assetOrientation?.rotationZ ?? assetOrientation?.z ?? 0;

    return (
        <div
            ref={containerRef}
            className={`relative flex h-full w-full min-w-0 flex-col overflow-hidden bg-[radial-gradient(ellipse_at_top,_#0f2942_0%,_#091728_55%,_#040c17_100%)] ${
                embeddedMobile
                    ? 'rounded-none border-0'
                    : isFullscreen
                      ? 'fixed inset-0 z-50 rounded-none border border-slate-800/80 shadow-2xl'
                      : 'rounded-2xl border border-slate-800/80 shadow-2xl'
            }`}
        >
            {/* Top Viewer HUD */}
            {!embeddedMobile && (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex flex-wrap items-start justify-between gap-2 p-3 sm:p-4">
                <div className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border border-white/10 bg-slate-950/75 px-3 py-1.5 text-xs text-slate-200 backdrop-blur-md">
                    <Compass className="size-3.5 text-cyan-400" />
                    <span className="font-medium text-white">{modelName}</span>
                    {!readOnly && activePartLabel && (
                        <>
                            <span className="text-slate-500">•</span>
                            <span className="inline-flex items-center gap-1.5 text-cyan-300">
                                <span
                                    className="size-2.5 rounded-full border border-white/40"
                                    style={{
                                        backgroundColor: activePartHex,
                                    }}
                                />
                                {activePartLabel}
                            </span>
                        </>
                    )}
                </div>

                {/* Zoom, Download & Reset Camera Toolbar */}
                <div className="pointer-events-auto relative flex items-center gap-1 rounded-xl border border-white/10 bg-slate-950/75 p-1 backdrop-blur-md">
                    <button
                        type="button"
                        onClick={() => handleZoom(0.8)}
                        title="Zoom In"
                        aria-label="Zoom In"
                        className="inline-flex size-8 items-center justify-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white"
                    >
                        <ZoomIn className="size-4" />
                    </button>
                    <button
                        type="button"
                        onClick={() => handleZoom(1.25)}
                        title="Zoom Out"
                        aria-label="Zoom Out"
                        className="inline-flex size-8 items-center justify-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white"
                    >
                        <ZoomOut className="size-4" />
                    </button>
                    <div className="mx-0.5 h-4 w-px bg-white/15" />
                    <button
                        type="button"
                        onClick={() => setDownloadMenuOpen((prev) => !prev)}
                        title="Download 3D Preview"
                        aria-expanded={downloadMenuOpen}
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
                    >
                        <Download className="size-3.5" />
                        <span className="hidden sm:inline">Preview</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleResetCamera}
                        title="Reset Camera"
                        className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
                    >
                        <RotateCcw className="size-3.5" />
                        <span className="hidden sm:inline">Reset View</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleToggleFullscreen}
                        title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen 3D View'}
                        aria-label={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen 3D View'}
                        className="inline-flex size-8 items-center justify-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white"
                    >
                        {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                    </button>

                    {downloadMenuOpen && (
                        <div className="absolute top-full right-0 z-30 mt-2 w-60 rounded-xl border border-slate-700 bg-slate-950/95 p-2 text-xs text-slate-200 shadow-2xl backdrop-blur-md">
                            <p className="mb-1.5 flex items-center gap-1.5 px-2 py-1 text-[11px] font-semibold text-cyan-300">
                                <Camera className="size-3.5" />
                                Download Angle Preview
                            </p>
                            <div className="space-y-1">
                                {VIEW_PRESET_ORDER.map((preset) => (
                                    <div key={preset} className="flex items-center justify-between rounded-lg px-2 py-1 hover:bg-white/5">
                                        <span>{CAMERA_VIEW_PRESETS[preset].label}</span>
                                        <div className="flex gap-1">
                                            <button
                                                type="button"
                                                onClick={() => handleDownloadPreview(preset, 'png')}
                                                className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold hover:bg-sky-500 hover:text-white"
                                            >
                                                PNG
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => handleDownloadPreview(preset, 'jpeg')}
                                                className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold hover:bg-sky-500 hover:text-white"
                                            >
                                                JPG
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </div>
            )}

            {captureError && (
                <div
                    role="alert"
                    className="absolute inset-x-4 top-16 z-20 rounded-xl border border-rose-500/40 bg-rose-950/90 px-3 py-2 text-xs text-rose-200 shadow-lg"
                >
                    {captureError}
                </div>
            )}

            {/* 3D Canvas Viewport */}
            <div className="relative min-h-0 min-w-0 flex-1 touch-none">
                {!webGLSupported ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-6 text-center text-slate-200">
                        <Maximize2 className="size-8 text-cyan-400" />
                        <p className="text-sm font-semibold text-white">WebGL is unavailable in this browser</p>
                        <p className="max-w-sm text-xs text-slate-400">
                            Hardware acceleration or WebGL support is required to render the interactive 3D fishing boat model.
                        </p>
                    </div>
                ) : (
                    <ViewerErrorBoundary key={viewerKey} onRetry={handleRetry} onError={onViewerError}>
                        <LoadingOverlay isReady={isModelReady} onLoadingProgress={onLoadingProgress} />
                        <Canvas
                            shadows={{ type: THREE.PCFShadowMap }}
                            dpr={[1, 1.5]}
                            camera={{
                                position: CAMERA_VIEW_PRESETS[initialPreset].position,
                                fov: 40,
                                near: 0.05,
                                far: 150,
                            }}
                            gl={{
                                antialias: true,
                                powerPreference: 'high-performance',
                                toneMapping: THREE.ACESFilmicToneMapping,
                                toneMappingExposure: 1.05,
                            }}
                            onCreated={({ gl }) => {
                                const rect = gl.domElement.getBoundingClientRect();
                                console.info(
                                    '[BoatCanvas] WebGL renderer initialized ' +
                                        JSON.stringify({
                                            bufW: gl.domElement.width,
                                            bufH: gl.domElement.height,
                                            cssW: Math.round(rect.width),
                                            cssH: Math.round(rect.height),
                                            innerW: window.innerWidth,
                                            innerH: window.innerHeight,
                                            dpr: gl.getPixelRatio(),
                                        }),
                                );
                                gl.domElement.addEventListener(
                                    'webglcontextlost',
                                    (event) => {
                                        event.preventDefault();
                                        console.error('[BoatCanvas] WebGL context lost');
                                        onViewerError?.('WebGL rendering context was lost. Please retry.');
                                    },
                                    false,
                                );
                            }}
                        >
                            {/* Marine Sky & Studio Lighting */}
                            <hemisphereLight args={['#e0f2fe', '#0c4a6e', 0.75]} />
                            <ambientLight intensity={0.35} />
                            <directionalLight
                                position={[6, 9, 5]}
                                intensity={2.15}
                                castShadow
                                shadow-mapSize={[1024, 1024]}
                                shadow-bias={-0.0004}
                                shadow-camera-near={1}
                                shadow-camera-far={22}
                                shadow-camera-left={-4.5}
                                shadow-camera-right={4.5}
                                shadow-camera-top={4.5}
                                shadow-camera-bottom={-4.5}
                            />
                            <directionalLight position={[-6, 4, -5]} intensity={0.8} color="#bae6fd" />

                            {/* Procedural Local Studio Reflections (zero external HDRI requests) */}
                            <Environment resolution={256}>
                                <group rotation={[-Math.PI / 3, 0, 0]}>
                                    <Lightformer form="rect" intensity={2.2} position={[0, 6, -4]} scale={[12, 6, 1]} color="#f0f9ff" />
                                    <Lightformer form="rect" intensity={1.3} position={[6, 3, 4]} scale={[8, 4, 1]} color="#bae6fd" />
                                    <Lightformer form="rect" intensity={0.9} position={[-6, 2, -2]} scale={[8, 4, 1]} color="#e0f2fe" />
                                    <Lightformer
                                        form="ring"
                                        intensity={0.6}
                                        position={[0, -5, 0]}
                                        rotation={[Math.PI / 2, 0, 0]}
                                        scale={[10, 10, 1]}
                                        color="#0284c7"
                                    />
                                </group>
                            </Environment>

                            <Suspense fallback={null}>
                                <group
                                    name="BoatCraftCustomizedVessel"
                                    scale={assetScale > 0 ? assetScale : 1}
                                    rotation={[
                                        THREE.MathUtils.degToRad(rotXDeg),
                                        THREE.MathUtils.degToRad(rotYDeg),
                                        THREE.MathUtils.degToRad(rotZDeg),
                                    ]}
                                >
                                    <FishingBoatModel
                                        modelUrl={modelUrl}
                                        materialVariant={materialVariant}
                                        colors={colors}
                                        patternId={patternId}
                                        boatName={boatName}
                                        stickers={stickers}
                                        customLogo={customLogo}
                                        customLogoImage={customLogoImage}
                                        parts={parts}
                                        designPatterns={designPatterns}
                                        activePart={activePart}
                                        highlightSelectedPart={highlightSelectedPart}
                                        onSelectPart={readOnly ? undefined : onSelectPart}
                                        onModelReady={handleModelReady}
                                    />
                                </group>
                            </Suspense>

                            {/* Grounded Shadow Plane */}
                            <ContactShadows
                                position={[
                                    modelBounds?.center[0] ?? 0,
                                    (modelBounds?.minY ?? -0.15) - 0.015,
                                    modelBounds?.center[2] ?? 0,
                                ]}
                                opacity={0.48}
                                scale={Math.max(modelBounds?.size[0] ?? 5.3, 5.5) * 2.15}
                                blur={2.3}
                                far={3.5}
                                color="#041527"
                            />

                            <CameraRig command={cameraCommand} initialPreset={initialPreset} modelBounds={modelBounds} />
                            <CanvasSnapshotBridge modelBounds={modelBounds} onRegisterCaptureApi={handleRegisterCapture} />
                        </Canvas>
                    </ViewerErrorBoundary>
                )}
            </div>

            {/* Bottom Camera Presets & Interaction Hint */}
            {!embeddedMobile && (
            <div className="z-10 flex flex-col gap-2 border-t border-white/10 bg-slate-950/85 px-3 py-2.5 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:px-4">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:pb-0" role="group" aria-label="Camera angle presets">
                    {VIEW_PRESET_ORDER.map((presetKey) => {
                        const preset = CAMERA_VIEW_PRESETS[presetKey];
                        const isActive = activePreset === presetKey;

                        return (
                            <button
                                key={presetKey}
                                type="button"
                                onClick={() => handleSelectView(presetKey)}
                                aria-pressed={isActive}
                                className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                                    isActive
                                        ? 'bg-sky-500 text-white shadow-sm shadow-sky-500/30'
                                        : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
                                }`}
                            >
                                {preset.label}
                            </button>
                        );
                    })}
                </div>

                <p className="hidden text-[11px] text-slate-400 xl:block">
                    Drag to rotate • Scroll or pinch to zoom
                    {!readOnly && ' • Click a boat part to customize'}
                </p>
            </div>
            )}
        </div>
    );
}
