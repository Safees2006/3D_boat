import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { RightDrawer } from '@/components/admin/RightDrawer';
import AdminLayout from '@/layouts/admin-layout';
import { AdminCustomerRow, PaginatedPayload } from '@/types/admin';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { Selector } from '@astryxdesign/core/Selector';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ArrowUpDown, Eye, Pencil, Plus, RotateCcw, Search, Trash2, Users } from 'lucide-react';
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
    const [search, setSearch] = useState(filters.search);
    const [hasActivity, setHasActivity] = useState(filters.has_requests);
    const [drawerMode, setDrawerMode] = useState<'create' | 'edit' | null>(null);
    const [editingCustomer, setEditingCustomer] = useState<AdminCustomerRow | null>(null);
    const [deletingCustomer, setDeletingCustomer] = useState<AdminCustomerRow | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const { data, setData, post, patch, processing, errors, clearErrors, reset } = useForm({
        full_name: '',
        phone_number: '',
        email: '',
        address: '',
        notes: '',
    });

    const runQuery = (overrides?: Partial<typeof filters>) => {
        const merged = {
            search,
            has_requests: hasActivity,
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

    const openCreateDrawer = () => {
        clearErrors();
        reset();
        setEditingCustomer(null);
        setDrawerMode('create');
    };

    const openEditDrawer = (customer: AdminCustomerRow) => {
        clearErrors();
        setEditingCustomer(customer);
        setData({
            full_name: customer.fullName,
            phone_number: customer.phoneNumber,
            email: customer.email ?? '',
            address: customer.address ?? '',
            notes: customer.notes ?? '',
        });
        setDrawerMode('edit');
    };

    const closeDrawer = () => {
        setDrawerMode(null);
        setEditingCustomer(null);
    };

    const handleSaveCustomer = (e: FormEvent) => {
        e.preventDefault();

        if (drawerMode === 'create') {
            post('/admin/customers', {
                preserveScroll: true,
                onSuccess: closeDrawer,
            });
            return;
        }

        if (drawerMode === 'edit' && editingCustomer) {
            patch(`/admin/customers/${editingCustomer.id}`, {
                preserveScroll: true,
                onSuccess: closeDrawer,
            });
        }
    };

    const handleDeleteCustomer = () => {
        if (!deletingCustomer) return;
        setIsDeleting(true);
        router.delete(`/admin/customers/${deletingCustomer.id}`, {
            preserveScroll: true,
            onSuccess: () => setDeletingCustomer(null),
            onFinish: () => setIsDeleting(false),
        });
    };

    const toggleSort = (column: string) => {
        const nextDir = filters.sort_by === column && filters.sort_dir === 'desc' ? 'asc' : 'desc';
        runQuery({ sort_by: column, sort_dir: nextDir });
    };

    const isDrawerDirty =
        drawerMode === 'create'
            ? Boolean(data.full_name || data.phone_number || data.email || data.address || data.notes)
            : drawerMode === 'edit' && editingCustomer !== null
              ? data.full_name !== editingCustomer.fullName ||
                data.phone_number !== editingCustomer.phoneNumber ||
                data.email !== (editingCustomer.email ?? '') ||
                data.address !== (editingCustomer.address ?? '') ||
                data.notes !== (editingCustomer.notes ?? '')
              : false;

    return (
        <AdminLayout
            title="Customers"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Customers', href: '/admin/customers' },
            ]}
        >
            <Head title="Customers — BoatCraft" />

            <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <p className="text-sm text-slate-600 dark:text-slate-400">
                            Manage Boat Yard customer profiles, contact records, saved boat designs, and order history.
                        </p>
                    </div>
                    <Button label="Add Customer" size="sm" variant="primary" icon={<Plus className="h-4 w-4" />} onClick={openCreateDrawer} />
                </div>

                <Card padding={4} elevation="low">
                    <form onSubmit={handleFilterSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
                        <div className="flex-1">
                            <TextInput
                                label="Search Customers (Name, Phone, Email, Address, Notes)"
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
                                label="Yard Activity"
                                value={hasActivity || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setHasActivity(next);
                                    runQuery({ has_requests: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Customers' },
                                    { value: 'with_designs', label: 'With Saved Designs' },
                                    { value: 'with_orders', label: 'With Orders' },
                                    { value: 'no_requests', label: 'No Designs / Orders' },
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
                                    setHasActivity('');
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
                            description="Add a visiting customer here or directly from the Boat Customization Studio."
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
                                        <th className="px-4 py-3">Email &amp; Address</th>
                                        <th className="px-4 py-3 text-center">
                                            <button
                                                type="button"
                                                onClick={() => toggleSort('saved_designs_count')}
                                                className="inline-flex items-center gap-1"
                                            >
                                                Saved Designs <ArrowUpDown className="h-3 w-3" />
                                            </button>
                                        </th>
                                        <th className="px-4 py-3 text-center">
                                            <button type="button" onClick={() => toggleSort('orders_count')} className="inline-flex items-center gap-1">
                                                Orders <ArrowUpDown className="h-3 w-3" />
                                            </button>
                                        </th>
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
                                                {customer.notes && (
                                                    <p className="max-w-xs truncate text-[11px] font-normal text-slate-500">{customer.notes}</p>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-700 dark:text-slate-300">
                                                {customer.phoneNumber}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                                                <p>{customer.email ?? '—'}</p>
                                                {customer.address && <p className="max-w-xs truncate text-[11px]">{customer.address}</p>}
                                            </td>
                                            <td className="px-4 py-3 text-center font-semibold text-[#126B9A] tabular-nums dark:text-sky-300">
                                                {customer.savedDesignsCount ?? 0}
                                            </td>
                                            <td className="px-4 py-3 text-center font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                                                {customer.ordersCount ?? 0}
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
                                                    <Button
                                                        label="Edit"
                                                        size="sm"
                                                        variant="secondary"
                                                        icon={<Pencil className="h-3.5 w-3.5" />}
                                                        onClick={() => openEditDrawer(customer)}
                                                    />
                                                    <Button
                                                        label="Delete"
                                                        size="sm"
                                                        variant="ghost"
                                                        isIconOnly
                                                        icon={<Trash2 className="h-3.5 w-3.5 text-rose-500" />}
                                                        onClick={() => setDeletingCustomer(customer)}
                                                    />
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

            <RightDrawer
                open={drawerMode !== null}
                onClose={closeDrawer}
                title={drawerMode === 'create' ? 'Add Customer' : 'Edit Customer Contact Profile'}
                subtitle={
                    drawerMode === 'create'
                        ? 'Create a Boat Yard customer record without requiring customer login credentials.'
                        : 'Updates the customer profile only; existing confirmed order snapshots remain immutable.'
                }
                isDirty={isDrawerDirty}
                isSubmitting={processing}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : drawerMode === 'create' ? 'Create Customer' : 'Save Contact Details'}
                            type="submit"
                            form="admin-customer-drawer-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="admin-customer-drawer-form" onSubmit={handleSaveCustomer} className="space-y-4">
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

                    <TextArea
                        label="Notes"
                        rows={3}
                        isOptional
                        value={data.notes}
                        onChange={(value) => setData('notes', value)}
                        status={errors.notes ? { type: 'error', message: errors.notes } : undefined}
                        width="100%"
                    />
                </form>
            </RightDrawer>

            <ConfirmActionDialog
                open={deletingCustomer !== null}
                onOpenChange={(open) => {
                    if (!open && !isDeleting) setDeletingCustomer(null);
                }}
                onConfirm={handleDeleteCustomer}
                title="Delete Customer"
                description={`Are you sure you want to remove "${deletingCustomer?.fullName ?? ''}"? Customers with linked saved designs or orders are protected and cannot be deleted.`}
                confirmLabel="Delete Customer"
                reasonLabel=""
                processing={isDeleting}
                variant="danger"
            />
        </AdminLayout>
    );
}
