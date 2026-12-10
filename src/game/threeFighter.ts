import * as THREE from 'three';
import { ARMOR_SETS, CRED_COSMETICS, EMERALD_VAULT_ITEMS, PREMADE_SKINS } from './catalog';
import { createPatternedArmorTexture, getCarbonWeaveTexture, getContactShadowTexture } from './threeTextures';
import { FighterLoadout } from './types';

export type FighterPose = 'idle' | 'run' | 'jump' | 'light' | 'heavy' | 'dash' | 'parry' | 'stun' | 'ko';

export interface FighterRig3D {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  torso: THREE.Group;
  headGroup: THREE.Group;
  leftShoulder: THREE.Group;
  leftForearm: THREE.Group;
  rightShoulder: THREE.Group;
  rightForearm: THREE.Group;
  leftHip: THREE.Group;
  leftShin: THREE.Group;
  rightHip: THREE.Group;
  rightShin: THREE.Group;
  petGroup: THREE.Group | null;
  auraRing: THREE.Mesh | null;
  parryShield: THREE.Mesh;
  weaponTrailLeft: THREE.Mesh;
  weaponTrailRight: THREE.Mesh;
  weaponTrailKick: THREE.Mesh;
  armorMeshes: THREE.Mesh[];
  contactShadow: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  setArmorBroken: (broken: boolean) => void;
  setCloaked: (cloaked: boolean) => void;
  setHitFlash: (amount: number) => void;
  dispose: () => void;
}

function resolvePalette(loadout: FighterLoadout) {
  const premade = PREMADE_SKINS.find((s) => s.id === loadout.skinId);
  const armorSkin = EMERALD_VAULT_ITEMS.find((i) => i.id === loadout.armorSkinId);

  let chassisColor = loadout.chassisColor || '#3B5998';
  let secondaryColor = '#273142';
  let coreColor = loadout.coreColor || '#F59E0B';
  let headColor = chassisColor;
  let eyeColor = coreColor;

  if (premade) {
    chassisColor = premade.primary;
    secondaryColor = premade.secondary;
    coreColor = premade.accent;
    headColor = premade.primary;
    eyeColor = premade.eyeColor;
  } else if (loadout.skinId === 'custom_studio' && loadout.customSkin) {
    chassisColor = loadout.customSkin.frontPrimary;
    secondaryColor = loadout.customSkin.frontSecondary;
    coreColor = loadout.customSkin.backSecondary;
    headColor = loadout.customSkin.headColor;
    eyeColor = loadout.customSkin.eyeColor;
  }

  if (armorSkin && armorSkin.id !== 'as_standard' && armorSkin.color) {
    secondaryColor = armorSkin.secondaryColor || secondaryColor;
  }

  return { chassisColor, secondaryColor, coreColor, headColor, eyeColor, armorSkin };
}

function createBeveledPlateGeometry(w: number, h: number, d: number, bevel = 0.02): THREE.ExtrudeGeometry {
  const hw = Math.max(0.02, w / 2 - bevel);
  const hh = Math.max(0.02, h / 2 - bevel);
  const shape = new THREE.Shape();
  shape.moveTo(-hw * 0.84, -hh);
  shape.lineTo(hw * 0.84, -hh);
  shape.lineTo(hw, hh * 0.42);
  shape.lineTo(hw * 0.74, hh);
  shape.lineTo(-hw * 0.74, hh);
  shape.lineTo(-hw, hh * 0.42);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.02, d - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

function createHumanTorsoGeometry(isGirl: boolean): THREE.LatheGeometry {
  // Smooth continuous anatomical silhouette from pelvis (y=0) to collar (y=0.58)
  const pts = isGirl
    ? [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.145, 0.02),
        new THREE.Vector2(0.152, 0.1),
        new THREE.Vector2(0.112, 0.22), // slender natural waist
        new THREE.Vector2(0.132, 0.34),
        new THREE.Vector2(0.165, 0.44), // contoured upper ribcage
        new THREE.Vector2(0.155, 0.54),
        new THREE.Vector2(0.085, 0.58),
        new THREE.Vector2(0.0, 0.58),
      ]
    : [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.152, 0.02),
        new THREE.Vector2(0.158, 0.1),
        new THREE.Vector2(0.142, 0.22), // athletic trim waist
        new THREE.Vector2(0.172, 0.36),
        new THREE.Vector2(0.205, 0.47), // broad V-taper chest
        new THREE.Vector2(0.188, 0.55),
        new THREE.Vector2(0.095, 0.59),
        new THREE.Vector2(0.0, 0.59),
      ];
  return new THREE.LatheGeometry(pts, 18);
}

