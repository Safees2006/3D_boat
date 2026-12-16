/* prettier-ignore */
import {
createInertiaApp
} from '@inertiajs/react';
import { Theme } from '@astryxdesign/core/theme';
import createServer from '@inertiajs/react/server';
import ReactDOMServer from 'react-dom/server';
import { boatcraftTheme } from './themes/boatcraft/boatcraft';

createServer((page) =>
    createInertiaApp({
        page,
        render: ReactDOMServer.renderToString,
        resolve: (name) => {
            const pages = import.meta.glob('./pages/**/*.tsx', {
                eager: true,
            });
            return pages[`./pages/${name}.tsx`];
        },
        // prettier-ignore
        setup: ({ App, props }) => (
            <Theme theme={boatcraftTheme} mode="light">
                <App {...props} />
            </Theme>
        ),
    }),
);
