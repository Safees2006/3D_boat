import { CustomerLayout } from '@/layouts/customer-layout';
import { type SharedData } from '@/types';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { Anchor, ArrowRight, Bookmark, ClipboardList, Compass, LogOut, Settings, Ship } from 'lucide-react';

interface CustomerDashboardProps {
    customerSummary?: {
        savedDraftsCount: number;
        submittedRequestsCount: number;
    };
}

export default function Dashboard({ customerSummary }: CustomerDashboardProps) {
    const { auth } = usePage<SharedData>().props;
    const savedDraftsCount = customerSummary?.savedDraftsCount ?? 0;
    const submittedRequestsCount = customerSummary?.submittedRequestsCount ?? 0;

    return (
        <CustomerLayout>
            <Head title="My Account — BoatCraft" />

            <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
                <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="space-y-1">
                        <div className="inline-flex items-center gap-2 rounded-full bg-[#092D40]/10 px-3 py-1 text-xs font-semibold text-[#092D40]">
                            <Anchor className="h-3.5 w-3.5 text-[#0891B2]" />
                            BoatCraft Customer Account
                        </div>
                        <h1 className="text-2xl font-bold tracking-tight text-[#092D40] sm:text-3xl">
                            Welcome back, {auth.user?.name ?? 'Customer'}
                        </h1>
                        <p className="text-sm text-slate-600">
                            Browse Sri Lankan FRP fishing boats, continue saved 3D boat designs, or manage your profile settings.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <Link
                            href="/boats"
                            className="inline-flex items-center gap-2 rounded-lg bg-[#092D40] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#126B9A]"
                        >
                            <Compass className="h-4 w-4" />
                            Explore Boats
                        </Link>
                        <button
                            type="button"
                            onClick={() => router.post('/logout')}
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                            <LogOut className="h-4 w-4" />
                            Sign Out
                        </button>
                    </div>
                </div>

                <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Link
                        href="/saved-designs"
                        className="group rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-[#0891B2]/60 hover:shadow-sm"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-500">Saved Drafts</span>
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-sky-100 text-[#126B9A]">
                                <Bookmark className="h-4.5 w-4.5" />
                            </div>
                        </div>
                        <p className="mt-3 text-2xl font-bold text-[#092D40] tabular-nums">{savedDraftsCount}</p>
                        <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#126B9A] group-hover:underline">
                            Open Saved Designs <ArrowRight className="h-3.5 w-3.5" />
                        </p>
                    </Link>

                    <Link
                        href="/saved-designs"
                        className="group rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-[#0891B2]/60 hover:shadow-sm"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-500">Submitted Requests</span>
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
                                <ClipboardList className="h-4.5 w-4.5" />
                            </div>
                        </div>
                        <p className="mt-3 text-2xl font-bold text-[#092D40] tabular-nums">{submittedRequestsCount}</p>
                        <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#126B9A] group-hover:underline">
                            View Submitted Requests <ArrowRight className="h-3.5 w-3.5" />
                        </p>
                    </Link>

                    <Link
                        href="/boats/fishing-boat-prototype/customize"
                        className="group rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-[#0891B2]/60 hover:shadow-sm"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-500">3D Configurator</span>
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0891B2]/15 text-[#0891B2]">
                                <Ship className="h-4.5 w-4.5" />
                            </div>
                        </div>
                        <p className="mt-3 text-base font-bold text-[#092D40]">Customize Your Boat</p>
                        <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#126B9A] group-hover:underline">
                            Launch 3D Studio <ArrowRight className="h-3.5 w-3.5" />
                        </p>
                    </Link>

                    <Link
                        href="/settings/profile"
                        className="group rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-[#0891B2]/60 hover:shadow-sm"
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-xs font-medium text-slate-500">Account Settings</span>
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                                <Settings className="h-4.5 w-4.5" />
                            </div>
                        </div>
                        <p className="mt-3 text-base font-bold text-[#092D40]">Profile & Password</p>
                        <p className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#126B9A] group-hover:underline">
                            Manage Account <ArrowRight className="h-3.5 w-3.5" />
                        </p>
                    </Link>
                </div>
            </section>
        </CustomerLayout>
    );
}
