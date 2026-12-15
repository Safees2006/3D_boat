import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAppearance } from '@/hooks/use-appearance';
import { Head, Link, useForm } from '@inertiajs/react';
import { Anchor, ArrowLeft, Eye, EyeOff, LoaderCircle, Lock, Moon, Sun } from 'lucide-react';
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

                    <button
                        type="button"
                        onClick={() => updateAppearance(isDark ? 'light' : 'dark')}
                        aria-label="Toggle dark or light mode"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                        {isDark ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5 text-slate-600" />}
                        {isDark ? 'Light Mode' : 'Dark Mode'}
                    </button>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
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
                            <div className="space-y-1.5">
                                <Label htmlFor="admin-email" className="text-slate-700 dark:text-slate-200">
                                    Work Email Address
                                </Label>
                                <Input
                                    id="admin-email"
                                    type="email"
                                    required
                                    autoFocus
                                    autoComplete="email"
                                    value={data.email}
                                    onChange={(e) => setData('email', e.target.value)}
                                    placeholder="admin@boatcraft.lk"
                                    className="dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                    <Label htmlFor="admin-password" className="text-slate-700 dark:text-slate-200">
                                        Password
                                    </Label>
                                    {canResetPassword && (
                                        <Link
                                            href="/forgot-password"
                                            className="text-xs font-medium text-[#126B9A] hover:underline dark:text-sky-400"
                                        >
                                            Forgot password?
                                        </Link>
                                    )}
                                </div>
                                <div className="relative">
                                    <Input
                                        id="admin-password"
                                        type={showPassword ? 'text' : 'password'}
                                        required
                                        autoComplete="current-password"
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        placeholder="Enter your password"
                                        className="pr-10 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => setShowPassword((prev) => !prev)}
                                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                                    >
                                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                    </button>
                                </div>
                                <InputError message={errors.password} />
                            </div>

                            <div className="flex items-center gap-2.5">
                                <Checkbox
                                    id="admin-remember"
                                    checked={data.remember}
                                    onCheckedChange={(checked) => setData('remember', Boolean(checked))}
                                />
                                <Label htmlFor="admin-remember" className="cursor-pointer text-sm font-normal text-slate-600 dark:text-slate-300">
                                    Keep me signed in on this device
                                </Label>
                            </div>

                            <Button
                                type="submit"
                                disabled={processing}
                                className="w-full bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2] dark:hover:bg-[#126B9A]"
                            >
                                {processing ? (
                                    <>
                                        <LoaderCircle className="mr-2 h-4 w-4 animate-spin" />
                                        Verifying Credentials...
                                    </>
                                ) : (
                                    <>
                                        <Lock className="mr-2 h-4 w-4" />
                                        Sign In to Admin Portal
                                    </>
                                )}
                            </Button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}
