import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useEffect, useState } from 'react';

interface ConfirmActionDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    confirmLabel?: string;
    variant?: 'primary' | 'danger' | 'warning';
    requireReason?: boolean;
    reasonLabel?: string;
    reasonPlaceholder?: string;
    processing?: boolean;
    onConfirm: (reason: string) => void;
}

export function ConfirmActionDialog({
    open,
    onOpenChange,
    title,
    description,
    confirmLabel = 'Confirm',
    variant = 'primary',
    requireReason = false,
    reasonLabel = 'Reason / Remarks',
    reasonPlaceholder = 'Enter a clear explanation for this action...',
    processing = false,
    onConfirm,
}: ConfirmActionDialogProps) {
    const [reason, setReason] = useState('');
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (!open) {
            setReason('');
            setError(null);
        }
    }, [open]);

    const handleConfirm = () => {
        if (requireReason && reason.trim().length < 3) {
            setError('Please enter a reason (at least 3 characters) before confirming.');
            return;
        }
        setError(null);
        onConfirm(reason.trim());
    };

    const buttonClass =
        variant === 'danger'
            ? 'bg-rose-600 text-white hover:bg-rose-700'
            : variant === 'warning'
              ? 'bg-amber-600 text-white hover:bg-amber-700'
              : 'bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2] dark:hover:bg-[#126B9A]';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-md dark:border-slate-800 dark:bg-slate-950">
                <DialogHeader>
                    <DialogTitle className="dark:text-white">{title}</DialogTitle>
                    <DialogDescription className="dark:text-slate-400">{description}</DialogDescription>
                </DialogHeader>

                {(requireReason || reasonLabel) && (
                    <div className="space-y-2 py-2">
                        <Label htmlFor="confirm-action-reason" className="text-sm font-medium dark:text-slate-200">
                            {reasonLabel} {requireReason && <span className="text-rose-500">*</span>}
                        </Label>
                        <textarea
                            id="confirm-action-reason"
                            rows={3}
                            value={reason}
                            onChange={(e) => {
                                setReason(e.target.value);
                                if (error) setError(null);
                            }}
                            placeholder={reasonPlaceholder}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0891B2] focus:ring-2 focus:ring-[#0891B2]/20 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                        />
                        {error && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</p>}
                    </div>
                )}

                <DialogFooter className="gap-2 sm:gap-2">
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={processing}>
                        Cancel
                    </Button>
                    <Button type="button" className={buttonClass} onClick={handleConfirm} disabled={processing}>
                        {processing ? 'Processing...' : confirmLabel}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
