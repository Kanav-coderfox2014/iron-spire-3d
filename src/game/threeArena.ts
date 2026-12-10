import * as THREE from 'three';
import { STRATA } from './catalog';
import { generateArenaLayout } from './rules';
import { getFloorMetalTexture, getMetalBumpTexture } from './threeTextures';
import { ArenaLayout } from './types';

export interface ArenaPortalMesh {
  id: string;
  ringOuter: THREE.Mesh;
  ringInner: THREE.Mesh;
  x: number;
  y: number;
  z: number;
}

export interface ArenaOrbMesh {
  id: string;
  group: THREE.Group;
  core: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  active: boolean;
}

export interface ArenaHazardVisual {
  group: THREE.Group;
  ring: THREE.Mesh;
  type: string;
  x: number;
  y: number;
  z: number;
}

export interface BuiltArenaScene {
  group: THREE.Group;
  layout: ArenaLayout;
  collidableMeshes: THREE.Object3D[];
  portals: ArenaPortalMesh[];
  orbs: ArenaOrbMesh[];
  hazards: ArenaHazardVisual[];
  update: (time: number, dt: number) => void;
  dispose: () => void;
}

export function buildArena3D(stratumId: number, maxAniso: number): BuiltArenaScene {
  const stratum = STRATA.find((s) => s.id === stratumId) ?? STRATA[0];
  const layout = generateArenaLayout(stratumId);
  const group = new THREE.Group();
  const collidableMeshes: THREE.Object3D[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const floorTex = getFloorMetalTexture(maxAniso);
  const bumpTex = getMetalBumpTexture(maxAniso);

  const deckMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: floorTex,
      bumpMap: bumpTex,
      bumpScale: 0.04,
      roughness: 0.56,
      metalness: 0.55,
    }),
  );

  const catwalkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2A3242',
      bumpMap: bumpTex,
      bumpScale: 0.03,
      roughness: 0.42,
      metalness: 0.72,
    }),
  );

  const trimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: stratum.accentHex,
      emissive: stratum.accentHex,
      emissiveIntensity: 1.35,
      roughness: 0.2,
      metalness: 0.35,
    }),
  );

  const darkSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1E2433',
      roughness: 0.58,
      metalness: 0.52,
    }),
  );

  // Abyssal Molten Slag Forge Chasm far below the arena (warm vibrant glow)
  const moltenGeo = trackGeo(new THREE.CircleGeometry(210, 48));
  const moltenMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2A120A',
      emissive: stratum.id >= 36 ? '#0E4C75' : '#C2410C',
      emissiveIntensity: 0.95,
      roughness: 0.78,
      metalness: 0.1,
    }),
  );
  const moltenFloor = new THREE.Mesh(moltenGeo, moltenMat);
  moltenFloor.rotation.x = -Math.PI / 2;
  moltenFloor.position.y = -9.5;
  group.add(moltenFloor);

  // Crucible Center Octagonal Emblem Ring + Inner Tactical Ring
  const centerRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(8.5, 9.25, 8)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: stratum.accentHex,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    ),
  );
  centerRing.rotation.x = -Math.PI / 2;
  centerRing.position.y = 0.03;
  group.add(centerRing);

  const innerRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(3.6, 3.9, 24)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: '#38BDF8',
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    ),
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.035;
  group.add(innerRing);

  // Build platforms, structural supports, and edge trim
  const pillarGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.36, 1, 8));
  for (const plat of layout.platforms) {
    const platGeo = trackGeo(new THREE.BoxGeometry(plat.width, plat.thickness, plat.depth));
    const mesh = new THREE.Mesh(platGeo, plat.passThrough ? catwalkMat : deckMat);
    mesh.position.set(plat.x, plat.y - plat.thickness / 2, plat.z);
    mesh.receiveShadow = true;
    mesh.castShadow = plat.passThrough;
    group.add(mesh);
    collidableMeshes.push(mesh);

    // Subtle emissive rim strip along platform perimeter
    const rimMesh = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(plat.width + 0.14, 0.09, plat.depth + 0.14)),
      trimMat,
    );
    rimMesh.position.set(plat.x, plat.y - 0.12, plat.z);
    group.add(rimMesh);

    // Structural support struts for elevated platforms
    if (plat.y > 0.2) {
      const corners = [
        [plat.x - plat.width * 0.42, plat.z - plat.depth * 0.42],
        [plat.x + plat.width * 0.42, plat.z + plat.depth * 0.42],
      ];
      for (const [cx, cz] of corners) {
        const strut = new THREE.Mesh(pillarGeo, darkSteelMat);
        strut.scale.set(1, plat.y, 1);
        strut.position.set(cx, plat.y / 2 - 0.25, cz);
        group.add(strut);
      }
    }
  }

  // Tactical Forge Pylons / Barricades around the Crucible for spatial depth & cover
  const pylonGeo = trackGeo(new THREE.BoxGeometry(2.2, 1.8, 1.1));
  const pylonCapGeo = trackGeo(new THREE.BoxGeometry(2.35, 0.14, 1.25));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const dist = i % 2 === 0 ? 15.5 : 27.5;
    const px = Math.cos(a) * dist;
    const pz = Math.sin(a) * dist;
    const pylon = new THREE.Mesh(pylonGeo, darkSteelMat);
    pylon.position.set(px, 0.9, pz);
    pylon.rotation.y = -a + Math.PI / 2;
    pylon.castShadow = true;
    pylon.receiveShadow = true;
    const cap = new THREE.Mesh(pylonCapGeo, trimMat);
    cap.position.set(px, 1.84, pz);
    cap.rotation.y = -a + Math.PI / 2;
    group.add(pylon, cap);
    collidableMeshes.push(pylon);
  }

  // Towering Spire Megastructures surrounding the Coliseum chasm (natural industrial horizon)
  const spireColGeo = trackGeo(new THREE.BoxGeometry(5.5, 58, 5.5));
  const spireBandGeo = trackGeo(new THREE.BoxGeometry(6.1, 0.8, 6.1));
  const spireCount = 16;
  for (let i = 0; i < spireCount; i++) {
    const angle = (i / spireCount) * Math.PI * 2;
    const dist = 68 + (i % 2) * 14;
    const px = Math.cos(angle) * dist;
    const pz = Math.sin(angle) * dist;

    const tower = new THREE.Mesh(spireColGeo, darkSteelMat);
    tower.position.set(px, 16, pz);
    tower.rotation.y = angle;
    group.add(tower);
    collidableMeshes.push(tower);

    const band = new THREE.Mesh(spireBandGeo, trimMat);
    band.position.set(px, 6 + (i % 4) * 5.5, pz);
    band.rotation.y = angle;
    group.add(band);

    const upperBand = new THREE.Mesh(spireBandGeo, trimMat);
    upperBand.position.set(px, 18 + (i % 3) * 4.5, pz);
    upperBand.rotation.y = angle;
    group.add(upperBand);
  }

  // 4 Glowing Corner Forge Braziers with energy flames & dynamic light feel
  const brazierMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: stratum.accentHex,
      emissive: stratum.accentHex,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.2,
    }),
  );
  const brazierCoords = [
    [-25, -25],
    [25, -25],
    [-25, 25],
    [25, 25],
  ];
  for (const [bx, bz] of brazierCoords) {
    const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.95, 1.25, 0.7, 8)), darkSteelMat);
    base.position.set(bx, 0.35, bz);
    const flame = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.65, 0)), brazierMat);
    flame.position.set(bx, 1.35, bz);
    flame.scale.set(0.8, 1.5, 0.8);
    group.add(base, flame);
    collidableMeshes.push(base);
  }

  // Ambient Drifting Forge Embers around the chasm perimeter
  const emberCount = 48;
  const emberGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));
  const emberInst = new THREE.InstancedMesh(emberGeo, brazierMat, emberCount);
  const emberSeeds = Array.from({ length: emberCount }, (_, i) => ({
    angle: (i / emberCount) * Math.PI * 2,
    radius: 34 + (i % 7) * 4.5,
    speed: 1.4 + (i % 5) * 0.45,
    phase: i * 1.37,
  }));
  emberInst.frustumCulled = false;
  group.add(emberInst);

  // Perimeter safety guard stanchions along cardinal bastions (low industrial bollards)
  const bollardGeo = trackGeo(new THREE.BoxGeometry(0.6, 1.3, 0.6));
  const bollardCount = 24;
  const bollardInst = new THREE.InstancedMesh(bollardGeo, darkSteelMat, bollardCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < bollardCount; i++) {
    const a = (i / bollardCount) * Math.PI * 2;
    dummy.position.set(Math.cos(a) * 50, 0.65, Math.sin(a) * 50);
    dummy.rotation.set(0, -a, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    bollardInst.setMatrixAt(i, dummy.matrix);
  }
  bollardInst.computeBoundingSphere();
  group.add(bollardInst);

  // Paired Glowing Warp Portals
  const portals: ArenaPortalMesh[] = [];
  for (const p of layout.portals) {
    const pGroup = new THREE.Group();
    pGroup.position.set(p.x, p.y, p.z);

    const basePad = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(1.7, 2.0, 0.25, 16)),
      darkSteelMat,
    );
    basePad.position.y = 0.12;
    pGroup.add(basePad);

    const portalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: p.color,
        emissive: p.color,
        emissiveIntensity: 1.8,
        roughness: 0.15,
        metalness: 0.2,
      }),
    );

    const ringOuter = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.35, 0.11, 10, 28)),
      portalMat,
    );
    ringOuter.position.y = 1.65;
    pGroup.add(ringOuter);

    const ringInner = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.92, 0.06, 8, 22)),
      portalMat,
    );
    ringInner.position.y = 1.65;
    pGroup.add(ringInner);

    const coreBeam = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.7, 0.7, 2.8, 12)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: p.color,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
        }),
      ),
    );
    coreBeam.position.y = 1.5;
    pGroup.add(coreBeam);

    group.add(pGroup);
    portals.push({ id: p.id, ringOuter, ringInner, x: p.x, y: p.y, z: p.z });
  }

  // Repair Orb Pickups (+22 HP)
  const orbs: ArenaOrbMesh[] = [];
  const orbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#10B981',
      emissive: '#10B981',
      emissiveIntensity: 1.9,
      roughness: 0.12,
      metalness: 0.25,
    }),
  );
  layout.orbSpawns.forEach((o, idx) => {
    const oGroup = new THREE.Group();
    oGroup.position.set(o.x, o.y + 1.15, o.z);
    const core = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.45, 0)), orbMat);
    const halo = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.68, 0.045, 8, 20)),
      orbMat,
    );
    halo.rotation.x = Math.PI / 2;
    oGroup.add(core, halo);
    group.add(oGroup);
    orbs.push({
      id: `orb_${idx}`,
      group: oGroup,
      core,
      x: o.x,
      y: o.y + 1.15,
      z: o.z,
      active: true,
    });
  });

  // Stratum Hazard Emitters
  const hazards: ArenaHazardVisual[] = [];
  for (const hz of layout.hazards) {
    const hzGroup = new THREE.Group();
    hzGroup.position.set(hz.x, hz.y + 0.04, hz.z);
    const hzColor =
      hz.type === 'neon_ice'
        ? '#38BDF8'
        : hz.type === 'low_gravity'
        ? '#A855F7'
        : hz.type === 'apex_shock'
        ? '#10B981'
        : '#EF4444';
    const hzMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: hzColor,
        transparent: true,
        opacity: 0.42,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    const ring = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(hz.radius - 0.35, hz.radius, 28)),
      hzMat,
    );
    ring.rotation.x = -Math.PI / 2;
    const emitter = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.55, 0.85, 0.32, 12)),
      darkSteelMat,
    );
    emitter.position.y = 0.16;
    hzGroup.add(ring, emitter);
    group.add(hzGroup);
    hazards.push({ group: hzGroup, ring, type: hz.type, x: hz.x, y: hz.y, z: hz.z });
  }

  return {
    group,
    layout,
    collidableMeshes,
    portals,
    orbs,
    hazards,
    update(time: number) {
      for (const p of portals) {
        p.ringOuter.rotation.y = time * 1.1;
        p.ringInner.rotation.z = -time * 1.7;
      }
      for (const o of orbs) {
        o.group.visible = o.active;
        if (o.active) {
          o.core.rotation.y = time * 2.2;
          o.core.position.y = Math.sin(time * 3.1) * 0.18;
        }
      }
      for (const h of hazards) {
        h.ring.rotation.z = time * 0.9;
      }
      for (let i = 0; i < emberCount; i++) {
        const es = emberSeeds[i];
        const y = ((time * es.speed + es.phase) % 18) - 4;
        const drift = Math.sin(time * 1.2 + es.phase) * 1.5;
        dummy.position.set(
          Math.cos(es.angle) * es.radius + drift,
          y,
          Math.sin(es.angle) * es.radius + drift,
        );
        dummy.rotation.set(time + es.phase, time * 0.8, 0);
        const sc = 0.7 + Math.sin(time * 3 + es.phase) * 0.35;
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        emberInst.setMatrixAt(i, dummy.matrix);
      }
      emberInst.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
