import { type StickerCatalogItem, type StickerCategoryId } from '@/types/configurator';

export const STICKER_CATEGORIES: readonly {
    id: StickerCategoryId | 'all';
    label: string;
}[] = [
    { id: 'all', label: 'All' },
    { id: 'fish', label: 'Fish' },
    { id: 'shark', label: 'Shark' },
    { id: 'dolphin', label: 'Dolphin' },
    { id: 'anchor', label: 'Anchor' },
    { id: 'marine_symbols', label: 'Marine Symbols' },
    { id: 'decorative', label: 'Decorative' },
] as const;

export const STICKER_CATALOG: readonly StickerCatalogItem[] = [
    {
        id: 'fish-sailfish',
        category: 'fish',
        name: 'Sailfish Crest',
        viewBox: '0 0 120 120',
        defaultColor: '#FFFFFF',
        svgMarkup:
            '<path fill="currentColor" d="M16 74c18-16 38-24 62-22 8-14 14-24 18-30 2 12 1 22-4 32 8 4 15 9 20 15-8 3-17 4-25 3-12 14-31 20-55 18l-10 12 4-15-16-4 6-9Zm66-17a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"/><path fill="currentColor" opacity="0.65" d="M38 54c10-16 22-26 36-29-8 10-12 20-12 28-8 0-16 0-24 1Z"/>',
    },
    {
        id: 'fish-tuna',
        category: 'fish',
        name: 'Yellowfin Tuna',
        viewBox: '0 0 120 120',
        defaultColor: '#FACC15',
        svgMarkup:
            '<path fill="currentColor" d="M14 60c14-18 44-28 74-14 8-8 14-12 20-14-4 10-4 20 0 28-6-2-12-6-20-14-30 14-60 4-74-14Zm0 0 18-8-6 8 6 8-18-8Z"/><circle cx="88" cy="56" r="3.5" fill="#0F172A"/><path fill="currentColor" opacity="0.7" d="M48 36c6-10 12-16 18-18-2 8-1 15 3 20-7-2-14-2-21-2Zm2 46c6 8 11 13 17 15-2-7-1-13 2-17-6 2-13 2-19 2Z"/>',
    },
    {
        id: 'shark-great-white',
        category: 'shark',
        name: 'Great White',
        viewBox: '0 0 120 120',
        defaultColor: '#E2E8F0',
        svgMarkup:
            '<path fill="currentColor" d="M10 66c18-16 40-23 64-20l10-22c4 10 5 18 4 24 10 3 18 8 24 16-9 4-18 6-27 6l-10 14-5-13c-17 3-34 3-48-2L8 84l6-14-10-8 6 4Z"/><path fill="#0F172A" d="M88 57a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm-18 2h3v10h-3V59Zm-6 1h3v9h-3v-9Zm-6 1h3v8h-3v-8Z"/>',
    },
    {
        id: 'shark-fin',
        category: 'shark',
        name: 'Shark Fin Wave',
        viewBox: '0 0 120 120',
        defaultColor: '#06B6D4',
        svgMarkup:
            '<path fill="currentColor" d="M36 82c10-26 24-48 44-60-6 22-4 42 8 60-18-4-34-4-52 0Z"/><path fill="currentColor" opacity="0.75" d="M12 92c14-8 28-8 42 0s28 8 42 0c6-3 10-4 14-3v9c-14 6-28 6-42 0s-28-6-42 0c-5 2-10 3-14 2v-8Z"/>',
    },
    {
        id: 'dolphin-leap',
        category: 'dolphin',
        name: 'Leaping Dolphin',
        viewBox: '0 0 120 120',
        defaultColor: '#38BDF8',
        svgMarkup:
            '<path fill="currentColor" d="M20 84c6-28 28-48 58-50 6-9 12-13 18-14-4 7-4 13-2 18 9 6 14 14 16 24-8-4-16-4-24 0-16 8-30 16-44 18l-8 14-3-12-11 2Z"/><circle cx="85" cy="48" r="2.8" fill="#0F172A"/>',
    },
    {
        id: 'dolphin-twin',
        category: 'dolphin',
        name: 'Twin Dolphins',
        viewBox: '0 0 120 120',
        defaultColor: '#FFFFFF',
        svgMarkup:
            '<path fill="currentColor" d="M16 74c8-24 26-38 50-38 5-7 10-10 15-11-3 6-3 10-1 14 7 4 11 10 12 18-6-3-12-3-18 0-12 6-24 12-36 14l-7 11-2-10-13 2Z"/><path fill="currentColor" opacity="0.7" d="M34 92c8-18 22-28 42-28 4-5 8-7 12-8-2 5-2 8-1 11 6 3 9 8 10 14-5-2-10-2-15 0-10 5-20 9-30 11l-6 8-2-8h-10Z"/>',
    },
    {
        id: 'anchor-classic',
        category: 'anchor',
        name: 'Classic Anchor',
        viewBox: '0 0 120 120',
        defaultColor: '#FFFFFF',
        svgMarkup:
            '<path fill="currentColor" d="M60 14a12 12 0 0 1 6 22.4V44h16v10H66v36.6c12.5-2.3 22.2-11.1 25.4-22.8l-7.2 2.1L96 48l10 21-7.4-2.1C94 86.2 78.6 100 60 100S26 86.2 21.4 66.9L14 69l10-21 11.8 21.9-7.2-2.1C31.8 79.5 41.5 88.3 54 90.6V54H38V44h16v-7.6A12 12 0 0 1 60 14Zm0 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z"/>',
    },
    {
        id: 'anchor-shield',
        category: 'anchor',
        name: 'Harbor Anchor Emblem',
        viewBox: '0 0 120 120',
        defaultColor: '#FACC15',
        svgMarkup:
            '<path fill="currentColor" opacity="0.22" d="M60 10 100 24v32c0 25-17 44-40 54-23-10-40-29-40-54V24L60 10Z"/><path fill="currentColor" d="M60 24a9 9 0 0 1 4.5 16.8V46h12v8H64.5v28c8.5-1.8 15-8 17.5-16.5l5.5 1.5-8-14.5-8 14.5 4.2-1.2C73 73 67 77.5 60 77.5S47 73 44.3 65.8l4.2 1.2-8-14.5-8 14.5 5.5-1.5C40.5 74 47 80.2 55.5 82V54h-12v-8h12v-5.2A9 9 0 0 1 60 24Z"/>',
    },
    {
        id: 'marine-compass',
        category: 'marine_symbols',
        name: 'Compass Rose',
        viewBox: '0 0 120 120',
        defaultColor: '#FFFFFF',
        svgMarkup:
            '<path fill="currentColor" d="M60 8 71 49 112 60 71 71 60 112 49 71 8 60 49 49 60 8Zm0 22-6 24-24 6 24 6 6 24 6-24 24-6-24-6-6-24Z"/><circle cx="60" cy="60" r="36" fill="none" stroke="currentColor" stroke-width="5"/>',
    },
    {
        id: 'marine-wheel',
        category: 'marine_symbols',
        name: 'Helm Wheel',
        viewBox: '0 0 120 120',
        defaultColor: '#F59E0B',
        svgMarkup:
            '<circle cx="60" cy="60" r="30" fill="none" stroke="currentColor" stroke-width="9"/><circle cx="60" cy="60" r="9" fill="currentColor"/><path stroke="currentColor" stroke-width="7" stroke-linecap="round" d="M60 12v96M12 60h96M26 26l68 68M94 26 26 94"/>',
    },
    {
        id: 'decorative-wave-ribbon',
        category: 'decorative',
        name: 'Ocean Swell Ribbon',
        viewBox: '0 0 120 120',
        defaultColor: '#06B6D4',
        svgMarkup:
            '<path fill="currentColor" d="M8 66c16-22 34-22 52-4s34 18 52-8c-8 26-28 36-50 20S24 64 8 80V66Z"/><path fill="currentColor" opacity="0.6" d="M12 46c18-18 38-16 56 2 14 14 28 14 44-4-8 18-24 24-42 10S30 42 12 58V46Z"/>',
    },
    {
        id: 'decorative-star-crest',
        category: 'decorative',
        name: 'Triple Maritime Stars',
        viewBox: '0 0 120 120',
        defaultColor: '#FACC15',
        svgMarkup:
            '<path fill="currentColor" d="m60 20 7.5 18.5L87 40l-15 13 4.5 19.5L60 62l-16.5 10.5L48 53 33 40l19.5-1.5L60 20ZM22 64l4.5 11 11.5 1-8.8 7.6 2.6 11.4-9.8-6-9.8 6 2.6-11.4L6 76l11.5-1L22 64Zm76 0 4.5 11 11.5 1-8.8 7.6 2.6 11.4-9.8-6-9.8 6 2.6-11.4L82 76l11.5-1L98 64Z"/>',
    },
] as const;

export function getStickerById(stickerId: string): StickerCatalogItem | undefined {
    return STICKER_CATALOG.find((item) => item.id === stickerId);
}

export function buildStickerSvgDataUrl(sticker: StickerCatalogItem, color: string): string {
    const coloredMarkup = sticker.svgMarkup.replaceAll('currentColor', color);
    const resolvedSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${sticker.viewBox}" width="256" height="256" color="${color}" fill="${color}">${coloredMarkup}</svg>`;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(resolvedSvg)}`;
}
