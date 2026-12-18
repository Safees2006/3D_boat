import { type BoatConfigurationPayload, type BoatModelMetadata, type CameraViewPreset } from '@/types/configurator';

export const MOBILE_BRIDGE_VERSION = 1;

export type MobileBridgeOutboundEventType =
    | 'configurator:ready'
    | 'boat:loaded'
    | 'boat:progress'
    | 'configuration:changed'
    | 'draft:saved'
    | 'draft:restored'
    | 'preview:generated'
    | 'logo:uploaded'
    | 'review:requested'
    | 'request:submitted'
    | 'configurator:error';

export type MobileBridgeInboundCommandType =
    | 'restore_configuration'
    | 'capture_preview'
    | 'reset_customization'
    | 'set_camera_view'
    | 'undo'
    | 'redo';

export interface MobileBridgeEnvelope<T = unknown> {
    bridgeVersion: number;
    type: MobileBridgeOutboundEventType;
    eventId: string;
    timestamp: string;
    payload: T;
}

export interface MobileBridgeCommandEnvelope {
    bridgeVersion?: number;
    command: MobileBridgeInboundCommandType;
    payload?: {
        configuration?: BoatConfigurationPayload;
        preset?: CameraViewPreset;
        angles?: CameraViewPreset[];
    };
}

interface FlutterBridgeGlobals extends Window {
    BoatCraftFlutterBridge?: {
        postMessage: (message: string) => void;
    };
    webkit?: {
        messageHandlers?: {
            BoatCraftBridge?: {
                postMessage: (message: string) => void;
            };
        };
    };
    __boatcraftMobileCommand?: (rawCommand: string | MobileBridgeCommandEnvelope) => boolean;
}

const VALID_COMMANDS = new Set<MobileBridgeInboundCommandType>([
    'restore_configuration',
    'capture_preview',
    'reset_customization',
    'set_camera_view',
    'undo',
    'redo',
]);

export function emitMobileBridgeEvent<T>(type: MobileBridgeOutboundEventType, payload: T): MobileBridgeEnvelope<T> {
    const envelope: MobileBridgeEnvelope<T> = {
        bridgeVersion: MOBILE_BRIDGE_VERSION,
        type,
        eventId: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        timestamp: new Date().toISOString(),
        payload,
    };

    if (typeof window === 'undefined') {
        return envelope;
    }

    const serialized = JSON.stringify(envelope);
    const win = window as FlutterBridgeGlobals;

    try {
        win.BoatCraftFlutterBridge?.postMessage(serialized);
    } catch {
        // Ignore bridge transport errors when opened outside Android/iOS Flutter WebView
    }

    try {
        win.webkit?.messageHandlers?.BoatCraftBridge?.postMessage(serialized);
    } catch {
        // Ignore WKWebView handler absence outside iOS WebView
    }

    try {
        if (window.parent && window.parent !== window && window.location.origin) {
            window.parent.postMessage(envelope, window.location.origin);
        }
    } catch {
        // Restrict parent window messages strictly to same-origin containers
    }

    return envelope;
}

export function subscribeMobileBridgeCommands(
    onCommand: (cmd: MobileBridgeCommandEnvelope) => void,
): () => void {
    if (typeof window === 'undefined') {
        return () => {};
    }

    const win = window as FlutterBridgeGlobals;

    const dispatchValidated = (raw: unknown): boolean => {
        let parsed: unknown = raw;
        if (typeof raw === 'string') {
            try {
                parsed = JSON.parse(raw);
            } catch {
                return false;
            }
        }

        if (!parsed || typeof parsed !== 'object') {
            return false;
        }

        const candidate = parsed as Partial<MobileBridgeCommandEnvelope>;
        if (candidate.bridgeVersion !== undefined && candidate.bridgeVersion !== MOBILE_BRIDGE_VERSION) {
            return false;
        }

        if (!candidate.command || !VALID_COMMANDS.has(candidate.command)) {
            return false;
        }

        onCommand({
            bridgeVersion: MOBILE_BRIDGE_VERSION,
            command: candidate.command,
            payload: candidate.payload,
        });
        return true;
    };

    win.__boatcraftMobileCommand = dispatchValidated;

    const handleWindowMessage = (event: MessageEvent) => {
        // Strictly reject messages from untrusted cross-origin windows
        if (event.origin !== window.location.origin) {
            return;
        }
        dispatchValidated(event.data);
    };

    window.addEventListener('message', handleWindowMessage);

    return () => {
        window.removeEventListener('message', handleWindowMessage);
        if (win.__boatcraftMobileCommand === dispatchValidated) {
            delete win.__boatcraftMobileCommand;
        }
    };
}

export function buildMobileReadyPayload(boatModel: BoatModelMetadata) {
    return {
        boatModelSlug: boatModel.slug,
        boatModelName: boatModel.name,
        modelVersion: boatModel.modelVersion,
        assetAvailable: Boolean(boatModel.modelUrl) && boatModel.assetAvailable !== false,
        schemaVersion: 2,
    };
}
