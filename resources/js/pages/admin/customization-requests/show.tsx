import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { RequestStatusBadge } from '@/components/admin/StatusBadge';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { DESIGN_PATTERNS } from '@/config/design-patterns';
import { DEFAULT_FISHING_BOAT_COLORS, FISHING_BOAT_PARTS } from '@/config/fishing-boat-config';
import { STICKER_CATALOG } from '@/config/sticker-catalog';
import AdminLayout from '@/layouts/admin-layout';
import { loadImageFromUrl, stateFromConfigurationPayload } from '@/lib/customization-client';
import { AdminRequestDetail, AdminReviewerOption, AdminStatusTransitionOption } from '@/types/admin';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Box,
    Calendar,
    CheckCircle2,
    Download,
    FileText,
    History,
    Lock,
    Mail,
    MapPin,
    MessageSquare,
    Pencil,
    Phone,
    Send,
    UserCheck,
    XCircle,
} from 'lucide-react';
import { FormEvent, lazy, Suspense, useEffect, useMemo, useState } from 'react';

const BoatCanvasViewer = lazy(() =>
    import('@/components/configurator/BoatCanvasViewer').then((m) => ({
        default: m.BoatCanvasViewer,
    })),
);

interface RequestShowProps {
    requestDetail: AdminRequestDetail;
    reviewers: AdminReviewerOption[];
    backQuery: string;
}

