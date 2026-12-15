import { RangeControl } from '@/components/configurator/RangeControl';
import { SideSelectorControl } from '@/components/configurator/SideSelectorControl';
import { SwatchColorControl } from '@/components/configurator/SwatchColorControl';
import { getStickerById, STICKER_CATALOG, STICKER_CATEGORIES } from '@/config/sticker-catalog';
import { type DynamicStickerOption, type PlacedStickerConfig, type StickerCatalogItem, type StickerCategoryId } from '@/types/configurator';
import { Plus, Sticker, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

interface StickersSectionProps {
    stickers: readonly PlacedStickerConfig[];
    dynamicStickers?: readonly DynamicStickerOption[];
    onAddSticker: (item: StickerCatalogItem & { imageUrl?: string | null; defaultScale?: number; defaultRotation?: number }) => string;
    onUpdateSticker: (id: string, updater: (prev: PlacedStickerConfig) => PlacedStickerConfig, mergeKey?: string) => void;
    onRemoveSticker: (id: string) => void;
}

type ResolvedStickerItem = StickerCatalogItem & {
    imageUrl?: string | null;
    defaultScale?: number;
    defaultRotation?: number;
    categoryLabel?: string;
};

function normalizeCategoryKey(rawCategory: string): StickerCategoryId {
    const normalized = rawCategory.trim().toLowerCase();
    if (normalized === 'fish') return 'fish';
    if (normalized === 'shark') return 'shark';
    if (normalized === 'dolphin') return 'dolphin';
    if (normalized === 'anchor') return 'anchor';
    if (normalized.includes('marine')) return 'marine_symbols';
    return 'decorative';
}

export function StickersSection({ stickers, dynamicStickers, onAddSticker, onUpdateSticker, onRemoveSticker }: StickersSectionProps) {
    const [activeCategory, setActiveCategory] = useState<StickerCategoryId | 'all'>('all');
    const [selectedStickerInstanceId, setSelectedStickerInstanceId] = useState<string | null>(stickers[0]?.id ?? null);

    const resolvedCatalog = useMemo<ResolvedStickerItem[]>(() => {
        if (!dynamicStickers || dynamicStickers.length === 0) {
            return STICKER_CATALOG.map((item) => ({ ...item }));
        }

        return dynamicStickers.map((dyn) => {
            const builtIn = getStickerById(dyn.code);
            return {
                id: dyn.code,
                category: normalizeCategoryKey(dyn.category),
                categoryLabel: dyn.category,
                name: dyn.name,
                viewBox: builtIn?.viewBox ?? '0 0 120 120',
                defaultColor: builtIn?.defaultColor ?? '#FFFFFF',
                svgMarkup: builtIn?.svgMarkup ?? '',
                imageUrl: dyn.image_url ?? null,
                defaultScale: dyn.default_scale,
                defaultRotation: dyn.default_rotation,
            };
        });
    }, [dynamicStickers]);

    useEffect(() => {
        if (stickers.length === 0) {
            setSelectedStickerInstanceId(null);
            return;
        }
        if (!selectedStickerInstanceId || !stickers.some((s) => s.id === selectedStickerInstanceId)) {
            setSelectedStickerInstanceId(stickers[stickers.length - 1].id);
        }
    }, [selectedStickerInstanceId, stickers]);

    const filteredCatalog = activeCategory === 'all' ? resolvedCatalog : resolvedCatalog.filter((item) => item.category === activeCategory);

    const activeSticker = stickers.find((s) => s.id === selectedStickerInstanceId) ?? null;

    const handleAdd = (item: ResolvedStickerItem) => {
        const createdId = onAddSticker(item);
        setSelectedStickerInstanceId(createdId);
    };

    return (
        <div className="space-y-4">
            {/* Category Filter */}
            <div className="space-y-2">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                    <Sticker className="size-3.5 text-sky-500" />
                    Sticker Library
                </h3>
                <div className="flex flex-wrap gap-1.5">
                    {STICKER_CATEGORIES.map((category) => {
                        const isActive = activeCategory === category.id;
                        return (
                            <button
                                key={category.id}
                                type="button"
                                onClick={() => setActiveCategory(category.id)}
                                aria-pressed={isActive}
                                className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                                    isActive
                                        ? 'bg-sky-600 text-white shadow-xs'
                                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                                }`}
                            >
                                {category.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Catalog Grid */}
            <div className="grid grid-cols-3 gap-2">
                {filteredCatalog.map((item) => (
                    <button
                        key={item.id}
                        type="button"
                        onClick={() => handleAdd(item)}
                        className="group flex flex-col items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-2 text-center transition hover:border-sky-400 hover:bg-sky-50/40 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-sky-500 dark:hover:bg-sky-950/30"
                    >
                        <div className="relative flex size-12 items-center justify-center rounded-lg bg-slate-900 p-1.5 text-white">
                            {item.imageUrl ? (
                                <img src={item.imageUrl} alt={item.name} className="size-full object-contain" />
                            ) : (
                                <svg
                                    viewBox={item.viewBox}
                                    className="size-full"
                                    style={{ color: item.defaultColor }}
                                    dangerouslySetInnerHTML={{
                                        __html: item.svgMarkup,
                                    }}
                                />
                            )}
                            <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-sky-500 text-white opacity-0 shadow-xs transition group-hover:opacity-100">
                                <Plus className="size-2.5" />
                            </span>
                        </div>
                        <span className="line-clamp-1 text-[11px] font-medium text-slate-700 dark:text-slate-200">{item.name}</span>
                    </button>
                ))}
            </div>

            {/* Placed Stickers List */}
            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Applied Stickers ({stickers.length})</h4>
                </div>

                {stickers.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-slate-300 p-3 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                        Click any marine sticker above to place it on the boat hull.
                    </p>
                ) : (
                    <div className="space-y-1.5">
                        {stickers.map((placed) => {
                            const catalogItem = getStickerById(placed.stickerId) ?? resolvedCatalog.find((r) => r.id === placed.stickerId);
                            const isSelected = placed.id === activeSticker?.id;

                            return (
                                <div
                                    key={placed.id}
                                    className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition ${
                                        isSelected
                                            ? 'border-sky-500 bg-sky-50/70 ring-1 ring-sky-500/30 dark:border-sky-500 dark:bg-sky-950/35'
                                            : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                                    }`}
                                >
                                    <button
                                        type="button"
                                        onClick={() => setSelectedStickerInstanceId(placed.id)}
                                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                                    >
                                        {(placed.imageUrl || catalogItem) && (
                                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 p-1">
                                                {placed.imageUrl ? (
                                                    <img
                                                        src={placed.imageUrl}
                                                        alt={catalogItem?.name ?? placed.stickerId}
                                                        className="size-full object-contain"
                                                    />
                                                ) : (
                                                    catalogItem && (
                                                        <svg
                                                            viewBox={catalogItem.viewBox}
                                                            className="size-full"
                                                            style={{
                                                                color: placed.color,
                                                            }}
                                                            dangerouslySetInnerHTML={{
                                                                __html: catalogItem.svgMarkup,
                                                            }}
                                                        />
                                                    )
                                                )}
                                            </span>
                                        )}
                                        <div className="min-w-0">
                                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                                {catalogItem?.name ?? placed.stickerId}
                                            </p>
                                            <p className="text-[11px] text-slate-500 capitalize dark:text-slate-400">
                                                {placed.side === 'both' ? 'Both sides' : `${placed.side} side`} • {placed.size}%
                                            </p>
                                        </div>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => onRemoveSticker(placed.id)}
                                        aria-label={`Remove ${catalogItem?.name ?? 'sticker'}`}
                                        className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                                    >
                                        <Trash2 className="size-3.5" />
                                    </button>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Active Sticker Transform Controls */}
            {activeSticker && (
                <div className="space-y-3 rounded-xl border border-sky-200/80 bg-sky-50/40 p-3.5 dark:border-sky-900/60 dark:bg-sky-950/20">
                    <SideSelectorControl
                        value={activeSticker.side}
                        onChange={(side) =>
                            onUpdateSticker(activeSticker.id, (prev) => ({
                                ...prev,
                                side,
                            }))
                        }
                    />

                    <div className="space-y-2.5">
                        <RangeControl
                            id="sticker-size"
                            label="Sticker Size"
                            valueDisplay={`${activeSticker.size}%`}
                            min={15}
                            max={95}
                            value={activeSticker.size}
                            onChange={(size) => onUpdateSticker(activeSticker.id, (prev) => ({ ...prev, size }), `sticker-size-${activeSticker.id}`)}
                        />
                        <RangeControl
                            id="sticker-x"
                            label="Horizontal Position"
                            valueDisplay={`${activeSticker.positionX}%`}
                            min={5}
                            max={95}
                            value={activeSticker.positionX}
                            onChange={(positionX) =>
                                onUpdateSticker(activeSticker.id, (prev) => ({ ...prev, positionX }), `sticker-x-${activeSticker.id}`)
                            }
                        />
                        <RangeControl
                            id="sticker-y"
                            label="Vertical Position"
                            valueDisplay={`${activeSticker.positionY}%`}
                            min={10}
                            max={90}
                            value={activeSticker.positionY}
                            onChange={(positionY) =>
                                onUpdateSticker(activeSticker.id, (prev) => ({ ...prev, positionY }), `sticker-y-${activeSticker.id}`)
                            }
                        />
                        <RangeControl
                            id="sticker-rot"
                            label="Rotation"
                            valueDisplay={`${activeSticker.rotation}°`}
                            min={-180}
                            max={180}
                            value={activeSticker.rotation}
                            onChange={(rotation) =>
                                onUpdateSticker(activeSticker.id, (prev) => ({ ...prev, rotation }), `sticker-rot-${activeSticker.id}`)
                            }
                        />
                    </div>

                    <SwatchColorControl
                        label="Sticker Colour"
                        value={activeSticker.color}
                        onChange={(color) =>
                            onUpdateSticker(activeSticker.id, (prev) => ({
                                ...prev,
                                color,
                            }))
                        }
                        compact
                    />
                </div>
            )}
        </div>
    );
}
