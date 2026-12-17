import { PageHeader } from '@/components/admin/PageHeader';
import { BoatNameSection } from '@/components/configurator/BoatNameSection';
import { DesignPatternSection } from '@/components/configurator/DesignPatternSection';
import { StickersSection } from '@/components/configurator/StickersSection';
import { SwatchColorControl } from '@/components/configurator/SwatchColorControl';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Selector } from '@astryxdesign/core/Selector';
import { Tab, TabList } from '@astryxdesign/core/TabList';
import { DEFAULT_BOAT_NAME_CONFIG } from '@/config/design-patterns';
import { DEFAULT_FISHING_BOAT_COLORS, FISHING_BOAT_PARTS } from '@/config/fishing-boat-config';
import AdminLayout from '@/layouts/admin-layout';
import { AdminBoatPartAssetOption, type AssetOrientation } from '@/types/admin';
import {
    type BoatNameConfig,
    type BoatPartColors,
    type BoatPartKey,
    type CameraViewPreset,
    type DesignPatternId,
    type DynamicBoatPartOption,
    type DynamicDesignPatternOption,
    type DynamicStickerOption,
    type PlacedStickerConfig,
    type StickerCatalogItem,
} from '@/types/configurator';
import { Head, router } from '@inertiajs/react';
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
        assetScale?: number;
        assetOrientation?: AssetOrientation;
        parts?: DynamicBoatPartOption[];
        designPatterns?: DynamicDesignPatternOption[];
        stickers?: DynamicStickerOption[];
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

    const handleAddSticker = (item: StickerCatalogItem & { imageUrl?: string | null; defaultScale?: number; defaultRotation?: number }): string => {
        const id = `default-st-${Date.now()}`;
        setStickers((prev) => [
            ...prev,
            {
                id,
                stickerId: item.id,
                imageUrl: item.imageUrl ?? null,
                color: item.defaultColor || '#FFFFFF',
                positionX: 50,
                positionY: 50,
                size: Math.min(95, Math.max(15, Math.round(46 * (item.defaultScale ?? 1)))),
                rotation: item.defaultRotation ?? 0,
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
                                <Button
                                    label="Back to Boat Model"
                                    size="sm"
                                    variant="secondary"
                                    icon={<ArrowLeft className="h-3.5 w-3.5" />}
                                    onClick={() => router.visit(`/admin/boat-models/${selectedAsset.boatModelId}`)}
                                />
                                <Button
                                    label="Preview Customer Configurator"
                                    href={`/boats/${selectedAsset.boatModelSlug}/customize`}
                                    target="_blank"
                                    rel="noreferrer"
                                    size="sm"
                                    variant="secondary"
                                    icon={<ExternalLink className="h-3.5 w-3.5" />}
                                />
                            </div>
                        )
                    }
                />

                {/* Asset Selector */}
                <Card padding={4} elevation="low">
                    <div className="flex flex-wrap items-end justify-between gap-3">
                        <div className="min-w-[260px] flex-1">
                            <Selector
                                label="3D Boat Asset Version"
                                hasSearch
                                value={selectedAsset ? String(selectedAsset.id) : ''}
                                onChange={(val) => {
                                    if (val) router.get(`/admin/default-configurations/${val}`);
                                }}
                                options={assetOptions.map((opt) => ({
                                    value: String(opt.id),
                                    label: `${opt.boatModelName} (${opt.boatModelNumber}) — v${opt.assetVersion}${opt.isActive ? ' [Active]' : ''}`,
                                }))}
                                width="100%"
                            />
                        </div>

                        <div className="w-44">
                            <Selector
                                label="Default Camera View"
                                startIcon={<Camera className="h-3.5 w-3.5 text-[#0891B2]" />}
                                value={defaultCamera}
                                onChange={(val) => {
                                    if (val) setDefaultCamera(val as CameraViewPreset);
                                }}
                                options={[
                                    { value: 'perspective', label: 'Perspective' },
                                    { value: 'front', label: 'Front' },
                                    { value: 'back', label: 'Rear' },
                                    { value: 'left', label: 'Left' },
                                    { value: 'right', label: 'Right' },
                                    { value: 'top', label: 'Top' },
                                ]}
                                width="100%"
                            />
                        </div>
                    </div>
                </Card>

                {selectedAsset && (
                    <div className="grid gap-6 lg:grid-cols-12">
                        {/* Interactive 3D Preview */}
                        <div className="h-[480px] w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-950 lg:col-span-7 dark:border-slate-800">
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
                                        parts={selectedAsset.parts}
                                        designPatterns={selectedAsset.designPatterns}
                                        assetScale={selectedAsset.assetScale}
                                        assetOrientation={selectedAsset.assetOrientation}
                                        initialPreset={defaultCamera}
                                        activePart={activePart}
                                        onSelectPart={setActivePart}
                                    />
                                </Suspense>
                            ) : (
                                <div className="flex h-full items-center justify-center text-xs text-slate-400">No GLB asset path available.</div>
                            )}
                        </div>

                        {/* Configuration Controls */}
                        <div className="min-w-0 w-full lg:col-span-5">
                            <Card width="100%" padding={5} elevation="low">
                                <form onSubmit={handleSave} className="flex flex-col">
                                    <div className="mb-4">
                                        <TabList
                                            value={activeTab}
                                            onChange={(val) => setActiveTab(val as 'colours' | 'pattern' | 'name' | 'stickers')}
                                            size="sm"
                                            hasDivider
                                            edge="bleed"
                                        >
                                            <Tab value="colours" label="Colours" />
                                            <Tab value="pattern" label="Pattern" />
                                            <Tab value="name" label="Boat Name" />
                                            <Tab value="stickers" label="Stickers" />
                                        </TabList>
                                    </div>

                            <div className="max-h-[360px] flex-1 space-y-4 overflow-y-auto pr-1">
                                {activeTab === 'colours' &&
                                    (selectedAsset.parts && selectedAsset.parts.length > 0
                                        ? selectedAsset.parts
                                              .filter((p) => p.category === 'structure' && p.isCustomizable !== false)
                                              .map((p) => ({
                                                  key: p.key,
                                                  label: p.label,
                                                  swatches: p.allowedColors,
                                                  allowCustomHex: p.allowCustomHex,
                                                  defaultColor: p.defaultColor,
                                              }))
                                        : FISHING_BOAT_PARTS.filter((p) => p.category === 'structure').map((p) => ({
                                              key: p.key,
                                              label: p.label,
                                              swatches: undefined,
                                              allowCustomHex: true,
                                              defaultColor: p.defaultColor,
                                          }))
                                    ).map((part) => (
                                        <div
                                            key={part.key}
                                            className={`rounded-lg border p-3 ${
                                                activePart === part.key ? 'border-[#0891B2]' : 'border-slate-200 dark:border-slate-800'
                                            }`}
                                        >
                                            <SwatchColorControl
                                                label={part.label}
                                                value={colors[part.key] ?? part.defaultColor}
                                                swatches={part.swatches}
                                                allowCustomHex={part.allowCustomHex}
                                                onChange={(hex) => handleColorChange(part.key, hex)}
                                            />
                                        </div>
                                    ))}

                                {activeTab === 'pattern' && (
                                    <DesignPatternSection
                                        patternId={patternId}
                                        colors={colors}
                                        dynamicPatterns={selectedAsset.designPatterns}
                                        dynamicParts={selectedAsset.parts}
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
                                        dynamicStickers={selectedAsset.stickers}
                                        onAddSticker={handleAddSticker}
                                        onUpdateSticker={(id, updater) => setStickers((prev) => prev.map((s) => (s.id === id ? updater(s) : s)))}
                                        onRemoveSticker={(id) => setStickers((prev) => prev.filter((s) => s.id !== id))}
                                    />
                                )}
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                                <Button
                                    label="Reset to Saved"
                                    size="sm"
                                    variant="secondary"
                                    icon={<RotateCcw className="h-3.5 w-3.5" />}
                                    onClick={handleResetToSaved}
                                />
                                <Button
                                    label={saving ? 'Saving...' : 'Save Default Configuration'}
                                    type="submit"
                                    size="sm"
                                    variant="primary"
                                    isLoading={saving}
                                    icon={<Save className="h-3.5 w-3.5" />}
                                />
                            </div>
                        </form>
                            </Card>
                        </div>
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
