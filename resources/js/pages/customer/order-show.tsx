import { OrderStatusBadge } from '@/components/admin/StatusIndicator';
import { DEFAULT_FISHING_BOAT_COLORS } from '@/config/fishing-boat-config';
import { CustomerLayout } from '@/layouts/customer-layout';
import { loadImageFromUrl, stateFromConfigurationPayload } from '@/lib/customization-client';
import { type OrderStatusValue } from '@/types/admin';
import { type BoatConfigurationPayload, type BoatModelMetadata } from '@/types/configurator';
import { Card } from '@astryxdesign/core/Card';
import { Head } from '@inertiajs/react';
import { Box, Calendar, CheckCircle2, History, PackageCheck } from 'lucide-react';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';

const BoatCanvasViewer = lazy(() =>
    import('@/components/configurator/BoatCanvasViewer').then((m) => ({
        default: m.BoatCanvasViewer,
    })),
);

const MILESTONES: Array<{ status: OrderStatusValue; label: string }> = [
    { status: 'confirmed', label: 'Confirmed' },
    { status: 'awaiting_production', label: 'Awaiting Production' },
    { status: 'in_production', label: 'In Production' },
    { status: 'quality_inspection', label: 'Quality Inspection' },
    { status: 'ready_for_delivery', label: 'Ready for Delivery' },
    { status: 'delivered', label: 'Delivered' },
];

interface CustomerOrderProps {
    order: {
        id: number;
        orderNumber: string;
        quotationNumber: string | null;
        customizationRequestReference: string | null;
        status: OrderStatusValue;
        statusLabel: string;
        currency: string;
        orderDate: string | null;
        estimatedCompletionDate: string | null;
        actualCompletionDate: string | null;
        deliveryDate: string | null;
        grandTotal: string;
        boatSnapshot: { name: string; model_number: string };
        customerSnapshot: { full_name: string; phone_number: string };
        configuration: BoatConfigurationPayload;
        modelVersion: string;
        assetError: string | null;
        configuratorModel: BoatModelMetadata;
        previewImages: Array<{ uuid: string; angle: string; url: string }>;
        customLogo: { url: string } | null;
        items: Array<{ id: number; description: string; quantity: string; unitRate: string; amount: string }>;
        timeline: Array<{ id: number; status: string; statusLabel: string; remarks: string | null; createdAt: string | null }>;
    };
}

