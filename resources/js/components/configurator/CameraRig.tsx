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
const MAX_DISTANCE = 12;

export function CameraRig({ command, initialPreset = 'perspective' }: CameraRigProps) {
    const controlsRef = useRef<ComponentRef<typeof OrbitControls> | null>(null);
    const { camera } = useThree();

    const goalPositionRef = useRef<THREE.Vector3 | null>(null);
    const goalTargetRef = useRef<THREE.Vector3 | null>(null);

    useEffect(() => {
        if (!command || !controlsRef.current) {
            return;
        }

        if (command.type === 'view') {
            const preset = CAMERA_VIEW_PRESETS[command.preset];
            goalPositionRef.current = new THREE.Vector3(...preset.position);
            goalTargetRef.current = new THREE.Vector3(...preset.target);
            return;
        }

        if (command.type === 'zoom') {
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
    }, [camera, command]);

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
