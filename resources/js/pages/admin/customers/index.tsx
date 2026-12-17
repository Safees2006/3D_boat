import { AdminPagination } from '@/components/admin/AdminPagination';
import { EmptyState } from '@/components/admin/EmptyState';
import { RightDrawer } from '@/components/admin/RightDrawer';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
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
                <Card padding={4} elevation="low">
                    <form onSubmit={handleFilterSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                        <div className="flex-1">
                            <TextInput
                                label="Search Customers (Name, Phone, Email, Address)"
                                startIcon={<Search className="h-4 w-4" />}
                                hasClear
                                value={search}
                                onChange={setSearch}
                                placeholder="Search customer directory..."
                                width="100%"
                            />
                        </div>

                        <div className="w-full sm:w-52">
                            <Selector
                                label="Request Activity"
                                value={hasRequests || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setHasRequests(next);
                                    runQuery({ has_requests: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Customers' },
                                    { value: 'with_requests', label: 'With Requests' },
                                    { value: 'no_requests', label: 'No Requests Yet' },
                                ]}
                                width="100%"
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <Button label="Search" type="submit" size="sm" variant="primary" />
                            <Button
                                label="Clear"
                                size="sm"
                                variant="secondary"
                                icon={<RotateCcw className="h-3.5 w-3.5" />}
                                onClick={() => {
                                    setSearch('');
                                    setHasRequests('');
                                    router.get('/admin/customers');
                                }}
                            />
                        </div>
                    </form>
                </Card>

                <Card padding={0} elevation="low">
                    {customers.data.length === 0 ? (
                        <EmptyState
                            icon={Users}
                            title="No customers found"
                            description="Customers appear automatically when customization requests are submitted."
                        />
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
                                                    <Button
                                                        label="View"
                                                        size="sm"
                                                        variant="secondary"
                                                        icon={<Eye className="h-3.5 w-3.5" />}
                                                        onClick={() => router.visit(`/admin/customers/${customer.id}`)}
                                                    />
                                                    {canEdit && (
                                                        <Button
                                                            label="Edit"
                                                            size="sm"
                                                            variant="secondary"
                                                            icon={<Pencil className="h-3.5 w-3.5" />}
                                                            onClick={() => openEditDrawer(customer)}
                                                        />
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
                </Card>
            </div>

            {/* Edit Customer Drawer */}
            <RightDrawer
                open={editingCustomer !== null}
                onClose={() => setEditingCustomer(null)}
                title="Edit Customer Contact Profile"
                subtitle="Updates the current customer directory entry. Previously submitted request snapshots remain immutable."
                isDirty={
                    editingCustomer !== null &&
                    (data.full_name !== editingCustomer.fullName ||
                        data.phone_number !== editingCustomer.phoneNumber ||
                        data.email !== (editingCustomer.email ?? '') ||
                        data.address !== (editingCustomer.address ?? ''))
                }
                isSubmitting={processing}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : 'Save Contact Details'}
                            type="submit"
                            form="admin-customer-edit-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="admin-customer-edit-form" onSubmit={handleSaveCustomer} className="space-y-4">
                    <TextInput
                        label="Full Name"
                        isRequired
                        value={data.full_name}
                        onChange={(value) => setData('full_name', value)}
                        status={errors.full_name ? { type: 'error', message: errors.full_name } : undefined}
                        width="100%"
                    />

                    <TextInput
                        label="Phone Number"
                        type="tel"
                        isRequired
                        value={data.phone_number}
                        onChange={(value) => setData('phone_number', value)}
                        status={errors.phone_number ? { type: 'error', message: errors.phone_number } : undefined}
                        width="100%"
                    />

                    <TextInput
                        label="Email Address"
                        type="email"
                        isOptional
                        value={data.email}
                        onChange={(value) => setData('email', value)}
                        status={errors.email ? { type: 'error', message: errors.email } : undefined}
                        width="100%"
                    />

                    <TextArea
                        label="Address"
                        rows={3}
                        isOptional
                        value={data.address}
                        onChange={(value) => setData('address', value)}
                        status={errors.address ? { type: 'error', message: errors.address } : undefined}
                        width="100%"
                    />
                </form>
            </RightDrawer>
        </AdminLayout>
    );
}
