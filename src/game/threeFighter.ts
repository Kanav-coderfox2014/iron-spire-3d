import * as THREE from 'three';
import { getGliderDef, getPickaxeDef, getSkinDef, LOCKER_EXTRAS, RARITY_COLORS } from './catalog';
import { getGunDef } from './rules';
import {
  createArmTattooTexture,
  createWholeSkinSuitTexture,
  getCarbonWeaveTexture,
  getContactShadowTexture,
} from './threeTextures';
import { EmoteId, FighterLoadout, GunId, HealItemId, RarityTier } from './types';

export type FighterPose =
  | 'idle'
  | 'run'
  | 'jump'
  | 'light'
  | 'heavy'
  | 'shoot'
  | 'reload'
  | 'heal'
  | 'grapple'
  | 'dash'
  | 'parry'
  | 'stun'
  | 'ko'
  | 'skydive'
  | 'glider'
  | 'pickaxe'
  | 'slide'
  | 'crawl'
  | 'build'
  | 'emote';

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
  gunGroup: THREE.Group;
  pickaxeGroup: THREE.Group;
  gliderGroup: THREE.Group;
  gunBarrel: THREE.Mesh;
  gunBody: THREE.Mesh;
  gunAccent: THREE.Mesh;
  muzzleFlash: THREE.Mesh;
  auraRing: THREE.Mesh | null;
  parryShield: THREE.Mesh;
  weaponTrailLeft: THREE.Mesh;
  weaponTrailRight: THREE.Mesh;
  weaponTrailKick: THREE.Mesh;
  contactShadow: THREE.Mesh;
  hitFlashMaterials: THREE.MeshStandardMaterial[];
  setGunVisual: (gunId: GunId, drawn: boolean, rarity?: RarityTier) => void;
  setActiveTool: (mode: 'pickaxe' | 'gun' | 'heal' | 'build', gunId?: GunId | null, rarity?: RarityTier) => void;
  setHealProp: (healId: HealItemId | null) => void;
  setGliderOpen: (open: boolean) => void;
  setMuzzleFlash: (amount: number) => void;
  setHitFlash: (amount: number) => void;
  dispose: () => void;
  // Internal animation prop hooks
  _activeHealId?: HealItemId | null;
  _healProps?: {
    miniPot: THREE.Group;
    bigPot: THREE.Group;
    chugSplash: THREE.Group;
    splashRing: THREE.Mesh;
    medkit: THREE.Group;
    medkitLid: THREE.Group;
    bandageRoll: THREE.Mesh;
    bandageWrap: THREE.Mesh;
  };
  _lHandGroup?: THREE.Group;
}

function createAnatomicalLathe(pts: ReadonlyArray<readonly [number, number]>, segs = 18): THREE.LatheGeometry {
  // Points MUST ascend in Y so LatheGeometry outward normals stay consistent
  return new THREE.LatheGeometry(
    pts.map(([r, y]) => new THREE.Vector2(Math.max(0.0001, r), y)),
    segs,
  );
}

