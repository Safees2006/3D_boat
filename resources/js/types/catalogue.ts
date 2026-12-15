export interface BoatCategorySummary {
    id: number;
    name: string;
    slug: string;
    boatModelsCount?: number;
}

export interface BoatDimensions {
    length: number | null;
    width: number | null;
    height: number | null;
    unit: string;
}

export interface BoatModelCardData {
    id: number;
    name: string;
    slug: string;
    modelNumber: string;
    description: string | null;
    dimensions: BoatDimensions;
    material: string | null;
    specifications: Record<string, string | number | boolean> | null;
    thumbnailUrl: string | null;
    isFeatured: boolean;
    has3dModel: boolean;
    category: BoatCategorySummary | null;
}

export interface BoatModelGalleryImage {
    id: number;
    imageUrl: string | null;
    altText: string;
    isPrimary: boolean;
}

export interface BoatModelDetailData extends BoatModelCardData {
    images: BoatModelGalleryImage[];
    activeAsset: {
        assetVersion: string;
        hasGlb: boolean;
        supportedPatterns: string[];
        partsCount: number;
        features: Record<string, boolean>;
    } | null;
}

export interface LaravelPaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export interface LaravelPaginator<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: LaravelPaginationLink[];
    prev_page_url: string | null;
    next_page_url: string | null;
}

export interface BoatCatalogueFilters {
    search: string;
    category: string;
    size: '' | 'small' | 'medium' | 'large';
}
