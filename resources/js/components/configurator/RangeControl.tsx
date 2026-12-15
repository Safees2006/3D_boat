import { Label } from '@/components/ui/label';

interface RangeControlProps {
    id: string;
    label: string;
    valueDisplay: string;
    min: number;
    max: number;
    value: number;
    onChange: (value: number) => void;
}

export function RangeControl({ id, label, valueDisplay, min, max, value, onChange }: RangeControlProps) {
    return (
        <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
                <Label htmlFor={id} className="font-medium text-slate-700 dark:text-slate-300">
                    {label}
                </Label>
                <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">{valueDisplay}</span>
            </div>
            <input
                id={id}
                type="range"
                min={min}
                max={max}
                value={value}
                onChange={(e) => onChange(Number(e.target.value))}
                className="h-1.5 w-full cursor-pointer accent-sky-600"
            />
        </div>
    );
}
