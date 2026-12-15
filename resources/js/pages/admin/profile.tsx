import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Appearance, useAppearance } from '@/hooks/use-appearance';
import AdminLayout from '@/layouts/admin-layout';
import { Head, useForm } from '@inertiajs/react';
import { KeyRound, Monitor, Moon, Shield, Sun, User } from 'lucide-react';
import { FormEvent } from 'react';

interface AdminProfileProps {
    profile: {
        id: number;
        name: string;
        email: string;
        phoneNumber: string | null;
        roleLabel: string;
        lastLoginAt: string | null;
        createdAt: string | null;
    };
    activeTab?: string;
}

export default function AdminProfile({ profile }: AdminProfileProps) {
    const { appearance, updateAppearance } = useAppearance();

    const profileForm = useForm({
        name: profile.name,
        email: profile.email,
        phone_number: profile.phoneNumber ?? '',
        current_password: '',
    });

    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const emailChanged = profileForm.data.email.trim().toLowerCase() !== profile.email.toLowerCase();

    const submitProfile = (e: FormEvent) => {
        e.preventDefault();
        profileForm.patch('/admin/profile', {
            preserveScroll: true,
            onSuccess: () => profileForm.reset('current_password'),
        });
    };

    const submitPassword = (e: FormEvent) => {
        e.preventDefault();
        passwordForm.put('/admin/profile/password', {
            preserveScroll: true,
            onSuccess: () => passwordForm.reset(),
        });
    };

    const themeOptions: Array<{ value: Appearance; label: string; icon: typeof Sun }> = [
        { value: 'light', label: 'Light Mode', icon: Sun },
        { value: 'dark', label: 'Dark Mode', icon: Moon },
        { value: 'system', label: 'System Default', icon: Monitor },
    ];

    return (
        <AdminLayout
            title="Profile & Account Settings"
            breadcrumbs={[
                { title: 'Admin', href: '/admin/dashboard' },
                { title: 'Profile & Settings', href: '/admin/profile' },
            ]}
        >
            <Head title="Profile & Settings — BoatCraft Admin" />

            <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-7">
                    <form
                        onSubmit={submitProfile}
                        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                        <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
                            <User className="h-4.5 w-4.5 text-[#0891B2]" />
                            <div>
                                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Personal Information</h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Update your display name, contact email, and phone number.
                                </p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="prof-name">Full Name</Label>
                                <Input
                                    id="prof-name"
                                    value={profileForm.data.name}
                                    onChange={(e) => profileForm.setData('name', e.target.value)}
                                    required
                                    className="dark:border-slate-700 dark:bg-slate-950"
                                />
                                <InputError message={profileForm.errors.name} />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="prof-email">Email Address</Label>
                                <Input
                                    id="prof-email"
                                    type="email"
                                    value={profileForm.data.email}
                                    onChange={(e) => profileForm.setData('email', e.target.value)}
                                    required
                                    className="dark:border-slate-700 dark:bg-slate-950"
                                />
                                <InputError message={profileForm.errors.email} />
                            </div>

                            {emailChanged && (
                                <div className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800/60 dark:bg-amber-950/30">
                                    <Label htmlFor="prof-curr-pass" className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                                        Confirm Current Password to Change Email
                                    </Label>
                                    <Input
                                        id="prof-curr-pass"
                                        type="password"
                                        required
                                        value={profileForm.data.current_password}
                                        onChange={(e) => profileForm.setData('current_password', e.target.value)}
                                        className="bg-white dark:border-slate-700 dark:bg-slate-950"
                                    />
                                    <InputError message={profileForm.errors.current_password} />
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <Label htmlFor="prof-phone">Phone Number</Label>
                                <Input
                                    id="prof-phone"
                                    value={profileForm.data.phone_number}
                                    onChange={(e) => profileForm.setData('phone_number', e.target.value)}
                                    placeholder="+94 77 123 4567"
                                    className="dark:border-slate-700 dark:bg-slate-950"
                                />
                                <InputError message={profileForm.errors.phone_number} />
                            </div>

                            <div className="pt-2">
                                <Button
                                    type="submit"
                                    disabled={profileForm.processing}
                                    className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                                >
                                    {profileForm.processing ? 'Saving...' : 'Save Profile'}
                                </Button>
                            </div>
                        </div>
                    </form>

                    <form
                        onSubmit={submitPassword}
                        className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                    >
                        <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3 dark:border-slate-800">
                            <KeyRound className="h-4.5 w-4.5 text-[#0891B2]" />
                            <div>
                                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Change Password</h2>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Verify your current password before setting a new credential.
                                </p>
                            </div>
                        </div>

                        <div className="space-y-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="pwd-current">Current Password</Label>
                                <Input
                                    id="pwd-current"
                                    type="password"
                                    required
                                    value={passwordForm.data.current_password}
                                    onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                                    className="dark:border-slate-700 dark:bg-slate-950"
                                />
                                <InputError message={passwordForm.errors.current_password} />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="pwd-new">New Password</Label>
                                    <Input
                                        id="pwd-new"
                                        type="password"
                                        required
                                        value={passwordForm.data.password}
                                        onChange={(e) => passwordForm.setData('password', e.target.value)}
                                        className="dark:border-slate-700 dark:bg-slate-950"
                                    />
                                    <InputError message={passwordForm.errors.password} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="pwd-confirm">Confirm New Password</Label>
                                    <Input
                                        id="pwd-confirm"
                                        type="password"
                                        required
                                        value={passwordForm.data.password_confirmation}
                                        onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                                        className="dark:border-slate-700 dark:bg-slate-950"
                                    />
                                </div>
                            </div>

                            <div className="pt-2">
                                <Button
                                    type="submit"
                                    disabled={passwordForm.processing}
                                    className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                                >
                                    {passwordForm.processing ? 'Updating...' : 'Update Password'}
                                </Button>
                            </div>
                        </div>
                    </form>
                </div>

                <div className="space-y-6 lg:col-span-5">
                    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Portal Theme Preference</h2>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            Switch between Dark and Light mode for the administration portal.
                        </p>

                        <div className="mt-4 grid grid-cols-3 gap-2.5">
                            {themeOptions.map((opt) => {
                                const Icon = opt.icon;
                                const active = appearance === opt.value;
                                return (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => updateAppearance(opt.value)}
                                        className={`flex flex-col items-center gap-1.5 rounded-xl border px-3 py-3 text-xs font-semibold transition ${
                                            active
                                                ? 'border-[#0891B2] bg-[#0891B2]/10 text-[#092D40] dark:border-sky-500 dark:bg-sky-950/60 dark:text-sky-200'
                                                : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800'
                                        }`}
                                    >
                                        <Icon className="h-4 w-4" />
                                        {opt.label}
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                        <div className="mb-3 flex items-center gap-2">
                            <Shield className="h-4.5 w-4.5 text-[#0891B2]" />
                            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Account Access</h2>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            All active Admin accounts share equal access to BoatCraft yard administration modules.
                        </p>

                        <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Account Role</span>
                            <span className="inline-flex items-center rounded-md bg-[#092D40] px-2.5 py-0.5 text-xs font-semibold text-white dark:bg-sky-900 dark:text-sky-100">
                                {profile.roleLabel}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </AdminLayout>
    );
}
