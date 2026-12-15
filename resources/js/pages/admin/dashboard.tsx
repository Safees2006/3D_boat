import { EmptyState } from '@/components/admin/EmptyState';
import { LoadingSkeleton, TableRowsSkeleton } from '@/components/admin/LoadingSkeleton';
import { PageHeader } from '@/components/admin/PageHeader';
import { PopularBoatModels } from '@/components/admin/PopularBoatModels';
import { RecentRequestsTable } from '@/components/admin/RecentRequestsTable';
import { RequestOverviewChart } from '@/components/admin/RequestOverviewChart';
import { RequestStatusChart } from '@/components/admin/RequestStatusChart';
import { StatisticCard } from '@/components/admin/StatisticCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AdminLayout from '@/layouts/admin-layout';
import { SharedData } from '@/types';
import { AdminDashboardData } from '@/types/admin';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Activity, AlertCircle, CheckCircle2, ClipboardList, Clock, Filter, RotateCcw, Ship, Sparkles, Users, XCircle } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface AdminDashboardProps {
    dashboard: AdminDashboardData;
}

export default function AdminDashboard({ dashboard }: AdminDashboardProps) {
    const { auth } = usePage<SharedData>().props;
    const [dateFrom, setDateFrom] = useState(dashboard.filters.date_from);
    const [dateTo, setDateTo] = useState(dashboard.filters.date_to);
    const [isLoading, setIsLoading] = useState(false);
    const [loadError, setLoadError] = useState<string | null>(null);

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
                            <div className="space-y-1">
                                <Label htmlFor="dash-from" className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                    From Date
                                </Label>
                                <Input
                                    id="dash-from"
                                    type="date"
                                    value={dateFrom}
                                    onChange={(e) => setDateFrom(e.target.value)}
                                    className="h-9 w-38 text-xs dark:border-slate-700 dark:bg-slate-950"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="dash-to" className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                    To Date
                                </Label>
                                <Input
                                    id="dash-to"
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => setDateTo(e.target.value)}
                                    className="h-9 w-38 text-xs dark:border-slate-700 dark:bg-slate-950"
                                />
                            </div>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={isLoading}
                                className="h-9 bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                            >
                                <Filter className="mr-1.5 h-3.5 w-3.5" />
                                Apply
                            </Button>
                            {(dateFrom || dateTo) && (
                                <Button type="button" size="sm" variant="outline" onClick={resetFilters} disabled={isLoading} className="h-9">
                                    <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                    Clear
                                </Button>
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
                            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
                                <div className="mb-3">
                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Request Overview</h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Monthly customization request submissions</p>
                                </div>
                                <RequestOverviewChart data={dashboard.monthly_requests} loading={isLoading} />
                            </div>

                            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
                                <div className="mb-3">
                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Request Status Distribution</h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">Share across all six review workflow stages</p>
                                </div>
                                <RequestStatusChart data={dashboard.status_distribution} loading={isLoading} />
                            </div>
                        </section>
                    </>
                )}

                {/* Recent Customization Requests + Popular Boat Models & Activity */}
                <section className="grid gap-6 lg:grid-cols-12">
                    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-8 dark:border-slate-800 dark:bg-slate-900">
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
                    </div>

                    <div className="space-y-6 lg:col-span-4">
                        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                            <div className="mb-3">
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Popular Boat Models</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">Most requested FRP hulls</p>
                            </div>
                            <PopularBoatModels models={dashboard.top_boat_models} loading={isLoading} />
                        </div>

                        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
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
                        </div>
                    </div>
                </section>
            </div>
        </AdminLayout>
    );
}