export default function AdminCustomizationRequestShow({ requestDetail, reviewers, backQuery }: RequestShowProps) {
    const canAssign = true;
    const canNotes = true;
    const canExport = true;

    const backHref = `/admin/customization-requests${backQuery ? `?${backQuery}` : ''}`;

    const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);
    const [pendingTransition, setPendingTransition] = useState<AdminStatusTransitionOption | null>(null);
    const [transitionProcessing, setTransitionProcessing] = useState(false);

    const [selectedReviewerId, setSelectedReviewerId] = useState<string>(
        requestDetail.assignedReviewer ? String(requestDetail.assignedReviewer.id) : '',
    );
    const [assigning, setAssigning] = useState(false);

    const [editingNoteId, setEditingNoteId] = useState<number | null>(null);
    const [editingNoteContent, setEditingNoteContent] = useState('');

    const noteForm = useForm({
        content: '',
    });

    useEffect(() => {
        let active = true;
        if (requestDetail.customLogo?.url) {
            loadImageFromUrl(requestDetail.customLogo.url)
                .then((img) => {
                    if (active) setLogoImage(img);
                })
                .catch(() => {
                    if (active) setLogoImage(null);
                });
        } else {
            setLogoImage(null);
        }

        return () => {
            active = false;
        };
    }, [requestDetail.customLogo?.url]);

    useEffect(() => {
        setSelectedReviewerId(requestDetail.assignedReviewer ? String(requestDetail.assignedReviewer.id) : '');
    }, [requestDetail.assignedReviewer]);

    const viewerState = useMemo(
        () =>
            stateFromConfigurationPayload(requestDetail.configuration, {
                ...DEFAULT_FISHING_BOAT_COLORS,
                ...requestDetail.configuratorModel.defaultColors,
            }),
        [requestDetail.configuration, requestDetail.configuratorModel.defaultColors],
    );

    const patternMeta = DESIGN_PATTERNS.find((p) => p.id === requestDetail.configuration.designPattern?.patternId);

    const handleAssignReviewer = (nextId: string) => {
        setSelectedReviewerId(nextId);
        setAssigning(true);
        router.patch(
            `/admin/customization-requests/${requestDetail.referenceNumber}/assignment`,
            {
                assigned_to: nextId ? Number(nextId) : null,
            },
            {
                preserveScroll: true,
                onFinish: () => setAssigning(false),
            },
        );
    };

    const handleConfirmTransition = (reason: string) => {
        if (!pendingTransition) return;
        setTransitionProcessing(true);
        router.patch(
            `/admin/customization-requests/${requestDetail.referenceNumber}/status`,
            {
                status: pendingTransition.status,
                expected_current_status: requestDetail.status,
                reason: reason || undefined,
            },
            {
                preserveScroll: true,
                onFinish: () => {
                    setTransitionProcessing(false);
                    setPendingTransition(null);
                },
            },
        );
    };

    const handleAddNote = (e: FormEvent) => {
        e.preventDefault();
        noteForm.post(`/admin/customization-requests/${requestDetail.referenceNumber}/notes`, {
            preserveScroll: true,
            onSuccess: () => noteForm.reset(),
        });
    };

    const handleUpdateNote = (noteId: number) => {
        if (editingNoteContent.trim().length < 2) return;
        router.patch(
            `/admin/customization-requests/${requestDetail.referenceNumber}/notes/${noteId}`,
            { content: editingNoteContent },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setEditingNoteId(null);
                    setEditingNoteContent('');
                },
            },
        );
    };

    const transitionVariant = (status: string): 'primary' | 'danger' | 'warning' => {
        if (status === 'rejected' || status === 'cancelled') return 'danger';
        if (status === 'changes_requested') return 'warning';
        return 'primary';
    };

    return (
        <AdminLayout
            title={`Request ${requestDetail.referenceNumber}`}
            breadcrumbs={[
                { title: 'Admin', href: '/admin/dashboard' },
                { title: 'Customization Requests', href: backHref },
                { title: requestDetail.referenceNumber, href: `/admin/customization-requests/${requestDetail.referenceNumber}` },
            ]}
        >
            <Head title={`${requestDetail.referenceNumber} — Customization Request Review`} />

            <div className="space-y-6">
                {/* Top Action Bar */}
                <Card padding={4} elevation="low">
                    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                        <div className="flex flex-wrap items-center gap-3">
                            <Button
                                label="Back to List"
                                size="sm"
                                variant="secondary"
                                icon={<ArrowLeft className="h-3.5 w-3.5" />}
                                onClick={() => router.visit(backHref)}
                            />

                            <div>
                                <div className="flex flex-wrap items-center gap-2.5">
                                    <span className="font-mono text-base font-bold text-[#092D40] dark:text-sky-300">
                                        {requestDetail.referenceNumber}
                                    </span>
                                    <RequestStatusBadge status={requestDetail.status} label={requestDetail.statusLabel} />
                                    <Badge
                                        variant="neutral"
                                        icon={<Lock className="h-3 w-3" />}
                                        label={`Immutable Customer Snapshot (v${requestDetail.modelVersion})`}
                                    />
                                </div>
                                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                    Submitted {requestDetail.submittedAt ? new Date(requestDetail.submittedAt).toLocaleString() : '—'} · Last Updated{' '}
                                    {requestDetail.updatedAt ? new Date(requestDetail.updatedAt).toLocaleString() : '—'}
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {requestDetail.canCreateQuotation && (
                                <Link href={`/admin/quotations/create/${requestDetail.referenceNumber}`}>
                                    <Button
                                        label="Create Quotation"
                                        size="sm"
                                        variant="primary"
                                        icon={<FileText className="h-3.5 w-3.5" />}
                                    />
                                </Link>
                            )}

                            {requestDetail.quotations && requestDetail.quotations.length > 0 && (
                                <Link href={`/admin/quotations/${requestDetail.quotations[0].id}`}>
                                    <Button
                                        label={`View Quotation (${requestDetail.quotations[0].quotationNumber})`}
                                        size="sm"
                                        variant="secondary"
                                    />
                                </Link>
                            )}

                            {requestDetail.linkedOrder && (
                                <Link href={`/admin/orders/${requestDetail.linkedOrder.id}`}>
                                    <Button
                                        label={`Order ${requestDetail.linkedOrder.orderNumber}`}
                                        size="sm"
                                        variant="secondary"
                                    />
                                </Link>
                            )}

                            {canExport && (
                                <Button
                                    label="Download PDF Summary"
                                    href={requestDetail.pdfDownloadUrl}
                                    size="sm"
                                    variant="secondary"
                                    icon={<FileText className="h-3.5 w-3.5 text-[#0891B2]" />}
                                />
                            )}

                            {requestDetail.allowedTransitions.map((transition) => {
                                const labelText =
                                    transition.status === 'under_review'
                                        ? requestDetail.status === 'changes_requested'
                                            ? 'Resume Review'
                                            : 'Start Review'
                                        : transition.label;
                                const btnVariant =
                                    transition.status === 'rejected'
                                        ? 'destructive'
                                        : transition.status === 'cancelled'
                                          ? 'secondary'
                                          : 'primary';

                                return (
                                    <Button
                                        key={transition.status}
                                        label={labelText}
                                        size="sm"
                                        variant={btnVariant}
                                        icon={
                                            transition.status === 'approved' ? (
                                                <CheckCircle2 className="h-3.5 w-3.5" />
                                            ) : transition.status === 'rejected' ? (
                                                <XCircle className="h-3.5 w-3.5" />
                                            ) : undefined
                                        }
                                        onClick={() => setPendingTransition(transition)}
                                    />
                                );
                            })}
                        </div>
                    </div>
                </Card>

                {/* Read-Only 3D Viewer + Review Control Rail */}
                <div className="grid gap-6 xl:grid-cols-12">
                    <div className="space-y-4 xl:col-span-8">
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
                                <div className="flex items-center gap-2">
                                    <Box className="h-4 w-4 text-[#0891B2]" />
                                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Read-Only 3D Configuration Preview</h2>
                                </div>
                                <span className="text-xs text-slate-500 dark:text-slate-400">
                                    {requestDetail.boatSnapshot.name} · Asset v{requestDetail.modelVersion}
                                </span>
                            </div>

                            {requestDetail.configuratorModel.assetAvailable && requestDetail.configuratorModel.modelUrl ? (
                                <div className="h-[440px] w-full sm:h-[520px]">
                                    <Suspense
                                        fallback={
                                            <div className="flex h-full w-full items-center justify-center bg-slate-950 text-xs text-slate-300">
                                                Loading 3D vessel model...
                                            </div>
                                        }
                                    >
                                        <BoatCanvasViewer
                                            key={`${requestDetail.referenceNumber}-${requestDetail.modelVersion}`}
                                            modelUrl={requestDetail.configuratorModel.modelUrl}
                                            modelName={`${requestDetail.boatSnapshot.name} (${requestDetail.referenceNumber})`}
                                            colors={viewerState.colors}
                                            patternId={viewerState.patternId}
                                            boatName={viewerState.boatName}
                                            stickers={viewerState.stickers}
                                            customLogo={viewerState.customLogo}
                                            customLogoImage={logoImage}
                                            parts={requestDetail.configuratorModel.parts}
                                            designPatterns={requestDetail.configuratorModel.designPatterns}
                                            assetScale={requestDetail.configuratorModel.assetScale}
                                            assetOrientation={requestDetail.configuratorModel.assetOrientation}
                                            activePart="Hull_Main"
                                            readOnly={true}
                                        />
                                    </Suspense>
                                </div>
                            ) : (
                                <div className="flex h-80 flex-col items-center justify-center gap-3 bg-slate-950 px-6 text-center text-white">
                                    <AlertTriangle className="h-10 w-10 text-amber-400" />
                                    <h3 className="text-base font-semibold">Original 3D Model Asset Unavailable</h3>
                                    <p className="max-w-md text-xs text-slate-300">
                                        {requestDetail.assetError ??
                                            'The original GLB file referenced by this request is unavailable and was intentionally not replaced with a newer model version.'}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Preview Gallery */}
                        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                            <div className="mb-4 flex items-center justify-between">
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Stored 3D Preview Gallery</h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        Rendered snapshots captured at submission time ({requestDetail.previews.length} available).
                                    </p>
                                </div>
                            </div>

                            {requestDetail.previews.length === 0 ? (
                                <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                                    No rendered preview images were attached to this request.
                                </p>
                            ) : (
                                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                    {requestDetail.previews.map((preview) => (
                                        <div
                                            key={preview.uuid}
                                            className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50"
                                        >
                                            <img
                                                src={preview.url}
                                                alt={`${preview.angle} preview`}
                                                className="aspect-[16/10] w-full bg-slate-950 object-cover"
                                            />
                                            <div className="flex items-center justify-between px-3 py-2">
                                                <span className="text-xs font-semibold text-slate-800 capitalize dark:text-slate-200">
                                                    {preview.angle} View
                                                </span>
                                                {canExport && (
                                                    <a
                                                        href={preview.downloadUrl}
                                                        className="inline-flex items-center gap-1 text-xs font-medium text-[#126B9A] hover:underline dark:text-sky-400"
                                                    >
                                                        <Download className="h-3.5 w-3.5" />
                                                        Download
                                                    </a>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </section>
                    </div>

                    {/* Right Column: Assignment, Customer, Boat */}
                    <div className="space-y-5 xl:col-span-4">
                        {/* Reviewer Assignment */}
                        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                            <div className="mb-3 flex items-center gap-2">
                                <UserCheck className="h-4 w-4 text-[#0891B2]" />
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Reviewer Assignment</h3>
                            </div>

                            {canAssign ? (
                                <div className="space-y-2">
                                    <Selector
                                        label="Assign reviewer"
                                        isLabelHidden
                                        value={selectedReviewerId || '__unassigned__'}
                                        isDisabled={assigning}
                                        isLoading={assigning}
                                        onChange={(val) => handleAssignReviewer(!val || val === '__unassigned__' ? '' : val)}
                                        options={[
                                            { value: '__unassigned__', label: 'Unassigned' },
                                            ...reviewers.map((rev) => ({ value: String(rev.id), label: rev.name })),
                                        ]}
                                        width="100%"
                                    />
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        {assigning ? 'Updating reviewer assignment...' : 'Only active Admin users can be assigned.'}
                                    </p>
                                </div>
                            ) : (
                                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                                    {requestDetail.assignedReviewer?.name ?? 'Unassigned'}
                                </p>
                            )}

                            {/* Decision Audit Summary */}
                            <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
                                {requestDetail.auditMeta.reviewedBy && (
                                    <p>
                                        Reviewed by <strong>{requestDetail.auditMeta.reviewedBy}</strong>
                                    </p>
                                )}
                                {requestDetail.auditMeta.approvedBy && (
                                    <p className="text-emerald-700 dark:text-emerald-400">
                                        Approved by <strong>{requestDetail.auditMeta.approvedBy}</strong> on{' '}
                                        {requestDetail.auditMeta.approvedAt ? new Date(requestDetail.auditMeta.approvedAt).toLocaleString() : ''}
                                    </p>
                                )}
                                {requestDetail.auditMeta.rejectedBy && (
                                    <p className="text-rose-700 dark:text-rose-400">
                                        Rejected by <strong>{requestDetail.auditMeta.rejectedBy}</strong> on{' '}
                                        {requestDetail.auditMeta.rejectedAt ? new Date(requestDetail.auditMeta.rejectedAt).toLocaleString() : ''}
                                    </p>
                                )}
                                {requestDetail.auditMeta.cancelledBy && (
                                    <p>
                                        Cancelled by <strong>{requestDetail.auditMeta.cancelledBy}</strong>
                                    </p>
                                )}
                            </div>
                        </section>

                        {/* Customer Snapshot */}
                        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                            <div className="mb-3 flex items-center justify-between">
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Customer Information</h3>
                                {requestDetail.customer && (
                                    <Link
                                        href={`/admin/customers/${requestDetail.customer.id}`}
                                        className="text-xs font-semibold text-[#126B9A] hover:underline dark:text-sky-400"
                                    >
                                        View Profile
                                    </Link>
                                )}
                            </div>

                            <div className="space-y-2.5 text-xs">
                                <p className="text-sm font-bold text-slate-900 dark:text-white">{requestDetail.customerSnapshot.full_name}</p>
                                <p className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                                    <Phone className="h-3.5 w-3.5 text-[#0891B2]" />
                                    {requestDetail.customerSnapshot.phone_number}
                                </p>
                                <p className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                                    <Mail className="h-3.5 w-3.5 text-[#0891B2]" />
                                    {requestDetail.customerSnapshot.email ?? 'Not provided'}
                                </p>
                                <p className="flex items-start gap-2 text-slate-700 dark:text-slate-300">
                                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0891B2]" />
                                    <span>{requestDetail.customerSnapshot.address ?? 'Not provided'}</span>
                                </p>
                            </div>

                            {requestDetail.additionalRequirements && (
                                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-700 dark:bg-slate-800/60">
                                    <p className="font-semibold text-slate-800 dark:text-slate-200">Additional Requirements / Notes</p>
                                    <p className="mt-1 whitespace-pre-wrap text-slate-600 dark:text-slate-300">
                                        {requestDetail.additionalRequirements}
                                    </p>
                                </div>
                            )}
                        </section>

                        {/* Boat Model Snapshot */}
                        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Boat Specifications</h3>
                            <dl className="grid grid-cols-2 gap-3 text-xs">
                                <div>
                                    <dt className="text-slate-500 dark:text-slate-400">Model Name</dt>
                                    <dd className="font-semibold text-slate-900 dark:text-white">{requestDetail.boatSnapshot.name}</dd>
                                </div>
                                <div>
                                    <dt className="text-slate-500 dark:text-slate-400">Model Number</dt>
                                    <dd className="font-semibold text-slate-900 dark:text-white">{requestDetail.boatSnapshot.model_number}</dd>
                                </div>
                                <div>
                                    <dt className="text-slate-500 dark:text-slate-400">Category</dt>
                                    <dd className="font-semibold text-slate-900 dark:text-white">
                                        {requestDetail.boatSnapshot.category ?? 'FRP Fishing Boat'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-slate-500 dark:text-slate-400">GLB Asset Version</dt>
                                    <dd className="font-mono font-semibold text-slate-900 dark:text-white">{requestDetail.modelVersion}</dd>
                                </div>
                                {requestDetail.boatSnapshot.dimensions && (
                                    <div className="col-span-2">
                                        <dt className="text-slate-500 dark:text-slate-400">Dimensions (L × B × D)</dt>
                                        <dd className="font-semibold text-slate-900 dark:text-white">
                                            {requestDetail.boatSnapshot.dimensions.length ?? '—'} ×{' '}
                                            {requestDetail.boatSnapshot.dimensions.width ?? '—'} ×{' '}
                                            {requestDetail.boatSnapshot.dimensions.height ?? '—'} {requestDetail.boatSnapshot.dimensions.unit ?? 'm'}
                                        </dd>
                                    </div>
                                )}
                                {requestDetail.boatSnapshot.material && (
                                    <div className="col-span-2">
                                        <dt className="text-slate-500 dark:text-slate-400">Hull Material</dt>
                                        <dd className="font-semibold text-slate-900 dark:text-white">{requestDetail.boatSnapshot.material}</dd>
                                    </div>
                                )}
                            </dl>
                        </section>
                    </div>
                </div>

                {/* Detailed Customization Spec Breakdown */}
                <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">Submitted Customization Specification</h3>

                    <div className="grid gap-6 lg:grid-cols-3">
                        {/* Boat Part Colours */}
                        <div>
                            <h4 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                Hull & Component Colours
                            </h4>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1">
                                {FISHING_BOAT_PARTS.map((part) => {
                                    const hex = requestDetail.configuration.colors[part.key] ?? part.defaultColor;
                                    return (
                                        <div
                                            key={part.key}
                                            className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-1.5 text-xs dark:border-slate-800"
                                        >
                                            <span className="font-medium text-slate-700 dark:text-slate-300">{part.label}</span>
                                            <span className="inline-flex items-center gap-2 font-mono font-semibold text-slate-900 dark:text-white">
                                                <span
                                                    className="h-4 w-4 rounded border border-slate-300 shadow-xs"
                                                    style={{ backgroundColor: hex }}
                                                />
                                                {hex}
                                            </span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Pattern & Boat Name */}
                        <div className="space-y-5">
                            <div>
                                <h4 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                    Design Pattern
                                </h4>
                                <div className="space-y-2 rounded-lg border border-slate-100 p-3.5 text-xs dark:border-slate-800">
                                    <p className="font-semibold text-slate-900 dark:text-white">
                                        {patternMeta?.name ?? requestDetail.configuration.designPattern.patternId}
                                    </p>
                                    <div className="flex flex-wrap gap-3 pt-1">
                                        {[
                                            ['Primary', requestDetail.configuration.designPattern.primaryColor],
                                            ['Secondary', requestDetail.configuration.designPattern.secondaryColor],
                                            ['Accent', requestDetail.configuration.designPattern.accentColor],
                                        ].map(([label, hex]) => (
                                            <span key={label} className="inline-flex items-center gap-1.5 font-mono">
                                                <span className="h-3.5 w-3.5 rounded-full border border-slate-300" style={{ backgroundColor: hex }} />
                                                {label}: {hex}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div>
                                <h4 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                    Boat Name Typography & Placement
                                </h4>
                                <div className="space-y-1.5 rounded-lg border border-slate-100 p-3.5 text-xs dark:border-slate-800">
                                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                                        {requestDetail.configuration.boatName.text || 'None specified'}
                                    </p>
                                    {requestDetail.configuration.boatName.text && (
                                        <p className="text-slate-600 dark:text-slate-300">
                                            Font: {requestDetail.configuration.boatName.fontFamily} · Weight:{' '}
                                            {requestDetail.configuration.boatName.fontWeight} · Size: {requestDetail.configuration.boatName.fontSize}
                                            px · Side: {requestDetail.configuration.boatName.side}
                                        </p>
                                    )}
                                    <p className="text-slate-500 dark:text-slate-400">
                                        Position: X {requestDetail.configuration.boatName.positionX}% · Y{' '}
                                        {requestDetail.configuration.boatName.positionY}% · Rotation: {requestDetail.configuration.boatName.rotation}°
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Stickers & Custom Logo */}
                        <div className="space-y-5">
                            <div>
                                <h4 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                    Stickers ({requestDetail.configuration.stickers.length})
                                </h4>
                                {requestDetail.configuration.stickers.length === 0 ? (
                                    <p className="rounded-lg border border-dashed border-slate-200 px-3.5 py-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                                        No hull stickers placed.
                                    </p>
                                ) : (
                                    <div className="space-y-2">
                                        {requestDetail.configuration.stickers.map((stk) => {
                                            const meta = STICKER_CATALOG.find((s) => s.id === stk.stickerId);
                                            return (
                                                <div
                                                    key={stk.id}
                                                    className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-xs dark:border-slate-800"
                                                >
                                                    <div>
                                                        <p className="font-semibold text-slate-800 dark:text-slate-200">
                                                            {meta?.name ?? stk.stickerId}
                                                        </p>
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                            Side: {stk.side} · Pos ({stk.positionX}%, {stk.positionY}%) · Size {stk.size}% ·{' '}
                                                            {stk.rotation}°
                                                        </p>
                                                    </div>
                                                    <span
                                                        className="h-4 w-4 shrink-0 rounded-full border border-slate-300"
                                                        style={{ backgroundColor: stk.color }}
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>

                            <div>
                                <h4 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                    Uploaded Custom Logo
                                </h4>
                                {requestDetail.customLogo && requestDetail.configuration.customLogo ? (
                                    <div className="space-y-3 rounded-lg border border-slate-200 p-3.5 text-xs dark:border-slate-700">
                                        <div className="flex items-center gap-3">
                                            <img
                                                src={requestDetail.customLogo.url}
                                                alt="Customer Logo"
                                                className="h-14 w-14 rounded-lg border border-slate-200 bg-white object-contain p-1 dark:border-slate-700"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate font-semibold text-slate-900 dark:text-white">
                                                    {requestDetail.configuration.customLogo.fileName}
                                                </p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                    Pos ({requestDetail.configuration.customLogo.positionX}%,{' '}
                                                    {requestDetail.configuration.customLogo.positionY}%) · Scale{' '}
                                                    {requestDetail.configuration.customLogo.size}% · Side:{' '}
                                                    {requestDetail.configuration.customLogo.side}
                                                </p>
                                            </div>
                                        </div>
                                        {canExport && (
                                            <a
                                                href={requestDetail.customLogo.downloadUrl}
                                                className="inline-flex items-center gap-1.5 font-semibold text-[#126B9A] hover:underline dark:text-sky-400"
                                            >
                                                <Download className="h-3.5 w-3.5" />
                                                Download Original Custom Logo
                                            </a>
                                        )}
                                    </div>
                                ) : (
                                    <p className="rounded-lg border border-dashed border-slate-200 px-3.5 py-4 text-xs text-slate-500 dark:border-slate-700 dark:text-slate-400">
                                        No custom logo uploaded.
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>
                </section>

                {/* Internal Notes & Full Audit History */}
                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Private Internal Notes */}
                    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                            <div className="flex items-center gap-2">
                                <MessageSquare className="h-4 w-4 text-[#0891B2]" />
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                    Private Internal Notes ({requestDetail.notes.length})
                                </h3>
                            </div>
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Admin Only</span>
                        </div>

                        <div className="space-y-3">
                            {requestDetail.notes.length === 0 ? (
                                <p className="py-4 text-xs text-slate-500 dark:text-slate-400">
                                    No internal notes added yet. Notes recorded here are never exposed to customers.
                                </p>
                            ) : (
                                requestDetail.notes.map((note) => {
                                    const canEditThisNote = canNotes;
                                    const isEditing = editingNoteId === note.id;

                                    return (
                                        <div
                                            key={note.id}
                                            className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs dark:border-slate-800 dark:bg-slate-800/50"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-semibold text-slate-900 dark:text-white">
                                                    {note.author?.name ?? 'Administrator'}
                                                </span>
                                                <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                                                    {note.isEdited && <span className="italic">(edited)</span>}
                                                    <span>{note.createdAt ? new Date(note.createdAt).toLocaleString() : ''}</span>
                                                    {canEditThisNote && !isEditing && (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setEditingNoteId(note.id);
                                                                setEditingNoteContent(note.content);
                                                            }}
                                                            className="text-[#126B9A] hover:underline dark:text-sky-400"
                                                            aria-label="Edit note"
                                                        >
                                                            <Pencil className="h-3 w-3" />
                                                        </button>
                                                    )}
                                                </div>
                                            </div>

                                            {isEditing ? (
                                                <div className="mt-2 space-y-2">
                                                    <TextArea
                                                        label="Edit internal note"
                                                        isLabelHidden
                                                        rows={2}
                                                        value={editingNoteContent}
                                                        onChange={setEditingNoteContent}
                                                        width="100%"
                                                    />
                                                    <div className="flex justify-end gap-2">
                                                        <Button label="Cancel" size="sm" variant="secondary" onClick={() => setEditingNoteId(null)} />
                                                        <Button label="Save Note" size="sm" variant="primary" onClick={() => handleUpdateNote(note.id)} />
                                                    </div>
                                                </div>
                                            ) : (
                                                <p className="mt-1.5 whitespace-pre-wrap text-slate-700 dark:text-slate-300">{note.content}</p>
                                            )}
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {canNotes && (
                            <form onSubmit={handleAddNote} className="mt-4 space-y-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                                <TextArea
                                    label="Internal Note"
                                    isLabelHidden
                                    rows={3}
                                    value={noteForm.data.content}
                                    onChange={(value) => noteForm.setData('content', value)}
                                    placeholder="Add an internal production or engineering note..."
                                    isRequired
                                    status={noteForm.errors.content ? { type: 'error', message: noteForm.errors.content } : undefined}
                                    width="100%"
                                />
                                <div className="flex justify-end">
                                    <Button
                                        label={noteForm.processing ? 'Posting...' : 'Add Internal Note'}
                                        type="submit"
                                        size="sm"
                                        variant="primary"
                                        isLoading={noteForm.processing}
                                        icon={<Send className="h-3.5 w-3.5" />}
                                    />
                                </div>
                            </form>
                        )}
                    </section>

                    {/* Immutable Audit History & Activity Timeline */}
                    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                            <History className="h-4 w-4 text-[#0891B2]" />
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Audit History & Activity Timeline</h3>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <p className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                    Status Transitions
                                </p>
                                <div className="space-y-2.5">
                                    {requestDetail.statusHistories.map((item) => (
                                        <div key={item.id} className="rounded-lg border border-slate-100 p-3 text-xs dark:border-slate-800">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white">
                                                    {item.previousStatusLabel ? (
                                                        <span>
                                                            {item.previousStatusLabel} → {item.newStatusLabel}
                                                        </span>
                                                    ) : (
                                                        <span>{item.newStatusLabel}</span>
                                                    )}
                                                </div>
                                                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                                                    <Calendar className="h-3 w-3" />
                                                    {item.createdAt ? new Date(item.createdAt).toLocaleString() : '—'}
                                                </span>
                                            </div>
                                            {item.remarks && <p className="mt-1 text-slate-600 dark:text-slate-300">{item.remarks}</p>}
                                            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">By {item.changedBy}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {requestDetail.activityLogs.length > 0 && (
                                <div className="border-t border-slate-100 pt-4 dark:border-slate-800">
                                    <p className="mb-2 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                        Activity Log
                                    </p>
                                    <ol className="space-y-2.5 border-l-2 border-[#0891B2]/40 pl-3.5 text-xs">
                                        {requestDetail.activityLogs.map((log) => (
                                            <li key={log.id}>
                                                <p className="font-medium text-slate-800 dark:text-slate-200">{log.description}</p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                    {log.actorName} · {log.createdAt ? new Date(log.createdAt).toLocaleString() : '—'}
                                                </p>
                                            </li>
                                        ))}
                                    </ol>
                                </div>
                            )}
                        </div>
                    </section>
                </div>
            </div>

            <ConfirmActionDialog
                open={pendingTransition !== null}
                onOpenChange={(open) => !open && setPendingTransition(null)}
                title={pendingTransition ? `Mark Request as ${pendingTransition.label}?` : 'Confirm Action'}
                description={
                    pendingTransition?.status === 'approved'
                        ? 'Approving confirms the technical review of this boat customization. It does not automatically create a production order or invoice.'
                        : pendingTransition?.requiresReason
                          ? `Please provide a clear reason before marking ${requestDetail.referenceNumber} as ${pendingTransition.label}.`
                          : `Transition request ${requestDetail.referenceNumber} to ${pendingTransition?.label}.`
                }
                confirmLabel={pendingTransition?.label ?? 'Confirm'}
                variant={pendingTransition ? transitionVariant(pendingTransition.status) : 'primary'}
                requireReason={pendingTransition?.requiresReason ?? false}
                reasonLabel={pendingTransition?.requiresReason ? 'Required Reason' : 'Optional Remarks'}
                processing={transitionProcessing}
                onConfirm={handleConfirmTransition}
            />
        </AdminLayout>
    );
}
