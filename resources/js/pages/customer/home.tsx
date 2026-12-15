import { BoatCard } from '@/components/customer/BoatCard';
import { CustomerLayout } from '@/layouts/customer-layout';
import { type BoatModelCardData } from '@/types/catalogue';
import { Head, Link } from '@inertiajs/react';
import { Anchor, ArrowRight, Box, Compass, ImagePlus, Layers, Paintbrush, Palette, Sparkles, Sticker, Type } from 'lucide-react';

interface HomePageProps {
    featuredBoats: BoatModelCardData[];
    primaryConfiguratorSlug: string | null;
}

const CUSTOMIZATION_FEATURES = [
    {
        icon: Box,
        title: 'Interactive 3D Preview',
        description: 'Rotate 360°, zoom, and inspect your Sri Lankan FRP fishing boat from bow, stern, port, starboard, and overhead angles.',
    },
    {
        icon: Paintbrush,
        title: 'Boat Body Colour Selection',
        description: 'Customize main hull, bottom hull, bow, stern, gunwale, and protective rubber beading with marine swatches or custom HEX codes.',
    },
    {
        icon: Palette,
        title: 'Interior Colour Selection',
        description: 'Coordinate inner hull walls, stern interior, and thwart seating benches cleanly to match your deck finish.',
    },
    {
        icon: Layers,
        title: 'Decorative Design Patterns',
        description: 'Apply plain, classic stripe, wave, arrow, shark, or multi-colour hull patterns along the curved sheerline.',
    },
    {
        icon: Type,
        title: 'Custom Boat Names',
        description: 'Render crisp boat names directly on port, starboard, or both hull sides in English, Tamil (தமிழ்), and Sinhala (සිංහල).',
    },
    {
        icon: Sticker,
        title: 'Stickers & Custom Logos',
        description: 'Place marine stickers and preview uploaded PNG, JPEG, or WebP yard and fleet emblems directly on the hull.',
    },
] as const;

const WORKFLOW_STEPS = [
    {
        step: '01',
        title: 'Select a boat model',
        description: 'Browse verified FRP fishing boat models and review dimensions and construction specifications.',
    },
    {
        step: '02',
        title: 'Customize colours and designs',
        description: 'Choose hull and interior gelcoat colours, stripe patterns, boat names, stickers, and logos.',
    },
    {
        step: '03',
        title: 'Preview the boat in 3D',
        description: 'Inspect every angle on desktop or mobile in real time with realistic marine lighting.',
    },
    {
        step: '04',
        title: 'Review the customization',
        description: 'Check your complete colour palette, pattern, name, and graphics summary side by side.',
    },
    {
        step: '05',
        title: 'Submit when available',
        description: 'Submit your customization request to the yard team once the submission module becomes available.',
    },
] as const;

