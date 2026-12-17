import { PageHeader } from '@/components/admin/PageHeader';
import {
    type EditableQuotationLineItem,
    type OptionalPricingSuggestion,
    QuotationItemsEditor,
} from '@/components/admin/QuotationItemsEditor';
import { DEFAULT_FISHING_BOAT_COLORS } from '@/config/fishing-boat-config';
import AdminLayout from '@/layouts/admin-layout';
import { loadImageFromUrl, stateFromConfigurationPayload } from '@/lib/customization-client';
import { type BoatConfigurationPayload, type BoatModelMetadata } from '@/types/configurator';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Box, Coins, FileCheck2, Send } from 'lucide-react';
import { type ComponentProps, FormEvent, lazy, Suspense, useEffect, useMemo, useState } from 'react';

type CreateIsoDate = ComponentProps<typeof DateInput>['value'];

const BoatCanvasViewer = lazy(() =>
    import('@/components/configurator/BoatCanvasViewer').then((m) => ({
        default: m.BoatCanvasViewer,
    })),
);

interface QuotationCreateProps {
    request: {
        id: number;
        referenceNumber: string;
        modelVersion: string;
        customerSnapshot: { full_name: string; phone_number: string; email?: string | null; address?: string | null };
        boatSnapshot: { name: string; model_number: string };
        configuration: BoatConfigurationPayload;
        additionalRequirements?: string | null;
        assetError: string | null;
        configuratorModel: BoatModelMetadata;
        previewImages: Array<{ uuid: string; angle: string; url: string }>;
        customLogo: { url: string } | null;
    };
    currency: string;
    currencies: string[];
    defaultQuotationDate: string;
    defaultValidUntil: string;
    defaultTaxRate: string | null;
    suggestedItems: EditableQuotationLineItem[];
    optionalRules: OptionalPricingSuggestion[];
    unconfiguredItems: string[];
}

