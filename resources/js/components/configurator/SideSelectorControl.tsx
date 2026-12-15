import { Label } from '@/components/ui/label';
import { type BoatSide } from '@/types/configurator';

interface SideSelectorControlProps {
    label?: string;
    value: BoatSide;
    onChange: (side: BoatSide) => void;
}

const SIDE_OPTIONS: readonly { value: BoatSide; label: string }[] = [
    { value: 'left', label: 'Left (Port)' },
    { value: 'right', label: 'Right (Starboard)' },
    { value: 'both', label: 'Both Sides' },
];

export function SideSelectorControl({ label = 'Hull Side Placement', value, onChange }: SideSelectorControlProps) {
    return (
        <div className="space-y-1.5">
            <Label className="text-xs font-medium text-slate-700 dark:text-slate-300">{label}</Label>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1 dark:bg-slate-800/80">
                {SIDE_OPTIONS.map((opt) => {
                    const isActive = value === opt.value;
                    return (
                        <button
                            key={opt.value}
                            type="button"
                            onClick={() => onChange(opt.value)}
                            aria-pressed={isActive}
                            className={`rounded-lg px-2 py-1.5 text-[11px] font-medium transition ${
                                isActive
                                    ? 'bg-white text-sky-700 shadow-xs dark:bg-slate-900 dark:text-sky-300'
                                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                            }`}
                        >
                            {opt.label}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
