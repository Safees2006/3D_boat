import { ColorCustomizationPanel } from '@/components/configurator/ColorCustomizationPanel';
import { RightDrawer } from '@/components/admin/RightDrawer';
import { SavedDesignStatusBadge } from '@/components/admin/StatusIndicator';
import { DEFAULT_BOAT_NAME_CONFIG } from '@/config/design-patterns';
import { DEFAULT_FISHING_BOAT_COLORS } from '@/config/fishing-boat-config';
import { useCustomizationHistory } from '@/hooks/use-customization-history';
import AdminLayout from '@/layouts/admin-layout';
import { getPendingLogoFile, loadImageFromUrl } from '@/lib/customization-client';
import {
    ALL_EXPORT_ANGLES,
    downloadAllCapturedAngles,
    downloadCapturedAngle,
    downloadJsonConfiguration,
    downloadStudioPdf,
    downloadStudioZipPackage,
    exportAndDownloadGlb,
} from '@/lib/design-exporter';
import { AdminLogoOption, SavedDesignStatusValue } from '@/types/admin';
import {
    type AllowedLogoMimeType,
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
} from '@/types/configurator';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Head, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArchiveRestore,
    Bookmark,
    Box,
    Compass,
    Download,
    FileArchive,
    FileCode2,
    FileText,
    Image as ImageIcon,
    Loader2,
    PackageCheck,
    RotateCcw,
    Sparkles,
    UserPlus,
} from 'lucide-react';
import { FormEvent, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';

const LazyBoatCanvasViewer = lazy(() =>
    import('@/components/configurator/BoatCanvasViewer').then((module) => ({
        default: module.BoatCanvasViewer,
    })),
);

interface StudioBoatOption {
    id: number;
    slug: string;
    name: string;
    modelNumber: string;
    categoryName: string;
    activeAssetVersion: string;
}

interface StudioCustomerOption {
    id: number;
    fullName: string;
    phoneNumber: string;
    email: string | null;
    address: string | null;
}

interface RestoredStudioDesign {
    id: number;
    referenceNumber: string;
    title: string | null;
    status: SavedDesignStatusValue;
    statusLabel: string;
    notes: string | null;
    customerId: number | null;
    modelVersion: string;
    schemaVersion: number;
    configuration: BoatConfigurationPayload;
    logoPreviewUrl: string | null;
    updatedAt: string | null;
}

interface AdminStudioPageProps {
    boatOptions: StudioBoatOption[];
    boatModel: (BoatModelMetadata & { plainConfiguration?: Partial<BoatConfigurationPayload> }) | null;
    restoredDesign: RestoredStudioDesign | null;
    restoreError: string | null;
    customers: StudioCustomerOption[];
    initialCustomerId: number | null;
    libraryLogos: AdminLogoOption[];
    studioSessionNonce: string | null;
}

const DESIGN_PART_KEYS: ReadonlySet<BoatPartKey> = new Set(['Design_01', 'Design_02', 'Design_03']);

const ANGLE_LABELS: Record<CameraViewPreset, string> = {
    perspective: 'Perspective',
    left: 'Left Side',
    right: 'Right Side',
    front: 'Front',
    back: 'Rear',
    top: 'Top',
};

function getXsrfToken(): string {
    const match = document.cookie
        .split('; ')
        .find((row) => row.startsWith('XSRF-TOKEN='));
    return match ? decodeURIComponent(match.split('=')[1] ?? '') : '';
}

function StudioSession({
    boatOptions,
    boatModel,
    restoredDesign,
    restoreError,
    initialCustomers,
    initialCustomerId,
    libraryLogos,
}: {
    boatOptions: StudioBoatOption[];
    boatModel: (BoatModelMetadata & { plainConfiguration?: Partial<BoatConfigurationPayload> }) | null;
    restoredDesign: RestoredStudioDesign | null;
    restoreError: string | null;
    initialCustomers: StudioCustomerOption[];
    initialCustomerId: number | null;
    libraryLogos: AdminLogoOption[];
}) {
    const plainSource = boatModel?.plainConfiguration ?? boatModel?.defaultConfiguration ?? null;

    const plainColors = useMemo<BoatPartColors>(() => {
        if (boatModel?.parts && boatModel.parts.length > 0) {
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
                ...(boatModel.defaultColors ?? {}),
                ...(plainSource?.colors ?? {}),
            } as BoatPartColors;
        }

        return {
            ...DEFAULT_FISHING_BOAT_COLORS,
            ...(boatModel?.defaultColors ?? {}),
            ...(plainSource?.colors ?? {}),
        };
    }, [boatModel?.defaultColors, boatModel?.features?.design_patterns, boatModel?.parts, plainSource?.colors]);

    const plainBoatName = useMemo<BoatNameConfig>(
        () => ({
            ...DEFAULT_BOAT_NAME_CONFIG,
            text: '',
        }),
        [],
    );

    const buildPlainState = useCallback(
        (): BoatCustomizationState => ({
            materialVariant: boatModel?.materialVariants && boatModel.materialVariants.length > 0 ? 'plain' : null,
            colors: { ...plainColors },
            patternId: 'plain',
            boatName: { ...plainBoatName },
            stickers: [],
            customLogo: null,
            logoPreviewKey: null,
        }),
        [boatModel?.materialVariants, plainBoatName, plainColors],
    );

    const buildInitialState = useCallback((): BoatCustomizationState => {
        if (restoredDesign?.configuration) {
            const cfg = restoredDesign.configuration;
            return {
                materialVariant:
                    cfg.materialVariant !== undefined
                        ? cfg.materialVariant
                        : boatModel?.materialVariants && boatModel.materialVariants.length > 0
                          ? 'plain'
                          : null,
                colors: { ...plainColors, ...(cfg.colors ?? {}) },
                patternId: cfg.designPattern?.patternId ?? 'plain',
                boatName: { ...plainBoatName, ...(cfg.boatName ?? {}) },
                stickers: Array.isArray(cfg.stickers) ? structuredClone(cfg.stickers) : [],
                customLogo: cfg.customLogo ? structuredClone(cfg.customLogo) : null,
                logoPreviewKey: null,
            };
        }
        return buildPlainState();
    }, [boatModel?.materialVariants, buildPlainState, plainBoatName, plainColors, restoredDesign]);

    const { state, canUndo, canRedo, applyUpdate, replacePresentWithoutHistory, resetHistory, undo, redo } =
        useCustomizationHistory<BoatCustomizationState>(buildInitialState);

    const [activeSection, setActiveSection] = useState<ConfiguratorSectionId>('colours');
    const [activePart, setActivePart] = useState<BoatPartKey>(() => boatModel?.parts?.[0]?.key ?? 'Hull_Main');
    const [syncSides, setSyncSides] = useState<boolean>(true);
    const [customerList, setCustomerList] = useState<StudioCustomerOption[]>(initialCustomers);
    const [savedDesignId, setSavedDesignId] = useState<number | null>(restoredDesign?.id ?? null);
    const [savedReference, setSavedReference] = useState<string | null>(restoredDesign?.referenceNumber ?? null);
    const [savedStatus, setSavedStatus] = useState<SavedDesignStatusValue>(restoredDesign?.status ?? 'approved');
    const [customerId, setCustomerId] = useState<number | null>(restoredDesign?.customerId ?? initialCustomerId ?? null);
    const [designTitle, setDesignTitle] = useState<string>(restoredDesign?.title ?? '');
    const [designNotes, setDesignNotes] = useState<string>(restoredDesign?.notes ?? '');

    const [saveDrawerOpen, setSaveDrawerOpen] = useState(false);
    const [exportDrawerOpen, setExportDrawerOpen] = useState(false);
    const [customerDrawerOpen, setCustomerDrawerOpen] = useState(false);
    const [pendingActionDialog, setPendingActionDialog] = useState<{ type: 'new' } | { type: 'switch_boat'; slug: string } | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [exportMessage, setExportMessage] = useState<string | null>(null);
    const [exportError, setExportError] = useState<string | null>(null);
    const [saveFeedback, setSaveFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
    const [lastSavedSignature, setLastSavedSignature] = useState<string>(() => JSON.stringify(buildInitialState()));

    // Quick add customer form state
    const [newCustName, setNewCustName] = useState('');
    const [newCustPhone, setNewCustPhone] = useState('');
    const [newCustEmail, setNewCustEmail] = useState('');
    const [newCustAddress, setNewCustAddress] = useState('');
    const [newCustError, setNewCustError] = useState<string | null>(null);
    const [isCreatingCustomer, setIsCreatingCustomer] = useState(false);

    const captureApiRef = useRef<PreviewCaptureApi | null>(null);
    const logoPreviewsRef = useRef<Map<string, LogoPreviewAsset>>(new Map());
    const lastLogoRestoreRef = useRef<string | null>(null);

    const handleRegisterCaptureApi = useCallback((api: PreviewCaptureApi) => {
        captureApiRef.current = api;
    }, []);

    useEffect(() => {
        const currentPreviews = logoPreviewsRef.current;
        return () => {
            for (const entry of currentPreviews.values()) {
                URL.revokeObjectURL(entry.objectUrl);
            }
            currentPreviews.clear();
        };
    }, []);

    // Load restored design's logo image from private Admin stream endpoint
    useEffect(() => {
        if (!restoredDesign?.logoPreviewUrl || !state.customLogo || state.logoPreviewKey) {
            return;
        }
        const marker = `${restoredDesign.id}:${restoredDesign.logoPreviewUrl}`;
        if (lastLogoRestoreRef.current === marker) {
            return;
        }
        lastLogoRestoreRef.current = marker;

        let cancelled = false;
        loadImageFromUrl(restoredDesign.logoPreviewUrl)
            .then((image) => {
                if (cancelled) return;
                const previewKey = `restored-${restoredDesign.id}-${Date.now()}`;
                logoPreviewsRef.current.set(previewKey, {
                    previewKey,
                    objectUrl: restoredDesign.logoPreviewUrl!,
                    image,
                });
                replacePresentWithoutHistory((prev) => ({
                    ...prev,
                    logoPreviewKey: previewKey,
                }));
            })
            .catch(() => {
                // Non-blocking
            });

        return () => {
            cancelled = true;
        };
    }, [replacePresentWithoutHistory, restoredDesign, state.customLogo, state.logoPreviewKey]);

    const currentSignature = useMemo(() => JSON.stringify(state), [state]);
    const isDirty = currentSignature !== lastSavedSignature;

    const defaultVariantCode = boatModel?.materialVariants && boatModel.materialVariants.length > 0 ? 'plain' : null;
    const hasCustomChanges = useMemo(
        () =>
            (state.materialVariant ?? null) !== defaultVariantCode ||
            (Object.keys(plainColors) as BoatPartKey[]).some((k) => state.colors[k] !== plainColors[k]) ||
            state.patternId !== 'plain' ||
            JSON.stringify(state.boatName) !== JSON.stringify(plainBoatName) ||
            state.stickers.length > 0 ||
            state.customLogo !== null,
        [defaultVariantCode, plainBoatName, plainColors, state],
    );

    const canResetCurrentSection = useMemo(() => {
        switch (activeSection) {
            case 'colours':
                return (
                    (state.materialVariant ?? null) !== defaultVariantCode ||
                    (Object.keys(plainColors) as BoatPartKey[]).some(
                        (key) => !DESIGN_PART_KEYS.has(key) && state.colors[key] !== plainColors[key],
                    )
                );
            case 'patterns':
                return (
                    state.patternId !== 'plain' ||
                    state.colors.Design_01 !== plainColors.Design_01 ||
                    state.colors.Design_02 !== plainColors.Design_02 ||
                    state.colors.Design_03 !== plainColors.Design_03
                );
            case 'boat_name':
                return JSON.stringify(state.boatName) !== JSON.stringify(plainBoatName);
            case 'stickers':
                return state.stickers.length > 0;
            case 'logo':
                return state.customLogo !== null;
        }
    }, [activeSection, defaultVariantCode, plainBoatName, plainColors, state]);

    const configurationPayload = useMemo<BoatConfigurationPayload>(
        () => ({
            schemaVersion: 2,
            boatModelSlug: boatModel?.slug ?? 'fishing-boat-prototype',
            modelVersion: boatModel?.modelVersion ?? '1.0.0',
            materialVariant: state.materialVariant ?? null,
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
            updatedAt: new Date().toISOString(),
        }),
        [boatModel?.modelVersion, boatModel?.slug, state],
    );

    useEffect(() => {
        const handleKeyDown = (event: KeyboardEvent) => {
            const target = event.target as HTMLElement | null;
            if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
                return;
            }
            const mod = event.ctrlKey || event.metaKey;
            if (!mod) return;
            if (event.key.toLowerCase() === 'z' && !event.shiftKey) {
                event.preventDefault();
                undo();
            } else if (event.key.toLowerCase() === 'y' || (event.key.toLowerCase() === 'z' && event.shiftKey)) {
                event.preventDefault();
                redo();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [redo, undo]);

    const handleChangePartColor = useCallback(
        (partKey: BoatPartKey, hex: string) => {
            const upper = hex.toUpperCase();
            applyUpdate((prev) => {
                const nextColors = { ...prev.colors, [partKey]: upper };
                if (syncSides) {
                    if (partKey === 'hull_port' && 'hull_starboard' in nextColors) {
                        nextColors.hull_starboard = upper;
                    } else if (partKey === 'hull_starboard' && 'hull_port' in nextColors) {
                        nextColors.hull_port = upper;
                    } else if (partKey === 'inside_hull_port' && 'inside_hull_stb' in nextColors) {
                        nextColors.inside_hull_stb = upper;
                    } else if (partKey === 'inside_hull_stb' && 'inside_hull_port' in nextColors) {
                        nextColors.inside_hull_port = upper;
                    }
                }
                return {
                    ...prev,
                    colors: nextColors,
                };
            }, `color:${partKey}`);
        },
        [applyUpdate, syncSides],
    );

    const handleResetPartColor = useCallback(
        (partKey: BoatPartKey) => {
            const defaultHex = plainColors[partKey];
            if (!defaultHex) return;
            applyUpdate((prev) => {
                const nextColors = { ...prev.colors, [partKey]: defaultHex };
                if (syncSides) {
                    if (partKey === 'hull_port' && plainColors.hull_starboard) {
                        nextColors.hull_starboard = plainColors.hull_starboard;
                    } else if (partKey === 'hull_starboard' && plainColors.hull_port) {
                        nextColors.hull_port = plainColors.hull_port;
                    } else if (partKey === 'inside_hull_port' && plainColors.inside_hull_stb) {
                        nextColors.inside_hull_stb = plainColors.inside_hull_stb;
                    } else if (partKey === 'inside_hull_stb' && plainColors.inside_hull_port) {
                        nextColors.inside_hull_port = plainColors.inside_hull_port;
                    }
                }
                return { ...prev, colors: nextColors };
            });
        },
        [applyUpdate, plainColors, syncSides],
    );

    const handleSelectMaterialVariant = useCallback(
        (variantCode: string) => {
            applyUpdate((prev) => ({
                ...prev,
                materialVariant: variantCode,
                colors: { ...plainColors },
            }));
        },
        [applyUpdate, plainColors],
    );

    const handleSelectPattern = useCallback(
        (patternId: DesignPatternId) => {
            const matchedPattern = boatModel?.designPatterns?.find((p) => p.code === patternId);
            applyUpdate((prev) => ({
                ...prev,
                patternId,
                colors: matchedPattern
                    ? {
                          ...prev.colors,
                          Design_01: matchedPattern.primary_default_color ?? prev.colors.Design_01,
                          Design_02: matchedPattern.secondary_default_color ?? prev.colors.Design_02,
                          Design_03: matchedPattern.accent_default_color ?? prev.colors.Design_03,
                      }
                    : prev.colors,
            }));
        },
        [applyUpdate, boatModel?.designPatterns],
    );

    const handleChangeBoatName = useCallback(
        (updater: (prev: BoatNameConfig) => BoatNameConfig, mergeKey?: string) => {
            applyUpdate((prev) => ({ ...prev, boatName: updater(prev.boatName) }), mergeKey ? `name:${mergeKey}` : undefined);
        },
        [applyUpdate],
    );

    const handleAddSticker = useCallback(
        (item: { id: string; defaultColor: string; imageUrl?: string | null; defaultScale?: number; defaultRotation?: number }): string => {
            const instanceId = `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
            applyUpdate((prev) => ({
                ...prev,
                stickers: [
                    ...prev.stickers,
                    {
                        id: instanceId,
                        stickerId: item.id,
                        imageUrl: item.imageUrl ?? null,
                        color: item.defaultColor,
                        positionX: 48,
                        positionY: 46,
                        size: item.defaultScale ? Math.min(85, Math.max(15, Math.round(item.defaultScale * 44))) : 44,
                        rotation: item.defaultRotation ?? 0,
                        side: 'both',
                    },
                ],
            }));
            return instanceId;
        },
        [applyUpdate],
    );

    const handleUpdateSticker = useCallback(
        (id: string, updater: (prev: PlacedStickerConfig) => PlacedStickerConfig, mergeKey?: string) => {
            applyUpdate(
                (prev) => ({
                    ...prev,
                    stickers: prev.stickers.map((s) => (s.id === id ? updater(s) : s)),
                }),
                mergeKey ? `sticker:${id}:${mergeKey}` : undefined,
            );
        },
        [applyUpdate],
    );

    const handleRemoveSticker = useCallback(
        (id: string) => {
            applyUpdate((prev) => ({
                ...prev,
                stickers: prev.stickers.filter((s) => s.id !== id),
            }));
        },
        [applyUpdate],
    );

    const handleUploadLogo = useCallback(
        (config: CustomLogoConfig, previewAsset: LogoPreviewAsset) => {
            logoPreviewsRef.current.set(previewAsset.previewKey, previewAsset);
            applyUpdate((prev) => ({
                ...prev,
                customLogo: config,
                logoPreviewKey: previewAsset.previewKey,
            }));
        },
        [applyUpdate],
    );

    const handleSelectLibraryLogo = useCallback(
        async (item: AdminLogoOption) => {
            try {
                const img = await loadImageFromUrl(item.fileUrl);
                const previewKey = `lib-${item.uuid}-${Date.now()}`;
                logoPreviewsRef.current.set(previewKey, {
                    previewKey,
                    objectUrl: item.fileUrl,
                    image: img,
                });
                applyUpdate((prev) => ({
                    ...prev,
                    customLogo: {
                        assetId: item.uuid,
                        fileName: item.name,
                        mimeType: (item.mimeType as AllowedLogoMimeType) || 'image/png',
                        fileSizeBytes: 0,
                        width: item.width ?? img.naturalWidth,
                        height: item.height ?? img.naturalHeight,
                        positionX: prev.customLogo?.positionX ?? 34,
                        positionY: prev.customLogo?.positionY ?? 52,
                        size: prev.customLogo?.size ?? 45,
                        rotation: prev.customLogo?.rotation ?? 0,
                        side: prev.customLogo?.side ?? 'both',
                    },
                    logoPreviewKey: previewKey,
                }));
            } catch {
                setSaveFeedback({ type: 'error', message: 'Unable to load the selected library logo.' });
            }
        },
        [applyUpdate],
    );

    const handleUpdateLogo = useCallback(
        (updater: (prev: CustomLogoConfig) => CustomLogoConfig, mergeKey?: string) => {
            applyUpdate(
                (prev) => (prev.customLogo ? { ...prev, customLogo: updater(prev.customLogo) } : prev),
                mergeKey ? `logo:${mergeKey}` : undefined,
            );
        },
        [applyUpdate],
    );

    const handleRemoveLogo = useCallback(() => {
        applyUpdate((prev) => ({
            ...prev,
            customLogo: null,
            logoPreviewKey: null,
        }));
    }, [applyUpdate]);

    const handleResetCurrentSection = useCallback(() => {
        applyUpdate((prev) => {
            switch (activeSection) {
                case 'colours': {
                    const nextColors = { ...prev.colors };
                    for (const key of Object.keys(plainColors) as BoatPartKey[]) {
                        if (!DESIGN_PART_KEYS.has(key)) {
                            nextColors[key] = plainColors[key];
                        }
                    }
                    return { ...prev, materialVariant: defaultVariantCode, colors: nextColors };
                }
                case 'patterns':
                    return {
                        ...prev,
                        patternId: 'plain',
                        colors: {
                            ...prev.colors,
                            Design_01: plainColors.Design_01,
                            Design_02: plainColors.Design_02,
                            Design_03: plainColors.Design_03,
                        },
                    };
                case 'boat_name':
                    return { ...prev, boatName: { ...plainBoatName } };
                case 'stickers':
                    return { ...prev, stickers: [] };
                case 'logo':
                    return { ...prev, customLogo: null, logoPreviewKey: null };
            }
        });
    }, [activeSection, applyUpdate, defaultVariantCode, plainBoatName, plainColors]);

    // Reset Design: restores current boat model to neutral plain default configuration
    const handleResetDesign = useCallback(() => {
        applyUpdate(() => buildPlainState());
        setSaveFeedback({ type: 'success', message: 'Boat restored to original plain default configuration.' });
    }, [applyUpdate, buildPlainState]);

    const uploadPendingLogoIfNeeded = useCallback(async (): Promise<BoatConfigurationPayload> => {
        const nextPayload = structuredClone(configurationPayload);
        if (nextPayload.customLogo && !nextPayload.customLogo.assetId && state.logoPreviewKey) {
            const pendingFile = getPendingLogoFile(state.logoPreviewKey);
            if (pendingFile) {
                const formData = new FormData();
                formData.append('image', pendingFile);
                formData.append('display_name', pendingFile.name.replace(/\.[^.]+$/, ''));

                const res = await fetch('/admin/studio/logos', {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        Accept: 'application/json',
                        'X-XSRF-TOKEN': getXsrfToken(),
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                    body: formData,
                });

                const json = await res.json().catch(() => null);
                if (!res.ok || !json?.data?.uuid) {
                    throw new Error(json?.message || 'Unable to upload custom logo file.');
                }

                nextPayload.customLogo.assetId = json.data.uuid;
                replacePresentWithoutHistory((prev) => ({
                    ...prev,
                    customLogo: prev.customLogo ? { ...prev.customLogo, assetId: json.data.uuid } : null,
                }));
            }
        }
        return nextPayload;
    }, [configurationPayload, replacePresentWithoutHistory, state.logoPreviewKey]);

    const performSave = useCallback(
        async (overrideStatus?: SavedDesignStatusValue): Promise<number | null> => {
            if (!boatModel) return null;
            setIsSaving(true);
            setSaveFeedback(null);

            try {
                const resolvedConfig = await uploadPendingLogoIfNeeded();
                const capturedPreviews = captureApiRef.current
                    ? captureApiRef.current.captureAngles(ALL_EXPORT_ANGLES, 'image/jpeg', 0.88)
                    : {};

                const response = await fetch('/admin/studio/save', {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json',
                        'X-XSRF-TOKEN': getXsrfToken(),
                        'X-Requested-With': 'XMLHttpRequest',
                    },
                    body: JSON.stringify({
                        design_id: savedDesignId,
                        boat_model_slug: boatModel.slug,
                        customer_id: customerId,
                        title: designTitle.trim() || undefined,
                        status: overrideStatus ?? savedStatus,
                        notes: designNotes.trim() || undefined,
                        configuration: resolvedConfig,
                        previews: capturedPreviews,
                    }),
                });

                const json = await response.json().catch(() => null);
                if (!response.ok || !json?.data?.id) {
                    throw new Error(json?.message || 'Unable to save boat customization.');
                }

                const newId = Number(json.data.id);
                setSavedDesignId(newId);
                setSavedReference(json.data.referenceNumber);
                setSavedStatus(json.data.status);
                if (!designTitle.trim() && json.data.title) {
                    setDesignTitle(json.data.title);
                }
                setLastSavedSignature(currentSignature);
                setSaveFeedback({ type: 'success', message: json.message || `Saved ${json.data.referenceNumber}` });
                setSaveDrawerOpen(false);
                return newId;
            } catch (err) {
                setSaveFeedback({ type: 'error', message: err instanceof Error ? err.message : 'Unable to save design.' });
                return null;
            } finally {
                setIsSaving(false);
            }
        },
        [
            boatModel,
            currentSignature,
            customerId,
            designNotes,
            designTitle,
            savedDesignId,
            savedStatus,
            uploadPendingLogoIfNeeded,
        ],
    );

    const executeFreshSession = useCallback((targetBoatSlug?: string) => {
        setSavedDesignId(null);
        setSavedReference(null);
        setSavedStatus('approved');
        setCustomerId(null);
        setDesignTitle('');
        setDesignNotes('');
        setSaveFeedback(null);
        setActivePart(boatModel?.parts?.[0]?.key ?? 'Hull_Main');
        setSyncSides(true);
        resetHistory(buildPlainState());
        setLastSavedSignature(JSON.stringify(buildPlainState()));

        const url = targetBoatSlug ? `/admin/studio?boat=${encodeURIComponent(targetBoatSlug)}&fresh=1` : '/admin/studio?fresh=1';
        router.visit(url, { preserveState: false });
    }, [boatModel?.parts, buildPlainState, resetHistory]);

    const handleNewCustomization = () => {
        if (isDirty) {
            setPendingActionDialog({ type: 'new' });
            return;
        }
        executeFreshSession();
    };

    const handleSwitchBoat = (slug: string) => {
        if (!slug || slug === boatModel?.slug) return;
        if (isDirty) {
            setPendingActionDialog({ type: 'switch_boat', slug });
            return;
        }
        executeFreshSession(slug);
    };

    const handleCreateOrderClick = async () => {
        let targetId = savedDesignId;
        if (!targetId || isDirty || savedStatus !== 'approved') {
            targetId = await performSave('approved');
        }
        if (targetId) {
            router.visit(`/admin/orders/create?design=${targetId}`);
        } else {
            setSaveDrawerOpen(true);
        }
    };

    const handleInlineCreateCustomer = async (e: FormEvent) => {
        e.preventDefault();
        setNewCustError(null);
        setIsCreatingCustomer(true);

        try {
            const res = await fetch('/admin/customers', {
                method: 'POST',
                credentials: 'same-origin',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                    'X-XSRF-TOKEN': getXsrfToken(),
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body: JSON.stringify({
                    full_name: newCustName,
                    phone_number: newCustPhone,
                    email: newCustEmail || null,
                    address: newCustAddress || null,
                }),
            });

            const json = await res.json().catch(() => null);
            if (!res.ok || !json?.data?.id) {
                throw new Error(json?.message || 'Unable to create customer.');
            }

            const created: StudioCustomerOption = {
                id: json.data.id,
                fullName: json.data.fullName,
                phoneNumber: json.data.phoneNumber,
                email: json.data.email ?? null,
                address: json.data.address ?? null,
            };

            setCustomerList((prev) => [created, ...prev]);
            setCustomerId(created.id);
            setCustomerDrawerOpen(false);
            setNewCustName('');
            setNewCustPhone('');
            setNewCustEmail('');
            setNewCustAddress('');
        } catch (err) {
            setNewCustError(err instanceof Error ? err.message : 'Unable to add customer.');
        } finally {
            setIsCreatingCustomer(false);
        }
    };

    const selectedCustomer = useMemo(
        () => customerList.find((c) => c.id === customerId) ?? null,
        [customerId, customerList],
    );

    const exportBaseName = savedReference || boatModel?.slug || 'boatcraft-design';

    const handleExportAction = async (kind: 'png-all' | 'jpg-all' | 'glb' | 'json' | 'pdf' | 'zip') => {
        if (!boatModel) return;
        setExportError(null);
        setExportMessage(null);
        setIsExporting(true);

        try {
            if (kind === 'json') {
                downloadJsonConfiguration(configurationPayload, {
                    referenceNumber: savedReference,
                    title: designTitle || boatModel.name,
                    boatModelName: boatModel.name,
                    boatModelNumber: boatModel.modelNumber,
                    customerName: selectedCustomer?.fullName,
                    customerPhone: selectedCustomer?.phoneNumber,
                });
                setExportMessage('JSON customization configuration downloaded.');
                return;
            }

            if (kind === 'png-all' || kind === 'jpg-all') {
                if (!captureApiRef.current) {
                    throw new Error('Wait for the 3D boat viewer to finish initializing.');
                }
                const fmt = kind === 'png-all' ? 'png' : 'jpeg';
                const count = downloadAllCapturedAngles(captureApiRef.current, fmt, exportBaseName);
                setExportMessage(`Exported ${count} ${fmt.toUpperCase()} camera view(s).`);
                return;
            }

            if (kind === 'glb') {
                if (!captureApiRef.current) {
                    throw new Error('Wait for the 3D boat viewer to finish initializing.');
                }
                const ok = await exportAndDownloadGlb(captureApiRef.current, exportBaseName);
                if (!ok) {
                    throw new Error('Unable to export customized GLB from the active 3D scene.');
                }
                setExportMessage('Customized binary .glb model exported with active materials & hull graphics.');
                return;
            }

            const preparedConfig = await uploadPendingLogoIfNeeded();

            if (kind === 'pdf') {
                await downloadStudioPdf({
                    endpoint: '/admin/studio/export/pdf',
                    boatModelSlug: boatModel.slug,
                    configuration: preparedConfig,
                    customerId,
                    title: designTitle || undefined,
                    notes: designNotes || undefined,
                    referenceNumber: savedReference,
                    captureApi: captureApiRef.current,
                    filenameBase: exportBaseName,
                });
                setExportMessage('Complete design specification PDF downloaded.');
                return;
            }

            if (kind === 'zip') {
                await downloadStudioZipPackage({
                    endpoint: '/admin/studio/export/zip',
                    boatModelSlug: boatModel.slug,
                    configuration: preparedConfig,
                    customerId,
                    title: designTitle || undefined,
                    notes: designNotes || undefined,
                    referenceNumber: savedReference,
                    captureApi: captureApiRef.current,
                    filenameBase: exportBaseName,
                });
                setExportMessage('Complete design ZIP package (PNG, JPG, PDF, JSON, GLB & Logo) downloaded.');
            }
        } catch (err) {
            setExportError(err instanceof Error ? err.message : 'Export failed.');
        } finally {
            setIsExporting(false);
        }
    };

    const activeLogoPreview = state.logoPreviewKey ? (logoPreviewsRef.current.get(state.logoPreviewKey) ?? null) : null;
    const is3dAssetAvailable = Boolean(boatModel?.modelUrl) && boatModel?.assetAvailable !== false;

    return (
        <div className="space-y-4">
            {/* Top Yard Studio Control Bar */}
            <Card padding={4} elevation="low">
                <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                    <div className="flex flex-wrap items-center gap-3">
                        <div className="w-full sm:w-64">
                            <Selector
                                label="Boat Model"
                                size="sm"
                                value={boatModel?.slug ?? ''}
                                onChange={(val) => val && handleSwitchBoat(val)}
                                options={boatOptions.map((b) => ({
                                    value: b.slug,
                                    label: `${b.name} (${b.modelNumber})`,
                                }))}
                                width="100%"
                            />
                        </div>

                        <div className="w-full sm:w-64">
                            <Selector
                                label="Visiting Customer"
                                size="sm"
                                value={customerId ? String(customerId) : '__none__'}
                                onChange={(val) => setCustomerId(!val || val === '__none__' ? null : Number(val))}
                                options={[
                                    { value: '__none__', label: 'Walk-in / Select Later' },
                                    ...customerList.map((c) => ({
                                        value: String(c.id),
                                        label: `${c.fullName} · ${c.phoneNumber}`,
                                    })),
                                ]}
                                width="100%"
                            />
                        </div>

                        <div className="self-end">
                            <Button
                                label="Add Customer"
                                size="sm"
                                variant="secondary"
                                icon={<UserPlus className="h-3.5 w-3.5" />}
                                onClick={() => setCustomerDrawerOpen(true)}
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {savedReference ? (
                            <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800/70">
                                <span className="font-mono font-bold text-[#092D40] dark:text-sky-300">{savedReference}</span>
                                <SavedDesignStatusBadge status={savedStatus} />
                            </div>
                        ) : (
                            <Badge variant="info" icon={<Sparkles className="h-3 w-3" />} label="Plain New Session" />
                        )}

                        <Button
                            label="Reset Design"
                            size="sm"
                            variant="secondary"
                            isDisabled={!hasCustomChanges}
                            icon={<RotateCcw className="h-3.5 w-3.5" />}
                            onClick={handleResetDesign}
                        />
                        <Button
                            label="New Customization"
                            size="sm"
                            variant="secondary"
                            icon={<Compass className="h-3.5 w-3.5" />}
                            onClick={handleNewCustomization}
                        />
                        <Button
                            label="Export / Download"
                            size="sm"
                            variant="secondary"
                            isDisabled={!is3dAssetAvailable}
                            icon={<Download className="h-3.5 w-3.5" />}
                            onClick={() => {
                                setExportMessage(null);
                                setExportError(null);
                                setExportDrawerOpen(true);
                            }}
                        />
                        <Button
                            label={savedDesignId ? 'Save Changes' : 'Save Customization'}
                            size="sm"
                            variant="primary"
                            isLoading={isSaving}
                            icon={<Bookmark className="h-3.5 w-3.5" />}
                            onClick={() => setSaveDrawerOpen(true)}
                        />
                        <Button
                            label="Create Order"
                            size="sm"
                            variant="primary"
                            isLoading={isSaving}
                            icon={<PackageCheck className="h-3.5 w-3.5" />}
                            onClick={handleCreateOrderClick}
                        />
                    </div>
                </div>

                {restoreError && (
                    <div role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        {restoreError}
                    </div>
                )}

                {saveFeedback && (
                    <div
                        role={saveFeedback.type === 'error' ? 'alert' : 'status'}
                        className={`mt-3 rounded-lg px-3 py-2 text-xs font-medium ${
                            saveFeedback.type === 'success'
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200'
                                : 'border border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200'
                        }`}
                    >
                        {saveFeedback.message}
                    </div>
                )}
            </Card>

            {/* Main Desktop-First Two-Column Studio */}
            {!boatModel || !is3dAssetAvailable ? (
                <Card padding={8} elevation="low">
                    <div className="flex flex-col items-center justify-center gap-3 text-center">
                        <div className="flex size-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                            <AlertTriangle className="size-6" />
                        </div>
                        <h2 className="text-lg font-bold text-slate-900 dark:text-white">No Active 3D Boat Model Ready</h2>
                        <p className="max-w-md text-xs text-slate-600 dark:text-slate-400">
                            Upload and activate a GLB model under Boat Management → 3D Models before starting a Studio customization.
                        </p>
                        <Button label="Go to 3D Models" size="sm" variant="primary" onClick={() => router.visit('/admin/3d-models')} />
                    </div>
                </Card>
            ) : (
                <div className="grid grid-cols-1 gap-4 lg:h-[calc(100dvh-13.5rem)] lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_450px]">
                    <section aria-label="Studio 3D Boat Viewer" className="h-[52vh] min-h-[360px] min-w-0 lg:h-full lg:min-h-0">
                        <Suspense
                            fallback={
                                <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-2xl border border-slate-800 bg-slate-950 text-sky-200">
                                    <Loader2 className="size-6 animate-spin text-cyan-400" />
                                    <span className="text-sm font-medium">Loading Boat Customization Studio...</span>
                                </div>
                            }
                        >
                            <LazyBoatCanvasViewer
                                modelUrl={boatModel.modelUrl!}
                                modelName={boatModel.name}
                                materialVariant={state.materialVariant ?? null}
                                colors={state.colors}
                                patternId={state.patternId}
                                boatName={state.boatName}
                                stickers={state.stickers}
                                customLogo={state.customLogo}
                                customLogoImage={activeLogoPreview?.image ?? null}
                                parts={boatModel.parts}
                                designPatterns={boatModel.designPatterns}
                                activePart={activePart}
                                highlightSelectedPart={activeSection === 'colours'}
                                initialPreset={boatModel.defaultCameraView}
                                assetScale={boatModel.assetScale}
                                assetOrientation={boatModel.assetOrientation}
                                onSelectPart={(partKey) => {
                                    setActivePart(partKey);
                                    setActiveSection(DESIGN_PART_KEYS.has(partKey) ? 'patterns' : 'colours');
                                }}
                                onRegisterCaptureApi={handleRegisterCaptureApi}
                            />
                        </Suspense>
                    </section>

                    <section aria-label="Customization Controls" className="min-h-0 min-w-0 lg:h-full">
                        <ColorCustomizationPanel
                            boatModel={boatModel}
                            state={state}
                            activeSection={activeSection}
                            activePart={activePart}
                            logoPreview={activeLogoPreview}
                            libraryLogos={libraryLogos}
                            onSelectLibraryLogo={handleSelectLibraryLogo}
                            canUndo={canUndo}
                            canRedo={canRedo}
                            hasCustomChanges={hasCustomChanges}
                            canResetCurrentSection={canResetCurrentSection}
                            configurationPayload={configurationPayload}
                            saveLabel={savedDesignId ? 'Save Changes' : 'Save Customization'}
                            primaryCtaLabel="Create Order"
                            resetAllLabel="Reset Design"
                            onChangeSection={setActiveSection}
                            onSelectPart={setActivePart}
                            onChangePartColor={handleChangePartColor}
                            onResetPartColor={handleResetPartColor}
                            onSelectMaterialVariant={handleSelectMaterialVariant}
                            syncSides={syncSides}
                            onToggleSyncSides={setSyncSides}
                            partDefaultColors={plainColors}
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
                            onResetAll={handleResetDesign}
                            onSaveDesign={() => setSaveDrawerOpen(true)}
                            isSavingDesign={isSaving}
                            saveFeedback={saveFeedback}
                            onOpenReview={handleCreateOrderClick}
                        />
                    </section>
                </div>
            )}

            {/* Save Customization Drawer */}
            <RightDrawer
                open={saveDrawerOpen}
                onClose={() => setSaveDrawerOpen(false)}
                title={savedReference ? `Update Saved Design (${savedReference})` : 'Save Boat Customization'}
                subtitle="Saves all colours, patterns, boat name, stickers, logo, and 6-angle 3D preview renders to Saved Designs."
                isSubmitting={isSaving}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Capturing & Saving...' : 'Save Customization'}
                            type="submit"
                            form="studio-save-design-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form
                    id="studio-save-design-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        performSave();
                    }}
                    className="space-y-4"
                >
                    <Selector
                        label="Customer"
                        value={customerId ? String(customerId) : '__none__'}
                        onChange={(val) => setCustomerId(!val || val === '__none__' ? null : Number(val))}
                        options={[
                            { value: '__none__', label: 'Walk-in / Unassigned' },
                            ...customerList.map((c) => ({
                                value: String(c.id),
                                label: `${c.fullName} · ${c.phoneNumber}`,
                            })),
                        ]}
                        width="100%"
                    />

                    <TextInput
                        label="Design Title"
                        isOptional
                        value={designTitle}
                        onChange={setDesignTitle}
                        placeholder={boatModel ? `${boatModel.name} Custom Design` : 'Design title'}
                        width="100%"
                    />

                    <Selector
                        label="Design Status"
                        value={savedStatus}
                        onChange={(val) => val && setSavedStatus(val as SavedDesignStatusValue)}
                        options={[
                            { value: 'draft', label: 'Draft (In Progress)' },
                            { value: 'approved', label: 'Approved by Customer (Ready for Order)' },
                        ]}
                        width="100%"
                    />

                    <TextArea
                        label="Yard / Customer Notes"
                        rows={4}
                        isOptional
                        value={designNotes}
                        onChange={setDesignNotes}
                        placeholder="Hull finish notes, engine preference, or delivery instructions..."
                        width="100%"
                    />
                </form>
            </RightDrawer>

            {/* Quick Add Customer Drawer */}
            <RightDrawer
                open={customerDrawerOpen}
                onClose={() => setCustomerDrawerOpen(false)}
                title="Add Visiting Customer"
                subtitle="Creates a customer record immediately and selects it for this studio session."
                isDirty={Boolean(newCustName || newCustPhone || newCustEmail || newCustAddress)}
                isSubmitting={isCreatingCustomer}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Creating...' : 'Create & Select'}
                            type="submit"
                            form="studio-quick-customer-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="studio-quick-customer-form" onSubmit={handleInlineCreateCustomer} className="space-y-4">
                    {newCustError && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{newCustError}</div>
                    )}
                    <TextInput label="Full Name" isRequired value={newCustName} onChange={setNewCustName} width="100%" />
                    <TextInput label="Phone Number" type="tel" isRequired value={newCustPhone} onChange={setNewCustPhone} width="100%" />
                    <TextInput label="Email Address" type="email" isOptional value={newCustEmail} onChange={setNewCustEmail} width="100%" />
                    <TextArea label="Address" rows={3} isOptional value={newCustAddress} onChange={setNewCustAddress} width="100%" />
                </form>
            </RightDrawer>

            {/* Export & Download Drawer */}
            <RightDrawer
                open={exportDrawerOpen}
                onClose={() => setExportDrawerOpen(false)}
                title="Download & Export Design"
                subtitle="Export rendered views, printable PDF specs, customized 3D GLB, JSON state, or complete ZIP packages."
                isSubmitting={isExporting}
                footer={({ requestClose }) => <Button label="Close" variant="secondary" onClick={requestClose} />}
            >
                <div className="space-y-5">
                    {exportMessage && (
                        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
                            {exportMessage}
                        </div>
                    )}
                    {exportError && (
                        <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                            {exportError}
                        </div>
                    )}

                    <div className="space-y-2">
                        <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Complete Packages</h4>
                        <div className="grid gap-2">
                            <Button
                                label="Download Complete ZIP Package"
                                variant="primary"
                                isLoading={isExporting}
                                icon={<FileArchive className="h-4 w-4" />}
                                onClick={() => handleExportAction('zip')}
                                width="100%"
                            />
                            <Button
                                label="Download Design Specification PDF"
                                variant="secondary"
                                isLoading={isExporting}
                                icon={<FileText className="h-4 w-4" />}
                                onClick={() => handleExportAction('pdf')}
                                width="100%"
                            />
                            <Button
                                label="Export Customized 3D Model (.glb)"
                                variant="secondary"
                                isLoading={isExporting}
                                icon={<Box className="h-4 w-4" />}
                                onClick={() => handleExportAction('glb')}
                                width="100%"
                            />
                            <Button
                                label="Download JSON Configuration"
                                variant="secondary"
                                isDisabled={isExporting}
                                icon={<FileCode2 className="h-4 w-4" />}
                                onClick={() => handleExportAction('json')}
                                width="100%"
                            />
                        </div>
                    </div>

                    <div className="space-y-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                        <div className="flex items-center justify-between gap-2">
                            <h4 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">Individual 3D Views</h4>
                            <div className="flex gap-1.5">
                                <Button label="All PNG" size="sm" variant="secondary" onClick={() => handleExportAction('png-all')} />
                                <Button label="All JPG" size="sm" variant="secondary" onClick={() => handleExportAction('jpg-all')} />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            {ALL_EXPORT_ANGLES.map((angle) => (
                                <div
                                    key={angle}
                                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                                >
                                    <span className="inline-flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200">
                                        <ImageIcon className="h-3.5 w-3.5 text-[#0891B2]" />
                                        {ANGLE_LABELS[angle]}
                                    </span>
                                    <div className="flex gap-1.5">
                                        <Button
                                            label="PNG"
                                            size="sm"
                                            variant="secondary"
                                            onClick={() => {
                                                if (captureApiRef.current) {
                                                    downloadCapturedAngle(captureApiRef.current, angle, 'png', exportBaseName);
                                                }
                                            }}
                                        />
                                        <Button
                                            label="JPG"
                                            size="sm"
                                            variant="secondary"
                                            onClick={() => {
                                                if (captureApiRef.current) {
                                                    downloadCapturedAngle(captureApiRef.current, angle, 'jpeg', exportBaseName);
                                                }
                                            }}
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </RightDrawer>

            {/* Unsaved Changes Confirmation Dialog for New Customization / Switch Boat */}
            <Dialog
                isOpen={pendingActionDialog !== null}
                onOpenChange={(open) => {
                    if (!open && !isSaving) {
                        setPendingActionDialog(null);
                    }
                }}
                width={460}
                purpose="info"
                padding={0}
            >
                <DialogHeader
                    title="Unsaved Boat Customization Changes"
                    subtitle="Start a clean plain session? Save your current customer work before resetting the studio."
                    hasDivider
                    onOpenChange={(open) => {
                        if (!open && !isSaving) {
                            setPendingActionDialog(null);
                        }
                    }}
                />
                <div className="space-y-4 px-5 py-4">
                    <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        Starting a <strong>New Customization</strong> clears the current boat colours, patterns, boat name, stickers, logo,
                        customer assignment, and undo history so the next customer starts with a completely plain boat.
                    </p>
                    <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                        <Button label="Cancel" variant="secondary" isDisabled={isSaving} onClick={() => setPendingActionDialog(null)} />
                        <Button
                            label="Discard & Continue"
                            variant="secondary"
                            isDisabled={isSaving}
                            onClick={() => {
                                const action = pendingActionDialog;
                                setPendingActionDialog(null);
                                executeFreshSession(action?.type === 'switch_boat' ? action.slug : undefined);
                            }}
                        />
                        <Button
                            label={isSaving ? 'Saving...' : 'Save & Continue'}
                            variant="primary"
                            isLoading={isSaving}
                            icon={<ArchiveRestore className="h-3.5 w-3.5" />}
                            onClick={async () => {
                                const action = pendingActionDialog;
                                const id = await performSave();
                                if (id !== null) {
                                    setPendingActionDialog(null);
                                    executeFreshSession(action?.type === 'switch_boat' ? action.slug : undefined);
                                }
                            }}
                        />
                    </div>
                </div>
            </Dialog>
        </div>
    );
}

export default function AdminStudioPage({
    boatOptions,
    boatModel,
    restoredDesign,
    restoreError,
    customers,
    initialCustomerId,
    libraryLogos,
    studioSessionNonce,
}: AdminStudioPageProps) {
    const sessionKey = `studio:${boatModel?.slug ?? 'none'}:${restoredDesign?.id ?? 'fresh'}:${studioSessionNonce ?? 'init'}`;

    return (
        <AdminLayout
            title={restoredDesign ? `Studio — ${restoredDesign.referenceNumber}` : 'Boat Customization Studio'}
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'New Customization', href: '/admin/studio?fresh=1' },
            ]}
        >
            <Head title="Boat Customization Studio — BoatCraft" />
            <StudioSession
                key={sessionKey}
                boatOptions={boatOptions}
                boatModel={boatModel}
                restoredDesign={restoredDesign}
                restoreError={restoreError}
                initialCustomers={customers}
                initialCustomerId={initialCustomerId}
                libraryLogos={libraryLogos}
            />
        </AdminLayout>
    );
}
