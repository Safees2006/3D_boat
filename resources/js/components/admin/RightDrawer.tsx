import { Drawer, DrawerHeader } from '@astryxdesign/core/Drawer';
import { Layout, LayoutContent } from '@astryxdesign/core/Layout';
import type { ReactNode } from 'react';

interface RightDrawerProps {
    open: boolean;
    onClose: () => void;
    title: string;
    subtitle?: string;
    children: ReactNode;
    width?: number | string;
}

export function RightDrawer({ open, onClose, title, subtitle, children, width = 520 }: RightDrawerProps) {
    return (
        <Drawer
            isOpen={open}
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    onClose();
                }
            }}
            label={title}
            side="end"
            width={width}
            purpose="form"
            padding={0}
        >
            <Layout
                height="fill"
                header={
                    <DrawerHeader
                        title={title}
                        subtitle={subtitle}
                        hasDivider
                        onOpenChange={(nextOpen) => {
                            if (!nextOpen) {
                                onClose();
                            }
                        }}
                    />
                }
                content={<LayoutContent padding={6}>{children}</LayoutContent>}
            />
        </Drawer>
    );
}
