import { AdminPagination } from '@/components/admin/AdminPagination';
import { EmptyState } from '@/components/admin/EmptyState';
import { RequestStatusBadge } from '@/components/admin/StatusBadge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { DateInput } from '@astryxdesign/core/DateInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import AdminLayout from '@/layouts/admin-layout';
import { AdminRequestRow, AdminReviewerOption, PaginatedPayload } from '@/types/admin';
import { Head, Link, router } from '@inertiajs/react';
import { Anchor, ArrowUpDown, Download, Eye, RotateCcw, Search } from 'lucide-react';
import { type ComponentProps, FormEvent, useState } from 'react';

type RequestFilterIsoDate = ComponentProps<typeof DateInput>['value'];

interface CustomizationRequestsIndexProps {
    requests: PaginatedPayload<AdminRequestRow>;
    filters: {
        search: string;
        status: string;
        boat_model_id: string;
        assigned_to: string;
        assigned_to_me: boolean;
        date_from: string;
        date_to: string;
        sort_by: string;
        sort_dir: string;
    };
    options: {
        statuses: Array<{ value: string; label: string }>;
        boatModels: Array<{ id: number; name: string; modelNumber: string }>;
        reviewers: AdminReviewerOption[];
    };
}

export default function CustomizationRequestsIndex({ requests, filters, options }: CustomizationRequestsIndexProps) {
    const canExport = true;

    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [boatModelId, setBoatModelId] = useState(filters.boat_model_id);
    const [assignedTo, setAssignedTo] = useState(filters.assigned_to);
    const [assignedToMe, setAssignedToMe] = useState(filters.assigned_to_me);
    const [dateFrom, setDateFrom] = useState(filters.date_from);
    const [dateTo, setDateTo] = useState(filters.date_to);
    const [loading, setLoading] = useState(false);

    const buildQueryObject = (overrides?: Partial<typeof filters>) => {
        const merged = {
            search,
            status,
            boat_model_id: boatModelId,
            assigned_to: assignedTo,
            assigned_to_me: assignedToMe,
            date_from: dateFrom,
            date_to: dateTo,
            sort_by: filters.sort_by,
            sort_dir: filters.sort_dir,
            ...overrides,
        };

        return {
            search: merged.search || undefined,
            status: merged.status || undefined,
            boat_model_id: merged.boat_model_id || undefined,
            assigned_to: !merged.assigned_to_me && merged.assigned_to ? merged.assigned_to : undefined,
            assigned_to_me: merged.assigned_to_me ? 1 : undefined,
            date_from: merged.date_from || undefined,
            date_to: merged.date_to || undefined,
            sort_by: merged.sort_by || undefined,
            sort_dir: merged.sort_dir || undefined,
        };
    };

    const runFilterQuery = (overrides?: Partial<typeof filters>) => {
        setLoading(true);
        router.get('/admin/customization-requests', buildQueryObject(overrides), {
            preserveState: true,
            onFinish: () => setLoading(false),
        });
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        runFilterQuery();
    };

    const handleClear = () => {
        setSearch('');
        setStatus('');
        setBoatModelId('');
        setAssignedTo('');
        setAssignedToMe(false);
        setDateFrom('');
        setDateTo('');
        setLoading(true);
        router.get('/admin/customization-requests', {}, { onFinish: () => setLoading(false) });
    };

    const toggleSort = (column: string) => {
        const nextDir = filters.sort_by === column && filters.sort_dir === 'desc' ? 'asc' : 'desc';
        runFilterQuery({ sort_by: column, sort_dir: nextDir });
    };

    const currentQueryString = typeof window !== 'undefined' ? window.location.search.replace(/^\?/, '') : '';
    const exportHref = `/admin/customization-requests/export${currentQueryString ? `?${currentQueryString}` : ''}`;

    return (
        <AdminLayout
            title="Customization Requests"
            breadcrumbs={[
                { title: 'Admin', href: '/admin/dashboard' },
                { title: 'Customization Requests', href: '/admin/customization-requests' },
            ]}
        >
            <Head title="Customization Requests — BoatCraft Admin" />

            <div className="space-y-5">
                {/* Filter Card */}
                <Card padding={4} elevation="low">
                    <form onSubmit={handleSubmit}>
                        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
                            <div className="lg:col-span-2">
                                <TextInput
                                    label="Search (Reference, Customer, Phone, Boat Name)"
                                    startIcon={<Search className="h-4 w-4" />}
                                    hasClear
                                    value={search}
                                    onChange={setSearch}
                                    placeholder="e.g. BC-2026-000001 or +94 77..."
                                    width="100%"
                                />
                            </div>

                            <Selector
                                label="Status"
                                value={status || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setStatus(next);
                                    runFilterQuery({ status: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Statuses' },
                                    ...options.statuses.map((item) => ({ value: item.value, label: item.label })),
                                ]}
                                width="100%"
                            />

                            <Selector
                                label="Boat Model"
                                hasSearch
                                value={boatModelId || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setBoatModelId(next);
                                    runFilterQuery({ boat_model_id: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Models' },
                                    ...options.boatModels.map((boat) => ({
                                        value: String(boat.id),
                                        label: `${boat.name} (${boat.modelNumber})`,
                                    })),
                                ]}
                                width="100%"
                            />

                            <Selector
                                label="Reviewer"
                                value={assignedToMe ? 'me' : assignedTo || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    if (next === 'me') {
                                        setAssignedToMe(true);
                                        setAssignedTo('');
                                        runFilterQuery({ assigned_to_me: true, assigned_to: '' });
                                    } else {
                                        setAssignedToMe(false);
                                        setAssignedTo(next);
                                        runFilterQuery({ assigned_to_me: false, assigned_to: next });
                                    }
                                }}
                                options={[
                                    { value: '__all__', label: 'Anyone' },
                                    { value: 'me', label: 'Assigned to Me' },
                                    { value: 'unassigned', label: 'Unassigned Only' },
                                    ...options.reviewers.map((rev) => ({ value: String(rev.id), label: rev.name })),
                                ]}
                                width="100%"
                            />

                            <div className="grid grid-cols-2 gap-2">
                                <DateInput
                                    label="From"
                                    size="sm"
                                    hasClear
                                    value={(dateFrom || undefined) as RequestFilterIsoDate}
                                    onChange={(val) => setDateFrom(val ?? '')}
                                    width="100%"
                                />
                                <DateInput
                                    label="To"
                                    size="sm"
                                    hasClear
                                    value={(dateTo || undefined) as RequestFilterIsoDate}
                                    onChange={(val) => setDateTo(val ?? '')}
                                    width="100%"
                                />
                            </div>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                            <div className="flex flex-wrap items-center gap-2">
                                <Button
                                    label="Search"
                                    type="submit"
                                    size="sm"
                                    variant="primary"
                                    icon={<Search className="h-3.5 w-3.5" />}
                                    isLoading={loading}
                                />
                                <Button
                                    label="Clear Filters"
                                    size="sm"
                                    variant="secondary"
                                    icon={<RotateCcw className="h-3.5 w-3.5" />}
                                    isDisabled={loading}
                                    onClick={handleClear}
                                />
                            </div>

                            {canExport && (
                                <Button
                                    label="Export Filtered CSV"
                                    href={exportHref}
                                    size="sm"
                                    variant="secondary"
                                    icon={<Download className="h-3.5 w-3.5 text-[#0891B2]" />}
                                />
                            )}
                        </div>
                    </form>
                </Card>

                {/* Data Table */}
                <Card padding={0} elevation="low">
                    {requests.data.length === 0 ? (
                        <EmptyState
                            icon={Anchor}
                            title="No customization requests found"
                            description="Adjust your search keywords or clear active filters to view requests."
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                                    <tr>
                                        <th className="px-4 py-3">Preview</th>
                                        <th className="px-4 py-3">
                                            <button
                                                type="button"
                                                onClick={() => toggleSort('reference_number')}
                                                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                                            >
                                                Reference
                                                <ArrowUpDown className="h-3 w-3" />
                                            </button>
                                        </th>
                                        <th className="px-4 py-3">Customer</th>
                                        <th className="px-4 py-3">Boat Model & Boat Name</th>
                                        <th className="px-4 py-3">
                                            <button
                                                type="button"
                                                onClick={() => toggleSort('submitted_at')}
                                                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                                            >
                                                Submitted
                                                <ArrowUpDown className="h-3 w-3" />
                                            </button>
                                        </th>
                                        <th className="px-4 py-3">
                                            <button
                                                type="button"
                                                onClick={() => toggleSort('status')}
                                                className="inline-flex items-center gap-1 hover:text-slate-900 dark:hover:text-white"
                                            >
                                                Status
                                                <ArrowUpDown className="h-3 w-3" />
                                            </button>
                                        </th>
                                        <th className="px-4 py-3">Assigned Reviewer</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {requests.data.map((req) => {
                                        const detailUrl = `/admin/customization-requests/${req.referenceNumber}${
                                            currentQueryString ? `?return_to=${encodeURIComponent(currentQueryString)}` : ''
                                        }`;

                                        return (
                                            <tr key={req.id} className="transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                                                <td className="px-4 py-3">
                                                    <div className="h-11 w-16 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                                                        {req.previewUrl ? (
                                                            <img
                                                                src={req.previewUrl}
                                                                alt={req.referenceNumber}
                                                                className="h-full w-full object-cover"
                                                            />
                                                        ) : (
                                                            <div className="flex h-full w-full items-center justify-center text-slate-400">
                                                                <Anchor className="h-4 w-4" />
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 font-mono text-xs font-bold text-[#092D40] dark:text-sky-300">
                                                    <Link href={detailUrl} className="hover:underline">
                                                        {req.referenceNumber}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="font-medium text-slate-900 dark:text-white">{req.customerName}</p>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400">{req.customerPhone}</p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className="font-medium text-slate-800 dark:text-slate-200">
                                                        {req.boatModelName}
                                                        {req.boatModelNumber ? ` (${req.boatModelNumber})` : ''}
                                                    </p>
                                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                                        {req.boatName ? `Name: "${req.boatName}"` : 'No boat name'}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-600 dark:text-slate-300">
                                                    {req.submittedAt ? new Date(req.submittedAt).toLocaleString() : '—'}
                                                </td>
                                                <td className="px-4 py-3">
                                                    <RequestStatusBadge status={req.status} label={req.statusLabel} />
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                                                    {req.assignedReviewer?.name ?? (
                                                        <span className="text-slate-400 dark:text-slate-500">Unassigned</span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <Button
                                                        label="Review"
                                                        size="sm"
                                                        variant="secondary"
                                                        icon={<Eye className="h-3.5 w-3.5" />}
                                                        onClick={() => router.visit(detailUrl)}
                                                    />
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <AdminPagination
                        currentPage={requests.current_page}
                        lastPage={requests.last_page}
                        total={requests.total}
                        from={requests.from}
                        to={requests.to}
                        links={requests.links}
                    />
                </Card>
            </div>
        </AdminLayout>
    );
}
