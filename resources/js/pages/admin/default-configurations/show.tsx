import { PageHeader } from '@/components/admin/PageHeader';
import { BoatNameSection } from '@/components/configurator/BoatNameSection';
import { DesignPatternSection } from '@/components/configurator/DesignPatternSection';
import { StickersSection } from '@/components/configurator/StickersSection';
import { SwatchColorControl } from '@/components/configurator/SwatchColorControl';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { DEFAULT_BOAT_NAME_CONFIG } from '@/config/design-patterns';
import { DEFAULT_FISHING_BOAT_COLORS, FISHING_BOAT_PARTS } from '@/config/fishing-boat-config';
import AdminLayout from '@/layouts/admin-layout';
import { AdminBoatPartAssetOption } from '@/types/admin';
import {
    type BoatNameConfig,
    type BoatPartColors,
    type BoatPartKey,
    type CameraViewPreset,
    type DesignPatternId,
    type PlacedStickerConfig,
    type StickerCatalogItem,
} from '@/types/configurator';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Camera, ExternalLink, Loader2, RotateCcw, Save, Sliders } from 'lucide-react';
import { FormEvent, lazy, Suspense, useState } from 'react';

const LazyBoatCanvasViewer = lazy(() => import('@/components/configurator/BoatCanvasViewer').then((mod) => ({ default: mod.BoatCanvasViewer })));

interface DefaultConfigurationPayload {
    default_camera_view: CameraViewPreset;
    configuration: {
        schemaVersion?: number;
        boatModelSlug?: string;
        modelVersion?: string;
        colors?: BoatPartColors;
        designPattern?: {
            patternId?: DesignPatternId;
            primaryColor?: string;
            secondaryColor?: string;
            accentColor?: string;
        };
        boatName?: BoatNameConfig;
        stickers?: PlacedStickerConfig[];
    };
    is_customized: boolean;
    updated_at: string | null;
}

interface AdminDefaultConfigurationShowProps {
    assetOptions: AdminBoatPartAssetOption[];
    selectedAsset: {
        id: number;
        boatModelId: number;
        boatModelName: string;
        boatModelSlug: string;
        boatModelNumber: string;
        assetVersion: string;
        glbUrl: string | null;
    } | null;
    defaultConfig: DefaultConfigurationPayload | null;
}