function createHumanTorsoGeometry(isFemale = false): THREE.LatheGeometry {
  if (isFemale) {
    // Distinct feminine hourglass silhouette: flared hips, narrow tapered waist, contoured chest, slimmer shoulders
    return createAnatomicalLathe(
      [
        [0.0, 0.0],
        [0.16, 0.018],
        [0.168, 0.082],
        [0.104, 0.21],
        [0.146, 0.34],
        [0.168, 0.43],
        [0.144, 0.54],
        [0.068, 0.585],
        [0.0, 0.59],
      ],
      22,
    );
  }
  return createAnatomicalLathe(
    [
      [0.0, 0.0],
      [0.146, 0.018],
      [0.152, 0.09],
      [0.138, 0.21],
      [0.172, 0.34],
      [0.208, 0.46],
      [0.184, 0.545],
      [0.082, 0.585],
      [0.0, 0.59],
    ],
    22,
  );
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

const _suitTexCache = new Map<string, THREE.CanvasTexture>();
const _tattooTexCache = new Map<string, THREE.CanvasTexture>();

function getCachedSuitTexture(
  skinId: FighterLoadout['skinId'],
  primary: string,
  secondary: string,
  accent: string,
): THREE.CanvasTexture {
  const key = `${skinId}|${primary}|${secondary}|${accent}`;
  let tex = _suitTexCache.get(key);
  if (!tex) {
    tex = createWholeSkinSuitTexture(skinId, primary, secondary, accent);
    _suitTexCache.set(key, tex);
  }
  return tex;
}

function getCachedTattooTexture(skinTone: string): THREE.CanvasTexture {
  let tex = _tattooTexCache.get(skinTone);
  if (!tex) {
    tex = createArmTattooTexture(skinTone);
    _tattooTexCache.set(skinTone, tex);
  }
  return tex;
}

export function buildFighterRig3D(
  loadout: FighterLoadout,
  options?: { castShadows?: boolean },
): FighterRig3D {
  const enableShadows = options?.castShadows !== false;
  const skin = getSkinDef(loadout.skinId);
  const bodyType = skin.bodyType ?? 'male';
  const isFemale = bodyType === 'female';
  const hairStyle = skin.hairStyle ?? (isFemale ? 'ponytail' : 'short_swept');
  const headwear = skin.headwear ?? 'none';
  const accessory = skin.accessory ?? 'none';
  const outfitStyle = skin.outfitStyle ?? 'tactical';

  const isPeely = skin.id === 'peely' || skin.id === 'shop_banana_split';
  const isKnight = headwear === 'helmet_knight' || skin.id === 'blue_squire' || skin.id === 'black_knight';
  const isMechHelm = headwear === 'helmet_mech' || skin.id === 'omega' || skin.id === 'crimson_vanguard';
  const isFullHelmet = isKnight || isMechHelm || headwear === 'fish_head';
  const isCrimsonArmor = skin.id === 'crimson_vanguard';
  const isArmored = outfitStyle === 'armor' || isKnight || isCrimsonArmor || skin.id === 'omega' || skin.id === 'galaxy';
  const isHooded = headwear === 'hood';
  const isRecruitSleeveless =
    outfitStyle === 'tank_cargo' || skin.id === 'jonesy_default' || skin.id === 'stw_commando' || skin.id === 'azure_mystic';
  const carbonBump = getCarbonWeaveTexture();

  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const hitFlashMaterials: THREE.MeshStandardMaterial[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared cached texture so 50 identical-skin rigs upload only ONE GPU texture
  const suitTex = getCachedSuitTexture(skin.id, skin.primary, skin.secondary, skin.accent);

  const actualFaceSkinTone = skin.id === 'midas' ? '#E4C7B2' : skin.skinTone;
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: actualFaceSkinTone,
      roughness: 0.48,
      metalness: skin.id === 'galaxy' ? 0.25 : 0.02,
      ...(skin.id === 'galaxy' ? { emissive: '#312E81', emissiveIntensity: 0.25 } : {}),
    }),
  );
  hitFlashMaterials.push(skinMat);

  let tattooArmMat: THREE.MeshStandardMaterial | null = null;
  if (skin.id === 'jonesy_default' || skin.id === 'stw_commando' || skin.id === 'midas') {
    const tattooTex = getCachedTattooTexture(actualFaceSkinTone);
    tattooArmMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FFFFFF',
        map: tattooTex,
        roughness: 0.48,
        metalness: 0.02,
      }),
    );
    hitFlashMaterials.push(tattooArmMat);
  }

  const suitMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#FFFFFF',
      map: suitTex,
      roughness: isArmored ? 0.34 : 0.62,
      metalness: isArmored ? 0.48 : 0.08,
      bumpMap: carbonBump,
      bumpScale: 0.012,
      ...(skin.id === 'galaxy' ? { emissive: '#4C1D95', emissiveIntensity: 0.32 } : {}),
    }),
  );
  hitFlashMaterials.push(suitMat);

  const sleeveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: skin.id === 'midas' ? '#F8FAFC' : isPeely ? '#111827' : skin.primary,
      roughness: isArmored ? 0.34 : isPeely ? 0.42 : 0.62,
      metalness: isArmored ? 0.48 : isPeely ? 0.14 : 0.08,
      ...(skin.id === 'galaxy' ? { emissive: '#4C1D95', emissiveIntensity: 0.32 } : {}),
    }),
  );
  hitFlashMaterials.push(sleeveMat);

  const goldHandMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#F59E0B',
      roughness: 0.16,
      metalness: 0.9,
    }),
  );
  hitFlashMaterials.push(goldHandMat);

  const pantsMat = trackMat(
    new THREE.MeshStandardMaterial({
      color:
        skin.id === 'midas'
          ? '#18181B'
          : skin.id === 'jonesy_default'
          ? skin.secondary
          : skin.id === 'paragon_cape'
          ? skin.primary
          : skin.id === 'azure_mystic'
          ? '#F1F5F9'
          : isPeely
          ? '#111827'
          : skin.secondary,
      roughness: isArmored ? 0.38 : isPeely ? 0.44 : 0.72,
      metalness: isArmored ? 0.4 : isPeely ? 0.12 : 0.05,
      bumpMap: carbonBump,
      bumpScale: 0.014,
    }),
  );
  hitFlashMaterials.push(pantsMat);

  const accentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: skin.accent,
      emissive: skin.accent,
      emissiveIntensity:
        skin.id === 'omega' || skin.id === 'galaxy' || skin.id === 'raven' || isCrimsonArmor ? 0.85 : 0.16,
      roughness: 0.28,
      metalness: 0.45,
    }),
  );

  const gloveMat = trackMat(
    new THREE.MeshStandardMaterial({
      color:
        skin.id === 'midas'
          ? '#F59E0B'
          : skin.id === 'jonesy_default'
          ? '#3F4A31'
          : isCrimsonArmor
          ? '#B91C1C'
          : skin.id === 'paragon_cape'
          ? '#DC2626'
          : '#1E293B',
      roughness: skin.id === 'midas' || isCrimsonArmor ? 0.25 : 0.55,
      metalness: skin.id === 'midas' || isCrimsonArmor ? 0.75 : 0.12,
    }),
  );

  const kicksDef =
    loadout.kicksId && loadout.kicksId !== 'kicks_none'
      ? LOCKER_EXTRAS.find((i) => i.id === loadout.kicksId && i.category === 'kicks')
      : undefined;
  const hasCustomKicks = Boolean(kicksDef);
  const kicksPrimary = kicksDef?.color ?? null;
  const kicksSecondary = kicksDef?.secondaryColor ?? '#F8FAFC';

  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color:
        kicksPrimary ??
        (skin.id === 'midas'
          ? '#111827'
          : isPeely
          ? '#09090B'
          : skin.id === 'brite_bomber'
          ? '#EC4899'
          : skin.id === 'jonesy_default'
          ? '#3B2F26'
          : skin.id === 'paragon_cape'
          ? '#DC2626'
          : skin.id === 'crimson_vanguard'
          ? '#B91C1C'
          : skin.secondary),
      roughness: hasCustomKicks ? 0.28 : isPeely ? 0.24 : 0.52,
      metalness: hasCustomKicks ? 0.2 : isArmored ? 0.45 : isPeely ? 0.15 : 0.12,
    }),
  );

  const shoeSoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: hasCustomKicks
        ? '#F8FAFC'
        : skin.id === 'citadel_warden'
        ? '#EC4899'
        : skin.id === 'jonesy_default' || isPeely
        ? '#1E293B'
        : '#F8FAFC',
      roughness: hasCustomKicks ? 0.36 : 0.55,
      metalness: 0.04,
    }),
  );

  const shoeAccentMat = hasCustomKicks
    ? trackMat(
        new THREE.MeshStandardMaterial({
          color: kicksSecondary,
          emissive: kicksSecondary,
          emissiveIntensity: 0.48,
          roughness: 0.25,
          metalness: 0.3,
        }),
      )
    : null;

  const shoeLaceMat = hasCustomKicks
    ? trackMat(
        new THREE.MeshStandardMaterial({
          color: '#FFFFFF',
          roughness: 0.5,
          metalness: 0.05,
        }),
      )
    : null;

  const eyeIrisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: skin.eyeColor,
      emissive: skin.eyeColor,
      emissiveIntensity:
        skin.id === 'raven' ||
        skin.id === 'black_knight' ||
        skin.id === 'omega' ||
        skin.id === 'galaxy' ||
        isCrimsonArmor ||
        skin.id === 'azure_mystic'
          ? 1.15
          : 0.2,
      roughness: 0.18,
      metalness: 0.05,
    }),
  );

  const scleraMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.2 }));
  const darkMat = trackMat(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.35, metalness: 0.12 }));
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: skin.hairColor,
      roughness: 0.52,
      metalness: skin.id === 'galaxy' ? 0.35 : 0.05,
      ...(skin.id === 'galaxy' ? { emissive: '#6D28D9', emissiveIntensity: 0.4 } : {}),
    }),
  );

  const hipHeight = 0.92;
  const shoulderHalf = isFemale
    ? isArmored ? 0.2 : 0.184
    : isArmored || skin.id === 'jonesy_default' || skin.id === 'paragon_cape' || skin.id === 'shop_meowscles'
    ? 0.248
    : 0.236;
  const chestDepth = isFemale ? 0.215 : 0.235;
  const limbRadius = isFemale ? 0.052 : 0.064;

  // Pelvis & Utility Belt (noticeably wider hips on female silhouettes!)
  const pelvis = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(isFemale ? 0.146 : 0.15, isFemale ? 0.172 : 0.154, 0.165, 16)),
    skin.id === 'paragon_cape' ? shoeMat : pantsMat,
  );
  pelvis.scale.set(isFemale ? 1.12 : 1.05, 1, isFemale ? 0.84 : 0.78);
  pelvis.position.y = hipHeight;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  if (!isPeely) {
    const belt = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(isFemale ? 0.132 : 0.16, isFemale ? 0.136 : 0.16, 0.052, 16)),
      skin.id === 'paragon_cape' ? goldHandMat : darkMat,
    );
    belt.scale.set(isFemale ? 1.08 : 1.09, 1, 0.8);
    belt.position.y = hipHeight + 0.052;
    bodyPivot.add(belt);

    const beltBuckle = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.064, 0.044, 0.026)),
      skin.id === 'paragon_cape' ? goldHandMat : accentMat,
    );
    beltBuckle.position.set(0, hipHeight + 0.052, isFemale ? 0.112 : 0.128);
    bodyPivot.add(beltBuckle);
  }

  // Torso Group
  const torso = new THREE.Group();
  torso.position.y = hipHeight + 0.03;
  bodyPivot.add(torso);

  if (isPeely) {
    // Agent Peely (Officer Peels): ripe yellow banana torso in tailored black tuxedo jacket,
    // crisp white pleated dress shirt V-front, satin lapels, black bow tie & gold pocket square
    const bananaBody = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.185, 0.76, 8, 16)), suitMat);
    bananaBody.position.set(0, 0.47, 0.0);
    bananaBody.rotation.y = Math.PI;
    bananaBody.scale.set(1.0, 1.0, 0.92);
    bananaBody.castShadow = true;
    torso.add(bananaBody);

    const tuxMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.36, metalness: 0.16 }),
    );
    const lapelMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#09090B', roughness: 0.22, metalness: 0.28 }),
    );
    const shirtMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.55, metalness: 0.02 }),
    );

    // Sculpted tuxedo jacket wrap around lower torso
    const tuxJacket = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.188, 0.172, 0.48, 16)), tuxMat);
    tuxJacket.scale.set(1.04, 1, 0.95);
    tuxJacket.position.set(0, 0.22, 0);
    tuxJacket.castShadow = true;
    torso.add(tuxJacket);

    // Crisp white dress shirt V-front insert
    const shirtV = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.092, 0.27, 4)), shirtMat);
    shirtV.scale.set(1.05, 1, 0.32);
    shirtV.rotation.set(0, Math.PI * 0.25, Math.PI);
    shirtV.position.set(0, 0.335, 0.166);
    torso.add(shirtV);

    // Satin tuxedo lapels framing shirt V-front
    for (const s of [-1, 1] as const) {
      const lapel = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.042, 0.25, 0.024, 0.005)), lapelMat);
      lapel.position.set(s * 0.056, 0.335, 0.168);
      lapel.rotation.set(-0.04, s * -0.18, s * -0.26);
      torso.add(lapel);
    }

    // 3D black bow tie (knot + left/right wings)
    const bowKnot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.024, 0.022, 0.024)), lapelMat);
    bowKnot.position.set(0, 0.435, 0.185);
    const bowWingGeo = trackGeo(new THREE.ConeGeometry(0.026, 0.048, 4));
    const bowL = new THREE.Mesh(bowWingGeo, lapelMat);
    bowL.position.set(-0.032, 0.435, 0.183);
    bowL.rotation.z = -Math.PI / 2;
    const bowR = new THREE.Mesh(bowWingGeo, lapelMat);
    bowR.position.set(0.032, 0.435, 0.183);
    bowR.rotation.z = Math.PI / 2;
    torso.add(bowKnot, bowL, bowR);

    // Gold pocket square + lapel pin + twin suit buttons
    const pocketSquare = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.044, 0.022, 0.014)), goldHandMat);
    pocketSquare.position.set(0.105, 0.34, 0.165);
    pocketSquare.rotation.z = -0.14;
    const lapelPin = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.01, 8, 8)), goldHandMat);
    lapelPin.position.set(-0.072, 0.38, 0.182);
    torso.add(pocketSquare, lapelPin);

    for (const by of [0.19, 0.12]) {
      const btn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.014, 8)), goldHandMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(0, by, 0.175);
      torso.add(btn);
    }

    // Subtle shoulder jacket pad collar around upper banana waist line
    const tuxTrim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.186, 0.016, 8, 18)), lapelMat);
    tuxTrim.rotation.x = Math.PI / 2;
    tuxTrim.scale.set(1.03, 0.94, 1);
    tuxTrim.position.set(0, 0.455, 0);
    torso.add(tuxTrim);
  } else {
    const upperTorsoMesh = new THREE.Mesh(trackGeo(createHumanTorsoGeometry(isFemale)), suitMat);
    // LatheGeometry places u=0.5 (x=128 canvas center) at -Z; rotate PI so chest emblems face +Z front
    upperTorsoMesh.rotation.y = Math.PI;
    upperTorsoMesh.scale.set(
      isFemale ? 1.02 : skin.id === 'jonesy_default' || skin.id === 'paragon_cape' || skin.id === 'shop_meowscles' ? 1.15 : 1.08,
      1.0,
      isFemale ? 0.78 : 0.77,
    );
    upperTorsoMesh.castShadow = true;
    torso.add(upperTorsoMesh);

    // Subtle contoured chest sculpt on female silhouettes so they clearly read feminine from every angle
    if (isFemale && !isArmored) {
      const bustGeo = trackGeo(new THREE.SphereGeometry(0.068, 12, 10));
      for (const s of [-1, 1] as const) {
        const b = new THREE.Mesh(bustGeo, suitMat);
        b.scale.set(1.06, 0.86, 0.78);
        b.position.set(s * 0.062, 0.405, 0.118);
        torso.add(b);
      }
    }

    const collarBand = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(isFemale ? 0.074 : 0.086, 0.022, 8, 16)), accentMat);
    collarBand.rotation.x = Math.PI / 2;
    collarBand.position.set(0, 0.565, 0.004);
    torso.add(collarBand);

    // Universal Outfit Silhouettes so every skin has unique 3D clothing geometry!
    if (outfitStyle === 'dress_skirt') {
      const skirtMat = trackMat(new THREE.MeshStandardMaterial({ color: skin.secondary, roughness: 0.55, side: THREE.DoubleSide }));
      const skirt = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.145, 0.275, 0.34, 18, 1, true)), skirtMat);
      skirt.scale.set(1.08, 1, 0.86);
      skirt.position.set(0, -0.05, 0);
      skirt.castShadow = true;
      const skirtTrim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.258, 0.012, 6, 20)), accentMat);
      skirtTrim.rotation.x = Math.PI / 2;
      skirtTrim.scale.set(1.08, 0.86, 1);
      skirtTrim.position.set(0, -0.21, 0);
      torso.add(skirt, skirtTrim);
    } else if (outfitStyle === 'coat') {
      // Tailored split-hem trench coat / duster (straight panels + open front + back vent + lapels — NOT a skirt!)
      const coatMat = trackMat(new THREE.MeshStandardMaterial({ color: skin.primary, roughness: 0.56, metalness: 0.08, side: THREE.DoubleSide }));
      const lapelMat = trackMat(new THREE.MeshStandardMaterial({ color: skin.secondary, roughness: 0.52, metalness: 0.1 }));
      for (const s of [-1, 1] as const) {
        // Front vertical coat flaps framing the legs with an open center split
        const frontPanel = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.11, 0.38, 0.032, 0.006)), coatMat);
        frontPanel.position.set(s * 0.112, -0.09, chestDepth * 0.52);
        frontPanel.rotation.set(0.03, s * -0.1, s * 0.03);
        frontPanel.castShadow = true;
        // Side tailored coat panels running straight down from hips
        const sidePanel = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.032, 0.4, 0.21, 0.006)), coatMat);
        sidePanel.position.set(s * 0.172, -0.1, 0);
        sidePanel.rotation.z = s * 0.035;
        sidePanel.castShadow = true;
        // Rear coat tails with crisp center split vent
        const backTail = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.135, 0.44, 0.032, 0.006)), coatMat);
        backTail.position.set(s * 0.08, -0.12, -chestDepth * 0.52);
        backTail.rotation.set(0.07, 0, s * -0.02);
        backTail.castShadow = true;
        // Notched chest lapels & double-breasted buttons
        const lapel = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.055, 0.24, 0.025, 0.005)), lapelMat);
        lapel.position.set(s * 0.07, 0.41, chestDepth * 0.58);
        lapel.rotation.set(-0.06, s * -0.12, s * -0.22);
        const btn = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.011, 0.011, 0.014, 8)), accentMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(s * 0.048, 0.25, chestDepth * 0.62);
        torso.add(frontPanel, sidePanel, backTail, lapel, btn);
      }
      // Structured upturned collar wrapping back of neck
      const collar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.13, 0.075, 12, 1, true, Math.PI * 0.25, Math.PI * 1.5)), lapelMat);
      collar.rotation.y = Math.PI;
      collar.position.set(0, 0.545, -0.015);
      // Cinched trench belt with buckle
      const coatBelt = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.16, 0.022, 8, 18)), darkMat);
      coatBelt.rotation.x = Math.PI / 2;
      coatBelt.scale.set(1.06, 0.84, 1);
      coatBelt.position.set(0, 0.11, 0);
      const buckle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.044, 0.024)), accentMat);
      buckle.position.set(0, 0.11, chestDepth * 0.58);
      torso.add(collar, coatBelt, buckle);
    } else if (outfitStyle === 'hoodie') {
      const hoodRoll = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.125, 0.045, 10, 18)), accentMat);
      hoodRoll.rotation.x = Math.PI / 2 + 0.18;
      hoodRoll.position.set(0, 0.53, -0.025);
      const pouch = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.2, 0.11, 0.036, 0.012)), pantsMat);
      pouch.position.set(0, 0.16, 0.13);
      torso.add(hoodRoll, pouch);
    } else if (outfitStyle === 'ninja') {
      const scarfMat = trackMat(new THREE.MeshStandardMaterial({ color: skin.accent, emissive: skin.accent, emissiveIntensity: 0.2, roughness: 0.5 }));
      const highCollar = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.135, 0.09, 14)), scarfMat);
      highCollar.position.set(0, 0.56, 0);
      const sash = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.06, 0.36, 0.02, 0.006)), scarfMat);
      sash.position.set(0.055, -0.08, -0.14);
      sash.rotation.set(0.2, 0, -0.18);
      torso.add(highCollar, sash);
    } else if (outfitStyle === 'suit' && skin.id !== 'midas') {
      const tie = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.24, 0.02)), accentMat);
      tie.position.set(0, 0.36, chestDepth * 0.62);
      torso.add(tie);
    } else if (outfitStyle === 'cape_hero' && skin.id !== 'paragon_cape') {
      const capeMat = trackMat(new THREE.MeshStandardMaterial({ color: skin.secondary, roughness: 0.55, side: THREE.DoubleSide }));
      const cape = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.42, 0.84, 0.022, 0.006)), capeMat);
      cape.position.set(0, 0.12, -chestDepth * 0.68);
      cape.rotation.x = 0.14;
      cape.castShadow = true;
      torso.add(cape);
    } else if (outfitStyle === 'bomber') {
      const zip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.36, 0.016)), accentMat);
      zip.position.set(0, 0.3, chestDepth * 0.61);
      torso.add(zip);
    } else if (outfitStyle === 'mascot' && skin.id === 'shop_beef_boss') {
      // Bright orange chef apron
      const apronMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F97316', roughness: 0.6 }));
      const apron = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.24, 0.42, 0.03, 0.008)), apronMat);
      apron.position.set(0, 0.16, chestDepth * 0.58);
      torso.add(apron);
    }

    if (skin.id === 'jonesy_default') {
      // Tactical sage neck scarf draped smoothly in a triangular V-fold + silver dogtags
      const scarfMat = trackMat(new THREE.MeshStandardMaterial({ color: '#95A87D', roughness: 0.72, metalness: 0.04 }));
      const scarfRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.038, 10, 18)), scarfMat);
      scarfRing.rotation.x = Math.PI / 2 + 0.24;
      scarfRing.position.set(0, 0.556, 0.024);
      const scarfVDrape = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.105, 0.17, 4)), scarfMat);
      scarfVDrape.scale.set(1.15, 1.0, 0.45);
      scarfVDrape.rotation.set(0.32, Math.PI * 0.25, Math.PI);
      scarfVDrape.position.set(0, 0.485, 0.165);
      const tag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.026, 0.042, 0.01)), shoeSoleMat);
      tag.position.set(0.026, 0.39, 0.176);
      tag.rotation.z = 0.14;
      torso.add(scarfRing, scarfVDrape, tag);
    } else if (skin.id === 'midas') {
      // Dual golden shoulder pistol holsters under arms
      for (const s of [-1, 1] as const) {
        const holster = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.042, 0.12, 0.08, 0.008)), darkMat);
        holster.position.set(s * 0.19, 0.34, 0.02);
        const grip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.065, 0.055)), goldHandMat);
        grip.position.set(s * 0.195, 0.38, 0.048);
        grip.rotation.x = 0.35;
        torso.add(holster, grip);
      }
    } else if (isCrimsonArmor) {
      // Iron Man Mark 85 sculpted chest armor + glowing cyan circular Arc Reactor + gold bezel
      const chestPlate = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.33, 0.25, 0.26, 0.022)), suitMat);
      chestPlate.position.set(0, 0.37, 0.008);
      chestPlate.castShadow = true;
      const arcCore = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.044, 0.044, 0.03, 18)), eyeIrisMat);
      arcCore.rotation.x = Math.PI / 2;
      arcCore.position.set(0, 0.39, 0.142);
      const arcBezel = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.048, 0.009, 8, 18)), goldHandMat);
      arcBezel.position.set(0, 0.39, 0.152);
      torso.add(chestPlate, arcCore, arcBezel);
    } else if (skin.id === 'paragon_cape') {
      // Superman red-and-gold diamond S-crest + wide shoulder-draped crimson cape
      const capeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.62, side: THREE.DoubleSide }));
      const crestRim = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.152, 0.128, 0.022, 0.006)), capeMat);
      crestRim.position.set(0, 0.39, 0.142);
      crestRim.rotation.z = Math.PI;
      const crestGold = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.124, 0.1, 0.024, 0.004)), goldHandMat);
      crestGold.position.set(0, 0.39, 0.146);
      crestGold.rotation.z = Math.PI;
      const sTop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.015, 0.01)), capeMat);
      sTop.position.set(0, 0.416, 0.16);
      const sMid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.068, 0.014, 0.01)), capeMat);
      sMid.position.set(0, 0.392, 0.16);
      sMid.rotation.z = -0.32;
      const sBot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.014, 0.01)), capeMat);
      sBot.position.set(0, 0.368, 0.16);
      const capeCollar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.135, 0.026, 8, 16)), capeMat);
      capeCollar.rotation.x = Math.PI / 2 + 0.15;
      capeCollar.position.set(0, 0.545, -0.02);
      const heroCape = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.44, 0.86, 0.022, 0.006)), capeMat);
      heroCape.position.set(0, 0.12, -chestDepth * 0.68);
      heroCape.rotation.x = 0.12;
      heroCape.castShadow = true;
      torso.add(crestRim, crestGold, sTop, sMid, sBot, capeCollar, heroCape);
    } else if (skin.id === 'azure_mystic') {
      // Gilded skull-medallion belt
      for (let m = -2; m <= 2; m++) {
        const med = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.026, 8, 8)), goldHandMat);
        med.position.set(m * 0.064, 0.035, 0.122 - Math.abs(m) * 0.012);
        torso.add(med);
      }
    } else if (skin.id === 'stw_commando') {
      // Glowing cyan BluGlo canister on left waist
      const pack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 10)), eyeIrisMat);
      pack.position.set(0.175, 0.08, 0.03);
      torso.add(pack);
    } else if (isArmored) {
      const chestPlate = new THREE.Mesh(
        trackGeo(createBeveledPlateGeometry(isFemale ? 0.27 : 0.34, 0.23, isFemale ? 0.23 : 0.27, 0.02)),
        suitMat,
      );
      chestPlate.position.set(0, 0.37, 0.006);
      chestPlate.castShadow = true;
      torso.add(chestPlate);
    }
  }

  // Head Group (Whole-Skin Tailored Silhouette!)
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.57;
  torso.add(headGroup);

  const headRadius = 0.13;
  if (isPeely) {
    // Agent Peely curved banana crown + dark brown stem + suave angled eyebrows & confident smirk
    const topCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.145, 0.28, 12)), suitMat);
    topCone.position.set(0, 0.35, -0.02);
    topCone.rotation.x = -0.24;
    const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.045, 0.11, 8)), hairMat);
    stem.position.set(0, 0.485, -0.064);
    stem.rotation.x = -0.3;
    headGroup.add(topCone, stem);

    for (const side of [-1, 1] as const) {
      const pEye = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.026, 12, 10)), darkMat);
      pEye.scale.set(0.95, 1.15, 0.55);
      pEye.position.set(side * 0.048, 0.175, 0.174);
      const pCatch = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0068, 8, 8)), scleraMat);
      pCatch.position.set(side * 0.048 + 0.007, 0.184, 0.19);
      const pBrow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.046, 0.011, 0.014)), darkMat);
      pBrow.position.set(side * 0.049, 0.214, 0.182);
      pBrow.rotation.z = side * -0.18;
      headGroup.add(pEye, pCatch, pBrow);
    }
    const smile = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.034, 0.0068, 6, 14, Math.PI * 0.85)), darkMat);
    smile.rotation.z = Math.PI + 0.28;
    smile.position.set(0.004, 0.118, 0.178);
    headGroup.add(smile);
  } else {
    const neck = new THREE.Mesh(
      trackGeo(
        createAnatomicalLathe(
          [
            [0.068, 0.0],
            [0.056, 0.055],
            [0.053, 0.105],
            [0.058, 0.135],
          ],
          14,
        ),
      ),
      skinMat,
    );
    headGroup.add(neck);

    const headMat = isFullHelmet ? suitMat : skinMat;
    // Sculpted human cranium + natural cheekbones/jawline (softer oval jaw for female, stronger jaw for male)
    const cranium = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(headRadius, 22, 18)), headMat);
    cranium.scale.set(isFemale ? 0.85 : 0.89, 1.03, 0.94);
    cranium.position.y = 0.212;
    cranium.castShadow = true;
    headGroup.add(cranium);

    const jaw = new THREE.Mesh(
      trackGeo(
        createAnatomicalLathe(
          [
            [0.0001, 0.0],
            [isFemale ? 0.036 : 0.048, 0.012],
            [isFemale ? 0.068 : 0.08, 0.042],
            [isFemale ? 0.088 : 0.099, 0.078],
            [isFemale ? 0.096 : 0.105, 0.115],
            [0.0, 0.12],
          ],
          16,
        ),
      ),
      headMat,
    );
    jaw.scale.set(isFemale ? 0.88 : 0.95, 1.0, 0.95);
    jaw.position.set(0, 0.084, 0.018);
    jaw.castShadow = true;
    headGroup.add(jaw);

    if (isFullHelmet) {
      // Visor slit / faceplate & Glowing Eyes inside Knight / Omega / Crimson Vanguard Helmet
      if (isCrimsonArmor) {
        const faceplate = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.138, 0.155, 0.036, 0.008)), goldHandMat);
        faceplate.position.set(0, 0.195, headRadius * 0.86);
        const browSlot = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.014, 0.02)), suitMat);
        browSlot.position.set(0, 0.258, headRadius * 1.01);
        headGroup.add(faceplate, browSlot);
        for (const side of [-1, 1] as const) {
          const gEye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.015, 0.018)), eyeIrisMat);
          gEye.position.set(side * 0.034, 0.214, headRadius * 1.09);
          gEye.rotation.z = side * -0.14;
          headGroup.add(gEye);
        }
      } else {
        const visorBand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.038, 0.04)), darkMat);
        visorBand.position.set(0, 0.205, headRadius * 0.86);
        headGroup.add(visorBand);
        for (const side of [-1, 1] as const) {
          const gEye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.042, 0.016, 0.02)), eyeIrisMat);
          gEye.position.set(side * 0.042, 0.205, headRadius * 0.96);
          headGroup.add(gEye);
        }
      }
      if (isKnight) {
        const crest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.032, 0.08, 0.22)), accentMat);
        crest.position.set(0, 0.34, 0);
        headGroup.add(crest);
      }
    } else {
      // Expressive Human Face: ears, sculpted nose bridge, almond eyes + catchlights, upper eyelids, brows, lips
      const earGeo = trackGeo(new THREE.SphereGeometry(0.024, 10, 8));
      for (const side of [-1, 1] as const) {
        const ear = new THREE.Mesh(earGeo, skinMat);
        ear.scale.set(0.36, 1.15, 0.68);
        ear.position.set(side * headRadius * 0.85, 0.194, -0.008);
        headGroup.add(ear);
      }

      // Sculpted human nose bridge + subtle nasal tip
      const noseBridge = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.006, 0.014, 0.046, 8)), skinMat);
      noseBridge.position.set(0, 0.188, headRadius * 0.94);
      noseBridge.rotation.x = -0.34;
      const noseTip = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.0125, 10, 8)), skinMat);
      noseTip.scale.set(1.08, 0.82, 0.95);
      noseTip.position.set(0, 0.168, headRadius * 0.995);
      headGroup.add(noseBridge, noseTip);

      // Subtle brow ridge shadow over eye sockets
      const browRidgeMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: skin.skinTone,
          roughness: 0.56,
          metalness: 0.02,
        }),
      );
      const browRidge = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.01, 0.088, 4, 8)), browRidgeMat);
      browRidge.rotation.z = Math.PI / 2;
      browRidge.scale.set(1, 1, 0.7);
      browRidge.position.set(0, 0.222, headRadius * 0.875);
      headGroup.add(browRidge);

      const scleraGeo = trackGeo(new THREE.SphereGeometry(0.022, 12, 10));
      const irisGeo = trackGeo(new THREE.SphereGeometry(0.0135, 10, 10));
      const pupilGeo = trackGeo(new THREE.SphereGeometry(0.0072, 8, 8));
      const catchGeo = trackGeo(new THREE.SphereGeometry(0.0034, 6, 6));
      const lidGeo = trackGeo(new THREE.CapsuleGeometry(0.0035, 0.031, 4, 6));
      const browGeo = trackGeo(new THREE.CapsuleGeometry(0.0052, 0.038, 4, 8));

      for (const side of [-1, 1] as const) {
        const ex = side * 0.039;
        const ey = 0.203;
        const ez = headRadius * 0.84;

        const sclera = new THREE.Mesh(scleraGeo, scleraMat);
        sclera.scale.set(1.12, 0.74, 0.52);
        sclera.position.set(ex, ey, ez);

        const iris = new THREE.Mesh(irisGeo, eyeIrisMat);
        iris.scale.set(1, 1, 0.54);
        iris.position.set(ex, ey, ez + 0.0082);

        const pupil = new THREE.Mesh(pupilGeo, darkMat);
        pupil.scale.set(1, 1, 0.58);
        pupil.position.set(ex, ey, ez + 0.012);

        const catchlight = new THREE.Mesh(catchGeo, scleraMat);
        catchlight.position.set(ex + 0.0045, ey + 0.0045, ez + 0.0142);

        const upperLid = new THREE.Mesh(lidGeo, darkMat);
        upperLid.rotation.z = Math.PI / 2 + side * -0.06;
        upperLid.position.set(ex, ey + 0.013, ez + 0.008);

        const brow = new THREE.Mesh(browGeo, hairMat);
        brow.rotation.z = Math.PI / 2 + side * -0.14;
        brow.position.set(ex, ey + 0.029, ez + 0.011);

        headGroup.add(sclera, iris, pupil, catchlight, upperLid, brow);
      }

      const lipMat = trackMat(
        new THREE.MeshStandardMaterial({ color: isFemale ? '#E11D48' : '#AF6554', roughness: isFemale ? 0.32 : 0.46 }),
      );
      const upperLip = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(isFemale ? 0.0056 : 0.0046, isFemale ? 0.032 : 0.028, 4, 8)), lipMat);
      upperLip.rotation.z = Math.PI / 2;
      upperLip.position.set(0, 0.135, headRadius * 0.865);
      const lowerLip = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(isFemale ? 0.0054 : 0.0042, 0.024, 4, 8)), lipMat);
      lowerLip.rotation.z = Math.PI / 2;
      lowerLip.position.set(0, 0.127, headRadius * 0.855);
      headGroup.add(upperLip, lowerLip);

      // Distinct female winged eyelashes
      if (isFemale) {
        const lashGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.005, 0.006));
        for (const side of [-1, 1] as const) {
          const lash = new THREE.Mesh(lashGeo, darkMat);
          lash.position.set(side * 0.056, 0.214, headRadius * 0.87);
          lash.rotation.z = side * 0.45;
          headGroup.add(lash);
        }
      }

      // Base hair cap only when hairStyle !== 'none'
      if (hairStyle !== 'none') {
        const hairCrown = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(headRadius * 1.06, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.46)),
          hairMat,
        );
        hairCrown.scale.set(0.92, 1.02, 1.04);
        hairCrown.position.set(0, 0.236, -0.022);
        hairCrown.rotation.x = -0.34;
        hairCrown.castShadow = true;
        headGroup.add(hairCrown);

        const backHair = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(headRadius * 1.04, 18, 14, Math.PI * 1.12, Math.PI * 0.76, Math.PI * 0.2, Math.PI * 0.62)),
          hairMat,
        );
        backHair.scale.set(0.9, 1.04, 1.02);
        backHair.position.set(0, 0.21, -0.022);
        backHair.castShadow = true;
        headGroup.add(backHair);
      }

      // === ALL 13 DISTINCT HAIRSTYLES ===
      if (hairStyle === 'short_swept') {
        const hairWave = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(headRadius * 0.96, 16, 12)), hairMat);
        hairWave.scale.set(1.04, 0.6, 0.98);
        hairWave.position.set(-0.015, 0.305, 0.026);
        hairWave.rotation.set(0.24, 0.12, 0.22);
        const fringeA = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.024, 0.088, 6, 10)), hairMat);
        fringeA.scale.set(1.0, 1.0, 0.68);
        fringeA.position.set(0.016, 0.286, 0.086);
        fringeA.rotation.set(0.2, 0.08, Math.PI / 2 - 0.24);
        headGroup.add(hairWave, fringeA);
      } else if (hairStyle === 'slick_back') {
        const quiff = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(headRadius * 0.88, 14, 10)), hairMat);
        quiff.scale.set(0.96, 0.52, 0.98);
        quiff.position.set(0.012, 0.305, 0.022);
        quiff.rotation.set(0.18, -0.1, -0.12);
        headGroup.add(quiff);
        if (skin.id === 'paragon_cape') {
          const spitCurl = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.018, 0.006, 6, 10, Math.PI * 1.25)), hairMat);
          spitCurl.position.set(-0.016, 0.272, headRadius * 0.96);
          spitCurl.rotation.z = 0.7;
          headGroup.add(spitCurl);
        }
      } else if (hairStyle === 'ponytail') {
        const knot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 10, 8)), accentMat);
        knot.position.set(0, 0.275, -0.13);
        const tail = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.056, 0.31, 10)), hairMat);
        tail.position.set(0, 0.145, -0.175);
        tail.rotation.x = Math.PI - 0.36;
        tail.castShadow = true;
        headGroup.add(knot, tail);
      } else if (hairStyle === 'twin_tails') {
        for (const s of [-1, 1] as const) {
          const tie = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.026, 8, 8)), accentMat);
          tie.position.set(s * 0.125, 0.255, -0.02);
          const pig = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.048, 0.28, 10)), hairMat);
          pig.position.set(s * 0.155, 0.125, -0.025);
          pig.rotation.z = s * 0.22;
          pig.rotation.x = Math.PI - 0.08;
          pig.castShadow = true;
          headGroup.add(tie, pig);
        }
      } else if (hairStyle === 'bob') {
        for (const s of [-1, 1] as const) {
          const sideBob = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.04, 0.14, 6, 10)), hairMat);
          sideBob.position.set(s * 0.112, 0.175, 0.01);
          sideBob.rotation.z = s * 0.1;
          headGroup.add(sideBob);
        }
        const bangs = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.042, 0.045)), hairMat);
        bangs.position.set(0, 0.268, headRadius * 0.8);
        headGroup.add(bangs);
      } else if (hairStyle === 'long_waves') {
        for (const s of [-1, 1] as const) {
          const wave = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.042, 0.29, 6, 10)), hairMat);
          wave.position.set(s * 0.118, 0.11, 0.015);
          wave.rotation.z = s * 0.14;
          wave.castShadow = true;
          headGroup.add(wave);
        }
        const cascade = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.12, 0.175, 0.36, 14, 1, false, Math.PI * 0.58, Math.PI * 0.84)), hairMat);
        cascade.position.set(0, 0.06, -0.032);
        cascade.castShadow = true;
        headGroup.add(cascade);
      } else if (hairStyle === 'braids') {
        for (const s of [-1, 1] as const) {
          for (let seg = 0; seg < 4; seg++) {
            const bead = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.026 - seg * 0.002, 8, 8)), hairMat);
            bead.position.set(s * (0.116 + seg * 0.006), 0.19 - seg * 0.056, 0.042 + seg * 0.008);
            headGroup.add(bead);
          }
          const clasp = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 6, 6)), accentMat);
          clasp.position.set(s * 0.136, -0.02, 0.07);
          headGroup.add(clasp);
        }
      } else if (hairStyle === 'spiky') {
        const spikes = [
          { x: -0.06, y: 0.31, z: 0.03, rx: 0.9, rz: 0.38 },
          { x: -0.01, y: 0.33, z: 0.04, rx: 1.05, rz: 0.1 },
          { x: 0.045, y: 0.315, z: 0.03, rx: 0.95, rz: -0.32 },
          { x: 0, y: 0.34, z: -0.05, rx: -0.45, rz: 0 },
        ];
        for (const sp of spikes) {
          const spike = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.042, 0.15, 6)), hairMat);
          spike.position.set(sp.x, sp.y, sp.z);
          spike.rotation.set(sp.rx, 0, sp.rz);
          headGroup.add(spike);
        }
      } else if (hairStyle === 'afro') {
        const afroMain = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.185, 16, 14)), hairMat);
        afroMain.position.set(0, 0.275, -0.028);
        afroMain.scale.set(1.06, 0.92, 1.02);
        afroMain.castShadow = true;
        headGroup.add(afroMain);
      } else if (hairStyle === 'mohawk') {
        for (let m = 0; m < 4; m++) {
          const fin = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.036, 0.14, 6)), hairMat);
          fin.position.set(0, 0.335 - m * 0.012, 0.06 - m * 0.055);
          fin.rotation.x = -0.35 * m;
          headGroup.add(fin);
        }
      } else if (hairStyle === 'bun') {
        const bun = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.072, 12, 10)), hairMat);
        bun.position.set(0, 0.345, -0.08);
        const pin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.008, 0.19, 6)), accentMat);
        pin.position.set(0, 0.345, -0.08);
        pin.rotation.z = 1.15;
        headGroup.add(bun, pin);
      }

      // === ALL DISTINCT HEADWEAR ===
      if (headwear === 'cap') {
        const capMat = trackMat(new THREE.MeshStandardMaterial({ color: skin.accent, roughness: 0.48 }));
        const capCrown = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(headRadius * 1.14, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
          capMat,
        );
        capCrown.position.set(0, 0.232, -0.01);
        const capBrim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.125, 0.125, 0.016, 14, 1, false, -Math.PI * 0.48, Math.PI * 0.96)), capMat);
        capBrim.position.set(0, 0.248, 0.07);
        headGroup.add(capCrown, capBrim);
      } else if (headwear === 'beanie') {
        const beanieMat = trackMat(new THREE.MeshStandardMaterial({ color: skin.accent, roughness: 0.8 }));
        const beanie = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(headRadius * 1.15, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)), beanieMat);
        beanie.position.set(0, 0.24, -0.015);
        const cuff = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(headRadius * 1.04, 0.022, 8, 18)), darkMat);
        cuff.rotation.x = Math.PI / 2;
        cuff.position.set(0, 0.252, -0.01);
        headGroup.add(beanie, cuff);
      } else if (headwear === 'crown') {
        const crownBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.118, 0.106, 0.075, 12, 1, true)), goldHandMat);
        crownBand.position.set(0, 0.315, 0);
        headGroup.add(crownBand);
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2;
          const pt = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.026, 0.075, 4)), goldHandMat);
          pt.position.set(Math.cos(ang) * 0.11, 0.378, Math.sin(ang) * 0.11);
          headGroup.add(pt);
        }
      } else if (headwear === 'halo') {
        const halo = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.145, 0.016, 8, 24)), eyeIrisMat);
        halo.rotation.x = Math.PI / 2;
        halo.position.set(0, 0.425, 0);
        headGroup.add(halo);
      } else if (headwear === 'fox_mask') {
        const foxMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.32 }));
        const mask = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.156, 0.115, 0.058, 0.012)), foxMat);
        mask.position.set(0, 0.185, headRadius * 0.9);
        const earGeo = trackGeo(new THREE.ConeGeometry(0.036, 0.145, 4));
        for (const s of [-1, 1] as const) {
          const ear = new THREE.Mesh(earGeo, foxMat);
          ear.position.set(s * 0.088, 0.345, 0.02);
          ear.rotation.z = s * -0.28;
          headGroup.add(ear);
        }
        headGroup.add(mask);
      } else if (headwear === 'cat_ears') {
        for (const s of [-1, 1] as const) {
          const ear = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.038, 0.115, 4)), accentMat);
          ear.position.set(s * 0.082, 0.342, 0.01);
          ear.rotation.z = s * -0.24;
          headGroup.add(ear);
        }
      } else if (headwear === 'bear_ears') {
        const earColor = skin.id === 'shop_bunny_brawler' ? '#F8FAFC' : skin.primary;
        const bearMat = trackMat(new THREE.MeshStandardMaterial({ color: earColor, roughness: 0.65 }));
        for (const s of [-1, 1] as const) {
          if (skin.id === 'shop_bunny_brawler') {
            const ear = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.032, 0.18, 6, 8)), bearMat);
            ear.position.set(s * 0.068, 0.425, 0);
            ear.rotation.z = s * -0.14;
            headGroup.add(ear);
          } else {
            const ear = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.052, 10, 8)), bearMat);
            ear.position.set(s * 0.095, 0.335, 0);
            headGroup.add(ear);
          }
        }
      } else if (headwear === 'horns') {
        const hornMat = trackMat(new THREE.MeshStandardMaterial({ color: skin.accent, roughness: 0.3, metalness: 0.45 }));
        for (const s of [-1, 1] as const) {
          const horn = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.19, 8)), hornMat);
          horn.position.set(s * 0.125, 0.335, 0.01);
          horn.rotation.z = s * -0.78;
          horn.rotation.x = 0.2;
          headGroup.add(horn);
        }
      } else if (headwear === 'valkyrie') {
        const wingMat = trackMat(new THREE.MeshStandardMaterial({ color: skin.accent, emissive: skin.accent, emissiveIntensity: 0.4, roughness: 0.25 }));
        for (const s of [-1, 1] as const) {
          const w = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.024, 0.16, 0.11, 0.008)), wingMat);
          w.position.set(s * 0.128, 0.295, -0.02);
          w.rotation.z = s * -0.45;
          w.rotation.y = s * -0.35;
          headGroup.add(w);
        }
      } else if (headwear === 'headphones') {
        const band = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(headRadius * 1.06, 0.016, 8, 18, Math.PI)), accentMat);
        band.position.set(0, 0.215, 0);
        headGroup.add(band);
        for (const s of [-1, 1] as const) {
          const cup = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.056, 0.038, 12)), accentMat);
          cup.rotation.z = Math.PI / 2;
          cup.position.set(s * (headRadius + 0.006), 0.195, -0.005);
          headGroup.add(cup);
        }
      } else if (headwear === 'samurai_crest') {
        const crescent = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.11, 0.016, 6, 16, Math.PI * 1.1)), goldHandMat);
        crescent.rotation.z = Math.PI * 0.95;
        crescent.position.set(0, 0.355, 0.05);
        headGroup.add(crescent);
      } else if (headwear === 'bandana') {
        const tie = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(headRadius * 0.96, 0.022, 8, 18)), accentMat);
        tie.rotation.x = Math.PI / 2;
        tie.position.set(0, 0.258, 0.0);
        headGroup.add(tie);
      } else if (headwear === 'goggles' || headwear === 'aviator') {
        const goggleFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.042, 0.048)), goldHandMat);
        goggleFrame.position.set(0, 0.275, headRadius * 0.84);
        headGroup.add(goggleFrame);
        if (headwear === 'aviator') {
          const aviCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(headRadius * 1.12, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)), darkMat);
          aviCap.position.set(0, 0.23, -0.01);
          headGroup.add(aviCap);
        }
      } else if (headwear === 'hood') {
        const cowl = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(headRadius * 1.24, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.72)),
          suitMat,
        );
        cowl.position.set(0, 0.215, -0.022);
        cowl.rotation.x = -0.35;
        headGroup.add(cowl);
      } else if (headwear === 'bone_mask') {
        const skullMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.45 }));
        const plate = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.165, 0.175, 0.055, 0.014)), skullMat);
        plate.position.set(0, 0.195, headRadius * 0.72);
        headGroup.add(plate);
        if (skin.id === 'shop_yule_trooper') {
          // Festive Santa Hat!
          const santaMat = trackMat(new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.7 }));
          const brim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.118, 0.028, 8, 16)), scleraMat);
          brim.rotation.x = Math.PI / 2;
          brim.position.set(0, 0.295, -0.005);
          const hat = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.118, 0.24, 12)), santaMat);
          hat.position.set(0.02, 0.405, -0.03);
          hat.rotation.z = -0.32;
          const pom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.034, 8, 8)), scleraMat);
          pom.position.set(0.095, 0.495, -0.055);
          // Fluffy white Santa beard!
          const beard = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.118, 12, 10)), scleraMat);
          beard.scale.set(1.05, 1.0, 0.72);
          beard.position.set(0, 0.095, headRadius * 0.62);
          headGroup.add(brim, hat, pom, beard);
        }
      } else if (headwear === 'ski_mask') {
        const maskMat = trackMat(new THREE.MeshStandardMaterial({ color: '#EAB308', roughness: 0.72 }));
        const wrap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(headRadius * 1.07, 16, 12)), maskMat);
        wrap.position.set(0, 0.2, 0);
        const browG = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.17, 0.042, 0.048)), darkMat);
        browG.position.set(0, 0.272, headRadius * 0.84);
        headGroup.add(wrap, browG);
      }

      // Iconic 3D Durrr Burger mascot head for Beef Boss!
      if (skin.id === 'shop_beef_boss') {
        const bunMat = trackMat(new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.68 }));
        const pattyMat = trackMat(new THREE.MeshStandardMaterial({ color: '#5C2D12', roughness: 0.82 }));
        const lettuceMat = trackMat(new THREE.MeshStandardMaterial({ color: '#22C55E', roughness: 0.72 }));
        const tomatoMat = trackMat(new THREE.MeshStandardMaterial({ color: '#EF4444', roughness: 0.45 }));
        const cheeseMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.4 }));
        const tongueMat = trackMat(new THREE.MeshStandardMaterial({ color: '#FB7185', roughness: 0.38 }));
        const oliveMat = trackMat(new THREE.MeshStandardMaterial({ color: '#65A30D', roughness: 0.45 }));

        const bunTop = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.185, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)),
          bunMat,
        );
        bunTop.position.set(0, 0.255, 0);
        const lettuce = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.192, 0.196, 0.028, 12)), lettuceMat);
        lettuce.position.set(0, 0.238, 0);
        const tomato = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.178, 0.178, 0.028, 14)), tomatoMat);
        tomato.position.set(0, 0.214, 0);
        const cheese = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.02, 0.32)), cheeseMat);
        cheese.position.set(0, 0.198, 0);
        cheese.rotation.y = Math.PI * 0.25;
        const patty = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.174, 0.174, 0.045, 14)), pattyMat);
        patty.position.set(0, 0.168, 0);
        const bunBot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.168, 0.155, 0.05, 14)), bunMat);
        bunBot.position.set(0, 0.125, 0);
        // Googly eyes
        const googlyL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 10, 10)), scleraMat);
        googlyL.position.set(-0.088, 0.365, 0.128);
        const pupL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.017, 8, 8)), darkMat);
        pupL.position.set(-0.084, 0.365, 0.158);
        const googlyR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.036, 10, 10)), scleraMat);
        googlyR.position.set(0.088, 0.365, 0.128);
        const pupR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.017, 8, 8)), darkMat);
        pupR.position.set(0.082, 0.372, 0.158);
        // Big silly tongue
        const tongue = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.085, 0.155, 0.026)), tongueMat);
        tongue.position.set(0.02, 0.135, 0.188);
        tongue.rotation.x = -0.22;
        tongue.rotation.z = -0.14;
        // Toothpick + olive
        const pick = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.11, 6)), scleraMat);
        pick.position.set(0, 0.46, 0);
        const olive = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.032, 10, 8)), oliveMat);
        olive.position.set(0, 0.505, 0);
        headGroup.add(bunTop, lettuce, tomato, cheese, patty, bunBot, googlyL, pupL, googlyR, pupR, tongue, pick, olive);
      }

      // === ALL FACE ACCESSORIES ===
      if (accessory === 'shades') {
        const shadeMat = trackMat(
          new THREE.MeshStandardMaterial({
            color: '#090D16',
            emissive: skin.accent,
            emissiveIntensity: 0.28,
            metalness: 0.88,
            roughness: 0.14,
          }),
        );
        const shades = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.165, 0.038, 0.042)), shadeMat);
        shades.position.set(0, 0.205, headRadius * 0.94);
        headGroup.add(shades);
      } else if (accessory === 'glasses') {
        for (const s of [-1, 1] as const) {
          const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.032, 0.005, 6, 12)), darkMat);
          rim.position.set(s * 0.042, 0.205, headRadius * 0.95);
          headGroup.add(rim);
        }
      } else if (accessory === 'eyepatch') {
        const patch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.044, 0.022)), darkMat);
        patch.position.set(0.04, 0.205, headRadius * 0.95);
        headGroup.add(patch);
      } else if (accessory === 'visor') {
        const visor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.165, 0.034, 0.042)), eyeIrisMat);
        visor.position.set(0, 0.205, headRadius * 0.93);
        headGroup.add(visor);
      } else if (accessory === 'scar') {
        const scarMat = trackMat(new THREE.MeshStandardMaterial({ color: '#9F1239', roughness: 0.6 }));
        const scar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.006, 0.064, 0.012)), scarMat);
        scar.position.set(-0.041, 0.203, headRadius * 0.93);
        scar.rotation.z = -0.18;
        headGroup.add(scar);
      } else if (accessory === 'forehead_gem') {
        const gem = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.018, 8, 8)), goldHandMat);
        gem.position.set(0, 0.258, headRadius * 0.97);
        headGroup.add(gem);
      } else if (accessory === 'beard') {
        const beardMat = trackMat(new THREE.MeshStandardMaterial({ color: skin.hairColor, roughness: 0.85 }));
        const beard = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.098, 12, 10)), beardMat);
        beard.scale.set(1.02, 0.88, 0.72);
        beard.position.set(0, 0.115, headRadius * 0.68);
        headGroup.add(beard);
      }
    }
  }

  // Back Blings — every single item has a completely distinct 3D silhouette!
  const bgDef = LOCKER_EXTRAS.find((i) => i.id === loadout.backGearId && i.category === 'backgear');
  const skipDuplicateCape =
    skin.id === 'paragon_cape' && bgDef && (bgDef.id === 'bg_paragon_cape' || bgDef.id === 'bg_cape_shroud');
  if (bgDef && bgDef.id !== 'bg_none' && !skipDuplicateCape) {
    const bgMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: bgDef.color,
        emissive: bgDef.color,
        emissiveIntensity:
          bgDef.id === 'bg_valkyrie_wings' ||
          bgDef.id === 'bg_bluglo_pack' ||
          bgDef.id === 'bg_ghost_portal' ||
          bgDef.id === 'bg_slurp_barrel_bg'
            ? 0.65
            : 0.2,
        roughness: bgDef.id === 'bg_love_wings' ? 0.45 : 0.3,
        metalness: bgDef.id === 'bg_cuddle_bow' || bgDef.id === 'bg_sun_sprout' ? 0.08 : 0.58,
      }),
    );
    const bz = -chestDepth * 0.66;
    if (bgDef.id === 'bg_thrusters') {
      // Sky Jetpack: dual vertical rocket cylinders, flared exhaust nozzles, stabilizer fins & core gauge
      const harness = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.24, 0.28, 0.07, 0.012)), darkMat);
      harness.position.set(0, 0.36, bz);
      torso.add(harness);
      const flameMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F97316', emissive: '#FACC15', emissiveIntensity: 0.9, roughness: 0.3 }));
      for (const s of [-1, 1] as const) {
        const tube = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.062, 0.34, 12)), bgMat);
        tube.position.set(s * 0.105, 0.36, bz - 0.07);
        const cap = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.08, 12)), darkMat);
        cap.position.set(s * 0.105, 0.57, bz - 0.07);
        const nozzle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.066, 0.09, 12)), darkMat);
        nozzle.position.set(s * 0.105, 0.16, bz - 0.07);
        const flame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.04, 0.11, 8)), flameMat);
        flame.rotation.x = Math.PI;
        flame.position.set(s * 0.105, 0.07, bz - 0.07);
        const stubWing = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.11, 0.06, 0.022, 0.005)), bgMat);
        stubWing.position.set(s * 0.19, 0.42, bz - 0.05);
        stubWing.rotation.z = s * -0.35;
        torso.add(tube, cap, nozzle, flame, stubWing);
      }
      const core = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 10)), shoeSoleMat);
      core.rotation.x = Math.PI / 2;
      core.position.set(0, 0.38, bz - 0.05);
      torso.add(core);
    } else if (bgDef.id === 'bg_blade_rack') {
      // Wolfpack Katana: diagonal lacquered scabbard, gold tsuba guard, diamond grip & kunai pouch
      const sheathMat = trackMat(new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.32, metalness: 0.72 }));
      const sheath = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.72, 0.024)), sheathMat);
      sheath.position.set(-0.02, 0.34, bz - 0.05);
      sheath.rotation.z = -0.52;
      const tsuba = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.048, 0.048, 0.016, 10)), bgMat);
      tsuba.position.set(0.17, 0.63, bz - 0.05);
      tsuba.rotation.z = -0.52;
      const grip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.02, 0.22, 8)), accentMat);
      grip.position.set(0.22, 0.72, bz - 0.05);
      grip.rotation.z = -0.52;
      const tassel = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.022, 0.1, 6)), bgMat);
      tassel.rotation.x = Math.PI;
      tassel.position.set(0.28, 0.74, bz - 0.05);
      const pouch = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.16, 0.12, 0.06, 0.01)), darkMat);
      pouch.position.set(0.06, 0.25, bz - 0.03);
      torso.add(sheath, tsuba, grip, tassel, pouch);
    } else if (bgDef.id === 'bg_cape_shroud' || bgDef.id === 'bg_paragon_cape') {
      // Draped Banner / Hero Cape with gold clasp medallions & flared chevron hem
      const capeMat = trackMat(new THREE.MeshStandardMaterial({ color: bgDef.color, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }));
      const upper = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.36, 0.34, 0.024, 0.008)), capeMat);
      upper.position.set(0, 0.35, bz - 0.03);
      upper.rotation.x = 0.12;
      const lower = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.46, 0.44, 0.022, 0.008)), capeMat);
      lower.position.set(0, 0.04, bz - 0.09);
      lower.rotation.x = 0.19;
      torso.add(upper, lower);
      for (const s of [-1, 1] as const) {
        const clasp = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.036, 0.036, 0.024, 12)), goldHandMat);
        clasp.rotation.x = Math.PI / 2;
        clasp.position.set(s * 0.15, 0.5, bz - 0.02);
        torso.add(clasp);
      }
      const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.035, 0.028)), goldHandMat);
      trim.position.set(0, -0.17, bz - 0.13);
      trim.rotation.x = 0.19;
      torso.add(trim);
    } else if (bgDef.id === 'bg_valkyrie_wings' || bgDef.id === 'bg_love_wings') {
      // Sculpted Multi-Feather Sweeping Wings (violet Rift glow vs carved marble angel feathers!)
      const spine = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.11, 0.22, 0.06, 0.012)), darkMat);
      spine.position.set(0, 0.38, bz - 0.02);
      torso.add(spine);
      const isRift = bgDef.id === 'bg_valkyrie_wings';
      for (const s of [-1, 1] as const) {
        for (let fi = 0; fi < 5; fi++) {
          const fLen = 0.42 - fi * 0.055;
          const fW = isRift ? 0.065 : 0.082;
          const feather = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(fLen, fW, 0.022, 0.008)), bgMat);
          feather.position.set(s * (0.14 + fLen * 0.38 - fi * 0.02), 0.52 - fi * 0.095, bz - 0.06 - fi * 0.008);
          feather.rotation.set(0.18, s * -0.34, s * (0.56 - fi * 0.26));
          torso.add(feather);
        }
      }
    } else if (bgDef.id === 'bg_bluglo_pack') {
      // Pressurized Glowing BluGlo Canister inside industrial steel frame with top valve
      const frame = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.24, 0.32, 0.08, 0.012)), darkMat);
      frame.position.set(0, 0.36, bz);
      const tank = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.082, 0.082, 0.24, 14)), bgMat);
      tank.position.set(0, 0.36, bz - 0.09);
      const capTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.092, 0.092, 0.036, 14)), darkMat);
      capTop.position.set(0, 0.49, bz - 0.09);
      const capBot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.092, 0.092, 0.036, 14)), darkMat);
      capBot.position.set(0, 0.23, bz - 0.09);
      const valve = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.042, 0.012, 8, 12)), shoeSoleMat);
      valve.rotation.x = Math.PI / 2;
      valve.position.set(0, 0.535, bz - 0.09);
      torso.add(frame, tank, capTop, capBot, valve);
    } else if (bgDef.id === 'bg_cuddle_bow') {
      // Oversized plush pink satin ribbon bow with central knot & two hanging tails
      const knot = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.072, 12, 10)), bgMat);
      knot.scale.set(1.05, 0.9, 0.78);
      knot.position.set(0, 0.38, bz - 0.07);
      torso.add(knot);
      for (const s of [-1, 1] as const) {
        const loop = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.115, 0.048, 10, 16)), bgMat);
        loop.scale.set(1.3, 0.85, 0.58);
        loop.position.set(s * 0.175, 0.42, bz - 0.07);
        loop.rotation.z = s * 0.26;
        const tail = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.078, 0.26, 0.024, 0.008)), bgMat);
        tail.position.set(s * 0.1, 0.2, bz - 0.06);
        tail.rotation.z = s * -0.34;
        torso.add(loop, tail);
      }
    } else if (bgDef.id === 'bg_sun_sprout') {
      // Terracotta mini planter pot + green stem + bright yellow sunflower petals!
      const potMat = trackMat(new THREE.MeshStandardMaterial({ color: '#B45309', roughness: 0.72 }));
      const stemMat = trackMat(new THREE.MeshStandardMaterial({ color: '#16A34A', roughness: 0.6 }));
      const centerMat = trackMat(new THREE.MeshStandardMaterial({ color: '#451A03', roughness: 0.8 }));
      const pot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.082, 0.16, 12)), potMat);
      pot.position.set(0, 0.29, bz - 0.08);
      const rim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.122, 0.112, 0.032, 12)), potMat);
      rim.position.set(0, 0.37, bz - 0.08);
      const stem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.018, 0.022, 0.24, 8)), stemMat);
      stem.position.set(0, 0.48, bz - 0.08);
      const leafL = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 6)), stemMat);
      leafL.scale.set(1.5, 0.4, 0.8);
      leafL.position.set(-0.07, 0.44, bz - 0.08);
      leafL.rotation.z = 0.5;
      const leafR = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.055, 8, 6)), stemMat);
      leafR.scale.set(1.5, 0.4, 0.8);
      leafR.position.set(0.07, 0.46, bz - 0.08);
      leafR.rotation.z = -0.5;
      const disc = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.068, 0.036, 12)), centerMat);
      disc.rotation.x = Math.PI / 2;
      disc.position.set(0, 0.6, bz - 0.09);
      torso.add(pot, rim, stem, leafL, leafR, disc);
      for (let pi = 0; pi < 8; pi++) {
        const ang = (pi / 8) * Math.PI * 2;
        const petal = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.042, 8, 6)), bgMat);
        petal.scale.set(1.3, 0.65, 0.35);
        petal.position.set(Math.cos(ang) * 0.095, 0.6 + Math.sin(ang) * 0.095, bz - 0.095);
        petal.rotation.z = ang;
        torso.add(petal);
      }
    } else if (bgDef.id === 'bg_ghost_portal') {
      // Ornate stone archway with glowing swirling spectral vortex ring & floating spirit orb
      const archMat = trackMat(new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.68, metalness: 0.25 }));
      const archRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.18, 0.042, 10, 18, Math.PI * 1.4)), archMat);
      archRing.rotation.z = -Math.PI * 0.2;
      archRing.position.set(0, 0.4, bz - 0.07);
      const vortex = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.145, 18)), bgMat);
      vortex.position.set(0, 0.4, bz - 0.085);
      const orbMat = trackMat(new THREE.MeshStandardMaterial({ color: '#ECFEFF', emissive: '#22D3EE', emissiveIntensity: 1.0, roughness: 0.1 }));
      const orb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.046, 10, 10)), orbMat);
      orb.position.set(0, 0.42, bz - 0.12);
      const base = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.05, 0.1)), archMat);
      base.position.set(0, 0.23, bz - 0.07);
      torso.add(archRing, vortex, orb, base);
    } else if (bgDef.id === 'bg_star_shield') {
      // Round constellation buckler shield with steel rim, raised boss & glowing star crest
      const rim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.21, 0.028, 10, 22)), shoeSoleMat);
      rim.position.set(0, 0.37, bz - 0.06);
      const plate = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.185, 0.042, 20)), bgMat);
      plate.rotation.x = Math.PI / 2;
      plate.position.set(0, 0.37, bz - 0.055);
      const boss = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.065, 12, 10)), goldHandMat);
      boss.scale.set(1, 1, 0.52);
      boss.position.set(0, 0.37, bz - 0.085);
      for (let si = 0; si < 4; si++) {
        const spike = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.032, 0.13, 4)), goldHandMat);
        spike.position.set(0, 0.37, bz - 0.085);
        spike.rotation.z = (si * Math.PI) / 2;
        spike.translateY(0.065);
        torso.add(spike);
      }
      torso.add(rim, plate, boss);
    } else if (bgDef.id === 'bg_slurp_barrel_bg') {
      // Horizontal/vertical wooden Chug Slurp keg with metal hoops & glowing cyan slurp leak!
      const woodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.72 }));
      const barrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.115, 0.115, 0.28, 14)), woodMat);
      barrel.position.set(0, 0.36, bz - 0.09);
      const hoopTop = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.12, 0.016, 6, 16)), darkMat);
      hoopTop.rotation.x = Math.PI / 2;
      hoopTop.position.set(0, 0.45, bz - 0.09);
      const hoopBot = hoopTop.clone();
      hoopBot.position.set(0, 0.27, bz - 0.09);
      const slurpGlow = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.095, 0.095, 0.03, 14)), bgMat);
      slurpGlow.position.set(0, 0.505, bz - 0.09);
      const spigot = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 8)), bgMat);
      spigot.rotation.x = Math.PI / 2;
      spigot.position.set(0, 0.3, bz - 0.21);
      torso.add(barrel, hoopTop, hoopBot, slurpGlow, spigot);
    } else {
      // Fallback compact tactical radio pack
      const pack = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.22, 0.24, 0.08, 0.014)), bgMat);
      pack.position.set(0, 0.36, bz - 0.04);
      const antenna = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.008, 0.012, 0.28, 6)), darkMat);
      antenna.position.set(-0.08, 0.58, bz - 0.04);
      torso.add(pack, antenna);
    }
  }

  const trailMatLeft = trackMat(new THREE.MeshBasicMaterial({ color: skin.accent, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }));
  const trailMatRight = trackMat(new THREE.MeshBasicMaterial({ color: skin.accent, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }));
  const trailMatKick = trackMat(new THREE.MeshBasicMaterial({ color: skin.accent, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }));

  // Anatomical Sculpted Arms & Articulated Hands
  const upperArmGeo = trackGeo(
    createAnatomicalLathe(
      [
        [0.044, -0.265],
        [0.05, -0.19],
        [0.056, -0.115],
        [0.062, -0.045],
        [0.066, 0.0],
        [0.045, 0.028],
      ],
      14,
    ),
  );
  const sleeveGeo = trackGeo(
    createAnatomicalLathe(
      [
        [0.061, -0.125],
        [0.064, -0.065],
        [0.069, -0.005],
        [0.048, 0.032],
      ],
      14,
    ),
  );
  const forearmGeo = trackGeo(
    createAnatomicalLathe(
      [
        [0.032, -0.215],
        [0.037, -0.145],
        [0.049, -0.06],
        [0.045, 0.0],
        [0.036, 0.022],
      ],
      14,
    ),
  );

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (shoulderHalf - 0.012), 0.455, 0);
    if (isFemale) shoulder.scale.set(0.84, 0.96, 0.84);
    torso.add(shoulder);

    const fullSleeve =
      isPeely || isArmored || outfitStyle === 'coat' || outfitStyle === 'hoodie' || outfitStyle === 'suit' || outfitStyle === 'cape_hero' || outfitStyle === 'ninja';
    const isRightArm = side === -1;
    const armMat = fullSleeve
      ? sleeveMat
      : isRightArm && tattooArmMat
      ? tattooArmMat
      : skinMat;

    const shoulderCapMat = isRecruitSleeveless
      ? armMat
      : isCrimsonArmor
      ? goldHandMat
      : sleeveMat;
    const shoulderCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.072, 14, 12)), shoulderCapMat);
    shoulderCap.scale.set(isCrimsonArmor ? 1.18 : 1.04, 0.96, 0.96);
    shoulder.add(shoulderCap);

    if (skin.id === 'constructor_penny' && side === 1) {
      const pauldron = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.082, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6)), shoeSoleMat);
      pauldron.position.set(0.012, 0.014, 0);
      pauldron.rotation.z = -0.28;
      shoulder.add(pauldron);
    }

    if (!fullSleeve && !isRecruitSleeveless) {
      const sleeveCap = new THREE.Mesh(sleeveGeo, sleeveMat);
      sleeveCap.scale.set(0.95, 1.0, 0.95);
      sleeveCap.position.y = -0.022;
      sleeveCap.castShadow = true;
      shoulder.add(sleeveCap);
    }

    const upperArm = new THREE.Mesh(upperArmGeo, armMat);
    if (isRightArm && tattooArmMat) {
      upperArm.rotation.y = Math.PI * 0.65;
    }
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    // Jonesy's red bicep bandana + trailing knot ribbons on right upper arm
    if (skin.id === 'jonesy_default' && isRightArm) {
      const bandMat = trackMat(new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.55 }));
      const bicepBand = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.056, 0.055, 0.036, 14)), bandMat);
      bicepBand.position.y = -0.175;
      const tailA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.016, 0.018)), bandMat);
      tailA.position.set(-0.072, -0.18, -0.01);
      tailA.rotation.z = 0.25;
      const tailB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.062, 0.014, 0.016)), bandMat);
      tailB.position.set(-0.068, -0.2, 0.012);
      tailB.rotation.z = 0.52;
      shoulder.add(bicepBand, tailA, tailB);
    }

    const forearm = new THREE.Group();
    forearm.position.y = -0.262;
    shoulder.add(forearm);

    const elbowCap = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.044, 10, 8)),
      skin.id === 'midas' ? (tattooArmMat ?? skinMat) : armMat,
    );
    forearm.add(elbowCap);

    const lowerMat =
      skin.id === 'midas'
        ? (tattooArmMat ?? skinMat)
        : skin.id === 'azure_mystic'
        ? sleeveMat
        : fullSleeve
        ? armMat
        : skinMat;
    const lowerArm = new THREE.Mesh(forearmGeo, lowerMat);
    lowerArm.castShadow = true;
    forearm.add(lowerArm);

    const wristBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.041, 0.038, 0.052, 12)),
      isPeely ? scleraMat : gloveMat,
    );
    wristBand.position.y = -0.185;
    forearm.add(wristBand);

    // Agent Peely gold cufflink dot on white dress shirt cuff
    if (isPeely) {
      const cufflink = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.009, 8, 8)), goldHandMat);
      cufflink.position.set(side * 0.04, -0.186, 0.01);
      forearm.add(cufflink);
    }

    // Jonesy's glowing cyan wrist communicator bracer on right forearm
    if (skin.id === 'jonesy_default' && isRightArm) {
      const bracer = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.054, 0.088, 0.086, 0.008)), gloveMat);
      bracer.position.set(-0.008, -0.155, 0);
      const commScreenMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#22D3EE', emissive: '#06B6D4', emissiveIntensity: 0.95 }),
      );
      const screen = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.012, 0.042, 0.036)), commScreenMat);
      screen.position.set(-0.036, -0.152, 0.008);
      forearm.add(bracer, screen);
    }

    const handMat =
      skin.id === 'midas'
        ? goldHandMat
        : isPeely
        ? skinMat
        : skin.id === 'jonesy_default'
        ? gloveMat
        : isArmored || skin.id === 'paragon_cape'
        ? gloveMat
        : skinMat;
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.225, 0.004);
    forearm.add(handGroup);

    // Sculpted palm + articulated thumb & finger block (fingerless skin fingers on Jonesy!)
    const palm = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.056, 0.068, 0.032, 0.008)), handMat);
    palm.position.y = -0.02;
    const fingersMat = skin.id === 'jonesy_default' ? skinMat : handMat;
    const fingers = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.052, 0.044, 0.026, 0.006)), fingersMat);
    fingers.position.set(0, -0.064, 0.008);
    fingers.rotation.x = 0.24;
    const thumb = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.011, 0.028, 4, 6)), fingersMat);
    thumb.position.set(-side * 0.032, -0.028, 0.016);
    thumb.rotation.set(0.35, 0, -side * 0.42);
    handGroup.add(palm, fingers, thumb);

    if (isCrimsonArmor) {
      const repulsor = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.016, 8, 8)), eyeIrisMat);
      repulsor.position.set(0, -0.025, 0.018);
      handGroup.add(repulsor);
    }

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

  // 3D Held Weapon (Shown ONLY once a Gun is looted in-match!)
  const gunGroup = new THREE.Group();
  gunGroup.position.set(0, -0.27, 0.075);
  gunGroup.rotation.x = Math.PI / 2;
  gunGroup.visible = false;
  rightArm.forearm.add(gunGroup);

  const gunMetalMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1E2430', roughness: 0.35, metalness: 0.65 }));
  const gunAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9CA3AF',
      emissive: '#9CA3AF',
      emissiveIntensity: 0.45,
      roughness: 0.25,
      metalness: 0.45,
    }),
  );

  const gunWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.72, metalness: 0.08 }));
  const gunSteelMat = trackMat(new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.32, metalness: 0.78 }));
  const gunLensMat = trackMat(
    new THREE.MeshStandardMaterial({ color: '#38BDF8', emissive: '#0EA5E9', emissiveIntensity: 0.75, roughness: 0.1, metalness: 0.9 }),
  );

  const gunGrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.11, 0.05)), gunMetalMat);
  gunGrip.position.set(0, -0.04, -0.02);
  gunGrip.rotation.x = -0.22;
  const gunBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.072, 0.28)), gunMetalMat);
  gunBody.position.set(0, 0.025, 0.07);
  const gunBarrel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.015, 0.019, 0.32, 10)), gunSteelMat);
  gunBarrel.rotation.x = Math.PI / 2;
  gunBarrel.position.set(0, 0.035, 0.28);
  const gunAccent = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.056, 0.018, 0.2)), gunAccentMat);
  gunAccent.position.set(0, 0.064, 0.09);

  // Class-specific multi-part attachments toggled by setGunVisual
  const gunStock = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.086, 0.22)), gunMetalMat);
  gunStock.position.set(0, 0.008, -0.16);
  const gunMag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.03, 0.13, 0.05)), gunSteelMat);
  gunMag.position.set(0, -0.045, 0.12);
  gunMag.rotation.x = 0.26;
  const gunTopMag = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.046, 0.028, 0.22)), gunLensMat);
  gunTopMag.position.set(0, 0.074, 0.07);
  gunTopMag.visible = false;
  const gunPump = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.18, 10)), gunWoodMat);
  gunPump.rotation.x = Math.PI / 2;
  gunPump.position.set(0, -0.008, 0.22);
  gunPump.visible = false;
  const gunScopeGroup = new THREE.Group();
  const scopeTube = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.022, 0.22, 10)), gunMetalMat);
  scopeTube.rotation.x = Math.PI / 2;
  const scopeFront = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.031, 0.024, 0.06, 10)), gunSteelMat);
  scopeFront.rotation.x = Math.PI / 2;
  scopeFront.position.z = 0.12;
  const scopeLens = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.026, 10)), gunLensMat);
  scopeLens.position.z = 0.151;
  gunScopeGroup.add(scopeTube, scopeFront, scopeLens);
  gunScopeGroup.position.set(0, 0.1, 0.07);
  gunScopeGroup.visible = false;

  const gunRailCore = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.062, 0.026, 0.34)), gunLensMat);
  gunRailCore.position.set(0, 0.036, 0.22);
  gunRailCore.visible = false;

  const gunReflex = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.038, 0.036, 0.055)), gunSteelMat);
  gunReflex.position.set(0, 0.088, 0.04);
  gunReflex.visible = false;

  const gunMuzzleBrake = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.04, 0.06)), gunSteelMat);
  gunMuzzleBrake.position.set(0, 0.035, 0.44);
  gunMuzzleBrake.visible = false;

  const muzzleFlashMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#FBBF24', transparent: true, opacity: 0.0, depthWrite: false }),
  );
  const muzzleFlash = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.08, 0)), muzzleFlashMat);
  muzzleFlash.position.set(0, 0.035, 0.46);
  muzzleFlash.visible = false;
  gunGroup.add(
    gunGrip,
    gunBody,
    gunBarrel,
    gunAccent,
    gunStock,
    gunMag,
    gunTopMag,
    gunPump,
    gunScopeGroup,
    gunRailCore,
    gunReflex,
    gunMuzzleBrake,
    muzzleFlash,
  );

  // Bold Sculpted "L" Hand Gesture mounted on right forearm (oriented straight forward across forehead during Take The L!)
  const lHandGroup = new THREE.Group();
  lHandGroup.position.set(0.0, -0.265, 0.045);
  const lHandMat = trackMat(
    new THREE.MeshStandardMaterial({ color: skin.skinTone, roughness: 0.54, metalness: 0.04 }),
  );
  const lPalm = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.076, 0.08, 0.036)), lHandMat);
  lPalm.position.set(0, -0.02, 0);
  // Straight upright index finger
  const lIndex = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.017, 0.115, 5, 8)), lHandMat);
  lIndex.position.set(-0.024, 0.068, 0.008);
  // Curled middle/ring/pinky knuckle block for unmistakable silhouette
  const lKnuckles = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.05, 0.038, 0.044)), lHandMat);
  lKnuckles.position.set(0.017, 0.004, 0.02);
  // 90° horizontal thumb jutting sharply outward
  const lThumb = new THREE.Mesh(trackGeo(new THREE.CapsuleGeometry(0.018, 0.1, 5, 8)), lHandMat);
  lThumb.rotation.z = Math.PI / 2;
  lThumb.position.set(0.068, -0.038, 0.008);
  lHandGroup.add(lPalm, lIndex, lKnuckles, lThumb);
  lHandGroup.visible = false;
  rightArm.forearm.add(lHandGroup);

  // Distinct 3D Consumable / Heal Props (disappear cleanly when done or cancelled!)
  const shieldGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#0EA5E9',
      emissiveIntensity: 0.68,
      transparent: true,
      opacity: 0.88,
      roughness: 0.14,
      metalness: 0.22,
    }),
  );
  const capSilverMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.35, metalness: 0.65 }));
  const medWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.38 }));
  const medRedMat = trackMat(new THREE.MeshStandardMaterial({ color: '#EF4444', emissive: '#DC2626', emissiveIntensity: 0.35, roughness: 0.35 }));
  const gauzeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F1F5F9', roughness: 0.82 }));

  // Mini Shield ("small pot") in right hand
  const miniPot = new THREE.Group();
  const miniBody = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.062, 0.13, 12)), shieldGlassMat);
  const miniNeck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.028, 0.04, 0.045, 10)), shieldGlassMat);
  miniNeck.position.y = 0.08;
  const miniCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 10)), capSilverMat);
  miniCap.position.y = 0.11;
  miniPot.add(miniBody, miniNeck, miniCap);
  miniPot.position.set(0.0, -0.255, 0.06);
  miniPot.rotation.x = Math.PI * 0.45;
  miniPot.visible = false;
  rightArm.forearm.add(miniPot);

  // Big Shield ("big pot") rounded jug held two-handed in front of chest/mouth
  const bigPot = new THREE.Group();
  const bigSphere = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 14, 12)), shieldGlassMat);
  bigSphere.scale.set(1.0, 1.08, 1.0);
  const bigNeck = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.058, 0.075, 0.08, 12)), shieldGlassMat);
  bigNeck.position.y = 0.16;
  const bigCork = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.062, 0.055, 0.055, 10)), gunWoodMat);
  bigCork.position.y = 0.215;
  bigPot.add(bigSphere, bigNeck, bigCork);
  bigPot.position.set(0, 0.28, 0.36);
  bigPot.visible = false;
  torso.add(bigPot);

  // Chug Splash bottle held in right hand during windup (thrown bottle & ground splash spawn in world space so they never follow the player!)
  const chugSplash = new THREE.Group();
  const splashBottle = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.068, 0.072, 0.18, 12)), shieldGlassMat);
  const splashLabel = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.071, 0.071, 0.06, 12)), medWhiteMat);
  const splashCap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 10)), capSilverMat);
  splashCap.position.y = 0.105;
  chugSplash.add(splashBottle, splashLabel, splashCap);
  chugSplash.position.set(0.0, -0.255, 0.05);
  chugSplash.rotation.x = Math.PI * 0.45;
  chugSplash.visible = false;
  rightArm.forearm.add(chugSplash);

  const splashRingMat = trackMat(
    new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }),
  );
  const splashRing = new THREE.Mesh(trackGeo(new THREE.RingGeometry(0.25, 0.55, 20)), splashRingMat);
  splashRing.rotation.x = -Math.PI / 2;
  splashRing.position.y = 0.08;
  splashRing.visible = false;
  root.add(splashRing);

  // Medkit box with hinged lid that opens visibly during heal
  const medkit = new THREE.Group();
  const medBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.11, 0.22)), medWhiteMat);
  const medCrossA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.02, 0.045)), medRedMat);
  medCrossA.position.set(0, 0.062, 0);
  const medCrossB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.045, 0.02, 0.14)), medRedMat);
  medCrossB.position.set(0, 0.062, 0);
  const medkitLid = new THREE.Group();
  medkitLid.position.set(0, 0.055, -0.11);
  const medLidPanel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.05, 0.22)), medWhiteMat);
  medLidPanel.position.set(0, 0.025, 0.11);
  const medLidCrossA = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.015, 0.04)), medRedMat);
  medLidCrossA.position.set(0, 0.055, 0.11);
  const medLidCrossB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.04, 0.015, 0.12)), medRedMat);
  medLidCrossB.position.set(0, 0.055, 0.11);
  medkitLid.add(medLidPanel, medLidCrossA, medLidCrossB);
  medkit.add(medBase, medCrossA, medCrossB, medkitLid);
  medkit.position.set(0, 0.24, 0.42);
  medkit.visible = false;
  torso.add(medkit);

  // Bandage roll in right hand + forearm gauze wrap around left arm
  const bandageRoll = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.08, 12)), gauzeMat);
  bandageRoll.rotation.z = Math.PI / 2;
  bandageRoll.position.set(0, -0.25, 0.04);
  bandageRoll.visible = false;
  rightArm.forearm.add(bandageRoll);

  const bandageWrap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.055, 0.052, 0.09, 12)), gauzeMat);
  bandageWrap.position.set(0, -0.13, 0);
  bandageWrap.visible = false;
  leftArm.forearm.add(bandageWrap);

  // Harvesting Pickaxe (Starter tool in every match)
  const pickDef = getPickaxeDef(loadout.pickaxeId);
  const pickaxeGroup = new THREE.Group();
  pickaxeGroup.position.set(0, -0.25, 0.04);
  pickaxeGroup.rotation.x = Math.PI * 0.5;
  pickaxeGroup.visible = true;
  rightArm.forearm.add(pickaxeGroup);

  const pickShaftMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.45, metalness: 0.6 }));
  const pickHeadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pickDef.headColor,
      emissive: pickDef.accentColor,
      emissiveIntensity: 0.35,
      roughness: 0.28,
      metalness: 0.72,
    }),
  );
  const pickAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: pickDef.accentColor,
      emissive: pickDef.accentColor,
      emissiveIntensity: 0.85,
      roughness: 0.2,
      metalness: 0.35,
    }),
  );
  const pickShaft = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.024, 0.96, 8)), pickShaftMat);
  pickShaft.position.set(0, 0.24, 0);
  if (pickDef.id === 'px_ninja_katana') {
    const tsuba = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.058, 0.058, 0.02, 10)), pickAccentMat);
    tsuba.position.set(0, 0.32, 0);
    const blade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.018, 0.72, 0.065)), pickHeadMat);
    blade.position.set(0, 0.68, 0);
    pickaxeGroup.add(pickShaft, tsuba, blade);
  } else if (pickDef.id === 'px_tech_hammer') {
    const drum = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.44, 12)), pickHeadMat);
    drum.rotation.x = Math.PI * 0.5;
    drum.position.set(0, 0.68, 0);
    const core = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.138, 0.138, 0.14, 12)), pickAccentMat);
    core.rotation.x = Math.PI * 0.5;
    core.position.set(0, 0.68, 0);
    pickaxeGroup.add(pickShaft, drum, core);
  } else {
    const pickCross = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.09, 0.52)), pickHeadMat);
    pickCross.position.set(0, 0.68, 0);
    const pickBladeF = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.055, 0.24, 4)), pickAccentMat);
    pickBladeF.rotation.x = Math.PI * 0.5;
    pickBladeF.position.set(0, 0.68, 0.36);
    const pickBladeB = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.045, 0.2, 4)), pickAccentMat);
    pickBladeB.rotation.x = -Math.PI * 0.5;
    pickBladeB.position.set(0, 0.68, -0.34);
    pickaxeGroup.add(pickShaft, pickCross, pickBladeF, pickBladeB);
  }

  // Deployable Glider / Victory Umbrella
  const gliderDef = getGliderDef(loadout.gliderId);
  const gliderGroup = new THREE.Group();
  gliderGroup.position.set(0, 2.38, 0);
  gliderGroup.visible = false;
  root.add(gliderGroup);

  const gliderWingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: gliderDef.wingColor,
      roughness: 0.35,
      metalness: 0.52,
      side: THREE.DoubleSide,
    }),
  );
  const gliderTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: gliderDef.trimColor,
      emissive: gliderDef.trimColor,
      emissiveIntensity: 0.65,
      roughness: 0.25,
      metalness: 0.45,
    }),
  );

  if (gliderDef.id === 'gl_victory_umbrella') {
    const canopy = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.32, 0.48, 8)), gliderWingMat);
    canopy.position.y = 0.2;
    const brim = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.28, 0.045, 6, 16)), gliderTrimMat);
    brim.rotation.x = Math.PI * 0.5;
    brim.position.y = -0.02;
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.9, 8)), pickShaftMat);
    pole.position.y = -0.45;
    gliderGroup.add(canopy, brim, pole);
  } else {
    const gBody = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.14, 1.35)), gliderWingMat);
    const wingL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.28, 0.06, 0.72)), gliderWingMat);
    wingL.position.set(-0.78, 0.06, 0.05);
    wingL.rotation.set(0.05, 0.18, 0.12);
    const wingR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.28, 0.06, 0.72)), gliderWingMat);
    wingR.position.set(0.78, 0.06, 0.05);
    wingR.rotation.set(0.05, -0.18, -0.12);
    const trimBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 0.05, 0.14)), gliderTrimMat);
    trimBar.position.set(0, 0.08, 0.34);
    const handleL = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 6)), pickShaftMat);
    handleL.position.set(-0.24, -0.32, 0.08);
    const handleR = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.02, 0.02, 0.65, 6)), pickShaftMat);
    handleR.position.set(0.24, -0.32, 0.08);
    gliderGroup.add(gBody, wingL, wingR, trimBar, handleL, handleR);
  }

  // Anatomical Sculpted Legs & Detailed Athletic Sneakers / Tactical Boots
  const thighGeo = trackGeo(
    createAnatomicalLathe(
      [
        [0.06, -0.39],
        [0.072, -0.28],
        [0.086, -0.15],
        [0.091, -0.05],
        [0.082, 0.02],
        [0.0, 0.03],
      ],
      16,
    ),
  );
  const calfGeo = trackGeo(
    createAnatomicalLathe(
      [
        [0.042, -0.34],
        [0.048, -0.25],
        [0.066, -0.12],
        [0.061, -0.04],
        [0.056, 0.015],
      ],
      16,
    ),
  );

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.102, hipHeight - 0.028, 0);
    bodyPivot.add(hip);

    const hipJoint = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.084, 12, 10)), pantsMat);
    hip.add(hipJoint);

    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.castShadow = true;
    hip.add(thigh);

    if (skin.id === 'jonesy_default' || skin.id === 'stw_commando' || isArmored) {
      const pocket = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.032, 0.11, 0.086, 0.008)), darkMat);
      pocket.position.set(side * 0.078, -0.18, 0.006);
      hip.add(pocket);
    }

    const shin = new THREE.Group();
    shin.position.y = -0.395;
    hip.add(shin);

    const kneeCap = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.062, 12, 10)), pantsMat);
    shin.add(kneeCap);

    if (skin.id === 'stw_commando' || isCrimsonArmor) {
      const padMat = isCrimsonArmor ? goldHandMat : darkMat;
      const kneePad = new THREE.Mesh(trackGeo(createBeveledPlateGeometry(0.076, 0.074, 0.032, 0.012)), padMat);
      kneePad.position.set(0, 0.002, 0.05);
      shin.add(kneePad);
    }

    const calfMat = skin.id === 'citadel_warden' ? shoeSoleMat : pantsMat;
    const calf = new THREE.Mesh(calfGeo, calfMat);
    calf.castShadow = true;
    shin.add(calf);

    const shoeCollar = new THREE.Mesh(
      trackGeo(
        new THREE.CylinderGeometry(
          hasCustomKicks ? 0.064 : 0.052,
          hasCustomKicks ? 0.068 : 0.054,
          hasCustomKicks ? 0.115 : 0.095,
          14,
        ),
      ),
      hasCustomKicks && shoeAccentMat ? shoeAccentMat : gloveMat,
    );
    shoeCollar.position.y = hasCustomKicks ? -0.345 : -0.35;
    shin.add(shoeCollar);

    const upperW = hasCustomKicks ? 0.124 : 0.102;
    const upperH = hasCustomKicks ? 0.09 : 0.074;
    const upperD = hasCustomKicks ? 0.248 : 0.215;
    const shoeUpper = new THREE.Mesh(
      trackGeo(createBeveledPlateGeometry(upperW, upperH, upperD, 0.024)),
      shoeMat,
    );
    shoeUpper.position.set(0, hasCustomKicks ? -0.398 : -0.405, 0.052);
    shoeUpper.castShadow = true;
    shin.add(shoeUpper);

    const shoeVamp = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(hasCustomKicks ? 0.056 : 0.048, 10, 8)),
      shoeMat,
    );
    shoeVamp.scale.set(1.08, 0.68, 1.38);
    shoeVamp.position.set(0, hasCustomKicks ? -0.402 : -0.408, hasCustomKicks ? 0.145 : 0.125);
    shin.add(shoeVamp);

    const shoeSole = new THREE.Mesh(
      trackGeo(
        createBeveledPlateGeometry(
          hasCustomKicks ? 0.136 : 0.112,
          hasCustomKicks ? 0.048 : 0.034,
          hasCustomKicks ? 0.278 : 0.245,
          0.012,
        ),
      ),
      shoeSoleMat,
    );
    shoeSole.position.set(0, -0.445, 0.054);
    shin.add(shoeSole);

    // Distinct 3D sneaker trim details when custom Kicks are equipped
    if (hasCustomKicks && shoeAccentMat && shoeLaceMat) {
      // Top lace vamp plate
      const lacePlate = new THREE.Mesh(
        trackGeo(createBeveledPlateGeometry(0.068, 0.016, 0.11, 0.006)),
        shoeLaceMat,
      );
      lacePlate.position.set(0, -0.352, 0.092);
      lacePlate.rotation.x = 0.28;
      shin.add(lacePlate);

      // Padded sneaker tongue
      const tongue = new THREE.Mesh(
        trackGeo(createBeveledPlateGeometry(0.072, 0.068, 0.022, 0.008)),
        shoeAccentMat,
      );
      tongue.position.set(0, -0.312, 0.066);
      tongue.rotation.x = -0.18;
      shin.add(tongue);

      // Outer & inner side swoosh / stripe plates
      for (const sideSign of [-1, 1]) {
        const stripe = new THREE.Mesh(
          trackGeo(createBeveledPlateGeometry(0.014, 0.024, 0.145, 0.005)),
          shoeAccentMat,
        );
        stripe.position.set(sideSign * 0.064, -0.398, 0.046);
        stripe.rotation.x = -0.14;
        shin.add(stripe);

        // Glowing midsole air bubble bar
        const airBubble = new THREE.Mesh(
          trackGeo(createBeveledPlateGeometry(0.016, 0.022, 0.092, 0.006)),
          shoeAccentMat,
        );
        airBubble.position.set(sideSign * 0.066, -0.443, -0.006);
        shin.add(airBubble);
      }

      // Toe bumper cap
      const toeCap = new THREE.Mesh(
        trackGeo(createBeveledPlateGeometry(0.118, 0.032, 0.058, 0.012)),
        shoeAccentMat,
      );
      toeCap.position.set(0, -0.422, 0.172);
      shin.add(toeCap);

      // Heel pull tab
      const heelTab = new THREE.Mesh(
        trackGeo(createBeveledPlateGeometry(0.044, 0.046, 0.018, 0.006)),
        shoeAccentMat,
      );
      heelTab.position.set(0, -0.322, -0.072);
      shin.add(heelTab);
    }

    return { hip, shin };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  const kickTrailArc = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.18, 0.68)), trailMatKick);
  kickTrailArc.position.set(0, -0.36, 0.18);
  kickTrailArc.rotation.x = Math.PI / 3;
  rightLeg.shin.add(kickTrailArc);

  // Contrail / Foot Ring
  let auraRing: THREE.Mesh | null = null;
  const auraItem = LOCKER_EXTRAS.find((i) => i.id === loadout.auraId && i.category === 'aura');
  if (auraItem && auraItem.id !== 'aura_none') {
    const auraMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: auraItem.color || skin.accent,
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

  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: getContactShadowTexture(),
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    }),
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.66, 20)), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const rig: FighterRig3D = {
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
    gunGroup,
    pickaxeGroup,
    gliderGroup,
    gunBarrel,
    gunBody,
    gunAccent,
    muzzleFlash,
    auraRing,
    parryShield,
    weaponTrailLeft: leftArm.trailArc,
    weaponTrailRight: rightArm.trailArc,
    weaponTrailKick: kickTrailArc,
    contactShadow,
    hitFlashMaterials,
    setGunVisual(gunId: GunId, drawn: boolean, rarity?: RarityTier) {
      const gun = getGunDef(gunId);
      const rColor = rarity ? RARITY_COLORS[rarity]?.hex ?? gun.color : gun.color;
      gunGroup.visible = drawn;
      if (drawn) pickaxeGroup.visible = false;
      gunAccentMat.color.set(rColor);
      gunAccentMat.emissive.set(rColor);
      gunLensMat.color.set(gunId === 'apex_railgun' ? '#FDE047' : '#38BDF8');
      gunLensMat.emissive.set(gunId === 'apex_railgun' ? '#F59E0B' : '#0EA5E9');

      // Authentic per-class weapon silhouette
      const isPistol = gunId === 'rust_pistol';
      const isSmg = gunId === 'viper_smg' || gunId === 'compact_smg';
      const isCompact = gunId === 'compact_smg';
      const isShotgun = gunId === 'foundry_shotgun';
      const isAr = gunId === 'pulse_carbine';
      const isSniper = gunId === 'marksman_rifle';
      const isRail = gunId === 'apex_railgun';

      gunStock.visible = !isPistol && !isCompact;
      gunMag.visible = !isCompact && !isShotgun && !isPistol;
      gunTopMag.visible = isCompact;
      gunPump.visible = isShotgun;
      gunScopeGroup.visible = isSniper || isRail;
      gunRailCore.visible = isRail;
      gunReflex.visible = isAr;
      gunMuzzleBrake.visible = isSniper || isAr;

      if (isPistol) {
        gunBody.scale.set(0.82, 0.85, 0.62);
        gunBarrel.scale.set(0.85, 0.42, 0.85);
        gunBarrel.position.set(0, 0.036, 0.16);
        muzzleFlash.position.set(0, 0.036, 0.28);
      } else if (isSmg) {
        gunBody.scale.set(1.0, 1.05, isCompact ? 1.08 : 0.88);
        gunBarrel.scale.set(0.95, 0.56, 0.95);
        gunBarrel.position.set(0, 0.035, 0.22);
        muzzleFlash.position.set(0, 0.035, 0.36);
      } else if (isShotgun) {
        gunBody.scale.set(1.22, 1.12, 1.25);
        gunBarrel.scale.set(1.55, 1.22, 1.55);
        gunBarrel.position.set(0, 0.036, 0.32);
        muzzleFlash.position.set(0, 0.036, 0.54);
      } else if (isSniper || isRail) {
        gunBody.scale.set(1.05, 1.15, 1.48);
        gunBarrel.scale.set(1.18, 1.75, 1.18);
        gunBarrel.position.set(0, 0.035, 0.42);
        gunMuzzleBrake.position.set(0, 0.035, 0.68);
        muzzleFlash.position.set(0, 0.035, 0.72);
      } else {
        // Striker Assault Rifle
        gunBody.scale.set(1.04, 1.06, 1.28);
        gunBarrel.scale.set(1.02, 1.18, 1.02);
        gunBarrel.position.set(0, 0.035, 0.3);
        gunMuzzleBrake.position.set(0, 0.035, 0.49);
        muzzleFlash.position.set(0, 0.035, 0.54);
      }
    },
    setActiveTool(mode: 'pickaxe' | 'gun' | 'heal' | 'build', gunId = null, rarity?: RarityTier) {
      if (mode === 'gun' && gunId) {
        this.setGunVisual(gunId, true, rarity);
        this.setHealProp(null);
      } else if (mode === 'pickaxe') {
        gunGroup.visible = false;
        pickaxeGroup.visible = true;
        this.setHealProp(null);
      } else {
        gunGroup.visible = false;
        pickaxeGroup.visible = false;
        this.setHealProp(null);
      }
    },
    setHealProp(healId: HealItemId | null) {
      rig._activeHealId = healId;
      miniPot.visible = healId === 'mini_shield';
      bigPot.visible = healId === 'big_shield';
      chugSplash.visible = healId === 'chug_splash';
      splashRing.visible = false; // ground splash spawns in world space so it never follows the player
      medkit.visible = healId === 'medkit';
      bandageRoll.visible = healId === 'bandage';
      bandageWrap.visible = healId === 'bandage';
      if (!healId) {
        miniPot.position.set(0.0, -0.255, 0.06);
        miniPot.rotation.set(Math.PI * 0.45, 0, 0);
        chugSplash.position.set(0.0, -0.255, 0.05);
        chugSplash.rotation.set(Math.PI * 0.45, 0, 0);
        bigPot.rotation.set(0, 0, 0);
        medkit.rotation.set(0, 0, 0);
        medkitLid.rotation.x = 0;
        splashRingMat.opacity = 0;
        bandageWrap.scale.set(1, 1, 1);
      }
    },
    _activeHealId: null,
    _healProps: {
      miniPot,
      bigPot,
      chugSplash,
      splashRing,
      medkit,
      medkitLid,
      bandageRoll,
      bandageWrap,
    },
    _lHandGroup: lHandGroup,
    setGliderOpen(open: boolean) {
      gliderGroup.visible = open;
    },
    setMuzzleFlash(amount: number) {
      muzzleFlash.visible = amount > 0.05;
      muzzleFlashMat.opacity = Math.min(1, amount);
      muzzleFlash.scale.setScalar(0.75 + amount * 0.75);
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

  if (!enableShadows) {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = false;
      }
    });
  }

  return rig;
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

