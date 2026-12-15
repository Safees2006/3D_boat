import { BoatNameSection } from '@/components/configurator/BoatNameSection';
import { CustomLogoSection } from '@/components/configurator/CustomLogoSection';
import { DesignPatternSection } from '@/components/configurator/DesignPatternSection';
import { StickersSection } from '@/components/configurator/StickersSection';
import { SwatchColorControl } from '@/components/configurator/SwatchColorControl';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { FISHING_BOAT_PARTS } from '@/config/fishing-boat-config';
import {
    type BoatConfigurationPayload,
    type BoatCustomizationState,
    type BoatModelMetadata,
    type BoatNameConfig,
    type BoatPartKey,
    type ConfiguratorSectionId,
    type CustomLogoConfig,
    type DesignPatternId,
    type LogoPreviewAsset,
    type PlacedStickerConfig,
    type StickerCatalogItem,
} from '@/types/configurator';
import {
    Anchor,
    Bookmark,
    CheckCircle2,
    ChevronDown,
    ClipboardCheck,
    ImagePlus,
    Layers,
    Loader2,
    Paintbrush,
    Redo2,
    RotateCcw,
    Ruler,
    Sticker,
    Type,
    Undo2,
} from 'lucide-react';
import { useState } from 'react';

interface ColorCustomizationPanelProps {
    boatModel: BoatModelMetadata;
    state: BoatCustomizationState;
    activeSection: ConfiguratorSectionId;
    activePart: BoatPartKey;
    logoPreview: LogoPreviewAsset | null;
    canUndo: boolean;
    canRedo: boolean;
    hasCustomChanges: boolean;
    canResetCurrentSection: boolean;
    configurationPayload: BoatConfigurationPayload;
    onChangeSection: (section: ConfiguratorSectionId) => void;
    onSelectPart: (partKey: BoatPartKey) => void;
    onChangePartColor: (partKey: BoatPartKey, hex: string) => void;
    onSelectPattern: (patternId: DesignPatternId) => void;
    onChangeBoatName: (updater: (prev: BoatNameConfig) => BoatNameConfig, mergeKey?: string) => void;
    onAddSticker: (item: StickerCatalogItem & { imageUrl?: string | null; defaultScale?: number; defaultRotation?: number }) => string;
    onUpdateSticker: (id: string, updater: (prev: PlacedStickerConfig) => PlacedStickerConfig, mergeKey?: string) => void;
    onRemoveSticker: (id: string) => void;
    onUploadLogo: (config: CustomLogoConfig, previewAsset: LogoPreviewAsset) => void;
    onUpdateLogo: (updater: (prev: CustomLogoConfig) => CustomLogoConfig, mergeKey?: string) => void;
    onRemoveLogo: () => void;
    onUndo: () => void;
    onRedo: () => void;
    onResetCurrentSection: () => void;
    onResetAll: () => void;
    onSaveDesign: () => void;
    isSavingDesign: boolean;
    saveFeedback: { type: 'success' | 'error'; message: string } | null;
    onOpenReview: () => void;
}

const SECTION_TABS: readonly {
    id: ConfiguratorSectionId;
    label: string;
    icon: typeof Paintbrush;
}[] = [
    { id: 'colours', label: 'Boat Colours', icon: Paintbrush },
    { id: 'patterns', label: 'Design Patterns', icon: Layers },
    { id: 'boat_name', label: 'Boat Name', icon: Type },
    { id: 'stickers', label: 'Stickers', icon: Sticker },
    { id: 'logo', label: 'Custom Logo', icon: ImagePlus },
];