export function buildFighterRig3D(loadout: FighterLoadout): FighterRig3D {
  const isGirl = loadout.frame === 'girl';
  const armorDef = ARMOR_SETS.find((a) => a.id === loadout.armorId) ?? ARMOR_SETS[0];
  const palette = resolvePalette(loadout);
  const carbonBump = getCarbonWeaveTexture();

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];
  const armorMeshes: THREE.Mesh[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Warm lifelike human skin
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isGirl ? '#EABFA0' : '#E0AC86',
      roughness: 0.54,
      metalness: 0.02,
    }),
  );
  hitFlashMaterials.push(skinMat);

  // Athletic combat jacket / upper outfit
  const chassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.chassisColor,
      roughness: 0.46,
      metalness: 0.32,
      bumpMap: carbonBump,
      bumpScale: 0.01,
    }),
  );
  hitFlashMaterials.push(chassisMat);

  // Tactical athletic pants
  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#232B3A',
      roughness: 0.68,
      metalness: 0.12,
      bumpMap: carbonBump,
      bumpScale: 0.015,
    }),
  );
  hitFlashMaterials.push(pantsMat);

  const gloveLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#191E28',
      roughness: 0.5,
      metalness: 0.15,
    }),
  );

  let armorMap: THREE.Texture | null = null;
  if (
    (palette.armorSkin && palette.armorSkin.id !== 'as_standard') ||
    loadout.skinId === 'custom_studio'
  ) {
    const pCol =
      palette.armorSkin && palette.armorSkin.id !== 'as_standard'
        ? palette.armorSkin.color || palette.chassisColor
        : loadout.customSkin.frontPrimary;
    const sCol =
      palette.armorSkin && palette.armorSkin.id !== 'as_standard'
        ? palette.armorSkin.secondaryColor || palette.secondaryColor
        : loadout.customSkin.frontSecondary;
    const patKey =
      palette.armorSkin && palette.armorSkin.id !== 'as_standard'
        ? palette.armorSkin.id
        : loadout.customSkin.frontPattern;
    armorMap = createPatternedArmorTexture(patKey, pCol, sCol);
    textures.push(armorMap);
  }

  const armorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: armorMap ? '#FFFFFF' : palette.secondaryColor,
      ...(armorMap ? { map: armorMap } : {}),
      roughness: Math.max(0.28, armorDef.roughness),
      metalness: Math.min(0.7, armorDef.metalness),
      bumpMap: carbonBump,
      bumpScale: 0.01,
    }),
  );
  hitFlashMaterials.push(armorMat);

  const coreMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.coreColor,
      emissive: palette.coreColor,
      emissiveIntensity: 1.5,
      roughness: 0.2,
      metalness: 0.2,
    }),
  );

  const commMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.headColor,
      roughness: 0.3,
      metalness: 0.65,
    }),
  );

  const eyeIrisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: palette.eyeColor,
      emissive: palette.eyeColor,
      emissiveIntensity: 0.45,
      roughness: 0.15,
      metalness: 0.08,
    }),
  );

  const scleraMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F8FAFC',
      roughness: 0.2,
      metalness: 0.0,
    }),
  );

  const darkEyeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#111318',
      roughness: 0.25,
      metalness: 0.05,
    }),
  );

  const lipMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: isGirl ? '#BE6B6B' : '#A96B56',
      roughness: 0.5,
      metalness: 0.0,
    }),
  );

  const hipHeight = 0.92;
  const shoulderHalf = isGirl ? 0.195 : 0.245;
  const chestDepth = isGirl ? 0.21 : 0.24;
  const limbRadius = isGirl ? 0.054 : 0.068;

  // Seamless Sculpted Pelvis & Pants Waistband
  const pelvis = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(isGirl ? 0.146 : 0.15, isGirl ? 0.152 : 0.152, 0.16, 16)),
    pantsMat,
  );
  pelvis.scale.set(1.06, 1, 0.78);
  pelvis.position.y = hipHeight;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  // Tactical Belt / Flared Hip Tasset
  if (armorDef.id !== 'unplated') {
    if (isGirl) {
      const tassetGeo = trackGeo(createBeveledPlateGeometry(0.1, 0.2, 0.17, 0.012));
      const tassetLeft = new THREE.Mesh(tassetGeo, armorMat);
      tassetLeft.position.set(-0.158, hipHeight - 0.03, 0);
      tassetLeft.rotation.z = 0.24;
      tassetLeft.castShadow = true;
      const tassetRight = new THREE.Mesh(tassetGeo, armorMat);
      tassetRight.position.set(0.158, hipHeight - 0.03, 0);
      tassetRight.rotation.z = -0.24;
      tassetRight.castShadow = true;
      bodyPivot.add(tassetLeft, tassetRight);
      armorMeshes.push(tassetLeft, tassetRight);
    } else {
      const beltPlate = new THREE.Mesh(
        trackGeo(createBeveledPlateGeometry(0.33, 0.075, 0.23, 0.014)),
        armorMat,
      );
      beltPlate.position.y = hipHeight + 0.04;
      beltPlate.castShadow = true;
      bodyPivot.add(beltPlate);
      armorMeshes.push(beltPlate);
    }
  }

  // Torso Group (continuous anatomical LatheGeometry compressed slightly front-to-back)
  const torso = new THREE.Group();
  torso.position.y = hipHeight + 0.03;
  bodyPivot.add(torso);

  const upperTorsoMesh = new THREE.Mesh(
    trackGeo(createHumanTorsoGeometry(isGirl)),
    chassisMat,
  );
  upperTorsoMesh.scale.set(1.08, 1.0, 0.72);
  upperTorsoMesh.castShadow = true;
  torso.add(upperTorsoMesh);

  // Tactical Collar & Energy Core Emblem
  const collarRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(0.088, 0.022, 8, 16)),
    chassisMat,
  );
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.set(0, 0.56, 0.005);
  torso.add(collarRing);

  const spineAccent = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.036, 0.26, 0.025)),
    coreMat,
  );
  spineAccent.position.set(0, 0.34, isGirl ? -0.115 : -0.14);
  torso.add(spineAccent);

  const chestCore = new THREE.Mesh(
    trackGeo(new THREE.OctahedronGeometry(isGirl ? 0.044 : 0.052, 0)),
    coreMat,
  );
  chestCore.position.set(0, 0.38, isGirl ? 0.125 : 0.148);
  chestCore.scale.set(1, 1.25, 0.4);
  torso.add(chestCore);

  // Breakable Tactical Vest Plate
  if (armorDef.id !== 'unplated') {
    const chestArmor = new THREE.Mesh(
      trackGeo(
        createBeveledPlateGeometry(
          isGirl ? 0.28 : 0.34,
          isGirl ? 0.21 : 0.25,
          isGirl ? 0.24 : 0.28,
          0.02,
        ),
      ),
      armorMat,
    );
    chestArmor.position.set(0, isGirl ? 0.36 : 0.38, 0.005);
    chestArmor.castShadow = true;
    torso.add(chestArmor);
    armorMeshes.push(chestArmor);
  }

  // Human Head, Neck, Expressive Face & Hair
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.57;
  torso.add(headGroup);

  const neck = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.054, 0.068, 0.11, 14)),
    skinMat,
  );
  neck.position.y = 0.04;
  neck.castShadow = true;
  headGroup.add(neck);

  const headRadius = isGirl ? 0.124 : 0.132;
  const cranium = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(headRadius, 18, 16)),
    skinMat,
  );
  cranium.scale.set(0.86, 1.04, 0.96);
  cranium.position.y = 0.2;
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Sculpted Human Jawline & Chin
  const jaw = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(headRadius * 0.72, 14, 12)),
    skinMat,
  );
  jaw.scale.set(isGirl ? 0.76 : 0.86, 0.9, 0.9);
  jaw.position.set(0, 0.13, 0.024);
  headGroup.add(jaw);

  // Ears & Sleek Side Ear-Comms (leaves forehead & eyes completely open!)
  const earGeo = trackGeo(new THREE.SphereGeometry(0.025, 8, 8));
  const commGeo = trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.018, 10));
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(earGeo, skinMat);
    ear.scale.set(0.45, 1.1, 0.7);
    ear.position.set(side * headRadius * 0.86, 0.19, -0.01);
    const comm = new THREE.Mesh(commGeo, commMat);
    comm.rotation.z = Math.PI / 2;
    comm.position.set(side * headRadius * 0.92, 0.19, -0.01);
    headGroup.add(ear, comm);
  }

  // Sculpted Human Nose
  const nose = new THREE.Mesh(
    trackGeo(new THREE.ConeGeometry(0.016, 0.042, 6)),
    skinMat,
  );
  nose.rotation.x = Math.PI * 0.36;
  nose.position.set(0, 0.174, headRadius * 0.98);
  headGroup.add(nose);

  // Expressive Eyes (Sclera + Colored Iris + Pupil + Eyebrows)
  const scleraGeo = trackGeo(new THREE.SphereGeometry(0.024, 10, 10));
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.014, 10, 10));
  const pupilGeo = trackGeo(new THREE.SphereGeometry(0.0075, 8, 8));
  const browGeo = trackGeo(new THREE.BoxGeometry(0.044, 0.011, 0.015));

  for (const side of [-1, 1] as const) {
    const ex = side * (isGirl ? 0.039 : 0.043);
    const ey = 0.202;
    const ez = headRadius * 0.85;

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.08, isGirl ? 0.88 : 0.74, 0.55);
    sclera.position.set(ex, ey, ez);

    const iris = new THREE.Mesh(irisGeo, eyeIrisMat);
    iris.scale.set(1, 1, 0.55);
    iris.position.set(ex, ey, ez + 0.009);

    const pupil = new THREE.Mesh(pupilGeo, darkEyeMat);
    pupil.scale.set(1, 1, 0.6);
    pupil.position.set(ex, ey, ez + 0.013);

    const brow = new THREE.Mesh(browGeo, darkEyeMat);
    brow.position.set(ex, ey + 0.028, ez + 0.009);
    brow.rotation.z = side * (isGirl ? -0.13 : -0.18);

    headGroup.add(sclera, iris, pupil, brow);
  }

  // Mouth
  const mouth = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(isGirl ? 0.036 : 0.042, 0.009, 0.012)),
    lipMat,
  );
  mouth.position.set(0, 0.132, headRadius * 0.84);
  headGroup.add(mouth);

  // Natural Sculpted Human Hair (+ Vault Hair Overrides)
  const hairItem = EMERALD_VAULT_ITEMS.find((i) => i.id === loadout.hairId);
  const hasCustomHair = Boolean(hairItem && hairItem.id !== 'hair_none');
  const hairColor = hasCustomHair ? hairItem?.color || '#F59E0B' : isGirl ? '#35241D' : '#241D1A';
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: hairColor,
      roughness: 0.54,
      metalness: hasCustomHair ? 0.15 : 0.06,
    }),
  );

  const hairCrown = new THREE.Mesh(
    trackGeo(new THREE.SphereGeometry(headRadius * 1.07, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.62)),
    hairMat,
  );
  hairCrown.scale.set(0.9, 1.02, 1.03);
  hairCrown.position.set(0, 0.218, -0.014);
  hairCrown.rotation.x = -0.24;
  hairCrown.castShadow = true;
  headGroup.add(hairCrown);

  // Sculpted Front Hair Fringe (sits cleanly above eyebrows)
  const fringe = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.034, headRadius * 1.15, 4, 8)),
    hairMat,
  );
  fringe.rotation.z = Math.PI / 2 + (isGirl ? -0.12 : 0.08);
  fringe.position.set(isGirl ? 0.012 : 0, 0.285, headRadius * 0.64);
  headGroup.add(fringe);

  if (!hasCustomHair) {
    if (isGirl) {
      const lockGeo = trackGeo(new THREE.CapsuleGeometry(0.032, 0.18, 4, 8));
      const lockL = new THREE.Mesh(lockGeo, hairMat);
      lockL.position.set(-headRadius * 0.82, 0.13, -0.02);
      lockL.rotation.z = -0.14;
      const lockR = new THREE.Mesh(lockGeo, hairMat);
      lockR.position.set(headRadius * 0.82, 0.13, -0.02);
      lockR.rotation.z = 0.14;
      const backHair = new THREE.Mesh(
        trackGeo(new THREE.CapsuleGeometry(0.088, 0.18, 6, 12)),
        hairMat,
      );
      backHair.position.set(0, 0.14, -headRadius * 0.68);
      backHair.rotation.x = 0.16;
      headGroup.add(lockL, lockR, backHair);
    } else {
      // Swept layered athletic spikes
      for (let i = -1; i <= 1; i++) {
        const spike = new THREE.Mesh(
          trackGeo(new THREE.ConeGeometry(0.044, 0.11, 7)),
          hairMat,
        );
        spike.position.set(i * 0.038, 0.325, 0.01 - Math.abs(i) * 0.02);
        spike.rotation.set(0.42, 0, -i * 0.18);
        headGroup.add(spike);
      }
    }
  } else if (hairItem!.id === 'hair_ponytail' || hairItem!.id === 'hair_braid') {
    const tail = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.042, 0.28, 6, 10)), hairMat);
    tail.position.set(0, 0.14, -0.15);
    tail.rotation.x = 0.55;
    headGroup.add(tail);
  } else if (hairItem!.id === 'hair_twin_tails') {
    const tGeo = trackGeo(new THREE.CapsuleGeometry(0.036, 0.26, 6, 10));
    const tL = new THREE.Mesh(tGeo, hairMat);
    tL.position.set(-0.13, 0.11, -0.09);
    tL.rotation.set(0.32, 0, 0.34);
    const tR = new THREE.Mesh(tGeo, hairMat);
    tR.position.set(0.13, 0.11, -0.09);
    tR.rotation.set(0.32, 0, -0.34);
    headGroup.add(tL, tR);
  } else {
    const crest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.11, 0.22)), hairMat);
    crest.position.set(0, 0.32, -0.01);
    headGroup.add(crest);
  }

  if (isGirl) {
    const wingGeo = trackGeo(new THREE.BoxGeometry(0.065, 0.016, 0.038));
    const wingL = new THREE.Mesh(wingGeo, eyeIrisMat);
    wingL.position.set(-headRadius * 0.98, 0.23, 0.0);
    wingL.rotation.z = -0.38;
    const wingR = new THREE.Mesh(wingGeo, eyeIrisMat);
    wingR.position.set(headRadius * 0.98, 0.23, 0.0);
    wingR.rotation.z = 0.38;
    headGroup.add(wingL, wingR);
  }

  // Headgear
  const hgItem = CRED_COSMETICS.find((c) => c.id === loadout.headgearId);
  if (hgItem && hgItem.id !== 'hg_none') {
    if (hgItem.id === 'hg_winged' || hgItem.id === 'hg_kitsune_ears') {
      const earGeo = trackGeo(new THREE.ConeGeometry(0.034, 0.17, 5));
      const eL = new THREE.Mesh(earGeo, armorMat);
      eL.position.set(-0.095, 0.33, 0);
      eL.rotation.z = 0.34;
      const eR = new THREE.Mesh(earGeo, armorMat);
      eR.position.set(0.095, 0.33, 0);
      eR.rotation.z = -0.34;
      headGroup.add(eL, eR);
    } else if (hgItem.id === 'hg_oni_horns' || hgItem.id === 'hg_apex_crown') {
      const hornGeo = trackGeo(new THREE.ConeGeometry(0.026, 0.19, 8));
      const hL = new THREE.Mesh(hornGeo, coreMat);
      hL.position.set(-0.085, 0.33, 0.04);
      hL.rotation.set(0.35, 0, 0.32);
      const hR = new THREE.Mesh(hornGeo, coreMat);
      hR.position.set(0.085, 0.33, 0.04);
      hR.rotation.set(0.35, 0, -0.32);
      headGroup.add(hL, hR);
    } else if (hgItem.id === 'hg_halo_ring') {
      const halo = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.16, 0.015, 8, 24)),
        coreMat,
      );
      halo.position.set(0, 0.38, -0.02);
      halo.rotation.x = Math.PI / 2 - 0.15;
      headGroup.add(halo);
    }
  }

  // Face Accessories
  const faceItem = EMERALD_VAULT_ITEMS.find((i) => i.id === loadout.faceAccessoryId);
  if (faceItem && faceItem.id !== 'face_none') {
    const faceMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: faceItem.color || '#38BDF8',
        emissive: faceItem.color || '#38BDF8',
        emissiveIntensity: 0.75,
        roughness: 0.25,
        metalness: 0.65,
      }),
    );
    const mask = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.14, 0.055, 0.06, 0.01)), faceMat);
    mask.position.set(0, 0.132, headRadius * 0.9);
    headGroup.add(mask);
  }

  // Back Gear
  const bgItem = CRED_COSMETICS.find((i) => i.id === loadout.backGearId);
  const ebgItem = EMERALD_VAULT_ITEMS.find((i) => i.id === loadout.emeraldBackGearId);
  const activeBack = ebgItem && ebgItem.id !== 'ebg_none' ? ebgItem : bgItem;
  if (activeBack && activeBack.id !== 'bg_none' && activeBack.id !== 'ebg_none') {
    const backColor = activeBack.color || palette.coreColor;
    const wingMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: backColor,
        emissive: backColor,
        emissiveIntensity: activeBack.currency === 'emeralds' ? 0.9 : 0.35,
        roughness: 0.25,
        metalness: 0.78,
      }),
    );
    const pack = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.2, 0.22, 0.09, 0.014)), armorMat);
    pack.position.set(0, 0.38, -chestDepth * 0.64);
    torso.add(pack);

    const finGeo = trackGeo(createBeveledPlateGeometry(0.4, 0.095, 0.034, 0.01));
    const finL = new THREE.Mesh(finGeo, wingMat);
    finL.position.set(-0.25, 0.45, -chestDepth * 0.78);
    finL.rotation.set(0.15, -0.22, 0.38);
    const finR = new THREE.Mesh(finGeo, wingMat);
    finR.position.set(0.25, 0.45, -chestDepth * 0.78);
    finR.rotation.set(0.15, 0.22, -0.38);
    torso.add(finL, finR);
  }

  // Weapon FX Trails
  const trailItem = EMERALD_VAULT_ITEMS.find((i) => i.id === loadout.weaponTrailId);
  const trailColor = trailItem?.color || palette.coreColor;
  const trailMatLeft = trackMat(
    new THREE.MeshBasicMaterial({
      color: trailColor,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const trailMatRight = trackMat(
    new THREE.MeshBasicMaterial({
      color: trailColor,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  const trailMatKick = trackMat(
    new THREE.MeshBasicMaterial({
      color: trailColor,
      transparent: true,
      opacity: 0.0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );

  // Human Arms + Sculpted Forearms + Combat Gloves & Fists
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * shoulderHalf, 0.46, 0);
    torso.add(shoulder);

    const shoulderCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(limbRadius * 1.15, 12, 12)),
      chassisMat,
    );
    shoulder.add(shoulderCap);

    if (armorDef.id !== 'unplated') {
      const pauldron = new THREE.Mesh(
        trackGeo(
          createBeveledPlateGeometry(
            isGirl ? 0.125 : 0.155,
            isGirl ? 0.095 : 0.12,
            isGirl ? 0.145 : 0.175,
            0.015,
          ),
        ),
        armorMat,
      );
      pauldron.position.set(side * 0.032, 0.025, 0);
      pauldron.rotation.z = side * (isGirl ? -0.35 : -0.14);
      pauldron.castShadow = true;
      shoulder.add(pauldron);
      armorMeshes.push(pauldron);
    }

    const sleeve = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(limbRadius * 0.96, 0.09, 6, 10)),
      chassisMat,
    );
    sleeve.position.y = -0.065;
    shoulder.add(sleeve);

    const upperArmSkin = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(limbRadius * 0.82, 0.13, 6, 10)),
      skinMat,
    );
    upperArmSkin.position.y = -0.175;
    upperArmSkin.castShadow = true;
    shoulder.add(upperArmSkin);

    const forearm = new THREE.Group();
    forearm.position.y = -0.265;
    shoulder.add(forearm);

    const elbow = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(limbRadius * 0.76, 10, 10)),
      skinMat,
    );
    forearm.add(elbow);

    const lowerArmSkin = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(limbRadius * 0.74, 0.13, 6, 10)),
      skinMat,
    );
    lowerArmSkin.position.y = -0.095;
    lowerArmSkin.castShadow = true;
    forearm.add(lowerArmSkin);

    const wristWrap = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(limbRadius * 0.8, limbRadius * 0.76, 0.085, 10)),
      armorDef.id === 'unplated' ? gloveLeatherMat : armorMat,
    );
    wristWrap.position.y = -0.185;
    forearm.add(wristWrap);

    const fistGroup = new THREE.Group();
    fistGroup.position.y = -0.25;
    forearm.add(fistGroup);

    const palm = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(limbRadius * 1.42, 0.082, limbRadius * 1.56)),
      gloveLeatherMat,
    );
    const knuckles = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(limbRadius * 1.48, 0.03, limbRadius * 1.6)),
      coreMat,
    );
    knuckles.position.set(0, -0.02, 0.012);

    const thumb = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(limbRadius * 0.34, 0.032, 4, 6)),
      skinMat,
    );
    thumb.position.set(-side * limbRadius * 0.7, 0.0, 0.042);
    thumb.rotation.x = 0.65;
    fistGroup.add(palm, knuckles, thumb);

    const trailArc = new THREE.Mesh(
      trackGeo(new THREE.PlaneGeometry(0.14, 0.56)),
      side === -1 ? trailMatLeft : trailMatRight,
    );
    trailArc.position.set(0, -0.32, 0.16);
    trailArc.rotation.x = Math.PI / 4;
    forearm.add(trailArc);

    return { shoulder, forearm, trailArc };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Human Legs, Knees, Calves & Combat Boots
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * (isGirl ? 0.098 : 0.112), hipHeight - 0.04, 0);
    bodyPivot.add(hip);

    const thigh = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(limbRadius * 1.14, 0.26, 8, 12)),
      pantsMat,
    );
    thigh.position.y = -0.2;
    thigh.castShadow = true;
    hip.add(thigh);

    const shin = new THREE.Group();
    shin.position.y = -0.4;
    hip.add(shin);

    const kneeJoint = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(limbRadius * 0.92, 10, 10)),
      pantsMat,
    );
    shin.add(kneeJoint);

    const calf = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(limbRadius * (isGirl ? 0.88 : 1.0), 0.24, 8, 12)),
      pantsMat,
    );
    calf.position.y = -0.18;
    calf.castShadow = true;
    shin.add(calf);

    if (armorDef.id !== 'unplated') {
      const kneePlate = new THREE.Mesh(
        trackGeo(createBeveledPlateGeometry(limbRadius * 1.8, 0.115, limbRadius * 1.55, 0.013)),
        armorMat,
      );
      kneePlate.position.set(0, -0.02, 0.032);
      shin.add(kneePlate);
      armorMeshes.push(kneePlate);
    }

    const bootShaft = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(limbRadius * 0.96, limbRadius * 0.92, 0.15, 12)),
      gloveLeatherMat,
    );
    bootShaft.position.y = -0.32;
    shin.add(bootShaft);

    const bootToe = new THREE.Mesh(
      trackGeo(new THREE.CapsuleGeometry(limbRadius * 0.9, 0.095, 6, 10)),
      armorDef.id === 'unplated' ? gloveLeatherMat : armorMat,
    );
    bootToe.rotation.x = Math.PI / 2;
    bootToe.scale.set(1.05, 1.0, 0.72);
    bootToe.position.set(0, -0.415, 0.052);
    bootToe.castShadow = true;
    shin.add(bootToe);

    const bootSole = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(limbRadius * 2.0, 0.034, 0.23)),
      darkEyeMat,
    );
    bootSole.position.set(0, -0.448, 0.042);
    shin.add(bootSole);

    return { hip, shin };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const kickTrailArc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.18, 0.68)), trailMatKick);
  kickTrailArc.position.set(0, -0.36, 0.18);
  kickTrailArc.rotation.x = Math.PI / 3;
  rightLeg.shin.add(kickTrailArc);

  // Floating Orbital Pet
  let petGroup: THREE.Group | null = null;
  const petItem = EMERALD_VAULT_ITEMS.find((i) => i.id === loadout.petId);
  if (petItem && petItem.id !== 'pet_none') {
    petGroup = new THREE.Group();
    petGroup.position.set(0.58, 1.72, -0.2);
    const petMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: petItem.color || '#10B981',
        emissive: petItem.color || '#10B981',
        emissiveIntensity: 1.1,
        roughness: 0.2,
        metalness: 0.7,
      }),
    );
    const petCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), petMat);
    const petRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.16, 0.015, 6, 16)), armorMat);
    petGroup.add(petCore, petRing);
    root.add(petGroup);
  }

  // Combat Aura Ring
  let auraRing: THREE.Mesh | null = null;
  const auraItem = CRED_COSMETICS.find((i) => i.id === loadout.auraId);
  if (auraItem && auraItem.id !== 'aura_none') {
    const auraMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: auraItem.color || palette.coreColor,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    auraRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.55, 0.72, 24)), auraMat);
    auraRing.rotation.x = -Math.PI / 2;
    auraRing.position.y = 0.03;
    root.add(auraRing);
  }

  // Parry Shield Dome
  const parryMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.36,
      wireframe: true,
      depthWrite: false,
    }),
  );
  const parryShield = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(1.18, 1)), parryMat);
  parryShield.position.y = 1.05;
  parryShield.visible = false;
  root.add(parryShield);

  // Contact Shadow Disc
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    }),
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.66, 20)), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.015;
  root.add(contactShadow);

  return {
    root,
    bodyPivot,
    torso,
    headGroup,
    leftShoulder: leftArm.shoulder,
    leftForearm: leftArm.forearm,
    rightShoulder: rightArm.shoulder,
    rightForearm: rightArm.forearm,
    leftHip: leftLeg.hip,
    leftShin: leftLeg.shin,
    rightHip: rightLeg.hip,
    rightShin: rightLeg.shin,
    petGroup,
    auraRing,
    parryShield,
    weaponTrailLeft: leftArm.trailArc,
    weaponTrailRight: rightArm.trailArc,
    weaponTrailKick: kickTrailArc,
    armorMeshes,
    contactShadow,
    hitFlashMaterials,
    setArmorBroken(broken: boolean) {
      for (const m of armorMeshes) m.visible = !broken;
    },
    setCloaked(cloaked: boolean) {
      bodyPivot.visible = !cloaked;
      if (petGroup) petGroup.visible = !cloaked;
      if (auraRing) auraRing.visible = !cloaked;
    },
    setHitFlash(amount: number) {
      for (const mat of hitFlashMaterials) {
        if (amount > 0.02) {
          mat.emissive.setHex(0xffffff);
          mat.emissiveIntensity = amount * 1.1;
        } else {
          mat.emissive.setHex(0x000000);
          mat.emissiveIntensity = 0;
        }
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

export function animateFighterRig(
  rig: FighterRig3D,
  pose: FighterPose,
  time: number,
  stridePhase: number,
  actionProgress = 0,
  attackIndex = 0,
): void {
  rig.bodyPivot.position.set(0, 0, 0);
  rig.bodyPivot.rotation.set(0, 0, 0);
  rig.torso.position.y = 0.95;
  rig.torso.rotation.set(0, 0, 0);
  rig.headGroup.rotation.set(0, 0, 0);
  rig.leftShoulder.rotation.set(0, 0, 0);
  rig.leftForearm.rotation.set(0, 0, 0);
  rig.rightShoulder.rotation.set(0, 0, 0);
  rig.rightForearm.rotation.set(0, 0, 0);
  rig.leftHip.rotation.set(0, 0, 0);
  rig.leftShin.rotation.set(0, 0, 0);
  rig.rightHip.rotation.set(0, 0, 0);
  rig.rightShin.rotation.set(0, 0, 0);

  rig.parryShield.visible = pose === 'parry';
  const useLeftHand = pose === 'light' && attackIndex % 2 === 0;
  (rig.weaponTrailLeft.material as THREE.MeshBasicMaterial).opacity =
    pose === 'light' && useLeftHand ? 0.55 : 0.0;
  (rig.weaponTrailRight.material as THREE.MeshBasicMaterial).opacity =
    pose === 'light' && !useLeftHand ? 0.62 : 0.0;
  (rig.weaponTrailKick.material as THREE.MeshBasicMaterial).opacity =
    pose === 'heavy' ? 0.6 : 0.0;

  if (rig.petGroup) {
    rig.petGroup.position.y = 1.72 + Math.sin(time * 2.8) * 0.14;
    rig.petGroup.rotation.y = time * 1.6;
  }
  if (rig.auraRing) {
    rig.auraRing.rotation.z = time * 1.1;
  }

  if (pose === 'ko') {
    rig.bodyPivot.position.y = 0.22;
    rig.bodyPivot.rotation.x = -Math.PI / 2 + 0.12;
    rig.leftShoulder.rotation.set(0.35, 0, -0.55);
    rig.rightShoulder.rotation.set(-0.25, 0, 0.55);
    rig.leftHip.rotation.set(0.18, 0, -0.15);
    rig.rightHip.rotation.set(-0.1, 0, 0.22);
    return;
  }

  if (pose === 'idle') {
    const bounce = Math.sin(time * 3.4);
    const breath = Math.sin(time * 2.1);
    rig.bodyPivot.position.y = -0.04 + Math.abs(bounce) * 0.018;
    rig.torso.rotation.set(0.06, -0.34, 0);
    rig.headGroup.rotation.set(-0.04, 0.3, 0);
    rig.leftShoulder.rotation.set(-0.92 + breath * 0.05, 0.18, -0.22);
    rig.leftForearm.rotation.set(-1.52, 0, 0);
    rig.rightShoulder.rotation.set(-0.78 - breath * 0.04, -0.22, 0.22);
    rig.rightForearm.rotation.set(-1.68, 0, 0);
    rig.leftHip.rotation.set(-0.24, 0, -0.07);
    rig.leftShin.rotation.set(0.32, 0, 0);
    rig.rightHip.rotation.set(0.22, 0, 0.07);
    rig.rightShin.rotation.set(0.24, 0, 0);
    return;
  }

  if (pose === 'run') {
    const s = Math.sin(stridePhase);
    const c = Math.cos(stridePhase);
    rig.bodyPivot.position.y = -0.04 + Math.abs(c) * 0.065;
    rig.torso.rotation.set(0.22, -s * 0.2, 0);
    rig.headGroup.rotation.set(-0.14, s * 0.14, 0);
    rig.leftHip.rotation.set(s * 0.78, 0, -0.04);
    rig.leftShin.rotation.set(Math.max(0.12, -c * 0.95 + 0.25), 0, 0);
    rig.rightHip.rotation.set(-s * 0.78, 0, 0.04);
    rig.rightShin.rotation.set(Math.max(0.12, c * 0.95 + 0.25), 0, 0);
    rig.leftShoulder.rotation.set(-s * 0.82 - 0.15, 0.08, -0.14);
    rig.leftForearm.rotation.set(-1.42, 0, 0);
    rig.rightShoulder.rotation.set(s * 0.82 - 0.15, -0.08, 0.14);
    rig.rightForearm.rotation.set(-1.42, 0, 0);
    return;
  }

  if (pose === 'jump') {
    rig.torso.rotation.set(0.14, -0.15, 0);
    rig.headGroup.rotation.set(-0.08, 0.12, 0);
    rig.leftHip.rotation.set(-0.72, 0, -0.08);
    rig.leftShin.rotation.set(1.05, 0, 0);
    rig.rightHip.rotation.set(-0.28, 0, 0.08);
    rig.rightShin.rotation.set(0.55, 0, 0);
    rig.leftShoulder.rotation.set(-1.05, 0.2, -0.35);
    rig.rightShoulder.rotation.set(-0.85, -0.2, 0.35);
    rig.leftForearm.rotation.set(-1.25, 0, 0);
    rig.rightForearm.rotation.set(-1.25, 0, 0);
    return;
  }

  if (pose === 'dash') {
    rig.torso.rotation.set(0.42, -0.2, 0);
    rig.headGroup.rotation.set(-0.28, 0.15, 0);
    rig.leftShoulder.rotation.set(0.62, 0, -0.25);
    rig.leftForearm.rotation.set(-0.65, 0, 0);
    rig.rightShoulder.rotation.set(0.62, 0, 0.25);
    rig.rightForearm.rotation.set(-0.65, 0, 0);
    rig.leftHip.rotation.set(0.45, 0, 0);
    rig.rightHip.rotation.set(-0.35, 0, 0);
    rig.leftShin.rotation.set(0.45, 0, 0);
    rig.rightShin.rotation.set(0.65, 0, 0);
    return;
  }

  if (pose === 'parry') {
    rig.bodyPivot.position.y = -0.05;
    rig.torso.rotation.set(0.08, -0.1, 0);
    rig.headGroup.rotation.set(0.22, 0.08, 0);
    rig.leftShoulder.rotation.set(-1.32, 0.35, -0.12);
    rig.leftForearm.rotation.set(-1.62, 0, 0);
    rig.rightShoulder.rotation.set(-1.32, -0.35, 0.12);
    rig.rightForearm.rotation.set(-1.62, 0, 0);
    rig.leftHip.rotation.set(-0.26, 0, -0.1);
    rig.leftShin.rotation.set(0.36, 0, 0);
    rig.rightHip.rotation.set(0.22, 0, 0.1);
    rig.rightShin.rotation.set(0.28, 0, 0);
    rig.parryShield.rotation.y = time * 2.5;
    return;
  }

  if (pose === 'light') {
    const p = Math.min(1, Math.max(0, actionProgress));
    const snap = p < 0.5 ? easeOutBack(p * 2) : Math.max(0, 1 - (p - 0.5) * 2);
    rig.bodyPivot.position.y = -0.05;

    if (useLeftHand) {
      rig.torso.rotation.set(0.14 * snap, 0.52 * snap, 0);
      rig.headGroup.rotation.set(-0.06, -0.45 * snap, 0);
      rig.leftShoulder.rotation.set(-0.92 - 0.65 * snap, -0.15 * snap, -0.12);
      rig.leftForearm.rotation.set(-1.5 + 1.42 * snap, 0, 0);
      rig.rightShoulder.rotation.set(-0.88, -0.25, 0.24);
      rig.rightForearm.rotation.set(-1.72, 0, 0);
    } else {
      rig.torso.rotation.set(0.22 * snap, -0.68 * snap, 0);
      rig.headGroup.rotation.set(-0.08, 0.58 * snap, 0);
      rig.rightShoulder.rotation.set(-0.85 - 0.72 * snap, 0.18 * snap, 0.12);
      rig.rightForearm.rotation.set(-1.62 + 1.54 * snap, 0, 0);
      rig.leftShoulder.rotation.set(-0.95, 0.25, -0.24);
      rig.leftForearm.rotation.set(-1.7, 0, 0);
    }
    rig.leftHip.rotation.set(-0.28 - 0.12 * snap, 0, -0.08);
    rig.leftShin.rotation.set(0.36, 0, 0);
    rig.rightHip.rotation.set(0.28 + 0.14 * snap, 0, 0.08);
    rig.rightShin.rotation.set(0.26, 0, 0);
    return;
  }

  if (pose === 'heavy') {
    const p = Math.min(1, Math.max(0, actionProgress));
    let chamber = 0;
    let extend = 0;
    if (p < 0.32) {
      chamber = p / 0.32;
      extend = 0;
    } else if (p < 0.68) {
      chamber = 1;
      extend = Math.sin(((p - 0.32) / 0.36) * Math.PI);
    } else {
      chamber = Math.max(0, 1 - (p - 0.68) / 0.32);
      extend = 0;
    }

    rig.bodyPivot.position.y = -0.03 + chamber * 0.04;
    rig.torso.rotation.set(-0.22 * chamber - 0.12 * extend, -0.62 * chamber - 0.25 * extend, 0.28 * chamber);
    rig.headGroup.rotation.set(0.18 * chamber, 0.58 * chamber, -0.18 * chamber);

    rig.rightHip.rotation.set(-1.32 * chamber - 0.28 * extend, 0, 0.26 * chamber + 0.14 * extend);
    rig.rightShin.rotation.set(1.65 * chamber - 1.56 * extend, 0, 0);

    rig.leftHip.rotation.set(-0.12 * chamber, 0, -0.1);
    rig.leftShin.rotation.set(0.22, 0, 0);

    rig.leftShoulder.rotation.set(-0.98, 0.24, -0.32);
    rig.leftForearm.rotation.set(-1.55, 0, 0);
    rig.rightShoulder.rotation.set(-0.65, -0.25, 0.38);
    rig.rightForearm.rotation.set(-1.45, 0, 0);
    return;
  }

  if (pose === 'stun') {
    rig.torso.rotation.set(-0.34, 0, Math.sin(time * 24) * 0.15);
    rig.headGroup.rotation.set(-0.42, 0, Math.sin(time * 28) * 0.12);
    rig.leftShoulder.rotation.set(-0.4, 0, -0.65);
    rig.leftForearm.rotation.set(-0.85, 0, 0);
    rig.rightShoulder.rotation.set(-0.4, 0, 0.65);
    rig.rightForearm.rotation.set(-0.85, 0, 0);
    rig.leftHip.rotation.set(0.14, 0, -0.1);
    rig.rightHip.rotation.set(0.14, 0, 0.1);
  }
}
