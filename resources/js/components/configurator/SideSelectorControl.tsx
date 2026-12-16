import { type BoatSide } from '@/types/configurator';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';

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
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">{label}</span>
            <SegmentedControl
                label={label}
                value={value}
                onChange={(nextVal) => onChange(nextVal as BoatSide)}
                size="sm"
                layout="fill"
            >
                {SIDE_OPTIONS.map((opt) => (
                    <SegmentedControlItem key={opt.value} value={opt.value} label={opt.label} />
                ))}
            </SegmentedControl>
        </div>
    );
}
