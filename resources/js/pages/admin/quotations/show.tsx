import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { PageHeader } from '@/components/admin/PageHeader';
import {
    type EditableQuotationLineItem,
    type OptionalPricingSuggestion,
    QuotationItemsEditor,
} from '@/components/admin/QuotationItemsEditor';
import { RightDrawer } from '@/components/admin/RightDrawer';
import { OrderStatusBadge, QuotationStatusBadge } from '@/components/admin/StatusIndicator';
import { DEFAULT_FISHING_BOAT_COLORS } from '@/config/fishing-boat-config';
import AdminLayout from '@/layouts/admin-layout';
import { loadImageFromUrl, stateFromConfigurationPayload } from '@/lib/customization-client';
import { type OrderStatusValue, type QuotationStatusValue } from '@/types/admin';
import { type BoatConfigurationPayload, type BoatModelMetadata } from '@/types/configurator';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    Box,
    Check,
    CheckCircle2,
    Copy,
    Download,
    GitBranch,
    History,
    Link2,
    Lock,
    PackageCheck,
    Pencil,
    Send,
    XCircle,
} from 'lucide-react';
import { type ComponentProps, FormEvent, lazy, Suspense, useEffect, useMemo, useState } from 'react';

type ShowIsoDate = ComponentProps<typeof DateInput>['value'];

const BoatCanvasViewer = lazy(() =>
    import('@/components/configurator/BoatCanvasViewer').then((m) => ({
        default: m.BoatCanvasViewer,
    })),
);

interface QuotationDetailData {
    id: number;
    quotationNumber: string;
    customizationRequestReference: string | null;
    status: QuotationStatusValue;
    statusLabel: string;
    currentRevisionNumber: number;
    currency: string;
    quotationDate: string | null;
    validUntil: string | null;
    estimatedCompletionDate: string | null;
    subtotal: string;
    discountType: string;
    discountValue: string;
    discountAmount: string;
    taxRate: string | null;
    taxAmount: string;
    grandTotal: string;
    termsAndConditions: string | null;
    customerNotes: string | null;
    privateNotes: string | null;
    canEditDraft: boolean;
    canIssue: boolean;
    canRevise: boolean;
    canCancel: boolean;
    canConvertToOrder: boolean;
    customerSnapshot: { full_name: string; phone_number: string; email?: string | null; address?: string | null };
    boatSnapshot: { name: string; model_number: string; material?: string | null };
    configuration: BoatConfigurationPayload;
    modelVersion: string;
    assetError: string | null;
    configuratorModel: BoatModelMetadata;
    previewImages: Array<{ uuid: string; angle: string; url: string; downloadUrl: string }>;
    customLogo: { url: string } | null;
    items: Array<{
        id: number;
        pricingRuleId: number | null;
        itemType: string;
        description: string;
        quantity: string;
        unitRate: string;
        amount: string;
        isManual: boolean;
    }>;
    revisions: Array<{
        id: number;
        revisionNumber: number;
        status: QuotationStatusValue;
        statusLabel: string;
        currency: string;
        validUntil: string | null;
        grandTotal: string;
        revisionReason: string | null;
        isSuperseded: boolean;
        createdBy: string;
        createdAt: string | null;
    }>;
    statusHistories: Array<{
        id: number;
        revisionNumber: number | null;
        previousStatus: string | null;
        newStatus: string;
        actorType: string;
        changedBy: string;
        remarks: string | null;
        createdAt: string | null;
    }>;
    latestAcceptance: {
        revisionNumber: number;
        acceptedAmount: string;
        currency: string;
        customerRemarks: string | null;
        acceptedAt: string | null;
    } | null;
    deliveries: Array<{
        id: number;
        revisionNumber: number;
        channel: string;
        recipient: string | null;
        status: string;
        notes: string | null;
        recordedBy: string;
        createdAt: string | null;
    }>;
    linkedOrder: {
        id: number;
        orderNumber: string;
        status: OrderStatusValue;
        statusLabel: string;
    } | null;
}

