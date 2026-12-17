import { BoatConfiguratorWorkspace } from '@/components/configurator/BoatConfiguratorWorkspace';
import { type BoatModelMetadata, type RestoredDraftPayload } from '@/types/configurator';

interface BoatConfiguratorPageProps {
    boatModel: BoatModelMetadata;
    restoredDraft?: RestoredDraftPayload | null;
    draftError?: string | null;
}

export default function BoatConfiguratorPage({ boatModel, restoredDraft = null, draftError = null }: BoatConfiguratorPageProps) {
    const workspaceKey = `${boatModel.slug}:${restoredDraft?.id ?? 'new'}`;

    return <BoatConfiguratorWorkspace key={workspaceKey} boatModel={boatModel} restoredDraft={restoredDraft} draftError={draftError} variant="web" />;
}