export default function CustomerOrderShow({ order }: CustomerOrderProps) {
    const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);

    useEffect(() => {
        let active = true;
        if (order.customLogo?.url) {
            loadImageFromUrl(order.customLogo.url)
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
    }, [order.customLogo?.url]);

    const viewerState = useMemo(
        () =>
            stateFromConfigurationPayload(order.configuration, {
                ...DEFAULT_FISHING_BOAT_COLORS,
                ...order.configuratorModel.defaultColors,
            }),
        [order.configuration, order.configuratorModel.defaultColors],
    );

    const activeIndex = MILESTONES.findIndex((m) => m.status === order.status);

    return (
        <CustomerLayout>
            <Head title={`Order Tracking — ${order.orderNumber}`} />

            <section className="bg-marine-navy border-b border-slate-200 py-10 text-white">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold tracking-wider text-cyan-300 uppercase">
                                <PackageCheck className="h-3.5 w-3.5" />
                                Order {order.orderNumber}
                            </span>
                            <OrderStatusBadge status={order.status} label={order.statusLabel} />
                        </div>
                        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                            {order.boatSnapshot.name} ({order.boatSnapshot.model_number})
                        </h1>
                        <p className="mt-1 text-xs text-slate-200">
                            Ordered {order.orderDate ?? '—'} · Confirmed Total: {order.currency}{' '}
                            {Number(order.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </p>
                    </div>
                </div>
            </section>

            <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
                {order.status !== 'cancelled' && (
                    <Card padding={5} elevation="low">
                        <h2 className="mb-4 text-xs font-semibold tracking-wider text-slate-500 uppercase">Manufacturing &amp; Delivery Progress</h2>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                            {MILESTONES.map((step, idx) => {
                                const completed = activeIndex >= idx;
                                return (
                                    <div
                                        key={step.status}
                                        className={`rounded-xl border p-3 text-xs ${
                                            completed
                                                ? 'border-[#0891B2] bg-[#0891B2]/10 font-semibold text-[#092D40]'
                                                : 'border-slate-200 bg-slate-50 text-slate-400'
                                        }`}
                                    >
                                        <div className="flex items-center gap-1.5">
                                            <CheckCircle2 className={`h-4 w-4 ${completed ? 'text-[#0891B2]' : 'text-slate-300'}`} />
                                            <span>{step.label}</span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </Card>
                )}

                <div className="grid gap-6 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-8">
                        <Card padding={0} elevation="low" className="overflow-hidden">
                            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#092D40]">
                                    <Box className="h-4 w-4 text-[#0891B2]" />
                                    Confirmed 3D Vessel Build (v{order.modelVersion})
                                </span>
                            </div>
                            {order.configuratorModel.assetAvailable && order.configuratorModel.modelUrl ? (
                                <div className="h-[380px] w-full">
                                    <Suspense fallback={<div className="flex h-full items-center justify-center bg-slate-950 text-xs text-slate-300">Loading 3D preview...</div>}>
                                        <BoatCanvasViewer
                                            modelUrl={order.configuratorModel.modelUrl}
                                            modelName={order.boatSnapshot.name}
                                            colors={viewerState.colors}
                                            patternId={viewerState.patternId}
                                            boatName={viewerState.boatName}
                                            stickers={viewerState.stickers}
                                            customLogo={viewerState.customLogo}
                                            customLogoImage={logoImage}
                                            parts={order.configuratorModel.parts}
                                            designPatterns={order.configuratorModel.designPatterns}
                                            assetScale={order.configuratorModel.assetScale}
                                            assetOrientation={order.configuratorModel.assetOrientation}
                                            activePart="Hull_Main"
                                            readOnly={true}
                                        />
                                    </Suspense>
                                </div>
                            ) : (
                                <div className="p-6 text-center text-xs text-slate-500">{order.assetError ?? '3D preview unavailable.'}</div>
                            )}
                        </Card>

                        {order.previewImages.length > 0 && (
                            <Card padding={4} elevation="low">
                                <h3 className="mb-3 text-xs font-semibold tracking-wider text-slate-500 uppercase">Approved Boat Previews</h3>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                    {order.previewImages.map((p) => (
                                        <img key={p.uuid} src={p.url} alt={p.angle} className="h-28 w-full rounded-lg border border-slate-200 object-cover" />
                                    ))}
                                </div>
                            </Card>
                        )}
                    </div>

                    <div className="space-y-4 lg:col-span-4">
                        <Card padding={4} elevation="low">
                            <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                <Calendar className="h-3.5 w-3.5 text-[#0891B2]" /> Key Dates
                            </h3>
                            <dl className="mt-3 space-y-2 text-xs text-slate-700">
                                <div className="flex justify-between">
                                    <dt className="text-slate-500">Order Date</dt>
                                    <dd className="font-semibold text-[#092D40]">{order.orderDate ?? '—'}</dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-slate-500">Estimated Completion</dt>
                                    <dd className="font-semibold text-[#092D40]">{order.estimatedCompletionDate ?? 'Pending schedule'}</dd>
                                </div>
                                {order.actualCompletionDate && (
                                    <div className="flex justify-between">
                                        <dt className="text-slate-500">Completed On</dt>
                                        <dd className="font-semibold text-[#092D40]">{order.actualCompletionDate}</dd>
                                    </div>
                                )}
                                {order.deliveryDate && (
                                    <div className="flex justify-between">
                                        <dt className="text-slate-500">Delivery Date</dt>
                                        <dd className="font-semibold text-emerald-700">{order.deliveryDate}</dd>
                                    </div>
                                )}
                            </dl>
                        </Card>

                        <Card padding={4} elevation="low">
                            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase">
                                <History className="h-3.5 w-3.5 text-[#0891B2]" /> Progress Timeline
                            </h3>
                            <div className="space-y-3 text-xs">
                                {order.timeline.map((item) => (
                                    <div key={item.id} className="border-l-2 border-[#0891B2]/50 pl-3">
                                        <div className="font-semibold text-[#092D40]">{item.statusLabel}</div>
                                        {item.remarks && <p className="mt-0.5 text-slate-600">{item.remarks}</p>}
                                        <p className="mt-0.5 text-[11px] text-slate-400">
                                            {item.createdAt ? new Date(item.createdAt).toLocaleString() : '—'}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>
                </div>
            </div>
        </CustomerLayout>
    );
}