interface AdminQuotationShowProps {
    quotation: QuotationDetailData;
    currencies: string[];
    optionalRules: OptionalPricingSuggestion[];
    shareUrl: string | null;
}

export default function AdminQuotationShow({ quotation, currencies, optionalRules, shareUrl }: AdminQuotationShowProps) {
    const [mode, setMode] = useState<'view' | 'edit_draft' | 'revise'>('view');
    const [copied, setCopied] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [convertDrawerOpen, setConvertDrawerOpen] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);

    const [currency, setCurrency] = useState(quotation.currency);
    const [quotationDate, setQuotationDate] = useState(quotation.quotationDate ?? '');
    const [validUntil, setValidUntil] = useState(quotation.validUntil ?? '');
    const [estimatedCompletionDate, setEstimatedCompletionDate] = useState(quotation.estimatedCompletionDate ?? '');
    const [discountType, setDiscountType] = useState(quotation.discountType);
    const [discountValue, setDiscountValue] = useState(quotation.discountValue);
    const [taxRate, setTaxRate] = useState(quotation.taxRate ?? '');
    const [terms, setTerms] = useState(quotation.termsAndConditions ?? '');
    const [customerNotes, setCustomerNotes] = useState(quotation.customerNotes ?? '');
    const [privateNotes, setPrivateNotes] = useState(quotation.privateNotes ?? '');
    const [revisionReason, setRevisionReason] = useState('');
    const [issueAfterRevise, setIssueAfterRevise] = useState(true);
    const [items, setItems] = useState<EditableQuotationLineItem[]>(
        quotation.items.map((it) => ({
            pricing_rule_id: it.pricingRuleId,
            item_type: it.itemType,
            description: it.description,
            quantity: it.quantity,
            unit_rate: it.unitRate,
            is_manual: it.isManual,
        })),
    );

    const [convertDates, setConvertDates] = useState({
        estimated_production_start_date: '',
        estimated_completion_date: quotation.estimatedCompletionDate ?? '',
    });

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

    useEffect(() => {
        setCurrency(quotation.currency);
        setQuotationDate(quotation.quotationDate ?? '');
        setValidUntil(quotation.validUntil ?? '');
        setEstimatedCompletionDate(quotation.estimatedCompletionDate ?? '');
        setDiscountType(quotation.discountType);
        setDiscountValue(quotation.discountValue);
        setTaxRate(quotation.taxRate ?? '');
        setTerms(quotation.termsAndConditions ?? '');
        setCustomerNotes(quotation.customerNotes ?? '');
        setPrivateNotes(quotation.privateNotes ?? '');
        setItems(
            quotation.items.map((it) => ({
                pricing_rule_id: it.pricingRuleId,
                item_type: it.itemType,
                description: it.description,
                quantity: it.quantity,
                unit_rate: it.unitRate,
                is_manual: it.isManual,
            })),
        );
    }, [quotation]);

    const viewerState = useMemo(
        () =>
            stateFromConfigurationPayload(quotation.configuration, {
                ...DEFAULT_FISHING_BOAT_COLORS,
                ...quotation.configuratorModel.defaultColors,
            }),
        [quotation.configuration, quotation.configuratorModel.defaultColors],
    );

    const handleCopyShareUrl = async () => {
        if (!shareUrl || typeof navigator === 'undefined') return;
        await navigator.clipboard.writeText(shareUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2500);
    };

    const handleSaveDraftOrRevision = (e: FormEvent) => {
        e.preventDefault();
        setProcessing(true);
        setErrors({});

        const basePayload = {
            currency,
            quotation_date: quotationDate,
            valid_until: validUntil,
            estimated_completion_date: estimatedCompletionDate || null,
            discount_type: discountType,
            discount_value: discountType === 'none' ? '0' : discountValue || '0',
            tax_rate: taxRate.trim() !== '' ? taxRate.trim() : null,
            terms_and_conditions: terms,
            customer_notes: customerNotes,
            private_notes: privateNotes,
            items: items.map((it) => ({
                pricing_rule_id: it.pricing_rule_id,
                item_type: it.item_type,
                description: it.description,
                quantity: it.quantity,
                unit_rate: it.unit_rate,
                is_manual: it.is_manual ?? false,
            })),
        };

        const options = {
            preserveScroll: true,
            onError: (errs: Record<string, string>) => setErrors(errs),
            onSuccess: () => {
                setMode('view');
                setRevisionReason('');
            },
            onFinish: () => setProcessing(false),
        };

        if (mode === 'revise') {
            router.post(
                `/admin/quotations/${quotation.id}/revise`,
                {
                    ...basePayload,
                    revision_reason: revisionReason,
                    issue_immediately: issueAfterRevise,
                },
                options,
            );
        } else {
            router.patch(`/admin/quotations/${quotation.id}`, basePayload, options);
        }
    };

    const handleConvertSubmit = (e: FormEvent) => {
        e.preventDefault();
        setProcessing(true);
        router.post(
            `/admin/quotations/${quotation.id}/convert-to-order`,
            {
                estimated_production_start_date: convertDates.estimated_production_start_date || null,
                estimated_completion_date: convertDates.estimated_completion_date || null,
            },
            {
                onFinish: () => {
                    setProcessing(false);
                    setConvertDrawerOpen(false);
                },
            },
        );
    };

    return (
        <AdminLayout
            title={quotation.quotationNumber}
            breadcrumbs={[
                { title: 'Sales', href: '/admin/quotations' },
                { title: 'Quotations', href: '/admin/quotations' },
                { title: quotation.quotationNumber, href: `/admin/quotations/${quotation.quotationNumber}` },
            ]}
        >
            <Head title={`${quotation.quotationNumber} — Admin`} />

            <div className="space-y-6">
                <PageHeader
                    title={`${quotation.quotationNumber} · Revision #${quotation.currentRevisionNumber}`}
                    description={`Request ${quotation.customizationRequestReference ?? '—'} · ${quotation.customerSnapshot.full_name} · ${quotation.boatSnapshot.name}`}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Link href="/admin/quotations">
                                <Button label="Back" size="sm" variant="secondary" icon={<ArrowLeft className="h-3.5 w-3.5" />} />
                            </Link>
                            <Button
                                label="Download PDF"
                                size="sm"
                                variant="secondary"
                                href={`/admin/quotations/${quotation.id}/pdf`}
                                icon={<Download className="h-3.5 w-3.5" />}
                            />
                            {quotation.canEditDraft && mode === 'view' && (
                                <Button
                                    label="Edit Draft"
                                    size="sm"
                                    variant="secondary"
                                    icon={<Pencil className="h-3.5 w-3.5" />}
                                    onClick={() => setMode('edit_draft')}
                                />
                            )}
                            {quotation.canIssue && (
                                <Button
                                    label="Issue Quotation"
                                    size="sm"
                                    variant="primary"
                                    icon={<Send className="h-3.5 w-3.5" />}
                                    onClick={() => router.post(`/admin/quotations/${quotation.id}/send`)}
                                />
                            )}
                            {quotation.status !== 'draft' && quotation.status !== 'cancelled' && (
                                <Button
                                    label="Generate Customer Link"
                                    size="sm"
                                    variant="secondary"
                                    icon={<Link2 className="h-3.5 w-3.5" />}
                                    onClick={() => router.post(`/admin/quotations/${quotation.id}/share-link`)}
                                />
                            )}
                            {quotation.canRevise && mode === 'view' && (
                                <Button
                                    label="Create New Revision"
                                    size="sm"
                                    variant="primary"
                                    icon={<GitBranch className="h-3.5 w-3.5" />}
                                    onClick={() => setMode('revise')}
                                />
                            )}
                            {quotation.canConvertToOrder && (
                                <Button
                                    label="Convert to Confirmed Order"
                                    size="sm"
                                    variant="primary"
                                    icon={<PackageCheck className="h-3.5 w-3.5" />}
                                    onClick={() => setConvertDrawerOpen(true)}
                                />
                            )}
                            {quotation.linkedOrder && (
                                <Link href={`/admin/orders/${quotation.linkedOrder.id}`}>
                                    <Button label={`View Order ${quotation.linkedOrder.orderNumber}`} size="sm" variant="primary" />
                                </Link>
                            )}
                            {quotation.canCancel && (
                                <Button
                                    label="Cancel"
                                    size="sm"
                                    variant="destructive"
                                    icon={<XCircle className="h-3.5 w-3.5" />}
                                    onClick={() => setCancelOpen(true)}
                                />
                            )}
                        </div>
                    }
                />

                {shareUrl && (
                    <Card padding={4} elevation="low" className="border-cyan-200 bg-cyan-50/70 dark:border-cyan-900/60 dark:bg-cyan-950/30">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-[#092D40] dark:text-cyan-200">
                                    Secure Customer Quotation Portal Link (Manual Sharing)
                                </p>
                                <p className="mt-0.5 truncate font-mono text-xs text-slate-600 dark:text-slate-300">{shareUrl}</p>
                                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                    Share this private link directly with the customer. No external email or SMS was dispatched automatically.
                                </p>
                            </div>
                            <Button
                                label={copied ? 'Copied!' : 'Copy Link'}
                                size="sm"
                                variant="primary"
                                icon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                                onClick={handleCopyShareUrl}
                            />
                        </div>
                    </Card>
                )}

                {mode !== 'view' && (
                    <Card padding={5} elevation="low">
                        <form onSubmit={handleSaveDraftOrRevision} className="space-y-4">
                            <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
                                <div>
                                    <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                                        {mode === 'revise'
                                            ? `Create Revision #${quotation.currentRevisionNumber + 1}`
                                            : `Edit Draft Revision #${quotation.currentRevisionNumber}`}
                                    </h2>
                                    <p className="text-xs text-slate-500">
                                        {mode === 'revise'
                                            ? 'Previous issued versions stay preserved cleanly in Revision History.'
                                            : 'Draft changes update the active revision prior to issuing.'}
                                    </p>
                                </div>
                                <Button label="Cancel" type="button" size="sm" variant="secondary" onClick={() => setMode('view')} />
                            </div>

                            {mode === 'revise' && (
                                <TextArea
                                    label="Revision Reason"
                                    isRequired
                                    rows={2}
                                    value={revisionReason}
                                    onChange={setRevisionReason}
                                    placeholder="Explain what pricing, terms, or build items changed..."
                                    status={errors.revision_reason ? { type: 'error', message: errors.revision_reason } : undefined}
                                    width="100%"
                                />
                            )}

                            <div className="grid gap-3 sm:grid-cols-4">
                                <Selector
                                    label="Currency"
                                    size="sm"
                                    value={currency}
                                    onChange={(val) => setCurrency(val || quotation.currency)}
                                    options={currencies.map((c) => ({ value: c, label: c }))}
                                    width="100%"
                                />
                                <DateInput
                                    label="Quotation Date"
                                    size="sm"
                                    value={(quotationDate || undefined) as ShowIsoDate}
                                    onChange={(val) => setQuotationDate(val ?? '')}
                                    width="100%"
                                />
                                <DateInput
                                    label="Valid Until"
                                    size="sm"
                                    value={(validUntil || undefined) as ShowIsoDate}
                                    onChange={(val) => setValidUntil(val ?? '')}
                                    width="100%"
                                />
                                <DateInput
                                    label="Est. Completion"
                                    hasClear
                                    size="sm"
                                    value={(estimatedCompletionDate || undefined) as ShowIsoDate}
                                    onChange={(val) => setEstimatedCompletionDate(val ?? '')}
                                    width="100%"
                                />
                            </div>

                            <QuotationItemsEditor
                                currency={currency}
                                items={items}
                                onChangeItems={setItems}
                                discountType={discountType}
                                discountValue={discountValue}
                                taxRate={taxRate}
                                onChangeDiscountType={setDiscountType}
                                onChangeDiscountValue={setDiscountValue}
                                onChangeTaxRate={setTaxRate}
                                optionalRules={optionalRules}
                                errors={errors}
                            />

                            <div className="grid gap-3 md:grid-cols-2">
                                <TextArea label="Terms & Conditions" rows={3} value={terms} onChange={setTerms} width="100%" />
                                <div className="space-y-3">
                                    <TextArea label="Customer Notes" rows={2} value={customerNotes} onChange={setCustomerNotes} width="100%" />
                                    <TextArea label="Private Admin Notes" rows={2} value={privateNotes} onChange={setPrivateNotes} width="100%" />
                                </div>
                            </div>

                            {mode === 'revise' && (
                                <CheckboxInput
                                    label="Immediately issue this new revision to customer"
                                    size="sm"
                                    value={issueAfterRevise}
                                    onChange={setIssueAfterRevise}
                                />
                            )}

                            <div className="flex justify-end gap-2">
                                <Button label="Discard" type="button" variant="secondary" onClick={() => setMode('view')} />
                                <Button
                                    label={mode === 'revise' ? 'Create Revision' : 'Save Draft Changes'}
                                    type="submit"
                                    variant="primary"
                                    isLoading={processing}
                                />
                            </div>
                        </form>
                    </Card>
                )}

                <div className="grid gap-6 xl:grid-cols-12">
                    <div className="space-y-6 xl:col-span-8">
                        {/* Pricing Items & Summary */}
                        <Card padding={5} elevation="low">
                            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                    <QuotationStatusBadge status={quotation.status} label={quotation.statusLabel} />
                                    {quotation.linkedOrder && (
                                        <Link href={`/admin/orders/${quotation.linkedOrder.id}`}>
                                            <OrderStatusBadge status={quotation.linkedOrder.status} label={`Order ${quotation.linkedOrder.orderNumber}`} />
                                        </Link>
                                    )}
                                </div>
                                <span className="text-xs text-slate-500">
                                    Valid Until: <strong>{quotation.validUntil ?? '—'}</strong>
                                    {quotation.estimatedCompletionDate ? ` · Est. Completion: ${quotation.estimatedCompletionDate}` : ''}
                                </span>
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
                                        {quotation.items.map((item, idx) => (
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
                                    <span className="font-mono">{quotation.currency} {Number(quotation.subtotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                </div>
                                {Number(quotation.discountAmount) > 0 && (
                                    <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                                        <span>Discount</span>
                                        <span className="font-mono">- {quotation.currency} {Number(quotation.discountAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                    </div>
                                )}
                                {quotation.taxRate !== null && Number(quotation.taxAmount) > 0 && (
                                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                                        <span>Tax ({quotation.taxRate}%)</span>
                                        <span className="font-mono">{quotation.currency} {Number(quotation.taxAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                    </div>
                                )}
                                <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#092D40] dark:border-slate-800 dark:text-white">
                                    <span>Grand Total</span>
                                    <span className="font-mono">{quotation.currency} {Number(quotation.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                                </div>
                            </div>

                            {(quotation.termsAndConditions || quotation.customerNotes || quotation.privateNotes) && (
                                <div className="mt-5 grid gap-3 border-t border-slate-200 pt-4 text-xs md:grid-cols-2 dark:border-slate-800">
                                    {quotation.termsAndConditions && (
                                        <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/40">
                                            <div className="font-semibold text-slate-700 dark:text-slate-200">Terms &amp; Conditions</div>
                                            <p className="mt-1 whitespace-pre-line text-slate-600 dark:text-slate-300">{quotation.termsAndConditions}</p>
                                        </div>
                                    )}
                                    <div className="space-y-3">
                                        {quotation.customerNotes && (
                                            <div className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800/40">
                                                <div className="font-semibold text-slate-700 dark:text-slate-200">Customer Notes</div>
                                                <p className="mt-1 whitespace-pre-line text-slate-600 dark:text-slate-300">{quotation.customerNotes}</p>
                                            </div>
                                        )}
                                        {quotation.privateNotes && (
                                            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-800/60 dark:bg-amber-950/30">
                                                <div className="inline-flex items-center gap-1 font-semibold text-amber-900 dark:text-amber-300">
                                                    <Lock className="h-3 w-3" /> Private Admin Notes
                                                </div>
                                                <p className="mt-1 whitespace-pre-line text-amber-800 dark:text-amber-200">{quotation.privateNotes}</p>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                        </Card>

                        {/* Read-Only 3D Preview */}
                        <Card padding={0} elevation="low" className="overflow-hidden">
                            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 dark:border-slate-800">
                                <span className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                                    <Box className="h-4 w-4 text-[#0891B2]" />
                                    Preserved 3D Boat Configuration (v{quotation.modelVersion})
                                </span>
                                <span className="text-xs text-slate-500">{quotation.boatSnapshot.name}</span>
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
                                <div className="flex h-60 flex-col items-center justify-center gap-2 bg-slate-950 p-6 text-center text-xs text-slate-300">
                                    <AlertTriangle className="h-7 w-7 text-amber-400" />
                                    <span>{quotation.assetError ?? 'Historical 3D asset unavailable.'}</span>
                                </div>
                            )}
                        </Card>

                        {/* Revision History */}
                        <Card padding={5} elevation="low">
                            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                                <GitBranch className="h-4 w-4 text-[#0891B2]" />
                                Revision History ({quotation.revisions.length})
                            </h3>
                            <div className="space-y-2.5">
                                {quotation.revisions.map((rev) => (
                                    <div
                                        key={rev.id}
                                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800"
                                    >
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <span className="font-mono font-bold text-slate-900 dark:text-white">Rev #{rev.revisionNumber}</span>
                                                <QuotationStatusBadge status={rev.status} label={rev.statusLabel} />
                                                {rev.isSuperseded && <Badge label="Superseded" variant="neutral" />}
                                            </div>
                                            {rev.revisionReason && <p className="mt-1 text-slate-600 dark:text-slate-300">{rev.revisionReason}</p>}
                                            <p className="mt-0.5 text-[11px] text-slate-400">
                                                By {rev.createdBy} · {rev.createdAt ? new Date(rev.createdAt).toLocaleString() : '—'}
                                            </p>
                                        </div>
                                        <div className="text-right font-mono font-semibold text-slate-900 dark:text-white">
                                            {rev.currency} {Number(rev.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>

                    {/* Right Sidebar: Acceptance, Customer, Previews, Status History */}
                    <div className="space-y-4 xl:col-span-4">
                        {quotation.latestAcceptance && (
                            <Card padding={4} elevation="low" className="border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                                <div className="flex items-center gap-2 text-xs font-bold text-emerald-900 dark:text-emerald-300">
                                    <CheckCircle2 className="h-4 w-4" /> Customer Acceptance Recorded
                                </div>
                                <div className="mt-2 space-y-1 text-xs text-emerald-900/90 dark:text-emerald-200">
                                    <div>Accepted Revision: #{quotation.latestAcceptance.revisionNumber}</div>
                                    <div>
                                        Accepted Amount:{' '}
                                        <strong>
                                            {quotation.latestAcceptance.currency}{' '}
                                            {Number(quotation.latestAcceptance.acceptedAmount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                        </strong>
                                    </div>
                                    <div>
                                        At: {quotation.latestAcceptance.acceptedAt ? new Date(quotation.latestAcceptance.acceptedAt).toLocaleString() : '—'}
                                    </div>
                                    {quotation.latestAcceptance.customerRemarks && (
                                        <p className="mt-1 italic">"{quotation.latestAcceptance.customerRemarks}"</p>
                                    )}
                                </div>
                            </Card>
                        )}

                        <Card padding={4} elevation="low">
                            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">Customer &amp; Request</h3>
                            <div className="mt-2 space-y-1 text-xs">
                                <div className="font-semibold text-slate-900 dark:text-white">{quotation.customerSnapshot.full_name}</div>
                                <div className="text-slate-600 dark:text-slate-300">{quotation.customerSnapshot.phone_number}</div>
                                {quotation.customerSnapshot.email && <div className="text-slate-500">{quotation.customerSnapshot.email}</div>}
                                {quotation.customizationRequestReference && (
                                    <div className="pt-2">
                                        <Link
                                            href={`/admin/customization-requests/${quotation.customizationRequestReference}`}
                                            className="font-mono font-semibold text-[#126B9A] hover:underline dark:text-cyan-300"
                                        >
                                            Request {quotation.customizationRequestReference}
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </Card>

                        {quotation.previewImages.length > 0 && (
                            <Card padding={4} elevation="low">
                                <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">Preview Renders</h3>
                                <div className="grid grid-cols-2 gap-2">
                                    {quotation.previewImages.map((img) => (
                                        <img
                                            key={img.uuid}
                                            src={img.url}
                                            alt={img.angle}
                                            className="h-20 w-full rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                                        />
                                    ))}
                                </div>
                            </Card>
                        )}

                        <Card padding={4} elevation="low">
                            <h3 className="mb-3 flex items-center gap-1.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                <History className="h-3.5 w-3.5 text-[#0891B2]" /> Status Timeline
                            </h3>
                            <div className="space-y-2.5 text-xs">
                                {quotation.statusHistories.map((h) => (
                                    <div key={h.id} className="border-l-2 border-[#0891B2]/40 pl-2.5">
                                        <div className="font-semibold text-slate-900 dark:text-white">{h.newStatus.replace(/_/g, ' ')}</div>
                                        {h.remarks && <div className="text-slate-600 dark:text-slate-300">{h.remarks}</div>}
                                        <div className="text-[11px] text-slate-400">
                                            {h.changedBy} · {h.createdAt ? new Date(h.createdAt).toLocaleString() : '—'}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Card>
                    </div>
                </div>
            </div>

            <ConfirmActionDialog
                open={cancelOpen}
                onOpenChange={(open) => {
                    if (!open) setCancelOpen(false);
                }}
                onConfirm={(reason) => {
                    router.post(`/admin/quotations/${quotation.id}/cancel`, { reason: reason ?? '' }, { onFinish: () => setCancelOpen(false) });
                }}
                title="Cancel Quotation"
                description={`Cancel ${quotation.quotationNumber}? Customers will no longer be able to accept it.`}
                confirmLabel="Cancel Quotation"
                variant="danger"
                requireReason
                reasonLabel="Cancellation Reason"
            />

            <RightDrawer
                open={convertDrawerOpen}
                onClose={() => setConvertDrawerOpen(false)}
                title="Convert Accepted Quotation to Order"
                subtitle="Creates an immutable confirmed order preserving exact accepted pricing, items, and 3D configuration."
                isDirty={
                    convertDrawerOpen &&
                    (convertDates.estimated_production_start_date !== '' || convertDates.estimated_completion_date !== '')
                }
                isSubmitting={processing}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" type="button" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Creating Order...' : 'Confirm & Create Order'}
                            type="submit"
                            form="convert-quotation-order-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="convert-quotation-order-form" onSubmit={handleConvertSubmit} className="space-y-4">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-900">
                        <div>
                            Quotation: <strong>{quotation.quotationNumber}</strong> (Rev #{quotation.currentRevisionNumber})
                        </div>
                        <div className="mt-1">
                            Accepted Grand Total:{' '}
                            <strong>
                                {quotation.currency} {Number(quotation.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                            </strong>
                        </div>
                    </div>

                    <DateInput
                        label="Estimated Production Start Date (Optional)"
                        hasClear
                        value={(convertDates.estimated_production_start_date || undefined) as ShowIsoDate}
                        onChange={(val) => setConvertDates((p) => ({ ...p, estimated_production_start_date: val ?? '' }))}
                        width="100%"
                    />

                    <DateInput
                        label="Estimated Completion Date (Optional)"
                        hasClear
                        value={(convertDates.estimated_completion_date || undefined) as ShowIsoDate}
                        onChange={(val) => setConvertDates((p) => ({ ...p, estimated_completion_date: val ?? '' }))}
                        width="100%"
                    />
                </form>
            </RightDrawer>
        </AdminLayout>
    );
}
