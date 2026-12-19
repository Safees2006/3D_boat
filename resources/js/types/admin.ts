import {
    BoatConfigurationPayload,
    BoatModelMetadata,
    DynamicBoatPartOption,
} from '@/types/configurator';

export type RequestStatusValue = 'submitted' | 'under_review' | 'changes_requested' | 'approved' | 'rejected' | 'cancelled';

export type QuotationStatusValue =
    | 'draft'
    | 'sent'
    | 'changes_requested'
    | 'accepted'
    | 'declined'
    | 'expired'
    | 'cancelled'
    | 'converted_to_order';

export type OrderStatusValue =
    | 'confirmed'
    | 'awaiting_production'
    | 'in_production'
    | 'quality_inspection'
    | 'ready_for_delivery'
    | 'delivered'
    | 'cancelled';

export type SavedDesignStatusValue = 'draft' | 'approved' | 'ordered' | 'archived';

export interface PaginatedPayload<T> {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: Array<{
        url: string | null;
        label: string;
        active: boolean;
    }>;
}

export interface AdminDashboardStats {
    total_requests: number;
    submitted_requests: number;
    under_review_requests: number;
    changes_requested: number;
    pending_requests: number;
    approved_requests: number;
    rejected_requests: number;
    cancelled_requests: number;
    total_customers: number;
    total_saved_designs?: number;
    total_boat_models: number;
    total_quotations?: number;
    draft_quotations?: number;
    sent_quotations?: number;
    accepted_quotations?: number;
    expired_quotations?: number;
    total_orders?: number;
    pending_orders?: number;
    orders_in_production?: number;
    orders_ready_for_delivery?: number;
    delivered_orders?: number;
    completed_orders?: number;
    confirmed_order_value?: string;
    default_currency?: string;
}

export interface AdminDashboardData {
    stats: AdminDashboardStats;
    status_distribution: Array<{
        status: RequestStatusValue;
        label: string;
        count: number;
        percentage: number;
    }>;
    order_status_distribution?: Array<{
        status: OrderStatusValue;
        label: string;
        count: number;
        percentage: number;
    }>;
    monthly_requests: Array<{
        month: string;
        label: string;
        count: number;
    }>;
    monthly_designs?: Array<{
        month: string;
        label: string;
        count: number;
    }>;
    monthly_quotations?: Array<{
        month: string;
        label: string;
        count: number;
    }>;
    monthly_orders?: Array<{
        month: string;
        label: string;
        count: number;
    }>;
    recent_designs?: Array<{
        id: number;
        reference_number: string;
        title: string;
        status: SavedDesignStatusValue;
        status_label: string;
        customer_name: string;
        customer_phone: string | null;
        boat_model_name: string;
        boat_name: string;
        preview_url: string | null;
        updated_at: string | null;
    }>;
    recent_requests: Array<{
        id: number;
        reference_number: string;
        status: RequestStatusValue;
        status_label: string;
        customer_name: string;
        customer_phone: string | null;
        boat_model_name: string;
        boat_name: string;
        assigned_reviewer: { id: number; name: string } | null;
        preview_url: string | null;
        submitted_at: string | null;
    }>;
    recent_quotations?: Array<{
        id: number;
        quotation_number: string;
        customer_name: string;
        boat_model_name: string;
        grand_total: string;
        currency: string;
        status: QuotationStatusValue;
        status_label: string;
        quotation_date: string | null;
    }>;
    recent_orders?: Array<{
        id: number;
        order_number: string;
        design_reference?: string | null;
        customer_name: string;
        boat_model_name: string;
        grand_total: string;
        advance_payment?: string;
        remaining_balance?: string;
        currency: string;
        status: OrderStatusValue;
        status_label: string;
        order_date: string | null;
    }>;
    recent_activity: Array<{
        id: number;
        event_type: string;
        description: string;
        reference_number: string | null;
        actor_name: string;
        created_at: string | null;
    }>;
    top_boat_models: Array<{
        id: number;
        name: string;
        model_number: string;
        thumbnail_url: string | null;
        requests_count: number;
    }>;
    filters: {
        date_from: string;
        date_to: string;
    };
}

