import {
    type BoatNameConfig,
    type BoatNameFontKey,
    type BoatNameFontWeight,
    type DesignPatternDefinition,
    type DesignPatternId,
} from '@/types/configurator';

export const DESIGN_PATTERNS: readonly DesignPatternDefinition[] = [
    {
        id: 'plain',
        name: 'Plain Design',
        description: 'Clean solid marine gelcoat hull finish without stripes.',
        usesMeshStripes: false,
    },
    {
        id: 'classic_stripe',
        name: 'Classic Stripe',
        description: 'Traditional three-band Sri Lankan FRP fishing boat striping.',
        usesMeshStripes: true,
    },
    {
        id: 'wave',
        name: 'Wave Design',
        description: 'Flowing ocean wave bands sweeping along the curved hull.',
        usesMeshStripes: false,
    },
    {
        id: 'arrow',
        name: 'Arrow Design',
        description: 'Forward-swept spear chevron motif tapering toward the bow.',
        usesMeshStripes: false,
    },
    {
        id: 'shark',
        name: 'Shark Design',
        description: 'Bold predator shark gill & jaw motif across the forward hull.',
        usesMeshStripes: false,
    },
    {
        id: 'multi_colour',
        name: 'Multi-Colour',
        description: 'Layered coastal tri-tone paneling across sheer and chine.',
        usesMeshStripes: false,
    },
] as const;

export const DEFAULT_DESIGN_PATTERN_ID: DesignPatternId = 'classic_stripe';

export interface BoatNameFontOption {
    key: BoatNameFontKey;
    label: string;
    sampleText: string;
    canvasFontFamily: string;
}

export const BOAT_NAME_FONT_OPTIONS: readonly BoatNameFontOption[] = [
    {
        key: 'sans',
        label: 'Modern Marine (English / Unicode)',
        sampleText: 'OCEAN STAR',
        canvasFontFamily: '"Instrument Sans", "Noto Sans Tamil", "Noto Sans Sinhala", "Nirmala UI", system-ui, sans-serif',
    },
    {
        key: 'display',
        label: 'Bold Yard Display',
        sampleText: 'CEYLON QUEEN',
        canvasFontFamily: '"Arial Black", Impact, "Noto Sans Tamil", "Noto Sans Sinhala", "Nirmala UI", sans-serif',
    },
    {
        key: 'serif',
        label: 'Classic Maritime Serif',
        sampleText: 'Sea Voyager',
        canvasFontFamily: 'Georgia, "Times New Roman", "Noto Sans Tamil", "Noto Sans Sinhala", serif',
    },
    {
        key: 'mono',
        label: 'Registration Stencil Mono',
        sampleText: 'SL-402',
        canvasFontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
    },
    {
        key: 'tamil',
        label: 'Tamil (தமிழ்)',
        sampleText: 'சமுத்திர ராணி',
        canvasFontFamily: '"Noto Sans Tamil", "Nirmala UI", "Latha", sans-serif',
    },
    {
        key: 'sinhala',
        label: 'Sinhala (සිංහල)',
        sampleText: 'සමුද්‍ර කුමාරි',
        canvasFontFamily: '"Noto Sans Sinhala", "Nirmala UI", "Iskoola Pota", sans-serif',
    },
] as const;

export const BOAT_NAME_WEIGHT_OPTIONS: readonly {
    value: BoatNameFontWeight;
    label: string;
}[] = [
    { value: '400', label: 'Regular' },
    { value: '600', label: 'SemiBold' },
    { value: '700', label: 'Bold' },
    { value: '800', label: 'ExtraBold' },
] as const;

export const DEFAULT_BOAT_NAME_CONFIG: BoatNameConfig = {
    text: '',
    fontFamily: 'sans',
    fontSize: 42,
    fontWeight: '700',
    color: '#FFFFFF',
    outlineColor: '#0F172A',
    positionX: 52,
    positionY: 42,
    rotation: 0,
    side: 'both',
};

export function getCanvasFontFamily(fontKey: BoatNameFontKey): string {
    return BOAT_NAME_FONT_OPTIONS.find((opt) => opt.key === fontKey)?.canvasFontFamily ?? BOAT_NAME_FONT_OPTIONS[0].canvasFontFamily;
}
