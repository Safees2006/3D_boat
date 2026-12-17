import { AdminPagination } from '@/components/admin/AdminPagination';
import { EmptyState } from '@/components/admin/EmptyState';
import { PageHeader } from '@/components/admin/PageHeader';
import { RightDrawer } from '@/components/admin/RightDrawer';
import { OrderStatusBadge, QuotationStatusBadge } from '@/components/admin/StatusIndicator';
import AdminLayout from '@/layouts/admin-layout';
import { OrderStatusValue, PaginatedPayload, QuotationStatusValue } from '@/types/admin';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Head, Link, router } from '@inertiajs/react';
import { Coins, Download, Eye, FileSpreadsheet, Plus, RotateCcw, Search } from 'lucide-react';
import { type ComponentProps, FormEvent, useState } from 'react';

type FilterIsoDate = ComponentProps<typeof DateInput>['value'];

interface QuotationRow {
    id: number;
    quotationNumber: string;
    customizationRequestReference: string | null;
    customerName: string;
    boatModelName: string;
    boatName: string;
    revisionNumber: number;
    quotationDate: string | null;
    validUntil: string | null;
    grandTotal: string;
    currency: string;
    status: QuotationStatusValue;
    statusLabel: string;
    linkedOrderNumber: string | null;
    linkedOrderId: number | null;
}

interface ApprovedRequestOption {
    id: number;
    referenceNumber: string;
    customerName: string;
    boatName: string;
}

interface QuotationsIndexProps {
    quotations: PaginatedPayload<QuotationRow>;
    approvedRequests: ApprovedRequestOption[];
    statuses: Array<{ value: string; label: string }>;
    boatModels: Array<{ id: number; name: string; modelNumber: string }>;
    customers: Array<{ id: number; fullName: string; phoneNumber: string }>;
    filters: {
        search: string;
        status: string;
        customer_id: string;
        boat_model_id: string;
        date_from: string;
        date_to: string;
        sort_by: string;
        sort_dir: string;
    };
}

