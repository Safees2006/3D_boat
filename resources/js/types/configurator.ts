export type PrototypeBoatPartKey =
    | 'Hull_Main'
    | 'Hull_Bottom'
    | 'Interior'
    | 'Bow'
    | 'Stern'
    | 'Gunwale'
    | 'Rubber_Beading'
    | 'Design_01'
    | 'Design_02'
    | 'Design_03';

export type BoatPartKey = PrototypeBoatPartKey | (string & {});

export interface MaterialVariantOption {
    index: number;
    raw_name?: string;
    name: string;
    code: string;
}

export type BoatPartCategory = 'structure' | 'design';

export type BoatSide = 'left' | 'right' | 'both';

export type CameraViewPreset = 'perspective' | 'front' | 'back' | 'left' | 'right' | 'top';

export interface BoatPartDefinition {
    key: BoatPartKey;
    label: string;
    description: string;
    category: BoatPartCategory;
    defaultColor: string;
    meshNames: readonly string[];
}

export interface ColorSwatch {
    name: string;
    hex: string;
}

export type BoatPartColors = Record<string, string>;

export type DesignPatternId = 'plain' | 'classic_stripe' | 'wave' | 'arrow' | 'shark' | 'multi_colour';

export interface DesignPatternDefinition {
    id: DesignPatternId;
    name: string;
    description: string;
    usesMeshStripes: boolean;
}

export type BoatNameFontKey = 'sans' | 'serif' | 'display' | 'mono' | 'tamil' | 'sinhala';

export type BoatNameFontWeight = '400' | '600' | '700' | '800';

export interface BoatNameConfig {
    text: string;
    fontFamily: BoatNameFontKey;
    fontSize: number;
    fontWeight: BoatNameFontWeight;
    color: string;
    outlineColor: string;
    positionX: number;
    positionY: number;
    rotation: number;
    side: BoatSide;
}

export type StickerCategoryId = 'fish' | 'shark' | 'dolphin' | 'anchor' | 'marine_symbols' | 'decorative';

export interface StickerCatalogItem {
    id: string;
    category: StickerCategoryId;
    name: string;
    viewBox: string;
    defaultColor: string;
    svgMarkup: string;
}

export interface PlacedStickerConfig {
    id: string;
    stickerId: string;
    imageUrl?: string | null;
    color: string;
    positionX: number;
    positionY: number;
    size: number;
    rotation: number;
    side: BoatSide;
}

export type AllowedLogoMimeType = 'image/png' | 'image/jpeg' | 'image/webp';

export interface CustomLogoConfig {
    assetId: string | null;
    fileName: string;
    mimeType: AllowedLogoMimeType;
    fileSizeBytes: number;
    width: number;
    height: number;
    positionX: number;
    positionY: number;
    size: number;
    rotation: number;
    side: BoatSide;
}

/**
 * Transient client-side preview asset kept out of serialized API payloads.
 */
export interface LogoPreviewAsset {
    previewKey: string;
    objectUrl: string;
    image: HTMLImageElement;
}

export type ConfiguratorSectionId = 'colours' | 'patterns' | 'boat_name' | 'stickers' | 'logo';

export interface BoatCustomizationState {
    materialVariant?: string | null;
    colors: BoatPartColors;
    patternId: DesignPatternId;
    boatName: BoatNameConfig;
    stickers: PlacedStickerConfig[];
    customLogo: CustomLogoConfig | null;
    logoPreviewKey: string | null;
}

export interface BoatModelAllowedColor {
    id?: number;
    name: string;
    code?: string;
    hex: string;
}

export interface DynamicBoatPartOption {
    key: BoatPartKey;
    label: string;
    category: BoatPartCategory;
    meshes: string[];
    materials?: string[];
    defaultColor: string;
    allowCustomHex: boolean;
    isCustomizable: boolean;
    allowedColors: BoatModelAllowedColor[];
}

export interface DynamicDesignPatternOption {
    id?: number | null;
    code: DesignPatternId;
    name: string;
    description: string;
    preview_image_url?: string | null;
    renderer_type?: 'procedural' | 'uv_mask';
    mask_image_url?: string | null;
    primary_default_color?: string;
    secondary_default_color?: string;
    accent_default_color?: string;
    customizable_channels?: string[];
}

export interface DynamicStickerOption {
    id: number;
    code: string;
    name: string;
    category: string;
    image_url?: string | null;
    default_scale: number;
    default_rotation: number;
    supports_color_customization: boolean;
}

export interface BoatModelMetadata {
    slug: string;
    modelVersion: string;
    name: string;
    modelNumber?: string;
    category: string;
    modelUrl: string | null;
    assetAvailable?: boolean;
    assetScale?: number;
    assetOrientation?: {
        x?: number;
        y?: number;
        z?: number;
        rotationX?: number;
        rotationY?: number;
        rotationZ?: number;
    };
    dimensions: {
        lengthMeters: number;
        beamMeters: number;
        heightMeters: number;
    };
    defaultColors: Record<string, string>;
    materialVariants?: MaterialVariantOption[];
    supportedPatterns?: DesignPatternId[];
    parts?: DynamicBoatPartOption[];
    designPatterns?: DynamicDesignPatternOption[];
    stickers?: DynamicStickerOption[];
    defaultConfiguration?: Partial<BoatConfigurationPayload> | null;
    defaultCameraView?: CameraViewPreset;
    features?: {
        design_patterns?: boolean;
        boat_name?: boolean;
        stickers?: boolean;
        custom_logo?: boolean;
    };
}

export interface BoatConfigurationPayload {
    schemaVersion: number;
    boatModelSlug: string;
    modelVersion: string;
    materialVariant?: string | null;
    colors: BoatPartColors;
    designPattern: {
        patternId: DesignPatternId;
        primaryColor: string;
        secondaryColor: string;
        accentColor: string;
    };
    boatName: BoatNameConfig;
    stickers: PlacedStickerConfig[];
    customLogo: CustomLogoConfig | null;
    updatedAt: string;
}

export interface RestoredDraftPayload {
    id: number;
    title: string | null;
    modelVersion: string;
    schemaVersion: number;
    configuration: BoatConfigurationPayload;
    logoPreviewUrl: string | null;
    updatedAt: string | null;
}

export interface PreviewCaptureApi {
    captureAngle: (preset: CameraViewPreset, mimeType?: 'image/png' | 'image/jpeg', quality?: number) => string | null;
    captureAngles: (
        presets: readonly CameraViewPreset[],
        mimeType?: 'image/png' | 'image/jpeg',
        quality?: number,
    ) => Partial<Record<CameraViewPreset, string>>;
    exportGlb?: () => Promise<Blob | null>;
}

export type CameraCommand =
    | {
          type: 'view';
          preset: CameraViewPreset;
          nonce: number;
      }
    | {
          type: 'zoom';
          factor: number;
          nonce: number;
      };
