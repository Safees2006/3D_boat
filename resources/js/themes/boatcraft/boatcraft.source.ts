import { defineTheme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

/**
 * BoatCraft Marine Custom Theme for Meta Astryx.
 *
 * Extends the official Neutral theme while preserving BoatCraft's verified
 * marine palette (#092D40 Navy, #126B9A Ocean Blue, #0891B2 Marine Teal,
 * #F4F7FA Light Surface, #FFFFFF White, #F59E0B Accent Orange) across both
 * light and dark modes with accessible contrast.
 */
export const boatcraftTheme = defineTheme({
    name: 'boatcraft',
    extends: neutralTheme,

    typography: {
        scale: { base: 14, ratio: 1.2 },
        body: {
            family: 'Instrument Sans',
            fallbacks:
                '"Noto Sans Sinhala", "Noto Sans Tamil", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        },
        heading: {
            family: 'Instrument Sans',
            fallbacks:
                '"Noto Sans Sinhala", "Noto Sans Tamil", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
            weights: { 3: 'bold', 4: 'bold' },
        },
        code: {
            family: 'ui-monospace',
            fallbacks: '"SF Mono", Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
        },
    },

    tokens: {
        // Brand Surfaces & Backgrounds
        '--color-background-body': ['#F4F7FA', '#020617'],
        '--color-background-surface': ['#FFFFFF', '#0F172A'],
        '--color-background-card': ['#FFFFFF', '#0F172A'],
        '--color-background-popover': ['#FFFFFF', '#0F172A'],
        '--color-background-muted': ['#F1F5F9', '#1E293B'],

        // Primary Brand Accent (Ocean Blue in light, Marine Teal in dark)
        '--color-accent': ['#126B9A', '#0891B2'],
        '--color-accent-muted': ['#E0F2FE', '#092D4066'],
        '--color-on-accent': ['#FFFFFF', '#FFFFFF'],
        '--color-text-accent': ['#126B9A', '#38BDF8'],
        '--color-icon-accent': ['#126B9A', '#38BDF8'],

        // Foreground & Neutral Text (Primary Navy in light, Crisp White in dark)
        '--color-text-primary': ['#092D40', '#F8FAFC'],
        '--color-text-secondary': ['#475569', '#94A3B8'],
        '--color-text-disabled': ['#94A3B8', '#475569'],
        '--color-icon-primary': ['#092D40', '#F8FAFC'],
        '--color-icon-secondary': ['#64748B', '#94A3B8'],
        '--color-icon-disabled': ['#94A3B8', '#475569'],

        // Status & Marine Accents (preserving #0891B2 Teal & #F59E0B Orange)
        '--color-info': ['#0891B2', '#06B6D4'],
        '--color-info-muted': ['#CFFAFE', '#0891B23D'],
        '--color-on-info': ['#FFFFFF', '#092D40'],
        '--color-text-info': ['#0E7490', '#22D3EE'],
        '--color-on-info-muted': ['#155E75', '#67E8F9'],

        '--color-warning': '#F59E0B',
        '--color-on-warning': '#092D40',
        '--color-warning-muted': ['#FEF3C7', '#F59E0B3D'],
        '--color-text-warning': ['#B45309', '#FBBF24'],
        '--color-on-warning-muted': ['#92400E', '#FDE68A'],

        // Borders & Skeletons tuned for Slate / Marine surfaces
        '--color-border': ['#092D4014', '#F8FAFC1A'],
        '--color-border-emphasized': ['#CBD5E1', '#334155'],
        '--color-border-control': ['#94A3B8', '#475569'],
        '--color-skeleton': ['#E2E8F0', '#1E293B'],
    },

    components: {
        drawer: {
            base: {
                padding: '24px',
            },
        },
        'drawer-header-title-block': {
            base: {
                gap: '6px',
            },
        },
    },
});
