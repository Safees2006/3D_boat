import { PageHeader } from '@/components/admin/PageHeader';
import { RightDrawer } from '@/components/admin/RightDrawer';
import { OrderStatusBadge } from '@/components/admin/StatusIndicator';
import { DEFAULT_FISHING_BOAT_COLORS } from '@/config/fishing-boat-config';
import AdminLayout from '@/layouts/admin-layout';
import { loadImageFromUrl, stateFromConfigurationPayload } from '@/lib/customization-client';
import { type OrderStatusValue } from '@/types/admin';
import { type BoatConfigurationPayload, type BoatModelMetadata } from '@/types/configurator';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Banknote, Box, History, Lock, MessageSquare, Wrench } from 'lucide-react';
import { type ComponentProps, FormEvent, lazy, Suspense, useEffect, useMemo, useState } from 'react';

type OrderIsoDate = ComponentProps<typeof DateInput>['value'];

const BoatCanvasViewer = lazy(() =>
    import('@/components/configurator/BoatCanvasViewer').then((m) => ({
        default: m.BoatCanvasViewer,
    })),
);

interface OrderDetailData {
    id: number;
    orderNumber: string;
    status: OrderStatusValue;
    statusLabel: string;
    isTerminal: boolean;
    allowedTransitions: Array<{ status: OrderStatusValue; label: string; requiresReason: boolean }>;
    quotationId: number | null;
    quotationNumber: string | null;
    customizationRequestReference: string | null;
    boatCustomizationDraftId: number | null;
    designReference: string | null;
    currency: string;
    orderDate: string | null;
    estimatedProductionStartDate: string | null;
    actualProductionStartDate: string | null;
    estimatedCompletionDate: string | null;
    actualCompletionDate: string | null;
    deliveryDate: string | null;
    cancellationReason: string | null;
    subtotal: string;
    discountAmount: string;
    taxRate: string | null;
    taxAmount: string;
    grandTotal: string;
    advancePayment: string;
    remainingBalance: string;
    termsAndConditions: string | null;
    customerNotes: string | null;
    customerSnapshot: { full_name: string; phone_number: string; email?: string | null; address?: string | null };
    boatSnapshot: { name: string; model_number: string; material?: string | null };
    configuration: BoatConfigurationPayload;
    modelVersion: string;
    assetError: string | null;
    configuratorModel: BoatModelMetadata;
    previewImages: Array<{ uuid: string; angle: string; url: string }>;
    customLogo: { url: string } | null;
    items: Array<{ id: number; itemType: string; description: string; quantity: string; unitRate: string; amount: string }>;
    statusHistories: Array<{
        id: number;
        previousStatus: string | null;
        newStatus: string;
        changedBy: string;
        remarks: string | null;
        customerVisible: boolean;
        createdAt: string | null;
    }>;
    notes: Array<{ id: number; content: string; isEdited: boolean; authorName: string; createdAt: string | null }>;
}

interface AdminOrderShowProps {
    order: OrderDetailData;
}

