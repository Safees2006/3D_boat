import { CAMERA_VIEW_PRESETS } from '@/config/fishing-boat-config';
import { type CameraCommand, type CameraViewPreset } from '@/types/configurator';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { type ComponentRef, useEffect, useRef } from 'react';
import * as THREE from 'three';

interface CameraRigProps {
    command: CameraCommand | null;
    initialPreset?: CameraViewPreset;
}

const MIN_DISTANCE = 2.8;
const MAX_DISTANCE = 18;

function getResponsivePresetPose(presetKey: CameraViewPreset, width: number, height: number) {
    const preset = CAMERA_VIEW_PRESETS[presetKey];
    const target = new THREE.Vector3(...preset.target);
    const offset = new THREE.Vector3(...preset.position).sub(target);
    const aspect = height > 0 ? width / height : 1.5;
    const fitScale = aspect < 1.38 ? THREE.MathUtils.clamp(1.38 / Math.max(aspect, 0.52), 1.0, 2.25) : 1.0;
    offset.multiplyScalar(fitScale);
    return {
        position: target.clone().add(offset),
        target,
    };
}

export function CameraRig({ command, initialPreset = 'perspective' }: CameraRigProps) {
    const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
    const { camera, size } = useThree();

    const goalPositionRef = useRef<THREE.Vector3 | null>(null);
    const goalTargetRef = useRef<THREE.Vector3 | null>(null);
    const activePresetRef = useRef<CameraViewPreset>(initialPreset);
    const hasUserInteractedRef = useRef(false);

    useEffect(() => {
        if (hasUserInteractedRef.current || !controlsRef.current || goalPositionRef.current) {
            return;
        }
        const pose = getResponsivePresetPose(activePresetRef.current, size.width, size.height);
        console.info(
            '[CameraRig] Init/Resize pose ' +
                JSON.stringify({
                    preset: activePresetRef.current,
                    w: Math.round(size.width),
                    h: Math.round(size.height),
                    aspect: Number((size.height > 0 ? size.width / size.height : 0).toFixed(2)),
                    pos: pose.position.toArray().map((n) => Number(n.toFixed(2))),
                }),
        );
        camera.position.copy(pose.position);
        controlsRef.current.target.copy(pose.target);
        controlsRef.current.update();
    }, [camera, size.height, size.width]);

    useEffect(() => {
        if (!command || !controlsRef.current) {
            return;
        }

        if (command.type === 'view') {
            activePresetRef.current = command.preset;
            hasUserInteractedRef.current = false;
            const pose = getResponsivePresetPose(command.preset, size.width, size.height);
            goalPositionRef.current = pose.position;
            goalTargetRef.current = pose.target;
            return;
        }

        if (command.type === 'zoom') {
            hasUserInteractedRef.current = true;
            const currentTarget = controlsRef.current.target.clone();
            const offset = camera.position.clone().sub(currentTarget);
            const currentDistance = offset.length();
            const nextDistance = THREE.MathUtils.clamp(currentDistance * command.factor, MIN_DISTANCE, MAX_DISTANCE);

            if (currentDistance > 0.0001) {
                offset.setLength(nextDistance);
            }

            goalPositionRef.current = currentTarget.clone().add(offset);
            goalTargetRef.current = currentTarget;
        }
    }, [camera, command, size.height, size.width]);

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
            target={CAMERA_VIEW_PRESETS[initialPreset].target}
            enableDamping
            dampingFactor={0.08}
            enablePan={false}
            rotateSpeed={0.85}
            zoomSpeed={0.9}
            minDistance={MIN_DISTANCE}
            maxDistance={MAX_DISTANCE}
            minPolarAngle={0.08}
            maxPolarAngle={Math.PI / 2 - 0.04}
            onStart={cancelTransition}
        />
    );
}
