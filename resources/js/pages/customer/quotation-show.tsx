import { QuotationStatusBadge } from '@/components/admin/StatusIndicator';
import { DEFAULT_FISHING_BOAT_COLORS } from '@/config/fishing-boat-config';
import { CustomerLayout } from '@/layouts/customer-layout';
import { loadImageFromUrl, stateFromConfigurationPayload } from '@/lib/customization-client';
import { type QuotationStatusValue } from '@/types/admin';
import { type BoatConfigurationPayload, type BoatModelMetadata } from '@/types/configurator';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, Box, CheckCircle2, Download, MessageSquare, PackageCheck, XCircle } from 'lucide-react';
import { FormEvent, lazy, Suspense, useEffect, useMemo, useState } from 'react';

const BoatCanvasViewer = lazy(() =>
    import('@/components/configurator/BoatCanvasViewer').then((m) => ({
        default: m.BoatCanvasViewer,
    })),
);

interface CustomerQuotationProps {
    quotation: {
        id: number;
        quotationNumber: string;
        customizationRequestReference: string | null;
        revisionNumber: number;
        status: QuotationStatusValue;
        statusLabel: string;
        currency: string;
        quotationDate: string | null;
        validUntil: string | null;
        estimatedCompletionDate: string | null;
        isExpired: boolean;
        canRespond: boolean;
        subtotal: string;
        discountAmount: string;
        taxRate: string | null;
        taxAmount: string;
        grandTotal: string;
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
        acceptance: { revisionNumber: number; acceptedAmount: string; currency: string; acceptedAt: string | null } | null;
        linkedOrder: { orderNumber: string; status: string; statusLabel: string } | null;
        pdfUrl: string;
    };
}