export default function AdminOrderShow({ order }: AdminOrderShowProps) {
    const [statusDrawerOpen, setStatusDrawerOpen] = useState(false);
    const [paymentDrawerOpen, setPaymentDrawerOpen] = useState(false);
    const [savingStatus, setSavingStatus] = useState(false);
    const [savingPayment, setSavingPayment] = useState(false);
    const [paymentForm, setPaymentForm] = useState({
        price: order.grandTotal,
        advance_payment: order.advancePayment ?? '0.00',
    });
    const [noteText, setNoteText] = useState('');
    const [savingNote, setSavingNote] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);

    const [statusForm, setStatusForm] = useState({
        status: order.allowedTransitions[0]?.status ?? order.status,
        remarks: '',
        customer_visible: true,
        estimated_production_start_date: order.estimatedProductionStartDate ?? '',
        actual_production_start_date: order.actualProductionStartDate ?? '',
        estimated_completion_date: order.estimatedCompletionDate ?? '',
        actual_completion_date: order.actualCompletionDate ?? '',
        delivery_date: order.deliveryDate ?? '',
    });

    useEffect(() => {
        setStatusForm({
            status: order.allowedTransitions[0]?.status ?? order.status,
            remarks: '',
            customer_visible: true,
            estimated_production_start_date: order.estimatedProductionStartDate ?? '',
            actual_production_start_date: order.actualProductionStartDate ?? '',
            estimated_completion_date: order.estimatedCompletionDate ?? '',
            actual_completion_date: order.actualCompletionDate ?? '',
            delivery_date: order.deliveryDate ?? '',
        });
        setPaymentForm({
            price: order.grandTotal,
            advance_payment: order.advancePayment ?? '0.00',
        });
    }, [order]);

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

    const handlePaymentSubmit = (e: FormEvent) => {
        e.preventDefault();
        setSavingPayment(true);
        setErrors({});
        router.patch(`/admin/orders/${order.id}/payment`, paymentForm, {
            preserveScroll: true,
            onError: (errs) => setErrors(errs),
            onSuccess: () => setPaymentDrawerOpen(false),
            onFinish: () => setSavingPayment(false),
        });
    };

    const handleStatusSubmit = (e: FormEvent) => {
        e.preventDefault();
        setSavingStatus(true);
        setErrors({});
        router.patch(
            `/admin/orders/${order.id}/status`,
            {
                ...statusForm,
                estimated_production_start_date: statusForm.estimated_production_start_date || null,
                actual_production_start_date: statusForm.actual_production_start_date || null,
                estimated_completion_date: statusForm.estimated_completion_date || null,
                actual_completion_date: statusForm.actual_completion_date || null,
                delivery_date: statusForm.delivery_date || null,
            },
            {
                preserveScroll: true,
                onError: (errs) => setErrors(errs),
                onSuccess: () => setStatusDrawerOpen(false),
                onFinish: () => setSavingStatus(false),
            },
        );
    };

    const handleAddNote = (e: FormEvent) => {
        e.preventDefault();
        if (!noteText.trim()) return;
        setSavingNote(true);
        router.post(
            `/admin/orders/${order.id}/notes`,
            { content: noteText },
            {
                preserveScroll: true,
                onSuccess: () => setNoteText(''),
                onFinish: () => setSavingNote(false),
            },
        );
    };

    const selectedTransitionMeta = order.allowedTransitions.find((t) => t.status === statusForm.status);

    return (
        <AdminLayout
            title={order.orderNumber}
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Orders', href: '/admin/orders' },
                { title: order.orderNumber, href: `/admin/orders/${order.id}` },
            ]}
        >
            <Head title={`${order.orderNumber} — Order Details`} />

            <div className="space-y-6">
                <PageHeader
                    title={`${order.orderNumber} · ${order.boatSnapshot.name}`}
                    description={`Customer: ${order.customerSnapshot.full_name} · Confirmed ${order.orderDate ?? '—'} · ${
                        order.designReference ? `Design ${order.designReference}` : `Quotation ${order.quotationNumber ?? '—'}`
                    }`}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Link href="/admin/orders">
                                <Button label="Back to Orders" size="sm" variant="secondary" icon={<ArrowLeft className="h-3.5 w-3.5" />} />
                            </Link>
                            <Button
                                label="Update Payment"
                                size="sm"
                                variant="secondary"
                                icon={<Banknote className="h-3.5 w-3.5" />}
                                onClick={() => setPaymentDrawerOpen(true)}
                            />
                            {!order.isTerminal && order.allowedTransitions.length > 0 && (
                                <Button
                                    label="Update Production Status"
                                    size="sm"
                                    variant="primary"
                                    icon={<Wrench className="h-3.5 w-3.5" />}
                                    onClick={() => setStatusDrawerOpen(true)}
                                />
                            )}
                        </div>
                    }
                />

                <div className="grid gap-6 xl:grid-cols-12">
                    <div className="space-y-6 xl:col-span-8">
                        {/* Read-Only Approved 3D Preview */}
                        <Card padding={0} elevation="low" className="overflow-hidden">
                            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
                                <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                                    <Box className="h-4 w-4 text-[#0891B2]" />
                                    Accepted Read-Only 3D Vessel Build Spec
                                </span>
                                <div className="flex items-center gap-2">
                                    <Badge label={`Immutable v${order.modelVersion}`} variant="neutral" icon={<Lock className="h-3 w-3" />} />
                                    <OrderStatusBadge status={order.status} label={order.statusLabel} />
                                </div>
                            </div>
                            {order.configuratorModel.assetAvailable && order.configuratorModel.modelUrl ? (
                                <div className="h-[420px] w-full">
                                    <Suspense fallback={<div className="flex h-full items-center justify-center bg-slate-950 text-xs text-slate-300">Loading 3D preview...</div>}>
                                        <BoatCanvasViewer
                                            modelUrl={order.configuratorModel.modelUrl}
                                            modelName={`${order.boatSnapshot.name} (${order.orderNumber})`}
                                            materialVariant={viewerState.materialVariant ?? null}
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
                                <div className="flex h-60 flex-col items-center justify-center gap-2 bg-slate-950 p-6 text-center text-xs text-slate-300">
                                    <AlertTriangle className="h-7 w-7 text-amber-400" />
                                    <span>{order.assetError ?? 'Original GLB asset unavailable.'}</span>
                                </div>
                            )}
                        </Card>

                        {/* Accepted Order Pricing Breakdown */}
                        <Card padding={5} elevation="low">
                            <div className="mb-4 flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Immutable Accepted Pricing</h3>
                                <span className="text-xs text-slate-500">Locked at quotation acceptance ({order.currency})</span>
                            </div>

                            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/60">
                                        <tr>
                                            <th className="px-3 py-2.5 font-semibold">#</th>
                                            <th className="px-3 py-2.5 font-semibold">Description</th>
                                            <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                                            <th className="px-3 py-2.5 text-right font-semibold">Unit Rate</th>
                                            <th className="px-3 py-2.5 text-right font-semibold">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {order.items.map((item, idx) => (
                                            <tr key={item.id}>
                                                <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                                                <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white">{item.description}</td>
                                                <td className="px-3 py-2.5 text-right font-mono">{item.quantity}</td>
                                                <td className="px-3 py-2.5 text-right font-mono">{Number(item.unitRate).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900 dark:text-white">
                                                    {Number(item.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="mt-4 ml-auto max-w-xs space-y-1.5 text-xs">
                                <div className="flex justify-between text-slate-600 dark:text-slate-300">
                                    <span>Subtotal</span>
                                    <span className="font-mono">{order.currency} {Number(order.subtotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                </div>
                                {Number(order.discountAmount) > 0 && (
                                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                                        <span>Discount</span>
                                        <span className="font-mono">- {order.currency} {Number(order.discountAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                    </div>
                                )}
                                {order.taxRate !== null && Number(order.taxAmount) > 0 && (
                                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                                        <span>Tax ({order.taxRate}%)</span>
                                        <span className="font-mono">{order.currency} {Number(order.taxAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                    </div>
                                )}
                                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#092D40] dark:border-slate-800 dark:text-white">
                                    <span>Confirmed Order Price</span>
                                    <span className="font-mono">{order.currency} {Number(order.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                </div>
                                <div className="flex justify-between text-emerald-700 dark:text-emerald-300">
                                    <span>Advance Payment</span>
                                    <span className="font-mono">- {order.currency} {Number(order.advancePayment ?? '0').toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                </div>
                                <div className="flex justify-between border-t border-slate-200 pt-1.5 text-sm font-bold text-slate-900 dark:border-slate-800 dark:text-white">
                                    <span>Remaining Balance</span>
                                    <span className="font-mono">{order.currency} {Number(order.remainingBalance ?? order.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                </div>
                            </div>
                        </Card>

                        {/* Manufacturing & Delivery Notes */}
                        <Card padding={5} elevation="low">
                            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                                <MessageSquare className="h-4 w-4 text-[#0891B2]" />
                                Private Administrative &amp; Manufacturing Notes
                            </h3>
                            <form onSubmit={handleAddNote} className="space-y-3">
                                <TextArea
                                    label="Internal Yard Note"
                                    isLabelHidden
                                    rows={2}
                                    value={noteText}
                                    onChange={setNoteText}
                                    placeholder="Record internal yard scheduling or inspection notes (never visible to customers)..."
                                    width="100%"
                                />
                                <div className="flex justify-end">
                                    <Button label="Save Internal Note" type="submit" size="sm" variant="primary" isLoading={savingNote} isDisabled={!noteText.trim()} />
                                </div>
                            </form>

                            {order.notes.length > 0 && (
                                <div className="mt-4 space-y-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
                                    {order.notes.map((n) => (
                                        <div key={n.id} className="rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800/40">
                                            <p className="text-slate-800 dark:text-slate-200">{n.content}</p>
                                            <p className="mt-1 text-[11px] text-slate-400">
                                                {n.authorName} · {n.createdAt ? new Date(n.createdAt).toLocaleString() : '—'}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Card>
                    </div>

                    {/* Right Rail: Schedule Milestones, Customer, Links, Timeline */}
                    <div className="space-y-4 xl:col-span-4">
                        <Card padding={4} elevation="low">
                            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                Manufacturing &amp; Delivery Schedule
                            </h3>
                            <dl className="mt-3 space-y-2 text-xs">
                                <div className="flex justify-between">
                                    <dt className="text-slate-500">Order Date</dt>
                                    <dd className="font-medium text-slate-900 dark:text-white">{order.orderDate ?? '—'}</dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-slate-500">Est. Production Start</dt>
                                    <dd className="font-medium text-slate-900 dark:text-white">{order.estimatedProductionStartDate ?? '—'}</dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-slate-500">Actual Start</dt>
                                    <dd className="font-medium text-slate-900 dark:text-white">{order.actualProductionStartDate ?? '—'}</dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-slate-500">Est. Completion</dt>
                                    <dd className="font-medium text-slate-900 dark:text-white">{order.estimatedCompletionDate ?? '—'}</dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-slate-500">Actual Completion</dt>
                                    <dd className="font-medium text-slate-900 dark:text-white">{order.actualCompletionDate ?? '—'}</dd>
                                </div>
                                <div className="flex justify-between">
                                    <dt className="text-slate-500">Delivery Date</dt>
                                    <dd className="font-medium text-slate-900 dark:text-white">{order.deliveryDate ?? '—'}</dd>
                                </div>
                            </dl>
                            {order.cancellationReason && (
                                <div className="mt-3 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-800 dark:bg-rose-950/30 dark:text-rose-200">
                                    <strong>Cancellation Reason:</strong> {order.cancellationReason}
                                </div>
                            )}
                        </Card>

                        <Card padding={4} elevation="low">
                            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">Customer &amp; References</h3>
                            <div className="mt-2 space-y-1 text-xs">
                                <div className="font-semibold text-slate-900 dark:text-white">{order.customerSnapshot.full_name}</div>
                                <div className="text-slate-600 dark:text-slate-300">{order.customerSnapshot.phone_number}</div>
                                {order.customerSnapshot.email && <div className="text-slate-500">{order.customerSnapshot.email}</div>}
                                {order.customerSnapshot.address && <div className="text-slate-500">{order.customerSnapshot.address}</div>}
                                <div className="flex flex-wrap gap-2 pt-2">
                                    {order.boatCustomizationDraftId && order.designReference && (
                                        <Link
                                            href={`/admin/saved-designs/${order.boatCustomizationDraftId}`}
                                            className="font-mono font-semibold text-[#126B9A] hover:underline dark:text-cyan-300"
                                        >
                                            {order.designReference}
                                        </Link>
                                    )}
                                    {order.quotationId && order.quotationNumber && (
                                        <Link
                                            href={`/admin/quotations/${order.quotationId}`}
                                            className="font-mono font-semibold text-[#126B9A] hover:underline dark:text-cyan-300"
                                        >
                                            {order.quotationNumber}
                                        </Link>
                                    )}
                                    {order.customizationRequestReference && (
                                        <Link
                                            href={`/admin/customization-requests/${order.customizationRequestReference}`}
                                            className="font-mono font-semibold text-[#126B9A] hover:underline dark:text-cyan-300"
                                        >
                                            {order.customizationRequestReference}
                                        </Link>
                                    )}
                                </div>
                            </div>
                        </Card>

                        <Card padding={4} elevation="low">
                            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                <History className="h-3.5 w-3.5 text-[#0891B2]" /> Order Status History
                            </h3>
                            <div className="space-y-2.5 text-xs">
                                {order.statusHistories.map((h) => (
                                    <div key={h.id} className="border-l-2 border-[#0891B2]/40 pl-2.5">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-semibold capitalize text-slate-900 dark:text-white">
                                                {h.newStatus.replace(/_/g, ' ')}
                                            </span>
                                            {!h.customerVisible && <Badge label="Internal" variant="neutral" />}
                                        </div>
                                        {h.remarks && <p className="text-slate-600 dark:text-slate-300">{h.remarks}</p>}
                                        <p className="text-[11px] text-slate-400">
                                            {h.changedBy} · {h.createdAt ? new Date(h.createdAt).toLocaleString() : '—'}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>
                </div>
            </div>

            <RightDrawer
                open={statusDrawerOpen}
                onClose={() => setStatusDrawerOpen(false)}
                title="Update Production & Delivery Status"
                subtitle="Transitions follow explicit manufacturing milestones. Delivered and Cancelled orders cannot be reopened."
                isDirty={
                    statusDrawerOpen &&
                    (statusForm.status !== (order.allowedTransitions[0]?.status ?? order.status) ||
                        statusForm.estimated_production_start_date !== (order.estimatedProductionStartDate ?? '') ||
                        statusForm.actual_production_start_date !== (order.actualProductionStartDate ?? '') ||
                        statusForm.estimated_completion_date !== (order.estimatedCompletionDate ?? '') ||
                        statusForm.actual_completion_date !== (order.actualCompletionDate ?? '') ||
                        statusForm.delivery_date !== (order.deliveryDate ?? '') ||
                        statusForm.remarks !== '' ||
                        !statusForm.customer_visible)
                }
                isSubmitting={savingStatus}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" type="button" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : 'Save Status Update'}
                            type="submit"
                            form="order-status-drawer-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="order-status-drawer-form" onSubmit={handleStatusSubmit} className="space-y-4">
                    <Selector
                        label="Next Status"
                        isRequired
                        value={statusForm.status}
                        onChange={(val) => {
                            if (val) setStatusForm((p) => ({ ...p, status: val as OrderStatusValue }));
                        }}
                        options={order.allowedTransitions.map((t) => ({ value: t.status, label: t.label }))}
                        status={errors.status ? { type: 'error', message: errors.status } : undefined}
                        width="100%"
                    />

                    <div className="grid grid-cols-2 gap-3">
                        <DateInput
                            label="Est. Start Date"
                            hasClear
                            size="sm"
                            value={(statusForm.estimated_production_start_date || undefined) as OrderIsoDate}
                            onChange={(val) => setStatusForm((p) => ({ ...p, estimated_production_start_date: val ?? '' }))}
                            width="100%"
                        />
                        <DateInput
                            label="Actual Start Date"
                            hasClear
                            size="sm"
                            value={(statusForm.actual_production_start_date || undefined) as OrderIsoDate}
                            onChange={(val) => setStatusForm((p) => ({ ...p, actual_production_start_date: val ?? '' }))}
                            width="100%"
                        />
                        <DateInput
                            label="Est. Completion Date"
                            hasClear
                            size="sm"
                            value={(statusForm.estimated_completion_date || undefined) as OrderIsoDate}
                            onChange={(val) => setStatusForm((p) => ({ ...p, estimated_completion_date: val ?? '' }))}
                            width="100%"
                        />
                        <DateInput
                            label="Actual Completion"
                            hasClear
                            size="sm"
                            value={(statusForm.actual_completion_date || undefined) as OrderIsoDate}
                            onChange={(val) => setStatusForm((p) => ({ ...p, actual_completion_date: val ?? '' }))}
                            width="100%"
                        />
                    </div>

                    <DateInput
                        label="Delivery Date"
                        hasClear
                        size="sm"
                        value={(statusForm.delivery_date || undefined) as OrderIsoDate}
                        onChange={(val) => setStatusForm((p) => ({ ...p, delivery_date: val ?? '' }))}
                        width="100%"
                    />

                    <TextArea
                        label={selectedTransitionMeta?.requiresReason ? 'Cancellation Reason' : 'Milestone Remarks (Optional)'}
                        isRequired={Boolean(selectedTransitionMeta?.requiresReason)}
                        rows={3}
                        value={statusForm.remarks}
                        onChange={(val) => setStatusForm((p) => ({ ...p, remarks: val }))}
                        status={errors.remarks ? { type: 'error', message: errors.remarks } : undefined}
                        width="100%"
                    />

                    <CheckboxInput
                        label="Show milestone update on order timeline"
                        size="sm"
                        value={statusForm.customer_visible}
                        onChange={(checked) => setStatusForm((p) => ({ ...p, customer_visible: checked }))}
                    />
                </form>
            </RightDrawer>

            <RightDrawer
                open={paymentDrawerOpen}
                onClose={() => setPaymentDrawerOpen(false)}
                title="Update Price & Advance Payment"
                subtitle="Updates order total or advance received and recalculates the remaining balance automatically."
                isSubmitting={savingPayment}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" type="button" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : 'Save Payment'}
                            type="submit"
                            form="order-payment-drawer-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="order-payment-drawer-form" onSubmit={handlePaymentSubmit} className="space-y-4">
                    <TextInput
                        label={`Order Price (${order.currency})`}
                        isRequired
                        value={paymentForm.price}
                        onChange={(val) => setPaymentForm((p) => ({ ...p, price: val }))}
                        status={errors.price ? { type: 'error', message: errors.price } : undefined}
                        width="100%"
                    />
                    <TextInput
                        label={`Advance Payment (${order.currency})`}
                        isRequired
                        value={paymentForm.advance_payment}
                        onChange={(val) => setPaymentForm((p) => ({ ...p, advance_payment: val }))}
                        status={errors.advance_payment ? { type: 'error', message: errors.advance_payment } : undefined}
                        width="100%"
                    />
                </form>
            </RightDrawer>
        </AdminLayout>
    );
}