export function ColorCustomizationPanel({
    boatModel,
    state,
    activeSection,
    activePart,
    logoPreview,
    canUndo,
    canRedo,
    hasCustomChanges,
    canResetCurrentSection,
    configurationPayload,
    onChangeSection,
    onSelectPart,
    onChangePartColor,
    onSelectPattern,
    onChangeBoatName,
    onAddSticker,
    onUpdateSticker,
    onRemoveSticker,
    onUploadLogo,
    onUpdateLogo,
    onRemoveLogo,
    onUndo,
    onRedo,
    onResetCurrentSection,
    onResetAll,
    onSaveDesign,
    isSavingDesign,
    saveFeedback,
    onOpenReview,
}: ColorCustomizationPanelProps) {
    const [showPayloadPreview, setShowPayloadPreview] = useState(false);

    const visibleTabs = SECTION_TABS.filter((tab) => {
        if (tab.id === 'patterns' && boatModel.features?.design_patterns === false) {
            return false;
        }
        if (tab.id === 'boat_name' && boatModel.features?.boat_name === false) {
            return false;
        }
        if (tab.id === 'stickers' && boatModel.features?.stickers === false) {
            return false;
        }
        if (tab.id === 'logo' && boatModel.features?.custom_logo === false) {
            return false;
        }
        return true;
    });

    const structureParts =
        boatModel.parts && boatModel.parts.length > 0
            ? boatModel.parts
                  .filter((part) => part.category === 'structure' && part.isCustomizable !== false)
                  .map((part) => {
                      const fallbackMeta = FISHING_BOAT_PARTS.find((p) => p.key === part.key);
                      return {
                          key: part.key,
                          label: part.label || fallbackMeta?.label || part.key,
                          description: fallbackMeta?.description ?? 'Customizable marine hull zone',
                          allowCustomHex: part.allowCustomHex,
                          allowedColors: part.allowedColors,
                      };
                  })
            : FISHING_BOAT_PARTS.filter((part) => part.category === 'structure').map((part) => ({
                  key: part.key,
                  label: part.label,
                  description: part.description,
                  allowCustomHex: true,
                  allowedColors: undefined,
              }));
    const selectedStructurePart = structureParts.find((part) => part.key === activePart) ?? structureParts[0];

    return (
        <aside className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
            {/* Panel Header */}
            <div className="border-b border-slate-200/80 bg-gradient-to-r from-sky-50 via-cyan-50/60 to-white px-4 py-3.5 sm:px-5 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900">
                <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <Badge variant="secondary" className="bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300">
                                <Anchor className="mr-1 size-3" />
                                {boatModel.category}
                            </Badge>
                            {boatModel.modelNumber && (
                                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                    {boatModel.modelNumber}
                                </span>
                            )}
                        </div>
                        <h2 className="truncate text-base font-semibold tracking-tight text-slate-900 dark:text-white">{boatModel.name}</h2>
                        <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <Ruler className="size-3.5 text-sky-600 dark:text-sky-400" />
                            <span>
                                {boatModel.dimensions.lengthMeters.toFixed(2)}m LOA × {boatModel.dimensions.beamMeters.toFixed(2)}m Beam
                            </span>
                        </p>
                    </div>
                </div>

                {/* History & Reset Controls */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onUndo}
                            disabled={!canUndo}
                            title="Undo (Ctrl+Z)"
                            className="h-8 gap-1 px-2.5 text-xs"
                        >
                            <Undo2 className="size-3.5" />
                            Undo
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onRedo}
                            disabled={!canRedo}
                            title="Redo (Ctrl+Y)"
                            className="h-8 gap-1 px-2.5 text-xs"
                        >
                            <Redo2 className="size-3.5" />
                            Redo
                        </Button>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={onResetCurrentSection}
                            disabled={!canResetCurrentSection}
                            className="h-8 px-2 text-xs text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                        >
                            Reset Section
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={onResetAll}
                            disabled={!hasCustomChanges}
                            className="h-8 gap-1 border-slate-300 px-2.5 text-xs dark:border-slate-700"
                        >
                            <RotateCcw className="size-3" />
                            Reset All
                        </Button>
                    </div>
                </div>
            </div>

            {/* Section Navigation Tabs */}
            <nav
                aria-label="Customization sections"
                className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-slate-50/80 px-3 py-2 dark:border-slate-800 dark:bg-slate-950/60"
            >
                {visibleTabs.map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeSection === tab.id;
                    const stickerCount = tab.id === 'stickers' ? state.stickers.length : 0;
                    const hasLogoDot = tab.id === 'logo' && Boolean(state.customLogo);
                    const hasNameDot = tab.id === 'boat_name' && state.boatName.text.trim().length > 0;

                    return (
                        <button
                            key={tab.id}
                            type="button"
                            onClick={() => onChangeSection(tab.id)}
                            aria-pressed={isActive}
                            className={`relative inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                                isActive
                                    ? 'bg-sky-600 text-white shadow-xs'
                                    : 'text-slate-600 hover:bg-white hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'
                            }`}
                        >
                            <Icon className="size-3.5" />
                            <span>{tab.label}</span>
                            {stickerCount > 0 && (
                                <span
                                    className={`py-0.2 rounded-full px-1.5 text-[10px] font-semibold ${
                                        isActive ? 'bg-white/20 text-white' : 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300'
                                    }`}
                                >
                                    {stickerCount}
                                </span>
                            )}
                            {(hasLogoDot || hasNameDot) && <span className={`size-1.5 rounded-full ${isActive ? 'bg-white' : 'bg-cyan-500'}`} />}
                        </button>
                    );
                })}
            </nav>

            {/* Scrollable Active Section Body */}
            <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
                {activeSection === 'colours' && (
                    <div className="space-y-4">
                        {selectedStructurePart ? (
                            <section
                                aria-label="Selected boat part colour controls"
                                className="space-y-3 rounded-xl border border-sky-200/80 bg-sky-50/40 p-4 dark:border-sky-900/60 dark:bg-sky-950/20"
                            >
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{selectedStructurePart.label}</h3>
                                    <p className="text-xs text-slate-600 dark:text-slate-400">{selectedStructurePart.description}</p>
                                </div>

                                <SwatchColorControl
                                    label="Marine Gelcoat &amp; Finish"
                                    value={state.colors[selectedStructurePart.key]}
                                    swatches={selectedStructurePart.allowedColors}
                                    allowCustomHex={selectedStructurePart.allowCustomHex}
                                    onChange={(hex) => onChangePartColor(selectedStructurePart.key, hex)}
                                />
                            </section>
                        ) : (
                            <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">
                                No customizable hull structure parts configured for this boat model.
                            </p>
                        )}

                        <section className="space-y-2.5" aria-label="Hull and structure parts">
                            <div className="flex items-center justify-between">
                                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">Boat Body Parts</h3>
                                <span className="text-[11px] text-slate-400">{structureParts.length} parts</span>
                            </div>

                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                                {structureParts.map((part) => {
                                    const isSelected = part.key === selectedStructurePart.key;
                                    const partHex = state.colors[part.key];

                                    return (
                                        <button
                                            key={part.key}
                                            type="button"
                                            onClick={() => onSelectPart(part.key)}
                                            aria-pressed={isSelected}
                                            className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                                                isSelected
                                                    ? 'border-sky-500 bg-sky-50/70 shadow-xs ring-1 ring-sky-500/40 dark:border-sky-500 dark:bg-sky-950/40'
                                                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/60'
                                            }`}
                                        >
                                            <span
                                                className="size-5 shrink-0 rounded-md border border-slate-300 shadow-xs dark:border-slate-600"
                                                style={{
                                                    backgroundColor: partHex,
                                                }}
                                            />
                                            <div className="min-w-0">
                                                <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">{part.label}</p>
                                                <p className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{partHex}</p>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </section>
                    </div>
                )}

                {activeSection === 'patterns' && (
                    <DesignPatternSection
                        patternId={state.patternId}
                        colors={state.colors}
                        supportedPatterns={boatModel.supportedPatterns}
                        dynamicPatterns={boatModel.designPatterns}
                        dynamicParts={boatModel.parts}
                        onSelectPattern={onSelectPattern}
                        onChangePatternColor={onChangePartColor}
                    />
                )}

                {activeSection === 'boat_name' && <BoatNameSection value={state.boatName} onChange={onChangeBoatName} />}

                {activeSection === 'stickers' && (
                    <StickersSection
                        stickers={state.stickers}
                        dynamicStickers={boatModel.stickers}
                        onAddSticker={onAddSticker}
                        onUpdateSticker={onUpdateSticker}
                        onRemoveSticker={onRemoveSticker}
                    />
                )}

                {activeSection === 'logo' && (
                    <CustomLogoSection
                        logo={state.customLogo}
                        logoPreview={logoPreview}
                        onUploadLogo={onUploadLogo}
                        onUpdateLogo={onUpdateLogo}
                        onRemoveLogo={onRemoveLogo}
                    />
                )}

                <Separator />

                {/* Structured Configuration State (API-ready preview) */}
                <section className="rounded-xl border border-slate-200 bg-slate-50/70 dark:border-slate-800 dark:bg-slate-950/50">
                    <button
                        type="button"
                        onClick={() => setShowPayloadPreview((prev) => !prev)}
                        aria-expanded={showPayloadPreview}
                        className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 transition hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
                    >
                        <span>Configuration Data (API-Ready State)</span>
                        <ChevronDown className={`size-4 transition-transform ${showPayloadPreview ? 'rotate-180' : ''}`} />
                    </button>
                    {showPayloadPreview && (
                        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
                            <pre className="max-h-56 overflow-auto rounded-lg bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-cyan-300">
                                {JSON.stringify(configurationPayload, null, 2)}
                            </pre>
                        </div>
                    )}
                </section>
            </div>

            {/* Panel Footer: Save Design & Review Customization */}
            <div className="space-y-2 border-t border-slate-200 bg-slate-50/90 px-4 py-3 sm:px-5 dark:border-slate-800 dark:bg-slate-950/80">
                {saveFeedback && (
                    <div
                        role={saveFeedback.type === 'error' ? 'alert' : 'status'}
                        className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ${
                            saveFeedback.type === 'success'
                                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                : 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                        }`}
                    >
                        {saveFeedback.type === 'success' && <CheckCircle2 className="size-3.5 shrink-0" />}
                        <span>{saveFeedback.message}</span>
                    </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={onSaveDesign}
                        disabled={isSavingDesign}
                        className="gap-1.5 border-slate-300 text-xs font-semibold dark:border-slate-700"
                    >
                        {isSavingDesign ? <Loader2 className="size-3.5 animate-spin" /> : <Bookmark className="size-3.5" />}
                        {isSavingDesign ? 'Saving...' : 'Save Design'}
                    </Button>
                    <Button
                        type="button"
                        onClick={onOpenReview}
                        className="bg-marine-accent gap-1.5 text-xs font-semibold text-slate-950 shadow-sm hover:bg-amber-400"
                    >
                        <ClipboardCheck className="size-3.5" />
                        Review &amp; Submit
                    </Button>
                </div>
            </div>
        </aside>
    );
}
