import { Button } from '@astryxdesign/core/Button';
import { DropdownMenu, DropdownMenuItem } from '@astryxdesign/core/DropdownMenu';
import { useAppearance } from '@/hooks/use-appearance';
import { Monitor, Moon, Sun } from 'lucide-react';

export function ThemeToggle() {
    const { appearance, updateAppearance } = useAppearance();

    const CurrentIcon = appearance === 'dark' ? Moon : appearance === 'light' ? Sun : Monitor;

    return (
        <DropdownMenu
            placement="below"
            alignment="end"
            menuWidth={168}
            header={
                <div className="border-b border-slate-200 px-3 py-1.5 text-[11px] font-semibold tracking-wide text-slate-500 uppercase dark:border-slate-800 dark:text-slate-400">
                    Appearance
                </div>
            }
            renderTrigger={(triggerProps) => (
                <Button
                    {...triggerProps}
                    label="Toggle theme"
                    tooltip="Switch light or dark theme"
                    variant="secondary"
                    size="sm"
                    isIconOnly
                    icon={<CurrentIcon className="h-4 w-4" />}
                />
            )}
        >
            <DropdownMenuItem
                label="Light"
                icon={<Sun className="h-4 w-4 text-amber-500" />}
                onClick={() => updateAppearance('light')}
            />
            <DropdownMenuItem
                label="Dark"
                icon={<Moon className="h-4 w-4 text-sky-400" />}
                onClick={() => updateAppearance('dark')}
            />
            <DropdownMenuItem
                label="System"
                icon={<Monitor className="h-4 w-4 text-slate-500" />}
                onClick={() => updateAppearance('system')}
            />
        </DropdownMenu>
    );
}
