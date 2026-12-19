import { PageHeader } from '@/components/admin/PageHeader';
import { OrderStatusBadge, SavedDesignStatusBadge } from '@/components/admin/StatusIndicator';
import { DEFAULT_FISHING_BOAT_COLORS } from '@/config/fishing-boat-config';
import AdminLayout from '@/layouts/admin-layout';
import { loadImageFromUrl, stateFromConfigurationPayload } from '@/lib/customization-client';
import {
    ALL_EXPORT_ANGLES,
    downloadAllCapturedAngles,
    downloadJsonConfiguration,
    downloadStudioZipPackage,
    exportAndDownloadGlb,
} from '@/lib/design-exporter';
import { OrderStatusValue, SavedDesignStatusValue } from '@/types/admin';
import { BoatConfigurationPayload, BoatModelMetadata, PreviewCaptureApi } from '@/types/configurator';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Box,
    Compass,
    Copy,
    Download,
    FileArchive,
    FileCode2,
    FileText,
    PackageCheck,
} from 'lucide-react';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';

const BoatCanvasViewer = lazy(() =>
    import('@/components/configurator/BoatCanvasViewer').then((m) => ({
        default: m.BoatCanvasViewer,
    })),
);

interface SavedDesignDetailProps {
    design: {
        id: number;
        referenceNumber: string;
        title: string;
        status: SavedDesignStatusValue;
        statusLabel: string;
        notes: string | null;
        modelVersion: string;
        configuration: BoatConfigurationPayload;
        thumbnailUrl: string | null;
        previews: Array<{ id: number; uuid: string; angle: string; mimeType: string; url: string }>;
        logoPreviewUrl: string | null;
        boatModel: BoatModelMetadata;
        assetAvailable: boolean;
        assetError: string | null;
        customer: {
            id: number;
            fullName: string;
            phoneNumber: string;
            email: string | null;
            address: string | null;
        } | null;
        createdByName: string;
        updatedByName: string;
        createdAt: string | null;
        updatedAt: string | null;
        orders: Array<{
            id: number;
            orderNumber: string;
            status: OrderStatusValue;
            statusLabel: string;
            currency: string;
            grandTotal: string;
            advancePayment: string;
            remainingBalance: string;
            orderDate: string | null;
        }>;
    };
}

