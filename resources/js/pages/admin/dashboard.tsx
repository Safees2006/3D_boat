import { EmptyState } from '@/components/admin/EmptyState';
import { LoadingSkeleton, TableRowsSkeleton } from '@/components/admin/LoadingSkeleton';
import { PageHeader } from '@/components/admin/PageHeader';
import { PopularBoatModels } from '@/components/admin/PopularBoatModels';
import { RecentRequestsTable } from '@/components/admin/RecentRequestsTable';
import { RequestOverviewChart } from '@/components/admin/RequestOverviewChart';
import { RequestStatusChart } from '@/components/admin/RequestStatusChart';
import { StatisticCard } from '@/components/admin/StatisticCard';
import { OrderStatusBadge, QuotationStatusBadge } from '@/components/admin/StatusIndicator';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { DateInput } from '@astryxdesign/core/DateInput';
import AdminLayout from '@/layouts/admin-layout';
import { SharedData } from '@/types';
import { AdminDashboardData } from '@/types/admin';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Activity,
    AlertCircle,
    Banknote,
    CheckCircle2,
    ClipboardList,
    Clock,
    FileText,
    Filter,
    Hammer,
    PackageCheck,
    RotateCcw,
    Ship,
    Sparkles,
    Truck,
    Users,
    XCircle,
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
    const [salesSeriesTab, setSalesSeriesTab] = useState<'quotations' | 'orders'>('quotations');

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

    const statisticCards = [
        {
            label: 'Total Customization Requests',
            value: stats.total_requests,
            icon: ClipboardList,
            accentClassName: 'bg-[#092D40]/10 text-[#092D40] dark:bg-sky-900/50 dark:text-sky-300',
            href: '/admin/customization-requests',
        },
        {
            label: 'Newly Submitted Requests',
            value: stats.submitted_requests,
            icon: Sparkles,
            accentClassName: 'bg-sky-100 text-sky-700 dark:bg-sky-950 dark:text-sky-300',
            href: '/admin/customization-requests?status=submitted',
        },
        {
            label: 'Pending Requests',
            value: stats.pending_requests,
            icon: Clock,
            accentClassName: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
            href: '/admin/customization-requests?status=under_review',
        },
        {
            label: 'Approved Requests',
            value: stats.approved_requests,
            icon: CheckCircle2,
            accentClassName: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
            href: '/admin/customization-requests?status=approved',
        },
        {
            label: 'Rejected Requests',
            value: stats.rejected_requests,
            icon: XCircle,
            accentClassName: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300',
            href: '/admin/customization-requests?status=rejected',
        },
        {
            label: 'Total Customers',
            value: stats.total_customers,
            icon: Users,
            accentClassName: 'bg-[#0891B2]/15 text-[#0891B2] dark:bg-cyan-950 dark:text-cyan-300',
            href: '/admin/customers',
        },
        {
            label: 'Total Boat Models',
            value: stats.total_boat_models,
            icon: Ship,
            accentClassName: 'bg-[#126B9A]/15 text-[#126B9A] dark:bg-sky-950 dark:text-sky-300',
        },
    ];

    const formattedConfirmedOrderValue = `${stats.default_currency ?? 'LKR'} ${Number(stats.confirmed_order_value ?? '0').toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;

    const salesCards = [
        {
            label: 'Total Quotations',
            value: stats.total_quotations ?? 0,
            comparisonText: `${stats.draft_quotations ?? 0} draft · ${stats.sent_quotations ?? 0} sent · ${stats.accepted_quotations ?? 0} accepted · ${stats.expired_quotations ?? 0} exp.`,
            icon: FileText,
            accentClassName: 'bg-[#126B9A]/15 text-[#126B9A] dark:bg-sky-950 dark:text-sky-300',
            href: '/admin/quotations',
        },
        {
            label: 'Total Orders',
            value: stats.total_orders ?? 0,
            comparisonText: `${stats.delivered_orders ?? 0} delivered`,
            icon: PackageCheck,
            accentClassName: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
            href: '/admin/orders',
        },
        {
            label: 'Orders in Production',
            value: stats.orders_in_production ?? 0,
            icon: Hammer,
            accentClassName: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
            href: '/admin/orders?status=in_production',
        },
        {
            label: 'Ready / Delivered',
            value: `${stats.orders_ready_for_delivery ?? 0} / ${stats.delivered_orders ?? 0}`,
            comparisonText: 'Ready / Delivered',
            icon: Truck,
            accentClassName: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300',
            href: '/admin/orders?status=ready_for_delivery',
        },
        {
            label: 'Total Confirmed Order Value',
            value: formattedConfirmedOrderValue,
            comparisonText: 'Non-cancelled orders',
            icon: Banknote,
            accentClassName: 'bg-[#092D40]/10 text-[#092D40] dark:bg-sky-900/50 dark:text-sky-300',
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
            <Head title="Admin Dashboard — BoatCraft" />

            <div className="space-y-6">
                {/* Welcome Header & Date Range Filter */}
                <PageHeader
                    title={`Welcome back, ${auth.user?.name ?? 'Admin'}`}
                    description="Monitor Sri Lankan FRP fishing boat customization demand, active yard reviews, and customer activity."
                    actions={
                        <form onSubmit={applyFilters} className="flex flex-wrap items-end gap-2.5">
                            <DateInput
                                label="From Date"
                                size="sm"
                                hasClear
                                value={(dateFrom || undefined) as DashboardIsoDate}
                                onChange={(val) => setDateFrom(val ?? '')}
                                width={165}
                            />
                            <DateInput
                                label="To Date"
                                size="sm"
                                hasClear
                                value={(dateTo || undefined) as DashboardIsoDate}
                                onChange={(val) => setDateTo(val ?? '')}
                                width={165}
                            />
                            <Button
                                label="Apply"
                                type="submit"
                                size="sm"
                                variant="primary"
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
                        {/* Statistics Cards */}
                        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7" aria-label="Dashboard statistics">
                            {statisticCards.map((card) => (
                                <StatisticCard
                                    key={card.label}
                                    label={card.label}
                                    value={card.value}
                                    icon={card.icon}
                                    accentClassName={card.accentClassName}
                                    href={card.href}
                                />
                            ))}
                        </section>

                        {/* Charts Section */}
                        <section className="grid gap-6 lg:grid-cols-12">
                            <div className="lg:col-span-7">
                                <Card padding={5} elevation="low">
                                    <div className="mb-3">
                                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Request Overview</h3>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">Monthly customization request submissions</p>
                                    </div>
                                    <RequestOverviewChart data={dashboard.monthly_requests} loading={isLoading} />
                                </Card>
                            </div>

                            <div className="lg:col-span-5">
                                <Card padding={5} elevation="low">
                                    <div className="mb-3">
                                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Request Status Distribution</h3>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">Share across all six review workflow stages</p>
                                    </div>
                                    <RequestStatusChart data={dashboard.status_distribution} loading={isLoading} />
                                </Card>
                            </div>
                        </section>
                    </>
                )}

                {/* Recent Customization Requests + Popular Boat Models & Activity */}
                <section className="grid gap-6 lg:grid-cols-12">
                    <div className="lg:col-span-8">
                        <Card padding={0} elevation="low">
                            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Customization Requests</h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Latest boat customization submissions from customers</p>
                                </div>
                                <Link
                                    href="/admin/customization-requests"
                                    className="text-xs font-semibold text-[#126B9A] hover:underline dark:text-sky-400"
                                >
                                    View All Requests
                                </Link>
                            </div>

                            <RecentRequestsTable requests={dashboard.recent_requests} loading={isLoading} />
                        </Card>
                    </div>

                    <div className="space-y-6 lg:col-span-4">
                        <Card padding={5} elevation="low">
                            <div className="mb-3">
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Popular Boat Models</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Most requested FRP hulls</p>
                            </div>
                            <PopularBoatModels models={dashboard.top_boat_models} loading={isLoading} />
                        </Card>

                        <Card padding={5} elevation="low">
                            <div className="mb-3 flex items-center gap-2">
                                <Activity className="h-4 w-4 text-[#0891B2]" />
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Activity</h3>
                            </div>

                            {isLoading ? (
                                <TableRowsSkeleton rows={3} />
                            ) : dashboard.recent_activity.length === 0 ? (
                                <EmptyState
                                    icon={Activity}
                                    title="No Recent Activity"
                                    description="Submissions, assignments, and review updates will appear here."
                                />
                            ) : (
                                <div className="space-y-3">
                                    {dashboard.recent_activity.map((item) => (
                                        <div key={item.id} className="border-l-2 border-[#0891B2]/50 pl-3 text-xs">
                                            <p className="font-medium text-slate-800 dark:text-slate-200">{item.description}</p>
                                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                                {item.actor_name} · {item.created_at ? new Date(item.created_at).toLocaleString() : ''}
                                            </p>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </Card>
                    </div>
                </section>

                {/* Phase 08 — Quotations & Manufacturing Orders */}
                <section className="space-y-4" aria-label="Quotations and orders overview">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Quotations &amp; Manufacturing Orders</h2>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Track issued quotations, customer acceptance pipeline, production milestones, and confirmed order value.
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button label="Pricing Rules" size="sm" variant="secondary" onClick={() => router.visit('/admin/pricing-rules')} />
                            <Button label="Quotations" size="sm" variant="secondary" onClick={() => router.visit('/admin/quotations')} />
                            <Button label="Orders" size="sm" variant="primary" onClick={() => router.visit('/admin/orders')} />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                        {salesCards.map((card) => (
                            <StatisticCard
                                key={card.label}
                                label={card.label}
                                value={card.value}
                                icon={card.icon}
                                accentClassName={card.accentClassName}
                                comparisonText={card.comparisonText}
                                href={card.href}
                            />
                        ))}
                    </div>

                    <div className="grid gap-6 lg:grid-cols-12">
                        <div className="lg:col-span-7">
                            <Card padding={5} elevation="low">
                                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                            {salesSeriesTab === 'quotations' ? 'Monthly Quotations' : 'Monthly Orders'}
                                        </h3>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            {salesSeriesTab === 'quotations' ? 'Quotations created per month' : 'Confirmed manufacturing orders per month'}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        <Button
                                            label="Quotations"
                                            size="sm"
                                            variant={salesSeriesTab === 'quotations' ? 'primary' : 'secondary'}
                                            onClick={() => setSalesSeriesTab('quotations')}
                                        />
                                        <Button
                                            label="Orders"
                                            size="sm"
                                            variant={salesSeriesTab === 'orders' ? 'primary' : 'secondary'}
                                            onClick={() => setSalesSeriesTab('orders')}
                                        />
                                    </div>
                                </div>
                                <RequestOverviewChart
                                    data={salesSeriesTab === 'quotations' ? (dashboard.monthly_quotations ?? []) : (dashboard.monthly_orders ?? [])}
                                    loading={isLoading}
                                />
                            </Card>
                        </div>

                        <div className="lg:col-span-5">
                            <Card padding={5} elevation="low">
                                <div className="mb-3">
                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Order Status Breakdown</h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Distribution across yard manufacturing milestones</p>
                                </div>
                                {!dashboard.order_status_distribution ||
                                dashboard.order_status_distribution.every((item) => item.count === 0) ? (
                                    <EmptyState
                                        icon={PackageCheck}
                                        title="No Confirmed Orders Yet"
                                        description="Manufacturing status counts appear once quotations are converted into orders."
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
                    </div>

                    <div className="grid gap-6 lg:grid-cols-2">
                        <Card padding={0} elevation="low">
                            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Quotations</h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Latest customer boat quotations</p>
                                </div>
                                <Link href="/admin/quotations" className="text-xs font-semibold text-[#126B9A] hover:underline dark:text-sky-400">
                                    View All
                                </Link>
                            </div>
                            {!dashboard.recent_quotations || dashboard.recent_quotations.length === 0 ? (
                                <div className="p-6">
                                    <EmptyState
                                        icon={FileText}
                                        title="No Quotations Yet"
                                        description="Quotations created from approved requests will appear here."
                                    />
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                                            <tr>
                                                <th className="px-4 py-2.5">Quotation No.</th>
                                                <th className="px-4 py-2.5">Customer / Boat</th>
                                                <th className="px-4 py-2.5">Total</th>
                                                <th className="px-4 py-2.5">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                            {dashboard.recent_quotations.map((q) => (
                                                <tr key={q.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                    <td className="px-4 py-2.5 font-mono font-semibold">
                                                        <Link href={`/admin/quotations/${q.quotation_number}`} className="text-[#126B9A] hover:underline dark:text-sky-400">
                                                            {q.quotation_number}
                                                        </Link>
                                                    </td>
                                                    <td className="px-4 py-2.5">
                                                        <p className="font-medium text-slate-800 dark:text-slate-200">{q.customer_name}</p>
                                                        <p className="text-[11px] text-slate-500">{q.boat_model_name}</p>
                                                    </td>
                                                    <td className="px-4 py-2.5 font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                                                        {q.currency} {Number(q.grand_total).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                    </td>
                                                    <td className="px-4 py-2.5">
                                                        <QuotationStatusBadge status={q.status} label={q.status_label} />
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </Card>

                        <Card padding={0} elevation="low">
                            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Recent Manufacturing Orders</h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Latest confirmed boat builds</p>
                                </div>
                                <Link href="/admin/orders" className="text-xs font-semibold text-[#126B9A] hover:underline dark:text-sky-400">
                                    View All
                                </Link>
                            </div>
                            {!dashboard.recent_orders || dashboard.recent_orders.length === 0 ? (
                                <div className="p-6">
                                    <EmptyState
                                        icon={PackageCheck}
                                        title="No Orders Yet"
                                        description="Orders converted from accepted quotations will appear here."
                                    />
                                </div>
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-xs">
                                        <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                                            <tr>
                                                <th className="px-4 py-2.5">Order No.</th>
                                                <th className="px-4 py-2.5">Customer / Boat</th>
                                                <th className="px-4 py-2.5">Total</th>
                                                <th className="px-4 py-2.5">Status</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                            {dashboard.recent_orders.map((order) => (
                                                <tr key={order.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                    <td className="px-4 py-2.5 font-mono font-semibold">
                                                        <Link href={`/admin/orders/${order.order_number}`} className="text-[#126B9A] hover:underline dark:text-sky-400">
                                                            {order.order_number}
                                                        </Link>
                                                    </td>
                                                    <td className="px-4 py-2.5">
                                                        <p className="font-medium text-slate-800 dark:text-slate-200">{order.customer_name}</p>
                                                        <p className="text-[11px] text-slate-500">{order.boat_model_name}</p>
                                                    </td>
                                                    <td className="px-4 py-2.5 font-semibold tabular-nums text-slate-800 dark:text-slate-200">
                                                        {order.currency} {Number(order.grand_total).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                    </div>
                </section>
            </div>
        </AdminLayout>
    );
}
