import { ColorCustomizationPanel } from '@/components/configurator/ColorCustomizationPanel';
import { DEFAULT_BOAT_NAME_CONFIG, DEFAULT_DESIGN_PATTERN_ID } from '@/config/design-patterns';
import { DEFAULT_FISHING_BOAT_COLORS } from '@/config/fishing-boat-config';
import { useCustomizationHistory } from '@/hooks/use-customization-history';
import {
    ApiRequestError,
    createTransientLogoPreview,
    getPendingLogoFile,
    loadImageFromUrl,
    loadWorkingConfigFromSession,
    saveCustomizationDraft,
    saveWorkingConfigToSession,
    setCachedPreviews,
    stateFromConfigurationPayload,
    uploadCustomizationAsset,
} from '@/lib/customization-client';
import { buildMobileReadyPayload, emitMobileBridgeEvent, subscribeMobileBridgeCommands } from '@/lib/mobile-webview-bridge';
import {
    type BoatConfigurationPayload,
    type BoatCustomizationState,
    type BoatModelMetadata,
    type BoatNameConfig,
    type BoatPartColors,
    type BoatPartKey,
    type CameraViewPreset,
    type ConfiguratorSectionId,
    type CustomLogoConfig,
    type DesignPatternId,
    type LogoPreviewAsset,
    type PlacedStickerConfig,
    type PreviewCaptureApi,
    type RestoredDraftPayload,
    type StickerCatalogItem,
} from '@/types/configurator';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, Anchor, ArrowLeft, Bookmark, ClipboardCheck, Loader2 } from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';

const LazyBoatCanvasViewer = lazy(() =>
    import('@/components/configurator/BoatCanvasViewer').then((module) => ({
        default: module.BoatCanvasViewer,
    })),
);

export interface BoatConfiguratorWorkspaceProps {
    boatModel: BoatModelMetadata;
    restoredDraft?: RestoredDraftPayload | null;
    draftError?: string | null;
    variant?: 'web' | 'mobile';
}

const DESIGN_PART_KEYS: ReadonlySet<BoatPartKey> = new Set(['Design_01', 'Design_02', 'Design_03']);

