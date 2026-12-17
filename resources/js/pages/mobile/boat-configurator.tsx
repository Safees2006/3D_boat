import { BoatConfiguratorWorkspace } from '@/components/configurator/BoatConfiguratorWorkspace';
import { boatcraftTheme } from '@/themes/boatcraft/boatcraft.js';
import { type BoatModelMetadata, type RestoredDraftPayload } from '@/types/configurator';
import { Theme } from '@astryxdesign/core/theme';

interface MobileBoatConfiguratorPageProps {
    boatModel: BoatModelMetadata;
    restoredDraft?: RestoredDraftPayload | null;
    draftError?: string | null;
    initialTheme?: 'light' | 'dark';
}

export default function MobileBoatConfiguratorPage({
    boatModel,
    restoredDraft = null,
    draftError = null,
    initialTheme = 'light',
}: MobileBoatConfiguratorPageProps) {
    const workspaceKey = `mobile:${boatModel.slug}:${restoredDraft?.id ?? 'new'}`;

    return (
        <Theme theme={boatcraftTheme} mode={initialTheme}>
            <div className={initialTheme === 'dark' ? 'dark min-h-screen' : 'min-h-screen'}>
                <BoatConfiguratorWorkspace
                    key={workspaceKey}
                    boatModel={boatModel}
                    restoredDraft={restoredDraft}
                    draftError={draftError}
                    variant="mobile"
                />
            </div>
        </Theme>
    );
}
