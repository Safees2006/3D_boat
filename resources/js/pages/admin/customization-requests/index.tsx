import { AdminPagination } from '@/components/admin/AdminPagination';
import { RequestStatusBadge } from '@/components/admin/StatusBadge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AdminLayout from '@/layouts/admin-layout';
import { AdminRequestRow, AdminReviewerOption, PaginatedPayload } from '@/types/admin';
import { Head, Link, router } from '@inertiajs/react';
import { Anchor, ArrowUpDown, Download, Eye, RotateCcw, Search } from 'lucide-react';
import { FormEvent, useState } from 'react';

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
                <form
                    onSubmit={handleSubmit}
                    className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                >
                    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
                        <div className="space-y-1 lg:col-span-2">
                            <Label htmlFor="req-search" className="text-xs text-slate-600 dark:text-slate-300">
                                Search (Reference, Customer, Phone, Boat Name)
                            </Label>
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <Input
                                    id="req-search"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="e.g. BC-2026-000001 or +94 77..."
                                    className="pl-9 dark:border-slate-700 dark:bg-slate-950"
                                />
                            </div>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="req-status" className="text-xs text-slate-600 dark:text-slate-300">
                                Status
                            </Label>
                            <select
                                id="req-status"
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    runFilterQuery({ status: e.target.value });
                                }}
                                className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                            >
                                <option value="">All Statuses</option>
                                {options.statuses.map((item) => (
                                    <option key={item.value} value={item.value}>
                                        {item.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="req-boat" className="text-xs text-slate-600 dark:text-slate-300">
                                Boat Model
                            </Label>
                            <select
                                id="req-boat"
                                value={boatModelId}
                                onChange={(e) => {
                                    setBoatModelId(e.target.value);
                                    runFilterQuery({ boat_model_id: e.target.value });
                                }}
                                className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                            >
                                <option value="">All Models</option>
                                {options.boatModels.map((boat) => (
                                    <option key={boat.id} value={String(boat.id)}>
                                        {boat.name} ({boat.modelNumber})
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="req-reviewer" className="text-xs text-slate-600 dark:text-slate-300">
                                Reviewer
                            </Label>
                            <select
                                id="req-reviewer"
                                value={assignedToMe ? 'me' : assignedTo}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    if (val === 'me') {
                                        setAssignedToMe(true);
                                        setAssignedTo('');
                                        runFilterQuery({ assigned_to_me: true, assigned_to: '' });
                                    } else {
                                        setAssignedToMe(false);
                                        setAssignedTo(val);
                                        runFilterQuery({ assigned_to_me: false, assigned_to: val });
                                    }
                                }}
                                className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                            >
                                <option value="">Anyone</option>
                                <option value="me">Assigned to Me</option>
                                <option value="unassigned">Unassigned Only</option>
                                {options.reviewers.map((rev) => (
                                    <option key={rev.id} value={String(rev.id)}>
                                        {rev.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                                <Label htmlFor="req-from" className="text-xs text-slate-600 dark:text-slate-300">
                                    From
                                </Label>
                                <Input
                                    id="req-from"
                                    type="date"
                                    value={dateFrom}
                                    onChange={(e) => setDateFrom(e.target.value)}
                                    className="h-9 text-xs dark:border-slate-700 dark:bg-slate-950"
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="req-to" className="text-xs text-slate-600 dark:text-slate-300">
                                    To
                                </Label>
                                <Input
                                    id="req-to"
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => setDateTo(e.target.value)}
                                    className="h-9 text-xs dark:border-slate-700 dark:bg-slate-950"
                                />
                            </div>
                        </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="submit"
                                size="sm"
                                disabled={loading}
                                className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                            >
                                <Search className="mr-1.5 h-3.5 w-3.5" />
                                Search
                            </Button>
                            <Button type="button" size="sm" variant="outline" onClick={handleClear} disabled={loading}>
                                <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                                Clear Filters
                            </Button>
                        </div>

                        {canExport && (
                            <a
                                href={exportHref}
                                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                            >
                                <Download className="h-3.5 w-3.5 text-[#0891B2]" />
                                Export Filtered CSV
                            </a>
                        )}
                    </div>
                </form>

                {/* Data Table */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    {requests.data.length === 0 ? (
                        <div className="px-6 py-14 text-center">
                            <Anchor className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
                            <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">No customization requests found</h3>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                Adjust your search keywords or clear active filters to view requests.
                            </p>
                        </div>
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
                                                    <Link
                                                        href={detailUrl}
                                                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#126B9A] hover:text-[#126B9A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:text-sky-300"
                                                    >
                                                        <Eye className="h-3.5 w-3.5" />
                                                        Review
                                                    </Link>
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
                </div>
            </div>
        </AdminLayout>
    );
}
