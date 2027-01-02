import * as THREE from 'three';
import { RARITY_COLORS } from './catalog';
import { generateArenaLayout, getGunDef, getTerrainHeightAt } from './rules';
import {
  getAsphaltRoadTexture,
  getBuildingWallTexture,
  getBuildMaterialTexture,
  getCitadelStoneTexture,
  getClockFaceTexture,
  getCobblestoneTexture,
  getFloorMetalTexture,
  getFoliageTexture,
  getGrassTerrainTexture,
  getLobbyPedestalTexture,
  getMetalBumpTexture,
  getRoofShingleTexture,
  getStormWallTexture,
  getTreeBarkTexture,
  getWoodenPorchTexture,
} from './threeTextures';
import { ArenaLayout, BuildShape, BuiltWallSegment, HarvestNode, LootKind, LootSpawn, MapBiome, RarityTier } from './types';

export interface ArenaLootVisual {
  id: string;
  kind: LootKind;
  group: THREE.Group;
  spinGroup: THREE.Group;
  beacon: THREE.Mesh;
  x: number;
  y: number;
  z: number;
  active: boolean;
}

export interface ArenaChestVisual {
  id: string;
  rare: boolean;
  group: THREE.Group;
  lidGroup: THREE.Group;
  beacon: THREE.Mesh;
  active: boolean;
}

export interface ArenaHarvestVisual {
  id: string;
  group: THREE.Group;
  weakRing: THREE.Mesh;
  baseY: number;
}

export interface WorldLlamaSpawn {
  id: string;
  x: number;
  y: number;
  z: number;
}

export interface WorldSlurpBarrelSpawn {
  id: string;
  x: number;
  y: number;
  z: number;
}

export interface BuiltArenaScene {
  group: THREE.Group;
  layout: ArenaLayout;
  collidableMeshes: THREE.Object3D[];
  lootVisuals: ArenaLootVisual[];
  llamas: WorldLlamaSpawn[];
  slurpBarrels: WorldSlurpBarrelSpawn[];
  setLaserState: (radius: number, centerX: number, centerZ: number, time: number) => void;
  setStormVisible: (visible: boolean) => void;
  setLobbyMode: (active: boolean) => void;
  setBusPose: (pose: { x: number; y: number; z: number; yaw: number } | null, time?: number) => void;
  setBlueprintPreview: (
    preview: {
      x: number;
      y: number;
      z: number;
      yaw: number;
      width: number;
      height: number;
      depth: number;
      shape: BuildShape;
    } | null,
  ) => void;
  syncBuiltWalls: (walls: BuiltWallSegment[]) => void;
  syncLootActive: (activeIds: Set<string>, extraSpawns?: LootSpawn[]) => void;
  syncChestsActive: (activeIds: Set<string>) => void;
  syncHarvestNodes: (nodes: HarvestNode[], highlightId?: string | null) => void;
  syncLlamas: (activeIds: Set<string>) => void;
  syncSlurpBarrels: (activeIds: Set<string>) => void;
  updateBushOverlap: (activeBushId: string | null) => void;
  update: (time: number, dt: number) => void;
  dispose: () => void;
}

function getLootAccent(kind: LootKind, gunId?: string, rarity?: RarityTier): string {
  if (rarity && RARITY_COLORS[rarity]) return RARITY_COLORS[rarity].hex;
  if (kind === 'gun') return getGunDef(gunId).color;
  switch (kind) {
    case 'ammo':
      return '#F59E0B';
    case 'grappler':
      return '#A855F7';
    case 'bunker':
      return '#38BDF8';
    case 'mini_shield':
    case 'big_shield':
      return '#3B82F6';
    case 'chug_splash':
      return '#06B6D4';
    case 'medkit':
    case 'bandage':
      return '#EF4444';
    case 'heal_rock':
      return '#10B981';
    case 'build_pack':
      return '#FBBF24';
    default:
      return '#F59E0B';
  }
}

function createLootProp(
  spawn: LootSpawn,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  trackMat: <T extends THREE.Material>(m: T) => T,
): { group: THREE.Group; spinGroup: THREE.Group; beacon: THREE.Mesh } {
  const accent = getLootAccent(spawn.kind, spawn.gunId, spawn.rarity);
  const group = new THREE.Group();
  group.position.set(spawn.x, spawn.y, spawn.z);

  const spinGroup = new THREE.Group();
  spinGroup.position.y = 0.65;
  group.add(spinGroup);

  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: accent,
      emissive: accent,
      emissiveIntensity: 0.9,
      roughness: 0.28,
      metalness: 0.45,
    }),
  );
  const darkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1E293B',
      roughness: 0.48,
      metalness: 0.65,
    }),
  );

  if (spawn.kind === 'gun') {
    const gunId = spawn.gunId ?? 'pulse_carbine';
    const isPistol = gunId === 'rust_pistol';
    const isSmg = gunId === 'viper_smg' || gunId === 'compact_smg';
    const isCompact = gunId === 'compact_smg';
    const isShotgun = gunId === 'foundry_shotgun';
    const isSniper = gunId === 'marksman_rifle' || gunId === 'apex_railgun';
    const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.72 }));

    const bodyLen = isPistol ? 0.34 : isSmg ? 0.52 : isShotgun ? 0.68 : isSniper ? 0.88 : 0.7;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.14, bodyLen)), darkMat);
    const barrelLen = isPistol ? 0.2 : isSmg ? 0.26 : isShotgun ? 0.48 : isSniper ? 0.72 : 0.46;
    const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.034, barrelLen, 8)), accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, bodyLen * 0.5 + barrelLen * 0.35);
    const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.2, 0.1)), darkMat);
    grip.position.set(0, -0.12, -bodyLen * 0.22);
    grip.rotation.x = 0.24;
    spinGroup.add(body, barrel, grip);

    if (!isPistol && !isCompact) {
      const stock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.16, 0.32)), isShotgun ? woodMat : darkMat);
      stock.position.set(0, -0.02, -bodyLen * 0.5 - 0.14);
      spinGroup.add(stock);
    }
    if (isShotgun) {
      const pump = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.28, 10)), woodMat);
      pump.rotation.x = Math.PI / 2;
      pump.position.set(0, -0.04, 0.34);
      spinGroup.add(pump);
    } else if (isCompact) {
      const topMag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.095, 0.055, 0.38)), accentMat);
      topMag.position.set(0, 0.1, 0.05);
      spinGroup.add(topMag);
    } else if (!isPistol) {
      const mag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.075, 0.22, 0.09)), accentMat);
      mag.position.set(0, -0.12, 0.12);
      mag.rotation.x = -0.22;
      spinGroup.add(mag);
    }
    if (isSniper) {
      const scope = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.042, 0.38, 10)), accentMat);
      scope.rotation.x = Math.PI / 2;
      scope.position.set(0, 0.14, 0.04);
      spinGroup.add(scope);
    }
  } else if (spawn.kind === 'mini_shield' || spawn.kind === 'big_shield' || spawn.kind === 'chug_splash') {
    const isBig = spawn.kind === 'big_shield';
    const flask = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isBig ? 0.24 : 0.16, isBig ? 0.27 : 0.18, isBig ? 0.56 : 0.4, 12)),
      accentMat,
    );
    const cap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.09, 0.1, 0.12, 10)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.4 })),
    );
    cap.position.y = isBig ? 0.32 : 0.24;
    spinGroup.add(flask, cap);
  } else if (spawn.kind === 'medkit') {
    const box = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.56, 0.38, 0.24)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.4 })),
    );
    const crossA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.08, 0.26)), accentMat);
    const crossB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.24, 0.26)), accentMat);
    spinGroup.add(box, crossA, crossB);
  } else if (spawn.kind === 'ammo') {
    // Distinct olive-green military Ammo Crate with gold cartridges & yellow latch straps
    const oliveMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3F6212', roughness: 0.65, metalness: 0.22 }));
    const brassMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FACC15', emissive: '#D97706', emissiveIntensity: 0.38, roughness: 0.25, metalness: 0.85 }));
    const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.62, 0.34, 0.36)), oliveMat);
    const lid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.66, 0.08, 0.4)), oliveMat);
    lid.position.y = 0.18;
    const strapL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.44, 0.41)), brassMat);
    strapL.position.x = -0.18;
    const strapR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.44, 0.41)), brassMat);
    strapR.position.x = 0.18;
    const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.04, 0.05)), darkMat);
    handle.position.y = 0.26;
    const bulletA = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.18, 6)), brassMat);
    bulletA.position.set(-0.08, 0.25, 0.22);
    const bulletB = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.18, 6)), brassMat);
    bulletB.position.set(0.0, 0.25, 0.22);
    const bulletC = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.026, 0.026, 0.18, 6)), brassMat);
    bulletC.position.set(0.08, 0.25, 0.22);
    spinGroup.add(crate, lid, strapL, strapR, handle, bulletA, bulletB, bulletC);
  } else if (spawn.kind === 'grappler') {
    const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.22, 0.5)), darkMat);
    const claw = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.18, 0.38, 4)), accentMat);
    claw.rotation.x = Math.PI / 2;
    claw.position.z = 0.38;
    spinGroup.add(handle, claw);
  } else if (spawn.kind === 'bunker') {
    const core = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.44, 0.58)), darkMat);
    const band = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.64, 0.12, 0.64)), accentMat);
    spinGroup.add(core, band);
  } else if (spawn.kind === 'bandage') {
    const roll = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 12)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.6, metalness: 0.05 })),
    );
    roll.rotation.z = Math.PI / 2;
    const crossA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.08, 0.06)), accentMat);
    crossA.position.y = 0.22;
    const crossB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.08, 0.26)), accentMat);
    crossB.position.y = 0.22;
    spinGroup.add(roll, crossA, crossB);
  } else if (spawn.kind === 'heal_rock') {
    const crystal = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.32, 0)), accentMat);
    crystal.scale.set(0.9, 1.35, 0.9);
    spinGroup.add(crystal);
  } else {
    const crate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.54, 0.36, 0.54)), accentMat);
    const cross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.08, 0.16)), darkMat);
    spinGroup.add(crate, cross);
  }

  const pad = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.46, 0.66, 16)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      }),
    ),
  );
  pad.rotation.x = -Math.PI / 2;
  pad.position.y = 0.04;
  group.add(pad);

  const beacon = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.07, 0.16, 4.6, 8)),
    trackMat(
      new THREE.MeshBasicMaterial({
        color: accent,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    ),
  );
  beacon.position.y = 2.35;
  group.add(beacon);

  return { group, spinGroup, beacon };
}

