import { Button } from '@astryxdesign/core/Button';
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog';
import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { HStack } from '@astryxdesign/core/HStack';
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout';
import { useCallback, useEffect, useState, type ReactNode } from 'react';

export interface RightDrawerFooterHelpers {
    requestClose: () => void;
    isSubmitting: boolean;
}

interface RightDrawerProps {
    open: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string;
    children: ReactNode;
    footer?: ReactNode | ((helpers: RightDrawerFooterHelpers) => ReactNode);
    width?: number | string;
    isDirty?: boolean;
    isSubmitting?: boolean;
    discardTitle?: string;
    discardDescription?: string;
}

export function RightDrawer({
    open,
    onClose,
    title,
    subtitle,
    children,
    footer,
    width = 520,
    isDirty,
    isSubmitting = false,
    discardTitle = 'Discard unsaved changes?',
    discardDescription = 'You have unsaved edits in this form. Closing the drawer now will discard your changes.',
}: RightDrawerProps) {
    const [hasInternalDirty, setHasInternalDirty] = useState(false);
    const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

    useEffect(() => {
        if (!open) {
            setConfirmDiscardOpen(false);
            setHasInternalDirty(false);
        }
    }, [open]);

    const effectiveDirty = isDirty ?? hasInternalDirty;

    const requestClose = useCallback(() => {
        if (isSubmitting) {
            return;
        }
        if (effectiveDirty) {
            setConfirmDiscardOpen(true);
            return;
        }
        setHasInternalDirty(false);
        onClose();
    }, [effectiveDirty, isSubmitting, onClose]);

    const handleConfirmDiscard = () => {
        setConfirmDiscardOpen(false);
        setHasInternalDirty(false);
        onClose();
    };

    const handleFormInteraction = () => {
        if (isDirty === undefined && open && !isSubmitting) {
            setHasInternalDirty(true);
        }
    };

    const resolvedFooter = typeof footer === 'function' ? footer({ requestClose, isSubmitting }) : footer;

    return (
        <>
            <Drawer
                isOpen={open}
                onOpenChange={(nextOpen) => {
                    if (!nextOpen) {
                        requestClose();
                    }
                }}
                label={title}
                side="end"
                width={width}
                purpose={isSubmitting ? 'required' : 'info'}
                padding={6}
            >
                <Layout
                    height="fill"
                    padding={6}
                    header={
                        <DrawerHeader
                            title={title}
                            subtitle={subtitle}
                            hasDivider
                            onOpenChange={(nextOpen) => {
                                if (!nextOpen) {
                                    requestClose();
                                }
                            }}
                        />
                    }
                    content={
                        <LayoutContent isScrollable>
                            <div
                                className="min-w-0"
                                onInputCapture={handleFormInteraction}
                                onChangeCapture={handleFormInteraction}
                            >
                                {children}
                            </div>
                        </LayoutContent>
                    }
                    footer={
                        resolvedFooter ? (
                            <LayoutFooter hasDivider>
                                <HStack gap={2} hAlign="end" wrap="wrap">
                                    {resolvedFooter}
                                </HStack>
                            </LayoutFooter>
                        ) : undefined
                    }
                />
            </Drawer>

            <Dialog
                isOpen={confirmDiscardOpen}
                onOpenChange={(nextOpen) => {
                    if (!nextOpen) {
                        setConfirmDiscardOpen(false);
                    }
                }}
                width={420}
                purpose="info"
                padding={5}
            >
                <Layout
                    height="auto"
                    padding={5}
                    header={
                        <DialogHeader
                            title={discardTitle}
                            subtitle={discardDescription}
                            hasDivider
                            onOpenChange={(nextOpen) => {
                                if (!nextOpen) {
                                    setConfirmDiscardOpen(false);
                                }
                            }}
                        />
                    }
                    content={
                        <LayoutContent isScrollable={false}>
                            <HStack gap={2} hAlign="end" wrap="wrap">
                                <Button label="Keep Editing" variant="secondary" onClick={() => setConfirmDiscardOpen(false)} />
                                <Button label="Discard Changes" variant="destructive" onClick={handleConfirmDiscard} />
                            </HStack>
                        </LayoutContent>
                    }
                />
            </Dialog>
        </>
    );
}
