import { Button } from '@astryxdesign/core/Button';
import { CustomerLayout } from '@/layouts/customer-layout';
import { ApiRequestError, deleteCustomizationDraft } from '@/lib/customization-client';
import { OrderStatusBadge, QuotationStatusBadge } from '@/components/admin/StatusIndicator';
import { type OrderStatusValue, type QuotationStatusValue } from '@/types/admin';
import { Badge } from '@astryxdesign/core/Badge';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, Bookmark, CheckCircle2, Compass, FileCheck2, FileText, PackageCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';

interface SavedDraftSummary {
    id: number;
    title: string | null;
    modelVersion: string;
    updatedAt: string | null;
    expiresAt: string | null;
    boatModel: {
        name: string;
        slug: string;
        modelNumber: string;
        thumbnailUrl: string | null;
        isAvailable: boolean;
    } | null;
    assetAvailable: boolean;
    patternId: string;
    boatNameText: string;
    hullColor: string;
}

interface SubmittedRequestSummary {
    id: number;
    referenceNumber: string;
    status: string;
    statusLabel: string;
    submittedAt: string;
    boatName: string;
    modelNumber: string;
    customBoatName: string;
}

interface CustomerQuotationSummary {
    id: number;
    quotationNumber: string;
    status: QuotationStatusValue;
    statusLabel: string;
    currency: string;
    grandTotal: string;
    quotationDate: string | null;
    validUntil: string | null;
    boatName: string;
    modelNumber: string;
    customBoatName: string;
}

interface CustomerOrderSummary {
    id: number;
    orderNumber: string;
    status: OrderStatusValue;
    statusLabel: string;
    currency: string;
    grandTotal: string;
    orderDate: string | null;
    estimatedCompletionDate: string | null;
    boatName: string;
    modelNumber: string;
    customBoatName: string;
}

interface SavedDesignsPageProps {
    drafts: SavedDraftSummary[];
    submittedRequests: SubmittedRequestSummary[];
    customerQuotations: CustomerQuotationSummary[];
    customerOrders: CustomerOrderSummary[];
}