export default function CustomerQuotationShow({ quotation }: CustomerQuotationProps) {
    const [acceptOpen, setAcceptOpen] = useState(false);
    const [declineOpen, setDeclineOpen] = useState(false);
    const [changesOpen, setChangesOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);

    const [confirmConfig, setConfirmConfig] = useState(false);
    const [confirmPricing, setConfirmPricing] = useState(false);
    const [confirmTerms, setConfirmTerms] = useState(false);
    const [acceptRemarks, setAcceptRemarks] = useState('');
    const [declineRemarks, setDeclineRemarks] = useState('');
    const [changeRemarks, setChangeRemarks] = useState('');

    useEffect(() => {
        let active = true;
        if (quotation.customLogo?.url) {
            loadImageFromUrl(quotation.customLogo.url)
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
    }, [quotation.customLogo?.url]);

    const viewerState = useMemo(
        () =>
            stateFromConfigurationPayload(quotation.configuration, {
                ...DEFAULT_FISHING_BOAT_COLORS,
                ...quotation.configuratorModel.defaultColors,
            }),
        [quotation.configuration, quotation.configuratorModel.defaultColors],
    );

    const idempotencyKey = useMemo(
        () => `qt-${quotation.quotationNumber}-rev-${quotation.revisionNumber}`,
        [quotation.quotationNumber, quotation.revisionNumber],
    );

    const tokenQuery = typeof window !== 'undefined' ? window.location.search : '';

    const handleAcceptSubmit = (e: FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setErrors({});
        router.post(
            `/quotations/${quotation.quotationNumber}/accept${tokenQuery}`,
            {
                revision_number: quotation.revisionNumber,
                confirm_configuration: confirmConfig,
                confirm_pricing: confirmPricing,
                confirm_terms: confirmTerms,
                customer_remarks: acceptRemarks,
                idempotency_key: idempotencyKey,
            },
            {
                preserveScroll: true,
                onError: (errs) => setErrors(errs),
                onSuccess: () => setAcceptOpen(false),
                onFinish: () => setSubmitting(false),
            },
        );
    };

    const handleDeclineSubmit = (e: FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        router.post(
            `/quotations/${quotation.quotationNumber}/decline${tokenQuery}`,
            { remarks: declineRemarks },
            {
                preserveScroll: true,
                onSuccess: () => setDeclineOpen(false),
                onFinish: () => setSubmitting(false),
            },
        );
    };

    const handleChangesSubmit = (e: FormEvent) => {
        e.preventDefault();
        setSubmitting(true);
        setErrors({});
        router.post(
            `/quotations/${quotation.quotationNumber}/request-changes${tokenQuery}`,
            { remarks: changeRemarks },
            {
                preserveScroll: true,
                onError: (errs) => setErrors(errs),
                onSuccess: () => setChangesOpen(false),
                onFinish: () => setSubmitting(false),
            },
        );
    };

    return (
        <CustomerLayout>
            <Head title={`Quotation ${quotation.quotationNumber}`} />

            <section className="bg-marine-navy border-b border-slate-200 py-10 text-white">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-semibold tracking-wider text-cyan-300 uppercase">
                                Quotation {quotation.quotationNumber}
                            </span>
                            <Badge label={`Revision #${quotation.revisionNumber}`} variant="info" />
                            <QuotationStatusBadge status={quotation.status} label={quotation.statusLabel} />
                        </div>
                        <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
                            {quotation.boatSnapshot.name} ({quotation.boatSnapshot.model_number})
                        </h1>
                        <p className="mt-1 text-xs text-slate-200">
                            Prepared for {quotation.customerSnapshot.full_name} · Valid until {quotation.validUntil ?? '—'}
                            {quotation.estimatedCompletionDate ? ` · Est. Completion: ${quotation.estimatedCompletionDate}` : ''}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            label="Download Quotation PDF"
                            href={quotation.pdfUrl}
                            size="sm"
                            variant="secondary"
                            icon={<Download className="h-3.5 w-3.5" />}
                        />
                        {quotation.canRespond && (
                            <>
                                <Button
                                    label="Request Changes"
                                    size="sm"
                                    variant="secondary"
                                    icon={<MessageSquare className="h-3.5 w-3.5" />}
                                    onClick={() => setChangesOpen(true)}
                                />
                                <Button
                                    label="Decline"
                                    size="sm"
                                    variant="destructive"
                                    icon={<XCircle className="h-3.5 w-3.5" />}
                                    onClick={() => setDeclineOpen(true)}
                                />
                                <Button
                                    label="Accept Quotation"
                                    size="sm"
                                    variant="primary"
                                    icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                    onClick={() => setAcceptOpen(true)}
                                />
                            </>
                        )}
                    </div>
                </div>
            </section>

            <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
                {quotation.isExpired && quotation.status !== 'accepted' && quotation.status !== 'converted_to_order' && (
                    <div role="alert" className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                        <span>This quotation has passed its validity date ({quotation.validUntil}) and can no longer be accepted. Please contact our yard team for an updated revision.</span>
                    </div>
                )}

                {quotation.acceptance && (
                    <Card padding={4} elevation="low" className="border-emerald-300 bg-emerald-50">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="text-xs text-emerald-900">
                                <div className="flex items-center gap-1.5 font-bold">
                                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                                    Quotation Accepted (Revision #{quotation.acceptance.revisionNumber})
                                </div>
                                <p className="mt-1">
                                    Accepted Total:{' '}
                                    <strong>
                                        {quotation.acceptance.currency}{' '}
                                        {Number(quotation.acceptance.acceptedAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </strong>
                                </p>
                            </div>
                            {quotation.linkedOrder && (
                                <Link href={`/orders/${quotation.linkedOrder.orderNumber}${tokenQuery}`}>
                                    <Button label={`Track Order ${quotation.linkedOrder.orderNumber}`} size="sm" variant="primary" icon={<PackageCheck className="h-3.5 w-3.5" />} />
                                </Link>
                            )}
                        </div>
                    </Card>
                )}

                <div className="grid gap-6 lg:grid-cols-12">
                    <div className="space-y-6 lg:col-span-8">
                        {/* Read-Only 3D Preview */}
                        <Card padding={0} elevation="low" className="overflow-hidden">
                            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
                                <span className="inline-flex items-center gap-2 text-sm font-semibold text-[#092D40]">
                                    <Box className="h-4 w-4 text-[#0891B2]" />
                                    Interactive 3D Customized Boat Preview (v{quotation.modelVersion})
                                </span>
                            </div>
                            {quotation.configuratorModel.assetAvailable && quotation.configuratorModel.modelUrl ? (
                                <div className="h-[380px] w-full">
                                    <Suspense fallback={<div className="flex h-full items-center justify-center bg-slate-950 text-xs text-slate-300">Loading 3D preview...</div>}>
                                        <BoatCanvasViewer
                                            modelUrl={quotation.configuratorModel.modelUrl}
                                            modelName={quotation.boatSnapshot.name}
                                            colors={viewerState.colors}
                                            patternId={viewerState.patternId}
                                            boatName={viewerState.boatName}
                                            stickers={viewerState.stickers}
                                            customLogo={viewerState.customLogo}
                                            customLogoImage={logoImage}
                                            parts={quotation.configuratorModel.parts}
                                            designPatterns={quotation.configuratorModel.designPatterns}
                                            assetScale={quotation.configuratorModel.assetScale}
                                            assetOrientation={quotation.configuratorModel.assetOrientation}
                                            activePart="Hull_Main"
                                            readOnly={true}
                                        />
                                    </Suspense>
                                </div>
                            ) : (
                                <div className="p-6 text-center text-xs text-slate-500">{quotation.assetError ?? '3D preview unavailable.'}</div>
                            )}
                        </Card>

                        {/* Item-wise Pricing Table */}
                        <Card padding={5} elevation="low">
                            <h2 className="mb-3 text-sm font-bold text-[#092D40]">Quotation Breakdown ({quotation.currency})</h2>
                            <div className="overflow-x-auto rounded-xl border border-slate-200">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-3 py-2.5 font-semibold">#</th>
                                            <th className="px-3 py-2.5 font-semibold">Description</th>
                                            <th className="px-3 py-2.5 text-right font-semibold">Qty</th>
                                            <th className="px-3 py-2.5 text-right font-semibold">Rate</th>
                                            <th className="px-3 py-2.5 text-right font-semibold">Amount</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {quotation.items.map((item, idx) => (
                                            <tr key={item.id}>
                                                <td className="px-3 py-2.5 text-slate-500">{idx + 1}</td>
                                                <td className="px-3 py-2.5 font-medium text-slate-900">{item.description}</td>
                                                <td className="px-3 py-2.5 text-right font-mono">{item.quantity}</td>
                                                <td className="px-3 py-2.5 text-right font-mono">{Number(item.unitRate).toLocaleString(undefined, { minimumFractionDigits: 2 })}</td>
                                                <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-900">
                                                    {Number(item.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="mt-4 ml-auto max-w-xs space-y-1.5 text-xs">
                                <div className="flex justify-between text-slate-600">
                                    <span>Subtotal</span>
                                    <span className="font-mono">{quotation.currency} {Number(quotation.subtotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                </div>
                                {Number(quotation.discountAmount) > 0 && (
                                    <div className="flex justify-between text-emerald-700">
                                        <span>Discount</span>
                                        <span className="font-mono">- {quotation.currency} {Number(quotation.discountAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                    </div>
                                )}
                                {quotation.taxRate !== null && Number(quotation.taxAmount) > 0 && (
                                    <div className="flex justify-between text-slate-600">
                                        <span>Tax ({quotation.taxRate}%)</span>
                                        <span className="font-mono">{quotation.currency} {Number(quotation.taxAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                    </div>
                                )}
                                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#092D40]">
                                    <span>Grand Total</span>
                                    <span className="font-mono">{quotation.currency} {Number(quotation.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                </div>
                            </div>
                        </Card>
                    </div>

                    <div className="space-y-4 lg:col-span-4">
                        <Card padding={4} elevation="low">
                            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Customer &amp; Request Details</h3>
                            <div className="mt-2 space-y-1 text-xs text-slate-700">
                                <div className="font-semibold text-[#092D40]">{quotation.customerSnapshot.full_name}</div>
                                <div>{quotation.customerSnapshot.phone_number}</div>
                                {quotation.customerSnapshot.email && <div>{quotation.customerSnapshot.email}</div>}
                                {quotation.customizationRequestReference && (
                                    <div className="pt-1 font-mono text-[11px] text-slate-500">Request Ref: {quotation.customizationRequestReference}</div>
                                )}
                            </div>
                        </Card>

                        {quotation.customerNotes && (
                            <Card padding={4} elevation="low">
                                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Yard Notes</h3>
                                <p className="mt-2 whitespace-pre-line text-xs text-slate-700">{quotation.customerNotes}</p>
                            </Card>
                        )}

                        {quotation.termsAndConditions && (
                            <Card padding={4} elevation="low">
                                <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase">Terms &amp; Conditions</h3>
                                <p className="mt-2 whitespace-pre-line text-xs text-slate-700">{quotation.termsAndConditions}</p>
                            </Card>
                        )}

                        {quotation.previewImages.length > 0 && (
                            <Card padding={4} elevation="low">
                                <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-500 uppercase">Customized Previews</h3>
                                <div className="grid grid-cols-2 gap-2">
                                    {quotation.previewImages.map((p) => (
                                        <img key={p.uuid} src={p.url} alt={p.angle} className="h-20 w-full rounded-lg border border-slate-200 object-cover" />
                                    ))}
                                </div>
                            </Card>
                        )}
                    </div>
                </div>
            </div>

            {/* Customer Acceptance Modal */}
            <Dialog isOpen={acceptOpen} onOpenChange={setAcceptOpen} width={540}>
                <DialogHeader title="Accept Quotation" subtitle={`${quotation.quotationNumber} · Revision #${quotation.revisionNumber}`} onOpenChange={setAcceptOpen} />
                <form onSubmit={handleAcceptSubmit} className="space-y-4 pt-2">
                    <div className="rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
                        Total Amount:{' '}
                        <strong className="text-[#092D40]">
                            {quotation.currency} {Number(quotation.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </strong>
                    </div>

                    <div className="space-y-2.5">
                        <CheckboxInput
                            label="I confirm the customized boat model, colours, pattern, name, and graphics shown above."
                            value={confirmConfig}
                            onChange={setConfirmConfig}
                            status={errors.confirm_configuration ? { type: 'error', message: errors.confirm_configuration } : undefined}
                        />
                        <CheckboxInput
                            label="I confirm the quoted pricing breakdown and grand total for this revision."
                            value={confirmPricing}
                            onChange={setConfirmPricing}
                            status={errors.confirm_pricing ? { type: 'error', message: errors.confirm_pricing } : undefined}
                        />
                        <CheckboxInput
                            label="I agree to the stated Terms & Conditions for this quotation."
                            value={confirmTerms}
                            onChange={setConfirmTerms}
                            status={errors.confirm_terms ? { type: 'error', message: errors.confirm_terms } : undefined}
                        />
                    </div>

                    {errors.quotation && <p className="text-xs font-medium text-rose-600">{errors.quotation}</p>}
                    {errors.revision_number && <p className="text-xs font-medium text-rose-600">{errors.revision_number}</p>}

                    <TextArea
                        label="Remarks (Optional)"
                        rows={2}
                        value={acceptRemarks}
                        onChange={setAcceptRemarks}
                        width="100%"
                    />

                    <div className="flex justify-end gap-2">
                        <Button label="Cancel" type="button" variant="secondary" onClick={() => setAcceptOpen(false)} />
                        <Button
                            label="Confirm & Accept Quotation"
                            type="submit"
                            variant="primary"
                            isLoading={submitting}
                            isDisabled={!confirmConfig || !confirmPricing || !confirmTerms}
                        />
                    </div>
                </form>
            </Dialog>

            {/* Request Changes Modal */}
            <Dialog isOpen={changesOpen} onOpenChange={setChangesOpen} width={520}>
                <DialogHeader title="Request Quotation Changes" onOpenChange={setChangesOpen} />
                <form onSubmit={handleChangesSubmit} className="space-y-4 pt-2">
                    <TextArea
                        label="Requested Changes"
                        isRequired
                        rows={3}
                        value={changeRemarks}
                        onChange={setChangeRemarks}
                        placeholder="Describe adjustments needed to pricing, delivery timeline, or items..."
                        status={errors.remarks ? { type: 'error', message: errors.remarks } : undefined}
                        width="100%"
                    />
                    <div className="flex justify-end gap-2">
                        <Button label="Cancel" type="button" variant="secondary" onClick={() => setChangesOpen(false)} />
                        <Button label="Submit Change Request" type="submit" variant="primary" isLoading={submitting} isDisabled={!changeRemarks.trim()} />
                    </div>
                </form>
            </Dialog>

            {/* Decline Modal */}
            <Dialog isOpen={declineOpen} onOpenChange={setDeclineOpen} width={440}>
                <DialogHeader title="Decline Quotation" onOpenChange={setDeclineOpen} />
                <form onSubmit={handleDeclineSubmit} className="space-y-4 pt-2">
                    <TextArea label="Reason / Feedback (Optional)" rows={3} value={declineRemarks} onChange={setDeclineRemarks} width="100%" />
                    <div className="flex justify-end gap-2">
                        <Button label="Cancel" type="button" variant="secondary" onClick={() => setDeclineOpen(false)} />
                        <Button label="Decline Quotation" type="submit" variant="destructive" isLoading={submitting} />
                    </div>
                </form>
            </Dialog>
        </CustomerLayout>
    );
}
