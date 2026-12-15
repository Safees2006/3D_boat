import { AdminPagination } from '@/components/admin/AdminPagination';
import { RightDrawer } from '@/components/admin/RightDrawer';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AdminLayout from '@/layouts/admin-layout';
import { AdminCustomerRow, PaginatedPayload } from '@/types/admin';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowUpDown, Eye, Pencil, RotateCcw, Search, Users } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface AdminCustomersIndexProps {
    customers: PaginatedPayload<AdminCustomerRow>;
    filters: {
        search: string;
        has_requests: string;
        sort_by: string;
        sort_dir: string;
    };
}

export default function AdminCustomersIndex({ customers, filters }: AdminCustomersIndexProps) {
    const canEdit = true;

    const [search, setSearch] = useState(filters.search);
    const [hasRequests, setHasRequests] = useState(filters.has_requests);
    const [editingCustomer, setEditingCustomer] = useState<AdminCustomerRow | null>(null);

    const { data, setData, patch, processing, errors, clearErrors } = useForm({
        full_name: '',
        phone_number: '',
        email: '',
        address: '',
    });

    const runQuery = (overrides?: Partial<typeof filters>) => {
        const merged = {
            search,
            has_requests: hasRequests,
            sort_by: filters.sort_by,
            sort_dir: filters.sort_dir,
            ...overrides,
        };

        router.get(
            '/admin/customers',
            {
                search: merged.search || undefined,
                has_requests: merged.has_requests || undefined,
                sort_by: merged.sort_by || undefined,
                sort_dir: merged.sort_dir || undefined,
            },
            { preserveState: true },
        );
    };

    const handleFilterSubmit = (e: FormEvent) => {
        e.preventDefault();
        runQuery();
    };

    const openEditDrawer = (customer: AdminCustomerRow) => {
        clearErrors();
        setEditingCustomer(customer);
        setData({
            full_name: customer.fullName,
            phone_number: customer.phoneNumber,
            email: customer.email ?? '',
            address: customer.address ?? '',
        });
    };

    const handleSaveCustomer = (e: FormEvent) => {
        e.preventDefault();
        if (!editingCustomer) return;

        patch(`/admin/customers/${editingCustomer.id}`, {
            preserveScroll: true,
            onSuccess: () => setEditingCustomer(null),
        });
    };

    const toggleSort = (column: string) => {
        const nextDir = filters.sort_by === column && filters.sort_dir === 'desc' ? 'asc' : 'desc';
        runQuery({ sort_by: column, sort_dir: nextDir });
    };

    return (
        <AdminLayout
            title="Customers"
            breadcrumbs={[
                { title: 'Admin', href: '/admin/dashboard' },
                { title: 'Customers', href: '/admin/customers' },
            ]}
        >
            <Head title="Customers — BoatCraft Admin" />

            <div className="space-y-5">
                <form
                    onSubmit={handleFilterSubmit}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-end dark:border-slate-800 dark:bg-slate-900"
                >
                    <div className="flex-1 space-y-1">
                        <Label htmlFor="cust-search" className="text-xs text-slate-600 dark:text-slate-300">
                            Search Customers (Name, Phone, Email, Address)
                        </Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                id="cust-search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search customer directory..."
                                className="pl-9 dark:border-slate-700 dark:bg-slate-950"
                            />
                        </div>
                    </div>

                    <div className="w-full space-y-1 sm:w-52">
                        <Label htmlFor="cust-req-filter" className="text-xs text-slate-600 dark:text-slate-300">
                            Request Activity
                        </Label>
                        <select
                            id="cust-req-filter"
                            value={hasRequests}
                            onChange={(e) => {
                                setHasRequests(e.target.value);
                                runQuery({ has_requests: e.target.value });
                            }}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="">All Customers</option>
                            <option value="with_requests">With Requests</option>
                            <option value="no_requests">No Requests Yet</option>
                        </select>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button type="submit" size="sm" className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            Search
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => {
                                setSearch('');
                                setHasRequests('');
                                router.get('/admin/customers');
                            }}
                        >
                            <RotateCcw className="mr-1.5 h-3.5 w-3.5" />
                            Clear
                        </Button>
                    </div>
                </form>

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    {customers.data.length === 0 ? (
                        <div className="px-6 py-14 text-center">
                            <Users className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
                            <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">No customers found</h3>
                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                Customers appear automatically when customization requests are submitted.
                            </p>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                                    <tr>
                                        <th className="px-4 py-3">ID</th>
                                        <th className="px-4 py-3">
                                            <button type="button" onClick={() => toggleSort('full_name')} className="inline-flex items-center gap-1">
                                                Customer Name <ArrowUpDown className="h-3 w-3" />
                                            </button>
                                        </th>
                                        <th className="px-4 py-3">Phone</th>
                                        <th className="px-4 py-3">Email & Address</th>
                                        <th className="px-4 py-3 text-center">Total</th>
                                        <th className="px-4 py-3 text-center">Approved</th>
                                        <th className="px-4 py-3 text-center">Pending</th>
                                        <th className="px-4 py-3">Created</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {customers.data.map((customer) => (
                                        <tr key={customer.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="px-4 py-3 font-mono text-xs text-slate-500 dark:text-slate-400">#{customer.id}</td>
                                            <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                                                <Link
                                                    href={`/admin/customers/${customer.id}`}
                                                    className="hover:text-[#126B9A] hover:underline dark:hover:text-sky-300"
                                                >
                                                    {customer.fullName}
                                                </Link>
                                            </td>
                                            <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-700 dark:text-slate-300">
                                                {customer.phoneNumber}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                                                <p>{customer.email ?? '—'}</p>
                                                {customer.address && <p className="max-w-xs truncate text-[11px]">{customer.address}</p>}
                                            </td>
                                            <td className="px-4 py-3 text-center font-semibold tabular-nums">{customer.totalRequests}</td>
                                            <td className="px-4 py-3 text-center font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                                                {customer.approvedRequests}
                                            </td>
                                            <td className="px-4 py-3 text-center font-semibold text-amber-600 tabular-nums dark:text-amber-400">
                                                {customer.pendingRequests}
                                            </td>
                                            <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">
                                                {customer.createdAt ? new Date(customer.createdAt).toLocaleDateString() : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <Link
                                                        href={`/admin/customers/${customer.id}`}
                                                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                                                    >
                                                        <Eye className="h-3.5 w-3.5" />
                                                        View
                                                    </Link>
                                                    {canEdit && (
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditDrawer(customer)}
                                                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                                                        >
                                                            <Pencil className="h-3.5 w-3.5" />
                                                            Edit
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <AdminPagination
                        currentPage={customers.current_page}
                        lastPage={customers.last_page}
                        total={customers.total}
                        from={customers.from}
                        to={customers.to}
                        links={customers.links}
                    />
                </div>
            </div>

            {/* Edit Customer Drawer */}
            <RightDrawer
                open={editingCustomer !== null}
                onClose={() => setEditingCustomer(null)}
                title="Edit Customer Contact Profile"
                subtitle="Updates the current customer directory entry. Previously submitted request snapshots remain immutable."
            >
                <form onSubmit={handleSaveCustomer} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="edit-cust-name">Full Name</Label>
                        <Input
                            id="edit-cust-name"
                            value={data.full_name}
                            onChange={(e) => setData('full_name', e.target.value)}
                            required
                            className="dark:border-slate-700 dark:bg-slate-900"
                        />
                        <InputError message={errors.full_name} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="edit-cust-phone">Phone Number</Label>
                        <Input
                            id="edit-cust-phone"
                            value={data.phone_number}
                            onChange={(e) => setData('phone_number', e.target.value)}
                            required
                            className="dark:border-slate-700 dark:bg-slate-900"
                        />
                        <InputError message={errors.phone_number} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="edit-cust-email">Email Address</Label>
                        <Input
                            id="edit-cust-email"
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            className="dark:border-slate-700 dark:bg-slate-900"
                        />
                        <InputError message={errors.email} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="edit-cust-address">Address</Label>
                        <textarea
                            id="edit-cust-address"
                            rows={3}
                            value={data.address}
                            onChange={(e) => setData('address', e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        <InputError message={errors.address} />
                    </div>

                    <div className="flex justify-end gap-2 pt-3">
                        <Button type="button" variant="outline" onClick={() => setEditingCustomer(null)} disabled={processing}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={processing} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            {processing ? 'Saving...' : 'Save Contact Details'}
                        </Button>
                    </div>
                </form>
            </RightDrawer>
        </AdminLayout>
    );
}