export interface AdminRequestRow {
    id: number;
    referenceNumber: string;
    status: RequestStatusValue;
    statusLabel: string;
    customerName: string;
    customerPhone: string;
    boatModelName: string;
    boatModelNumber: string;
    boatName: string;
    designPattern: string;
    previewUrl: string | null;
    assignedReviewer: { id: number; name: string } | null;
    submittedAt: string | null;
    updatedAt: string | null;
}

export interface AdminReviewerOption {
    id: number;
    name: string;
}

export interface AdminStatusTransitionOption {
    status: RequestStatusValue;
    label: string;
    requiresReason: boolean;
}

export interface AdminRequestAssetItem {
    uuid: string;
    angle: string;
    mimeType: string;
    width: number | null;
    height: number | null;
    fileSize: number;
    url: string;
    downloadUrl: string;
}

export interface AdminRequestNoteItem {
    id: number;
    content: string;
    isEdited: boolean;
    author: {
        id: number;
        name: string;
        email: string;
    } | null;
    createdAt: string | null;
    updatedAt: string | null;
}

export interface AdminStatusHistoryItem {
    id: number;
    previousStatus: RequestStatusValue | null;
    previousStatusLabel: string | null;
    newStatus: RequestStatusValue;
    newStatusLabel: string;
    changedBy: string;
    remarks: string | null;
    createdAt: string | null;
}

export interface AdminActivityLogItem {
    id: number;
    eventType: string;
    description: string;
    metadata: Record<string, unknown> | null;
    actorName: string;
    createdAt: string | null;
}

export interface AdminRequestDetail {
    id: number;
    referenceNumber: string;
    status: RequestStatusValue;
    statusLabel: string;
    submittedAt: string | null;
    confirmedAt: string | null;
    updatedAt: string | null;
    modelVersion: string;
    schemaVersion: number;
    assetError: string | null;
    configuratorModel: BoatModelMetadata;
    customerId: number;
    customer: {
        id: number;
        fullName: string;
        phoneNumber: string;
        email: string | null;
        address: string | null;
    } | null;
    customerSnapshot: {
        full_name: string;
        phone_number: string;
        email: string | null;
        address: string | null;
    };
    boatSnapshot: {
        id?: number;
        name: string;
        slug?: string;
        model_number: string;
        category?: string | null;
        dimensions?: {
            length: number | null;
            width: number | null;
            height: number | null;
            unit: string | null;
        };
        material?: string | null;
        asset_version?: string;
    };
    boatSpecifications: Record<string, unknown> | null;
    additionalRequirements: string | null;
    configuration: BoatConfigurationPayload;
    assignedReviewer: {
        id: number;
        name: string;
        email: string;
    } | null;
    auditMeta: {
        reviewedBy: string | null;
        reviewedAt: string | null;
        approvedBy: string | null;
        approvedAt: string | null;
        rejectedBy: string | null;
        rejectedAt: string | null;
        cancelledBy: string | null;
        cancelledAt: string | null;
    };
    previews: AdminRequestAssetItem[];
    customLogo: AdminRequestAssetItem | null;
    pdfDownloadUrl: string;
    allowedTransitions: AdminStatusTransitionOption[];
    notes: AdminRequestNoteItem[];
    statusHistories: AdminStatusHistoryItem[];
    activityLogs: AdminActivityLogItem[];
    canCreateQuotation?: boolean;
    quotations?: Array<{
        id: number;
        quotationNumber: string;
        status: QuotationStatusValue;
        statusLabel: string;
        grandTotal: string;
        currency: string;
        revisionNumber: number;
    }>;
    linkedOrder?: {
        id: number;
        orderNumber: string;
        status: OrderStatusValue;
        statusLabel: string;
    } | null;
}

export interface AdminCustomerRow {
    id: number;
    fullName: string;
    phoneNumber: string;
    email: string | null;
    address: string | null;
    notes?: string | null;
    hasAccount: boolean;
    savedDesignsCount?: number;
    ordersCount?: number;
    totalRequests: number;
    approvedRequests: number;
    pendingRequests: number;
    createdAt: string | null;
}

export interface AdminLogoRow {
    id: number;
    uuid: string;
    displayName: string;
    mimeType: string;
    fileSize: number;
    width: number | null;
    height: number | null;
    isLibraryLogo: boolean;
    isActive: boolean;
    draftReference: string | null;
    uploaderName: string;
    fileUrl: string;
    createdAt: string | null;
}

