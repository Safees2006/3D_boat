import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DEFAULT_BOAT_NAME_CONFIG, DEFAULT_DESIGN_PATTERN_ID, DESIGN_PATTERNS } from '@/config/design-patterns';
import { CAMERA_VIEW_PRESETS, DEFAULT_FISHING_BOAT_COLORS, FISHING_BOAT_PARTS } from '@/config/fishing-boat-config';
import { getStickerById } from '@/config/sticker-catalog';
import { CustomerLayout } from '@/layouts/customer-layout';
import {
    ApiRequestError,
    clearWorkingConfigFromSession,
    dataUrlToBlob,
    downloadDataUrl,
    getCachedPreviews,
    loadImageFromUrl,
    loadWorkingConfigFromSession,
    saveCustomizationDraft,
    saveWorkingConfigToSession,
    setCachedPreviews,
    stateFromConfigurationPayload,
    submitCustomizationRequest,
    uploadCustomizationAsset,
} from '@/lib/customization-client';
import { type BoatModelDetailData } from '@/types/catalogue';
import {
    type BoatConfigurationPayload,
    type BoatModelMetadata,
    type BoatPartColors,
    type CameraViewPreset,
    type PreviewCaptureApi,
    type RestoredDraftPayload,
} from '@/types/configurator';
import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowDown,
    ArrowLeft,
    Bookmark,
    Camera,
    CheckCircle2,
    Download,
    Layers,
    Loader2,
    Paintbrush,
    Send,
    Sticker,
    Type,
} from 'lucide-react';
import { type FormEvent, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';

const LazyBoatCanvasViewer = lazy(() =>
    import('@/components/configurator/BoatCanvasViewer').then((module) => ({
        default: module.BoatCanvasViewer,
    })),
);

interface CustomizationReviewPageProps {
    boatModel: BoatModelMetadata;
    boatDetails: BoatModelDetailData;
    restoredDraft?: RestoredDraftPayload | null;
    customerDefaults: {
        full_name: string;
        phone_number: string;
        email: string;
        address: string;
    };
}

const PREVIEW_ANGLES: readonly CameraViewPreset[] = ['perspective', 'front', 'back', 'left', 'right', 'top'];

function generateClientUuid(): string {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
        return crypto.randomUUID();
    }
    return `idemp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function CustomizationReviewPage({ boatModel, boatDetails, restoredDraft = null, customerDefaults }: CustomizationReviewPageProps) {
    const initialColors = useMemo<BoatPartColors>(
        () => ({
            ...DEFAULT_FISHING_BOAT_COLORS,
            ...boatModel.defaultColors,
        }),
        [boatModel.defaultColors],
    );

    const sessionWorking = useMemo(() => loadWorkingConfigFromSession(boatModel.slug), [boatModel.slug]);

    const initialConfig = useMemo<BoatConfigurationPayload>(() => {
        if (sessionWorking?.configuration) {
            return sessionWorking.configuration;
        }
        if (restoredDraft?.configuration) {
            return restoredDraft.configuration;
        }

        return {
            schemaVersion: 2,
            boatModelSlug: boatModel.slug,
            modelVersion: boatModel.modelVersion,
            colors: initialColors,
            designPattern: {
                patternId: DEFAULT_DESIGN_PATTERN_ID,
                primaryColor: initialColors.Design_01,
                secondaryColor: initialColors.Design_02,
                accentColor: initialColors.Design_03,
            },
            boatName: DEFAULT_BOAT_NAME_CONFIG,
            stickers: [],
            customLogo: null,
            updatedAt: new Date().toISOString(),
        };
    }, [boatModel.modelVersion, boatModel.slug, initialColors, restoredDraft, sessionWorking]);

    const [configuration] = useState<BoatConfigurationPayload>(initialConfig);
    const [draftId, setDraftId] = useState<number | null>(sessionWorking?.draftId ?? restoredDraft?.id ?? null);
    const [logoPreviewUrl] = useState<string | null>(sessionWorking?.logoPreviewUrl ?? restoredDraft?.logoPreviewUrl ?? null);
    const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);
    const [previews, setPreviews] = useState<Partial<Record<CameraViewPreset, string>>>(() => getCachedPreviews(boatModel.slug) ?? {});

    // Customer Form State
    const [fullName, setFullName] = useState(customerDefaults.full_name);
    const [phoneNumber, setPhoneNumber] = useState(customerDefaults.phone_number);
    const [email, setEmail] = useState(customerDefaults.email);
    const [address, setAddress] = useState(customerDefaults.address);
    const [additionalRequirements, setAdditionalRequirements] = useState('');
    const [confirmed, setConfirmed] = useState(false);

    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [isSavingDraft, setIsSavingDraft] = useState(false);
    const [saveMessage, setSaveMessage] = useState<{
        type: 'success' | 'error';
        text: string;
    } | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isGeneratingPreviews, setIsGeneratingPreviews] = useState(false);
    const [previewError, setPreviewError] = useState<string | null>(null);

    const captureApiRef = useRef<PreviewCaptureApi | null>(null);
    const idempotencyKeyRef = useRef<string>(generateClientUuid());
    const formSectionRef = useRef<HTMLElement | null>(null);

    const customizationState = useMemo(() => stateFromConfigurationPayload(configuration, initialColors), [configuration, initialColors]);

    // Load custom logo image for 3D preview & review card
    useEffect(() => {
        if (!configuration.customLogo) {
            setLogoImage(null);
            return;
        }

        if (logoPreviewUrl) {
            let cancelled = false;
            loadImageFromUrl(logoPreviewUrl)
                .then((img) => {
                    if (!cancelled) {
                        setLogoImage(img);
                    }
                })
                .catch(() => {
                    if (!cancelled) {
                        setLogoImage(null);
                    }
                });
            return () => {
                cancelled = true;
            };
        }
    }, [configuration.customLogo, logoPreviewUrl]);

    const handleRegisterCaptureApi = useCallback((api: PreviewCaptureApi) => {
        captureApiRef.current = api;
    }, []);

    const handleGenerateAllPreviews = useCallback(() => {
        setPreviewError(null);
        if (!captureApiRef.current) {
            setPreviewError('The 3D viewer is still initializing. Please wait a moment and try again.');
            return null;
        }

        setIsGeneratingPreviews(true);
        try {
            const captured = captureApiRef.current.captureAngles(PREVIEW_ANGLES, 'image/jpeg', 0.88);

            if (Object.keys(captured).length === 0) {
                setPreviewError('Unable to generate preview images from the 3D WebGL context.');
                return null;
            }

            setPreviews(captured);
            setCachedPreviews(boatModel.slug, captured);
            return captured;
        } finally {
            setIsGeneratingPreviews(false);
        }
    }, [boatModel.slug]);

    const handleDownloadAngle = (angle: CameraViewPreset, format: 'png' | 'jpeg') => {
        setPreviewError(null);
        if (captureApiRef.current) {
            const mime = format === 'png' ? 'image/png' : 'image/jpeg';
            const dataUrl = captureApiRef.current.captureAngle(angle, mime, 0.92);
            if (dataUrl) {
                downloadDataUrl(dataUrl, `${boatModel.slug}-${angle}.${format}`);
                return;
            }
        }

        const fallback = previews[angle];
        if (fallback && format === 'jpeg') {
            downloadDataUrl(fallback, `${boatModel.slug}-${angle}.jpg`);
            return;
        }

        setPreviewError('Preview image could not be captured. Please wait for the 3D model to finish loading.');
    };

    const handleSaveDesign = async () => {
        setIsSavingDraft(true);
        setSaveMessage(null);

        try {
            const result = await saveCustomizationDraft({
                draftId,
                boatModelSlug: boatModel.slug,
                configuration,
            });

            setDraftId(result.draft.id);
            saveWorkingConfigToSession(boatModel.slug, {
                draftId: result.draft.id,
                draftTitle: result.draft.title,
                configuration,
                logoPreviewUrl,
            });

            setSaveMessage({
                type: 'success',
                text: `Saved design draft #${result.draft.id}.`,
            });
        } catch (error) {
            setSaveMessage({
                type: 'error',
                text: error instanceof ApiRequestError ? error.message : 'Failed to save design draft.',
            });
        } finally {
            setIsSavingDraft(false);
        }
    };

    const validateCustomerForm = (): boolean => {
        const errors: Record<string, string> = {};

        if (fullName.trim().length < 2) {
            errors['customer.full_name'] = 'Please enter your full name.';
        }
        if (!/^\+?[0-9\s\-()]{7,20}$/.test(phoneNumber.trim())) {
            errors['customer.phone_number'] = 'Enter a valid Sri Lankan or international phone number (e.g. +94 77 123 4567).';
        }
        if (email.trim() !== '' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            errors['customer.email'] = 'Please enter a valid email address.';
        }
        if (!confirmed) {
            errors.confirmed = 'Please confirm that your boat customization details are correct.';
        }

        setFieldErrors(errors);
        return Object.keys(errors).length === 0;
    };

    const handleSubmitRequest = async (event: FormEvent) => {
        event.preventDefault();
        setSubmitError(null);

        if (!validateCustomerForm()) {
            return;
        }

        setIsSubmitting(true);

        try {
            // Generate 3D preview images if not already generated
            let currentPreviews = previews;
            if (Object.keys(currentPreviews).length === 0 && captureApiRef.current) {
                const captured = handleGenerateAllPreviews();
                if (captured) {
                    currentPreviews = captured;
                }
            }

            // Upload generated 3D preview images to private storage
            const previewAssetIds: string[] = [];
            for (const angle of PREVIEW_ANGLES) {
                const dataUrl = currentPreviews[angle];
                if (!dataUrl) {
                    continue;
                }

                const blob = dataUrlToBlob(dataUrl);
                const uploadedPreview = await uploadCustomizationAsset(blob, `${boatModel.slug}-${angle}.jpg`, 'preview_image', angle);
                previewAssetIds.push(uploadedPreview.asset.uuid);
            }

            const result = await submitCustomizationRequest({
                boatModelSlug: boatModel.slug,
                sourceDraftId: draftId,
                idempotencyKey: idempotencyKeyRef.current,
                customer: {
                    full_name: fullName.trim(),
                    phone_number: phoneNumber.trim(),
                    email: email.trim(),
                    address: address.trim(),
                },
                additionalRequirements,
                confirmed,
                configuration,
                previewAssetIds,
            });

            clearWorkingConfigFromSession(boatModel.slug);
            router.visit(result.confirmation_url);
        } catch (error) {
            if (error instanceof ApiRequestError) {
                setSubmitError(error.message);
                if (error.errors) {
                    const mapped: Record<string, string> = {};
                    for (const [key, messages] of Object.entries(error.errors)) {
                        if (messages[0]) {
                            mapped[key] = messages[0];
                        }
                    }
                    setFieldErrors((prev) => ({ ...prev, ...mapped }));
                }
            } else {
                setSubmitError('Unable to submit your customization request. Please check your connection and try again.');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const bodyParts = FISHING_BOAT_PARTS.filter((p) => p.category === 'structure');
    const designParts = FISHING_BOAT_PARTS.filter((p) => p.category === 'design');
    const patternMeta = DESIGN_PATTERNS.find((p) => p.id === configuration.designPattern.patternId) ?? DESIGN_PATTERNS[0];

    const editHref = `/boats/${boatModel.slug}/customize${draftId ? `?draft=${draftId}` : ''}`;

    return (
        <CustomerLayout customizeHref={editHref}>
            <Head title={`Review & Submit — ${boatModel.name}`} />

            <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
                {/* Top Action Bar */}
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
                    <div className="space-y-1">
                        <span className="text-marine-teal font-mono text-xs font-semibold tracking-wider uppercase">
                            Step 2 of 2 • Review &amp; Submit
                        </span>
                        <h1 className="text-marine-navy text-2xl font-bold tracking-tight">
                            {boatModel.name}
                            {boatModel.modelNumber ? ` (${boatModel.modelNumber})` : ''}
                        </h1>
                        <p className="text-xs text-slate-600">
                            Verify your 3D boat customization, download previews, and submit your request to the yard.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                            href={editHref}
                            className="text-marine-navy inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold transition hover:bg-slate-50"
                        >
                            <ArrowLeft className="size-3.5" />
                            Edit Customization
                        </Link>

                        <Button
                            type="button"
                            variant="outline"
                            onClick={handleSaveDesign}
                            disabled={isSavingDraft}
                            className="gap-1.5 text-xs font-semibold"
                        >
                            {isSavingDraft ? <Loader2 className="size-3.5 animate-spin" /> : <Bookmark className="size-3.5" />}
                            Save Design
                        </Button>

                        <Button
                            type="button"
                            onClick={() =>
                                formSectionRef.current?.scrollIntoView({
                                    behavior: 'smooth',
                                })
                            }
                            className="bg-marine-accent gap-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400"
                        >
                            <ArrowDown className="size-3.5" />
                            Continue to Submit Request
                        </Button>
                    </div>
                </div>

                {saveMessage && (
                    <div
                        role={saveMessage.type === 'error' ? 'alert' : 'status'}
                        className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
                            saveMessage.type === 'success'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-rose-200 bg-rose-50 text-rose-700'
                        }`}
                    >
                        {saveMessage.type === 'success' ? <CheckCircle2 className="size-4 shrink-0" /> : <AlertCircle className="size-4 shrink-0" />}
                        <span>{saveMessage.text}</span>
                    </div>
                )}

                {/* Interactive 3D Viewer & Specs */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="h-[420px] sm:h-[480px] lg:col-span-8">
                        {boatModel.modelUrl ? (
                            <Suspense
                                fallback={
                                    <div className="flex h-full items-center justify-center rounded-2xl bg-slate-950 text-sm text-sky-200">
                                        Loading 3D Preview...
                                    </div>
                                }
                            >
                                <LazyBoatCanvasViewer
                                    modelUrl={boatModel.modelUrl}
                                    modelName={boatModel.name}
                                    colors={customizationState.colors}
                                    patternId={customizationState.patternId}
                                    boatName={customizationState.boatName}
                                    stickers={customizationState.stickers}
                                    customLogo={customizationState.customLogo}
                                    customLogoImage={logoImage}
                                    activePart="Hull_Main"
                                    readOnly
                                    onRegisterCaptureApi={handleRegisterCaptureApi}
                                />
                            </Suspense>
                        ) : (
                            <div className="flex h-full items-center justify-center rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                                3D model asset unavailable.
                            </div>
                        )}
                    </div>

                    {/* Boat Specifications Card */}
                    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-4">
                        <h2 className="text-marine-navy text-sm font-bold">Boat Model Specifications</h2>
                        <dl className="grid grid-cols-2 gap-3 text-xs">
                            <div className="bg-marine-surface rounded-xl p-3">
                                <dt className="text-slate-500">Model Number</dt>
                                <dd className="text-marine-navy mt-0.5 font-mono font-semibold">{boatDetails.modelNumber}</dd>
                            </div>
                            <div className="bg-marine-surface rounded-xl p-3">
                                <dt className="text-slate-500">Asset Version</dt>
                                <dd className="text-marine-navy mt-0.5 font-mono font-semibold">{boatModel.modelVersion}</dd>
                            </div>
                            {boatDetails.dimensions.length !== null && (
                                <div className="bg-marine-surface rounded-xl p-3">
                                    <dt className="text-slate-500">Length</dt>
                                    <dd className="text-marine-navy mt-0.5 font-semibold">
                                        {boatDetails.dimensions.length.toFixed(2)} {boatDetails.dimensions.unit}
                                    </dd>
                                </div>
                            )}
                            {boatDetails.dimensions.width !== null && (
                                <div className="bg-marine-surface rounded-xl p-3">
                                    <dt className="text-slate-500">Width</dt>
                                    <dd className="text-marine-navy mt-0.5 font-semibold">
                                        {boatDetails.dimensions.width.toFixed(2)} {boatDetails.dimensions.unit}
                                    </dd>
                                </div>
                            )}
                            {boatDetails.dimensions.height !== null && (
                                <div className="bg-marine-surface rounded-xl p-3">
                                    <dt className="text-slate-500">Height</dt>
                                    <dd className="text-marine-navy mt-0.5 font-semibold">
                                        {boatDetails.dimensions.height.toFixed(2)} {boatDetails.dimensions.unit}
                                    </dd>
                                </div>
                            )}
                            {boatDetails.material && (
                                <div className="bg-marine-surface rounded-xl p-3">
                                    <dt className="text-slate-500">Material</dt>
                                    <dd className="text-marine-navy mt-0.5 font-semibold">{boatDetails.material}</dd>
                                </div>
                            )}
                        </dl>

                        <div className="border-t border-slate-100 pt-4">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleGenerateAllPreviews}
                                disabled={isGeneratingPreviews}
                                className="w-full gap-2 text-xs font-semibold"
                            >
                                <Camera className="text-marine-teal size-4" />
                                {isGeneratingPreviews
                                    ? 'Capturing 6 Angles...'
                                    : Object.keys(previews).length > 0
                                      ? 'Refresh 6-Angle Previews'
                                      : 'Generate 6-Angle 3D Previews'}
                            </Button>
                            {previewError && <p className="mt-2 text-xs text-rose-600">{previewError}</p>}
                        </div>
                    </div>
                </div>

                {/* Generated Multi-Angle Preview Gallery */}
                <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-marine-navy text-base font-bold">Generated 3D Preview Images</h2>
                            <p className="text-xs text-slate-500">Captured directly from the WebGL 3D boat model. Download as PNG or JPEG.</p>
                        </div>
                    </div>

                    {Object.keys(previews).length === 0 ? (
                        <div className="bg-marine-surface rounded-xl border border-dashed border-slate-300 p-6 text-center text-xs text-slate-600">
                            Click <strong>Generate 6-Angle 3D Previews</strong> above to capture Perspective, Front, Back, Left, Right, and Top
                            images, or previews will be generated automatically when you submit.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {PREVIEW_ANGLES.map((angle) => {
                                const imgUrl = previews[angle];
                                return (
                                    <div key={angle} className="overflow-hidden rounded-xl border border-slate-200 bg-slate-950">
                                        {imgUrl ? (
                                            <img
                                                src={imgUrl}
                                                alt={`${CAMERA_VIEW_PRESETS[angle].label} 3D boat preview`}
                                                className="aspect-[16/10] w-full object-cover"
                                            />
                                        ) : (
                                            <div className="flex aspect-[16/10] items-center justify-center text-xs text-slate-400">Not captured</div>
                                        )}
                                        <div className="flex items-center justify-between bg-white px-3 py-2 text-xs">
                                            <span className="text-marine-navy font-semibold">{CAMERA_VIEW_PRESETS[angle].label}</span>
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleDownloadAngle(angle, 'png')}
                                                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                                                >
                                                    <Download className="size-3" />
                                                    PNG
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDownloadAngle(angle, 'jpeg')}
                                                    className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                                                >
                                                    <Download className="size-3" />
                                                    JPG
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Complete Customization Details Summary */}
                <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-6">
                        <h2 className="text-marine-navy flex items-center gap-2 text-sm font-bold">
                            <Paintbrush className="text-marine-teal size-4" />
                            Body, Interior &amp; Design Colours
                        </h2>
                        <div className="grid grid-cols-2 gap-2.5">
                            {bodyParts.map((part) => (
                                <div key={part.key} className="flex items-center gap-2.5 rounded-xl border border-slate-200 p-2.5">
                                    <span
                                        className="size-6 shrink-0 rounded-md border border-slate-300"
                                        style={{
                                            backgroundColor: configuration.colors[part.key],
                                        }}
                                    />
                                    <div className="min-w-0">
                                        <p className="text-marine-navy truncate text-xs font-semibold">{part.label}</p>
                                        <p className="font-mono text-[11px] text-slate-500">{configuration.colors[part.key]}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="border-t border-slate-100 pt-4">
                            <h3 className="mb-2 flex items-center gap-2 text-xs font-semibold text-slate-600 uppercase">
                                <Layers className="text-marine-teal size-3.5" />
                                Pattern: {patternMeta.name}
                            </h3>
                            {configuration.designPattern.patternId !== 'plain' && (
                                <div className="flex flex-wrap gap-2">
                                    {designParts.map((dp) => (
                                        <span
                                            key={dp.key}
                                            className="bg-marine-surface inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                                        >
                                            <span
                                                className="size-3 rounded-xs border border-black/20"
                                                style={{
                                                    backgroundColor: configuration.colors[dp.key],
                                                }}
                                            />
                                            {dp.label}: <span className="font-mono">{configuration.colors[dp.key]}</span>
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-6">
                        <div>
                            <h2 className="text-marine-navy flex items-center gap-2 text-sm font-bold">
                                <Type className="text-marine-teal size-4" />
                                Boat Name &amp; Graphics
                            </h2>
                            {configuration.boatName.text.trim() ? (
                                <div className="bg-marine-surface mt-2 rounded-xl p-3 text-xs">
                                    <p className="text-marine-navy text-base font-bold">{configuration.boatName.text}</p>
                                    <p className="mt-1 text-slate-600">
                                        Font: {configuration.boatName.fontFamily} • Weight {configuration.boatName.fontWeight} •{' '}
                                        {configuration.boatName.fontSize}px • <span className="capitalize">{configuration.boatName.side}</span>{' '}
                                        side(s)
                                    </p>
                                </div>
                            ) : (
                                <p className="mt-2 text-xs text-slate-500">No custom boat name specified.</p>
                            )}
                        </div>

                        <div className="border-t border-slate-100 pt-4">
                            <h3 className="flex items-center gap-2 text-xs font-semibold text-slate-600 uppercase">
                                <Sticker className="text-marine-teal size-3.5" />
                                Stickers ({configuration.stickers.length})
                            </h3>
                            {configuration.stickers.length === 0 ? (
                                <p className="mt-1.5 text-xs text-slate-500">No stickers added.</p>
                            ) : (
                                <ul className="mt-2 space-y-1.5 text-xs text-slate-700">
                                    {configuration.stickers.map((stk) => {
                                        const item = getStickerById(stk.stickerId);
                                        return (
                                            <li key={stk.id} className="bg-marine-surface flex items-center justify-between rounded-lg px-3 py-1.5">
                                                <span className="font-medium">{item?.name ?? stk.stickerId}</span>
                                                <span className="text-slate-500 capitalize">
                                                    {stk.side} • {stk.size}% • {stk.color}
                                                </span>
                                            </li>
                                        );
                                    })}
                                </ul>
                            )}
                        </div>

                        <div className="border-t border-slate-100 pt-4">
                            <h3 className="text-xs font-semibold text-slate-600 uppercase">Uploaded Custom Logo</h3>
                            {configuration.customLogo ? (
                                <div className="bg-marine-surface mt-2 flex items-center gap-3 rounded-xl p-3">
                                    {logoPreviewUrl && (
                                        <img
                                            src={logoPreviewUrl}
                                            alt={configuration.customLogo.fileName}
                                            className="size-12 rounded border border-slate-200 bg-white object-contain p-1"
                                        />
                                    )}
                                    <div className="text-xs">
                                        <p className="text-marine-navy font-semibold">{configuration.customLogo.fileName}</p>
                                        <p className="text-slate-500 capitalize">
                                            {configuration.customLogo.side} • Size {configuration.customLogo.size}% •{' '}
                                            {configuration.customLogo.rotation}°
                                        </p>
                                    </div>
                                </div>
                            ) : (
                                <p className="mt-1.5 text-xs text-slate-500">No custom logo uploaded.</p>
                            )}
                        </div>
                    </div>
                </section>

                {/* Customer Information & Request Submission Form */}
                <section
                    ref={formSectionRef}
                    aria-label="Customer information and request submission"
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
                >
                    <div className="mb-6 max-w-2xl space-y-1">
                        <span className="text-marine-teal text-xs font-semibold tracking-wider uppercase">Submit to Boatyard Team</span>
                        <h2 className="text-marine-navy text-xl font-bold sm:text-2xl">Customer Contact Information</h2>
                        <p className="text-sm text-slate-600">
                            Enter your contact details to submit this customized boat configuration. No account registration is required.
                        </p>
                    </div>

                    {submitError && (
                        <div
                            role="alert"
                            className="mb-6 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"
                        >
                            <AlertCircle className="mt-0.5 size-4 shrink-0" />
                            <span>{submitError}</span>
                        </div>
                    )}

                    <form onSubmit={handleSubmitRequest} className="space-y-5">
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="customer-full-name">
                                    Full Name <span className="text-rose-600">*</span>
                                </Label>
                                <Input
                                    id="customer-full-name"
                                    type="text"
                                    required
                                    value={fullName}
                                    onChange={(e) => setFullName(e.target.value)}
                                    placeholder="e.g. Kamal Perera"
                                    aria-invalid={Boolean(fieldErrors['customer.full_name'])}
                                />
                                {fieldErrors['customer.full_name'] && <p className="text-xs text-rose-600">{fieldErrors['customer.full_name']}</p>}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="customer-phone">
                                    Phone Number <span className="text-rose-600">*</span>
                                </Label>
                                <Input
                                    id="customer-phone"
                                    type="tel"
                                    required
                                    value={phoneNumber}
                                    onChange={(e) => setPhoneNumber(e.target.value)}
                                    placeholder="e.g. +94 77 123 4567"
                                    aria-invalid={Boolean(fieldErrors['customer.phone_number'])}
                                />
                                {fieldErrors['customer.phone_number'] && (
                                    <p className="text-xs text-rose-600">{fieldErrors['customer.phone_number']}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="customer-email">Email Address (Optional)</Label>
                                <Input
                                    id="customer-email"
                                    type="email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    placeholder="e.g. name@example.com"
                                    aria-invalid={Boolean(fieldErrors['customer.email'])}
                                />
                                {fieldErrors['customer.email'] && <p className="text-xs text-rose-600">{fieldErrors['customer.email']}</p>}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="customer-address">Address / Harbor Location (Optional)</Label>
                                <Input
                                    id="customer-address"
                                    type="text"
                                    value={address}
                                    onChange={(e) => setAddress(e.target.value)}
                                    placeholder="e.g. Negombo / Chilaw / Galle"
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="additional-requirements">Additional Requirements / Notes (Optional)</Label>
                            <textarea
                                id="additional-requirements"
                                rows={3}
                                maxLength={2000}
                                value={additionalRequirements}
                                onChange={(e) => setAdditionalRequirements(e.target.value)}
                                placeholder="Any special seating, fish-hold, engine transom, or hull stripe requests..."
                                className="focus:border-marine-teal focus:ring-marine-teal/20 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs focus:ring-2 focus:outline-none"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <div className="bg-marine-surface flex items-start gap-2.5 rounded-xl border border-slate-200 p-3.5">
                                <Checkbox
                                    id="confirm-customization"
                                    checked={confirmed}
                                    onCheckedChange={(checked) => setConfirmed(checked === true)}
                                    className="mt-0.5"
                                />
                                <Label htmlFor="confirm-customization" className="cursor-pointer text-xs leading-relaxed font-medium text-slate-700">
                                    I confirm that the selected boat model, colours, pattern, boat name, stickers, and uploaded logo details are
                                    accurate for review by the BoatCraft administration team.
                                </Label>
                            </div>
                            {fieldErrors.confirmed && <p className="text-xs text-rose-600">{fieldErrors.confirmed}</p>}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                            <Link
                                href={editHref}
                                className="text-marine-ocean hover:text-marine-navy inline-flex items-center gap-1.5 text-sm font-medium"
                            >
                                <ArrowLeft className="size-4" />
                                Back to 3D Editor
                            </Link>

                            <Button
                                type="submit"
                                disabled={isSubmitting}
                                className="bg-marine-accent gap-2 px-6 py-3 text-sm font-semibold text-slate-950 shadow-md hover:bg-amber-400"
                            >
                                {isSubmitting ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                                {isSubmitting ? 'Submitting Request...' : 'Submit Customization Request'}
                            </Button>
                        </div>
                    </form>
                </section>
            </div>
        </CustomerLayout>
    );
}