export default function AdminSavedDesignShow({ design }: SavedDesignDetailProps) {
    const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);
    const [isExporting, setIsExporting] = useState(false);
    const [exportNote, setExportNote] = useState<string | null>(null);
    const captureApiRef = useRef<PreviewCaptureApi | null>(null);

    const handleRegisterCaptureApi = useCallback((api: PreviewCaptureApi) => {
        captureApiRef.current = api;
    }, []);

    useEffect(() => {
        let active = true;
        if (design.logoPreviewUrl) {
            loadImageFromUrl(design.logoPreviewUrl)
                .then((img) => {
                    if (active) setLogoImage(img);
                })
                .catch(() => {
                    if (active) setLogoImage(null);
                });
        }
        return () => {
            active = false;
        };
    }, [design.logoPreviewUrl]);

    const viewerState = useMemo(
        () =>
            stateFromConfigurationPayload(design.configuration, {
                ...DEFAULT_FISHING_BOAT_COLORS,
                ...design.boatModel.defaultColors,
            }),
        [design.boatModel.defaultColors, design.configuration],
    );

    const handleExportGlb = async () => {
        if (!captureApiRef.current) return;
        setIsExporting(true);
        try {
            const ok = await exportAndDownloadGlb(captureApiRef.current, design.referenceNumber);
            if (ok) {
                setExportNote(`Exported customized ${design.referenceNumber}-customized.glb.`);
            }
        } finally {
            setIsExporting(false);
        }
    };

    const handleExportZip = async () => {
        setIsExporting(true);
        try {
            await downloadStudioZipPackage({
                endpoint: `/admin/saved-designs/${design.id}/export/zip`,
                boatModelSlug: design.boatModel.slug,
                configuration: design.configuration,
                customerId: design.customer?.id,
                title: design.title,
                notes: design.notes,
                referenceNumber: design.referenceNumber,
                captureApi: captureApiRef.current,
                filenameBase: design.referenceNumber,
            });
            setExportNote(`Exported ${design.referenceNumber} ZIP design package.`);
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <AdminLayout
            title={design.referenceNumber}
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Saved Designs', href: '/admin/saved-designs' },
                { title: design.referenceNumber, href: `/admin/saved-designs/${design.id}` },
            ]}
        >
            <Head title={`${design.referenceNumber} — Saved Design`} />

            <div className="space-y-6">
                <PageHeader
                    title={`${design.referenceNumber} · ${design.title}`}
                    description={`${design.boatModel.name} (${design.boatModel.modelNumber ?? ''}) · GLB v${design.modelVersion} · Created by ${design.createdByName}`}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Link href="/admin/saved-designs">
                                <Button label="Back" size="sm" variant="secondary" icon={<ArrowLeft className="h-3.5 w-3.5" />} />
                            </Link>
                            <Button
                                label="Duplicate"
                                size="sm"
                                variant="secondary"
                                icon={<Copy className="h-3.5 w-3.5" />}
                                onClick={() => router.post(`/admin/saved-designs/${design.id}/duplicate`)}
                            />
                            <Button
                                label="Open in Studio"
                                size="sm"
                                variant="primary"
                                icon={<Compass className="h-3.5 w-3.5" />}
                                onClick={() => router.visit(`/admin/studio?design=${design.id}`)}
                            />
                            {design.status !== 'archived' && (
                                <Button
                                    label="Create Order"
                                    size="sm"
                                    variant="primary"
                                    icon={<PackageCheck className="h-3.5 w-3.5" />}
                                    onClick={() => router.visit(`/admin/orders/create?design=${design.id}`)}
                                />
                            )}
                        </div>
                    }
                />

                {exportNote && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
                        {exportNote}
                    </div>
                )}

                <div className="grid gap-6 xl:grid-cols-12">
                    <div className="space-y-6 xl:col-span-8">
                        <Card padding={0} elevation="low" className="overflow-hidden">
                            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
                                <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                                    <Box className="h-4 w-4 text-[#0891B2]" />
                                    Saved 3D Boat Preview
                                </span>
                                <div className="flex items-center gap-2">
                                    <Badge label={`Asset v${design.modelVersion}`} variant="neutral" />
                                    <SavedDesignStatusBadge status={design.status} label={design.statusLabel} />
                                </div>
                            </div>

                            {design.assetAvailable && design.boatModel.modelUrl ? (
                                <div className="h-[460px] w-full">
                                    <Suspense
                                        fallback={
                                            <div className="flex h-full items-center justify-center bg-slate-950 text-xs text-slate-300">
                                                Loading 3D preview...
                                            </div>
                                        }
                                    >
                                        <BoatCanvasViewer
                                            modelUrl={design.boatModel.modelUrl}
                                            modelName={design.title}
                                            materialVariant={viewerState.materialVariant ?? null}
                                            colors={viewerState.colors}
                                            patternId={viewerState.patternId}
                                            boatName={viewerState.boatName}
                                            stickers={viewerState.stickers}
                                            customLogo={viewerState.customLogo}
                                            customLogoImage={logoImage}
                                            parts={design.boatModel.parts}
                                            designPatterns={design.boatModel.designPatterns}
                                            assetScale={design.boatModel.assetScale}
                                            assetOrientation={design.boatModel.assetOrientation}
                                            activePart="Hull_Main"
                                            readOnly={true}
                                            onRegisterCaptureApi={handleRegisterCaptureApi}
                                        />
                                    </Suspense>
                                </div>
                            ) : (
                                <div className="flex h-64 flex-col items-center justify-center gap-2 bg-slate-950 p-6 text-center text-xs text-slate-300">
                                    <AlertTriangle className="h-7 w-7 text-amber-400" />
                                    <span>{design.assetError ?? '3D GLB asset unavailable.'}</span>
                                </div>
                            )}
                        </Card>

                        {design.previews.length > 0 && (
                            <Card padding={5} elevation="low">
                                <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Saved Multi-Angle Previews</h3>
                                <div className="grid gap-3 sm:grid-cols-3">
                                    {design.previews.map((p) => (
                                        <a
                                            key={p.uuid}
                                            href={p.url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="overflow-hidden rounded-lg border border-slate-200 bg-slate-950/5 dark:border-slate-800"
                                        >
                                            <img src={p.url} alt={p.angle} className="aspect-video w-full object-cover" />
                                            <p className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 uppercase dark:text-slate-300">
                                                {p.angle}
                                            </p>
                                        </a>
                                    ))}
                                </div>
                            </Card>
                        )}
                    </div>

                    <div className="space-y-6 xl:col-span-4">
                        <Card padding={5} elevation="low">
                            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Download &amp; Export Design Files</h3>
                            <div className="space-y-2">
                                <Button
                                    label="Download Complete ZIP Package"
                                    variant="primary"
                                    size="sm"
                                    isLoading={isExporting}
                                    icon={<FileArchive className="h-4 w-4" />}
                                    onClick={handleExportZip}
                                    width="100%"
                                />
                                <a href={`/admin/saved-designs/${design.id}/export/pdf`} className="block">
                                    <Button
                                        label="Download Specification PDF"
                                        variant="secondary"
                                        size="sm"
                                        icon={<FileText className="h-4 w-4" />}
                                        width="100%"
                                    />
                                </a>
                                <Button
                                    label="Export Customized GLB (.glb)"
                                    variant="secondary"
                                    size="sm"
                                    isLoading={isExporting}
                                    icon={<Box className="h-4 w-4" />}
                                    onClick={handleExportGlb}
                                    width="100%"
                                />
                                <Button
                                    label="Download JSON Configuration"
                                    variant="secondary"
                                    size="sm"
                                    icon={<FileCode2 className="h-4 w-4" />}
                                    onClick={() =>
                                        downloadJsonConfiguration(design.configuration, {
                                            referenceNumber: design.referenceNumber,
                                            title: design.title,
                                            boatModelName: design.boatModel.name,
                                            boatModelNumber: design.boatModel.modelNumber,
                                            customerName: design.customer?.fullName,
                                            customerPhone: design.customer?.phoneNumber,
                                        })
                                    }
                                    width="100%"
                                />
                                <div className="grid grid-cols-2 gap-2 pt-1">
                                    <Button
                                        label={`All PNG (${ALL_EXPORT_ANGLES.length})`}
                                        variant="secondary"
                                        size="sm"
                                        icon={<Download className="h-3.5 w-3.5" />}
                                        onClick={() =>
                                            captureApiRef.current &&
                                            downloadAllCapturedAngles(captureApiRef.current, 'png', design.referenceNumber)
                                        }
                                        width="100%"
                                    />
                                    <Button
                                        label={`All JPG (${ALL_EXPORT_ANGLES.length})`}
                                        variant="secondary"
                                        size="sm"
                                        icon={<Download className="h-3.5 w-3.5" />}
                                        onClick={() =>
                                            captureApiRef.current &&
                                            downloadAllCapturedAngles(captureApiRef.current, 'jpeg', design.referenceNumber)
                                        }
                                        width="100%"
                                    />
                                </div>
                            </div>
                        </Card>

                        <Card padding={5} elevation="low">
                            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Customer &amp; Details</h3>
                            <dl className="space-y-2 text-xs">
                                <div className="flex justify-between gap-2">
                                    <dt className="text-slate-500">Customer</dt>
                                    <dd className="font-semibold text-slate-900 dark:text-white">
                                        {design.customer ? (
                                            <Link href={`/admin/customers/${design.customer.id}`} className="text-[#126B9A] hover:underline">
                                                {design.customer.fullName}
                                            </Link>
                                        ) : (
                                            'Walk-in / Unassigned'
                                        )}
                                    </dd>
                                </div>
                                {design.customer?.phoneNumber && (
                                    <div className="flex justify-between gap-2">
                                        <dt className="text-slate-500">Phone</dt>
                                        <dd className="text-slate-700 dark:text-slate-300">{design.customer.phoneNumber}</dd>
                                    </div>
                                )}
                                <div className="flex justify-between gap-2">
                                    <dt className="text-slate-500">Pattern</dt>
                                    <dd className="font-mono">{design.configuration.designPattern?.patternId ?? 'plain'}</dd>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <dt className="text-slate-500">Boat Name</dt>
                                    <dd>{design.configuration.boatName?.text || 'None'}</dd>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <dt className="text-slate-500">Stickers</dt>
                                    <dd>{design.configuration.stickers?.length ?? 0}</dd>
                                </div>
                                <div className="flex justify-between gap-2">
                                    <dt className="text-slate-500">Custom Logo</dt>
                                    <dd>{design.configuration.customLogo?.fileName ?? 'None'}</dd>
                                </div>
                                {design.notes && (
                                    <div className="border-t border-slate-100 pt-2 dark:border-slate-800">
                                        <dt className="text-slate-500">Notes</dt>
                                        <dd className="mt-1 text-slate-700 dark:text-slate-300">{design.notes}</dd>
                                    </div>
                                )}
                            </dl>
                        </Card>

                        <Card padding={5} elevation="low">
                            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">
                                Confirmed Orders ({design.orders.length})
                            </h3>
                            {design.orders.length === 0 ? (
                                <p className="text-xs text-slate-500">No orders created from this design yet.</p>
                            ) : (
                                <div className="space-y-2">
                                    {design.orders.map((order) => (
                                        <div
                                            key={order.id}
                                            className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 text-xs dark:border-slate-800"
                                        >
                                            <div>
                                                <Link href={`/admin/orders/${order.id}`} className="font-mono font-bold text-[#126B9A] hover:underline">
                                                    {order.orderNumber}
                                                </Link>
                                                <p className="text-[11px] text-slate-500">
                                                    {order.currency} {Number(order.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </p>
                                            </div>
                                            <OrderStatusBadge status={order.status} label={order.statusLabel} />
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Card>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
