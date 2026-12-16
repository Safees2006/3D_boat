import '../css/app.css';

import { Theme } from '@astryxdesign/core/theme';
import { createInertiaApp } from '@inertiajs/react';
import { resolvePageComponent } from 'laravel-vite-plugin/inertia-helpers';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { route as routeFn } from 'ziggy-js';
import { defaultThemeSlug, themes } from '../../astryx-themes';
import { initializeTheme, useAppearance } from './hooks/use-appearance';
import { boatcraftTheme } from './themes/boatcraft/boatcraft';

declare global {
    const route: typeof routeFn;
}

const appName = import.meta.env.VITE_APP_NAME || 'Laravel';

function BoatCraftThemeRoot({ children }: { children: ReactNode }) {
    const { appearance } = useAppearance();

    return (
        <Theme theme={themes[defaultThemeSlug]} mode={appearance}>
            <Theme theme={boatcraftTheme} mode={appearance}>
                {children}
            </Theme>
        </Theme>
    );
}

createInertiaApp({
    title: (title) => `${title} - ${appName}`,
    resolve: (name) => resolvePageComponent(`./pages/${name}.tsx`, import.meta.glob('./pages/**/*.tsx')),
    setup({ el, App, props }) {
        const root = createRoot(el);

        root.render(
            <BoatCraftThemeRoot>
                <App {...props} />
            </BoatCraftThemeRoot>,
        );
    },
    progress: {
        color: '#4B5563',
    },
});

// This will set light / dark mode on load...
initializeTheme();
