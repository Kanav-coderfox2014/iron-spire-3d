import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { animateFighterRig, buildFighterRig3D, FighterPose, FighterRig3D } from '../game/threeFighter';
import { FighterLoadout } from '../game/types';

interface FighterPreview3DProps {
  loadout: FighterLoadout;
  view?: 'side' | 'front' | 'back';
  pose?: FighterPose;
  shattered?: boolean;
  height?: number;
  className?: string;
}

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const FighterPreview3D: React.FC<FighterPreview3DProps> = ({
  loadout,
  view = 'front',
  pose = 'idle',
  shattered = false,
  height = 300,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ loadout, view, pose, shattered });
  stateRef.current = { loadout, view, pose, shattered };

  const rigApiRef = useRef<{
    rebuildRig: () => void;
    updateCameraView: () => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const w = container.clientWidth || 320;
    const h = container.clientHeight || height;

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.28;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(37, w / h, 0.1, 40);
    camera.position.set(0.4, 1.35, 3.6);
    camera.lookAt(0, 1.05, 0);

    const hemi = new THREE.HemisphereLight('#BAE6FD', '#7C2D12', 1.25);
    scene.add(hemi);
    const key = new THREE.DirectionalLight('#FFF3E0', 2.25);
    key.position.set(2.5, 4.5, 3.8);
    scene.add(key);
    const fill = new THREE.DirectionalLight('#FDE68A', 0.85);
    fill.position.set(-2.5, 1.6, 2.8);
    scene.add(fill);
    const rim = new THREE.DirectionalLight('#38BDF8', 1.25);
    rim.position.set(-2.5, 2.5, -3);
    scene.add(rim);

    // Sleek cyber-forge turntable pedestal
    const pedestalGeo = new THREE.CylinderGeometry(1.05, 1.18, 0.14, 24);
    const pedestalMat = new THREE.MeshStandardMaterial({
      color: '#19202B',
      roughness: 0.35,
      metalness: 0.78,
    });
    const pedestal = new THREE.Mesh(pedestalGeo, pedestalMat);
    pedestal.position.y = -0.07;
    scene.add(pedestal);

    const ringGeo = new THREE.RingGeometry(0.95, 1.04, 32);
    const ringMat = new THREE.MeshBasicMaterial({
      color: '#F59E0B',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.65,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.005;
    scene.add(ring);

    let activeRig: FighterRig3D | null = null;
    const rebuildRig = () => {
      if (activeRig) {
        scene.remove(activeRig.root);
        activeRig.dispose();
      }
      activeRig = buildFighterRig3D(stateRef.current.loadout);
      activeRig.setArmorBroken(stateRef.current.shattered);
      scene.add(activeRig.root);
    };

    const updateCameraView = () => {
      const v = stateRef.current.view;
      if (v === 'side') {
        camera.position.set(3.55, 1.28, 0.35);
      } else if (v === 'back') {
        camera.position.set(0.35, 1.32, -3.55);
      } else {
        camera.position.set(0.45, 1.32, 3.55);
      }
      camera.lookAt(0, 1.05, 0);
    };

    rigApiRef.current = { rebuildRig, updateCameraView };
    rebuildRig();
    updateCameraView();

    let destroyed = false;
    let frameId = 0;
    let t = 0;
    let last = performance.now();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (destroyed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 90);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (destroyed) return;
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;

      if (activeRig) {
        const p = stateRef.current.pose;
        const progress =
          p === 'light' || p === 'heavy'
            ? 0.22 + 0.56 * (0.5 - 0.5 * Math.cos(t * 3.4))
            : 0;
        animateFighterRig(activeRig, p, t, t * 5.2, progress, Math.floor(t * 0.8) % 2);
        activeRig.setArmorBroken(stateRef.current.shattered);
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    const ro = new ResizeObserver(() => {
      if (!container || destroyed) return;
      const nw = container.clientWidth || 320;
      const nh = container.clientHeight || height;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    });
    ro.observe(container);

    return () => {
      destroyed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      if (activeRig) activeRig.dispose();
      pedestalGeo.dispose();
      pedestalMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
    };
  }, [height]);

  useEffect(() => {
    rigApiRef.current?.rebuildRig();
  }, [loadout]);

  useEffect(() => {
    rigApiRef.current?.updateCameraView();
  }, [view]);

  return (
    <div
      ref={mountRef}
      style={{ height }}
      className={`w-full relative rounded-lg overflow-hidden bg-gradient-to-b from-[#131822] to-[#0B0D11] border border-white/10 ${className}`}
      data-testid="fighter-preview-3d"
    />
  );
};
