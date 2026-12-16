import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { TextInput } from '@astryxdesign/core/TextInput';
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
                    <Card padding={6} elevation="low">
                        <form onSubmit={submitProfile}>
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
                                <TextInput
                                    label="Full Name"
                                    isRequired
                                    value={profileForm.data.name}
                                    onChange={(value) => profileForm.setData('name', value)}
                                    status={profileForm.errors.name ? { type: 'error', message: profileForm.errors.name } : undefined}
                                    width="100%"
                                />

                                <TextInput
                                    label="Email Address"
                                    type="email"
                                    isRequired
                                    value={profileForm.data.email}
                                    onChange={(value) => profileForm.setData('email', value)}
                                    status={profileForm.errors.email ? { type: 'error', message: profileForm.errors.email } : undefined}
                                    width="100%"
                                />

                                {emailChanged && (
                                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800/60 dark:bg-amber-950/30">
                                        <TextInput
                                            label="Confirm Current Password to Change Email"
                                            type="password"
                                            isRequired
                                            value={profileForm.data.current_password}
                                            onChange={(value) => profileForm.setData('current_password', value)}
                                            status={
                                                profileForm.errors.current_password
                                                    ? { type: 'error', message: profileForm.errors.current_password }
                                                    : undefined
                                            }
                                            width="100%"
                                        />
                                    </div>
                                )}

                                <TextInput
                                    label="Phone Number"
                                    type="tel"
                                    isOptional
                                    value={profileForm.data.phone_number}
                                    onChange={(value) => profileForm.setData('phone_number', value)}
                                    placeholder="+94 77 123 4567"
                                    status={
                                        profileForm.errors.phone_number
                                            ? { type: 'error', message: profileForm.errors.phone_number }
                                            : undefined
                                    }
                                    width="100%"
                                />

                                <div className="pt-2">
                                    <Button
                                        type="submit"
                                        variant="primary"
                                        isLoading={profileForm.processing}
                                        label={profileForm.processing ? 'Saving...' : 'Save Profile'}
                                    />
                                </div>
                            </div>
                        </form>
                    </Card>

                    <Card padding={6} elevation="low">
                        <form onSubmit={submitPassword}>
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
                                <TextInput
                                    label="Current Password"
                                    type="password"
                                    isRequired
                                    value={passwordForm.data.current_password}
                                    onChange={(value) => passwordForm.setData('current_password', value)}
                                    status={
                                        passwordForm.errors.current_password
                                            ? { type: 'error', message: passwordForm.errors.current_password }
                                            : undefined
                                    }
                                    width="100%"
                                />

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <TextInput
                                        label="New Password"
                                        type="password"
                                        isRequired
                                        value={passwordForm.data.password}
                                        onChange={(value) => passwordForm.setData('password', value)}
                                        status={
                                            passwordForm.errors.password
                                                ? { type: 'error', message: passwordForm.errors.password }
                                                : undefined
                                        }
                                        width="100%"
                                    />

                                    <TextInput
                                        label="Confirm New Password"
                                        type="password"
                                        isRequired
                                        value={passwordForm.data.password_confirmation}
                                        onChange={(value) => passwordForm.setData('password_confirmation', value)}
                                        width="100%"
                                    />
                                </div>

                                <div className="pt-2">
                                    <Button
                                        type="submit"
                                        variant="primary"
                                        isLoading={passwordForm.processing}
                                        label={passwordForm.processing ? 'Updating...' : 'Update Password'}
                                    />
                                </div>
                            </div>
                        </form>
                    </Card>
                </div>

                <div className="space-y-6 lg:col-span-5">
                    <Card padding={6} elevation="low">
                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Portal Theme Preference</h2>
                        <p className="mt-1 mb-4 text-xs text-slate-500 dark:text-slate-400">
                            Switch between Dark and Light mode for the administration portal.
                        </p>

                        <SegmentedControl
                            label="Portal theme preference"
                            value={appearance}
                            onChange={(val) => updateAppearance(val as Appearance)}
                            layout="fill"
                        >
                            <SegmentedControlItem value="light" label="Light" icon={<Sun className="h-3.5 w-3.5" />} />
                            <SegmentedControlItem value="dark" label="Dark" icon={<Moon className="h-3.5 w-3.5" />} />
                            <SegmentedControlItem value="system" label="System" icon={<Monitor className="h-3.5 w-3.5" />} />
                        </SegmentedControl>
                    </Card>

                    <Card padding={6} elevation="low">
                        <div className="mb-3 flex items-center gap-2">
                            <Shield className="h-4.5 w-4.5 text-[#0891B2]" />
                            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Account Access</h2>
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            All active Admin accounts share equal access to BoatCraft yard administration modules.
                        </p>

                        <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Account Role</span>
                            <Badge variant="blue" label={profile.roleLabel} />
                        </div>
                    </Card>
                </div>
            </div>
        </AdminLayout>
    );
}
