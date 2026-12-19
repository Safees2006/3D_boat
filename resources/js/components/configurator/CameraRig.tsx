import { CAMERA_VIEW_PRESETS } from '@/config/fishing-boat-config';
import { type CameraCommand, type CameraViewPreset } from '@/types/configurator';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { type ComponentRef, useEffect, useRef } from 'react';
import * as THREE from 'three';

export interface CameraModelBounds {
    size: [number, number, number];
    center: [number, number, number];
    minY?: number;
}

interface CameraRigProps {
    command: CameraCommand | null;
    initialPreset?: CameraViewPreset;
    modelBounds?: CameraModelBounds | null;
}

const BASELINE_PROTOTYPE_BOUNDS = {
    length: 5.3,
    height: 1.44,
    beam: 2.09,
    center: new THREE.Vector3(0, 0.52, 0),
};

export function computeFramedPresetPose(
    presetKey: CameraViewPreset,
    width: number,
    height: number,
    modelBounds?: CameraModelBounds | null,
): { position: THREE.Vector3; target: THREE.Vector3; maxDistance: number; minDistance: number } {
    const preset = CAMERA_VIEW_PRESETS[presetKey];
    const baseOffset = new THREE.Vector3(...preset.position).sub(new THREE.Vector3(...preset.target));

    const boundsScale = modelBounds
        ? Math.max(
              modelBounds.size[0] / BASELINE_PROTOTYPE_BOUNDS.length,
              modelBounds.size[2] / BASELINE_PROTOTYPE_BOUNDS.beam,
              modelBounds.size[1] / BASELINE_PROTOTYPE_BOUNDS.height,
              0.85,
          )
        : 1;

    const target = modelBounds
        ? new THREE.Vector3(
              modelBounds.center[0],
              modelBounds.center[1] * 0.96,
              modelBounds.center[2],
          )
        : new THREE.Vector3(...preset.target);

    const aspect = height > 0 ? width / height : 1.5;
    const fitScale = aspect < 1.38 ? THREE.MathUtils.clamp(1.38 / Math.max(aspect, 0.52), 1.0, 2.25) : 1.0;

    baseOffset.multiplyScalar(boundsScale * fitScale);

    return {
        position: target.clone().add(baseOffset),
        target,
        minDistance: Number((2.6 * boundsScale).toFixed(2)),
        maxDistance: Number((18 * boundsScale).toFixed(2)),
    };
}

export function CameraRig({ command, initialPreset = 'perspective', modelBounds }: CameraRigProps) {
    const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
    const { camera, size } = useThree();

    const goalPositionRef = useRef<THREE.Vector3 | null>(null);
    const goalTargetRef = useRef<THREE.Vector3 | null>(null);
    const activePresetRef = useRef<CameraViewPreset>(initialPreset);
    const hasUserInteractedRef = useRef(false);

    const initialPose = computeFramedPresetPose(activePresetRef.current, size.width, size.height, modelBounds);

    useEffect(() => {
        if (hasUserInteractedRef.current || !controlsRef.current || goalPositionRef.current) {
            return;
        }
        const pose = computeFramedPresetPose(activePresetRef.current, size.width, size.height, modelBounds);
        camera.position.copy(pose.position);
        controlsRef.current.target.copy(pose.target);
        controlsRef.current.update();
    }, [camera, modelBounds, size.height, size.width]);

    useEffect(() => {
        if (!command || !controlsRef.current) {
            return;
        }

        if (command.type === 'view') {
            activePresetRef.current = command.preset;
            hasUserInteractedRef.current = false;
            const pose = computeFramedPresetPose(command.preset, size.width, size.height, modelBounds);
            goalPositionRef.current = pose.position;
            goalTargetRef.current = pose.target;
            return;
        }

        if (command.type === 'zoom') {
            hasUserInteractedRef.current = true;
            const currentTarget = controlsRef.current.target.clone();
            const offset = camera.position.clone().sub(currentTarget);
            const currentDistance = offset.length();
            const poseLimits = computeFramedPresetPose(activePresetRef.current, size.width, size.height, modelBounds);
            const nextDistance = THREE.MathUtils.clamp(
                currentDistance * command.factor,
                poseLimits.minDistance,
                poseLimits.maxDistance,
            );

            if (currentDistance > 0.0001) {
                offset.setLength(nextDistance);
            }

            goalPositionRef.current = currentTarget.clone().add(offset);
            goalTargetRef.current = currentTarget;
        }
    }, [camera, command, modelBounds, size.height, size.width]);

    useFrame((_, delta) => {
        if (!controlsRef.current || !goalPositionRef.current || !goalTargetRef.current) {
            return;
        }

        const alpha = 1 - Math.exp(-8 * delta);
        camera.position.lerp(goalPositionRef.current, alpha);
        controlsRef.current.target.lerp(goalTargetRef.current, alpha);
        controlsRef.current.update();

        const positionSettled = camera.position.distanceTo(goalPositionRef.current) < 0.015;
        const targetSettled = controlsRef.current.target.distanceTo(goalTargetRef.current) < 0.015;

        if (positionSettled && targetSettled) {
            camera.position.copy(goalPositionRef.current);
            controlsRef.current.target.copy(goalTargetRef.current);
            controlsRef.current.update();
            goalPositionRef.current = null;
            goalTargetRef.current = null;
        }
    });

    const cancelTransition = () => {
        hasUserInteractedRef.current = true;
        goalPositionRef.current = null;
        goalTargetRef.current = null;
    };

    return (
        <OrbitControls
            ref={controlsRef}
            makeDefault
            target={[initialPose.target.x, initialPose.target.y, initialPose.target.z]}
            enableDamping
            dampingFactor={0.08}
            enablePan={false}
            rotateSpeed={0.85}
            zoomSpeed={0.9}
            minDistance={initialPose.minDistance}
            maxDistance={initialPose.maxDistance}
            minPolarAngle={0.08}
            maxPolarAngle={Math.PI / 2 - 0.04}
            onStart={cancelTransition}
        />
    );
}
