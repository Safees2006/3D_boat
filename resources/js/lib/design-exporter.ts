import { downloadDataUrl } from '@/lib/customization-client';
import { BoatConfigurationPayload, CameraViewPreset, PreviewCaptureApi } from '@/types/configurator';

export const ALL_EXPORT_ANGLES: readonly CameraViewPreset[] = ['perspective', 'left', 'right', 'front', 'back', 'top'];

export function triggerBlobDownload(blob: Blob, filename: string): void {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

export function downloadJsonConfiguration(
    payload: BoatConfigurationPayload,
    meta: {
        referenceNumber?: string | null;
        title?: string | null;
        boatModelName: string;
        boatModelNumber?: string | null;
        customerName?: string | null;
        customerPhone?: string | null;
    },
): void {
    const exportDocument = {
        exportedAt: new Date().toISOString(),
        referenceNumber: meta.referenceNumber ?? 'UNSAVED-SESSION',
        title: meta.title ?? meta.boatModelName,
        boatModel: {
            slug: payload.boatModelSlug,
            name: meta.boatModelName,
            modelNumber: meta.boatModelNumber ?? null,
            assetVersion: payload.modelVersion,
        },
        customer: meta.customerName
            ? {
                  fullName: meta.customerName,
                  phoneNumber: meta.customerPhone ?? null,
              }
            : null,
        configuration: payload,
    };

    const blob = new Blob([JSON.stringify(exportDocument, null, 2)], { type: 'application/json' });
    const baseName = (meta.referenceNumber || payload.boatModelSlug || 'boatcraft-design').toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
    triggerBlobDownload(blob, `${baseName}-configuration.json`);
}

export function downloadCapturedAngle(
    captureApi: PreviewCaptureApi,
    preset: CameraViewPreset,
    format: 'png' | 'jpeg',
    filenameBase: string,
): boolean {
    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const dataUrl = captureApi.captureAngle(preset, mime, 0.94);
    if (!dataUrl) {
        return false;
    }

    const safeBase = filenameBase.toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
    downloadDataUrl(dataUrl, `${safeBase}-${preset}.${format === 'jpeg' ? 'jpg' : 'png'}`);
    return true;
}

export function downloadAllCapturedAngles(
    captureApi: PreviewCaptureApi,
    format: 'png' | 'jpeg',
    filenameBase: string,
): number {
    const mime = format === 'png' ? 'image/png' : 'image/jpeg';
    const captures = captureApi.captureAngles(ALL_EXPORT_ANGLES, mime, 0.94);
    const safeBase = filenameBase.toLowerCase().replace(/[^a-z0-9-_]+/g, '-');

    let count = 0;
    ALL_EXPORT_ANGLES.forEach((angle, idx) => {
        const dataUrl = captures[angle];
        if (!dataUrl) {
            return;
        }
        count += 1;
        setTimeout(() => {
            downloadDataUrl(dataUrl, `${safeBase}-${angle}.${format === 'jpeg' ? 'jpg' : 'png'}`);
        }, idx * 140);
    });

    return count;
}

export async function exportAndDownloadGlb(captureApi: PreviewCaptureApi, filenameBase: string): Promise<boolean> {
    if (!captureApi.exportGlb) {
        return false;
    }

    const blob = await captureApi.exportGlb();
    if (!blob || blob.size < 12) {
        return false;
    }

    const safeBase = filenameBase.toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
    triggerBlobDownload(blob, `${safeBase}-customized.glb`);
    return true;
}

function getXsrfToken(): string {
    const match = document.cookie
        .split('; ')
        .find((row) => row.startsWith('XSRF-TOKEN='));
    return match ? decodeURIComponent(match.split('=')[1] ?? '') : '';
}

export async function downloadStudioZipPackage(options: {
    endpoint: string;
    boatModelSlug: string;
    configuration: BoatConfigurationPayload;
    customerId?: number | null;
    title?: string | null;
    notes?: string | null;
    referenceNumber?: string | null;
    captureApi: PreviewCaptureApi | null;
    filenameBase: string;
}): Promise<void> {
    const formData = new FormData();
    formData.append('boat_model_slug', options.boatModelSlug);
    formData.append('configuration', JSON.stringify(options.configuration));
    if (options.customerId) {
        formData.append('customer_id', String(options.customerId));
    }
    if (options.title) {
        formData.append('title', options.title);
    }
    if (options.notes) {
        formData.append('notes', options.notes);
    }
    if (options.referenceNumber) {
        formData.append('reference_number', options.referenceNumber);
    }

    if (options.captureApi) {
        const pngViews = options.captureApi.captureAngles(ALL_EXPORT_ANGLES, 'image/png', 0.94);
        const jpegViews = options.captureApi.captureAngles(ALL_EXPORT_ANGLES, 'image/jpeg', 0.92);

        ALL_EXPORT_ANGLES.forEach((angle) => {
            if (pngViews[angle]) {
                formData.append(`png_views[${angle}]`, pngViews[angle]!);
            }
            if (jpegViews[angle]) {
                formData.append(`jpeg_views[${angle}]`, jpegViews[angle]!);
            }
        });

        if (options.captureApi.exportGlb) {
            const glbBlob = await options.captureApi.exportGlb();
            if (glbBlob && glbBlob.size >= 12) {
                formData.append('customized_glb', glbBlob, `${options.filenameBase}-customized.glb`);
            }
        }
    }

    const response = await fetch(options.endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/zip, application/json',
            'X-XSRF-TOKEN': getXsrfToken(),
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: formData,
    });

    if (!response.ok) {
        const fallback = `Export failed (${response.status}).`;
        const json = await response.json().catch(() => null);
        throw new Error(json?.message || fallback);
    }

    const blob = await response.blob();
    const safeBase = options.filenameBase.toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
    triggerBlobDownload(blob, `${safeBase}-design-package.zip`);
}

export async function downloadStudioPdf(options: {
    endpoint: string;
    boatModelSlug: string;
    configuration: BoatConfigurationPayload;
    customerId?: number | null;
    title?: string | null;
    notes?: string | null;
    referenceNumber?: string | null;
    captureApi: PreviewCaptureApi | null;
    filenameBase: string;
}): Promise<void> {
    const formData = new FormData();
    formData.append('boat_model_slug', options.boatModelSlug);
    formData.append('configuration', JSON.stringify(options.configuration));
    if (options.customerId) {
        formData.append('customer_id', String(options.customerId));
    }
    if (options.title) {
        formData.append('title', options.title);
    }
    if (options.notes) {
        formData.append('notes', options.notes);
    }
    if (options.referenceNumber) {
        formData.append('reference_number', options.referenceNumber);
    }

    if (options.captureApi) {
        const jpegViews = options.captureApi.captureAngles(ALL_EXPORT_ANGLES, 'image/jpeg', 0.9);
        ALL_EXPORT_ANGLES.forEach((angle) => {
            if (jpegViews[angle]) {
                formData.append(`jpeg_views[${angle}]`, jpegViews[angle]!);
            }
        });
    }

    const response = await fetch(options.endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
            Accept: 'application/pdf, application/json',
            'X-XSRF-TOKEN': getXsrfToken(),
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: formData,
    });

    if (!response.ok) {
        const fallback = `PDF export failed (${response.status}).`;
        const json = await response.json().catch(() => null);
        throw new Error(json?.message || fallback);
    }

    const blob = await response.blob();
    const safeBase = options.filenameBase.toLowerCase().replace(/[^a-z0-9-_]+/g, '-');
    triggerBlobDownload(blob, `${safeBase}-specification.pdf`);
}