export interface AdminLogoOption {
    id: number;
    uuid: string;
    name: string;
    mimeType: string;
    width: number | null;
    height: number | null;
    fileUrl: string;
}

export interface AdminSavedDesignRow {
    id: number;
    referenceNumber: string;
    title: string;
    status: SavedDesignStatusValue;
    statusLabel: string;
    customerId: number | null;
    customerName: string;
    customerPhone: string | null;
    boatModelId: number;
    boatModelSlug: string;
    boatModelName: string;
    boatModelNumber: string;
    modelVersion: string;
    boatName: string;
    designPattern: string;
    thumbnailUrl: string | null;
    ordersCount: number;
    createdByName: string;
    createdAt: string | null;
    updatedAt: string | null;
}

export interface AdminUserRow {
    id: number;
    name: string;
    email: string;
    phoneNumber: string | null;
    isActive: boolean;
    lastLoginAt: string | null;
    createdAt: string | null;
}

export interface AdminBoatCategoryLinkedModel {
    id: number;
    name: string;
    slug: string;
    modelNumber: string;
    isActive: boolean;
    isPublished: boolean;
}

export interface AdminBoatCategoryRow {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    imageUrl: string | null;
    sortOrder: number;
    isActive: boolean;
    boatModelsCount: number;
    boatModels: AdminBoatCategoryLinkedModel[];
    createdAt: string | null;
    updatedAt: string | null;
}

export interface AdminBoatCategoryOption {
    id: number;
    name: string;
    isActive: boolean;
}

export interface AdminBoatModelImageItem {
    id: number;
    imageUrl: string;
    altText: string | null;
    isPrimary: boolean;
    sortOrder: number;
}

export interface AdminBoatModelRow {
    id: number;
    boatCategoryId: number;
    categoryName: string;
    categoryActive: boolean;
    name: string;
    slug: string;
    modelNumber: string;
    description: string | null;
    length: number | null;
    width: number | null;
    height: number | null;
    measurementUnit: string;
    material: string | null;
    capacity: string | null;
    engineCompatibility: string | null;
    specifications: Record<string, string> | null;
    thumbnailUrl: string | null;
    activeAssetVersion: string | null;
    assetsCount: number;
    imagesCount: number;
    customizationRequestsCount: number;
    isActive: boolean;
    isPublished: boolean;
    isFeatured: boolean;
    sortOrder: number;
    createdAt: string | null;
}

export interface AdminBoatModelDetail {
    id: number;
    boatCategoryId: number;
    category: {
        id: number;
        name: string;
        slug: string;
        isActive: boolean;
    } | null;
    name: string;
    slug: string;
    modelNumber: string;
    description: string | null;
    length: number | null;
    width: number | null;
    height: number | null;
    measurementUnit: string;
    material: string | null;
    capacity: string | null;
    engineCompatibility: string | null;
    specifications: Record<string, string> | null;
    thumbnailUrl: string | null;
    isActive: boolean;
    isPublished: boolean;
    isFeatured: boolean;
    sortOrder: number;
    customizationRequestsCount: number;
    customizationDraftsCount: number;
    activeAsset: {
        id: number;
        assetVersion: string;
        glbUrl: string | null;
        notes: string | null;
    } | null;
    assetsCount: number;
    images: AdminBoatModelImageItem[];
    createdAt: string | null;
    updatedAt: string | null;
}

export interface AssetOrientation {
    rotationX: number;
    rotationY: number;
    rotationZ: number;
}

export interface GlbMeshInspectionItem {
    index: number;
    name: string;
    meshName: string;
    nodeNames: string[];
    materials: string[];
    primitiveCount: number;
    hasUv0: boolean;
    hasUv1: boolean;
}

export interface GlbMaterialInspectionItem {
    index: number;
    name: string;
    doubleSided: boolean;
}

export interface AdminAssetInspectionMetadata {
    gltf_version?: string;
    generator?: string | null;
    file_size?: number;
    mesh_count: number;
    material_count: number;
    node_count?: number;
    has_uv_map: boolean;
    uv_channels?: string[];
    has_binary_buffer?: boolean;
    meshes: GlbMeshInspectionItem[];
    materials: GlbMaterialInspectionItem[];
}

