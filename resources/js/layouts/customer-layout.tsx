import { boatcraftTheme } from '@/themes/boatcraft/boatcraft';
import { type SharedData } from '@/types';
import { Theme } from '@astryxdesign/core/theme';
import { Link, usePage } from '@inertiajs/react';
import { Anchor, Compass, Menu, X } from 'lucide-react';
import { type ReactNode, useState } from 'react';

interface CustomerLayoutProps {
    children: ReactNode;
    customizeHref?: string;
}

export function CustomerLayout({ children, customizeHref = '/boats/fishing-boat-prototype/customize' }: CustomerLayoutProps) {
    const { url } = usePage<SharedData>();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const navItems = [
        { label: 'Home', href: '/', active: url === '/' },
        {
            label: 'Boats',
            href: '/boats',
            active: url.startsWith('/boats') && !url.includes('/customize'),
        },
        {
            label: 'Customize',
            href: customizeHref,
            active: url.includes('/customize') || url.startsWith('/boat-configurator'),
        },
        { label: 'Saved Designs', href: '/saved-designs', active: url.startsWith('/saved-designs') },
        { label: 'About Us', href: '/#about-us', active: false },
        { label: 'Contact Us', href: '/#contact-us', active: false },
    ];

    return (
        <Theme theme={boatcraftTheme} mode="light">
            <div className="bg-marine-surface flex min-h-screen flex-col text-slate-900 antialiased">
            {/* Customer Navigation Header */}
            <header className="bg-marine-navy text-marine-white sticky top-0 z-40 border-b border-white/10 shadow-sm">
                <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
                    {/* Temporary Text-Based Marine Brand */}
                    <Link
                        href="/"
                        className="focus-visible:outline-marine-accent inline-flex items-center gap-2.5 rounded-lg py-1 focus-visible:outline-2 focus-visible:outline-offset-4"
                    >
                        <span className="from-marine-ocean to-marine-teal flex size-9 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-sm">
                            <Anchor className="size-5" />
                        </span>
                        <div className="leading-tight">
                            <span className="block text-base font-bold tracking-tight text-white">BoatCraft</span>
                            <span className="block text-[10px] font-medium tracking-wider text-cyan-200 uppercase">Sri Lankan FRP Boats</span>
                        </div>
                    </Link>

                    {/* Desktop Navigation */}
                    <nav aria-label="Customer navigation" className="hidden items-center gap-1 md:flex">
                        {navItems.map((item) => (
                            <Link
                                key={item.label}
                                href={item.href}
                                className={`focus-visible:outline-marine-accent rounded-lg px-3.5 py-2 text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 ${
                                    item.active ? 'bg-white/15 text-white' : 'text-slate-200 hover:bg-white/10 hover:text-white'
                                }`}
                            >
                                {item.label}
                            </Link>
                        ))}
                    </nav>

                    {/* Desktop Primary CTA */}
                    <div className="hidden items-center gap-3 md:flex">
                        <Link
                            href={customizeHref}
                            className="bg-marine-accent inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                            <Compass className="size-4" />
                            Customize Your Boat
                        </Link>
                    </div>

                    {/* Mobile Menu Toggle */}
                    <button
                        type="button"
                        onClick={() => setMobileMenuOpen((prev) => !prev)}
                        aria-expanded={mobileMenuOpen}
                        aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                        className="focus-visible:outline-marine-accent inline-flex size-10 items-center justify-center rounded-lg text-slate-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 md:hidden"
                    >
                        {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
                    </button>
                </div>

                {/* Mobile Navigation Drawer */}
                {mobileMenuOpen && (
                    <div className="bg-marine-navy border-t border-white/10 px-4 py-4 md:hidden">
                        <nav aria-label="Mobile customer navigation" className="flex flex-col gap-1">
                            {navItems.map((item) => (
                                <Link
                                    key={item.label}
                                    href={item.href}
                                    onClick={() => setMobileMenuOpen(false)}
                                    className={`rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                                        item.active ? 'bg-white/15 text-white' : 'text-slate-200 hover:bg-white/10 hover:text-white'
                                    }`}
                                >
                                    {item.label}
                                </Link>
                            ))}
                            <Link
                                href={customizeHref}
                                onClick={() => setMobileMenuOpen(false)}
                                className="bg-marine-accent mt-3 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-sm transition hover:bg-amber-400"
                            >
                                <Compass className="size-4" />
                                Customize Your Boat
                            </Link>
                        </nav>
                    </div>
                )}
            </header>

            {/* Main Content */}
            <main className="flex-1">{children}</main>

            {/* Customer Footer */}
            <footer className="bg-marine-navy border-t border-slate-200 text-slate-200">
                <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
                        <div className="space-y-3">
                            <div className="inline-flex items-center gap-2.5">
                                <span className="bg-marine-teal flex size-8 items-center justify-center rounded-lg text-white">
                                    <Anchor className="size-4" />
                                </span>
                                <span className="text-base font-bold text-white">BoatCraft</span>
                            </div>
                            <p className="max-w-sm text-sm leading-relaxed text-slate-300">
                                Interactive 3D customization platform for traditional Sri Lankan FRP fishing boats.
                            </p>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">Navigation</h3>
                            <ul className="space-y-2 text-sm">
                                {navItems.map((item) => (
                                    <li key={item.label}>
                                        <Link href={item.href} className="text-slate-300 transition hover:text-white">
                                            {item.label}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        <div className="space-y-3">
                            <h3 className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">Boatyard Information</h3>
                            <p className="text-sm leading-relaxed text-slate-300">
                                Verified yard address, telephone number, and operating hours will be published here once confirmed by the
                                manufacturing yard team.
                            </p>
                        </div>
                    </div>

                    <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row">
                        <p>&copy; {new Date().getFullYear()} BoatCraft. All rights reserved.</p>
                        <p>Traditional Sri Lankan FRP Fishing Boat Configurator</p>
                    </div>
                </div>
            </footer>
        </div>
        </Theme>
    );
}