const initializedRigs = new WeakSet<FighterRig3D>();

// Zero-allocation pose target buffer
const _poseTarget = {
  bpY: 0,
  bpRx: 0,
  bpRz: 0,
  tY: 0.95,
  tRx: 0,
  tRy: 0,
  tRz: 0,
  hRx: 0,
  hRy: 0,
  hRz: 0,
  lsRx: 0,
  lsRy: 0,
  lsRz: 0,
  lfRx: 0,
  rsRx: 0,
  rsRy: 0,
  rsRz: 0,
  rfRx: 0,
  lhRx: 0,
  lhRz: 0,
  lshRx: 0,
  rhRx: 0,
  rhRz: 0,
  rshRx: 0,
  gRz: 0,
};

function resetPoseTarget(): void {
  _poseTarget.bpY = 0;
  _poseTarget.bpRx = 0;
  _poseTarget.bpRz = 0;
  _poseTarget.tY = 0.95;
  _poseTarget.tRx = 0;
  _poseTarget.tRy = 0;
  _poseTarget.tRz = 0;
  _poseTarget.hRx = 0;
  _poseTarget.hRy = 0;
  _poseTarget.hRz = 0;
  _poseTarget.lsRx = 0;
  _poseTarget.lsRy = 0;
  _poseTarget.lsRz = 0;
  _poseTarget.lfRx = 0;
  _poseTarget.rsRx = 0;
  _poseTarget.rsRy = 0;
  _poseTarget.rsRz = 0;
  _poseTarget.rfRx = 0;
  _poseTarget.lhRx = 0;
  _poseTarget.lhRz = 0;
  _poseTarget.lshRx = 0;
  _poseTarget.rhRx = 0;
  _poseTarget.rhRz = 0;
  _poseTarget.rshRx = 0;
  _poseTarget.gRz = 0;
}