export default function SavedDesignsPage({ drafts, submittedRequests, customerQuotations = [], customerOrders = [] }: SavedDesignsPageProps) {
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const handleDeleteDraft = async (draftId: number) => {
        setErrorMessage(null);
        setDeletingId(draftId);

        try {
            await deleteCustomizationDraft(draftId);
            router.reload({ only: ['drafts'] });
        } catch (error) {
            setErrorMessage(error instanceof ApiRequestError ? error.message : 'Unable to delete saved draft.');
        } finally {
            setDeletingId(null);
        }
    };

    return (
        <CustomerLayout>
            <Head title="Saved Designs & Requests" />

            <section className="bg-marine-navy border-b border-slate-200 py-12 text-white">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider text-cyan-300 uppercase">
                        <Bookmark className="size-3.5" />
                        Your Workspace
                    </span>
                    <h1 className="mt-1 text-3xl font-bold tracking-tight">Saved Designs &amp; Submitted Requests</h1>
                    <p className="mt-1.5 max-w-2xl text-sm text-slate-200">
                        Restore an incomplete boat customization draft to continue editing in 3D, or view confirmation summaries for your submitted
                        requests.
                    </p>
                </div>
            </section>

            <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6 lg:px-8">
                {errorMessage && (
                    <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                        {errorMessage}
                    </div>
                )}

                {/* Saved Drafts */}
                <section className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-marine-navy text-xl font-bold">Saved Customization Drafts ({drafts.length})</h2>
                        <Link href="/boats" className="text-marine-ocean hover:text-marine-navy text-sm font-semibold">
                            + New Customization
                        </Link>
                    </div>

                    {drafts.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                            <p className="text-sm text-slate-600">You have no saved boat customization drafts yet.</p>
                            <Link
                                href="/boats"
                                className="bg-marine-ocean hover:bg-marine-navy mt-4 inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white"
                            >
                                <Compass className="size-4" />
                                Explore Boats to Customize
                            </Link>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                            {drafts.map((draft) => {
                                const canRestore = Boolean(draft.boatModel?.isAvailable) && draft.assetAvailable;

                                return (
                                    <article
                                        key={draft.id}
                                        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                                    >
                                        <div className="space-y-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-marine-teal inline-flex items-center gap-1.5 font-mono text-xs font-semibold">
                                                    <span
                                                        className="size-3.5 rounded-full border border-slate-300"
                                                        style={{
                                                            backgroundColor: draft.hullColor,
                                                        }}
                                                    />
                                                    Draft #{draft.id}
                                                </span>
                                                <span className="font-mono text-[11px] text-slate-400">{draft.modelVersion}</span>
                                            </div>

                                            <div>
                                                <h3 className="text-marine-navy text-base font-bold">
                                                    {draft.title || draft.boatModel?.name || 'Saved Design'}
                                                </h3>
                                                {draft.boatModel && (
                                                    <p className="text-xs text-slate-500">
                                                        {draft.boatModel.name} ({draft.boatModel.modelNumber})
                                                    </p>
                                                )}
                                            </div>

                                            <div className="bg-marine-surface space-y-1 rounded-xl p-3 text-xs text-slate-600">
                                                <p>
                                                    Pattern:{' '}
                                                    <strong className="text-marine-navy capitalize">{draft.patternId.replace('_', ' ')}</strong>
                                                </p>
                                                {draft.boatNameText && (
                                                    <p>
                                                        Boat Name: <strong className="text-marine-navy">{draft.boatNameText}</strong>
                                                    </p>
                                                )}
                                                {draft.updatedAt && (
                                                    <p className="text-[11px] text-slate-500">Saved {new Date(draft.updatedAt).toLocaleString()}</p>
                                                )}
                                            </div>

                                            {!canRestore && (
                                                <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
                                                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                                                    <span>This boat model or 3D asset version is no longer available.</span>
                                                </div>
                                            )}
                                        </div>

                                        <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4">
                                            {canRestore && draft.boatModel ? (
                                                <div className="flex-1">
                                                    <Button
                                                        label="Restore Design"
                                                        size="sm"
                                                        variant="primary"
                                                        icon={<Compass className="size-3.5" />}
                                                        onClick={() => router.visit(`/boats/${draft.boatModel!.slug}/customize?draft=${draft.id}`)}
                                                        width="100%"
                                                    />
                                                </div>
                                            ) : (
                                                <span className="inline-flex flex-1 items-center justify-center rounded-xl bg-slate-100 px-3 py-2 text-xs font-medium text-slate-400">
                                                    Unavailable
                                                </span>
                                            )}

                                            <Button
                                                label={`Delete draft ${draft.id}`}
                                                tooltip="Delete draft"
                                                variant="destructive"
                                                size="sm"
                                                isIconOnly
                                                isLoading={deletingId === draft.id}
                                                icon={<Trash2 className="size-3.5" />}
                                                onClick={() => handleDeleteDraft(draft.id)}
                                            />
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}
                </section>

                {/* Submitted Requests */}
                <section className="space-y-4">
                    <h2 className="text-marine-navy text-xl font-bold">Submitted Customization Requests ({submittedRequests.length})</h2>

                    {submittedRequests.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                            Submitted customization requests from this account or browser session will appear here.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {submittedRequests.map((req) => (
                                <div
                                    key={req.id}
                                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
                                >
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <span className="text-marine-navy font-mono text-sm font-bold">{req.referenceNumber}</span>
                                            <Badge variant="success" icon={<CheckCircle2 className="size-3" />} label={req.statusLabel} />
                                        </div>
                                        <p className="text-sm font-medium text-slate-800">
                                            {req.boatName} {req.modelNumber ? `(${req.modelNumber})` : ''}
                                        </p>
                                        {req.customBoatName && (
                                            <p className="text-xs text-slate-600">
                                                Boat Name: <strong>{req.customBoatName}</strong>
                                            </p>
                                        )}
                                        <p className="text-[11px] text-slate-500">Submitted {new Date(req.submittedAt).toLocaleString()}</p>
                                    </div>

                                    <Button
                                        label="View Summary"
                                        size="sm"
                                        variant="primary"
                                        icon={<FileCheck2 className="size-3.5" />}
                                        onClick={() => router.visit(`/customization-requests/${req.referenceNumber}/confirmation`)}
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* Quotations */}
                <section className="space-y-4">
                    <h2 className="text-marine-navy text-xl font-bold">Quotations ({customerQuotations.length})</h2>

                    {customerQuotations.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                            Issued quotations linked to your account or quotation link will appear here.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {customerQuotations.map((q) => (
                                <div
                                    key={q.id}
                                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
                                >
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-marine-navy font-mono text-sm font-bold">{q.quotationNumber}</span>
                                            <QuotationStatusBadge status={q.status} label={q.statusLabel} />
                                        </div>
                                        <p className="text-sm font-medium text-slate-800">
                                            {q.boatName} {q.modelNumber ? `(${q.modelNumber})` : ''}
                                        </p>
                                        <p className="text-xs font-semibold text-slate-700">
                                            {q.currency} {Number(q.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            {q.quotationDate ? `Date: ${q.quotationDate}` : ''}
                                            {q.validUntil ? ` · Valid until: ${q.validUntil}` : ''}
                                        </p>
                                    </div>

                                    <Button
                                        label="View Quotation"
                                        size="sm"
                                        variant="primary"
                                        icon={<FileText className="size-3.5" />}
                                        onClick={() => router.visit(`/quotations/${q.quotationNumber}`)}
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </section>

                {/* Confirmed Orders */}
                <section className="space-y-4">
                    <h2 className="text-marine-navy text-xl font-bold">Confirmed Orders ({customerOrders.length})</h2>

                    {customerOrders.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                            Confirmed manufacturing orders linked to your account or order link will appear here.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                            {customerOrders.map((order) => (
                                <div
                                    key={order.id}
                                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center"
                                >
                                    <div className="space-y-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <span className="text-marine-navy font-mono text-sm font-bold">{order.orderNumber}</span>
                                            <OrderStatusBadge status={order.status} label={order.statusLabel} />
                                        </div>
                                        <p className="text-sm font-medium text-slate-800">
                                            {order.boatName} {order.modelNumber ? `(${order.modelNumber})` : ''}
                                        </p>
                                        <p className="text-xs font-semibold text-slate-700">
                                            {order.currency} {Number(order.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            {order.orderDate ? `Ordered: ${order.orderDate}` : ''}
                                            {order.estimatedCompletionDate ? ` · Est. completion: ${order.estimatedCompletionDate}` : ''}
                                        </p>
                                    </div>

                                    <Button
                                        label="Track Order"
                                        size="sm"
                                        variant="primary"
                                        icon={<PackageCheck className="size-3.5" />}
                                        onClick={() => router.visit(`/orders/${order.orderNumber}`)}
                                    />
                                </div>
                            ))}
                        </div>
                    )}
                </section>
            </div>
        </CustomerLayout>
    );
}
