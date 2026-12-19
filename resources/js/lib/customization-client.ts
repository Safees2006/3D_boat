import {
    type BoatConfigurationPayload,
    type BoatCustomizationState,
    type BoatPartColors,
    type CameraViewPreset,
    type LogoPreviewAsset,
} from '@/types/configurator';

const WORKING_STORAGE_PREFIX = 'boatcraft:working-config:';

interface StoredWorkingConfig {
    draftId: number | null;
    draftTitle: string | null;
    configuration: BoatConfigurationPayload;
    logoPreviewUrl: string | null;
}

// Transient in-memory cache for generated 3D preview images across Inertia navigation
const previewGalleryCache = new Map<string, Partial<Record<CameraViewPreset, string>>>();
const pendingLogoFileCache = new Map<string, File>();

export function setCachedPreviews(slug: string, previews: Partial<Record<CameraViewPreset, string>>): void {
    previewGalleryCache.set(slug, previews);
}

export function getCachedPreviews(slug: string): Partial<Record<CameraViewPreset, string>> | null {
    return previewGalleryCache.get(slug) ?? null;
}

export function setPendingLogoFile(previewKey: string, file: File): void {
    pendingLogoFileCache.set(previewKey, file);
}

export function getPendingLogoFile(previewKey: string): File | null {
    return pendingLogoFileCache.get(previewKey) ?? null;
}

export function saveWorkingConfigToSession(slug: string, data: StoredWorkingConfig): void {
    try {
        sessionStorage.setItem(`${WORKING_STORAGE_PREFIX}${slug}`, JSON.stringify(data));
    } catch {
        // Ignore storage quota / privacy mode failures
    }
}

export function loadWorkingConfigFromSession(slug: string): StoredWorkingConfig | null {
    try {
        const raw = sessionStorage.getItem(`${WORKING_STORAGE_PREFIX}${slug}`);
        if (!raw) {
            return null;
        }
        return JSON.parse(raw) as StoredWorkingConfig;
    } catch {
        return null;
    }
}

export function clearWorkingConfigFromSession(slug: string): void {
    try {
        sessionStorage.removeItem(`${WORKING_STORAGE_PREFIX}${slug}`);
    } catch {
        // Ignore storage errors
    }
}

export function stateFromConfigurationPayload(
    config: BoatConfigurationPayload,
    defaultColors: BoatPartColors,
    logoPreviewKey: string | null = null,
): BoatCustomizationState {
    return {
        materialVariant: config.materialVariant ?? null,
        colors: {
            ...defaultColors,
            ...config.colors,
        },
        patternId: config.designPattern?.patternId ?? 'classic_stripe',
        boatName: config.boatName,
        stickers: Array.isArray(config.stickers) ? config.stickers : [],
        customLogo: config.customLogo ?? null,
        logoPreviewKey,
    };
}

export function loadImageFromUrl(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => resolve(img);
        img.onerror = (err) => reject(err);
        img.src = url;
    });
}

export function createTransientLogoPreview(url: string, image: HTMLImageElement): LogoPreviewAsset {
    return {
        previewKey: `restored-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        objectUrl: url,
        image,
    };
}

export function dataUrlToBlob(dataUrl: string): Blob {
    const [header, base64] = dataUrl.split(',');
    const mimeMatch = header?.match(/data:([^;]+);/);
    const mime = mimeMatch?.[1] ?? 'image/jpeg';
    const binary = atob(base64 ?? '');
    const bytes = new Uint8Array(binary.length);

    for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
    }

    return new Blob([bytes], { type: mime });
}

export function downloadDataUrl(dataUrl: string, fileName: string): void {
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

function getXsrfToken(): string | null {
    const match = document.cookie.split('; ').find((row) => row.startsWith('XSRF-TOKEN='));
    if (!match) {
        return null;
    }
    return decodeURIComponent(match.split('=')[1] ?? '');
}

function buildJsonHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    };
    const xsrf = getXsrfToken();
    if (xsrf) {
        headers['X-XSRF-TOKEN'] = xsrf;
    }
    return headers;
}

function buildMultipartHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    };
    const xsrf = getXsrfToken();
    if (xsrf) {
        headers['X-XSRF-TOKEN'] = xsrf;
    }
    return headers;
}

export class ApiRequestError extends Error {
    public status: number;
    public errors: Record<string, string[]> | null;

    constructor(message: string, status: number, errors: Record<string, string[]> | null = null) {
        super(message);
        this.status = status;
        this.errors = errors;
    }
}

async function parseApiResponse<T>(response: Response): Promise<T> {
    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.success) {
        throw new ApiRequestError(payload?.message || `Request failed (${response.status}).`, response.status, payload?.errors ?? null);
    }
    return payload.data as T;
}

export async function uploadCustomizationAsset(
    file: File | Blob,
    fileName: string,
    assetType: 'custom_logo' | 'preview_image',
    previewAngle?: CameraViewPreset,
): Promise<{
    asset: {
        uuid: string;
        mime_type: string;
        file_size: number;
        width: number;
        height: number;
        url: string;
    };
    preview_url: string;
}> {
    const formData = new FormData();
    formData.append('file', file, fileName);
    formData.append('asset_type', assetType);
    if (previewAngle) {
        formData.append('preview_angle', previewAngle);
    }

    const response = await fetch('/web/customization-assets', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildMultipartHeaders(),
        body: formData,
    });

    return parseApiResponse(response);
}

export async function saveCustomizationDraft(params: {
    draftId?: number | null;
    boatModelSlug: string;
    title?: string | null;
    configuration: BoatConfigurationPayload;
}): Promise<{
    draft: { id: number; title: string; updated_at: string };
    restore_url?: string;
}> {
    const isUpdate = Boolean(params.draftId);
    const url = isUpdate ? `/web/customization-drafts/${params.draftId}` : '/web/customization-drafts';

    const response = await fetch(url, {
        method: isUpdate ? 'PUT' : 'POST',
        credentials: 'same-origin',
        headers: buildJsonHeaders(),
        body: JSON.stringify({
            boat_model_slug: params.boatModelSlug,
            title: params.title ?? null,
            configuration: params.configuration,
        }),
    });

    return parseApiResponse(response);
}

export async function deleteCustomizationDraft(draftId: number): Promise<void> {
    const response = await fetch(`/web/customization-drafts/${draftId}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: buildJsonHeaders(),
    });

    await parseApiResponse(response);
}

export async function submitCustomizationRequest(params: {
    boatModelSlug: string;
    sourceDraftId?: number | null;
    idempotencyKey: string;
    customer: {
        full_name: string;
        phone_number: string;
        email?: string;
        address?: string;
    };
    additionalRequirements?: string;
    confirmed: boolean;
    configuration: BoatConfigurationPayload;
    previewAssetIds?: string[];
}): Promise<{
    request: { reference_number: string };
    confirmation_url: string;
    pdf_url: string;
}> {
    const response = await fetch('/web/customization-requests', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildJsonHeaders(),
        body: JSON.stringify({
            boat_model_slug: params.boatModelSlug,
            source_draft_id: params.sourceDraftId ?? null,
            idempotency_key: params.idempotencyKey,
            customer: {
                full_name: params.customer.full_name,
                phone_number: params.customer.phone_number,
                email: params.customer.email?.trim() || null,
                address: params.customer.address?.trim() || null,
            },
            additional_requirements: params.additionalRequirements?.trim() || null,
            confirmed: params.confirmed,
            configuration: params.configuration,
            preview_asset_ids: params.previewAssetIds ?? [],
        }),
    });

    return parseApiResponse(response);
}