function applyPoseTarget(rig: FighterRig3D, alpha: number): void {
  const blend = (cur: number, target: number) => (alpha >= 0.999 ? target : cur + (target - cur) * alpha);

  rig.bodyPivot.position.set(0, blend(rig.bodyPivot.position.y, _poseTarget.bpY), 0);
  rig.bodyPivot.rotation.set(
    blend(rig.bodyPivot.rotation.x, _poseTarget.bpRx),
    0,
    blend(rig.bodyPivot.rotation.z, _poseTarget.bpRz),
  );
  rig.torso.position.y = blend(rig.torso.position.y, _poseTarget.tY);
  rig.torso.rotation.set(
    blend(rig.torso.rotation.x, _poseTarget.tRx),
    blend(rig.torso.rotation.y, _poseTarget.tRy),
    blend(rig.torso.rotation.z, _poseTarget.tRz),
  );
  rig.headGroup.rotation.set(
    blend(rig.headGroup.rotation.x, _poseTarget.hRx),
    blend(rig.headGroup.rotation.y, _poseTarget.hRy),
    blend(rig.headGroup.rotation.z, _poseTarget.hRz),
  );
  rig.leftShoulder.rotation.set(
    blend(rig.leftShoulder.rotation.x, _poseTarget.lsRx),
    blend(rig.leftShoulder.rotation.y, _poseTarget.lsRy),
    blend(rig.leftShoulder.rotation.z, _poseTarget.lsRz),
  );
  rig.leftForearm.rotation.set(blend(rig.leftForearm.rotation.x, _poseTarget.lfRx), 0, 0);
  rig.rightShoulder.rotation.set(
    blend(rig.rightShoulder.rotation.x, _poseTarget.rsRx),
    blend(rig.rightShoulder.rotation.y, _poseTarget.rsRy),
    blend(rig.rightShoulder.rotation.z, _poseTarget.rsRz),
  );
  rig.rightForearm.rotation.set(blend(rig.rightForearm.rotation.x, _poseTarget.rfRx), 0, 0);
  rig.leftHip.rotation.set(
    blend(rig.leftHip.rotation.x, _poseTarget.lhRx),
    0,
    blend(rig.leftHip.rotation.z, _poseTarget.lhRz),
  );
  rig.leftShin.rotation.set(blend(rig.leftShin.rotation.x, _poseTarget.lshRx), 0, 0);
  rig.rightHip.rotation.set(
    blend(rig.rightHip.rotation.x, _poseTarget.rhRx),
    0,
    blend(rig.rightHip.rotation.z, _poseTarget.rhRz),
  );
  rig.rightShin.rotation.set(blend(rig.rightShin.rotation.x, _poseTarget.rshRx), 0, 0);
  rig.gliderGroup.rotation.z = blend(rig.gliderGroup.rotation.z, _poseTarget.gRz);
}

