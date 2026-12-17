import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { RightDrawer } from '@/components/admin/RightDrawer';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { TextInput } from '@astryxdesign/core/TextInput';
import AdminLayout from '@/layouts/admin-layout';
import { SharedData } from '@/types';
import { AdminUserRow, PaginatedPayload } from '@/types/admin';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Pencil, Plus, Power, RotateCcw, Search, ShieldCheck } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface AdminUsersIndexProps {
    users: PaginatedPayload<AdminUserRow>;
    filters: {
        search: string;
        status: string;
    };
}

export default function AdminUsersIndex({ users, filters }: AdminUsersIndexProps) {
    const { auth } = usePage<SharedData>().props;
    const [search, setSearch] = useState(filters.search);
    const [statusFilter, setStatusFilter] = useState(filters.status);

    const [drawerMode, setDrawerMode] = useState<'create' | 'edit' | null>(null);
    const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
    const [statusTarget, setStatusTarget] = useState<AdminUserRow | null>(null);
    const [statusProcessing, setStatusProcessing] = useState(false);

    const form = useForm({
        name: '',
        email: '',
        phone_number: '',
        password: '',
        password_confirmation: '',
        is_active: true as boolean,
    });

    const openCreateDrawer = () => {
        form.clearErrors();
        form.setData({
            name: '',
            email: '',
            phone_number: '',
            password: '',
            password_confirmation: '',
            is_active: true,
        });
        setEditingUser(null);
        setDrawerMode('create');
    };

    const openEditDrawer = (user: AdminUserRow) => {
        form.clearErrors();
        form.setData({
            name: user.name,
            email: user.email,
            phone_number: user.phoneNumber ?? '',
            password: '',
            password_confirmation: '',
            is_active: user.isActive,
        });
        setEditingUser(user);
        setDrawerMode('edit');
    };

    const handleSubmitUser = (e: FormEvent) => {
        e.preventDefault();
        if (drawerMode === 'create') {
            form.post('/admin/users', {
                preserveScroll: true,
                onSuccess: () => setDrawerMode(null),
            });
        } else if (drawerMode === 'edit' && editingUser) {
            form.patch(`/admin/users/${editingUser.id}`, {
                preserveScroll: true,
                onSuccess: () => setDrawerMode(null),
            });
        }
    };

    const runFilter = (overrides?: Partial<typeof filters>) => {
        const merged = {
            search,
            status: statusFilter,
            ...overrides,
        };

        router.get(
            '/admin/users',
            {
                search: merged.search || undefined,
                status: merged.status || undefined,
            },
            { preserveState: true },
        );
    };

    const confirmToggleStatus = () => {
        if (!statusTarget) return;
        setStatusProcessing(true);
        router.patch(
            `/admin/users/${statusTarget.id}/status`,
            { is_active: !statusTarget.isActive },
            {
                preserveScroll: true,
                onFinish: () => {
                    setStatusProcessing(false);
                    setStatusTarget(null);
                },
            },
        );
    };

    const hasUnsavedUserChanges =
        drawerMode === 'create'
            ? form.data.name !== '' ||
              form.data.email !== '' ||
              form.data.phone_number !== '' ||
              form.data.password !== '' ||
              form.data.password_confirmation !== '' ||
              !form.data.is_active
            : drawerMode === 'edit' && editingUser !== null
              ? form.data.name !== editingUser.name ||
                form.data.email !== editingUser.email ||
                form.data.phone_number !== (editingUser.phoneNumber ?? '') ||
                form.data.password !== '' ||
                form.data.password_confirmation !== '' ||
                form.data.is_active !== editingUser.isActive
              : false;

    return (
        <AdminLayout
            title="System Users"
            breadcrumbs={[
                { title: 'Admin', href: '/admin/dashboard' },
                { title: 'System Users', href: '/admin/users' },
            ]}
        >
            <Head title="System Users — BoatCraft Admin" />

            <div className="space-y-5">
                <Card padding={4} elevation="low">
                    <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                runFilter();
                            }}
                            className="flex flex-1 flex-wrap items-end gap-3"
                        >
                            <div className="min-w-[200px] flex-1">
                                <TextInput
                                    label="Search Admin Users"
                                    startIcon={<Search className="h-4 w-4" />}
                                    hasClear
                                    value={search}
                                    onChange={setSearch}
                                    placeholder="Name, email, or phone..."
                                    width="100%"
                                />
                            </div>

                            <div className="w-40">
                                <Selector
                                    label="Status"
                                    value={statusFilter || '__all__'}
                                    onChange={(val) => {
                                        const next = !val || val === '__all__' ? '' : val;
                                        setStatusFilter(next);
                                        runFilter({ status: next });
                                    }}
                                    options={[
                                        { value: '__all__', label: 'All Statuses' },
                                        { value: 'active', label: 'Active' },
                                        { value: 'inactive', label: 'Inactive' },
                                    ]}
                                    width="100%"
                                />
                            </div>

                            <Button label="Filter" type="submit" size="sm" variant="secondary" />
                            {(search || statusFilter) && (
                                <Button
                                    label="Clear"
                                    size="sm"
                                    variant="ghost"
                                    icon={<RotateCcw className="h-3.5 w-3.5" />}
                                    onClick={() => {
                                        setSearch('');
                                        setStatusFilter('');
                                        router.get('/admin/users');
                                    }}
                                />
                            )}
                        </form>

                        <Button
                            label="Add New User"
                            variant="primary"
                            icon={<Plus className="h-4 w-4" />}
                            onClick={openCreateDrawer}
                        />
                    </div>
                </Card>

                <Card padding={0} elevation="low">
                    {users.data.length === 0 ? (
                        <EmptyState
                            icon={ShieldCheck}
                            title="No Admin users matched"
                            description="Try adjusting your search query or status filter."
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                                    <tr>
                                        <th className="px-4 py-3">Admin User</th>
                                        <th className="px-4 py-3">Phone</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3">Last Login</th>
                                        <th className="px-4 py-3">Created</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {users.data.map((item) => (
                                        <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-2">
                                                    <p className="font-semibold text-slate-900 dark:text-white">{item.name}</p>
                                                    {item.id === auth.user?.id && <Badge variant="neutral" label="You" />}
                                                </div>
                                                <p className="text-xs text-slate-500 dark:text-slate-400">{item.email}</p>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{item.phoneNumber ?? '—'}</td>
                                            <td className="px-4 py-3">
                                                <Badge
                                                    variant={item.isActive ? 'success' : 'neutral'}
                                                    icon={
                                                        <StatusDot
                                                            variant={item.isActive ? 'success' : 'neutral'}
                                                            label={item.isActive ? 'Active' : 'Inactive'}
                                                        />
                                                    }
                                                    label={item.isActive ? 'Active' : 'Inactive'}
                                                />
                                            </td>
                                            <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">
                                                {item.lastLoginAt ? new Date(item.lastLoginAt).toLocaleString() : 'Never'}
                                            </td>
                                            <td className="px-4 py-3 text-xs whitespace-nowrap text-slate-500 dark:text-slate-400">
                                                {item.createdAt ? new Date(item.createdAt).toLocaleDateString() : '—'}
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <div className="inline-flex items-center gap-1.5">
                                                    <Button
                                                        label="Edit"
                                                        size="sm"
                                                        variant="secondary"
                                                        icon={<Pencil className="h-3 w-3" />}
                                                        onClick={() => openEditDrawer(item)}
                                                    />
                                                    <Button
                                                        label={item.isActive ? 'Deactivate' : 'Activate'}
                                                        size="sm"
                                                        variant={item.isActive ? 'destructive' : 'secondary'}
                                                        isDisabled={item.id === auth.user?.id && item.isActive}
                                                        icon={<Power className="h-3 w-3" />}
                                                        onClick={() => setStatusTarget(item)}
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
                        currentPage={users.current_page}
                        lastPage={users.last_page}
                        total={users.total}
                        from={users.from}
                        to={users.to}
                        links={users.links}
                    />
                </Card>
            </div>

            {/* Add / Edit Admin User Right-Side Drawer */}
            <RightDrawer
                open={drawerMode !== null}
                onClose={() => setDrawerMode(null)}
                title={drawerMode === 'create' ? 'Add New Admin User' : `Edit ${editingUser?.name ?? 'Admin User'}`}
                subtitle={
                    drawerMode === 'create'
                        ? 'Create an active Admin account with full administration access.'
                        : 'Leave password blank to keep the existing credentials unchanged.'
                }
                isDirty={hasUnsavedUserChanges}
                isSubmitting={form.processing}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : drawerMode === 'create' ? 'Create Admin User' : 'Save Changes'}
                            type="submit"
                            form="admin-user-drawer-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="admin-user-drawer-form" onSubmit={handleSubmitUser} className="space-y-4">
                    <TextInput
                        label="Full Name"
                        isRequired
                        value={form.data.name}
                        onChange={(value) => form.setData('name', value)}
                        status={form.errors.name ? { type: 'error', message: form.errors.name } : undefined}
                        width="100%"
                    />

                    <TextInput
                        label="Email Address"
                        type="email"
                        isRequired
                        value={form.data.email}
                        onChange={(value) => form.setData('email', value)}
                        status={form.errors.email ? { type: 'error', message: form.errors.email } : undefined}
                        width="100%"
                    />

                    <TextInput
                        label="Phone Number"
                        type="tel"
                        isOptional
                        value={form.data.phone_number}
                        onChange={(value) => form.setData('phone_number', value)}
                        placeholder="+94 77 123 4567"
                        status={form.errors.phone_number ? { type: 'error', message: form.errors.phone_number } : undefined}
                        width="100%"
                    />

                    <div className="grid gap-3 sm:grid-cols-2">
                        <TextInput
                            label={drawerMode === 'create' ? 'Password' : 'New Password (Optional)'}
                            type="password"
                            isRequired={drawerMode === 'create'}
                            value={form.data.password}
                            onChange={(value) => form.setData('password', value)}
                            status={form.errors.password ? { type: 'error', message: form.errors.password } : undefined}
                            width="100%"
                        />

                        <TextInput
                            label="Confirm Password"
                            type="password"
                            isRequired={drawerMode === 'create' || form.data.password.length > 0}
                            value={form.data.password_confirmation}
                            onChange={(value) => form.setData('password_confirmation', value)}
                            width="100%"
                        />
                    </div>

                    <div className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                        <CheckboxInput
                            label="Active Account"
                            description="Disabled accounts cannot log in or call Admin APIs."
                            value={form.data.is_active}
                            onChange={(checked) => form.setData('is_active', checked)}
                            status={form.errors.is_active ? { type: 'error', message: form.errors.is_active } : undefined}
                        />
                    </div>
                </form>
            </RightDrawer>

            <ConfirmActionDialog
                open={statusTarget !== null}
                onOpenChange={(open) => !open && setStatusTarget(null)}
                title={statusTarget?.isActive ? `Deactivate ${statusTarget.name}?` : `Activate ${statusTarget?.name}?`}
                description={
                    statusTarget?.isActive
                        ? 'Deactivating this user immediately blocks admin login and revokes active API tokens.'
                        : 'Activating this user restores their access to the administration portal.'
                }
                confirmLabel={statusTarget?.isActive ? 'Deactivate Account' : 'Activate Account'}
                variant={statusTarget?.isActive ? 'danger' : 'primary'}
                requireReason={false}
                reasonLabel=""
                processing={statusProcessing}
                onConfirm={confirmToggleStatus}
            />
        </AdminLayout>
    );
}
