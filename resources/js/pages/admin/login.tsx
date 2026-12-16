import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useAppearance } from '@/hooks/use-appearance';
import { Head, Link, useForm } from '@inertiajs/react';
import { Anchor, ArrowLeft, Eye, EyeOff, Lock, Moon, Sun } from 'lucide-react';
import { FormEventHandler, useState } from 'react';

interface AdminLoginProps {
    canResetPassword: boolean;
    status?: string;
}

export default function AdminLogin({ canResetPassword, status }: AdminLoginProps) {
    const [showPassword, setShowPassword] = useState(false);
    const { appearance, updateAppearance } = useAppearance();
    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false as boolean,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post('/admin/login', {
            onFinish: () => reset('password'),
        });
    };

    const isDark =
        appearance === 'dark' ||
        (appearance === 'system' && typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches);

    return (
        <div className="flex min-h-screen flex-col justify-center bg-[#F4F7FA] px-4 py-12 dark:bg-slate-950">
            <Head title="Admin Sign In — BoatCraft" />

            <div className="mx-auto w-full max-w-md">
                <div className="mb-6 flex items-center justify-between">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#126B9A] dark:text-slate-400 dark:hover:text-sky-300"
                    >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back to Customer Website
                    </Link>

                    <Button
                        label={isDark ? 'Light Mode' : 'Dark Mode'}
                        variant="secondary"
                        size="sm"
                        icon={isDark ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
                        onClick={() => updateAppearance(isDark ? 'light' : 'dark')}
                    />
                </div>

                <Card padding={0} elevation="high">
                    <div className="overflow-hidden rounded-2xl">
                        <div className="bg-gradient-to-r from-[#092D40] via-[#126B9A] to-[#0891B2] px-6 py-6 text-white">
                            <div className="flex items-center gap-3">
                                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15 backdrop-blur-xs">
                                    <Anchor className="h-6 w-6" />
                                </div>
                                <div>
                                    <p className="text-xs font-semibold tracking-wider text-sky-100 uppercase">BoatCraft Yard Portal</p>
                                    <h1 className="text-xl font-bold">Administration Sign In</h1>
                                </div>
                            </div>
                            <p className="mt-3 text-xs text-sky-100/90">Restricted to authorized BoatCraft administrators.</p>
                        </div>

                        <div className="p-6 sm:p-7">
                            {status && (
                                <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">
                                    {status}
                                </div>
                            )}

                            <form onSubmit={submit} className="space-y-5">
                                <TextInput
                                    label="Work Email Address"
                                    type="email"
                                    isRequired
                                    hasAutoFocus
                                    autoComplete="email"
                                    value={data.email}
                                    onChange={(value) => setData('email', value)}
                                    placeholder="admin@boatcraft.lk"
                                    status={errors.email ? { type: 'error', message: errors.email } : undefined}
                                    width="100%"
                                />

                                <div className="space-y-1.5">
                                    <TextInput
                                        label="Password"
                                        type={showPassword ? 'text' : 'password'}
                                        isRequired
                                        autoComplete="current-password"
                                        value={data.password}
                                        onChange={(value) => setData('password', value)}
                                        placeholder="Enter your password"
                                        status={errors.password ? { type: 'error', message: errors.password } : undefined}
                                        width="100%"
                                    />
                                    <div className="flex items-center justify-between pt-0.5">
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword((prev) => !prev)}
                                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                                        >
                                            {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                                            {showPassword ? 'Hide password' : 'Show password'}
                                        </button>

                                        {canResetPassword && (
                                            <Link
                                                href="/forgot-password"
                                                className="text-xs font-medium text-[#126B9A] hover:underline dark:text-sky-400"
                                            >
                                                Forgot password?
                                            </Link>
                                        )}
                                    </div>
                                </div>

                                <CheckboxInput
                                    label="Keep me signed in on this device"
                                    value={data.remember}
                                    onChange={(checked) => setData('remember', checked)}
                                />

                                <Button
                                    type="submit"
                                    variant="primary"
                                    width="100%"
                                    isLoading={processing}
                                    icon={<Lock className="h-4 w-4" />}
                                    label={processing ? 'Verifying Credentials...' : 'Sign In to Admin Portal'}
                                />
                            </form>
                        </div>
                    </div>
                </Card>
            </div>
        </div>
    );
}