export default function AdminDefaultConfigurationShow({ assetOptions, selectedAsset, defaultConfig }: AdminDefaultConfigurationShowProps) {
    const initialColors: BoatPartColors = {
        ...DEFAULT_FISHING_BOAT_COLORS,
        ...(defaultConfig?.configuration?.colors ?? {}),
    };
    const initialPattern: DesignPatternId = defaultConfig?.configuration?.designPattern?.patternId ?? 'classic_stripe';
    const initialBoatName: BoatNameConfig = {
        ...DEFAULT_BOAT_NAME_CONFIG,
        ...(defaultConfig?.configuration?.boatName ?? {}),
    };
    const initialStickers: PlacedStickerConfig[] = defaultConfig?.configuration?.stickers ?? [];
    const initialCamera: CameraViewPreset = defaultConfig?.default_camera_view ?? 'perspective';

    const [colors, setColors] = useState<BoatPartColors>(initialColors);
    const [patternId, setPatternId] = useState<DesignPatternId>(initialPattern);
    const [boatName, setBoatName] = useState<BoatNameConfig>(initialBoatName);
    const [stickers, setStickers] = useState<PlacedStickerConfig[]>(initialStickers);
    const [defaultCamera, setDefaultCamera] = useState<CameraViewPreset>(initialCamera);
    const [activePart, setActivePart] = useState<BoatPartKey>('Hull_Main');
    const [activeTab, setActiveTab] = useState<'colours' | 'pattern' | 'name' | 'stickers'>('colours');
    const [saving, setSaving] = useState(false);

    const handleColorChange = (partKey: BoatPartKey, hex: string) => {
        setColors((prev) => ({ ...prev, [partKey]: hex }));
    };

    const handleAddSticker = (item: StickerCatalogItem): string => {
        const id = `default-st-${Date.now()}`;
        setStickers((prev) => [
            ...prev,
            {
                id,
                stickerId: item.id,
                color: '#FFFFFF',
                positionX: 50,
                positionY: 50,
                size: 28,
                rotation: 0,
                side: 'both',
            },
        ]);
        return id;
    };

    const handleResetToSaved = () => {
        setColors(initialColors);
        setPatternId(initialPattern);
        setBoatName(initialBoatName);
        setStickers(initialStickers);
        setDefaultCamera(initialCamera);
    };

    const handleSave = (e: FormEvent) => {
        e.preventDefault();
        if (!selectedAsset) return;

        const payloadConfig = {
            schemaVersion: 2,
            boatModelSlug: selectedAsset.boatModelSlug,
            modelVersion: selectedAsset.assetVersion,
            colors: { ...colors },
            designPattern: {
                patternId,
                primaryColor: colors.Design_01,
                secondaryColor: colors.Design_02,
                accentColor: colors.Design_03,
            },
            boatName: { ...boatName },
            stickers: stickers.map((s) => ({ ...s })),
            customLogo: null,
        };

        router.put(
            `/admin/default-configurations/${selectedAsset.id}`,
            JSON.parse(
                JSON.stringify({
                    default_camera_view: defaultCamera,
                    configuration: payloadConfig,
                }),
            ),
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
            },
        );
    };

    return (
        <AdminLayout
            title="Default Boat Configuration"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Boat Models', href: '/admin/boat-models' },
                { title: 'Default Configuration', href: '/admin/default-configurations' },
            ]}
        >
            <Head title="Default Boat Configuration — BoatCraft Admin" />

            <div className="space-y-5">
                <PageHeader
                    title={
                        selectedAsset
                            ? `Default Configuration: ${selectedAsset.boatModelName} (v${selectedAsset.assetVersion})`
                            : 'Default Boat Configuration'
                    }
                    description="Configure starting hull colours, design pattern, name placement, stickers, and camera view for new customer sessions."
                    actions={
                        selectedAsset && (
                            <div className="flex flex-wrap items-center gap-2">
                                <Link
                                    href={`/admin/boat-models/${selectedAsset.boatModelId}`}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                >
                                    <ArrowLeft className="h-3.5 w-3.5" />
                                    Back to Boat Model
                                </Link>
                                <a
                                    href={`/boats/${selectedAsset.boatModelSlug}/customize`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#126B9A] hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300"
                                >
                                    <ExternalLink className="h-3.5 w-3.5" />
                                    Preview Customer Configurator
                                </a>
                            </div>
                        )
                    }
                />

                {/* Asset Selector */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    <div className="min-w-[260px] flex-1 space-y-1">
                        <Label htmlFor="def-asset-select" className="text-xs">
                            3D Boat Asset Version
                        </Label>
                        <select
                            id="def-asset-select"
                            value={selectedAsset?.id ?? ''}
                            onChange={(e) => router.get(`/admin/default-configurations/${e.target.value}`)}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            {assetOptions.map((opt) => (
                                <option key={opt.id} value={opt.id}>
                                    {opt.boatModelName} ({opt.boatModelNumber}) — v{opt.assetVersion} {opt.isActive ? '[Active]' : ''}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-1">
                        <Label htmlFor="def-camera" className="flex items-center gap-1 text-xs">
                            <Camera className="h-3.5 w-3.5 text-[#0891B2]" /> Default Camera View
                        </Label>
                        <select
                            id="def-camera"
                            value={defaultCamera}
                            onChange={(e) => setDefaultCamera(e.target.value as CameraViewPreset)}
                            className="h-9 rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="perspective">Perspective</option>
                            <option value="front">Front</option>
                            <option value="back">Rear</option>
                            <option value="left">Left</option>
                            <option value="right">Right</option>
                            <option value="top">Top</option>
                        </select>
                    </div>
                </div>

                {selectedAsset && (
                    <div className="grid gap-6 lg:grid-cols-12">
                        {/* Interactive 3D Preview */}
                        <div className="h-[480px] overflow-hidden rounded-xl border border-slate-200 bg-slate-950 lg:col-span-7 dark:border-slate-800">
                            {selectedAsset.glbUrl ? (
                                <Suspense
                                    fallback={
                                        <div className="flex h-full items-center justify-center text-white">
                                            <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
                                        </div>
                                    }
                                >
                                    <LazyBoatCanvasViewer
                                        modelUrl={selectedAsset.glbUrl}
                                        modelName={selectedAsset.boatModelName}
                                        colors={colors}
                                        patternId={patternId}
                                        boatName={boatName}
                                        stickers={stickers}
                                        customLogo={null}
                                        customLogoImage={null}
                                        activePart={activePart}
                                        onSelectPart={setActivePart}
                                    />
                                </Suspense>
                            ) : (
                                <div className="flex h-full items-center justify-center text-xs text-slate-400">No GLB asset path available.</div>
                            )}
                        </div>

                        {/* Configuration Controls */}
                        <form
                            onSubmit={handleSave}
                            className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900"
                        >
                            <div className="mb-4 flex items-center gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
                                {(
                                    [
                                        { id: 'colours', label: 'Colours' },
                                        { id: 'pattern', label: 'Pattern' },
                                        { id: 'name', label: 'Boat Name' },
                                        { id: 'stickers', label: 'Stickers' },
                                    ] as const
                                ).map((tab) => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                            activeTab === tab.id
                                                ? 'bg-[#092D40] text-white dark:bg-[#0891B2]'
                                                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            <div className="max-h-[360px] flex-1 space-y-4 overflow-y-auto pr-1">
                                {activeTab === 'colours' &&
                                    FISHING_BOAT_PARTS.filter((p) => p.category === 'structure').map((part) => (
                                        <div
                                            key={part.key}
                                            className={`rounded-lg border p-3 ${
                                                activePart === part.key ? 'border-[#0891B2]' : 'border-slate-200 dark:border-slate-800'
                                            }`}
                                        >
                                            <SwatchColorControl
                                                label={part.label}
                                                value={colors[part.key]}
                                                onChange={(hex) => handleColorChange(part.key, hex)}
                                            />
                                        </div>
                                    ))}

                                {activeTab === 'pattern' && (
                                    <DesignPatternSection
                                        patternId={patternId}
                                        colors={colors}
                                        onSelectPattern={setPatternId}
                                        onChangePatternColor={handleColorChange}
                                    />
                                )}

                                {activeTab === 'name' && (
                                    <BoatNameSection value={boatName} onChange={(updater) => setBoatName((prev) => updater(prev))} />
                                )}

                                {activeTab === 'stickers' && (
                                    <StickersSection
                                        stickers={stickers}
                                        onAddSticker={handleAddSticker}
                                        onUpdateSticker={(id, updater) => setStickers((prev) => prev.map((s) => (s.id === id ? updater(s) : s)))}
                                        onRemoveSticker={(id) => setStickers((prev) => prev.filter((s) => s.id !== id))}
                                    />
                                )}
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                                <Button type="button" size="sm" variant="outline" onClick={handleResetToSaved}>
                                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                    Reset to Saved
                                </Button>
                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={saving}
                                    className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                                >
                                    <Save className="mr-1.5 h-3.5 w-3.5" />
                                    {saving ? 'Saving...' : 'Save Default Configuration'}
                                </Button>
                            </div>
                        </form>
                    </div>
                )}

                {!selectedAsset && (
                    <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                        <Sliders className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                        Upload a 3D GLB asset under Boat Management → 3D Models before configuring defaults.
                    </div>
                )}
            </div>
        </AdminLayout>
    );
}
