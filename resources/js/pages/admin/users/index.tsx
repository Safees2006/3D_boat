import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { RightDrawer } from '@/components/admin/RightDrawer';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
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
                <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-end dark:border-slate-800 dark:bg-slate-900">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            runFilter();
                        }}
                        className="flex flex-1 flex-wrap items-end gap-3"
                    >
                        <div className="min-w-[200px] flex-1 space-y-1">
                            <Label htmlFor="user-search" className="text-xs text-slate-600 dark:text-slate-300">
                                Search Admin Users
                            </Label>
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                <Input
                                    id="user-search"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Name, email, or phone..."
                                    className="pl-9 dark:border-slate-700 dark:bg-slate-950"
                                />
                            </div>
                        </div>

                        <div className="w-36 space-y-1">
                            <Label htmlFor="user-status" className="text-xs text-slate-600 dark:text-slate-300">
                                Status
                            </Label>
                            <select
                                id="user-status"
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    runFilter({ status: e.target.value });
                                }}
                                className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                            >
                                <option value="">All Statuses</option>
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>

                        <Button type="submit" size="sm" variant="outline">
                            Filter
                        </Button>
                        {(search || statusFilter) && (
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                    setSearch('');
                                    setStatusFilter('');
                                    router.get('/admin/users');
                                }}
                            >
                                <RotateCcw className="mr-1 h-3.5 w-3.5" />
                                Clear
                            </Button>
                        )}
                    </form>

                    <Button type="button" onClick={openCreateDrawer} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                        <Plus className="mr-1.5 h-4 w-4" />
                        Add New User
                    </Button>
                </div>

                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    {users.data.length === 0 ? (
                        <div className="px-6 py-12 text-center">
                            <ShieldCheck className="mx-auto h-10 w-10 text-slate-300 dark:text-slate-600" />
                            <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">No Admin users matched</h3>
                        </div>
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
                                                <p className="font-semibold text-slate-900 dark:text-white">
                                                    {item.name}
                                                    {item.id === auth.user?.id && (
                                                        <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                                            You
                                                        </span>
                                                    )}
                                                </p>
                                                <p className="text-xs text-slate-500 dark:text-slate-400">{item.email}</p>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">{item.phoneNumber ?? '—'}</td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                        item.isActive
                                                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                                                    }`}
                                                >
                                                    {item.isActive ? 'Active' : 'Inactive'}
                                                </span>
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
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => openEditDrawer(item)}
                                                        className="h-7 px-2.5 text-xs"
                                                    >
                                                        <Pencil className="mr-1 h-3 w-3" />
                                                        Edit
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        disabled={item.id === auth.user?.id && item.isActive}
                                                        onClick={() => setStatusTarget(item)}
                                                        className={`h-7 px-2.5 text-xs ${
                                                            item.isActive
                                                                ? 'text-rose-600 hover:text-rose-700 dark:text-rose-400'
                                                                : 'text-emerald-600 hover:text-emerald-700 dark:text-emerald-400'
                                                        }`}
                                                    >
                                                        <Power className="mr-1 h-3 w-3" />
                                                        {item.isActive ? 'Deactivate' : 'Activate'}
                                                    </Button>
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
                </div>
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
            >
                <form onSubmit={handleSubmitUser} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="sys-name">
                            Full Name <span className="text-rose-500">*</span>
                        </Label>
                        <Input
                            id="sys-name"
                            value={form.data.name}
                            onChange={(e) => form.setData('name', e.target.value)}
                            required
                            className="dark:border-slate-700 dark:bg-slate-900"
                        />
                        <InputError message={form.errors.name} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="sys-email">
                            Email Address <span className="text-rose-500">*</span>
                        </Label>
                        <Input
                            id="sys-email"
                            type="email"
                            value={form.data.email}
                            onChange={(e) => form.setData('email', e.target.value)}
                            required
                            className="dark:border-slate-700 dark:bg-slate-900"
                        />
                        <InputError message={form.errors.email} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="sys-phone">Phone Number</Label>
                        <Input
                            id="sys-phone"
                            value={form.data.phone_number}
                            onChange={(e) => form.setData('phone_number', e.target.value)}
                            placeholder="+94 77 123 4567"
                            className="dark:border-slate-700 dark:bg-slate-900"
                        />
                        <InputError message={form.errors.phone_number} />
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="sys-password">
                                {drawerMode === 'create' ? 'Password' : 'New Password (Optional)'}{' '}
                                {drawerMode === 'create' && <span className="text-rose-500">*</span>}
                            </Label>
                            <Input
                                id="sys-password"
                                type="password"
                                required={drawerMode === 'create'}
                                value={form.data.password}
                                onChange={(e) => form.setData('password', e.target.value)}
                                className="dark:border-slate-700 dark:bg-slate-900"
                            />
                            <InputError message={form.errors.password} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="sys-password-confirm">
                                Confirm Password {drawerMode === 'create' && <span className="text-rose-500">*</span>}
                            </Label>
                            <Input
                                id="sys-password-confirm"
                                type="password"
                                required={drawerMode === 'create' || form.data.password.length > 0}
                                value={form.data.password_confirmation}
                                onChange={(e) => form.setData('password_confirmation', e.target.value)}
                                className="dark:border-slate-700 dark:bg-slate-900"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-2.5 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                        <Checkbox
                            id="sys-active"
                            checked={form.data.is_active}
                            onCheckedChange={(checked) => form.setData('is_active', Boolean(checked))}
                        />
                        <div>
                            <Label htmlFor="sys-active" className="cursor-pointer font-medium">
                                Active Account
                            </Label>
                            <p className="text-xs text-slate-500 dark:text-slate-400">Disabled accounts cannot log in or call Admin APIs.</p>
                        </div>
                    </div>
                    <InputError message={form.errors.is_active} />

                    <div className="flex justify-end gap-2 pt-3">
                        <Button type="button" variant="outline" onClick={() => setDrawerMode(null)} disabled={form.processing}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={form.processing} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            {form.processing ? 'Saving...' : drawerMode === 'create' ? 'Create Admin User' : 'Save Changes'}
                        </Button>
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
