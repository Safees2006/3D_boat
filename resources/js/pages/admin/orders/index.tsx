import { AdminPagination } from '@/components/admin/AdminPagination';
import { EmptyState } from '@/components/admin/EmptyState';
import { PageHeader } from '@/components/admin/PageHeader';
import { OrderStatusBadge } from '@/components/admin/StatusIndicator';
import AdminLayout from '@/layouts/admin-layout';
import { OrderStatusValue, PaginatedPayload } from '@/types/admin';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Head, Link, router } from '@inertiajs/react';
import { Eye, PackageCheck, Plus, RotateCcw, Search, Ship } from 'lucide-react';
import { type ComponentProps, FormEvent, useState } from 'react';

type OrderFilterIsoDate = ComponentProps<typeof DateInput>['value'];

interface OrderRow {
    id: number;
    orderNumber: string;
    quotationNumber: string | null;
    designReference: string | null;
    customerName: string;
    customerPhone: string | null;
    boatModelName: string;
    boatName: string;
    orderDate: string | null;
    estimatedCompletionDate: string | null;
    grandTotal: string;
    advancePayment: string;
    remainingBalance: string;
    currency: string;
    status: OrderStatusValue;
    statusLabel: string;
    thumbnailUrl: string | null;
}

interface OrdersIndexProps {
    orders: PaginatedPayload<OrderRow>;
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

export default function AdminOrdersIndex({ orders, statuses, boatModels, customers, filters }: OrdersIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [customerId, setCustomerId] = useState(filters.customer_id);
    const [boatModelId, setBoatModelId] = useState(filters.boat_model_id);
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);

    const applyFilters = (e?: FormEvent) => {
        e?.preventDefault();
        router.get(
            '/admin/orders',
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
        router.get('/admin/orders');
    };

    return (
        <AdminLayout
            title="Orders"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Orders', href: '/admin/orders' },
            ]}
        >
            <Head title="Orders — BoatCraft" />

            <div className="space-y-6">
                <PageHeader
                    title="Boat Manufacturing Orders"
                    description="Create and manage confirmed yard orders from approved Saved Designs, track advance & balance payments, and update production milestones."
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Link href="/admin/saved-designs">
                                <Button label="Saved Designs" size="sm" variant="secondary" />
                            </Link>
                            <Link href="/admin/orders/create">
                                <Button label="Create Order" size="sm" variant="primary" icon={<Plus className="h-4 w-4" />} />
                            </Link>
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
                                placeholder="Order #, Design #, Customer..."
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
                                value={(dateFrom || undefined) as OrderFilterIsoDate}
                                onChange={(val) => setDateFrom(val ?? '')}
                                width="100%"
                            />
                            <DateInput
                                label="To"
                                isLabelHidden
                                size="sm"
                                hasClear
                                value={(dateTo || undefined) as OrderFilterIsoDate}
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
                    {orders.data.length === 0 ? (
                        <EmptyState
                            icon={PackageCheck}
                            title="No confirmed orders yet"
                            description="Once a customer accepts a quotation, convert that quotation into a confirmed boat manufacturing order."
                        />
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b border-slate-200 bg-slate-50/75 text-xs tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                                        <tr>
                                            <th className="px-4 py-3 font-semibold">Order #</th>
                                            <th className="px-4 py-3 font-semibold">Customer</th>
                                            <th className="px-4 py-3 font-semibold">Vessel &amp; Preview</th>
                                            <th className="px-4 py-3 font-semibold">Order &amp; Est. Completion</th>
                                            <th className="px-4 py-3 text-right font-semibold">Price / Advance / Balance</th>
                                            <th className="px-4 py-3 font-semibold">Status</th>
                                            <th className="px-4 py-3 text-right font-semibold">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {orders.data.map((order) => (
                                            <tr key={order.id} className="transition hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                                                <td className="px-4 py-3">
                                                    <Link
                                                        href={`/admin/orders/${order.id}`}
                                                        className="font-mono text-xs font-bold text-[#126B9A] hover:underline dark:text-cyan-300"
                                                    >
                                                        {order.orderNumber}
                                                    </Link>
                                                    {order.designReference ? (
                                                        <div className="font-mono text-[11px] text-[#0891B2]">{order.designReference}</div>
                                                    ) : order.quotationNumber ? (
                                                        <div className="font-mono text-[11px] text-slate-400">{order.quotationNumber}</div>
                                                    ) : null}
                                                </td>
                                                <td className="px-4 py-3 text-xs">
                                                    <div className="font-medium text-slate-900 dark:text-white">{order.customerName}</div>
                                                    {order.customerPhone && <div className="text-[11px] text-slate-500">{order.customerPhone}</div>}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-2.5">
                                                        {order.thumbnailUrl ? (
                                                            <img
                                                                src={order.thumbnailUrl}
                                                                alt={order.boatModelName}
                                                                className="h-9 w-12 shrink-0 rounded-md border border-slate-200 object-cover dark:border-slate-700"
                                                            />
                                                        ) : (
                                                            <div className="flex h-9 w-12 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-400 dark:bg-slate-800">
                                                                <Ship className="h-4 w-4" />
                                                            </div>
                                                        )}
                                                        <div className="text-xs">
                                                            <div className="font-medium text-slate-800 dark:text-slate-200">{order.boatModelName}</div>
                                                            {order.boatName && <div className="text-[11px] text-slate-500">"{order.boatName}"</div>}
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                                                    <div>Order: {order.orderDate ?? '—'}</div>
                                                    <div className="text-[11px] text-slate-400">Est: {order.estimatedCompletionDate ?? 'Not scheduled'}</div>
                                                </td>
                                                <td className="px-4 py-3 text-right font-mono text-xs text-slate-900 dark:text-white">
                                                    <div className="font-semibold">
                                                        {order.currency}{' '}
                                                        {Number(order.grandTotal).toLocaleString(undefined, {
                                                            minimumFractionDigits: 2,
                                                            maximumFractionDigits: 2,
                                                        })}
                                                    </div>
                                                    <div className="text-[11px] text-emerald-700 dark:text-emerald-300">
                                                        Adv: {Number(order.advancePayment ?? '0').toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                    </div>
                                                    <div className="text-[11px] text-slate-500">
                                                        Bal: {Number(order.remainingBalance ?? order.grandTotal).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <OrderStatusBadge status={order.status} label={order.statusLabel} />
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <Link href={`/admin/orders/${order.id}`}>
                                                        <Button label="Manage" size="sm" variant="secondary" icon={<Eye className="h-3.5 w-3.5" />} />
                                                    </Link>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <AdminPagination
                                currentPage={orders.current_page}
                                lastPage={orders.last_page}
                                total={orders.total}
                                from={orders.from}
                                to={orders.to}
                                links={orders.links}
                            />
                        </>
                    )}
                </Card>
            </div>
        </AdminLayout>
    );
}
