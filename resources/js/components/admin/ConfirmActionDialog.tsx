import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { TextArea } from '@astryxdesign/core/TextArea';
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

    const actionVariant = variant === 'danger' ? 'destructive' : 'primary';

    return (
        <Dialog isOpen={open} onOpenChange={onOpenChange} width={460} purpose={requireReason ? 'form' : 'info'} padding={0}>
            <DialogHeader title={title} subtitle={description} hasDivider onOpenChange={onOpenChange} />

            <div className="space-y-4 px-5 py-4">
                {(requireReason || reasonLabel) && (
                    <TextArea
                        label={reasonLabel}
                        value={reason}
                        onChange={(value) => {
                            setReason(value);
                            if (error) setError(null);
                        }}
                        rows={3}
                        isRequired={requireReason}
                        placeholder={reasonPlaceholder}
                        status={error ? { type: 'error', message: error } : undefined}
                    />
                )}

                <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
                    <Button label="Cancel" variant="secondary" isDisabled={processing} onClick={() => onOpenChange(false)} />
                    <Button
                        label={processing ? 'Processing...' : confirmLabel}
                        variant={actionVariant}
                        isLoading={processing}
                        onClick={handleConfirm}
                    />
                </div>
            </div>
        </Dialog>
    );
}