export default function CustomerHomePage({ featuredBoats, primaryConfiguratorSlug }: HomePageProps) {
    const customizeHref = primaryConfiguratorSlug ? `/boats/${primaryConfiguratorSlug}/customize` : '/boat-configurator';

    return (
        <CustomerLayout customizeHref={customizeHref}>
            <Head title="Traditional Sri Lankan FRP Fishing Boat Configurator" />

            {/* Hero Section */}
            <section className="bg-marine-navy relative overflow-hidden text-white">
                <div className="absolute inset-0">
                    <img
                        src="/images/boats/fishing-boat-hero.jpg"
                        alt="Traditional Sri Lankan FRP coastal fishing boat on calm turquoise water"
                        className="h-full w-full object-cover object-center opacity-45"
                    />
                    <div className="from-marine-navy via-marine-navy/85 to-marine-navy/45 absolute inset-0 bg-gradient-to-r" />
                </div>

                <div className="relative mx-auto max-w-7xl px-4 py-20 sm:px-6 sm:py-28 lg:px-8 lg:py-32">
                    <div className="max-w-2xl space-y-6">
                        <div className="bg-marine-teal/20 inline-flex items-center gap-2 rounded-full border border-cyan-400/30 px-3.5 py-1 text-xs font-semibold tracking-wide text-cyan-200 backdrop-blur-xs">
                            <Anchor className="text-marine-accent size-3.5" />
                            Traditional Sri Lankan FRP Fishing Boats
                        </div>

                        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl">Your Boat. Your Design.</h1>

                        <p className="text-base leading-relaxed text-slate-200 sm:text-lg">
                            Explore verified Fiberglass Reinforced Plastic (FRP) fishing boat models, customize hull colours, traditional stripes,
                            multilingual boat names, and marine graphics, and inspect every detail in an interactive 3D viewer.
                        </p>

                        <div className="flex flex-wrap items-center gap-3.5 pt-2">
                            <Link
                                href="/boats"
                                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-xs transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                            >
                                Explore Boats
                                <ArrowRight className="size-4" />
                            </Link>

                            <Link
                                href={customizeHref}
                                className="bg-marine-accent inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                            >
                                <Compass className="size-4" />
                                Start Customizing
                            </Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* Featured Boats */}
            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                    <div className="space-y-1.5">
                        <span className="text-marine-teal text-xs font-semibold tracking-wider uppercase">Boat Catalogue</span>
                        <h2 className="text-marine-navy text-2xl font-bold tracking-tight sm:text-3xl">Featured Fishing Boats</h2>
                        <p className="text-sm text-slate-600">
                            Select a boat model to view specifications or open it directly in the 3D configurator.
                        </p>
                    </div>

                    <Link
                        href="/boats"
                        className="text-marine-ocean hover:text-marine-navy inline-flex items-center gap-1.5 text-sm font-semibold transition"
                    >
                        View all boat models
                        <ArrowRight className="size-4" />
                    </Link>
                </div>

                {featuredBoats.length > 0 ? (
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                        {featuredBoats.map((boat) => (
                            <BoatCard key={boat.id} boat={boat} />
                        ))}
                    </div>
                ) : (
                    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                        <p className="text-sm text-slate-600">Published boat models will appear here once added to the catalogue.</p>
                    </div>
                )}
            </section>

            {/* Customization Features */}
            <section className="border-y border-slate-200/80 bg-white py-16">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="mx-auto max-w-2xl space-y-2 text-center">
                        <span className="text-marine-teal inline-flex items-center gap-1.5 text-xs font-semibold tracking-wider uppercase">
                            <Sparkles className="size-3.5" />
                            3D Personalization
                        </span>
                        <h2 className="text-marine-navy text-2xl font-bold tracking-tight sm:text-3xl">Built for Real-Time Boat Customization</h2>
                        <p className="text-sm leading-relaxed text-slate-600">
                            Preview gelcoat finishes, traditional fishing hull stripes, and fleet branding directly on a 3D model before production.
                        </p>
                    </div>

                    <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {CUSTOMIZATION_FEATURES.map((feature) => {
                            const Icon = feature.icon;
                            return (
                                <div
                                    key={feature.title}
                                    className="bg-marine-surface hover:border-marine-teal/40 rounded-2xl border border-slate-200/80 p-6 transition"
                                >
                                    <div className="bg-marine-navy mb-4 flex size-11 items-center justify-center rounded-xl text-white">
                                        <Icon className="size-5 text-cyan-300" />
                                    </div>
                                    <h3 className="text-marine-navy text-base font-semibold">{feature.title}</h3>
                                    <p className="mt-2 text-sm leading-relaxed text-slate-600">{feature.description}</p>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* How It Works */}
            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="mx-auto max-w-2xl space-y-2 text-center">
                    <span className="text-marine-teal text-xs font-semibold tracking-wider uppercase">Customer Workflow</span>
                    <h2 className="text-marine-navy text-2xl font-bold tracking-tight sm:text-3xl">How It Works</h2>
                </div>

                <ol className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    {WORKFLOW_STEPS.map((item) => (
                        <li key={item.step} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                            <div className="space-y-3">
                                <span className="bg-marine-ocean/10 text-marine-ocean inline-flex size-9 items-center justify-center rounded-lg font-mono text-xs font-bold">
                                    {item.step}
                                </span>
                                <h3 className="text-marine-navy text-sm font-semibold">{item.title}</h3>
                                <p className="text-xs leading-relaxed text-slate-600">{item.description}</p>
                            </div>
                        </li>
                    ))}
                </ol>
            </section>

            {/* About Section (Placeholder for Future Verified Yard Details) */}
            <section id="about-us" className="border-t border-slate-200/80 bg-white py-16">
                <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
                        <img
                            src="/images/boats/fishing-boat-prototype-side.jpg"
                            alt="Side profile of traditional Sri Lankan open FRP fishing boat"
                            loading="lazy"
                            className="h-full w-full object-cover"
                        />
                    </div>

                    <div className="space-y-4">
                        <span className="text-marine-teal text-xs font-semibold tracking-wider uppercase">About the Manufacturing Yard</span>
                        <h2 className="text-marine-navy text-2xl font-bold tracking-tight sm:text-3xl">Crafted for Coastal Fishermen</h2>
                        <p className="text-sm leading-relaxed text-slate-600">
                            BoatCraft supports boat owners and fleet operators in visualizing traditional Sri Lankan Fiberglass Reinforced Plastic
                            (FRP) fishing vessels with accurate colour schemes, hull stripes, and identification markings prior to yard fabrication.
                        </p>
                        <div className="bg-marine-surface rounded-xl border border-slate-200 p-4 text-xs leading-relaxed text-slate-600">
                            <strong className="text-marine-navy font-semibold">Verified Yard Profile Placeholder:</strong> Official yard registration
                            details, craftsmanship history, and manufacturing certifications will be published here once confirmed by the
                            administration team.
                        </div>
                    </div>
                </div>
            </section>

            {/* Call-to-Action & Contact Placeholder Section */}
            <section id="contact-us" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
                <div className="from-marine-navy via-marine-navy to-marine-ocean relative overflow-hidden rounded-3xl bg-gradient-to-br px-6 py-12 text-white shadow-xl sm:px-12 sm:py-16">
                    <div className="relative z-10 flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
                        <div className="max-w-2xl space-y-3">
                            <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wider text-cyan-300 uppercase">
                                <ImagePlus className="size-4" />
                                Ready to Design Your Vessel?
                            </div>
                            <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
                                Explore Available Boats or Launch the 3D Configurator
                            </h2>
                            <p className="text-sm leading-relaxed text-slate-200">
                                Verified boatyard telephone numbers, physical yard address, and direct inquiry channels will be listed in this section
                                in an upcoming release.
                            </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            <Link
                                href="/boats"
                                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
                            >
                                Explore Boats
                            </Link>
                            <Link
                                href={customizeHref}
                                className="bg-marine-accent inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-slate-950 shadow-md transition hover:bg-amber-400"
                            >
                                <Compass className="size-4" />
                                Start Customizing
                            </Link>
                        </div>
                    </div>
                </div>
            </section>
        </CustomerLayout>
    );
}
