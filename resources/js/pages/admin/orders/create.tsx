import { PageHeader } from '@/components/admin/PageHeader';
import AdminLayout from '@/layouts/admin-layout';
import { SavedDesignStatusValue } from '@/types/admin';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Head, Link, useForm } from '@inertiajs/react';
import { Anchor, ArrowLeft, PackageCheck } from 'lucide-react';
import { type ComponentProps, FormEvent, useMemo } from 'react';

type OrderIsoDate = ComponentProps<typeof DateInput>['value'];

interface OrderDesignOption {
    id: number;
    referenceNumber: string;
    title: string;
    status: SavedDesignStatusValue;
    statusLabel: string;
    customerId: number | null;
    customerName: string | null;
    boatModelName: string;
    boatModelNumber: string;
    boatName: string;
    modelVersion: string;
    previewUrl: string | null;
}

interface OrderCreateProps {
    designs: OrderDesignOption[];
    customers: Array<{ id: number; fullName: string; phoneNumber: string }>;
    preselectedDesignId: number | null;
    defaultCurrency: string;
}

export default function AdminOrderCreate({ designs, customers, preselectedDesignId, defaultCurrency }: OrderCreateProps) {
    const initialDesign =
        designs.find((d) => d.id === preselectedDesignId) ?? designs[0] ?? null;

    const today = new Date().toISOString().slice(0, 10);

    const { data, setData, post, processing, errors } = useForm({
        design_id: initialDesign ? String(initialDesign.id) : '',
        customer_id: initialDesign?.customerId ? String(initialDesign.customerId) : '',
        order_date: today,
        estimated_completion_date: '',
        currency: defaultCurrency || 'LKR',
        price: '0.00',
        advance_payment: '0.00',
        customer_notes: '',
    });

    const selectedDesign = useMemo(
        () => designs.find((d) => String(d.id) === data.design_id) ?? null,
        [data.design_id, designs],
    );

    const remainingBalance = useMemo(() => {
        const priceNum = Number.parseFloat(data.price) || 0;
        const advNum = Number.parseFloat(data.advance_payment) || 0;
        return Math.max(0, priceNum - advNum).toFixed(2);
    }, [data.advance_payment, data.price]);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        post('/admin/orders');
    };

    return (
        <AdminLayout
            title="Create Order"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Orders', href: '/admin/orders' },
                { title: 'Create Order', href: '/admin/orders/create' },
            ]}
        >
            <Head title="Create Boat Order — BoatCraft" />

            <div className="space-y-6">
                <PageHeader
                    title="Create Boat Order"
                    description="Confirm an approved Saved Design into a Boat Yard production order with pricing, advance payment, and an immutable design snapshot."
                    actions={
                        <Link href="/admin/orders">
                            <Button label="Back to Orders" size="sm" variant="secondary" icon={<ArrowLeft className="h-3.5 w-3.5" />} />
                        </Link>
                    }
                />

                <div className="grid gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-7">
                        <Card padding={6} elevation="low">
                            <form onSubmit={handleSubmit} className="space-y-4">
                                <Selector
                                    label="Approved Saved Design"
                                    isRequired
                                    hasSearch
                                    value={data.design_id}
                                    onChange={(val) => {
                                        if (!val) return;
                                        const picked = designs.find((d) => String(d.id) === val);
                                        setData((prev) => ({
                                            ...prev,
                                            design_id: val,
                                            customer_id: picked?.customerId ? String(picked.customerId) : prev.customer_id,
                                        }));
                                    }}
                                    options={designs.map((d) => ({
                                        value: String(d.id),
                                        label: `${d.referenceNumber} — ${d.title} (${d.boatModelName})`,
                                    }))}
                                    status={errors.design_id ? { type: 'error', message: errors.design_id } : undefined}
                                    width="100%"
                                />

                                <Selector
                                    label="Customer"
                                    isRequired
                                    hasSearch
                                    value={data.customer_id}
                                    onChange={(val) => val && setData('customer_id', val)}
                                    options={customers.map((c) => ({
                                        value: String(c.id),
                                        label: `${c.fullName} · ${c.phoneNumber}`,
                                    }))}
                                    status={errors.customer_id ? { type: 'error', message: errors.customer_id } : undefined}
                                    width="100%"
                                />

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <DateInput
                                        label="Order Date"
                                        isRequired
                                        value={data.order_date as OrderIsoDate}
                                        onChange={(val) => setData('order_date', val ?? today)}
                                        status={errors.order_date ? { type: 'error', message: errors.order_date } : undefined}
                                        width="100%"
                                    />
                                    <DateInput
                                        label="Expected Completion Date"
                                        isOptional
                                        hasClear
                                        value={(data.estimated_completion_date || undefined) as OrderIsoDate}
                                        onChange={(val) => setData('estimated_completion_date', val ?? '')}
                                        status={
                                            errors.estimated_completion_date
                                                ? { type: 'error', message: errors.estimated_completion_date }
                                                : undefined
                                        }
                                        width="100%"
                                    />
                                </div>

                                <div className="grid gap-4 sm:grid-cols-3">
                                    <Selector
                                        label="Currency"
                                        value={data.currency}
                                        onChange={(val) => val && setData('currency', val)}
                                        options={[
                                            { value: 'LKR', label: 'LKR' },
                                            { value: 'USD', label: 'USD' },
                                            { value: 'EUR', label: 'EUR' },
                                            { value: 'GBP', label: 'GBP' },
                                        ]}
                                        width="100%"
                                    />
                                    <TextInput
                                        label="Order Price"
                                        isRequired
                                        value={data.price}
                                        onChange={(val) => setData('price', val)}
                                        status={errors.price ? { type: 'error', message: errors.price } : undefined}
                                        width="100%"
                                    />
                                    <TextInput
                                        label="Advance Payment"
                                        value={data.advance_payment}
                                        onChange={(val) => setData('advance_payment', val)}
                                        status={errors.advance_payment ? { type: 'error', message: errors.advance_payment } : undefined}
                                        width="100%"
                                    />
                                </div>

                                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900">
                                    <span className="font-medium text-slate-600 dark:text-slate-300">Remaining Balance</span>
                                    <span className="font-mono text-base font-bold text-[#092D40] dark:text-white">
                                        {data.currency} {Number(remainingBalance).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                    </span>
                                </div>

                                <TextArea
                                    label="Additional Order Notes"
                                    rows={3}
                                    isOptional
                                    value={data.customer_notes}
                                    onChange={(val) => setData('customer_notes', val)}
                                    width="100%"
                                />

                                <div className="flex justify-end gap-2 pt-2">
                                    <Link href="/admin/orders">
                                        <Button label="Cancel" variant="secondary" isDisabled={processing} />
                                    </Link>
                                    <Button
                                        label={processing ? 'Creating Order...' : 'Confirm & Create Order'}
                                        type="submit"
                                        variant="primary"
                                        isLoading={processing}
                                        icon={<PackageCheck className="h-4 w-4" />}
                                    />
                                </div>
                            </form>
                        </Card>
                    </div>

                    <div className="lg:col-span-5">
                        <Card padding={5} elevation="low">
                            <h3 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Selected Design Snapshot</h3>
                            {selectedDesign ? (
                                <div className="space-y-3">
                                    <div className="aspect-video overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
                                        {selectedDesign.previewUrl ? (
                                            <img
                                                src={selectedDesign.previewUrl}
                                                alt={selectedDesign.referenceNumber}
                                                className="h-full w-full object-cover"
                                            />
                                        ) : (
                                            <div className="flex h-full items-center justify-center text-slate-400">
                                                <Anchor className="h-8 w-8" />
                                            </div>
                                        )}
                                    </div>
                                    <dl className="space-y-1.5 text-xs">
                                        <div className="flex justify-between">
                                            <dt className="text-slate-500">Design Reference</dt>
                                            <dd className="font-mono font-bold text-[#126B9A]">{selectedDesign.referenceNumber}</dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-slate-500">Boat Model</dt>
                                            <dd className="font-medium text-slate-900 dark:text-white">
                                                {selectedDesign.boatModelName} ({selectedDesign.boatModelNumber})
                                            </dd>
                                        </div>
                                        <div className="flex justify-between">
                                            <dt className="text-slate-500">GLB Asset Version</dt>
                                            <dd className="font-mono">v{selectedDesign.modelVersion}</dd>
                                        </div>
                                        {selectedDesign.boatName && (
                                            <div className="flex justify-between">
                                                <dt className="text-slate-500">Boat Name</dt>
                                                <dd>“{selectedDesign.boatName}”</dd>
                                            </div>
                                        )}
                                    </dl>
                                    <p className="rounded-lg bg-sky-50 px-3 py-2 text-[11px] text-sky-900 dark:bg-sky-950/30 dark:text-sky-200">
                                        Confirming this order freezes an immutable copy of this approved design configuration inside the order record.
                                    </p>
                                </div>
                            ) : (
                                <p className="text-xs text-slate-500">No saved designs are available yet. Save a boat design in the 3D Studio first.</p>
                            )}
                        </Card>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
