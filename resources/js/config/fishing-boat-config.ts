import { type BoatPartColors, type BoatPartDefinition, type BoatPartKey, type CameraViewPreset, type ColorSwatch } from '@/types/configurator';

/**
 * Reusable mesh-to-part mapping derived from inspecting
 * `public/models/boats/fishing_boat_prototype.glb`.
 * Port, starboard, and paired sub-meshes belonging to the same logical part
 * are grouped so colour updates apply symmetrically in real time.
 */
export const FISHING_BOAT_PARTS: readonly BoatPartDefinition[] = [
    {
        key: 'Hull_Main',
        label: 'Main Body',
        description: 'Primary port and starboard outer hull sides',
        category: 'structure',
        defaultColor: '#2563EB',
        meshNames: ['Hull_Main_Port', 'Hull_Main_Starboard'],
    },
    {
        key: 'Hull_Bottom',
        label: 'Bottom Hull',
        description: 'Submerged keel and lower hull body',
        category: 'structure',
        defaultColor: '#172554',
        meshNames: ['Hull_Bottom_Port', 'Hull_Bottom_Starboard'],
    },
    {
        key: 'Interior',
        label: 'Interior',
        description: 'Inner deck walls, stern interior, and thwart benches',
        category: 'structure',
        defaultColor: '#4EACE5',
        meshNames: ['Interior_Port', 'Interior_Starboard', 'Stern_Interior', 'Bench_1', 'Bench_2', 'Bench_3'],
    },
    {
        key: 'Bow',
        label: 'Bow',
        description: 'Forward deck cap and prow sections',
        category: 'structure',
        defaultColor: '#FFFFFF',
        meshNames: ['Bow_Port', 'Bow_Starboard'],
    },
    {
        key: 'Stern',
        label: 'Stern',
        description: 'Rear outer transom panel',
        category: 'structure',
        defaultColor: '#2563EB',
        meshNames: ['Stern'],
    },
    {
        key: 'Gunwale',
        label: 'Gunwale',
        description: 'Upper hull rim along port and starboard rails',
        category: 'structure',
        defaultColor: '#FFFFFF',
        meshNames: ['Gunwale_Port', 'Gunwale_Starboard'],
    },
    {
        key: 'Rubber_Beading',
        label: 'Rubber Beading',
        description: 'Protective perimeter rub rail beading',
        category: 'structure',
        defaultColor: '#181C21',
        meshNames: ['Rubber_Beading_Port', 'Rubber_Beading_Starboard'],
    },
    {
        key: 'Design_01',
        label: 'Primary Design',
        description: 'Main decorative hull stripe',
        category: 'design',
        defaultColor: '#06B6D4',
        meshNames: ['Design_01_Port', 'Design_01_Starboard'],
    },
    {
        key: 'Design_02',
        label: 'Secondary Design',
        description: 'Secondary accent graphic stripe',
        category: 'design',
        defaultColor: '#FFFFFF',
        meshNames: ['Design_02_Port', 'Design_02_Starboard'],
    },
    {
        key: 'Design_03',
        label: 'Additional Design',
        description: 'Highlight trim decorative stripe',
        category: 'design',
        defaultColor: '#DC2626',
        meshNames: ['Design_03_Port', 'Design_03_Starboard'],
    },
] as const;

export const DEFAULT_FISHING_BOAT_COLORS: BoatPartColors = FISHING_BOAT_PARTS.reduce((acc, part) => {
    acc[part.key] = part.defaultColor;
    return acc;
}, {} as BoatPartColors);

export const MESH_NAME_TO_PART_KEY: Record<string, BoatPartKey> = FISHING_BOAT_PARTS.reduce(
    (acc, part) => {
        for (const meshName of part.meshNames) {
            acc[meshName] = part.key;
        }
        return acc;
    },
    {} as Record<string, BoatPartKey>,
);

export const MARINE_COLOR_SWATCHES: readonly ColorSwatch[] = [
    { name: 'Gelcoat White', hex: '#FFFFFF' },
    { name: 'Pearl Ivory', hex: '#F1F5F9' },
    { name: 'Ceylon Ocean Blue', hex: '#2563EB' },
    { name: 'Deep Harbor Navy', hex: '#172554' },
    { name: 'Lagoon Cyan', hex: '#06B6D4' },
    { name: 'Sky Surf', hex: '#4EACE5' },
    { name: 'Seafoam Teal', hex: '#0D9488' },
    { name: 'Emerald Coast', hex: '#059669' },
    { name: 'Signal Red', hex: '#DC2626' },
    { name: 'Beacon Orange', hex: '#EA580C' },
    { name: 'Sunburst Yellow', hex: '#EAB308' },
    { name: 'Slate Graphite', hex: '#334155' },
    { name: 'Rubber Charcoal', hex: '#181C21' },
    { name: 'Jet Black', hex: '#0F172A' },
] as const;

export interface CameraPresetConfig {
    id: CameraViewPreset;
    label: string;
    position: [number, number, number];
    target: [number, number, number];
}

/**
 * Coordinates tailored to `fishing_boat_prototype.glb` bounds:
 * X: [-2.65 Stern .. +2.65 Bow], Y: [-0.15 .. +1.29], Z: [-1.04 .. +1.04]
 */
export const CAMERA_VIEW_PRESETS: Record<CameraViewPreset, CameraPresetConfig> = {
    perspective: {
        id: 'perspective',
        label: '3D View',
        position: [4.6, 2.35, 4.2],
        target: [0, 0.45, 0],
    },
    front: {
        id: 'front',
        label: 'Front',
        position: [5.6, 1.15, 0],
        target: [0, 0.45, 0],
    },
    back: {
        id: 'back',
        label: 'Back',
        position: [-5.6, 1.15, 0],
        target: [0, 0.45, 0],
    },
    left: {
        id: 'left',
        label: 'Left',
        position: [0, 1.25, 5.8],
        target: [0, 0.45, 0],
    },
    right: {
        id: 'right',
        label: 'Right',
        position: [0, 1.25, -5.8],
        target: [0, 0.45, 0],
    },
    top: {
        id: 'top',
        label: 'Top',
        position: [0.01, 6.4, 0.01],
        target: [0, 0.35, 0],
    },
};

export function normalizeHexColor(value: string): string | null {
    const trimmed = value.trim();
    const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;

    if (/^#[0-9A-Fa-f]{6}$/.test(withHash)) {
        return withHash.toUpperCase();
    }

    if (/^#[0-9A-Fa-f]{3}$/.test(withHash)) {
        const [, r, g, b] = withHash.split('');
        return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
    }

    return null;
}