export interface AdminBoatModelOption {
    id: number;
    name: string;
    modelNumber: string;
}

export interface AdminBoatModelAssetRow {
    id: number;
    boatModelId: number;
    boatModelName: string;
    boatModelNumber: string;
    assetVersion: string;
    glbUrl: string | null;
    fileSize: number | null;
    orientation: AssetOrientation;
    scale: number;
    meshCount: number;
    materialCount: number;
    hasUvMap: boolean;
    isActive: boolean;
    notes: string | null;
    uploaderName: string;
    customizationRequestsCount: number;
    customizationDraftsCount: number;
    createdAt: string | null;
}

export interface AdminBoatModelAssetDetail {
    id: number;
    boatModelId: number;
    boatModel: {
        id: number;
        name: string;
        slug: string;
        modelNumber: string;
        isPublished: boolean;
    } | null;
    assetVersion: string;
    glbUrl: string | null;
    fileSize: number | null;
    orientation: AssetOrientation;
    scale: number;
    inspectionMetadata: AdminAssetInspectionMetadata | null;
    isActive: boolean;
    notes: string | null;
    uploaderName: string;
    customizationRequestsCount: number;
    customizationDraftsCount: number;
    createdAt: string | null;
    updatedAt: string | null;
}

export interface AdminBoatPartRow {
    id: number;
    boatModelAssetId: number;
    partKey: string;
    displayName: string;
    meshNames: string[];
    materialNames: string[];
    defaultColor: string;
    allowCustomHex: boolean;
    isCustomizable: boolean;
    sortOrder: number;
    isActive: boolean;
}

export interface AdminBoatPartAssetOption {
    id: number;
    boatModelId: number;
    boatModelName: string;
    boatModelNumber: string;
    assetVersion: string;
    isActive: boolean;
}

export interface AdminBoatPartSelectedAsset {
    id: number;
    boatModelName: string;
    boatModelNumber: string;
    assetVersion: string;
    glbUrl: string | null;
    orientation: AssetOrientation;
    scale: number;
    detectedMeshes: GlbMeshInspectionItem[];
    detectedMaterials: GlbMaterialInspectionItem[];
}

export interface AdminColorRow {
    id: number;
    name: string;
    code: string;
    hexCode: string;
    description: string | null;
    sortOrder: number;
    isActive: boolean;
    boatPartsCount: number;
}

export interface AdminColorSwatchOption {
    id: number;
    name: string;
    code: string;
    hexCode: string;
}

export interface AdminColorPartTarget {
    id: number;
    partKey: string;
    displayName: string;
    boatModelName: string;
    assetVersion: string;
    allowCustomHex: boolean;
    assignedColorIds: number[];
}

export interface AdminDesignPatternBoatOption {
    id: number;
    name: string;
    modelNumber: string;
    activeAssetId: number | null;
    glbUrl: string | null;
    hasUvMap: boolean;
    assetScale?: number;
    assetOrientation?: AssetOrientation;
    parts?: DynamicBoatPartOption[];
}

export interface AdminDesignPatternRow {
    id: number;
    name: string;
    code: string;
    description: string | null;
    previewImageUrl: string | null;
    rendererType: 'procedural' | 'uv_mask';
    maskImageUrl: string | null;
    primaryDefaultColor: string;
    secondaryDefaultColor: string;
    accentDefaultColor: string;
    customizableChannels: {
        primary: boolean;
        secondary: boolean;
        accent: boolean;
    };
    sortOrder: number;
    isActive: boolean;
    boatModelsCount: number;
    compatibleBoatIds: number[];
}

export interface AdminStickerBoatOption {
    id: number;
    name: string;
    modelNumber: string;
    glbUrl: string | null;
    assetScale?: number;
    assetOrientation?: AssetOrientation;
    parts?: DynamicBoatPartOption[];
}

export interface AdminStickerRow {
    id: number;
    name: string;
    code: string;
    category: string;
    imageUrl: string | null;
    defaultScale: number;
    defaultRotation: number;
    supportsColorCustomization: boolean;
    sortOrder: number;
    isActive: boolean;
    boatModelsCount: number;
    compatibleBoatIds: number[];
}
