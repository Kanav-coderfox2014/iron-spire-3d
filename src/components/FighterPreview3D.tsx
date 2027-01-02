import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { FighterLoadout } from '../game/types';
import { animateFighterRig, buildFighterRig3D, FighterRig3D } from '../game/threeFighter';
import { createSafeWebGLRenderer, detectSoftwareGl } from '../game/webglSupport';
import { FighterAvatar } from './FighterAvatar';

export type PreviewViewPreset = 'full' | 'feet' | 'back' | 'head';

interface FighterPreview3DProps {
  loadout: FighterLoadout;
  width?: number;
  height?: number;
  interactive?: boolean;
  pose?: 'idle' | 'emote' | 'pickaxe' | 'glider';
  viewPreset?: PreviewViewPreset;
  autoRotate?: boolean;
  className?: string;
}

export const FighterPreview3D: React.FC<FighterPreview3DProps> = ({
  loadout,
  width = 240,
  height = 290,
  interactive = true,
  pose = 'idle',
  viewPreset = 'full',
  autoRotate = true,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<FighterRig3D | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const yawRef = useRef(
    viewPreset === 'back' ? Math.PI + 0.18 : viewPreset === 'feet' ? 0.42 : 0.2,
  );
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);
  const poseRef = useRef(pose);
  const viewPresetRef = useRef<PreviewViewPreset>(viewPreset);
  const autoRotateRef = useRef(autoRotate);
  const emoteIdRef = useRef(loadout.emoteId);
  const [fallbackActive, setFallbackActive] = useState(false);

  poseRef.current = pose;
  autoRotateRef.current = autoRotate;
  if (viewPresetRef.current !== viewPreset) {
    viewPresetRef.current = viewPreset;
    if (viewPreset === 'back') yawRef.current = Math.PI + 0.18;
    else if (viewPreset === 'feet') yawRef.current = 0.42;
    else yawRef.current = 0.18;
  }
  emoteIdRef.current = loadout.emoteId;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = createSafeWebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
    });
    if (!renderer) {
      setFallbackActive(true);
      return;
    }

    setFallbackActive(false);
    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 40);
    camera.position.set(0, 1.38, 4.25);
    camera.lookAt(0, 0.96, 0);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    scene.environmentIntensity = 0.72;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight('#E0F2FE', '#1D4ED8', 1.25);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#FFFBEB', 2.2);
    key.position.set(2.5, 4.2, 3.5);
    scene.add(key);
    const rim = new THREE.DirectionalLight('#38BDF8', 1.1);
    rim.position.set(-2.5, 2.8, -2.5);
    scene.add(rim);

    // Bright Fortnite Locker pedestal
    const pedGeo = new THREE.CylinderGeometry(0.95, 1.08, 0.12, 32);
    const pedMat = new THREE.MeshStandardMaterial({
      color: '#1E3A8A',
      emissive: '#2563EB',
      emissiveIntensity: 0.35,
      metalness: 0.4,
      roughness: 0.4,
    });
    const ped = new THREE.Mesh(pedGeo, pedMat);
    ped.position.y = -0.06;
    scene.add(ped);

    const ringGeo = new THREE.RingGeometry(0.84, 0.94, 32);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#38BDF8', side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    scene.add(ring);

    const rig = buildFighterRig3D(loadout);
    rig.setActiveTool(poseRef.current === 'pickaxe' ? 'pickaxe' : 'heal');
    rig.gliderGroup.visible = poseRef.current === 'glider';
    rigRef.current = rig;
    scene.add(rig.root);

    let frameId = 0;
    let timerId = 0;
    let disposed = false;
    const start = performance.now();
    let prevNow = start;

    const renderTick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevNow) / 1000));
      prevNow = now;
      const t = (now - start) / 1000;
      const activeRig = rigRef.current;
      const camGoalPos = new THREE.Vector3(0, 1.38, 4.25);
      const camGoalLook = new THREE.Vector3(0, 0.96, 0);
      const vp = viewPresetRef.current;
      if (vp === 'feet') {
        camGoalPos.set(0.35, 0.56, 2.05);
        camGoalLook.set(0, 0.24, 0);
      } else if (vp === 'back') {
        camGoalPos.set(0, 1.48, 3.0);
        camGoalLook.set(0, 1.15, 0);
      } else if (vp === 'head') {
        camGoalPos.set(0, 1.66, 2.2);
        camGoalLook.set(0, 1.48, 0);
      }
      camera.position.lerp(camGoalPos, 1 - Math.exp(-8 * dt));
      camera.lookAt(camGoalLook);

      if (activeRig) {
        if (!draggingRef.current && autoRotateRef.current && vp !== 'back') {
          yawRef.current += (vp === 'feet' ? 0.52 : 0.34) * dt;
        }
        activeRig.root.rotation.y = yawRef.current;
        const p = poseRef.current;
        if (p === 'emote') {
          animateFighterRig(activeRig, 'emote', t, 0, 0, 0, emoteIdRef.current, dt);
        } else if (p === 'pickaxe') {
          animateFighterRig(activeRig, 'pickaxe', t, 0, 0.45, 0, emoteIdRef.current, dt);
        } else if (p === 'glider') {
          animateFighterRig(activeRig, 'glider', t, 0, 0, 0, emoteIdRef.current, dt);
        } else {
          animateFighterRig(activeRig, 'idle', t, 0, 0, 0, emoteIdRef.current, dt);
        }
      }
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (gl && !gl.isContextLost() && gl.fenceSync) {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (sync) {
            gl.flush();
            const poll = () => {
              if (disposed) {
                gl.deleteSync(sync);
                return;
              }
              const s = gl.clientWaitSync(sync, 0, 0);
              if (s === gl.WAIT_FAILED || s === gl.ALREADY_SIGNALED || s === gl.CONDITION_SATISFIED) {
                gl.deleteSync(sync);
                frameId = requestAnimationFrame(renderTick);
              } else {
                timerId = window.setTimeout(poll, 0);
              }
            };
            timerId = window.setTimeout(poll, 0);
            return;
          }
        }
      }
      frameId = requestAnimationFrame(renderTick);
    };

    frameId = requestAnimationFrame(renderTick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        rigRef.current.dispose();
        rigRef.current = null;
      }
      pedGeo.dispose();
      pedMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      envTex.dispose();
      renderer.dispose();
    };
  }, [width, height]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current.dispose();
    }
    const nextRig = buildFighterRig3D(loadout);
    nextRig.setActiveTool(pose === 'pickaxe' ? 'pickaxe' : 'heal');
    nextRig.gliderGroup.visible = pose === 'glider';
    rigRef.current = nextRig;
    scene.add(nextRig.root);
  }, [loadout, pose]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (!interactive) return;
    draggingRef.current = true;
    lastXRef.current = e.clientX;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!interactive || !draggingRef.current) return;
    const dx = e.clientX - lastXRef.current;
    lastXRef.current = e.clientX;
    yawRef.current += dx * 0.015;
  };
  const onPointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={onPointerUp}
      style={{ width, height }}
      className={`relative select-none flex items-center justify-center ${interactive ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
      title={interactive ? 'Drag to rotate Outfit' : undefined}
    >
      {fallbackActive && (
        <div className="flex flex-col items-center justify-center w-full h-full rounded-xl bg-gradient-to-b from-[#173A8B]/60 to-[#091538]/90 border border-sky-400/25">
          <FighterAvatar loadout={loadout} size={Math.round(Math.min(width, height) * 0.56)} />
        </div>
      )}
    </div>
  );
};