export function animateFighterRig(
  rig: FighterRig3D,
  pose: FighterPose,
  time: number,
  stridePhase: number,
  actionProgress = 0,
  attackIndex = 0,
  emoteId: EmoteId = 'em_boogie',
  dt = 0,
): void {
  resetPoseTarget();

  rig.parryShield.visible = pose === 'parry';
  const useLeftHand = pose === 'light' && attackIndex % 2 === 0;
  (rig.weaponTrailLeft.material as THREE.MeshBasicMaterial).opacity =
    pose === 'light' && useLeftHand ? 0.55 : 0.0;
  (rig.weaponTrailRight.material as THREE.MeshBasicMaterial).opacity =
    pose === 'light' && !useLeftHand ? 0.62 : 0.0;
  (rig.weaponTrailKick.material as THREE.MeshBasicMaterial).opacity =
    pose === 'heavy' ? 0.6 : 0.0;

  if (rig.auraRing) {
    rig.auraRing.rotation.z = time * 1.1;
  }

  let dampLambda = 16;

  if (rig._lHandGroup) {
    rig._lHandGroup.visible = pose === 'emote' && emoteId === 'em_takel';
  }
  if (pose !== 'heal' && rig._healProps && rig._activeHealId) {
    rig.setHealProp(null);
  }

  if (pose === 'ko') {
    // Eliminated players vanish instead of lying flat on the ground
    rig.root.visible = false;
    return;
  } else if (pose === 'shoot' || pose === 'grapple') {
    dampLambda = 28;
    const recoil = pose === 'shoot' ? Math.sin(Math.min(1, actionProgress) * Math.PI) * 0.2 : 0;
    _poseTarget.tRx = 0.05 - recoil * 0.18;
    _poseTarget.tRy = 0.12;
    _poseTarget.rsRx = -1.38 - recoil;
    _poseTarget.rsRy = 0.04;
    _poseTarget.rsRz = 0.05;
    _poseTarget.rfRx = -0.18;
    _poseTarget.lsRx = -0.95;
    _poseTarget.lsRy = 0.28;
    _poseTarget.lsRz = -0.18;
    _poseTarget.lfRx = -1.1;
    _poseTarget.lhRx = -0.14;
    _poseTarget.lhRz = -0.05;
    _poseTarget.lshRx = 0.18;
    _poseTarget.rhRx = 0.14;
    _poseTarget.rhRz = 0.05;
    _poseTarget.rshRx = 0.16;
  } else if (pose === 'reload') {
    dampLambda = 18;
    const sway = Math.sin(time * 9) * 0.18;
    _poseTarget.tRx = 0.16;
    _poseTarget.tRy = -0.2;
    _poseTarget.hRx = 0.22;
    _poseTarget.hRy = 0.15;
    _poseTarget.rsRx = -0.85;
    _poseTarget.rsRy = 0.28;
    _poseTarget.rsRz = 0.14;
    _poseTarget.rfRx = -1.15;
    _poseTarget.lsRx = -0.9 + sway;
    _poseTarget.lsRy = 0.35;
    _poseTarget.lsRz = -0.2;
    _poseTarget.lfRx = -1.35 + sway;
  } else if (pose === 'heal') {
    dampLambda = 16;
    const healId = rig._activeHealId;
    const p = Math.max(0, Math.min(1, actionProgress));
    const props = rig._healProps;

    if (healId === 'chug_splash') {
      // Throw splash bottle down onto your feet -> splash burst ring expands!
      const throwPhase = Math.min(1, p * 1.45);
      _poseTarget.tRx = 0.34;
      _poseTarget.hRx = 0.36;
      _poseTarget.rsRx = -1.2 + throwPhase * 1.4;
      _poseTarget.rfRx = -0.4;
      _poseTarget.lsRx = -0.45;
      _poseTarget.lhRx = -0.28;
      _poseTarget.lshRx = 0.42;
      _poseTarget.rhRx = -0.18;
      _poseTarget.rshRx = 0.3;
      if (props) {
        // Hide in-hand bottle after windup; world-space thrown jar & splash ring take over at exact release coordinates
        props.chugSplash.visible = throwPhase < 0.72;
        props.chugSplash.position.set(0.0, -0.255, 0.05);
        props.chugSplash.rotation.set(Math.PI * 0.45 - throwPhase * 0.8, 0, 0);
        props.splashRing.visible = false;
      }
    } else if (healId === 'mini_shield') {
      // One-hand small blue glass bottle -> lift to mouth -> toss away!
      const sip = p < 0.78 ? Math.sin(Math.min(1, p / 0.78) * Math.PI) : 0;
      const toss = Math.max(0, (p - 0.78) / 0.22);
      _poseTarget.bpY = -0.12;
      _poseTarget.tRx = 0.08 - sip * 0.14;
      _poseTarget.hRx = -0.18 * sip;
      _poseTarget.rsRx = -1.55 - sip * 0.35 + toss * 0.95;
      _poseTarget.rsRy = -0.22;
      _poseTarget.rfRx = -1.65 + toss * 0.85;
      _poseTarget.lsRx = -0.18;
      _poseTarget.lsRz = -0.15;
      _poseTarget.lhRx = -0.45;
      _poseTarget.lshRx = 0.82;
      _poseTarget.rhRx = -0.45;
      _poseTarget.rshRx = 0.82;
      if (props) {
        props.miniPot.visible = toss < 0.95;
        props.miniPot.position.set(toss * 0.65, -0.255 - toss * 0.42, 0.06 + toss * 0.35);
        props.miniPot.rotation.set(Math.PI * 0.45 + sip * 0.8 + toss * 4.5, 0, toss * 3.2);
      }
    } else if (healId === 'big_shield') {
      // Both hands cradling big rounded blue glass jug tilted up to drink
      const gulp = Math.sin(time * 5.2) * 0.08;
      _poseTarget.bpY = -0.16;
      _poseTarget.tRx = -0.05 + gulp;
      _poseTarget.hRx = -0.32 - gulp;
      _poseTarget.lsRx = -1.38;
      _poseTarget.lsRy = 0.42;
      _poseTarget.lfRx = -1.18;
      _poseTarget.rsRx = -1.38;
      _poseTarget.rsRy = -0.42;
      _poseTarget.rfRx = -1.18;
      _poseTarget.lhRx = -0.5;
      _poseTarget.lshRx = 0.9;
      _poseTarget.rhRx = -0.5;
      _poseTarget.rshRx = 0.9;
      if (props) {
        props.bigPot.position.set(0, 0.46 + gulp * 0.12, 0.34);
        props.bigPot.rotation.x = -0.78 - gulp * 0.6;
      }
    } else if (healId === 'medkit') {
      // White/red hinged medkit box opening in front of crouched player
      const openAmt = Math.min(1, p * 2.2);
      const wrap = Math.sin(time * 8.0) * 0.12;
      _poseTarget.bpY = -0.18;
      _poseTarget.tRx = 0.28;
      _poseTarget.hRx = 0.26;
      _poseTarget.lsRx = -0.92 + wrap;
      _poseTarget.lsRy = 0.36;
      _poseTarget.lfRx = -1.2;
      _poseTarget.rsRx = -0.92 - wrap;
      _poseTarget.rsRy = -0.36;
      _poseTarget.rfRx = -1.2;
      _poseTarget.lhRx = -0.55;
      _poseTarget.lshRx = 0.96;
      _poseTarget.rhRx = -0.55;
      _poseTarget.rshRx = 0.96;
      if (props) {
        props.medkitLid.rotation.x = -openAmt * 1.65;
        props.medkit.position.set(0, 0.18, 0.44);
      }
    } else if (healId === 'bandage') {
      // Wrap white bandage roll visibly around left forearm back-and-forth
      const orbit = time * 8.5;
      _poseTarget.bpY = -0.16;
      _poseTarget.tRx = 0.22;
      _poseTarget.hRx = 0.24;
      _poseTarget.lsRx = -0.95;
      _poseTarget.lsRy = 0.42;
      _poseTarget.lfRx = -1.25;
      _poseTarget.rsRx = -0.95 + Math.sin(orbit) * 0.16;
      _poseTarget.rsRy = -0.35 + Math.cos(orbit) * 0.22;
      _poseTarget.rfRx = -1.35;
      _poseTarget.lhRx = -0.5;
      _poseTarget.lshRx = 0.92;
      _poseTarget.rhRx = -0.5;
      _poseTarget.rshRx = 0.92;
      if (props) {
        props.bandageWrap.scale.set(1.0 + p * 0.14, 0.8 + p * 0.9, 1.0 + p * 0.14);
        props.bandageRoll.rotation.x = orbit;
      }
    } else {
      const pulse = Math.sin(time * 7) * 0.14;
      _poseTarget.bpY = -0.16;
      _poseTarget.tRx = 0.28;
      _poseTarget.hRx = 0.22;
      _poseTarget.lsRx = -0.95 + pulse;
      _poseTarget.lsRy = 0.32;
      _poseTarget.lsRz = -0.22;
      _poseTarget.lfRx = -1.45;
      _poseTarget.rsRx = -0.95 - pulse;
      _poseTarget.rsRy = -0.32;
      _poseTarget.rsRz = 0.22;
      _poseTarget.rfRx = -1.45;
      _poseTarget.lhRx = -0.55;
      _poseTarget.lhRz = -0.08;
      _poseTarget.lshRx = 0.95;
      _poseTarget.rhRx = -0.55;
      _poseTarget.rhRz = 0.08;
      _poseTarget.rshRx = 0.95;
    }
  } else if (pose === 'idle') {
    dampLambda = 13;
    const bounce = Math.sin(time * 2.1);
    const breath = Math.sin(time * 1.7);
    const holdingGun = rig.gunGroup.visible;
    const holdingPickaxe = rig.pickaxeGroup.visible;

    _poseTarget.bpY = -0.022 + Math.abs(bounce) * 0.009;
    _poseTarget.tRx = 0.025 + breath * 0.014;
    _poseTarget.hRx = -0.02 - breath * 0.012;

    if (holdingGun) {
      // Original Fortnite two-handed rifle cradle
      _poseTarget.tRy = -0.22;
      _poseTarget.hRy = 0.2;
      _poseTarget.rsRx = -0.78 + breath * 0.025;
      _poseTarget.rsRy = -0.28;
      _poseTarget.rsRz = 0.14;
      _poseTarget.rfRx = -0.94;
      _poseTarget.lsRx = -0.94 + breath * 0.025;
      _poseTarget.lsRy = 0.44;
      _poseTarget.lsRz = -0.14;
      _poseTarget.lfRx = -1.16;
    } else if (holdingPickaxe) {
      // Original Fortnite Pickaxe ready stance
      _poseTarget.tRy = -0.18;
      _poseTarget.hRy = 0.16;
      _poseTarget.rsRx = -0.5 + breath * 0.03;
      _poseTarget.rsRy = -0.18;
      _poseTarget.rsRz = 0.22;
      _poseTarget.rfRx = -0.88;
      _poseTarget.lsRx = -0.18 - breath * 0.025;
      _poseTarget.lsRy = 0.08;
      _poseTarget.lsRz = -0.2;
      _poseTarget.lfRx = -0.55;
    } else {
      // Original Fortnite Lobby contrapposto hero stance
      _poseTarget.tRy = -0.18 + Math.sin(time * 0.7) * 0.03;
      _poseTarget.hRy = 0.16 - Math.sin(time * 0.7) * 0.03;
      _poseTarget.lsRx = 0.14 + breath * 0.03;
      _poseTarget.lsRy = -0.12;
      _poseTarget.lsRz = -0.25;
      _poseTarget.lfRx = -0.78;
      _poseTarget.rsRx = -0.14 - breath * 0.03;
      _poseTarget.rsRy = 0.1;
      _poseTarget.rsRz = 0.18;
      _poseTarget.rfRx = -0.46;
    }

    _poseTarget.lhRx = -0.11;
    _poseTarget.lhRz = -0.075;
    _poseTarget.lshRx = 0.16;
    _poseTarget.rhRx = 0.09;
    _poseTarget.rhRz = 0.075;
    _poseTarget.rshRx = 0.09;
  } else if (pose === 'run') {
    dampLambda = 20;
    const s = Math.sin(stridePhase);
    const c = Math.cos(stridePhase);
    const holdingGun = rig.gunGroup.visible;

    _poseTarget.bpY = -0.035 + Math.abs(c) * 0.055;
    _poseTarget.tRx = 0.2;
    _poseTarget.tRy = holdingGun ? -0.22 - s * 0.07 : -s * 0.16;
    _poseTarget.hRx = -0.12;
    _poseTarget.hRy = holdingGun ? 0.2 : s * 0.11;
    _poseTarget.lhRx = s * 0.78;
    _poseTarget.lhRz = -0.05;
    _poseTarget.lshRx = Math.max(0.12, -c * 0.92 + 0.25);
    _poseTarget.rhRx = -s * 0.78;
    _poseTarget.rhRz = 0.05;
    _poseTarget.rshRx = Math.max(0.12, c * 0.92 + 0.25);

    if (holdingGun) {
      // Tactical Fortnite rifle sprint across chest
      _poseTarget.rsRx = -0.82 + s * 0.08;
      _poseTarget.rsRy = -0.26;
      _poseTarget.rsRz = 0.14;
      _poseTarget.rfRx = -0.96;
      _poseTarget.lsRx = -0.96 - s * 0.08;
      _poseTarget.lsRy = 0.42;
      _poseTarget.lsRz = -0.12;
      _poseTarget.lfRx = -1.16;
    } else {
      _poseTarget.lsRx = -s * 0.72 - 0.15;
      _poseTarget.lsRy = 0.08;
      _poseTarget.lsRz = -0.16;
      _poseTarget.lfRx = -1.12;
      _poseTarget.rsRx = s * 0.55 - 0.35;
      _poseTarget.rsRy = -0.08;
      _poseTarget.rsRz = 0.16;
      _poseTarget.rfRx = -1.04;
    }
  } else if (pose === 'jump') {
    dampLambda = 16;
    _poseTarget.tRx = 0.12;
    _poseTarget.tRy = -0.1;
    _poseTarget.hRx = -0.07;
    _poseTarget.hRy = 0.08;
    _poseTarget.lhRx = -0.7;
    _poseTarget.lhRz = -0.08;
    _poseTarget.lshRx = 1.02;
    _poseTarget.rhRx = -0.26;
    _poseTarget.rhRz = 0.08;
    _poseTarget.rshRx = 0.52;
    _poseTarget.lsRx = -0.9;
    _poseTarget.lsRy = 0.18;
    _poseTarget.lsRz = -0.3;
    _poseTarget.rsRx = -0.78;
    _poseTarget.rsRy = -0.18;
    _poseTarget.rsRz = 0.3;
    _poseTarget.lfRx = -1.1;
    _poseTarget.rfRx = -1.1;
  } else if (pose === 'dash') {
    dampLambda = 24;
    _poseTarget.tRx = 0.42;
    _poseTarget.tRy = -0.2;
    _poseTarget.hRx = -0.28;
    _poseTarget.hRy = 0.15;
    _poseTarget.lsRx = 0.62;
    _poseTarget.lsRz = -0.25;
    _poseTarget.lfRx = -0.65;
    _poseTarget.rsRx = 0.62;
    _poseTarget.rsRz = 0.25;
    _poseTarget.rfRx = -0.65;
    _poseTarget.lhRx = 0.45;
    _poseTarget.rhRx = -0.35;
    _poseTarget.lshRx = 0.45;
    _poseTarget.rshRx = 0.65;
  } else if (pose === 'parry') {
    dampLambda = 26;
    _poseTarget.bpY = -0.05;
    _poseTarget.tRx = 0.08;
    _poseTarget.tRy = -0.1;
    _poseTarget.hRx = 0.22;
    _poseTarget.hRy = 0.08;
    _poseTarget.lsRx = -1.32;
    _poseTarget.lsRy = 0.35;
    _poseTarget.lsRz = -0.14;
    _poseTarget.lfRx = -1.62;
    _poseTarget.rsRx = -1.32;
    _poseTarget.rsRy = -0.35;
    _poseTarget.rsRz = 0.14;
    _poseTarget.rfRx = -1.62;
    _poseTarget.lhRx = -0.26;
    _poseTarget.lhRz = -0.1;
    _poseTarget.lshRx = 0.36;
    _poseTarget.rhRx = 0.22;
    _poseTarget.rhRz = 0.1;
    _poseTarget.rshRx = 0.28;
    rig.parryShield.rotation.y = time * 2.5;
  } else if (pose === 'light') {
    dampLambda = 32;
    const p = Math.min(1, Math.max(0, actionProgress));
    const snap = p < 0.5 ? easeOutBack(p * 2) : Math.max(0, 1 - (p - 0.5) * 2);
    _poseTarget.bpY = -0.05;
    if (useLeftHand) {
      _poseTarget.tRx = 0.14 * snap;
      _poseTarget.tRy = 0.52 * snap;
      _poseTarget.hRx = -0.06;
      _poseTarget.hRy = -0.45 * snap;
      _poseTarget.lsRx = -0.92 - 0.65 * snap;
      _poseTarget.lsRy = -0.15 * snap;
      _poseTarget.lsRz = -0.14;
      _poseTarget.lfRx = -1.5 + 1.42 * snap;
      _poseTarget.rsRx = -0.88;
      _poseTarget.rsRy = -0.25;
      _poseTarget.rsRz = 0.24;
      _poseTarget.rfRx = -1.72;
    } else {
      _poseTarget.tRx = 0.22 * snap;
      _poseTarget.tRy = -0.68 * snap;
      _poseTarget.hRx = -0.08;
      _poseTarget.hRy = 0.58 * snap;
      _poseTarget.rsRx = -0.85 - 0.72 * snap;
      _poseTarget.rsRy = 0.18 * snap;
      _poseTarget.rsRz = 0.14;
      _poseTarget.rfRx = -1.62 + 1.54 * snap;
      _poseTarget.lsRx = -0.95;
      _poseTarget.lsRy = 0.25;
      _poseTarget.lsRz = -0.24;
      _poseTarget.lfRx = -1.7;
    }
    _poseTarget.lhRx = -0.28 - 0.12 * snap;
    _poseTarget.lhRz = -0.08;
    _poseTarget.lshRx = 0.36;
    _poseTarget.rhRx = 0.28 + 0.14 * snap;
    _poseTarget.rhRz = 0.08;
    _poseTarget.rshRx = 0.26;
  } else if (pose === 'heavy') {
    dampLambda = 30;
    const p = Math.min(1, Math.max(0, actionProgress));
    let chamber = 0;
    let extend = 0;
    if (p < 0.32) {
      chamber = p / 0.32;
    } else if (p < 0.68) {
      chamber = 1;
      extend = Math.sin(((p - 0.32) / 0.36) * Math.PI);
    } else {
      chamber = Math.max(0, 1 - (p - 0.68) / 0.32);
    }
    _poseTarget.bpY = -0.03 + chamber * 0.04;
    _poseTarget.tRx = -0.22 * chamber - 0.12 * extend;
    _poseTarget.tRy = -0.62 * chamber - 0.25 * extend;
    _poseTarget.tRz = 0.28 * chamber;
    _poseTarget.hRx = 0.18 * chamber;
    _poseTarget.hRy = 0.58 * chamber;
    _poseTarget.hRz = -0.18 * chamber;
    _poseTarget.rhRx = -1.32 * chamber - 0.28 * extend;
    _poseTarget.rhRz = 0.26 * chamber + 0.14 * extend;
    _poseTarget.rshRx = 1.65 * chamber - 1.56 * extend;
    _poseTarget.lhRx = -0.12 * chamber;
    _poseTarget.lhRz = -0.1;
    _poseTarget.lshRx = 0.22;
    _poseTarget.lsRx = -0.98;
    _poseTarget.lsRy = 0.24;
    _poseTarget.lsRz = -0.32;
    _poseTarget.lfRx = -1.55;
    _poseTarget.rsRx = -0.65;
    _poseTarget.rsRy = -0.25;
    _poseTarget.rsRz = 0.38;
    _poseTarget.rfRx = -1.45;
  } else if (pose === 'skydive') {
    dampLambda = 12;
    const sway = Math.sin(time * 4.5) * 0.08;
    _poseTarget.bpRx = 1.24;
    _poseTarget.bpRz = sway;
    _poseTarget.tRx = -0.24;
    _poseTarget.hRx = -0.78;
    _poseTarget.lsRx = -0.35;
    _poseTarget.lsRz = -0.92;
    _poseTarget.lfRx = -0.32;
    _poseTarget.rsRx = -0.35;
    _poseTarget.rsRz = 0.92;
    _poseTarget.rfRx = -0.32;
    _poseTarget.lhRx = 0.24;
    _poseTarget.lhRz = -0.14;
    _poseTarget.lshRx = 0.34;
    _poseTarget.rhRx = 0.24;
    _poseTarget.rhRz = 0.14;
    _poseTarget.rshRx = 0.34;
  } else if (pose === 'glider') {
    dampLambda = 13;
    const bank = Math.sin(time * 2.2) * 0.07;
    _poseTarget.bpRx = 0.18;
    _poseTarget.bpRz = bank;
    _poseTarget.tRx = 0.08;
    _poseTarget.lsRx = -2.65;
    _poseTarget.lsRy = 0.12;
    _poseTarget.lsRz = -0.22;
    _poseTarget.lfRx = -0.35;
    _poseTarget.rsRx = -2.65;
    _poseTarget.rsRy = -0.12;
    _poseTarget.rsRz = 0.22;
    _poseTarget.rfRx = -0.35;
    _poseTarget.lhRx = 0.22;
    _poseTarget.lhRz = -0.08;
    _poseTarget.lshRx = 0.42;
    _poseTarget.rhRx = -0.08;
    _poseTarget.rhRz = 0.08;
    _poseTarget.rshRx = 0.32;
    _poseTarget.gRz = bank * 1.4;
  } else if (pose === 'slide') {
    dampLambda = 18;
    _poseTarget.bpY = -0.34;
    _poseTarget.tRx = -0.42;
    _poseTarget.tRy = -0.18;
    _poseTarget.tRz = 0.06;
    _poseTarget.hRx = 0.32;
    _poseTarget.hRy = 0.12;
    _poseTarget.lhRx = -1.35;
    _poseTarget.lhRz = -0.08;
    _poseTarget.lshRx = 0.22;
    _poseTarget.rhRx = 0.25;
    _poseTarget.rhRz = 0.12;
    _poseTarget.rshRx = 1.45;
    _poseTarget.rsRx = -1.05;
    _poseTarget.rsRz = 0.1;
    _poseTarget.lsRx = 0.35;
    _poseTarget.lsRz = -0.35;
  } else if (pose === 'crawl') {
    // True DBNO hands-and-knees crawl (replaces sliding when knocked down!)
    dampLambda = 16;
    const isMoving = Math.abs(actionProgress) > 0.05;
    const swing = isMoving ? Math.sin(stridePhase * 1.45) : 0;
    const liftL = isMoving ? Math.max(0, Math.cos(stridePhase * 1.45)) * 0.28 : 0;
    const liftR = isMoving ? Math.max(0, -Math.cos(stridePhase * 1.45)) * 0.28 : 0;
    _poseTarget.bpY = -0.68 + (isMoving ? Math.abs(swing) * 0.04 : 0);
    _poseTarget.tRx = 1.24;
    _poseTarget.tRy = swing * 0.09;
    _poseTarget.tRz = swing * 0.07;
    // Head tilted UP to look forward while crawling
    _poseTarget.hRx = -0.96;
    _poseTarget.hRy = -swing * 0.08;
    // Left & right arms reaching forward alternately onto ground
    _poseTarget.lsRx = -1.48 - swing * 0.42 - liftL;
    _poseTarget.lsRz = -0.22;
    _poseTarget.lfRx = -0.35;
    _poseTarget.rsRx = -1.48 + swing * 0.42 - liftR;
    _poseTarget.rsRz = 0.22;
    _poseTarget.rfRx = -0.35;
    // Knees bent underneath hips pushing off ground
    _poseTarget.lhRx = -0.95 + swing * 0.36;
    _poseTarget.lhRz = -0.14;
    _poseTarget.lshRx = 1.68;
    _poseTarget.rhRx = -0.95 - swing * 0.36;
    _poseTarget.rhRz = 0.14;
    _poseTarget.rshRx = 1.68;
  } else if (pose === 'pickaxe') {
    dampLambda = 30;
    const p = Math.min(1, Math.max(0, actionProgress));
    const swing = p < 0.45 ? easeOutBack(p / 0.45) : Math.max(0, 1 - (p - 0.45) / 0.55);
    _poseTarget.tRx = 0.2 * swing;
    _poseTarget.tRy = -0.72 * swing + 0.28;
    _poseTarget.rsRx = -2.15 + 2.05 * swing;
    _poseTarget.rsRy = -0.25;
    _poseTarget.rsRz = 0.38 - 0.62 * swing;
    _poseTarget.rfRx = -0.52 - 0.4 * swing;
    _poseTarget.lsRx = -0.95;
    _poseTarget.lsRy = 0.25;
    _poseTarget.lsRz = -0.26;
    _poseTarget.lfRx = -1.15;
  } else if (pose === 'build') {
    dampLambda = 20;
    _poseTarget.tRx = 0.08;
    _poseTarget.tRy = -0.12;
    _poseTarget.lsRx = -1.05;
    _poseTarget.lsRy = 0.32;
    _poseTarget.lsRz = -0.16;
    _poseTarget.lfRx = -1.15;
    _poseTarget.rsRx = -1.12;
    _poseTarget.rsRy = -0.28;
    _poseTarget.rsRz = 0.16;
    _poseTarget.rfRx = -1.05;
  } else if (pose === 'emote') {
    dampLambda = 18;
    if (emoteId === 'em_floss') {
      const ph = time * 8.8;
      const armAlt = Math.sin(ph);
      const sw = Math.cos(ph);
      _poseTarget.bpY = Math.abs(sw) * 0.035;
      _poseTarget.tRx = 0.05;
      _poseTarget.tRy = sw * 0.22;
      _poseTarget.tRz = -sw * 0.14;
      _poseTarget.hRx = 0.04;
      _poseTarget.hRy = -sw * 0.14;
      _poseTarget.lsRx = -0.45 * armAlt;
      _poseTarget.lsRy = 0.18;
      _poseTarget.lsRz = -0.32 + sw * 0.48;
      _poseTarget.lfRx = -0.3;
      _poseTarget.rsRx = 0.45 * armAlt;
      _poseTarget.rsRy = -0.18;
      _poseTarget.rsRz = 0.32 + sw * 0.48;
      _poseTarget.rfRx = -0.3;
      _poseTarget.lhRx = -0.08;
      _poseTarget.lhRz = -0.1 + sw * 0.08;
      _poseTarget.rhRx = -0.08;
      _poseTarget.rhRz = 0.1 + sw * 0.08;
    } else if (emoteId === 'em_salute') {
      _poseTarget.bpY = 0.01;
      _poseTarget.tRx = -0.04;
      _poseTarget.tRy = -0.12;
      _poseTarget.hRx = -0.05;
      _poseTarget.hRy = 0.12;
      _poseTarget.rsRx = -2.02;
      _poseTarget.rsRy = -0.38;
      _poseTarget.rsRz = 0.18;
      _poseTarget.rfRx = -1.85;
      _poseTarget.lsRx = 0.25;
      _poseTarget.lsRz = -0.18;
      _poseTarget.lfRx = -0.45;
      _poseTarget.lhRz = -0.06;
      _poseTarget.rhRz = 0.06;
    } else if (emoteId === 'em_takel') {
      // Classic Fortnite "Take The L": double-bounce hop beat, crisp straight-leg alternating outward scissor kicks,
      // elbow-out hand-on-hip left arm, and upright sculpted "L" hand centered cleanly across the forehead facing forward!
      dampLambda = 24;
      const w = time * 8.2;
      const s = Math.sin(w);
      const kickL = Math.max(0, s);
      const kickR = Math.max(0, -s);
      const bounce = Math.abs(Math.sin(w));

      _poseTarget.bpY = Math.pow(bounce, 0.72) * 0.17;
      _poseTarget.bpRz = s * 0.095;
      _poseTarget.tRx = -0.08 + bounce * 0.05;
      _poseTarget.tRy = -s * 0.22;
      _poseTarget.tRz = s * 0.11;
      // Mild head tilt so forehead stays centered behind the sculpted L-hand
      _poseTarget.hRx = -0.04 + bounce * 0.03;
      _poseTarget.hRy = s * 0.07;
      _poseTarget.hRz = -s * 0.06;

      // Right arm raised cleanly to center forehead; lHandGroup counter-rotates forearm so "L" stands upright facing camera
      _poseTarget.rsRx = -1.86 + bounce * 0.04;
      _poseTarget.rsRy = -0.75;
      _poseTarget.rsRz = 0.0;
      _poseTarget.rfRx = -1.42;
      if (rig._lHandGroup) {
        rig._lHandGroup.rotation.set(-3.08, -0.2, -0.73 + s * 0.06);
      }

      // Left arm bent sharply in a confident elbow-out hand-on-hip pose
      _poseTarget.lsRx = 0.22 + bounce * 0.05;
      _poseTarget.lsRy = 0.96;
      _poseTarget.lsRz = -0.68 - Math.abs(s) * 0.06;
      _poseTarget.lfRx = -1.48;

      // Crisp alternating outward high-leg scissor kicks (mostly straight kicking leg, springy planted knee)
      const lKickAmt = Math.pow(kickL, 0.75);
      const rKickAmt = Math.pow(kickR, 0.75);
      _poseTarget.lhRx = kickL > 0.04 ? -1.18 * lKickAmt : 0.24 * rKickAmt;
      _poseTarget.lhRz = kickL > 0.04 ? -0.58 * lKickAmt : -0.08;
      _poseTarget.lshRx = kickL > 0.04 ? 0.1 * lKickAmt + (1 - lKickAmt) * 0.28 : 0.42 * rKickAmt;

      _poseTarget.rhRx = kickR > 0.04 ? -1.18 * rKickAmt : 0.24 * lKickAmt;
      _poseTarget.rhRz = kickR > 0.04 ? 0.58 * rKickAmt : 0.08;
      _poseTarget.rshRx = kickR > 0.04 ? 0.1 * rKickAmt + (1 - rKickAmt) * 0.28 : 0.42 * lKickAmt;
    } else if (emoteId === 'em_hero_pose') {
      // Repulsor Charge: wide hero stance raising glowing palms forward
      const pulse = Math.sin(time * 5.2);
      _poseTarget.bpY = 0.04 + pulse * 0.025;
      _poseTarget.tRx = -0.12;
      _poseTarget.tRy = 0.08;
      _poseTarget.lsRx = -1.35 + pulse * 0.08;
      _poseTarget.lsRz = -0.34;
      _poseTarget.lfRx = -0.32;
      _poseTarget.rsRx = -1.35 - pulse * 0.08;
      _poseTarget.rsRz = 0.34;
      _poseTarget.rfRx = -0.32;
      _poseTarget.lhRx = -0.12;
      _poseTarget.lhRz = -0.16;
      _poseTarget.rhRx = 0.12;
      _poseTarget.rhRz = 0.16;
    } else if (emoteId === 'em_blade_stance') {
      // Katana Flourish: athletic guard twist & sweeping slash
      const sw = Math.sin(time * 5.0);
      _poseTarget.bpY = -0.05;
      _poseTarget.tRx = 0.14;
      _poseTarget.tRy = sw * 0.55;
      _poseTarget.hRy = -sw * 0.35;
      _poseTarget.rsRx = -1.2 + sw * 0.55;
      _poseTarget.rsRy = -0.25;
      _poseTarget.rsRz = 0.32;
      _poseTarget.rfRx = -0.95;
      _poseTarget.lsRx = -0.85 - sw * 0.3;
      _poseTarget.lsRz = -0.28;
      _poseTarget.lfRx = -1.2;
      _poseTarget.lhRx = -0.32;
      _poseTarget.lhRz = -0.14;
      _poseTarget.lshRx = 0.42;
      _poseTarget.rhRx = 0.25;
      _poseTarget.rhRz = 0.14;
      _poseTarget.rshRx = 0.28;
    } else if (emoteId === 'em_griddy') {
      // Viral Griddy: leaning forward heel-toe strut, swinging arms wide & goggles eye taps!
      const p = time * 8.6;
      const step = Math.sin(p);
      const bounce = Math.abs(step);
      _poseTarget.bpY = bounce * 0.1;
      _poseTarget.tRx = 0.24;
      _poseTarget.tRy = step * 0.22;
      _poseTarget.hRx = -0.14;
      const goggle = Math.sin(time * 2.2) > 0.25;
      if (goggle) {
        _poseTarget.lsRx = -1.75;
        _poseTarget.lsRy = 0.48;
        _poseTarget.lsRz = -0.28;
        _poseTarget.lfRx = -1.35;
        _poseTarget.rsRx = -1.75;
        _poseTarget.rsRy = -0.48;
        _poseTarget.rsRz = 0.28;
        _poseTarget.rfRx = -1.35;
      } else {
        _poseTarget.lsRx = -0.35 + step * 0.95;
        _poseTarget.lsRz = -0.42;
        _poseTarget.lfRx = -0.5;
        _poseTarget.rsRx = -0.35 - step * 0.95;
        _poseTarget.rsRz = 0.42;
        _poseTarget.rfRx = -0.5;
      }
      _poseTarget.lhRx = step * 0.52;
      _poseTarget.lshRx = Math.max(0, -step) * 0.55;
      _poseTarget.rhRx = -step * 0.52;
      _poseTarget.rshRx = Math.max(0, step) * 0.55;
    } else if (emoteId === 'em_renegade') {
      // Renegade Groove: snappy crossed-arm pops & shoulder bounce
      const b = Math.floor(time * 3.8) % 4;
      const s = Math.sin(time * 10.5);
      _poseTarget.bpY = Math.abs(s) * 0.06;
      _poseTarget.tRz = s * 0.14;
      _poseTarget.tRy = (b % 2 === 0 ? 1 : -1) * 0.26;
      if (b === 0) {
        _poseTarget.lsRx = -1.5;
        _poseTarget.lsRy = 0.85;
        _poseTarget.lfRx = -1.2;
        _poseTarget.rsRx = -1.5;
        _poseTarget.rsRy = -0.85;
        _poseTarget.rfRx = -1.2;
      } else if (b === 1) {
        _poseTarget.lsRx = -2.35;
        _poseTarget.lsRz = -0.35;
        _poseTarget.rsRx = -0.9;
        _poseTarget.rsRz = 0.55;
      } else if (b === 2) {
        _poseTarget.rsRx = -2.35;
        _poseTarget.rsRz = 0.35;
        _poseTarget.lsRx = -0.9;
        _poseTarget.lsRz = -0.55;
      } else {
        _poseTarget.lsRx = -1.6;
        _poseTarget.lsRz = -0.85;
        _poseTarget.rsRx = -1.6;
        _poseTarget.rsRz = 0.85;
      }
      _poseTarget.lhRz = -0.18;
      _poseTarget.rhRz = 0.18;
    } else if (emoteId === 'em_orange_justice') {
      // Orange Justice: explosive wide-stance arm pumps & waist whip!
      const ph = time * 10.2;
      const pump = Math.sin(ph);
      const wide = Math.abs(Math.cos(ph));
      _poseTarget.bpY = -0.12 + wide * 0.2;
      _poseTarget.tRx = 0.18 * pump;
      _poseTarget.tRy = pump * 0.36;
      _poseTarget.tRz = -pump * 0.2;
      _poseTarget.lsRx = -1.85 + pump * 1.15;
      _poseTarget.lsRz = -0.68 - wide * 0.35;
      _poseTarget.lfRx = -0.4;
      _poseTarget.rsRx = -1.85 + pump * 1.15;
      _poseTarget.rsRz = 0.68 + wide * 0.35;
      _poseTarget.rfRx = -0.4;
      _poseTarget.lhRx = -0.32;
      _poseTarget.lhRz = -0.34;
      _poseTarget.lshRx = 0.45 + wide * 0.28;
      _poseTarget.rhRx = -0.32;
      _poseTarget.rhRz = 0.34;
      _poseTarget.rshRx = 0.45 + wide * 0.28;
    } else if (emoteId === 'em_slurp_toast') {
      // Slurp Toast: raise right glass high, gentle cheer bob & cool hip stance
      const bob = Math.sin(time * 4.2);
      _poseTarget.bpY = bob * 0.025;
      _poseTarget.tRy = -0.22;
      _poseTarget.tRz = 0.06;
      _poseTarget.hRy = 0.2;
      _poseTarget.hRx = -0.12 + bob * 0.06;
      _poseTarget.rsRx = -2.18 + bob * 0.18;
      _poseTarget.rsRy = -0.22;
      _poseTarget.rsRz = 0.26;
      _poseTarget.rfRx = -0.45;
      _poseTarget.lsRx = 0.18;
      _poseTarget.lsRy = 0.85;
      _poseTarget.lsRz = -0.58;
      _poseTarget.lfRx = -1.35;
      _poseTarget.lhRz = -0.12;
      _poseTarget.rhRz = 0.12;
    } else if (emoteId === 'em_victory_wave') {
      // Crown Wave: tall royal wave high overhead sweeping slowly side-to-side
      const wave = Math.sin(time * 5.8);
      _poseTarget.bpY = 0.03;
      _poseTarget.tRx = -0.06;
      _poseTarget.tRz = wave * 0.08;
      _poseTarget.hRy = -wave * 0.1;
      _poseTarget.rsRx = -2.62;
      _poseTarget.rsRz = 0.38 + wave * 0.34;
      _poseTarget.rfRx = -0.35 + wave * 0.18;
      _poseTarget.lsRx = 0.14;
      _poseTarget.lsRz = -0.34;
      _poseTarget.lfRx = -0.8;
      _poseTarget.lhRz = -0.08;
      _poseTarget.rhRz = 0.12;
    } else if (emoteId === 'em_disco_fever') {
      // 70s Disco Fever: alternating diagonal sky point to hip snap!
      const p = time * 6.4;
      const side = Math.sin(p) >= 0 ? 1 : -1;
      const b = Math.abs(Math.sin(p));
      _poseTarget.bpY = b * 0.09;
      _poseTarget.tRy = side * -0.28;
      _poseTarget.tRz = side * 0.18;
      _poseTarget.hRy = side * 0.22;
      if (side > 0) {
        _poseTarget.rsRx = -2.42;
        _poseTarget.rsRz = 0.52;
        _poseTarget.rfRx = -0.12;
        _poseTarget.lsRx = 0.24;
        _poseTarget.lsRz = -0.58;
        _poseTarget.lfRx = -0.25;
      } else {
        _poseTarget.lsRx = -2.42;
        _poseTarget.lsRz = -0.52;
        _poseTarget.lfRx = -0.12;
        _poseTarget.rsRx = 0.24;
        _poseTarget.rsRz = 0.58;
        _poseTarget.rfRx = -0.25;
      }
      _poseTarget.lhRz = -0.22;
      _poseTarget.rhRz = 0.22;
      _poseTarget.lshRx = side > 0 ? 0.38 : 0.08;
      _poseTarget.rshRx = side < 0 ? 0.38 : 0.08;
    } else if (emoteId === 'em_new_year_cheers') {
      // 2027 Confetti Cheers: explosive double-arm sky celebration jump & wrist shake!
      const ph = time * 7.8;
      const jump = Math.max(0, Math.sin(ph));
      const shake = Math.sin(time * 16);
      _poseTarget.bpY = jump * 0.22;
      _poseTarget.tRx = -0.14;
      _poseTarget.lsRx = -2.75 + shake * 0.12;
      _poseTarget.lsRz = -0.35 - Math.abs(shake) * 0.18;
      _poseTarget.rsRx = -2.75 - shake * 0.12;
      _poseTarget.rsRz = 0.35 + Math.abs(shake) * 0.18;
      _poseTarget.lhRx = jump * 0.22;
      _poseTarget.lshRx = jump * 0.45;
      _poseTarget.rhRx = -jump * 0.18;
      _poseTarget.rshRx = jump * 0.45;
    } else if (emoteId === 'em_snow_angel') {
      // Snow Angel Drop: joyful tilted floating sweep with arms & legs fanning wide
      const sweep = (Math.sin(time * 4.5) + 1) * 0.5;
      _poseTarget.bpY = -0.18 + sweep * 0.12;
      _poseTarget.bpRx = -0.52;
      _poseTarget.hRx = 0.28;
      _poseTarget.lsRx = -0.2;
      _poseTarget.lsRz = -0.28 - sweep * 1.95;
      _poseTarget.rsRx = -0.2;
      _poseTarget.rsRz = 0.28 + sweep * 1.95;
      _poseTarget.lhRz = -0.1 - sweep * 0.58;
      _poseTarget.rhRz = 0.1 + sweep * 0.58;
    } else if (emoteId === 'em_moonwalk') {
      // Zero-G Moonwalk: slick backward lean & smooth toe-heel glide alternating knees
      const glide = time * 5.2;
      const alt = Math.sin(glide);
      _poseTarget.bpY = 0.04 + Math.abs(alt) * 0.04;
      _poseTarget.tRx = -0.12;
      _poseTarget.tRy = alt * 0.18;
      _poseTarget.hRx = 0.16;
      _poseTarget.hRy = -alt * 0.22;
      _poseTarget.lsRx = -0.55 - alt * 0.25;
      _poseTarget.lsRz = -0.22;
      _poseTarget.lfRx = -0.6;
      _poseTarget.rsRx = -0.55 + alt * 0.25;
      _poseTarget.rsRz = 0.22;
      _poseTarget.rfRx = -0.6;
      _poseTarget.lhRx = alt > 0 ? -0.55 : 0.45;
      _poseTarget.lshRx = alt > 0 ? 0.72 : 0.08;
      _poseTarget.rhRx = alt <= 0 ? -0.55 : 0.45;
      _poseTarget.rshRx = alt <= 0 ? 0.72 : 0.08;
    } else if (emoteId === 'em_air_guitar') {
      // Storm Air Guitar: wide rock crouch, wild right strum, extended left neck + headbang!
      const strum = Math.sin(time * 18);
      const bang = Math.sin(time * 7.2);
      _poseTarget.bpY = -0.14 + Math.abs(bang) * 0.06;
      _poseTarget.tRx = 0.22 + bang * 0.1;
      _poseTarget.tRy = -0.35;
      _poseTarget.hRx = bang * 0.34;
      _poseTarget.lsRx = -1.15;
      _poseTarget.lsRy = 0.55;
      _poseTarget.lsRz = -0.45;
      _poseTarget.lfRx = -0.45;
      _poseTarget.rsRx = -0.78 + strum * 0.48;
      _poseTarget.rsRy = -0.52;
      _poseTarget.rsRz = 0.25;
      _poseTarget.rfRx = -1.15;
      _poseTarget.lhRx = -0.28;
      _poseTarget.lhRz = -0.28;
      _poseTarget.lshRx = 0.42;
      _poseTarget.rhRx = 0.18;
      _poseTarget.rhRz = 0.28;
      _poseTarget.rshRx = 0.28;
    } else if (emoteId === 'em_trophy_lift') {
      // Champion Trophy Lift: proud deep-chest press hoisting cup skyward!
      const hoist = Math.sin(time * 3.8);
      _poseTarget.bpY = 0.04 + Math.max(0, hoist) * 0.08;
      _poseTarget.tRx = -0.18;
      _poseTarget.hRx = -0.24;
      _poseTarget.lsRx = -2.85 + hoist * 0.14;
      _poseTarget.lsRy = 0.22;
      _poseTarget.lsRz = -0.18;
      _poseTarget.lfRx = -0.12;
      _poseTarget.rsRx = -2.85 + hoist * 0.14;
      _poseTarget.rsRy = -0.22;
      _poseTarget.rsRz = 0.18;
      _poseTarget.rfRx = -0.12;
      _poseTarget.lhRz = -0.18;
      _poseTarget.rhRz = 0.18;
    } else if (emoteId === 'em_ninja_flip') {
      // Shadow Backflip: crouch wind-up -> crisp full 360° mid-air flip -> ninja landing!
      dampLambda = 28;
      const cycle = ((time * 0.72) % 1 + 1) % 1;
      if (cycle < 0.25) {
        const k = cycle / 0.25;
        _poseTarget.bpY = -0.24 * k;
        _poseTarget.tRx = 0.35 * k;
        _poseTarget.lhRx = -0.45 * k;
        _poseTarget.lshRx = 0.85 * k;
        _poseTarget.rhRx = -0.45 * k;
        _poseTarget.rshRx = 0.85 * k;
      } else if (cycle < 0.75) {
        const f = (cycle - 0.25) / 0.5;
        _poseTarget.bpY = Math.sin(f * Math.PI) * 0.75;
        _poseTarget.bpRx = -f * Math.PI * 2;
        _poseTarget.lhRx = -1.25;
        _poseTarget.lshRx = 1.65;
        _poseTarget.rhRx = -1.25;
        _poseTarget.rshRx = 1.65;
        _poseTarget.lsRx = -1.6;
        _poseTarget.rsRx = -1.6;
      } else {
        _poseTarget.bpY = -0.12;
        _poseTarget.tRx = 0.16;
        _poseTarget.lsRx = -1.0;
        _poseTarget.lsRz = -0.5;
        _poseTarget.rsRx = -0.6;
        _poseTarget.rsRz = 0.5;
        _poseTarget.lhRz = -0.24;
        _poseTarget.rhRz = 0.24;
      }
    } else if (emoteId === 'em_hype_dance') {
      // Squad Hype (Shoot Dance): rapid single-leg kick hop + downward fist pump!
      const p = time * 10.6;
      const hop = Math.max(0, Math.sin(p));
      _poseTarget.bpY = hop * 0.14;
      _poseTarget.tRx = 0.18;
      _poseTarget.tRy = -0.28;
      _poseTarget.rsRx = -0.45 - hop * 1.15;
      _poseTarget.rsRz = 0.28;
      _poseTarget.rfRx = -0.65;
      _poseTarget.lsRx = 0.35 + hop * 0.45;
      _poseTarget.lsRz = -0.42;
      _poseTarget.lhRx = -0.15 - hop * 0.92;
      _poseTarget.lshRx = 0.15 + hop * 0.45;
      _poseTarget.rhRx = 0.16;
      _poseTarget.rshRx = 0.28;
    } else if (emoteId === 'em_party_popper') {
      // Party Popper Boom: forward blast recoil tossing arms wide open!
      const cycle = ((time * 1.4) % 1 + 1) % 1;
      const pop = cycle < 0.4 ? 0 : Math.min(1, (cycle - 0.4) * 5);
      _poseTarget.bpY = pop * 0.12;
      _poseTarget.tRx = cycle < 0.4 ? 0.26 : -0.22;
      _poseTarget.lsRx = -1.45 - pop * 0.85;
      _poseTarget.lsRz = -0.12 - pop * 0.85;
      _poseTarget.rsRx = -1.45 - pop * 0.85;
      _poseTarget.rsRz = 0.12 + pop * 0.85;
    } else if (emoteId === 'em_laser_pointer') {
      // Rift Laser Wave: figure-8 twin neon wrist spins around body
      const p = time * 9.2;
      _poseTarget.bpY = Math.abs(Math.sin(p)) * 0.05;
      _poseTarget.tRy = Math.sin(p * 0.5) * 0.28;
      _poseTarget.lsRx = -1.35 + Math.sin(p) * 0.95;
      _poseTarget.lsRz = -0.5 + Math.cos(p) * 0.55;
      _poseTarget.lfRx = -0.45;
      _poseTarget.rsRx = -1.35 + Math.cos(p) * 0.95;
      _poseTarget.rsRz = 0.5 + Math.sin(p) * 0.55;
      _poseTarget.rfRx = -0.45;
    } else {
      // Exact Fortnite "Dance Moves" (Default Dance) 4-bar 4.0s choreography loop!
      const bar = ((time * 0.25) % 1 + 1) % 1;
      if (bar < 0.22) {
        // Bar 1: Step right + sharp double chest clap
        const clap = Math.abs(Math.sin((bar / 0.22) * Math.PI * 2));
        _poseTarget.bpY = clap * 0.05;
        _poseTarget.tRy = 0.18;
        _poseTarget.lsRx = -1.1;
        _poseTarget.lsRy = 0.55 - clap * 0.35;
        _poseTarget.lsRz = -0.16 - clap * 0.14;
        _poseTarget.lfRx = -1.25;
        _poseTarget.rsRx = -1.1;
        _poseTarget.rsRy = -0.55 + clap * 0.35;
        _poseTarget.rsRz = 0.16 + clap * 0.14;
        _poseTarget.rfRx = -1.25;
        _poseTarget.lhRx = -0.22 * clap;
        _poseTarget.lhRz = -0.12;
        _poseTarget.lshRx = 0.35 * clap;
        _poseTarget.rhRz = 0.12;
      } else if (bar < 0.52) {
        // Bar 2: Side-step groove & alternating wide arm swing
        const ph = ((bar - 0.22) / 0.3) * Math.PI * 2;
        const sw = Math.sin(ph);
        _poseTarget.bpY = Math.abs(Math.cos(ph)) * 0.08;
        _poseTarget.tRx = 0.08;
        _poseTarget.tRy = sw * 0.38;
        _poseTarget.tRz = sw * 0.12;
        _poseTarget.hRy = -sw * 0.22;
        _poseTarget.lsRx = -1.05 + sw * 0.65;
        _poseTarget.lsRz = -0.42;
        _poseTarget.lfRx = -1.15;
        _poseTarget.rsRx = -1.05 - sw * 0.65;
        _poseTarget.rsRz = 0.42;
        _poseTarget.rfRx = -1.15;
        _poseTarget.lhRx = -0.18 + sw * 0.28;
        _poseTarget.lhRz = -0.14;
        _poseTarget.lshRx = 0.36;
        _poseTarget.rhRx = -0.18 - sw * 0.28;
        _poseTarget.rhRz = 0.14;
        _poseTarget.rshRx = 0.36;
      } else if (bar < 0.76) {
        // Bar 3: Rhythmic hip pump & double elbow groove
        const ph = ((bar - 0.52) / 0.24) * Math.PI * 2;
        const pump = Math.sin(ph);
        _poseTarget.bpY = Math.abs(pump) * 0.07;
        _poseTarget.tRx = 0.06 * pump;
        _poseTarget.tRy = -pump * 0.25;
        _poseTarget.lsRx = -1.35 + pump * 0.4;
        _poseTarget.lsRz = -0.48;
        _poseTarget.lfRx = -1.45;
        _poseTarget.rsRx = -1.35 - pump * 0.4;
        _poseTarget.rsRz = 0.48;
        _poseTarget.rfRx = -1.45;
        _poseTarget.lhRz = -0.15;
        _poseTarget.rhRz = 0.15;
      } else {
        // Bar 4: Iconic Fortnite overhead sky point & hip pop finish!
        _poseTarget.bpY = 0.06;
        _poseTarget.tRx = -0.06;
        _poseTarget.tRy = -0.22;
        _poseTarget.tRz = 0.1;
        _poseTarget.hRy = 0.18;
        _poseTarget.rsRx = -2.55;
        _poseTarget.rsRz = 0.32;
        _poseTarget.rfRx = -0.25;
        _poseTarget.lsRx = -0.35;
        _poseTarget.lsRz = -0.42;
        _poseTarget.lfRx = -1.15;
        _poseTarget.lhRx = -0.15;
        _poseTarget.lhRz = -0.14;
        _poseTarget.rhRx = 0.12;
        _poseTarget.rhRz = 0.16;
      }
    }
  } else if (pose === 'stun') {
    dampLambda = 24;
    _poseTarget.tRx = -0.34;
    _poseTarget.tRz = Math.sin(time * 24) * 0.15;
    _poseTarget.hRx = -0.42;
    _poseTarget.hRz = Math.sin(time * 28) * 0.12;
    _poseTarget.lsRx = -0.4;
    _poseTarget.lsRz = -0.65;
    _poseTarget.lfRx = -0.85;
    _poseTarget.rsRx = -0.4;
    _poseTarget.rsRz = 0.65;
    _poseTarget.rfRx = -0.85;
    _poseTarget.lhRx = 0.14;
    _poseTarget.lhRz = -0.1;
    _poseTarget.rhRx = 0.14;
    _poseTarget.rhRz = 0.1;
  }

  const hasInit = initializedRigs.has(rig);
  const alpha = dt > 0 && hasInit ? 1 - Math.exp(-dampLambda * Math.min(0.1, dt)) : 1;
  applyPoseTarget(rig, alpha);
  initializedRigs.add(rig);
}