export function buildArena3D(
  islandSeed = 1,
  maxAniso = 4,
  compact = false,
  training = false,
  biome: MapBiome = compact ? 'neon' : 'emerald',
  playerCount?: number,
): BuiltArenaScene {
  const layout = generateArenaLayout(islandSeed, { compact, training, biome, playerCount });
  const isDesert = biome === 'desert';
  const isNeon = biome === 'neon';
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

  const grassTex = getGrassTerrainTexture(maxAniso);
  const wallTex = getBuildingWallTexture(maxAniso);
  const roofTex = getRoofShingleTexture(maxAniso);
  const porchTex = getWoodenPorchTexture(maxAniso);
  const barkTex = getTreeBarkTexture(maxAniso);
  const foliageTex = getFoliageTexture(maxAniso);
  const floorTex = getFloorMetalTexture(maxAniso);
  const bumpTex = getMetalBumpTexture(maxAniso);
  const cobbleTex = getCobblestoneTexture(maxAniso);
  const citadelStoneTex = getCitadelStoneTexture(maxAniso);
  const woodTex = getBuildMaterialTexture('wood', maxAniso);
  const brickTex = getBuildMaterialTexture('brick', maxAniso);
  const metalTex = getBuildMaterialTexture('metal', maxAniso);
  const stormTex = getStormWallTexture(maxAniso);

  // 0. Biome-Tailored Sky Dome (scaled cleanly past expanded flat-land island radius)
  const skyRadius = Math.max(compact ? 440 : 680, layout.radius * 2.1);
  const skyGeo = trackGeo(new THREE.SphereGeometry(skyRadius, 24, 16));
  const skyPos = skyGeo.attributes.position as THREE.BufferAttribute;
  const skyCols = new Float32Array(skyPos.count * 3);
  const skyHorizon = new THREE.Color(
    isDesert ? '#FDE68A' : isNeon ? '#F472B6' : '#D4F2FF',
  );
  const skyMid = new THREE.Color(
    isDesert ? '#F59E0B' : isNeon ? '#4C1D95' : '#5CB6FC',
  );
  const skyZenith = new THREE.Color(
    isDesert ? '#7C2D12' : isNeon ? '#0F172A' : '#1450C6',
  );
  const skyTmp = new THREE.Color();
  for (let i = 0; i < skyPos.count; i++) {
    const t = Math.max(0, Math.min(1, skyPos.getY(i) / skyRadius));
    if (t < 0.3) {
      skyTmp.copy(skyHorizon).lerp(skyMid, t / 0.3);
    } else {
      skyTmp.copy(skyMid).lerp(skyZenith, Math.pow((t - 0.3) / 0.7, 0.85));
    }
    skyCols[i * 3] = skyTmp.r;
    skyCols[i * 3 + 1] = skyTmp.g;
    skyCols[i * 3 + 2] = skyTmp.b;
  }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(skyCols, 3));
  const skyDome = new THREE.Mesh(
    skyGeo,
    trackMat(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })),
  );
  group.add(skyDome);

  // Fluffy Stylized Clouds floating high over Island
  const cloudGroup = new THREE.Group();
  const cloudMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: isDesert ? '#FFE4B5' : isNeon ? '#C084FC' : '#FFFFFF',
      transparent: true,
      opacity: isNeon ? 0.48 : 0.84,
      fog: false,
    }),
  );
  const cloudWarmMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: isDesert ? '#FDBA74' : isNeon ? '#22D3EE' : '#FFF7ED',
      transparent: true,
      opacity: isNeon ? 0.38 : 0.76,
      fog: false,
    }),
  );
  const cloudPuffGeo = trackGeo(new THREE.SphereGeometry(1, 8, 6));
  const cloudCount = compact ? 9 : 12;
  for (let c = 0; c < cloudCount; c++) {
    const cluster = new THREE.Group();
    const ang = (c / cloudCount) * Math.PI * 2;
    const dist = layout.radius * 0.88 + (c % 3) * 44;
    cluster.position.set(Math.cos(ang) * dist, 78 + (c % 4) * 9, Math.sin(ang) * dist);
    for (let p = 0; p < 4; p++) {
      const puff = new THREE.Mesh(cloudPuffGeo, p >= 2 ? cloudWarmMat : cloudMat);
      const centerBoost = p === 1 || p === 2 ? 4.2 : 0.8;
      const s = 7.6 + centerBoost;
      puff.scale.set(s * 1.48, s * 0.64, s * 1.08);
      puff.position.set((p - 1.5) * 7.2, centerBoost * 0.65, ((p % 3) - 1) * 3.2);
      cluster.add(puff);
    }
    cloudGroup.add(cluster);
  }
  group.add(cloudGroup);

  // Biome-Tailored Ocean Perimeter + Oasis / Loot Lake Basin
  const oceanGeo = trackGeo(new THREE.RingGeometry(layout.radius - 10, skyRadius * 0.92, 40));
  const oceanMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isDesert ? '#0D9488' : isNeon ? '#0E7490' : '#0EA5E9',
      emissive: isDesert ? '#115E59' : isNeon ? '#06B6D4' : '#0284C7',
      emissiveIntensity: isNeon ? 0.55 : 0.25,
      roughness: isNeon ? 0.16 : 0.22,
      metalness: isNeon ? 0.35 : 0.15,
    }),
  );
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = 0.25;
  group.add(oceanMesh);

  if (isNeon) {
    const slurpHalo = new THREE.Mesh(
      trackGeo(new THREE.RingGeometry(layout.radius - 11, layout.radius - 5.5, 48)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#22D3EE', transparent: true, opacity: 0.72, side: THREE.DoubleSide })),
    );
    slurpHalo.rotation.x = -Math.PI / 2;
    slurpHalo.position.y = 0.42;
    group.add(slurpHalo);
  }

  if (!compact) {
    const lakeWater = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(isDesert ? 28 : 24, 22)),
      oceanMat,
    );
    lakeWater.rotation.x = -Math.PI / 2;
    lakeWater.position.set(66, getTerrainHeightAt(66, -56, islandSeed, compact, layout.radius, biome) + 0.14, -56);
    group.add(lakeWater);
    if (isDesert) {
      // Sunburst Mesa oasis rim sand ring
      const oasisRim = new THREE.Mesh(
        trackGeo(new THREE.RingGeometry(27, 34, 24)),
        trackMat(new THREE.MeshStandardMaterial({ color: '#FDE68A', roughness: 0.9 })),
      );
      oasisRim.rotation.x = -Math.PI / 2;
      oasisRim.position.set(66, getTerrainHeightAt(66, -56, islandSeed, compact, layout.radius, biome) + 0.08, -56);
      group.add(oasisRim);
    }
  }

  // 1. Memory-Optimized Biome Terrain dynamically sized to match layout.radius + wide ocean apron
  const planeSpan = Math.ceil((layout.radius * 2 + 120) / 20) * 20;
  const segs = compact ? 64 : 92;
  const terrainGeo = trackGeo(new THREE.PlaneGeometry(planeSpan, planeSpan, segs, segs));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);
  const cLow = new THREE.Color(isDesert ? '#EAB364' : isNeon ? '#1E2942' : '#64CF55');
  const cMid = new THREE.Color(isDesert ? '#D97736' : isNeon ? '#312E81' : '#44A842');
  const cShore = new THREE.Color(isDesert ? '#FDE68A' : isNeon ? '#0891B2' : '#F0D48A');
  const cSlope = new THREE.Color(isDesert ? '#B45309' : isNeon ? '#581C87' : '#7C8798');
  const cPeak = new THREE.Color(isDesert ? '#7C2D12' : isNeon ? '#C026D3' : '#D5DEE8');
  const cPad = new THREE.Color(isDesert ? '#C28956' : isNeon ? '#0F172A' : '#A99B84');
  const tmpColor = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const y = getTerrainHeightAt(x, z, islandSeed, compact, layout.radius, biome);
    posAttr.setY(i, y);

    let nearBldg = 0;
    for (const b of layout.buildings) {
      const dx = Math.abs(x - b.x) - b.width * 0.56;
      const dz = Math.abs(z - b.z) - b.depth * 0.56;
      if (dx < 4.5 && dz < 4.5) {
        const d = Math.max(0, Math.max(dx, dz)) / 4.5;
        nearBldg = Math.max(nearBldg, 1 - d);
      }
    }

    const radial = Math.hypot(x, z);
    if (y > 6.8) {
      tmpColor.copy(cSlope).lerp(cPeak, Math.min(1, (y - 6.8) / 5));
    } else if (y > 3.6) {
      tmpColor.copy(cMid).lerp(cSlope, Math.min(1, (y - 3.6) / 3.4));
    } else if (radial > layout.radius - 18 && y < 2.8) {
      tmpColor.copy(cShore).lerp(cLow, 0.28);
    } else {
      tmpColor.copy(cLow).lerp(cMid, Math.min(1, y / 3.8));
    }
    if (nearBldg > 0) {
      tmpColor.lerp(cPad, nearBldg * 0.72);
    }

    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      ...(isDesert || isNeon ? {} : { map: grassTex }),
      vertexColors: true,
      roughness: isNeon ? 0.62 : 0.88,
      metalness: isNeon ? 0.22 : 0.02,
    }),
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  collidableMeshes.push(terrainMesh);

  // 2. Colorful Fortnite POI Buildings (White/Pastel Siding, Pitched Colored Roofs, Double Doorways)
  const interiorFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#E2E8F0',
      map: floorTex,
      roughness: 0.6,
      metalness: 0.2,
    }),
  );

  const roofTrimMatClock = trackMat(new THREE.MeshBasicMaterial({ map: getClockFaceTexture() }));
  const porchMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: porchTex, roughness: 0.72, metalness: 0.06 }),
  );
  const chimneyBrickMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: brickTex, roughness: 0.8, metalness: 0.05 }),
  );
  layout.buildings.forEach((b, bIdx) => {
    const isCitadel = b.id === 'bldg_north_outpost';
    const bGroup = new THREE.Group();
    const bWallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isCitadel
          ? isDesert
            ? '#FDE68A'
            : '#E7E5E4'
          : b.wallColor || '#F1F5F9',
        ...(isNeon ? {} : { map: isCitadel ? citadelStoneTex : wallTex }),
        bumpMap: bumpTex,
        bumpScale: isCitadel ? 0.04 : 0.02,
        roughness: isNeon ? 0.36 : isCitadel ? 0.82 : 0.68,
        metalness: isNeon ? 0.55 : isCitadel ? 0.1 : 0.08,
      }),
    );
    const bRoofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isCitadel
          ? isDesert
            ? '#B45309'
            : '#94A3B8'
          : b.roofColor || '#2563EB',
        ...(isNeon ? {} : { map: isCitadel ? citadelStoneTex : roofTex }),
        roughness: isNeon ? 0.32 : isCitadel ? 0.78 : 0.56,
        metalness: isNeon ? 0.45 : isCitadel ? 0.12 : 0.16,
      }),
    );
    const trimMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: isCitadel ? '#F59E0B' : b.accentColor,
        emissive: isCitadel ? '#F59E0B' : b.accentColor,
        emissiveIntensity: isNeon ? 1.15 : 0.35,
        roughness: isNeon ? 0.18 : 0.35,
        metalness: 0.3,
      }),
    );

    const slab = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(b.width + 0.8, 0.28, b.depth + 0.8)),
      interiorFloorMat,
    );
    slab.position.set(b.x, b.baseY + 0.02, b.z);
    slab.receiveShadow = true;
    bGroup.add(slab);
    collidableMeshes.push(slab);

    for (const w of b.walls) {
      const segW = Math.max(0.2, w.maxX - w.minX);
      const segD = Math.max(0.2, w.maxZ - w.minZ);
      const segH = Math.max(1.0, w.topY - w.baseY);
      const segMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(segW, segH, segD)), bWallMat);
      segMesh.position.set((w.minX + w.maxX) * 0.5, w.baseY + segH * 0.5, (w.minZ + w.maxZ) * 0.5);
      segMesh.castShadow = true;
      segMesh.receiveShadow = true;
      bGroup.add(segMesh);
      collidableMeshes.push(segMesh);
    }

    // Doorway Framing + Wooden Front Porch Decks
    const doorHeight = 3.25;
    const lintelH = Math.max(0.45, b.height - doorHeight);
    const doorHalf = 2.6;
    const jambMat = trackMat(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.55, metalness: 0.25 }));
    for (const door of b.doorways) {
      const ns = door.side === 'north' || door.side === 'south';
      const lintelMesh = new THREE.Mesh(
        trackGeo(
          ns
            ? new THREE.BoxGeometry(doorHalf * 2 + 0.4, lintelH, 0.68)
            : new THREE.BoxGeometry(0.68, lintelH, doorHalf * 2 + 0.4),
        ),
        bWallMat,
      );
      lintelMesh.position.set(door.x, b.baseY + doorHeight + lintelH * 0.5, door.z);
      bGroup.add(lintelMesh);

      for (const off of [-doorHalf - 0.16, doorHalf + 0.16]) {
        const jamb = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, doorHeight, 0.72)), jambMat);
        jamb.position.set(
          ns ? door.x + off : door.x,
          b.baseY + doorHeight * 0.5,
          ns ? door.z : door.z + off,
        );
        bGroup.add(jamb);
      }

      const sign = door.side === 'north' || door.side === 'west' ? -1 : 1;
      const porch = new THREE.Mesh(
        trackGeo(ns ? new THREE.BoxGeometry(6.4, 0.24, 2.8) : new THREE.BoxGeometry(2.8, 0.24, 6.4)),
        porchMat,
      );
      porch.position.set(ns ? door.x : door.x + sign * 1.45, b.baseY + 0.04, ns ? door.z + sign * 1.45 : door.z);
      porch.receiveShadow = true;
      bGroup.add(porch);
    }

    // Interior Props (Stylized Center Table / Counter)
    const tableTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.4, 0.16, 1.4)), porchMat);
    tableTop.position.set(b.x, b.baseY + 1.05, b.z);
    const tableBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 0.85, 0.9)), jambMat);
    tableBase.position.set(b.x, b.baseY + 0.54, b.z);
    bGroup.add(tableTop, tableBase);

    // Flat Walkable Roof Deck + Shingled Pitched Fortnite Roof + Brick Chimney
    const roof = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(b.width + 1.0, 0.36, b.depth + 1.0)),
      bRoofMat,
    );
    roof.position.set(b.x, b.baseY + b.height + 0.18, b.z);
    roof.castShadow = true;
    roof.receiveShadow = true;
    bGroup.add(roof);
    collidableMeshes.push(roof);

    if (isCitadel) {
      // Grand Citadel Keep Spire + Corner Crenellated Stone Turrets (inspired by Image 3)
      const keepSpire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.6, 3.1, 10.2, 8)), bWallMat);
      keepSpire.position.set(b.x, b.baseY + b.height + 5.2, b.z);
      keepSpire.castShadow = true;
      keepSpire.receiveShadow = true;
      bGroup.add(keepSpire);

      const spireCrown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(3.25, 2.95, 1.15, 8)), bRoofMat);
      spireCrown.position.set(b.x, b.baseY + b.height + 10.5, b.z);
      bGroup.add(spireCrown);

      for (let m = 0; m < 8; m++) {
        const ang = (m / 8) * Math.PI * 2;
        const merlon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.9, 0.65)), bWallMat);
        merlon.position.set(
          b.x + Math.cos(ang) * 2.75,
          b.baseY + b.height + 11.4,
          b.z + Math.sin(ang) * 2.75,
        );
        merlon.rotation.y = -ang;
        bGroup.add(merlon);
      }

      for (const [cx, cz] of [
        [-b.width * 0.44, -b.depth * 0.42],
        [b.width * 0.44, -b.depth * 0.42],
        [-b.width * 0.44, b.depth * 0.42],
        [b.width * 0.44, b.depth * 0.42],
      ]) {
        const turret = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.75, 1.95, b.height + 3.2, 8)), bWallMat);
        turret.position.set(b.x + cx, b.baseY + (b.height + 3.2) * 0.5, b.z + cz);
        turret.castShadow = true;
        bGroup.add(turret);
        const tCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.05, 1.85, 0.75, 8)), bRoofMat);
        tCap.position.set(b.x + cx, b.baseY + b.height + 3.4, b.z + cz);
        bGroup.add(tCap);
      }
    } else {
      const hipCap = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(Math.max(b.width, b.depth) * 0.62, 2.9, 4)),
        bRoofMat,
      );
      hipCap.rotation.y = Math.PI * 0.25;
      hipCap.position.set(b.x, b.baseY + b.height + 1.75, b.z);
      hipCap.castShadow = true;
      bGroup.add(hipCap);

      const chimney = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 2.4, 1.25)), chimneyBrickMat);
      chimney.position.set(b.x + b.width * 0.25, b.baseY + b.height + 1.9, b.z - b.depth * 0.22);
      chimney.castShadow = true;
      bGroup.add(chimney);
    }

    // Tilted Clock Tower Face on central landmark tower
    if (bIdx === 0 || b.name.toLowerCase().includes('clock') || b.name.toLowerCase().includes('tilted')) {
      if (!isCitadel) {
        const clockSize = Math.min(3.2, b.width * 0.42);
        const clockFront = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(clockSize, clockSize)), roofTrimMatClock);
        clockFront.position.set(b.x, b.baseY + b.height - clockSize * 0.6, b.z - b.depth * 0.5 - 0.32);
        clockFront.rotation.y = Math.PI;
        const clockBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(clockSize, clockSize)), roofTrimMatClock);
        clockBack.position.set(b.x, b.baseY + b.height - clockSize * 0.6, b.z + b.depth * 0.5 + 0.32);
        bGroup.add(clockFront, clockBack);
      }
    }

    const roofTrim = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(b.width + 1.15, isNeon ? 0.34 : 0.16, b.depth + 1.15)),
      trimMat,
    );
    roofTrim.position.set(b.x, b.baseY + b.height + 0.4, b.z);
    bGroup.add(roofTrim);

    if (isNeon) {
      // Glowing lower neon accent band + rooftop cyber beacon
      const midBand = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.width + 0.32, 0.22, b.depth + 0.32)),
        trimMat,
      );
      midBand.position.set(b.x, b.baseY + 2.6, b.z);
      const spire = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.48, 4.4, 6)), trimMat);
      spire.position.set(b.x, b.baseY + b.height + 4.4, b.z);
      bGroup.add(midBand, spire);
    }

    group.add(bGroup);
  });

  // Glowing Neon Reboot Hologram Pillars around Neon Slurp District center
  if (isNeon) {
    const holoMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#22D3EE', transparent: true, opacity: 0.46 }),
    );
    const holoMagMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#E879F9', transparent: true, opacity: 0.42 }),
    );
    const pillarBaseMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.35, metalness: 0.72 }),
    );
    const pillarCoords = [
      { x: -16, z: -18 },
      { x: 16, z: -18 },
      { x: -16, z: 18 },
      { x: 16, z: 18 },
    ];
    pillarCoords.forEach((pc, i) => {
      const py = getTerrainHeightAt(pc.x, pc.z, islandSeed, compact, layout.radius, biome);
      const base = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.15, 1.45, 1.2, 8)), pillarBaseMat);
      base.position.set(pc.x, py + 0.6, pc.z);
      const beam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.75, 18, 8)), i % 2 === 0 ? holoMat : holoMagMat);
      beam.position.set(pc.x, py + 10.2, pc.z);
      group.add(base, beam);
    });
  }

  // 2A2. Citadel Cobblestone Causeway, Twin Sentinel Shield Statues, Balustrades & Supply Barrels
  if (!compact) {
    const cobbleMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: cobbleTex,
        roughness: 0.86,
        metalness: 0.04,
      }),
    );
    const statueStoneMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#A8A29E',
        map: citadelStoneTex,
        roughness: 0.82,
        metalness: 0.08,
      }),
    );
    const statueShieldMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#78716C',
        roughness: 0.72,
        metalness: 0.18,
      }),
    );
    const barrelWoodMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#B45309',
        map: porchTex,
        roughness: 0.75,
        metalness: 0.08,
      }),
    );

    // Cobblestone plaza walkway leading straight from north asphalt road (-62) to Citadel south gate (-87)
    const plazaSegs = 6;
    for (let s = 0; s < plazaSegs; s++) {
      const z0 = -62 - (s / plazaSegs) * 25;
      const z1 = -62 - ((s + 1) / plazaSegs) * 25;
      const zm = (z0 + z1) * 0.5;
      const y0 = getTerrainHeightAt(0, z0, islandSeed, compact, layout.radius, biome);
      const y1 = getTerrainHeightAt(0, z1, islandSeed, compact, layout.radius, biome);
      const slab = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(10.6, 0.34, Math.abs(z1 - z0) + 0.5)),
        cobbleMat,
      );
      slab.position.set(0, (y0 + y1) * 0.5 + 0.1, zm);
      slab.rotation.x = Math.atan2(y1 - y0, Math.abs(z1 - z0));
      slab.receiveShadow = true;
      group.add(slab);
    }

    // Low stone balustrades flanking the Citadel bridge walkway
    for (const side of [-1, 1]) {
      for (const bz of [-65, -70, -82]) {
        const by = getTerrainHeightAt(side * 5.8, bz, islandSeed, compact, layout.radius, biome);
        const pillar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.15, 1.35, 1.15)), statueStoneMat);
        pillar.position.set(side * 5.8, by + 0.68, bz);
        pillar.castShadow = true;
        group.add(pillar);
      }

      // Colossal Twin Carved Sentinel Shield Statues flanking the approach (x = ±7.2, z = -76)
      const sx = side * 7.2;
      const sz = -76;
      const sy = getTerrainHeightAt(sx, sz, islandSeed, compact, layout.radius, biome);
      const statue = new THREE.Group();
      statue.position.set(sx, sy, sz);
      statue.rotation.y = side * -0.25;

      const plinthBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.9, 3.4)), statueStoneMat);
      plinthBase.position.y = 0.45;
      const plinthStep = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.7, 0.7, 2.7)), statueStoneMat);
      plinthStep.position.y = 1.25;
      const legs = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.45, 2.4, 1.1)), statueStoneMat);
      legs.position.set(0, 2.8, -0.2);
      const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 2.2, 1.25)), statueStoneMat);
      torso.position.set(0, 5.0, -0.15);
      const helm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.15, 1.0)), statueStoneMat);
      helm.position.set(0, 6.65, -0.1);
      const shield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 4.3, 0.42)), statueShieldMat);
      shield.position.set(-side * 0.15, 3.8, 0.78);
      const crest = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.5, 8)), statueStoneMat);
      crest.rotation.x = Math.PI / 2;
      crest.position.set(-side * 0.15, 4.1, 0.85);

      plinthBase.castShadow = true;
      torso.castShadow = true;
      shield.castShadow = true;
      statue.add(plinthBase, plinthStep, legs, torso, helm, shield, crest);
      group.add(statue);
    }

    // Timber Supply Barrels along Citadel bridge edge
    for (const [bx, bz] of [
      [-8.5, -71],
      [-8.2, -72.2],
      [8.5, -71.2],
    ]) {
      const by = getTerrainHeightAt(bx, bz, islandSeed, compact, layout.radius, biome);
      const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.46, 1.05, 12)), barrelWoodMat);
      barrel.position.set(bx, by + 0.52, bz);
      barrel.castShadow = true;
      group.add(barrel);
    }
  }

  // 2B. Stylized Asphalt Roads connecting major POIs cleanly above terrain height
  if (!compact) {
    const roadTex = getAsphaltRoadTexture(maxAniso);
    const roadMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: roadTex,
        roughness: 0.82,
        metalness: 0.05,
      }),
    );
    const roadRoutes: Array<[number, number, number, number]> = [
      [0, -12, 0, -62],
      [0, -62, -68, -56],
      [0, 12, 0, 62],
      [0, 62, 68, 58],
      [12, 0, 74, -14],
      [74, -14, 68, -48],
      [-12, 0, -76, 16],
      [-76, 16, -72, 58],
      [-66, -112, -12, -96],
      [12, -96, 66, -112],
      [-66, 114, -12, 90],
      [12, 90, 66, 114],
    ];
    const p0 = new THREE.Vector3();
    const p1 = new THREE.Vector3();
    const mid = new THREE.Vector3();
    for (const [x1, z1, x2, z2] of roadRoutes) {
      const segs = 16;
      for (let s = 0; s < segs; s++) {
        const t0 = s / segs;
        const t1 = (s + 1) / segs;
        const ax = x1 + (x2 - x1) * t0;
        const az = z1 + (z2 - z1) * t0;
        const bx = x1 + (x2 - x1) * t1;
        const bz = z1 + (z2 - z1) * t1;
        p0.set(ax, getTerrainHeightAt(ax, az, islandSeed, compact, layout.radius, biome) + 0.08, az);
        p1.set(bx, getTerrainHeightAt(bx, bz, islandSeed, compact, layout.radius, biome) + 0.08, bz);
        mid.copy(p0).add(p1).multiplyScalar(0.5);
        const segLen = p0.distanceTo(p1) + 0.45;
        const slab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(5.0, 0.28, segLen)), roadMat);
        slab.position.copy(mid);
        slab.lookAt(p1);
        slab.receiveShadow = true;
        group.add(slab);
      }
    }
  }

  // 3. Instanced Multi-Biome Fortnite Trees (Oak, Tall Pine Conifer & Autumn Citadel Foliage) + Grass Tufts
  const dummy = new THREE.Object3D();
  const isNearBlocked = (px: number, pz: number): boolean => {
    for (const b of layout.buildings) {
      if (Math.abs(px - b.x) < b.width * 0.7 + 3.2 && Math.abs(pz - b.z) < b.depth * 0.7 + 3.2) return true;
    }
    if (Math.hypot(px, pz + 24) < 13) return true;
    if (!compact && Math.abs(px) < 11 && pz < -58 && pz > -88) return true;
    for (const sp of layout.spawnPoints) {
      if (Math.hypot(px - sp.x, pz - sp.z) < 7.5) return true;
    }
    return false;
  };

  // 3. Biome-Specific Foliage & Props (Memory-tuned counts for 8GB RAM!)
  const targetTreeCount = compact ? 36 : 64;
  const groupA: Array<{ x: number; y: number; z: number; scale: number; autumn: boolean }> = [];
  const groupB: Array<{ x: number; y: number; z: number; scale: number }> = [];
  for (let i = 0; i < targetTreeCount + 90 && groupA.length + groupB.length < targetTreeCount; i++) {
    const angle = i * 2.39996 + islandSeed * 0.4;
    const rad = 14 + Math.sqrt((i + 1) / (targetTreeCount + 90)) * (layout.radius - 18);
    const tx = Math.cos(angle) * rad;
    const tz = Math.sin(angle) * rad;
    if (isNearBlocked(tx, tz)) continue;
    const ty = getTerrainHeightAt(tx, tz, islandSeed, compact, layout.radius, biome);
    if (ty > 15.5) continue;
    const scale = 0.92 + (i % 5) * 0.16;
    const inSpecialZone = tz < -40 || i % 7 === 0;
    if (i % 3 === 1 && !inSpecialZone) {
      groupB.push({ x: tx, y: ty, z: tz, scale });
    } else {
      groupA.push({ x: tx, y: ty, z: tz, scale, autumn: inSpecialZone && i % 3 !== 2 });
    }
  }

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.38, 2.6, 8));
  const trunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isDesert ? '#A16207' : isNeon ? '#1E293B' : '#FFFFFF',
      ...(isNeon ? {} : { map: barkTex }),
      roughness: isNeon ? 0.42 : 0.88,
      metalness: isNeon ? 0.45 : 0.04,
    }),
  );
  const foliageMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      ...(isNeon ? {} : { map: foliageTex }),
      roughness: isNeon ? 0.25 : 0.76,
      metalness: isNeon ? 0.35 : 0.02,
      ...(isNeon ? { emissive: '#6D28D9', emissiveIntensity: 0.48 } : {}),
    }),
  );

  if (isDesert) {
    // Desert Palm Trees (groupA) + Saguaro Cacti (groupB)
    if (groupA.length > 0) {
      const palmTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.34, 4.8, 7));
      const palmFrondGeo = trackGeo(new THREE.ConeGeometry(0.45, 2.8, 4));
      const palmMat = trackMat(new THREE.MeshStandardMaterial({ color: '#15803D', roughness: 0.78 }));
      const pTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, trunkMat, groupA.length);
      const pFrondInst = new THREE.InstancedMesh(palmFrondGeo, palmMat, groupA.length * 4);
      pTrunkInst.castShadow = true;
      groupA.forEach((tc, idx) => {
        dummy.position.set(tc.x, tc.y + 2.3 * tc.scale, tc.z);
        dummy.rotation.set(0.08, idx * 0.9, 0.08);
        dummy.scale.setScalar(tc.scale);
        dummy.updateMatrix();
        pTrunkInst.setMatrixAt(idx, dummy.matrix);

        for (let f = 0; f < 4; f++) {
          const fa = (f / 4) * Math.PI * 2 + idx * 0.5;
          dummy.position.set(
            tc.x + Math.cos(fa) * 1.15 * tc.scale,
            tc.y + 4.4 * tc.scale,
            tc.z + Math.sin(fa) * 1.15 * tc.scale,
          );
          dummy.rotation.set(Math.sin(fa) * 1.28, 0, -Math.cos(fa) * 1.28);
          dummy.scale.setScalar(tc.scale);
          dummy.updateMatrix();
          pFrondInst.setMatrixAt(idx * 4 + f, dummy.matrix);
        }
      });
      pTrunkInst.computeBoundingSphere();
      pFrondInst.computeBoundingSphere();
      group.add(pTrunkInst, pFrondInst);
    }
    if (groupB.length > 0) {
      const cactusBodyGeo = trackGeo(new THREE.CapsuleGeometry(0.42, 2.6, 5, 8));
      const cactusArmGeo = trackGeo(new THREE.CapsuleGeometry(0.24, 0.95, 4, 6));
      const cactusMat = trackMat(new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.85 }));
      const cBodyInst = new THREE.InstancedMesh(cactusBodyGeo, cactusMat, groupB.length);
      const cArmInst = new THREE.InstancedMesh(cactusArmGeo, cactusMat, groupB.length * 2);
      cBodyInst.castShadow = true;
      groupB.forEach((ct, idx) => {
        dummy.position.set(ct.x, ct.y + 1.6 * ct.scale, ct.z);
        dummy.rotation.set(0, idx * 1.1, 0);
        dummy.scale.setScalar(ct.scale);
        dummy.updateMatrix();
        cBodyInst.setMatrixAt(idx, dummy.matrix);

        for (let s = 0; s < 2; s++) {
          const sign = s === 0 ? -1 : 1;
          dummy.position.set(ct.x + sign * 0.62 * ct.scale, ct.y + (s === 0 ? 1.85 : 2.15) * ct.scale, ct.z);
          dummy.rotation.set(0, idx * 1.1, sign * 0.62);
          dummy.scale.setScalar(ct.scale);
          dummy.updateMatrix();
          cArmInst.setMatrixAt(idx * 2 + s, dummy.matrix);
        }
      });
      cBodyInst.computeBoundingSphere();
      cArmInst.computeBoundingSphere();
      group.add(cBodyInst, cArmInst);
    }
  } else if (isNeon) {
    // Bioluminescent Glowing Cyan/Magenta Crystal Trees & Violet Cyber Spires
    if (groupA.length > 0) {
      const cryGeo = trackGeo(new THREE.OctahedronGeometry(1.72, 0));
      const cryTopGeo = trackGeo(new THREE.OctahedronGeometry(1.15, 0));
      const tInst = new THREE.InstancedMesh(trunkGeo, trunkMat, groupA.length);
      const cLow = new THREE.InstancedMesh(cryGeo, foliageMat, groupA.length);
      const cHigh = new THREE.InstancedMesh(cryTopGeo, foliageMat, groupA.length);
      const neonTints = [
        new THREE.Color('#22D3EE'),
        new THREE.Color('#E879F9'),
        new THREE.Color('#818CF8'),
        new THREE.Color('#2DD4BF'),
      ];
      groupA.forEach((tc, idx) => {
        dummy.position.set(tc.x, tc.y + 1.2 * tc.scale, tc.z);
        dummy.rotation.set(0, idx * 0.8, 0);
        dummy.scale.setScalar(tc.scale);
        dummy.updateMatrix();
        tInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(tc.x, tc.y + 3.2 * tc.scale, tc.z);
        dummy.scale.set(tc.scale * 0.9, tc.scale * 1.25, tc.scale * 0.9);
        dummy.updateMatrix();
        cLow.setMatrixAt(idx, dummy.matrix);
        cLow.setColorAt(idx, neonTints[idx % neonTints.length]);

        dummy.position.set(tc.x + 0.25 * tc.scale, tc.y + 4.8 * tc.scale, tc.z);
        dummy.scale.set(tc.scale * 0.72, tc.scale * 1.15, tc.scale * 0.72);
        dummy.updateMatrix();
        cHigh.setMatrixAt(idx, dummy.matrix);
        cHigh.setColorAt(idx, neonTints[(idx + 1) % neonTints.length]);
      });
      tInst.computeBoundingSphere();
      cLow.computeBoundingSphere();
      cHigh.computeBoundingSphere();
      group.add(tInst, cLow, cHigh);
    }
    if (groupB.length > 0) {
      const spireGeo = trackGeo(new THREE.ConeGeometry(1.15, 5.4, 5));
      const spireMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#38BDF8',
          emissive: '#06B6D4',
          emissiveIntensity: 0.72,
          roughness: 0.2,
          metalness: 0.6,
        }),
      );
      const spInst = new THREE.InstancedMesh(spireGeo, spireMat, groupB.length);
      groupB.forEach((sp, idx) => {
        dummy.position.set(sp.x, sp.y + 2.4 * sp.scale, sp.z);
        dummy.rotation.set(0, idx * 0.6, 0);
        dummy.scale.setScalar(sp.scale);
        dummy.updateMatrix();
        spInst.setMatrixAt(idx, dummy.matrix);
      });
      spInst.computeBoundingSphere();
      group.add(spInst);
    }
  } else {
    // Classic Emerald Island Oak / Autumn / Pine Trees
    if (groupA.length > 0) {
      const foliageLowerGeo = trackGeo(new THREE.DodecahedronGeometry(1.92, 1));
      const foliageUpperGeo = trackGeo(new THREE.DodecahedronGeometry(1.38, 1));

      const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, groupA.length);
      const foliageLowInst = new THREE.InstancedMesh(foliageLowerGeo, foliageMat, groupA.length);
      const foliageHighInst = new THREE.InstancedMesh(foliageUpperGeo, foliageMat, groupA.length);
      trunkInst.castShadow = true;
      foliageLowInst.castShadow = true;
      foliageHighInst.castShadow = true;
      foliageLowInst.receiveShadow = true;

      const greenTints = [
        new THREE.Color('#2EA844'),
        new THREE.Color('#3CC252'),
        new THREE.Color('#228B3B'),
        new THREE.Color('#4FD15C'),
      ];
      const autumnTints = [
        new THREE.Color('#EA580C'),
        new THREE.Color('#F59E0B'),
        new THREE.Color('#DC2626'),
        new THREE.Color('#FB923C'),
      ];
      groupA.forEach((tc, idx) => {
        dummy.position.set(tc.x, tc.y + 1.15 * tc.scale, tc.z);
        dummy.rotation.set(0, idx * 0.7, 0);
        dummy.scale.setScalar(tc.scale);
        dummy.updateMatrix();
        trunkInst.setMatrixAt(idx, dummy.matrix);

        const palette = tc.autumn ? autumnTints : greenTints;
        dummy.position.set(tc.x, tc.y + 3.25 * tc.scale, tc.z);
        dummy.scale.set(tc.scale * 1.12, tc.scale * 0.92, tc.scale * 1.12);
        dummy.updateMatrix();
        foliageLowInst.setMatrixAt(idx, dummy.matrix);
        foliageLowInst.setColorAt(idx, palette[idx % palette.length]);

        dummy.position.set(tc.x + 0.35 * tc.scale, tc.y + 4.65 * tc.scale, tc.z - 0.25 * tc.scale);
        dummy.scale.set(tc.scale * 1.0, tc.scale * 0.88, tc.scale * 1.0);
        dummy.updateMatrix();
        foliageHighInst.setMatrixAt(idx, dummy.matrix);
        foliageHighInst.setColorAt(idx, palette[(idx + 1) % palette.length]);
      });
      trunkInst.computeBoundingSphere();
      foliageLowInst.computeBoundingSphere();
      foliageHighInst.computeBoundingSphere();
      group.add(trunkInst, foliageLowInst, foliageHighInst);
    }

    if (groupB.length > 0) {
      const pineConeLowGeo = trackGeo(new THREE.ConeGeometry(1.85, 2.8, 10));
      const pineConeMidGeo = trackGeo(new THREE.ConeGeometry(1.42, 2.4, 10));
      const pineConeTopGeo = trackGeo(new THREE.ConeGeometry(0.95, 2.1, 10));
      const pineTrunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, groupB.length);
      const pineLowInst = new THREE.InstancedMesh(pineConeLowGeo, foliageMat, groupB.length);
      const pineMidInst = new THREE.InstancedMesh(pineConeMidGeo, foliageMat, groupB.length);
      const pineTopInst = new THREE.InstancedMesh(pineConeTopGeo, foliageMat, groupB.length);
      pineTrunkInst.castShadow = true;
      pineLowInst.castShadow = true;
      const pineTints = [new THREE.Color('#166534'), new THREE.Color('#15803D'), new THREE.Color('#1E7B42')];
      groupB.forEach((pt, idx) => {
        dummy.position.set(pt.x, pt.y + 1.2 * pt.scale, pt.z);
        dummy.rotation.set(0, idx * 0.5, 0);
        dummy.scale.setScalar(pt.scale);
        dummy.updateMatrix();
        pineTrunkInst.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(pt.x, pt.y + 3.05 * pt.scale, pt.z);
        dummy.scale.setScalar(pt.scale);
        dummy.updateMatrix();
        pineLowInst.setMatrixAt(idx, dummy.matrix);
        pineLowInst.setColorAt(idx, pineTints[idx % pineTints.length]);

        dummy.position.set(pt.x, pt.y + 4.45 * pt.scale, pt.z);
        dummy.scale.setScalar(pt.scale);
        dummy.updateMatrix();
        pineMidInst.setMatrixAt(idx, dummy.matrix);
        pineMidInst.setColorAt(idx, pineTints[(idx + 1) % pineTints.length]);

        dummy.position.set(pt.x, pt.y + 5.75 * pt.scale, pt.z);
        dummy.scale.setScalar(pt.scale);
        dummy.updateMatrix();
        pineTopInst.setMatrixAt(idx, dummy.matrix);
        pineTopInst.setColorAt(idx, pineTints[(idx + 2) % pineTints.length]);
      });
      pineTrunkInst.computeBoundingSphere();
      pineLowInst.computeBoundingSphere();
      pineMidInst.computeBoundingSphere();
      pineTopInst.computeBoundingSphere();
      group.add(pineTrunkInst, pineLowInst, pineMidInst, pineTopInst);
    }
  }

  // Biome Grass / Desert Scrub / Glowing Slurp Tufts (Memory-tuned for 8GB RAM, no castShadow)
  const tuftCount = compact ? 80 : 130;
  const tuftGeo = trackGeo(new THREE.ConeGeometry(0.22, 0.68, 5));
  const tuftMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isDesert ? '#D97706' : isNeon ? '#22D3EE' : '#74DE5B',
      ...(isNeon ? { emissive: '#06B6D4', emissiveIntensity: 0.7 } : {}),
      roughness: isNeon ? 0.35 : 0.82,
    }),
  );
  const tuftInst = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);
  for (let i = 0; i < tuftCount; i++) {
    const a = i * 2.39996 + 0.35;
    const r = 4 + Math.sqrt((i + 1) / tuftCount) * (layout.radius - 10);
    const gx = Math.cos(a) * r;
    const gz = Math.sin(a) * r;
    const gy = getTerrainHeightAt(gx, gz, islandSeed, compact, layout.radius, biome);
    dummy.position.set(gx, gy + 0.28, gz);
    dummy.rotation.set(0, a, 0);
    dummy.scale.set(1 + (i % 3) * 0.25, 0.8 + (i % 4) * 0.2, 1);
    dummy.updateMatrix();
    tuftInst.setMatrixAt(i, dummy.matrix);
  }
  tuftInst.computeBoundingSphere();
  group.add(tuftInst);

  // 3B. Interactive Harvestable Nodes (Trees -> Wood, Boulders -> Brick, Crates -> Metal) + Weak-Point Crit Ring
  const hTreeTrunkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isDesert ? '#A16207' : isNeon ? '#1E293B' : '#FFFFFF',
      ...(isNeon ? {} : { map: barkTex }),
      roughness: isNeon ? 0.42 : 0.85,
    }),
  );
  const hTreeCrownMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isDesert ? '#15803D' : isNeon ? '#E879F9' : '#39BF4E',
      ...(isNeon ? { emissive: '#A21CAF', emissiveIntensity: 0.55 } : { map: foliageTex }),
      roughness: isNeon ? 0.28 : 0.72,
    }),
  );
  const hRockMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isDesert ? '#B45309' : isNeon ? '#312E81' : '#8B95A5',
      roughness: 0.82,
    }),
  );
  const hCrateMat = trackMat(new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.42, metalness: 0.72 }));
  const hCrateTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.35, metalness: 0.4 }));
  const weakPointMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.85, side: THREE.DoubleSide }),
  );

  const harvestVisuals = new Map<string, ArenaHarvestVisual>();
  for (const node of layout.harvestNodes) {
    const hGroup = new THREE.Group();
    hGroup.position.set(node.x, node.y, node.z);
    if (node.kind === 'tree') {
      const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.42, 2.6, 10)), hTreeTrunkMat);
      trunk.position.y = 1.3;
      const crown1 = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(1.95, 1)), hTreeCrownMat);
      crown1.position.y = 3.2;
      const crown2 = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(1.35, 1)), hTreeCrownMat);
      crown2.position.set(0.45, 4.45, -0.2);
      trunk.castShadow = true;
      crown1.castShadow = true;
      hGroup.add(trunk, crown1, crown2);
    } else if (node.kind === 'rock') {
      const boulder = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(1.35, 1)), hRockMat);
      boulder.scale.set(1.2, 0.88, 1.05);
      boulder.position.y = 0.9;
      boulder.castShadow = true;
      hGroup.add(boulder);
    } else {
      const box = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.8, 1.5, 1.8)), hCrateMat);
      box.position.y = 0.75;
      box.castShadow = true;
      const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.24, 1.88)), hCrateTrimMat);
      stripe.position.y = 0.78;
      hGroup.add(box, stripe);
    }

    const weakRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.32, 0.52, 16)), weakPointMat);
    weakRing.position.set(0, 1.4, 0.95);
    weakRing.visible = false;
    hGroup.add(weakRing);

    group.add(hGroup);
    harvestVisuals.set(node.id, { id: node.id, group: hGroup, weakRing, baseY: node.y });
  }

  // 3B1. Lush Hidable Fortnite Bushes (multi-puff leafy cover that turns translucent when hiding inside!)
  const bushVisuals = new Map<string, { group: THREE.Group; mat: THREE.MeshStandardMaterial; darkMat: THREE.MeshStandardMaterial }>();
  const bushList = layout.bushes ?? [];
  const bushColorLight = biome === 'desert' ? '#65A30D' : biome === 'neon' ? '#10B981' : '#22C55E';
  const bushColorDark = biome === 'desert' ? '#3F6212' : biome === 'neon' ? '#047857' : '#15803D';
  for (const bush of bushList) {
    const bMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: bushColorLight,
        roughness: 0.85,
        transparent: true,
        opacity: 1.0,
      }),
    );
    const bDarkMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: bushColorDark,
        roughness: 0.9,
        transparent: true,
        opacity: 1.0,
      }),
    );
    const bGroup = new THREE.Group();
    bGroup.position.set(bush.x, bush.y, bush.z);
    const s = bush.radius / 2.35;
    const puffs: Array<[number, number, number, number, boolean]> = [
      [0, 1.05 * s, 0, 1.48 * s, true],
      [-0.95 * s, 0.78 * s, 0.45 * s, 1.08 * s, false],
      [0.98 * s, 0.82 * s, 0.35 * s, 1.05 * s, false],
      [-0.55 * s, 0.78 * s, -0.92 * s, 1.12 * s, true],
      [0.65 * s, 0.75 * s, -0.88 * s, 1.06 * s, false],
      [0.1 * s, 1.62 * s, 0.08 * s, 0.92 * s, true],
      [0, 0.62 * s, 1.05 * s, 0.94 * s, false],
    ];
    for (const [px, py, pz, pr, light] of puffs) {
      const puff = new THREE.Mesh(
        trackGeo(new THREE.DodecahedronGeometry(pr, 0)),
        light ? bMat : bDarkMat,
      );
      puff.position.set(px, py, pz);
      puff.rotation.set(px * 0.4, pz * 0.7, py * 0.3);
      puff.castShadow = false;
      puff.receiveShadow = true;
      bGroup.add(puff);
    }
    group.add(bGroup);
    bushVisuals.set(bush.id, { group: bGroup, mat: bMat, darkMat: bDarkMat });
  }

  // 3B2. Iconic Blue Fortnite Reboot Vans near central POIs
  if (!compact) {
    const vanCoords = [
      { x: 14, z: 18, yaw: -0.4 },
      { x: -64, z: -50, yaw: 0.7 },
    ];
    const vanBodyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.35, metalness: 0.35 }));
    const vanWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.5 }));
    const vanGlowMat = trackMat(new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#38BDF8', emissiveIntensity: 0.9 }));
    const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.7 }));

    for (const vc of vanCoords) {
      const vy = getTerrainHeightAt(vc.x, vc.z, islandSeed, compact, layout.radius, biome);
      const van = new THREE.Group();
      van.position.set(vc.x, vy, vc.z);
      van.rotation.y = vc.yaw;
      const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 1.75, 4.7)), vanBodyMat);
      chassis.position.y = 1.25;
      chassis.castShadow = true;
      const roof = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.15, 0.25, 4.4)), vanWhiteMat);
      roof.position.y = 2.22;
      const holoCore = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.65, 2.4, 12)), vanGlowMat);
      holoCore.position.set(0, 3.5, -0.4);
      van.add(chassis, roof, holoCore);
      for (const [wx, wz] of [[-1.15, -1.45], [1.15, -1.45], [-1.15, 1.45], [1.15, 1.45]]) {
        const w = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.45, 0.45, 0.35, 12)), wheelMat);
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.45, wz);
        van.add(w);
      }
      group.add(van);
      collidableMeshes.push(chassis);
    }
  }

  // 3B3. Searchable Supply Llamas (Chunky Purple/Cyan Fortnite Piñata Llamas)
  const llamas: WorldLlamaSpawn[] = [];
  const llamaVisuals = new Map<string, THREE.Group>();
  const llamaCoords = compact
    ? [{ x: 18, z: -12 }]
    : [
        { x: -24, z: -12 },
        { x: 42, z: -38 },
        { x: -46, z: 46 },
      ];
  const llamaPurpMat = trackMat(new THREE.MeshStandardMaterial({ color: '#9333EA', roughness: 0.48 }));
  const llamaCyanMat = trackMat(new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0284C7', emissiveIntensity: 0.35, roughness: 0.35 }));
  const llamaPackMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.4 }));
  llamaCoords.forEach((lc, idx) => {
    const id = `llama_${idx + 1}`;
    const ly = getTerrainHeightAt(lc.x, lc.z, islandSeed, compact, layout.radius, biome);
    llamas.push({ id, x: lc.x, y: ly, z: lc.z });

    const lg = new THREE.Group();
    lg.position.set(lc.x, ly, lc.z);
    lg.rotation.y = idx * 1.4;
    const body = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.75, 0.72, 1.15)), llamaPurpMat);
    body.position.y = 0.85;
    body.castShadow = true;
    const saddle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.42, 0.56)), llamaPackMat);
    saddle.position.y = 0.92;
    const neck = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.75, 0.36)), llamaCyanMat);
    neck.position.set(0, 1.45, 0.42);
    const snout = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.32, 0.56)), llamaPurpMat);
    snout.position.set(0, 1.75, 0.56);
    const ears = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.35, 0.14)), llamaCyanMat);
    ears.position.set(0, 2.02, 0.44);
    for (const [lx, lz] of [[-0.24, -0.38], [0.24, -0.38], [-0.24, 0.38], [0.24, 0.38]]) {
      const leg = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.55, 0.18)), llamaCyanMat);
      leg.position.set(lx, 0.27, lz);
      lg.add(leg);
    }
    lg.add(body, saddle, neck, snout, ears);
    group.add(lg);
    llamaVisuals.set(id, lg);
  });

  // 3B4. Breakable Cyan Slurp Barrels (+10 Shield when smashed or shot)
  const slurpBarrels: WorldSlurpBarrelSpawn[] = [];
  const barrelVisuals = new Map<string, THREE.Group>();
  const barrelCoords = compact
    ? [
        { x: -10, z: -14 },
        { x: 14, z: -20 },
      ]
    : [
        { x: -10, z: -13 },
        { x: 16, z: 15 },
        { x: -60, z: -56 },
        { x: 60, z: -50 },
        { x: 68, z: 54 },
        { x: -62, z: 60 },
      ];
  const slurpMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#06B6D4',
      emissive: '#38BDF8',
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.45,
    }),
  );
  const slurpRimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.4, metalness: 0.7 }));
  barrelCoords.forEach((bc, idx) => {
    const id = `slurp_barrel_${idx + 1}`;
    const by = getTerrainHeightAt(bc.x, bc.z, islandSeed, compact, layout.radius, biome);
    slurpBarrels.push({ id, x: bc.x, y: by, z: bc.z });
    const bg = new THREE.Group();
    bg.position.set(bc.x, by + 0.06, bc.z);
    const drum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.48, 0.48, 1.15, 14)), slurpMat);
    drum.position.y = 0.58;
    drum.castShadow = true;
    const bandA = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.51, 0.51, 0.1, 14)), slurpRimMat);
    bandA.position.y = 0.28;
    const bandB = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.51, 0.51, 0.1, 14)), slurpRimMat);
    bandB.position.y = 0.88;
    bg.add(drum, bandA, bandB);
    group.add(bg);
    barrelVisuals.set(id, bg);
  });

  // 3B5. Dedicated Fortnite Radial-Blue Lobby Stage Pedestal (visible only in Lobby exhibition mode)
  const lobbyStageGroup = new THREE.Group();
  const lobbyBaseY = getTerrainHeightAt(0, -26, islandSeed, compact, layout.radius, biome);
  lobbyStageGroup.position.set(0, lobbyBaseY, -26);
  lobbyStageGroup.visible = false;

  const pedestalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: getLobbyPedestalTexture(maxAniso),
      emissive: '#1D4ED8',
      emissiveIntensity: 0.35,
      roughness: 0.35,
      metalness: 0.3,
    }),
  );
  const podiumDisc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.78, 2.1, 0.2, 36)), pedestalMat);
  podiumDisc.position.y = 0.02;
  podiumDisc.receiveShadow = true;
  const podiumRim = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(1.88, 0.048, 10, 48)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#38BDF8' })),
  );
  podiumRim.rotation.x = Math.PI / 2;
  podiumRim.position.y = 0.13;
  const podiumInnerRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.95, 1.02, 36)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#BAE6FD', transparent: true, opacity: 0.72, side: THREE.DoubleSide })),
  );
  podiumInnerRing.rotation.x = -Math.PI / 2;
  podiumInnerRing.position.y = 0.125;
  const podiumGlowDisc = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(1.92, 2.65, 36)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })),
  );
  podiumGlowDisc.rotation.x = -Math.PI / 2;
  podiumGlowDisc.position.y = 0.025;
  lobbyStageGroup.add(podiumDisc, podiumRim, podiumInnerRing, podiumGlowDisc);
  group.add(lobbyStageGroup);

  // 3C. Glowing Golden & Rare Blue Chests
  const goldChestMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      emissive: '#F59E0B',
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.72,
    }),
  );
  const rareChestMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0284C7',
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.82,
    }),
  );
  const chestBandMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FEF08A', roughness: 0.3, metalness: 0.6 }));

  const chestVisuals: ArenaChestVisual[] = layout.chests.map((ch) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(ch.x, ch.y, ch.z);
    const bodyMat = ch.rare ? rareChestMat : goldChestMat;

    const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.25, 0.62, 0.84)), bodyMat);
    base.position.y = 0.31;
    base.castShadow = true;
    const clasp = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.22, 0.9)), chestBandMat);
    clasp.position.y = 0.58;

    const lidGroup = new THREE.Group();
    lidGroup.position.set(0, 0.62, -0.42);
    const lid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.28, 0.28, 0.86)), bodyMat);
    lid.position.set(0, 0.14, 0.42);
    lidGroup.add(lid);

    const beacon = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16, 0.38, 6.5, 10)),
      trackMat(
        new THREE.MeshBasicMaterial({
          color: ch.rare ? '#38BDF8' : '#FACC15',
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        }),
      ),
    );
    beacon.position.y = 3.25;

    cGroup.add(base, clasp, lidGroup, beacon);
    group.add(cGroup);
    return { id: ch.id, rare: ch.rare, group: cGroup, lidGroup, beacon, active: true };
  });

  // 4. World Loot Props + Dynamic Pool for Chest Explosions
  const lootVisuals: ArenaLootVisual[] = layout.lootSpawns.map((sp) => {
    const { group: lGroup, spinGroup, beacon } = createLootProp(sp, trackGeo, trackMat);
    group.add(lGroup);
    return {
      id: sp.id,
      kind: sp.kind,
      group: lGroup,
      spinGroup,
      beacon,
      x: sp.x,
      y: sp.y,
      z: sp.z,
      active: true,
    };
  });

  const dynamicLootPool: Array<{
    group: THREE.Group;
    spinGroup: THREE.Group;
    gunMesh: THREE.Group;
    ammoMesh: THREE.Group;
    shieldMesh: THREE.Group;
    medkitMesh: THREE.Group;
    bandageMesh: THREE.Group;
    genericMesh: THREE.Mesh;
    meshMat: THREE.MeshStandardMaterial;
    ringMat: THREE.MeshBasicMaterial;
    beaconMat: THREE.MeshBasicMaterial;
    active: boolean;
  }> = [];
  const dynGunDarkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.42, metalness: 0.65 }));
  const dynAmmoMat = trackMat(new THREE.MeshStandardMaterial({ color: '#3F6212', roughness: 0.55, metalness: 0.35 }));
  const dynAmmoBandMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.4, metalness: 0.4 }));
  const dynWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.38 }));
  const dynRedMat = trackMat(new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.38 }));
  const dynCapMat = trackMat(new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.35, metalness: 0.65 }));

  const dynGunBodyGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.14, 0.66));
  const dynGunBarrelGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.036, 0.42, 8));
  const dynGunGripGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.22, 0.1));
  const dynAmmoBoxGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.22, 0.24));
  const dynAmmoStripeGeo = trackGeo(new THREE.BoxGeometry(0.38, 0.05, 0.26));
  const dynShieldBodyGeo = trackGeo(new THREE.CylinderGeometry(0.13, 0.14, 0.28, 10));
  const dynShieldCapGeo = trackGeo(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 8));
  const dynMedBoxGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.18, 0.3));
  const dynMedCrossAGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.03, 0.06));
  const dynMedCrossBGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.03, 0.2));
  const dynBandageGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.16, 12));
  const dynGenericGeo = trackGeo(new THREE.BoxGeometry(0.44, 0.28, 0.44));
  const dynRingGeo = trackGeo(new THREE.RingGeometry(0.44, 0.65, 16));
  const dynBeaconGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.14, 4.2, 8));

  for (let i = 0; i < 64; i++) {
    const dGroup = new THREE.Group();
    dGroup.visible = false;
    const spinGroup = new THREE.Group();
    spinGroup.position.y = 0.65;
    const meshMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#F59E0B',
        emissive: '#F59E0B',
        emissiveIntensity: 0.65,
        roughness: 0.32,
        metalness: 0.48,
      }),
    );

    const gunMesh = new THREE.Group();
    const gBody = new THREE.Mesh(dynGunBodyGeo, meshMat);
    const gBarrel = new THREE.Mesh(dynGunBarrelGeo, dynGunDarkMat);
    gBarrel.rotation.x = Math.PI / 2;
    gBarrel.position.set(0, 0.03, 0.42);
    const gGrip = new THREE.Mesh(dynGunGripGeo, dynGunDarkMat);
    gGrip.position.set(0, -0.14, -0.12);
    gGrip.rotation.x = -0.2;
    gunMesh.add(gBody, gBarrel, gGrip);

    const ammoMesh = new THREE.Group();
    const aBox = new THREE.Mesh(dynAmmoBoxGeo, dynAmmoMat);
    const aStripe = new THREE.Mesh(dynAmmoStripeGeo, dynAmmoBandMat);
    aStripe.position.y = 0.04;
    ammoMesh.add(aBox, aStripe);

    const shieldMesh = new THREE.Group();
    const sBody = new THREE.Mesh(dynShieldBodyGeo, meshMat);
    const sCap = new THREE.Mesh(dynShieldCapGeo, dynCapMat);
    sCap.position.y = 0.18;
    shieldMesh.add(sBody, sCap);

    const medkitMesh = new THREE.Group();
    const mBox = new THREE.Mesh(dynMedBoxGeo, dynWhiteMat);
    const mCA = new THREE.Mesh(dynMedCrossAGeo, dynRedMat);
    mCA.position.y = 0.1;
    const mCB = new THREE.Mesh(dynMedCrossBGeo, dynRedMat);
    mCB.position.y = 0.1;
    medkitMesh.add(mBox, mCA, mCB);

    const bandageMesh = new THREE.Group();
    const bRoll = new THREE.Mesh(dynBandageGeo, dynWhiteMat);
    bRoll.rotation.z = Math.PI / 2;
    bandageMesh.add(bRoll);

    const genericMesh = new THREE.Mesh(dynGenericGeo, meshMat);

    spinGroup.add(gunMesh, ammoMesh, shieldMesh, medkitMesh, bandageMesh, genericMesh);

    const ringMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#F59E0B', transparent: true, opacity: 0.8, side: THREE.DoubleSide }),
    );
    const ring = new THREE.Mesh(dynRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    const beaconMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#F59E0B', transparent: true, opacity: 0.28, depthWrite: false }),
    );
    const beacon = new THREE.Mesh(dynBeaconGeo, beaconMat);
    beacon.position.y = 2.1;
    dGroup.add(spinGroup, ring, beacon);
    group.add(dGroup);
    dynamicLootPool.push({
      group: dGroup,
      spinGroup,
      gunMesh,
      ammoMesh,
      shieldMesh,
      medkitMesh,
      bandageMesh,
      genericMesh,
      meshMat,
      ringMat,
      beaconMat,
      active: false,
    });
  }

  // 5. Flying 3D Fortnite Battle Bus + Hot Air Balloon
  const busGroup = new THREE.Group();
  busGroup.visible = false;
  const busBlueMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.38, metalness: 0.35 }));
  const busYellowMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.35, metalness: 0.25 }));
  const busGlassMat = trackMat(new THREE.MeshStandardMaterial({ color: '#7DD3FC', emissive: '#38BDF8', emissiveIntensity: 0.45 }));
  const busBalloonMat = trackMat(new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.55 }));

  const busBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.8, 3.0, 9.6)), busBlueMat);
  const busStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.92, 0.55, 9.7)), busYellowMat);
  busStripe.position.y = -0.35;
  const busWindshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 1.15, 0.25)), busGlassMat);
  busWindshield.position.set(0, 0.55, 4.82);
  const busBalloon = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(5.2, 16, 14)), busBalloonMat);
  busBalloon.scale.set(1.0, 1.25, 1.0);
  busBalloon.position.set(0, 8.8, 0);
  const balloonBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(5.15, 0.35, 8, 24)), busYellowMat);
  balloonBand.rotation.x = Math.PI / 2;
  balloonBand.position.set(0, 8.8, 0);
  const flame = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.9, 2.2, 8)),
    trackMat(new THREE.MeshBasicMaterial({ color: '#FB923C' })),
  );
  flame.rotation.x = Math.PI;
  flame.position.set(0, 3.0, 0);
  busGroup.add(busBody, busStripe, busWindshield, busBalloon, balloonBand, flame);
  group.add(busGroup);

  // 6. Towering Purple Fortnite Storm Cylinder + Ground Ring
  const stormMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: stormTex,
      color: '#C084FC',
      transparent: true,
      opacity: 0.17,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    }),
  );
  const stormCylinder = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1, 1, 160, 64, 1, true)),
    stormMat,
  );
  stormCylinder.position.set(layout.laserCenterX, 70, layout.laserCenterZ);
  stormCylinder.scale.set(layout.laserStartRadius, 1, layout.laserStartRadius);
  group.add(stormCylinder);

  const stormGroundRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#C084FC',
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    }),
  );
  const stormGroundRing = new THREE.Mesh(
    trackGeo(new THREE.RingGeometry(0.985, 1.015, 72)),
    stormGroundRingMat,
  );
  stormGroundRing.rotation.x = -Math.PI / 2;
  stormGroundRing.position.set(layout.laserCenterX, 0.8, layout.laserCenterZ);
  stormGroundRing.scale.set(layout.laserStartRadius, layout.laserStartRadius, 1);
  group.add(stormGroundRing);

  // 7. Hologram Cyan Blueprint Preview (Wall, Floor, Stairs, Cone)
  const blueprintMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.42,
      wireframe: false,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const blueprintGroup = new THREE.Group();
  blueprintGroup.visible = false;
  const bpBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1, 1, 1)), blueprintMat);
  bpBox.position.y = 0.5;
  const bpCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.7, 1, 4)), blueprintMat);
  bpCone.rotation.y = Math.PI * 0.25;
  bpCone.position.y = 0.5;
  bpCone.visible = false;
  blueprintGroup.add(bpBox, bpCone);
  group.add(blueprintGroup);

  // 8. Pooled Destructible Build Pieces (Wall, Stairs, Floor, Cone, Bunker) with Wood/Brick/Metal textures
  const builtWallPoolSize = 72;
  const unitBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));
  const unitConeGeo = trackGeo(new THREE.ConeGeometry(0.7, 1, 4));
  const buildWoodMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: woodTex, roughness: 0.68, metalness: 0.08 }),
  );
  const buildBrickMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: brickTex, roughness: 0.78, metalness: 0.06 }),
  );
  const buildMetalMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#FFFFFF', map: metalTex, roughness: 0.34, metalness: 0.72 }),
  );
  const buildFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.45, metalness: 0.6 }));
  const bunkerWallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#64748B',
      emissive: '#38BDF8',
      emissiveIntensity: 0.28,
      roughness: 0.3,
      metalness: 0.75,
    }),
  );

  interface PooledBuildPiece {
    root: THREE.Group;
    wallGroup: THREE.Group;
    stairsGroup: THREE.Group;
    floorGroup: THREE.Group;
    coneGroup: THREE.Group;
    bunkerGroup: THREE.Group;
    wallPanel: THREE.Mesh;
    floorPanel: THREE.Mesh;
    coneMesh: THREE.Mesh;
    stairTreads: THREE.Mesh[];
    hitCollider: THREE.Mesh;
  }

  const invisibleHitMat = trackMat(
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  const buildPool: PooledBuildPiece[] = [];

  for (let i = 0; i < builtWallPoolSize; i++) {
    const root = new THREE.Group();
    root.visible = false;
    root.position.set(0, -999, 0);

    const wallGroup = new THREE.Group();
    const wallPanel = new THREE.Mesh(unitBoxGeo, buildWoodMat);
    wallPanel.position.y = 0.5;
    wallPanel.castShadow = true;
    wallPanel.receiveShadow = true;
    const wTopRail = new THREE.Mesh(unitBoxGeo, buildFrameMat);
    wTopRail.scale.set(1.03, 0.07, 1.25);
    wTopRail.position.y = 0.96;
    wallGroup.add(wallPanel, wTopRail);

    const stairsGroup = new THREE.Group();
    const stairTreads: THREE.Mesh[] = [];
    const stepCount = 7;
    for (let s = 0; s < stepCount; s++) {
      const t = (s + 0.5) / stepCount;
      const tread = new THREE.Mesh(unitBoxGeo, buildWoodMat);
      tread.scale.set(0.96, 1 / stepCount, 1 / stepCount + 0.04);
      tread.position.set(0, t, -0.5 + t);
      tread.castShadow = true;
      tread.receiveShadow = true;
      stairsGroup.add(tread);
      stairTreads.push(tread);
    }

    const floorGroup = new THREE.Group();
    const floorPanel = new THREE.Mesh(unitBoxGeo, buildWoodMat);
    floorPanel.position.y = 0.5;
    floorPanel.castShadow = true;
    floorPanel.receiveShadow = true;
    floorGroup.add(floorPanel);

    const coneGroup = new THREE.Group();
    const coneMesh = new THREE.Mesh(unitConeGeo, buildWoodMat);
    coneMesh.rotation.y = Math.PI * 0.25;
    coneMesh.position.y = 0.5;
    coneMesh.castShadow = true;
    coneMesh.receiveShadow = true;
    coneGroup.add(coneMesh);

    const bunkerGroup = new THREE.Group();
    const bPanel = new THREE.Mesh(unitBoxGeo, bunkerWallMat);
    bPanel.position.y = 0.5;
    bPanel.castShadow = true;
    bPanel.receiveShadow = true;
    bunkerGroup.add(bPanel);

    const hitCollider = new THREE.Mesh(unitBoxGeo, invisibleHitMat);
    hitCollider.position.set(0, 0.5, 0);
    collidableMeshes.push(hitCollider);

    root.add(wallGroup, stairsGroup, floorGroup, coneGroup, bunkerGroup, hitCollider);
    group.add(root);
    buildPool.push({
      root,
      wallGroup,
      stairsGroup,
      floorGroup,
      coneGroup,
      bunkerGroup,
      wallPanel,
      floorPanel,
      coneMesh,
      stairTreads,
      hitCollider,
    });
  }

  return {
    group,
    layout,
    collidableMeshes,
    lootVisuals,
    llamas,
    slurpBarrels,
    setLaserState(radius: number, centerX: number, centerZ: number, time: number) {
      const r = Math.max(2, radius);
      stormCylinder.position.set(centerX, 70, centerZ);
      stormCylinder.scale.set(r, 1, r);
      stormTex.offset.y = -(time * 0.14) % 1;
      stormMat.opacity = 0.17 + Math.sin(time * 4.5) * 0.03;

      const groundY = getTerrainHeightAt(centerX, centerZ, islandSeed, compact, layout.radius, biome) + 0.35;
      stormGroundRing.position.set(centerX, groundY, centerZ);
      stormGroundRing.scale.set(r, r, 1);
    },
    setStormVisible(visible: boolean) {
      stormCylinder.visible = visible;
      stormGroundRing.visible = visible;
    },
    setLobbyMode(active: boolean) {
      lobbyStageGroup.visible = active;
    },
    setBusPose(pose, time = 0) {
      if (!pose) {
        busGroup.visible = false;
        return;
      }
      busGroup.visible = true;
      busGroup.position.set(pose.x, pose.y + Math.sin(time * 2.2) * 0.45, pose.z);
      busGroup.rotation.y = pose.yaw;
    },
    setBlueprintPreview(preview) {
      if (!preview) {
        blueprintGroup.visible = false;
        return;
      }
      blueprintGroup.visible = true;
      blueprintGroup.position.set(preview.x, preview.y, preview.z);
      blueprintGroup.rotation.y = preview.yaw;
      blueprintGroup.scale.set(preview.width, preview.height, preview.depth);
      const isCone = preview.shape === 'cone';
      bpBox.visible = !isCone;
      bpCone.visible = isCone;
    },
    syncBuiltWalls(walls: BuiltWallSegment[]) {
      for (let i = 0; i < buildPool.length; i++) {
        const slot = buildPool[i];
        const w = walls[i];
        if (!w || w.hp <= 0) {
          slot.root.visible = false;
          slot.root.position.set(0, -999, 0);
          slot.root.scale.set(0.001, 0.001, 0.001);
          continue;
        }
        slot.root.visible = true;
        slot.root.position.set(w.x, w.y, w.z);
        slot.root.rotation.y = w.yaw ?? 0;
        slot.root.scale.set(w.width, w.height, w.depth);

        const shape = w.kind === 'bunker' ? 'bunker' : w.shape ?? 'wall';
        const mat =
          w.material === 'metal' ? buildMetalMat : w.material === 'brick' ? buildBrickMat : buildWoodMat;
        slot.wallPanel.material = mat;
        slot.floorPanel.material = mat;
        slot.coneMesh.material = mat;
        for (const tr of slot.stairTreads) tr.material = mat;

        slot.wallGroup.visible = shape === 'wall';
        slot.stairsGroup.visible = shape === 'stairs';
        slot.floorGroup.visible = shape === 'floor';
        slot.coneGroup.visible = shape === 'cone';
        slot.bunkerGroup.visible = shape === 'bunker';
      }
    },
    syncLootActive(activeIds: Set<string>, extraSpawns: LootSpawn[] = []) {
      for (const lv of lootVisuals) {
        lv.active = activeIds.has(lv.id);
        lv.group.visible = lv.active;
      }
      for (let i = 0; i < dynamicLootPool.length; i++) {
        const slot = dynamicLootPool[i];
        const sp = extraSpawns[i];
        if (!sp) {
          slot.active = false;
          slot.group.visible = false;
          continue;
        }
        slot.active = true;
        slot.group.visible = true;
        slot.group.position.set(sp.x, sp.y, sp.z);
        const col = getLootAccent(sp.kind, sp.gunId, sp.rarity);
        slot.meshMat.color.set(col);
        slot.meshMat.emissive.set(col);
        slot.ringMat.color.set(col);
        slot.beaconMat.color.set(col);
        const isGun = sp.kind === 'gun';
        const isAmmo = sp.kind === 'ammo';
        const isShield = sp.kind === 'mini_shield' || sp.kind === 'big_shield' || sp.kind === 'chug_splash';
        const isMedkit = sp.kind === 'medkit';
        const isBandage = sp.kind === 'bandage';
        slot.gunMesh.visible = isGun;
        slot.ammoMesh.visible = isAmmo;
        slot.shieldMesh.visible = isShield;
        slot.medkitMesh.visible = isMedkit;
        slot.bandageMesh.visible = isBandage;
        slot.genericMesh.visible = !isGun && !isAmmo && !isShield && !isMedkit && !isBandage;
      }
    },
    syncChestsActive(activeIds: Set<string>) {
      for (const cv of chestVisuals) {
        const isOpen = !activeIds.has(cv.id);
        cv.active = !isOpen;
        cv.lidGroup.rotation.x = isOpen ? -1.15 : 0;
        cv.beacon.visible = !isOpen;
      }
    },
    syncHarvestNodes(nodes: HarvestNode[], highlightId: string | null = null) {
      const byId = new Map(nodes.map((n) => [n.id, n]));
      for (const [id, hv] of harvestVisuals) {
        const node = byId.get(id);
        if (!node || node.hp <= 0) {
          hv.group.visible = false;
          continue;
        }
        hv.group.visible = true;
        const frac = 0.78 + 0.22 * (node.hp / Math.max(1, node.maxHp));
        hv.group.scale.setScalar(frac);
        hv.weakRing.visible = highlightId === id;
      }
    },
    syncLlamas(activeIds: Set<string>) {
      for (const [id, lg] of llamaVisuals) {
        lg.visible = activeIds.has(id);
      }
    },
    syncSlurpBarrels(activeIds: Set<string>) {
      for (const [id, bg] of barrelVisuals) {
        bg.visible = activeIds.has(id);
      }
    },
    updateBushOverlap(activeBushId: string | null) {
      for (const [id, bv] of bushVisuals) {
        const inside = id === activeBushId;
        const targetOp = inside ? 0.38 : 1.0;
        if (Math.abs(bv.mat.opacity - targetOp) > 0.01) {
          bv.mat.opacity = targetOp;
          bv.darkMat.opacity = targetOp;
        }
      }
    },
    update(time: number) {
      cloudGroup.rotation.y = time * 0.004;
      podiumRim.scale.setScalar(1 + Math.sin(time * 2.5) * 0.018);
      for (const hv of harvestVisuals.values()) {
        if (hv.weakRing.visible) {
          hv.weakRing.scale.setScalar(1 + Math.sin(time * 7) * 0.16);
        }
      }
      for (let i = 0; i < lootVisuals.length; i++) {
        const lv = lootVisuals[i];
        if (!lv.active) continue;
        lv.spinGroup.rotation.y = time * 1.9 + i * 0.6;
        lv.spinGroup.position.y = 0.62 + Math.sin(time * 2.8 + i) * 0.14;
        lv.beacon.rotation.y = time * 0.8;
      }
      for (let i = 0; i < dynamicLootPool.length; i++) {
        const dl = dynamicLootPool[i];
        if (!dl.active) continue;
        dl.spinGroup.rotation.y = time * 2.2 + i * 0.5;
        dl.spinGroup.position.y = 0.62 + Math.sin(time * 3.0 + i) * 0.14;
      }
      for (let i = 0; i < chestVisuals.length; i++) {
        const cv = chestVisuals[i];
        if (!cv.active) continue;
        cv.beacon.scale.x = 1 + Math.sin(time * 3.5 + i) * 0.15;
        cv.beacon.scale.z = cv.beacon.scale.x;
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