export default function AdminQuotationsIndex({
    quotations,
    approvedRequests,
    statuses,
    boatModels,
    customers,
    filters,
}: QuotationsIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [customerId, setCustomerId] = useState(filters.customer_id);
    const [boatModelId, setBoatModelId] = useState(filters.boat_model_id);
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);

    const [pickerOpen, setPickerOpen] = useState(false);
    const [selectedRequestRef, setSelectedRequestRef] = useState(approvedRequests[0]?.referenceNumber ?? '');

    const applyFilters = (e?: FormEvent) => {
        e?.preventDefault();
        router.get(
            '/admin/quotations',
            {
                search: search || undefined,
                status: status || undefined,
                customer_id: customerId || undefined,
                boat_model_id: boatModelId || undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('');
        setCustomerId('');
        setBoatModelId('');
        setDateFrom('');
        setDateTo('');
        router.get('/admin/quotations');
    };

    return (
        <AdminLayout
            title="Quotations"
            breadcrumbs={[
                { title: 'Sales', href: '/admin/quotations' },
                { title: 'Quotations', href: '/admin/quotations' },
            ]}
        >
            <Head title="Quotations — Admin" />

            <div className="space-y-6">
                <PageHeader
                    title="Boat Customization Quotations"
                    description="Create, issue, revise, and track formal quotations generated from approved customer customization requests."
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Link href="/admin/pricing-rules">
                                <Button label="Boat Pricing Rules" size="sm" variant="secondary" icon={<Coins className="h-3.5 w-3.5" />} />
                            </Link>
                            <Button
                                label="New Quotation"
                                size="sm"
                                variant="primary"
                                icon={<Plus className="h-3.5 w-3.5" />}
                                onClick={() => setPickerOpen(true)}
                            />
                        </div>
                    }
                />

                <Card padding={4} elevation="low">
                    <form onSubmit={applyFilters} className="grid gap-3 md:grid-cols-12">
                        <div className="md:col-span-3">
                            <TextInput
                                label="Search"
                                isLabelHidden
                                startIcon={<Search className="h-3.5 w-3.5" />}
                                size="sm"
                                value={search}
                                onChange={setSearch}
                                placeholder="Quotation #, Request #, Customer..."
                                width="100%"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <Selector
                                label="Status"
                                isLabelHidden
                                size="sm"
                                value={status || '__all__'}
                                onChange={(val) => setStatus(!val || val === '__all__' ? '' : val)}
                                options={[{ value: '__all__', label: 'All Statuses' }, ...statuses]}
                                width="100%"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <Selector
                                label="Customer"
                                isLabelHidden
                                hasSearch
                                size="sm"
                                value={customerId || '__all__'}
                                onChange={(val) => setCustomerId(!val || val === '__all__' ? '' : val)}
                                options={[
                                    { value: '__all__', label: 'All Customers' },
                                    ...customers.map((c) => ({ value: String(c.id), label: `${c.fullName} (${c.phoneNumber})` })),
                                ]}
                                width="100%"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <Selector
                                label="Boat Model"
                                isLabelHidden
                                size="sm"
                                value={boatModelId || '__all__'}
                                onChange={(val) => setBoatModelId(!val || val === '__all__' ? '' : val)}
                                options={[
                                    { value: '__all__', label: 'All Boats' },
                                    ...boatModels.map((b) => ({ value: String(b.id), label: `${b.name} (${b.modelNumber})` })),
                                ]}
                                width="100%"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-2 md:col-span-3">
                            <DateInput
                                label="From"
                                isLabelHidden
                                size="sm"
                                hasClear
                                value={(dateFrom || undefined) as FilterIsoDate}
                                onChange={(val) => setDateFrom(val ?? '')}
                                width="100%"
                            />
                            <DateInput
                                label="To"
                                isLabelHidden
                                size="sm"
                                hasClear
                                value={(dateTo || undefined) as FilterIsoDate}
                                onChange={(val) => setDateTo(val ?? '')}
                                width="100%"
                            />
                        </div>
                        <div className="flex items-center gap-2 md:col-span-12">
                            <Button label="Apply Filters" type="submit" size="sm" variant="primary" />
                            <Button
                                label="Reset"
                                type="button"
                                size="sm"
                                variant="secondary"
                                icon={<RotateCcw className="h-3.5 w-3.5" />}
                                onClick={resetFilters}
                            />
                        </div>
                    </form>
                </Card>

                <Card padding={0} elevation="low" className="overflow-hidden">
                    {quotations.data.length === 0 ? (
                        <EmptyState
                            icon={FileSpreadsheet}
                            title="No quotations found"
                            description="Quotations can be created directly from any Approved customization request."
                            action={
                                <Button
                                    label="Create From Approved Request"
                                    size="sm"
                                    variant="primary"
                                    icon={<Plus className="h-3.5 w-3.5" />}
                                    onClick={() => setPickerOpen(true)}
                                />
                            }
                        />
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b border-slate-200 bg-slate-50/75 text-xs tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                                        <tr>
                                            <th className="px-4 py-3 font-semibold">Quotation #</th>
                                            <th className="px-4 py-3 font-semibold">Request Ref</th>
                                            <th className="px-4 py-3 font-semibold">Customer</th>
                                            <th className="px-4 py-3 font-semibold">Boat &amp; Hull Name</th>
                                            <th className="px-4 py-3 font-semibold">Dates</th>
                                            <th className="px-4 py-3 text-right font-semibold">Grand Total</th>
                                            <th className="px-4 py-3 font-semibold">Status</th>
                                            <th className="px-4 py-3 text-right font-semibold">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {quotations.data.map((q) => (
                                            <tr key={q.id} className="transition hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                                                <td className="px-4 py-3">
                                                    <Link
                                                        href={`/admin/quotations/${q.id}`}
                                                        className="font-mono text-xs font-bold text-[#126B9A] hover:underline dark:text-cyan-300"
                                                    >
                                                        {q.quotationNumber}
                                                    </Link>
                                                    <div className="text-[11px] text-slate-400">Rev #{q.revisionNumber}</div>
                                                </td>
                                                <td className="px-4 py-3 font-mono text-xs text-slate-600 dark:text-slate-300">
                                                    {q.customizationRequestReference ? (
                                                        <Link href={`/admin/customization-requests/${q.customizationRequestReference}`} className="hover:underline">
                                                            {q.customizationRequestReference}
                                                        </Link>
                                                    ) : (
                                                        '—'
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-xs font-medium text-slate-900 dark:text-white">{q.customerName}</td>
                                                <td className="px-4 py-3 text-xs">
                                                    <div className="font-medium text-slate-800 dark:text-slate-200">{q.boatModelName}</div>
                                                    {q.boatName && <div className="text-[11px] text-slate-500">"{q.boatName}"</div>}
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                                                    <div>Issued: {q.quotationDate ?? '—'}</div>
                                                    <div className="text-[11px] text-slate-400">Valid: {q.validUntil ?? '—'}</div>
                                                </td>
                                                <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 dark:text-white">
                                                    {q.currency}{' '}
                                                    {Number(q.grandTotal).toLocaleString(undefined, {
                                                        minimumFractionDigits: 2,
                                                        maximumFractionDigits: 2,
                                                    })}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="space-y-1">
                                                        <QuotationStatusBadge status={q.status} label={q.statusLabel} />
                                                        {q.linkedOrderNumber && (
                                                            <div>
                                                                <Link href={`/admin/orders/${q.linkedOrderId}`}>
                                                                    <OrderStatusBadge status={'confirmed' as OrderStatusValue} label={q.linkedOrderNumber} />
                                                                </Link>
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <Link href={`/admin/quotations/${q.id}`}>
                                                            <Button label="View" size="sm" variant="secondary" icon={<Eye className="h-3.5 w-3.5" />} />
                                                        </Link>
                                                        <Button
                                                            label="PDF"
                                                            size="sm"
                                                            variant="secondary"
                                                            href={`/admin/quotations/${q.id}/pdf`}
                                                            icon={<Download className="h-3.5 w-3.5" />}
                                                        />
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <AdminPagination
                                currentPage={quotations.current_page}
                                lastPage={quotations.last_page}
                                total={quotations.total}
                                from={quotations.from}
                                to={quotations.to}
                                links={quotations.links}
                            />
                        </>
                    )}
                </Card>
            </div>

            <RightDrawer
                open={pickerOpen}
                onClose={() => setPickerOpen(false)}
                title="Create Quotation From Request"
                subtitle="Select an Approved customization request to pre-load customer, 3D configuration, and pricing rules."
                isDirty={false}
                footer={({ requestClose }) => (
                    <>
                        <Button label="Cancel" variant="secondary" onClick={requestClose} />
                        {approvedRequests.length > 0 && (
                            <Button
                                label="Continue to Quotation Builder"
                                variant="primary"
                                isDisabled={!selectedRequestRef}
                                onClick={() => router.get(`/admin/quotations/create/${selectedRequestRef}`)}
                            />
                        )}
                    </>
                )}
            >
                {approvedRequests.length === 0 ? (
                    <EmptyState
                        icon={FileSpreadsheet}
                        title="No Approved Requests Available"
                        description="Approve a submitted customization request first before preparing a quotation."
                    />
                ) : (
                    <div className="space-y-4">
                        <Selector
                            label="Approved Customization Request"
                            hasSearch
                            value={selectedRequestRef}
                            onChange={(val) => setSelectedRequestRef(val ?? '')}
                            options={approvedRequests.map((req) => ({
                                value: req.referenceNumber,
                                label: `${req.referenceNumber} — ${req.customerName} (${req.boatName})`,
                            }))}
                            width="100%"
                        />
                    </div>
                )}
            </RightDrawer>
        </AdminLayout>
    );
}
