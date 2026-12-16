import { useCallback, useEffect, useState } from 'react';

export type Appearance = 'light' | 'dark' | 'system';

const APPEARANCE_EVENT = 'boatcraft:appearance-change';

const prefersDark = () => window.matchMedia('(prefers-color-scheme: dark)').matches;

const getStoredAppearance = (): Appearance => {
    if (typeof window === 'undefined') {
        return 'system';
    }

    return (localStorage.getItem('appearance') as Appearance | null) || 'system';
};

const applyTheme = (appearance: Appearance) => {
    const isDark = appearance === 'dark' || (appearance === 'system' && prefersDark());

    document.documentElement.classList.toggle('dark', isDark);
};

const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

const handleSystemThemeChange = () => {
    applyTheme(getStoredAppearance());
};

export function initializeTheme() {
    applyTheme(getStoredAppearance());
    mediaQuery.addEventListener('change', handleSystemThemeChange);
}

export function useAppearance() {
    const [appearance, setAppearance] = useState<Appearance>(getStoredAppearance);

    const updateAppearance = useCallback((mode: Appearance) => {
        setAppearance(mode);
        localStorage.setItem('appearance', mode);
        applyTheme(mode);
        window.dispatchEvent(new CustomEvent<Appearance>(APPEARANCE_EVENT, { detail: mode }));
    }, []);

    useEffect(() => {
        applyTheme(getStoredAppearance());

        const handleAppearanceEvent = (event: Event) => {
            const detail = (event as CustomEvent<Appearance>).detail;
            if (detail) {
                setAppearance(detail);
                applyTheme(detail);
            }
        };

        const handleStorage = (event: StorageEvent) => {
            if (event.key === 'appearance') {
                const next = getStoredAppearance();
                setAppearance(next);
                applyTheme(next);
            }
        };

        window.addEventListener(APPEARANCE_EVENT, handleAppearanceEvent);
        window.addEventListener('storage', handleStorage);

        return () => {
            window.removeEventListener(APPEARANCE_EVENT, handleAppearanceEvent);
            window.removeEventListener('storage', handleStorage);
        };
    }, []);

    return { appearance, updateAppearance };
}