export default function AdminQuotationCreate({
    request: reqData,
    currency: initialCurrency,
    currencies,
    defaultQuotationDate,
    defaultValidUntil,
    defaultTaxRate,
    suggestedItems,
    optionalRules,
    unconfiguredItems,
}: QuotationCreateProps) {
    const [currency, setCurrency] = useState(initialCurrency);
    const [quotationDate, setQuotationDate] = useState(defaultQuotationDate);
    const [validUntil, setValidUntil] = useState(defaultValidUntil);
    const [estimatedCompletionDate, setEstimatedCompletionDate] = useState('');
    const [items, setItems] = useState<EditableQuotationLineItem[]>(suggestedItems);
    const [discountType, setDiscountType] = useState('none');
    const [discountValue, setDiscountValue] = useState('0.00');
    const [taxRate, setTaxRate] = useState(defaultTaxRate ?? '');
    const [terms, setTerms] = useState('Quotation valid until the specified expiry date. Build starts upon formal quotation acceptance and order confirmation.');
    const [customerNotes, setCustomerNotes] = useState('');
    const [privateNotes, setPrivateNotes] = useState('');

    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [logoImage, setLogoImage] = useState<HTMLImageElement | null>(null);

    useEffect(() => {
        let active = true;
        if (reqData.customLogo?.url) {
            loadImageFromUrl(reqData.customLogo.url)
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
    }, [reqData.customLogo?.url]);

    const viewerState = useMemo(
        () =>
            stateFromConfigurationPayload(reqData.configuration, {
                ...DEFAULT_FISHING_BOAT_COLORS,
                ...reqData.configuratorModel.defaultColors,
            }),
        [reqData.configuration, reqData.configuratorModel.defaultColors],
    );

    const handleCurrencyChange = (nextCurrency: string | null) => {
        if (!nextCurrency || nextCurrency === currency) return;
        setCurrency(nextCurrency);
        router.get(
            `/admin/quotations/create/${reqData.referenceNumber}`,
            { currency: nextCurrency },
            { preserveScroll: true },
        );
    };

    const submitQuotation = (issueImmediately: boolean) => {
        setSubmitting(true);
        setErrors({});

        router.post(
            '/admin/quotations',
            {
                customization_request_id: reqData.id,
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
                issue_immediately: issueImmediately,
                items: items.map((item) => ({
                    pricing_rule_id: item.pricing_rule_id,
                    item_type: item.item_type,
                    description: item.description,
                    quantity: item.quantity,
                    unit_rate: item.unit_rate,
                    is_manual: item.is_manual ?? false,
                })),
            },
            {
                onError: (errs) => setErrors(errs),
                onFinish: () => setSubmitting(false),
            },
        );
    };

    const handleFormSubmit = (e: FormEvent) => {
        e.preventDefault();
        submitQuotation(false);
    };

    return (
        <AdminLayout
            title={`Create Quotation — ${reqData.referenceNumber}`}
            breadcrumbs={[
                { title: 'Sales', href: '/admin/quotations' },
                { title: 'Quotations', href: '/admin/quotations' },
                { title: `New From ${reqData.referenceNumber}`, href: `/admin/quotations/create/${reqData.referenceNumber}` },
            ]}
        >
            <Head title={`Create Quotation (${reqData.referenceNumber})`} />

            <form onSubmit={handleFormSubmit} className="space-y-6">
                <PageHeader
                    title={`Create Quotation for ${reqData.referenceNumber}`}
                    description={`Customer: ${reqData.customerSnapshot.full_name} · Vessel: ${reqData.boatSnapshot.name} (${reqData.boatSnapshot.model_number})`}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Link href={`/admin/customization-requests/${reqData.referenceNumber}`}>
                                <Button label="Back to Request" size="sm" variant="secondary" icon={<ArrowLeft className="h-3.5 w-3.5" />} />
                            </Link>
                            <Link href="/admin/pricing-rules">
                                <Button label="Manage Pricing Rules" size="sm" variant="secondary" icon={<Coins className="h-3.5 w-3.5" />} />
                            </Link>
                        </div>
                    }
                />

                {unconfiguredItems.length > 0 && (
                    <div
                        role="alert"
                        className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200"
                    >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                        <div>
                            <p className="font-semibold">Some boat options do not have configured pricing rules yet:</p>
                            <p className="mt-0.5">
                                {unconfiguredItems.join(', ')}. Review and enter unit rates manually in the line item table before issuing.
                            </p>
                        </div>
                    </div>
                )}

                <div className="grid gap-6 xl:grid-cols-12">
                    {/* Left Column: Quotation Metadata, Line Items & Notes */}
                    <div className="space-y-6 xl:col-span-8">
                        <Card padding={5} elevation="low">
                            <h2 className="mb-4 text-sm font-semibold text-slate-900 dark:text-white">Basic Information</h2>
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                <Selector
                                    label="Currency"
                                    isRequired
                                    size="sm"
                                    value={currency}
                                    onChange={handleCurrencyChange}
                                    options={currencies.map((c) => ({ value: c, label: c }))}
                                    width="100%"
                                />
                                <DateInput
                                    label="Quotation Date"
                                    isRequired
                                    size="sm"
                                    value={(quotationDate || undefined) as CreateIsoDate}
                                    onChange={(val) => setQuotationDate(val ?? '')}
                                    status={errors.quotation_date ? { type: 'error', message: errors.quotation_date } : undefined}
                                    width="100%"
                                />
                                <DateInput
                                    label="Valid Until Date"
                                    isRequired
                                    size="sm"
                                    value={(validUntil || undefined) as CreateIsoDate}
                                    onChange={(val) => setValidUntil(val ?? '')}
                                    status={errors.valid_until ? { type: 'error', message: errors.valid_until } : undefined}
                                    width="100%"
                                />
                                <DateInput
                                    label="Estimated Completion"
                                    isOptional
                                    hasClear
                                    size="sm"
                                    value={(estimatedCompletionDate || undefined) as CreateIsoDate}
                                    onChange={(val) => setEstimatedCompletionDate(val ?? '')}
                                    status={errors.estimated_completion_date ? { type: 'error', message: errors.estimated_completion_date } : undefined}
                                    width="100%"
                                />
                            </div>
                        </Card>

                        <Card padding={5} elevation="low">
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
                        </Card>

                        <Card padding={5} elevation="low">
                            <div className="grid gap-4 md:grid-cols-2">
                                <TextArea
                                    label="Terms & Conditions (Customer Visible)"
                                    rows={4}
                                    value={terms}
                                    onChange={setTerms}
                                    width="100%"
                                />
                                <div className="space-y-4">
                                    <TextArea
                                        label="Customer Notes (Visible on Quotation & PDF)"
                                        rows={2}
                                        value={customerNotes}
                                        onChange={setCustomerNotes}
                                        width="100%"
                                    />
                                    <TextArea
                                        label="Private Administrative Notes (Internal Only)"
                                        rows={2}
                                        value={privateNotes}
                                        onChange={setPrivateNotes}
                                        placeholder="Never shown to customer or in customer PDF..."
                                        width="100%"
                                    />
                                </div>
                            </div>

                            <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-200 pt-4 dark:border-slate-800">
                                <Link href="/admin/quotations">
                                    <Button label="Cancel" type="button" variant="secondary" />
                                </Link>
                                <Button
                                    label="Save as Draft"
                                    type="submit"
                                    variant="secondary"
                                    icon={<FileCheck2 className="h-3.5 w-3.5" />}
                                    isLoading={submitting}
                                />
                                <Button
                                    label="Save & Issue Quotation"
                                    type="button"
                                    variant="primary"
                                    icon={<Send className="h-3.5 w-3.5" />}
                                    isLoading={submitting}
                                    onClick={() => submitQuotation(true)}
                                />
                            </div>
                        </Card>
                    </div>

                    {/* Right Column: Read-Only 3D Reference & Request Snapshots */}
                    <div className="space-y-4 xl:col-span-4">
                        <Card padding={0} elevation="low" className="overflow-hidden">
                            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
                                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                                    <Box className="h-3.5 w-3.5 text-[#0891B2]" />
                                    Approved 3D Vessel Snapshot
                                </span>
                                <Badge label={`v${reqData.modelVersion}`} variant="neutral" />
                            </div>
                            {reqData.configuratorModel.assetAvailable && reqData.configuratorModel.modelUrl ? (
                                <div className="h-64 w-full">
                                    <Suspense fallback={<div className="flex h-full items-center justify-center bg-slate-950 text-xs text-slate-300">Loading 3D preview...</div>}>
                                        <BoatCanvasViewer
                                            modelUrl={reqData.configuratorModel.modelUrl}
                                            modelName={reqData.boatSnapshot.name}
                                            colors={viewerState.colors}
                                            patternId={viewerState.patternId}
                                            boatName={viewerState.boatName}
                                            stickers={viewerState.stickers}
                                            customLogo={viewerState.customLogo}
                                            customLogoImage={logoImage}
                                            parts={reqData.configuratorModel.parts}
                                            designPatterns={reqData.configuratorModel.designPatterns}
                                            assetScale={reqData.configuratorModel.assetScale}
                                            assetOrientation={reqData.configuratorModel.assetOrientation}
                                            activePart="Hull_Main"
                                            readOnly={true}
                                        />
                                    </Suspense>
                                </div>
                            ) : (
                                <div className="p-6 text-center text-xs text-slate-500">{reqData.assetError ?? '3D asset unavailable.'}</div>
                            )}
                        </Card>

                        <Card padding={4} elevation="low">
                            <h3 className="text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">Customer Snapshot</h3>
                            <div className="mt-2 space-y-1 text-xs">
                                <div className="font-semibold text-slate-900 dark:text-white">{reqData.customerSnapshot.full_name}</div>
                                <div className="text-slate-600 dark:text-slate-300">{reqData.customerSnapshot.phone_number}</div>
                                {reqData.customerSnapshot.email && <div className="text-slate-500">{reqData.customerSnapshot.email}</div>}
                                {reqData.additionalRequirements && (
                                    <div className="mt-2 rounded-lg bg-slate-50 p-2 text-[11px] text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
                                        {reqData.additionalRequirements}
                                    </div>
                                )}
                            </div>
                        </Card>

                        {reqData.previewImages.length > 0 && (
                            <Card padding={4} elevation="low">
                                <h3 className="mb-2.5 text-xs font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">
                                    Preview Gallery
                                </h3>
                                <div className="grid grid-cols-2 gap-2">
                                    {reqData.previewImages.slice(0, 4).map((p) => (
                                        <img
                                            key={p.uuid}
                                            src={p.url}
                                            alt={p.angle}
                                            className="h-20 w-full rounded-lg border border-slate-200 object-cover dark:border-slate-700"
                                        />
                                    ))}
                                </div>
                            </Card>
                        )}
                    </div>
                </div>
            </form>
        </AdminLayout>
    );
}
