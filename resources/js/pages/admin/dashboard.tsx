import { EmptyState } from '@/components/admin/EmptyState';
import { LoadingSkeleton, TableRowsSkeleton } from '@/components/admin/LoadingSkeleton';
import { PageHeader } from '@/components/admin/PageHeader';
import { PopularBoatModels } from '@/components/admin/PopularBoatModels';
import { RequestOverviewChart } from '@/components/admin/RequestOverviewChart';
import { StatisticCard } from '@/components/admin/StatisticCard';
import { OrderStatusBadge, SavedDesignStatusBadge } from '@/components/admin/StatusIndicator';
import AdminLayout from '@/layouts/admin-layout';
import { SharedData } from '@/types';
import { AdminDashboardData } from '@/types/admin';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertCircle,
    Anchor,
    Banknote,
    BookmarkCheck,
    CheckCircle2,
    Clock,
    Compass,
    Filter,
    Hammer,
    PackageCheck,
    RotateCcw,
    Users,
} from 'lucide-react';
import { type ComponentProps, FormEvent, useState } from 'react';

type DashboardIsoDate = ComponentProps<typeof DateInput>['value'];

interface AdminDashboardProps {
    dashboard: AdminDashboardData;
}

export default function AdminDashboard({ dashboard }: AdminDashboardProps) {
    const { auth } = usePage<SharedData>().props;
    const [dateFrom, setDateFrom] = useState(dashboard.filters.date_from);
    const [dateTo, setDateTo] = useState(dashboard.filters.date_to);
    const [isLoading, setIsLoading] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [chartTab, setChartTab] = useState<'designs' | 'orders'>('designs');

    const applyFilters = (e: FormEvent) => {
        e.preventDefault();
        setIsLoading(true);
        setLoadError(null);
        router.get(
            '/admin/dashboard',
            {
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
            },
            {
                preserveState: true,
                onError: () => setLoadError('Unable to refresh dashboard data for the selected date range.'),
                onFinish: () => setIsLoading(false),
            },
        );
    };

    const resetFilters = () => {
        setDateFrom('');
        setDateTo('');
        setIsLoading(true);
        setLoadError(null);
        router.get(
            '/admin/dashboard',
            {},
            {
                onError: () => setLoadError('Unable to reset dashboard filters.'),
                onFinish: () => setIsLoading(false),
            },
        );
    };

    const { stats } = dashboard;

    const formattedConfirmedOrderValue = `${stats.default_currency ?? 'LKR'} ${Number(stats.confirmed_order_value ?? '0').toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

    const statisticCards = [
        {
            label: 'Total Customers',
            value: stats.total_customers,
            icon: Users,
            accentClassName: 'bg-[#0891B2]/15 text-[#0891B2] dark:bg-cyan-950 dark:text-cyan-300',
            href: '/admin/customers',
        },
        {
            label: 'Total Saved Designs',
            value: stats.total_saved_designs ?? 0,
            icon: BookmarkCheck,
            accentClassName: 'bg-[#126B9A]/15 text-[#126B9A] dark:bg-sky-950 dark:text-sky-300',
            href: '/admin/saved-designs',
        },
        {
            label: 'Total Orders',
            value: stats.total_orders ?? 0,
            icon: PackageCheck,
            accentClassName: 'bg-[#092D40]/10 text-[#092D40] dark:bg-sky-900/50 dark:text-sky-300',
            href: '/admin/orders',
        },
        {
            label: 'Pending Orders',
            value: stats.pending_orders ?? 0,
            comparisonText: 'Confirmed & awaiting production',
            icon: Clock,
            accentClassName: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
            href: '/admin/orders?status=confirmed',
        },
        {
            label: 'Boats in Production',
            value: stats.orders_in_production ?? 0,
            comparisonText: 'In production & inspection',
            icon: Hammer,
            accentClassName: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
            href: '/admin/orders?status=in_production',
        },
        {
            label: 'Completed Orders',
            value: stats.completed_orders ?? stats.delivered_orders ?? 0,
            comparisonText: `${stats.orders_ready_for_delivery ?? 0} ready for delivery`,
            icon: CheckCircle2,
            accentClassName: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
            href: '/admin/orders?status=delivered',
        },
        {
            label: 'Confirmed Order Value',
            value: formattedConfirmedOrderValue,
            comparisonText: 'Non-cancelled yard orders',
            icon: Banknote,
            accentClassName: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
            href: '/admin/orders',
        },
    ];

    return (
        <AdminLayout
            title="Dashboard"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Dashboard', href: '/admin/dashboard' },
            ]}
        >
            <Head title="Yard Operations Dashboard — BoatCraft" />

            <div className="space-y-6">
                <PageHeader
                    title={`Welcome back, ${auth.user?.name ?? 'Admin'}`}
                    description="Operate live 3D customer boat customizations, saved yard designs, and boat production orders."
                    actions={
                        <div className="flex flex-wrap items-end gap-2.5">
                            <Button
                                label="New Customization"
                                size="sm"
                                variant="primary"
                                icon={<Compass className="h-4 w-4" />}
                                onClick={() => router.visit('/admin/studio?fresh=1')}
                            />
                            <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-2">
                                <DateInput
                                    label="From Date"
                                    size="sm"
                                    hasClear
                                    value={(dateFrom || undefined) as DashboardIsoDate}
                                    onChange={(val) => setDateFrom(val ?? '')}
                                    width={155}
                                />
                                <DateInput
                                    label="To Date"
                                    size="sm"
                                    hasClear
                                    value={(dateTo || undefined) as DashboardIsoDate}
                                    onChange={(val) => setDateTo(val ?? '')}
                                    width={155}
                                />
                                <Button
                                    label="Apply"
                                    type="submit"
                                    size="sm"
                                    variant="secondary"
                                    icon={<Filter className="h-3.5 w-3.5" />}
                                    isLoading={isLoading}
                                />
                                {(dateFrom || dateTo) && (
                                    <Button
                                        label="Clear"
                                        type="button"
                                        size="sm"
                                        variant="secondary"
                                        icon={<RotateCcw className="h-3.5 w-3.5" />}
                                        isDisabled={isLoading}
                                        onClick={resetFilters}
                                    />
                                )}
                            </form>
                        </div>
                    }
                />

                {loadError && (
                    <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 dark:border-rose-800/70 dark:bg-rose-950/50 dark:text-rose-200">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>{loadError}</span>
                    </div>
                )}

                {isLoading ? (
                    <LoadingSkeleton />
                ) : (
                    <>
                        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7" aria-label="Dashboard statistics">
                            {statisticCards.map((card) => (
                                <StatisticCard
                                    key={card.label}
                                    label={card.label}
                                    value={card.value}
                                    comparisonText={card.comparisonText}
                                    icon={card.icon}
                                    accentClassName={card.accentClassName}
                                    href={card.href}
                                />
                            ))}
                        </section>

                        <section className="grid gap-6 lg:grid-cols-12">
                            <div className="lg:col-span-7">
                                <Card padding={5} elevation="low">
                                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                                {chartTab === 'designs' ? 'Monthly Saved Customizations' : 'Monthly Yard Orders'}
                                            </h3>
                                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                                {chartTab === 'designs'
                                                    ? 'Saved boat designs updated across the yard'
                                                    : 'Confirmed boat manufacturing orders created per month'}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                            <Button
                                                label="Saved Designs"
                                                size="sm"
                                                variant={chartTab === 'designs' ? 'primary' : 'secondary'}
                                                onClick={() => setChartTab('designs')}
                                            />
                                            <Button
                                                label="Orders"
                                                size="sm"
                                                variant={chartTab === 'orders' ? 'primary' : 'secondary'}
                                                onClick={() => setChartTab('orders')}
                                            />
                                        </div>
                                    </div>
                                    <RequestOverviewChart
                                        data={chartTab === 'designs' ? (dashboard.monthly_designs ?? []) : (dashboard.monthly_orders ?? [])}
                                        loading={isLoading}
                                    />
                                </Card>
                            </div>

                            <div className="lg:col-span-5">
                                <Card padding={5} elevation="low">
                                    <div className="mb-3">
                                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Order Status Breakdown</h3>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">Distribution across yard manufacturing stages</p>
                                    </div>
                                    {!dashboard.order_status_distribution ||
                                    dashboard.order_status_distribution.every((item) => item.count === 0) ? (
                                        <EmptyState
                                            icon={PackageCheck}
                                            title="No Orders Yet"
                                            description="Create your first boat order from an approved saved design."
                                        />
                                    ) : (
                                        <div className="space-y-2.5">
                                            {dashboard.order_status_distribution.map((item) => (
                                                <div key={item.status} className="space-y-1">
                                                    <div className="flex items-center justify-between text-xs">
                                                        <OrderStatusBadge status={item.status} label={item.label} />
                                                        <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-300">
                                                            {item.count} ({item.percentage}%)
                                                        </span>
                                                    </div>
                                                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                                        <div
                                                            className="h-full rounded-full bg-[#0891B2]"
                                                            style={{ width: `${Math.min(100, item.percentage)}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </Card>
                            </div>
                        </section>
                    </>
                )}

                <section className="grid gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-8">
                        <Card padding={0} elevation="low">
                            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Customizations</h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Latest boat designs saved during yard consultations</p>
                                </div>
                                <Link href="/admin/saved-designs" className="text-xs font-semibold text-[#126B9A] hover:underline dark:text-sky-400">
                                    View All Designs
                                </Link>
                            </div>

                            {isLoading ? (
                                <div className="p-5">
                                    <TableRowsSkeleton rows={4} />
                                </div>
                            ) : !dashboard.recent_designs || dashboard.recent_designs.length === 0 ? (
                                <div className="p-6">
                                    <EmptyState
                                        icon={BookmarkCheck}
                                        title="No Saved Customizations Yet"
                                        description="Start a New Customization session to design a boat in 3D and save it here."
                                    />
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                                            <tr>
                                                <th className="px-4 py-2.5">Design Ref</th>
                                                <th className="px-4 py-2.5">Customer / Boat</th>
                                                <th className="px-4 py-2.5">Status</th>
                                                <th className="px-4 py-2.5 text-right">Studio</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                            {dashboard.recent_designs.map((design) => (
                                                <tr key={design.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                    <td className="px-4 py-2.5">
                                                        <div className="flex items-center gap-2.5">
                                                            <div className="h-9 w-12 shrink-0 overflow-hidden rounded border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                                                                {design.preview_url ? (
                                                                    <img
                                                                        src={design.preview_url}
                                                                        alt={design.reference_number}
                                                                        className="h-full w-full object-cover"
                                                                    />
                                                                ) : (
                                                                    <div className="flex h-full w-full items-center justify-center text-slate-400">
                                                                        <Anchor className="h-3.5 w-3.5" />
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div>
                                                                <Link
                                                                    href={`/admin/saved-designs/${design.id}`}
                                                                    className="font-mono font-semibold text-[#126B9A] hover:underline dark:text-sky-400"
                                                                >
                                                                    {design.reference_number}
                                                                </Link>
                                                                <p className="max-w-[160px] truncate text-[11px] text-slate-500">{design.title}</p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-2.5">
                                                        <p className="font-medium text-slate-800 dark:text-slate-200">{design.customer_name}</p>
                                                        <p className="text-[11px] text-slate-500">
                                                            {design.boat_model_name}
                                                            {design.boat_name ? ` · “${design.boat_name}”` : ''}
                                                        </p>
                                                    </td>
                                                    <td className="px-4 py-2.5">
                                                        <SavedDesignStatusBadge status={design.status} label={design.status_label} />
                                                    </td>
                                                    <td className="px-4 py-2.5 text-right">
                                                        <Link
                                                            href={`/admin/studio?design=${design.id}`}
                                                            className="font-semibold text-[#0891B2] hover:underline dark:text-cyan-400"
                                                        >
                                                            Open
                                                        </Link>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </Card>
                    </div>

                    <div className="space-y-6 lg:col-span-4">
                        <Card padding={5} elevation="low">
                            <div className="mb-3">
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Popular Boat Models</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Most customized FRP hulls</p>
                            </div>
                            <PopularBoatModels models={dashboard.top_boat_models} loading={isLoading} />
                        </Card>
                    </div>
                </section>

                <section aria-label="Recent yard orders">
                    <Card padding={0} elevation="low">
                        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Orders</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Latest confirmed boat orders &amp; payment balances</p>
                            </div>
                            <Link href="/admin/orders" className="text-xs font-semibold text-[#126B9A] hover:underline dark:text-sky-400">
                                View All Orders
                            </Link>
                        </div>
                        {!dashboard.recent_orders || dashboard.recent_orders.length === 0 ? (
                            <div className="p-6">
                                <EmptyState
                                    icon={PackageCheck}
                                    title="No Orders Yet"
                                    description="Create an order from an approved saved design inside Saved Designs or the Studio."
                                />
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                                        <tr>
                                            <th className="px-4 py-2.5">Order No.</th>
                                            <th className="px-4 py-2.5">Design Ref</th>
                                            <th className="px-4 py-2.5">Customer / Boat</th>
                                            <th className="px-4 py-2.5">Price</th>
                                            <th className="px-4 py-2.5">Advance</th>
                                            <th className="px-4 py-2.5">Balance</th>
                                            <th className="px-4 py-2.5">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                        {dashboard.recent_orders.map((order) => (
                                            <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                <td className="px-4 py-2.5 font-mono font-semibold">
                                                    <Link href={`/admin/orders/${order.id}`} className="text-[#126B9A] hover:underline dark:text-sky-400">
                                                        {order.order_number}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-slate-300">
                                                    {order.design_reference ?? '—'}
                                                </td>
                                                <td className="px-4 py-2.5">
                                                    <p className="font-medium text-slate-800 dark:text-slate-200">{order.customer_name}</p>
                                                    <p className="text-[11px] text-slate-500">{order.boat_model_name}</p>
                                                </td>
                                                <td className="px-4 py-2.5 font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                                                    {order.currency} {Number(order.grand_total).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </td>
                                                <td className="px-4 py-2.5 tabular-nums text-emerald-700 dark:text-emerald-300">
                                                    {order.currency} {Number(order.advance_payment ?? '0').toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </td>
                                                <td className="px-4 py-2.5 font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                                                    {order.currency} {Number(order.remaining_balance ?? order.grand_total).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                                                </td>
                                                <td className="px-4 py-2.5">
                                                    <OrderStatusBadge status={order.status} label={order.status_label} />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Card>
                </section>
            </div>
        </AdminLayout>
    );
}