export function BoatConfiguratorWorkspace({
    boatModel,
    restoredDraft = null,
    draftError = null,
    variant = 'web',
}: BoatConfiguratorWorkspaceProps) {
    const isMobileWebView = variant === 'mobile';

    const initialColors = useMemo<BoatPartColors>(() => {
        if (boatModel.parts && boatModel.parts.length > 0) {
            const scoped: Record<string, string> = {};
            for (const part of boatModel.parts) {
                scoped[part.key] = part.defaultColor;
            }
            if (boatModel.features?.design_patterns !== false) {
                scoped.Design_01 = scoped.Design_01 ?? DEFAULT_FISHING_BOAT_COLORS.Design_01;
                scoped.Design_02 = scoped.Design_02 ?? DEFAULT_FISHING_BOAT_COLORS.Design_02;
                scoped.Design_03 = scoped.Design_03 ?? DEFAULT_FISHING_BOAT_COLORS.Design_03;
            }
            return {
                ...scoped,
                ...boatModel.defaultColors,
                ...(boatModel.defaultConfiguration?.colors ?? {}),
            } as BoatPartColors;
        }

        return {
            ...DEFAULT_FISHING_BOAT_COLORS,
            ...boatModel.defaultColors,
            ...(boatModel.defaultConfiguration?.colors ?? {}),
        };
    }, [boatModel.defaultColors, boatModel.defaultConfiguration, boatModel.features?.design_patterns, boatModel.parts]);

    const initialPatternId: DesignPatternId = useMemo(() => {
        const defaultPattern = boatModel.defaultConfiguration?.designPattern?.patternId;
        if (defaultPattern && (!boatModel.supportedPatterns?.length || boatModel.supportedPatterns.includes(defaultPattern))) {
            return defaultPattern;
        }
        return boatModel.supportedPatterns &&
            boatModel.supportedPatterns.length > 0 &&
            !boatModel.supportedPatterns.includes(DEFAULT_DESIGN_PATTERN_ID)
            ? boatModel.supportedPatterns[0]
            : DEFAULT_DESIGN_PATTERN_ID;
    }, [boatModel.defaultConfiguration, boatModel.supportedPatterns]);

    const initialBoatName = useMemo<BoatNameConfig>(
        () => ({
            ...DEFAULT_BOAT_NAME_CONFIG,
            ...(boatModel.defaultConfiguration?.boatName ?? {}),
        }),
        [boatModel.defaultConfiguration],
    );

    const initialStickers = useMemo<PlacedStickerConfig[]>(
        () => (Array.isArray(boatModel.defaultConfiguration?.stickers) ? boatModel.defaultConfiguration.stickers : []),
        [boatModel.defaultConfiguration],
    );

    const sessionWorking = useMemo(() => {
        if (restoredDraft) {
            return null;
        }
        const cached = loadWorkingConfigFromSession(boatModel.slug);
        if (!cached || cached.configuration?.modelVersion !== boatModel.modelVersion) {
            return null;
        }
        return cached;
    }, [boatModel.modelVersion, boatModel.slug, restoredDraft]);

    const initialState = useMemo<BoatCustomizationState>(() => {
        if (restoredDraft) {
            return stateFromConfigurationPayload(restoredDraft.configuration, initialColors);
        }
        if (sessionWorking) {
            return stateFromConfigurationPayload(sessionWorking.configuration, initialColors);
        }

        return {
            colors: initialColors,
            patternId: initialPatternId,
            boatName: initialBoatName,
            stickers: initialStickers,
            customLogo: null,
            logoPreviewKey: null,
        };
    }, [initialBoatName, initialColors, initialPatternId, initialStickers, restoredDraft, sessionWorking]);

    const { state, canUndo, canRedo, applyUpdate, replacePresentWithoutHistory, undo, redo } =
        useCustomizationHistory<BoatCustomizationState>(initialState);

    const defaultActivePart: BoatPartKey =
        boatModel.parts?.find((part) => part.category === 'structure' && part.isCustomizable !== false)?.key ?? 'Hull_Main';

    const [draftId, setDraftId] = useState<number | null>(restoredDraft?.id ?? sessionWorking?.draftId ?? null);
    const [activeSection, setActiveSection] = useState<ConfiguratorSectionId>('colours');
    const [activePart, setActivePart] = useState<BoatPartKey>(defaultActivePart);
    const [updatedAt, setUpdatedAt] = useState<string>(() => new Date().toISOString());
    const [isSavingDesign, setIsSavingDesign] = useState(false);
    const [isNavigatingToReview, setIsNavigatingToReview] = useState(false);
    const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
    const [externalCameraPreset, setExternalCameraPreset] = useState<{ preset: CameraViewPreset; nonce: number } | null>(null);
    const [saveFeedback, setSaveFeedback] = useState<{
        type: 'success' | 'error';
        message: string;
    } | null>(null);
    const [restoredLogoPreviewUrl, setRestoredLogoPreviewUrl] = useState<string | null>(
        restoredDraft?.logoPreviewUrl ?? sessionWorking?.logoPreviewUrl ?? null,
    );

    const captureApiRef = useRef<PreviewCaptureApi | null>(null);
    const intentionalNavigationRef = useRef(false);
    const hasEmittedInitialChangeRef = useRef(false);

    // Transient browser preview cache (never serialized into API payload)
    const logoPreviewsRef = useRef<Map<string, LogoPreviewAsset>>(new Map());
    const [, setLogoLoadTick] = useState(0);

    // Emit initial ready + restored events in Mobile WebView mode
    useEffect(() => {
        if (!isMobileWebView) {
            return;
        }

        emitMobileBridgeEvent('configurator:ready', buildMobileReadyPayload(boatModel));

        if (draftError) {
            emitMobileBridgeEvent('configurator:error', {
                code: 'draft_restore_error',
                message: draftError,
            });
        } else if (restoredDraft) {
            emitMobileBridgeEvent('draft:restored', {
                draftId: restoredDraft.id,
                boatModelSlug: boatModel.slug,
                modelVersion: boatModel.modelVersion,
                configuration: restoredDraft.configuration,
            });
        }
    }, [boatModel, draftError, isMobileWebView, restoredDraft]);

    // Restore remote/signed logo image when loading a saved draft or returning from review
    useEffect(() => {
        if (!restoredLogoPreviewUrl || state.logoPreviewKey) {
            return;
        }

        let cancelled = false;
        loadImageFromUrl(restoredLogoPreviewUrl)
            .then((img) => {
                if (cancelled) {
                    return;
                }
                const asset = createTransientLogoPreview(restoredLogoPreviewUrl, img);
                logoPreviewsRef.current.set(asset.previewKey, asset);
                replacePresentWithoutHistory((prev) => ({
                    ...prev,
                    logoPreviewKey: asset.previewKey,
                }));
                setLogoLoadTick((t) => t + 1);
            })
            .catch(() => {
                // Keep metadata even if temporary preview URL expired
            });

        return () => {
            cancelled = true;
        };
    }, [replacePresentWithoutHistory, restoredLogoPreviewUrl, state.logoPreviewKey]);

    useEffect(() => {
        const previews = logoPreviewsRef.current;
        return () => {
            for (const asset of previews.values()) {
                if (asset.objectUrl.startsWith('blob:')) {
                    URL.revokeObjectURL(asset.objectUrl);
                }
            }
            previews.clear();
        };
    }, []);

    // Warn on accidental browser tab close/reload when unsaved changes exist (web mode)
    useEffect(() => {
        if (isMobileWebView) {
            return;
        }

        const handleBeforeUnload = (event: BeforeUnloadEvent) => {
            if (!hasUnsavedChanges || intentionalNavigationRef.current) {
                return;
            }
            event.preventDefault();
            event.returnValue = '';
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [hasUnsavedChanges, isMobileWebView]);

    // Keyboard Undo / Redo shortcuts outside text inputs
    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement | null;
            if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT' || target.isContentEditable)) {
                return;
            }

            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
                event.preventDefault();
                if (event.shiftKey) {
                    redo();
                } else {
                    undo();
                }
            } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'y') {
                event.preventDefault();
                redo();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [redo, undo]);

    const touchUpdatedAt = useCallback(() => {
        setUpdatedAt(new Date().toISOString());
        setHasUnsavedChanges(true);
        setSaveFeedback(null);
    }, []);

    const handleRegisterCaptureApi = useCallback((api: PreviewCaptureApi) => {
        captureApiRef.current = api;
    }, []);

    const configurationPayload = useMemo<BoatConfigurationPayload>(
        () => ({
            schemaVersion: 2,
            boatModelSlug: boatModel.slug,
            modelVersion: boatModel.modelVersion,
            colors: state.colors,
            designPattern: {
                patternId: state.patternId,
                primaryColor: state.colors.Design_01,
                secondaryColor: state.colors.Design_02,
                accentColor: state.colors.Design_03,
            },
            boatName: state.boatName,
            stickers: state.stickers,
            customLogo: state.customLogo,
            updatedAt,
        }),
        [boatModel.modelVersion, boatModel.slug, state, updatedAt],
    );

    // Sync working customization to sessionStorage so review <-> edit preserves 100% state
    useEffect(() => {
        saveWorkingConfigToSession(boatModel.slug, {
            draftId,
            draftTitle: restoredDraft?.title ?? null,
            configuration: configurationPayload,
            logoPreviewUrl: restoredLogoPreviewUrl,
        });

        if (isMobileWebView) {
            if (!hasEmittedInitialChangeRef.current) {
                hasEmittedInitialChangeRef.current = true;
            } else {
                emitMobileBridgeEvent('configuration:changed', {
                    boatModelSlug: boatModel.slug,
                    modelVersion: boatModel.modelVersion,
                    draftId,
                    configuration: configurationPayload,
                });
            }
        }
    }, [boatModel.modelVersion, boatModel.slug, configurationPayload, draftId, isMobileWebView, restoredDraft?.title, restoredLogoPreviewUrl]);

    const ensureLogoUploadedIfPending = useCallback(async (): Promise<{
        payload: BoatConfigurationPayload;
        signedLogoUrl: string | null;
    }> => {
        if (!state.customLogo || state.customLogo.assetId !== null || !state.logoPreviewKey) {
            return {
                payload: configurationPayload,
                signedLogoUrl: restoredLogoPreviewUrl,
            };
        }

        const pendingFile = getPendingLogoFile(state.logoPreviewKey);
        if (!pendingFile) {
            return {
                payload: configurationPayload,
                signedLogoUrl: restoredLogoPreviewUrl,
            };
        }

        const uploaded = await uploadCustomizationAsset(pendingFile, pendingFile.name, 'custom_logo');

        const nextLogo: CustomLogoConfig = {
            ...state.customLogo,
            assetId: uploaded.asset.uuid,
            mimeType: uploaded.asset.mime_type as CustomLogoConfig['mimeType'],
            fileSizeBytes: uploaded.asset.file_size,
            width: uploaded.asset.width,
            height: uploaded.asset.height,
        };

        applyUpdate((prev) => ({
            ...prev,
            customLogo: nextLogo,
        }));
        setRestoredLogoPreviewUrl(uploaded.preview_url);

        if (isMobileWebView) {
            emitMobileBridgeEvent('logo:uploaded', {
                assetUuid: uploaded.asset.uuid,
                previewUrl: uploaded.preview_url,
                customLogo: nextLogo,
            });
        }

        return {
            payload: {
                ...configurationPayload,
                customLogo: nextLogo,
            },
            signedLogoUrl: uploaded.preview_url,
        };
    }, [applyUpdate, configurationPayload, isMobileWebView, restoredLogoPreviewUrl, state.customLogo, state.logoPreviewKey]);

    const handleSaveDesign = useCallback(async () => {
        setIsSavingDesign(true);
        setSaveFeedback(null);

        try {
            const { payload, signedLogoUrl } = await ensureLogoUploadedIfPending();

            const saved = await saveCustomizationDraft({
                draftId,
                boatModelSlug: boatModel.slug,
                configuration: payload,
            });

            setDraftId(saved.draft.id);
            setHasUnsavedChanges(false);
            saveWorkingConfigToSession(boatModel.slug, {
                draftId: saved.draft.id,
                draftTitle: saved.draft.title,
                configuration: payload,
                logoPreviewUrl: signedLogoUrl,
            });

            setSaveFeedback({
                type: 'success',
                message: `Saved draft #${saved.draft.id} at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
            });

            if (isMobileWebView) {
                emitMobileBridgeEvent('draft:saved', {
                    draftId: saved.draft.id,
                    boatModelSlug: boatModel.slug,
                    modelVersion: boatModel.modelVersion,
                    updatedAt: saved.draft.updated_at,
                    configuration: payload,
                });
            }
        } catch (error) {
            const message = error instanceof ApiRequestError ? error.message : 'Unable to save design draft. Please try again.';
            setSaveFeedback({ type: 'error', message });
            if (isMobileWebView) {
                emitMobileBridgeEvent('configurator:error', {
                    code: 'draft_save_error',
                    message,
                });
            }
        } finally {
            setIsSavingDesign(false);
        }
    }, [boatModel.modelVersion, boatModel.slug, draftId, ensureLogoUploadedIfPending, isMobileWebView]);

    const handleOpenReview = useCallback(async () => {
        setIsNavigatingToReview(true);
        setSaveFeedback(null);

        try {
            const { payload, signedLogoUrl } = await ensureLogoUploadedIfPending();

            let capturedPreviews: Record<string, string> = {};
            if (captureApiRef.current) {
                capturedPreviews = captureApiRef.current.captureAngles(
                    ['perspective', 'front', 'back', 'left', 'right', 'top'],
                    'image/jpeg',
                    0.88,
                );
                setCachedPreviews(boatModel.slug, capturedPreviews);

                if (isMobileWebView) {
                    emitMobileBridgeEvent('preview:generated', {
                        boatModelSlug: boatModel.slug,
                        angles: Object.keys(capturedPreviews),
                        previews: capturedPreviews,
                    });
                }
            }

            saveWorkingConfigToSession(boatModel.slug, {
                draftId,
                draftTitle: restoredDraft?.title ?? null,
                configuration: payload,
                logoPreviewUrl: signedLogoUrl,
            });

            if (isMobileWebView) {
                emitMobileBridgeEvent('review:requested', {
                    boatModelSlug: boatModel.slug,
                    modelVersion: boatModel.modelVersion,
                    draftId,
                    configuration: payload,
                    logoUrl: signedLogoUrl,
                    previews: capturedPreviews,
                });

                const win = window as Window & {
                    BoatCraftFlutterBridge?: unknown;
                    webkit?: { messageHandlers?: { BoatCraftBridge?: unknown } };
                };
                const insideFlutterHost =
                    Boolean(win.BoatCraftFlutterBridge) ||
                    Boolean(win.webkit?.messageHandlers?.BoatCraftBridge) ||
                    window.parent !== window;

                if (insideFlutterHost) {
                    setIsNavigatingToReview(false);
                    return;
                }
            }

            intentionalNavigationRef.current = true;
            const query = draftId ? `?draft=${draftId}` : '';
            router.visit(`/boats/${boatModel.slug}/customize/review${query}`);
        } catch (error) {
            const message =
                error instanceof ApiRequestError ? error.message : 'Unable to prepare customization review. Please check uploaded logo and retry.';
            setSaveFeedback({ type: 'error', message });
            if (isMobileWebView) {
                emitMobileBridgeEvent('configurator:error', {
                    code: 'review_prepare_error',
                    message,
                });
            }
            setIsNavigatingToReview(false);
        }
    }, [boatModel.modelVersion, boatModel.slug, draftId, ensureLogoUploadedIfPending, isMobileWebView, restoredDraft?.title]);

    const handleSelectPartFromViewer = useCallback((partKey: BoatPartKey) => {
        if (DESIGN_PART_KEYS.has(partKey)) {
            setActiveSection('patterns');
        } else {
            setActiveSection('colours');
            setActivePart(partKey);
        }
    }, []);

    const handleChangePartColor = useCallback(
        (partKey: BoatPartKey, hex: string) => {
            applyUpdate(
                (prev) => ({
                    ...prev,
                    colors: {
                        ...prev.colors,
                        [partKey]: hex,
                    },
                }),
                `color-${partKey}`,
            );
            touchUpdatedAt();
        },
        [applyUpdate, touchUpdatedAt],
    );

    const handleSelectPattern = useCallback(
        (patternId: DesignPatternId) => {
            applyUpdate((prev) => ({
                ...prev,
                patternId,
            }));
            touchUpdatedAt();
        },
        [applyUpdate, touchUpdatedAt],
    );

    const handleChangeBoatName = useCallback(
        (updater: (prev: BoatNameConfig) => BoatNameConfig, mergeKey?: string) => {
            applyUpdate(
                (prev) => ({
                    ...prev,
                    boatName: updater(prev.boatName),
                }),
                mergeKey,
            );
            touchUpdatedAt();
        },
        [applyUpdate, touchUpdatedAt],
    );

    const handleAddSticker = useCallback(
        (item: StickerCatalogItem & { imageUrl?: string | null; defaultScale?: number; defaultRotation?: number }): string => {
            const instanceId = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
            const offsetIndex = state.stickers.length % 5;

            const newSticker: PlacedStickerConfig = {
                id: instanceId,
                stickerId: item.id,
                imageUrl: item.imageUrl ?? null,
                color: item.defaultColor,
                positionX: 30 + offsetIndex * 11,
                positionY: 48,
                size: Math.min(95, Math.max(15, Math.round(46 * (item.defaultScale ?? 1)))),
                rotation: item.defaultRotation ?? 0,
                side: 'both',
            };

            applyUpdate((prev) => ({
                ...prev,
                stickers: [...prev.stickers, newSticker],
            }));
            touchUpdatedAt();
            return instanceId;
        },
        [applyUpdate, state.stickers.length, touchUpdatedAt],
    );

    const handleUpdateSticker = useCallback(
        (id: string, updater: (prev: PlacedStickerConfig) => PlacedStickerConfig, mergeKey?: string) => {
            applyUpdate(
                (prev) => ({
                    ...prev,
                    stickers: prev.stickers.map((s) => (s.id === id ? updater(s) : s)),
                }),
                mergeKey,
            );
            touchUpdatedAt();
        },
        [applyUpdate, touchUpdatedAt],
    );

    const handleRemoveSticker = useCallback(
        (id: string) => {
            applyUpdate((prev) => ({
                ...prev,
                stickers: prev.stickers.filter((s) => s.id !== id),
            }));
            touchUpdatedAt();
        },
        [applyUpdate, touchUpdatedAt],
    );

    const handleUploadLogo = useCallback(
        (config: CustomLogoConfig, previewAsset: LogoPreviewAsset) => {
            logoPreviewsRef.current.set(previewAsset.previewKey, previewAsset);
            setRestoredLogoPreviewUrl(null);
            applyUpdate((prev) => ({
                ...prev,
                customLogo: config,
                logoPreviewKey: previewAsset.previewKey,
            }));
            touchUpdatedAt();
        },
        [applyUpdate, touchUpdatedAt],
    );

    const handleUpdateLogo = useCallback(
        (updater: (prev: CustomLogoConfig) => CustomLogoConfig, mergeKey?: string) => {
            applyUpdate((prev) => {
                if (!prev.customLogo) {
                    return prev;
                }
                return {
                    ...prev,
                    customLogo: updater(prev.customLogo),
                };
            }, mergeKey);
            touchUpdatedAt();
        },
        [applyUpdate, touchUpdatedAt],
    );

    const handleRemoveLogo = useCallback(() => {
        setRestoredLogoPreviewUrl(null);
        applyUpdate((prev) => ({
            ...prev,
            customLogo: null,
            logoPreviewKey: null,
        }));
        touchUpdatedAt();
    }, [applyUpdate, touchUpdatedAt]);

    const handleResetCurrentSection = useCallback(() => {
        applyUpdate((prev) => {
            switch (activeSection) {
                case 'colours': {
                    const nextColors = { ...prev.colors };
                    for (const key of Object.keys(initialColors) as BoatPartKey[]) {
                        if (!DESIGN_PART_KEYS.has(key)) {
                            nextColors[key] = initialColors[key];
                        }
                    }
                    return { ...prev, colors: nextColors };
                }
                case 'patterns':
                    return {
                        ...prev,
                        patternId: initialPatternId,
                        colors: {
                            ...prev.colors,
                            Design_01: initialColors.Design_01,
                            Design_02: initialColors.Design_02,
                            Design_03: initialColors.Design_03,
                        },
                    };
                case 'boat_name':
                    return {
                        ...prev,
                        boatName: initialBoatName,
                    };
                case 'stickers':
                    return {
                        ...prev,
                        stickers: initialStickers,
                    };
                case 'logo':
                    setRestoredLogoPreviewUrl(null);
                    return {
                        ...prev,
                        customLogo: null,
                        logoPreviewKey: null,
                    };
            }
        });
        touchUpdatedAt();
    }, [activeSection, applyUpdate, initialBoatName, initialColors, initialPatternId, initialStickers, touchUpdatedAt]);

    const handleResetAll = useCallback(() => {
        setRestoredLogoPreviewUrl(null);
        applyUpdate(() => ({
            colors: initialColors,
            patternId: initialPatternId,
            boatName: initialBoatName,
            stickers: initialStickers,
            customLogo: null,
            logoPreviewKey: null,
        }));
        touchUpdatedAt();
    }, [applyUpdate, initialBoatName, initialColors, initialPatternId, initialStickers, touchUpdatedAt]);

    // Subscribe to inbound Flutter -> WebView commands when running on mobile route
    useEffect(() => {
        if (!isMobileWebView) {
            return;
        }

        return subscribeMobileBridgeCommands((cmd) => {
            switch (cmd.command) {
                case 'undo':
                    undo();
                    break;
                case 'redo':
                    redo();
                    break;
                case 'reset_customization':
                    handleResetAll();
                    break;
                case 'set_camera_view':
                    if (cmd.payload?.preset) {
                        setExternalCameraPreset({ preset: cmd.payload.preset, nonce: Date.now() });
                    }
                    break;
                case 'restore_configuration':
                    if (cmd.payload?.configuration) {
                        const nextState = stateFromConfigurationPayload(cmd.payload.configuration, initialColors);
                        replacePresentWithoutHistory(() => nextState);
                        setUpdatedAt(new Date().toISOString());
                        setHasUnsavedChanges(false);
                        emitMobileBridgeEvent('draft:restored', {
                            draftId,
                            boatModelSlug: boatModel.slug,
                            modelVersion: boatModel.modelVersion,
                            configuration: cmd.payload.configuration,
                        });
                    }
                    break;
                case 'capture_preview':
                    if (captureApiRef.current) {
                        const angles = cmd.payload?.angles ?? ['perspective', 'front', 'back', 'left', 'right', 'top'];
                        const previews = captureApiRef.current.captureAngles(angles, 'image/jpeg', 0.88);
                        emitMobileBridgeEvent('preview:generated', {
                            boatModelSlug: boatModel.slug,
                            angles: Object.keys(previews),
                            previews,
                        });
                    }
                    break;
            }
        });
    }, [
        boatModel.modelVersion,
        boatModel.slug,
        draftId,
        handleResetAll,
        initialColors,
        isMobileWebView,
        redo,
        replacePresentWithoutHistory,
        undo,
    ]);

    const handleModelLoaded = useCallback(
        (diagnostics?: {
            mappedPartsCount: number;
            boundingBox?: {
                size: [number, number, number];
                center: [number, number, number];
            };
        }) => {
            if (isMobileWebView) {
                emitMobileBridgeEvent('boat:loaded', {
                    boatModelSlug: boatModel.slug,
                    modelVersion: boatModel.modelVersion,
                    modelUrl: boatModel.modelUrl,
                    partsCount: diagnostics?.mappedPartsCount ?? boatModel.parts?.length ?? 0,
                    boundingBox: diagnostics?.boundingBox ?? null,
                });
            }
        },
        [boatModel.modelUrl, boatModel.modelVersion, boatModel.parts?.length, boatModel.slug, isMobileWebView],
    );

    const handleLoadingProgress = useCallback(
        (progress: number) => {
            if (isMobileWebView) {
                emitMobileBridgeEvent('boat:progress', {
                    boatModelSlug: boatModel.slug,
                    progress,
                });
            }
        },
        [boatModel.slug, isMobileWebView],
    );

    const handleViewerError = useCallback(
        (message: string) => {
            if (isMobileWebView) {
                emitMobileBridgeEvent('configurator:error', {
                    code: 'webgl_error',
                    message,
                });
            }
        },
        [isMobileWebView],
    );

    const canResetCurrentSection = useMemo(() => {
        switch (activeSection) {
            case 'colours':
                return (Object.keys(initialColors) as BoatPartKey[]).some(
                    (key) => !DESIGN_PART_KEYS.has(key) && state.colors[key] !== initialColors[key],
                );
            case 'patterns':
                return (
                    state.patternId !== initialPatternId ||
                    state.colors.Design_01 !== initialColors.Design_01 ||
                    state.colors.Design_02 !== initialColors.Design_02 ||
                    state.colors.Design_03 !== initialColors.Design_03
                );
            case 'boat_name':
                return JSON.stringify(state.boatName) !== JSON.stringify(initialBoatName);
            case 'stickers':
                return JSON.stringify(state.stickers) !== JSON.stringify(initialStickers);
            case 'logo':
                return state.customLogo !== null;
        }
    }, [activeSection, initialBoatName, initialColors, initialPatternId, initialStickers, state]);

    const hasCustomChanges = useMemo(
        () =>
            (Object.keys(initialColors) as BoatPartKey[]).some((key) => state.colors[key] !== initialColors[key]) ||
            state.patternId !== initialPatternId ||
            JSON.stringify(state.boatName) !== JSON.stringify(initialBoatName) ||
            JSON.stringify(state.stickers) !== JSON.stringify(initialStickers) ||
            state.customLogo !== null,
        [initialBoatName, initialColors, initialPatternId, initialStickers, state],
    );

    const activeLogoPreview = state.logoPreviewKey ? (logoPreviewsRef.current.get(state.logoPreviewKey) ?? null) : null;

    const is3dAssetAvailable = Boolean(boatModel.modelUrl) && boatModel.assetAvailable !== false;

    return (
        <div
            className={`flex min-h-screen w-full min-w-0 flex-col overflow-x-hidden ${
                isMobileWebView
                    ? 'bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100'
                    : 'bg-marine-surface text-slate-900 dark:bg-slate-950 dark:text-slate-100'
            }`}
        >
            <Head title={`Customize ${boatModel.name}`} />

            {/* Desktop/Web Navigation Header (excluded on /mobile/boats/{slug}/customize) */}
            {!isMobileWebView && (
                <header className="bg-marine-navy sticky top-0 z-30 border-b border-white/10 text-white shadow-sm">
                    <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
                        <div className="flex min-w-0 items-center gap-3">
                            <Link
                                href="/"
                                className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold tracking-tight text-white transition hover:text-cyan-200"
                            >
                                <span className="from-marine-ocean to-marine-teal flex size-8 items-center justify-center rounded-lg bg-gradient-to-br text-white shadow-sm">
                                    <Anchor className="size-4" />
                                </span>
                                <span>BoatCraft</span>
                            </Link>
                            <span className="hidden text-white/30 sm:inline">/</span>
                            <span className="hidden truncate text-sm font-medium text-slate-200 sm:inline">
                                {boatModel.name}
                                {boatModel.modelNumber ? ` (${boatModel.modelNumber})` : ''}
                            </span>
                            {draftId && (
                                <span className="hidden rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] text-cyan-200 md:inline">
                                    Draft #{draftId}
                                </span>
                            )}
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                            <Link
                                href="/saved-designs"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
                            >
                                <Bookmark className="size-3.5" />
                                <span className="hidden md:inline">Saved Designs</span>
                            </Link>
                            {is3dAssetAvailable && (
                                <button
                                    type="button"
                                    onClick={handleOpenReview}
                                    disabled={isNavigatingToReview}
                                    className="bg-marine-accent inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-60"
                                >
                                    <ClipboardCheck className="size-3.5" />
                                    <span className="hidden sm:inline">{isNavigatingToReview ? 'Preparing Review...' : 'Review & Submit'}</span>
                                    <span className="sm:hidden">Review</span>
                                </button>
                            )}
                            <Link
                                href={`/boats/${boatModel.slug}`}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/20"
                            >
                                <ArrowLeft className="size-3.5" />
                                <span className="hidden sm:inline">Boat Details</span>
                                <span className="sm:hidden">Back</span>
                            </Link>
                        </div>
                    </div>
                </header>
            )}

            {draftError && (
                <div role="alert" className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-900">
                    {draftError}
                </div>
            )}

            {!is3dAssetAvailable ? (
                <main className="mx-auto flex min-h-0 w-full max-w-2xl flex-1 items-center justify-center overflow-y-auto p-4 sm:p-6">
                    <div className="w-full space-y-3 rounded-2xl border border-amber-200 bg-white p-5 text-center shadow-sm sm:space-y-4 sm:p-8 dark:border-amber-900/60 dark:bg-slate-900">
                        <div className="mx-auto flex size-12 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 sm:size-14">
                            <AlertTriangle className="size-6 sm:size-7" />
                        </div>
                        <h1 className="text-marine-navy text-lg font-bold sm:text-xl dark:text-white">3D Model Asset Unavailable</h1>
                        <p className="break-words text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
                            <strong>{boatModel.name}</strong>
                            {boatModel.modelNumber ? ` (${boatModel.modelNumber})` : ''} does not currently have an active 3D GLB model attached.
                        </p>
                        {!isMobileWebView && (
                            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                                <Link
                                    href={`/boats/${boatModel.slug}`}
                                    className="text-marine-navy inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold hover:bg-slate-50"
                                >
                                    View Boat Details
                                </Link>
                                <Link
                                    href="/boats"
                                    className="bg-marine-ocean hover:bg-marine-navy inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white"
                                >
                                    Explore Boats
                                </Link>
                            </div>
                        )}
                    </div>
                </main>
            ) : (
                <main
                    className={
                        isMobileWebView
                            ? 'flex h-dvh w-full min-w-0 flex-1 flex-col gap-0 p-0'
                            : 'mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 p-3 sm:p-4 lg:grid lg:h-[calc(100vh-3.5rem)] lg:grid-cols-[minmax(0,1fr)_430px] lg:overflow-hidden xl:grid-cols-[minmax(0,1fr)_460px]'
                    }
                >
                    <section
                        aria-label="Interactive 3D fishing boat viewer"
                        className={
                            isMobileWebView
                                ? 'min-h-0 w-full min-w-0 flex-1'
                                : 'h-[50vh] min-h-[320px] sm:h-[54vh] lg:h-full lg:min-h-0'
                        }
                    >
                        <Suspense
                            fallback={
                                <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-950 text-sky-200">
                                    <Loader2 className="size-6 animate-spin text-cyan-400" />
                                    <span className="text-sm font-medium">Initializing 3D Boat Viewer...</span>
                                </div>
                            }
                        >
                            <LazyBoatCanvasViewer
                                modelUrl={boatModel.modelUrl!}
                                modelName={boatModel.name}
                                colors={state.colors}
                                patternId={state.patternId}
                                boatName={state.boatName}
                                stickers={state.stickers}
                                customLogo={state.customLogo}
                                customLogoImage={activeLogoPreview?.image ?? null}
                                parts={boatModel.parts}
                                designPatterns={boatModel.designPatterns}
                                activePart={activePart}
                                initialPreset={boatModel.defaultCameraView}
                                assetScale={boatModel.assetScale}
                                assetOrientation={boatModel.assetOrientation}
                                embeddedMobile={isMobileWebView}
                                externalCameraPreset={externalCameraPreset}
                                onSelectPart={handleSelectPartFromViewer}
                                onRegisterCaptureApi={handleRegisterCaptureApi}
                                onModelLoaded={handleModelLoaded}
                                onLoadingProgress={handleLoadingProgress}
                                onViewerError={handleViewerError}
                            />
                        </Suspense>
                    </section>

                    {!isMobileWebView && (
                    <section
                        aria-label="Boat customization controls"
                        className="lg:h-full lg:min-h-0"
                    >
                        <ColorCustomizationPanel
                            boatModel={boatModel}
                            state={state}
                            activeSection={activeSection}
                            activePart={activePart}
                            logoPreview={activeLogoPreview}
                            canUndo={canUndo}
                            canRedo={canRedo}
                            hasCustomChanges={hasCustomChanges}
                            canResetCurrentSection={canResetCurrentSection}
                            configurationPayload={configurationPayload}
                            onChangeSection={setActiveSection}
                            onSelectPart={setActivePart}
                            onChangePartColor={handleChangePartColor}
                            onSelectPattern={handleSelectPattern}
                            onChangeBoatName={handleChangeBoatName}
                            onAddSticker={handleAddSticker}
                            onUpdateSticker={handleUpdateSticker}
                            onRemoveSticker={handleRemoveSticker}
                            onUploadLogo={handleUploadLogo}
                            onUpdateLogo={handleUpdateLogo}
                            onRemoveLogo={handleRemoveLogo}
                            onUndo={undo}
                            onRedo={redo}
                            onResetCurrentSection={handleResetCurrentSection}
                            onResetAll={handleResetAll}
                            onSaveDesign={handleSaveDesign}
                            isSavingDesign={isSavingDesign}
                            saveFeedback={saveFeedback}
                            onOpenReview={handleOpenReview}
                        />
                    </section>
                    )}
                </main>
            )}
        </div>
    );
}
