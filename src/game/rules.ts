import {
  BATTLE_PASS_TIERS,
  DEFAULT_LOADOUT,
  GUN_CATALOG,
  ISLAND_POIS,
  RARITY_COLORS,
  SKIN_CATALOG,
} from './catalog';
import {
  ArenaBuilding,
  ArenaLayout,
  BuildShape,
  BuiltWallSegment,
  ChatMessage,
  ChestSpawn,
  CombatHeuristics,
  FighterLoadout,
  FriendRecord,
  GiftItem,
  GliderId,
  GunDef,
  GunId,
  HarvestNode,
  HealItemId,
  HotbarItem,
  HotbarSlot,
  LobbyPlayMode,
  LootSpawn,
  MapBiome,
  MatchMode,
  MatchParticipant,
  MaterialType,
  PickaxeId,
  PlayerProfile,
  RarityTier,
  SkinId,
  TeamMode,
  TerrainMountain,
  WallSegmentAABB,
} from './types';

export function getTeamSize(teamMode: TeamMode = 'solo'): number {
  if (teamMode === 'duo') return 2;
  if (teamMode === 'trio') return 3;
  if (teamMode === 'squad') return 4;
  return 1;
}

export const OPEN_WORLD_RADIUS = 250;
export const COMPACT_ISLAND_RADIUS = 150;
export const LASER_START_RADIUS = 240;
export const COMPACT_LASER_START_RADIUS = 140;
export const LASER_MIN_RADIUS = 8;
export const LASER_SHRINK_PER_SEC = 0.52;
export const COMPACT_LASER_SHRINK_PER_SEC = 0.44;

export const LOBBY_PLAYABLE_MODES: ReadonlyArray<{
  id: LobbyPlayMode;
  title: string;
  badge: string;
  players: string;
  desc: string;
}> = [
  {
    id: 'battle_royale',
    title: 'BATTLE ROYALE',
    badge: 'CLASSIC',
    players: '50 PLAYERS · SOLO',
    desc: 'Drop from the Battle Bus with only a Pickaxe. Loot chests, harvest mats, build forts, and outlast 49 rivals.',
  },
  {
    id: 'zero_build',
    title: 'ZERO BUILD',
    badge: 'NO BUILDING',
    players: '50 PLAYERS · TACTICAL',
    desc: 'Pure gunplay, tactical sprint, sliding, and mountain positioning with all player building disabled.',
  },
  {
    id: 'reload',
    title: 'RELOAD',
    badge: 'REBOOT ACTIVE',
    players: '50 PLAYERS · REBOOT',
    desc: 'High-stakes island showdown where automatic sky-drop Reboots respawn you until the late-game Storm locks!',
  },
  {
    id: 'tutorial',
    title: 'TRAINING ISLAND',
    badge: 'PRACTICE',
    players: 'SOLO + BOT',
    desc: 'Practice harvesting trees, opening chests, Fortnite 4-piece building, Shields, and target shooting.',
  },
];

export function getGunDef(gunId?: GunId | string | null): GunDef {
  return GUN_CATALOG.find((g) => g.id === gunId) ?? GUN_CATALOG[0];
}

export function normalizeSkinId(skinId?: string | null): SkinId {
  const found = SKIN_CATALOG.find((s) => s.id === skinId);
  return found ? found.id : 'jonesy_default';
}

export function sanitizeLoadout(raw?: Partial<FighterLoadout> | null): FighterLoadout {
  return {
    skinId: normalizeSkinId(raw?.skinId),
    pickaxeId: raw?.pickaxeId ?? DEFAULT_LOADOUT.pickaxeId,
    gliderId: raw?.gliderId ?? DEFAULT_LOADOUT.gliderId,
    backGearId: raw?.backGearId ?? DEFAULT_LOADOUT.backGearId,
    auraId: raw?.auraId ?? DEFAULT_LOADOUT.auraId,
    kicksId: raw?.kicksId ?? DEFAULT_LOADOUT.kicksId ?? 'kicks_none',
    cocktailId: raw?.cocktailId ?? DEFAULT_LOADOUT.cocktailId ?? 'ck_none',
    loadingScreenId: raw?.loadingScreenId ?? DEFAULT_LOADOUT.loadingScreenId ?? 'ls_island_drop',
    emoteId: raw?.emoteId ?? DEFAULT_LOADOUT.emoteId,
  };
}

/**
 * Every Fortnite match begins empty-handed: ONLY Slot [1] (Pickaxe) is populated; Slots [2..6] are empty.
 */
export function createEmptyStarterHotbar(
  pickaxeName = 'Default Pickaxe',
  pickaxeRarity: RarityTier = 'common',
): HotbarItem[] {
  const emptySlots: HotbarSlot[] = [1, 2, 3, 4, 5];
  return [
    {
      slot: 0,
      kind: 'pickaxe',
      name: pickaxeName,
      rarity: pickaxeRarity,
    },
    ...emptySlots.map((slot) => ({
      slot,
      kind: 'empty' as const,
      name: 'Empty',
      rarity: 'common' as const,
    })),
  ];
}

export function createStartingCombatState() {
  return {
    hp: 100,
    maxHp: 100,
    shield: 0,
    maxShield: 100,
    activeSlot: 0 as HotbarSlot,
    gunId: null as GunId | null,
    secondaryGunId: null as GunId | null,
    magAmmo: 0,
    reserveAmmo: 0,
    grapplerCharges: 0,
    bunkerCharges: 0,
    miniShields: 0,
    bigShields: 0,
    bandages: 0,
    medkits: 0,
    chugSplashes: 0,
    healRocks: 0,
    materials: { wood: 0, brick: 0, metal: 0 },
  };
}

/**
 * Determines whether Reload mode automatic sky-drop Reboots are still active
 * (reboots stay active until endgame ring or fewer than 2 remaining reboots).
 */
export function computeReloadRebootState(params: {
  mode: MatchMode;
  laserRadius: number;
  rebootsRemaining: number;
  stormPhase: number;
}): { rebootsActive: boolean } {
  if (params.mode !== 'reload') return { rebootsActive: false };
  const inEndgame = params.stormPhase >= 3 || params.laserRadius <= 34;
  return { rebootsActive: !inEndgame && params.rebootsRemaining > 0 };
}

export function getBattlePassClaimKey(seasonId: string, tierNumber: number): string {
  return `${seasonId}:${tierNumber}`;
}

export function canClaimBattlePassTier(
  tierNumber: number,
  accountLevel: number,
  claimedTiersOrKeys: ReadonlyArray<number | string>,
  seasonId?: string,
  tiersList: ReadonlyArray<{ tier: number; requiredLevel: number }> = BATTLE_PASS_TIERS,
): boolean {
  const def = tiersList.find((t) => t.tier === tierNumber);
  if (!def) return false;
  if (seasonId) {
    const key = getBattlePassClaimKey(seasonId, tierNumber);
    if (claimedTiersOrKeys.includes(key)) return false;
  } else if (claimedTiersOrKeys.includes(tierNumber)) {
    return false;
  }
  return accountLevel >= def.requiredLevel;
}

export function computeNextLaserRadius(
  currentRadius: number,
  shrinkPerSec = LASER_SHRINK_PER_SEC,
  minRadius = LASER_MIN_RADIUS,
  dt = 1,
): number {
  return Math.max(minRadius, currentRadius - Math.max(0, shrinkPerSec) * Math.max(0, dt));
}

export function performMagReload(
  magAmmo: number,
  reserveAmmo: number,
  magSize = 10,
): { magAmmo: number; reserveAmmo: number; reloaded: boolean } {
  const safeMag = Math.max(0, Math.floor(magAmmo));
  const safeReserve = Math.max(0, Math.floor(reserveAmmo));
  const needed = Math.max(0, magSize - safeMag);
  if (needed === 0 || safeReserve === 0) {
    return { magAmmo: safeMag, reserveAmmo: safeReserve, reloaded: false };
  }
  const take = Math.min(needed, safeReserve);
  return {
    magAmmo: safeMag + take,
    reserveAmmo: safeReserve - take,
    reloaded: true,
  };
}

export function getHealConfig(itemId: HealItemId): {
  label: string;
  healAmount: number;
  channelSeconds: number;
} {
  switch (itemId) {
    case 'mini_shield':
      return { label: 'Mini Shield', healAmount: 25, channelSeconds: 1.35 };
    case 'big_shield':
      return { label: 'Shield Potion', healAmount: 50, channelSeconds: 2.5 };
    case 'medkit':
      return { label: 'Medkit', healAmount: 100, channelSeconds: 3.1 };
    case 'chug_splash':
      return { label: 'Chug Splash', healAmount: 20, channelSeconds: 0.65 };
    case 'bandage':
      return { label: 'Bandage', healAmount: 15, channelSeconds: 1.1 };
    case 'heal_rock':
    default:
      return { label: 'Slurp Berry', healAmount: 15, channelSeconds: 1.8 };
  }
}

export function applyHealConsumable(
  itemId: HealItemId,
  hp: number,
  maxHp: number,
): number {
  const cfg = getHealConfig(itemId);
  return Math.min(maxHp, Math.max(0, hp) + cfg.healAmount);
}

/**
 * Fortnite damage distribution: gunfire & pickaxe strike Shield first before HP;
 * Storm damage bypasses Shield and drains green HP directly.
 */
export function applyShieldAndHpDamage(
  hp: number,
  shield: number,
  damage: number,
  bypassShield = false,
): {
  hp: number;
  shield: number;
  shieldDamage: number;
  hpDamage: number;
  shieldBroken: boolean;
} {
  const safeHp = Math.max(0, hp);
  const safeShield = Math.max(0, shield);
  const rawDmg = Math.max(0, damage);
  if (bypassShield || safeShield <= 0) {
    const hpDamage = Math.min(safeHp, rawDmg);
    return {
      hp: Math.max(0, safeHp - rawDmg),
      shield: safeShield,
      shieldDamage: 0,
      hpDamage,
      shieldBroken: false,
    };
  }
  const shieldDamage = Math.min(safeShield, rawDmg);
  const nextShield = Math.max(0, safeShield - shieldDamage);
  const spillover = Math.max(0, rawDmg - shieldDamage);
  const hpDamage = Math.min(safeHp, spillover);
  return {
    hp: Math.max(0, safeHp - spillover),
    shield: nextShield,
    shieldDamage,
    hpDamage,
    shieldBroken: safeShield > 0 && nextShield === 0,
  };
}

export function applyFortniteConsumable(
  itemId: HealItemId,
  hp: number,
  shield: number,
  maxHp = 100,
  maxShield = 100,
): { hp: number; shield: number; applied: boolean; label: string } {
  const safeHp = Math.max(0, Math.min(maxHp, hp));
  const safeShield = Math.max(0, Math.min(maxShield, shield));
  switch (itemId) {
    case 'mini_shield': {
      const cap = Math.min(maxShield, 50);
      if (safeShield >= cap) {
        return { hp: safeHp, shield: safeShield, applied: false, label: 'Mini Shield (50 Cap)' };
      }
      return {
        hp: safeHp,
        shield: Math.min(cap, safeShield + 25),
        applied: true,
        label: 'Mini Shield +25',
      };
    }
    case 'big_shield': {
      if (safeShield >= maxShield) {
        return { hp: safeHp, shield: safeShield, applied: false, label: 'Shield Full' };
      }
      return {
        hp: safeHp,
        shield: Math.min(maxShield, safeShield + 50),
        applied: true,
        label: 'Shield Potion +50',
      };
    }
    case 'bandage': {
      const cap = Math.min(maxHp, 75);
      if (safeHp >= cap) {
        return { hp: safeHp, shield: safeShield, applied: false, label: 'Bandage (75 HP Cap)' };
      }
      return {
        hp: Math.min(cap, safeHp + 15),
        shield: safeShield,
        applied: true,
        label: 'Bandage +15',
      };
    }
    case 'medkit': {
      if (safeHp >= maxHp) {
        return { hp: safeHp, shield: safeShield, applied: false, label: 'HP Full' };
      }
      return {
        hp: maxHp,
        shield: safeShield,
        applied: true,
        label: 'Medkit Full HP',
      };
    }
    case 'chug_splash': {
      if (safeHp >= maxHp && safeShield >= maxShield) {
        return { hp: safeHp, shield: safeShield, applied: false, label: 'Chug Splash (Full)' };
      }
      const hpNeed = Math.max(0, maxHp - safeHp);
      const hpGain = Math.min(20, hpNeed);
      const overflow = 20 - hpGain;
      return {
        hp: safeHp + hpGain,
        shield: Math.min(maxShield, safeShield + overflow),
        applied: true,
        label: 'Chug Splash +20',
      };
    }
    case 'heal_rock':
    default: {
      if (safeHp >= maxHp) {
        return { hp: safeHp, shield: safeShield, applied: false, label: 'HP Full' };
      }
      return {
        hp: Math.min(maxHp, safeHp + 15),
        shield: safeShield,
        applied: true,
        label: 'Slurp +15',
      };
    }
  }
}

export function getRarityMultiplier(rarity: RarityTier = 'common'): number {
  switch (rarity) {
    case 'uncommon':
      return 1.08;
    case 'rare':
      return 1.16;
    case 'epic':
      return 1.25;
    case 'legendary':
      return 1.35;
    case 'mythic':
      return 1.45;
    case 'common':
    default:
      return 1.0;
  }
}

export function getBuildMaterialStats(material: MaterialType = 'wood'): {
  maxHp: number;
  label: string;
  color: string;
} {
  switch (material) {
    case 'brick':
      return { maxHp: 260, label: 'Brick', color: '#B45309' };
    case 'metal':
      return { maxHp: 400, label: 'Metal', color: '#64748B' };
    case 'wood':
    default:
      return { maxHp: 150, label: 'Wood', color: '#D97706' };
  }
}

export const FORTNITE_GRID_SIZE = 4.0;
export const FORTNITE_WALL_HEIGHT = 3.2;
export const MAX_BUILD_HEIGHT_ABOVE_GROUND = 76.8; // 24 stories, strictly below raised Storm ceiling
export const MAX_MATERIAL_PER_TYPE = 500;

export function addCappedMaterial(
  current: number,
  delta: number,
  cap = MAX_MATERIAL_PER_TYPE,
): { next: number; gained: number; capped: boolean } {
  const safeCur = Math.max(0, Math.min(cap, Math.floor(current)));
  const safeDelta = Math.max(0, Math.floor(delta));
  const next = Math.min(cap, safeCur + safeDelta);
  return { next, gained: next - safeCur, capped: next >= cap };
}

export function computeIslandRadiusForPlayerCount(playerCount: number, compact = false): number {
  const n = Math.max(2, Math.round(playerCount));
  if (compact) {
    if (n <= 8) return 130;
    if (n <= 20) return 180;
    return Math.min(310, Math.round(180 + (n - 20) * 1.6)); // 50 -> ~228m, 100 -> ~308m
  }
  if (n <= 8) return 190;
  if (n <= 20) return 265;
  return Math.min(440, Math.round(265 + (n - 20) * 2.15)); // 50 -> ~330m, 100 -> ~437m
}

export function computeFallDamage(fallMeters: number): number {
  if (!Number.isFinite(fallMeters) || fallMeters <= 10.0) return 0;
  if (fallMeters <= 18.0) {
    // Gentle damage on medium drops (10m-18m -> 2 to 12 HP)
    return Math.round(2 + ((fallMeters - 10.0) / 8.0) * 10);
  }
  // Reduced progressive scaling on tall drops (24m -> ~25 HP, 35m -> ~60 HP, 46m+ -> 100 fatal)
  const extra = fallMeters - 18.0;
  return Math.min(100, Math.round(12 + extra * 1.9 + extra * extra * 0.055));
}

export function getWeaponAdsProfile(gunId: GunId | null | undefined): {
  fov: number;
  reticle: 'sniper' | 'rifle' | 'shotgun';
  spreadMult: number;
} {
  if (gunId === 'marksman_rifle' || gunId === 'apex_railgun') {
    return { fov: 22, reticle: 'sniper', spreadMult: 0.18 };
  }
  if (gunId === 'foundry_shotgun' || gunId === 'rust_pistol') {
    return { fov: gunId === 'foundry_shotgun' ? 56 : 50, reticle: 'shotgun', spreadMult: 0.72 };
  }
  // pulse_carbine, viper_smg, compact_smg
  return { fov: 39, reticle: 'rifle', spreadMult: 0.42 };
}

export function getBuildGridKey(
  snap: { x: number; y: number; z: number; yaw: number },
  shape: BuildShape,
): string {
  const levelY = Math.round(snap.y / FORTNITE_WALL_HEIGHT);
  const cx = Math.round(snap.x / (FORTNITE_GRID_SIZE * 0.5));
  const cz = Math.round(snap.z / (FORTNITE_GRID_SIZE * 0.5));
  if (shape === 'wall') {
    // Wall lives on a canonical edge regardless of facing front vs back (0/PI = NS edge, PI/2 = EW edge)
    const normYaw = Math.abs(Math.sin(snap.yaw)) > 0.7 ? 'ew' : 'ns';
    return `wall:${cx}:${levelY}:${cz}:${normYaw}`;
  }
  // floor, stairs, cone occupy canonical grid cells so no overlaps/duplicates inside the same box
  const slotKind = shape === 'floor' ? 'floor' : 'core';
  return `${slotKind}:${cx}:${levelY}:${cz}`;
}

export function isBuildPieceSupported(
  candidate: {
    x: number;
    y: number;
    z: number;
    width: number;
    height: number;
    depth: number;
    shape?: BuildShape;
    yaw?: number;
  },
  existingWalls: ReadonlyArray<BuiltWallSegment>,
  groundY: number,
  buildings: ReadonlyArray<ArenaBuilding> = [],
): boolean {
  // Ground contact counts as anchored
  if (candidate.y <= groundY + 1.25) return true;

  // Roof/wall contact with existing map buildings also anchors builds
  for (const b of buildings) {
    const insideX = Math.abs(candidate.x - b.x) <= b.width * 0.5 + FORTNITE_GRID_SIZE * 0.6;
    const insideZ = Math.abs(candidate.z - b.z) <= b.depth * 0.5 + FORTNITE_GRID_SIZE * 0.6;
    const touchesY = candidate.y >= b.baseY - 1.0 && candidate.y <= b.baseY + b.height + 1.4;
    if (insideX && insideZ && touchesY) return true;
  }

  // Otherwise must be adjacent/connected to an existing built piece
  const maxHoriz = FORTNITE_GRID_SIZE + 0.9;
  const maxVert = FORTNITE_WALL_HEIGHT + 0.9;
  for (const w of existingWalls) {
    if (w.hp <= 0) continue;
    const dx = Math.abs(candidate.x - w.x);
    const dz = Math.abs(candidate.z - w.z);
    const dy = Math.abs(candidate.y - w.y);
    if (dx <= maxHoriz && dz <= maxHoriz && dy <= maxVert) {
      return true;
    }
  }
  return false;
}

export function computeUnsupportedBuiltWallIds(
  walls: ReadonlyArray<BuiltWallSegment>,
  getGroundY: (x: number, z: number) => number,
  buildings: ReadonlyArray<ArenaBuilding> = [],
): string[] {
  const active = walls.filter((w) => w.hp > 0);
  if (active.length === 0) return [];
  const supported = new Set<string>();
  const queue: BuiltWallSegment[] = [];

  for (const w of active) {
    const gy = getGroundY(w.x, w.z);
    let anchored = w.kind === 'bunker' || w.y <= gy + 1.25;
    if (!anchored) {
      for (const b of buildings) {
        const insideX = Math.abs(w.x - b.x) <= b.width * 0.5 + FORTNITE_GRID_SIZE * 0.6;
        const insideZ = Math.abs(w.z - b.z) <= b.depth * 0.5 + FORTNITE_GRID_SIZE * 0.6;
        const touchesY = w.y >= b.baseY - 1.0 && w.y <= b.baseY + b.height + 1.4;
        if (insideX && insideZ && touchesY) {
          anchored = true;
          break;
        }
      }
    }
    if (anchored) {
      supported.add(w.id);
      queue.push(w);
    }
  }

  const maxHoriz = FORTNITE_GRID_SIZE + 0.9;
  const maxVert = FORTNITE_WALL_HEIGHT + 0.9;
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    for (const next of active) {
      if (supported.has(next.id)) continue;
      if (
        Math.abs(next.x - cur.x) <= maxHoriz &&
        Math.abs(next.z - cur.z) <= maxHoriz &&
        Math.abs(next.y - cur.y) <= maxVert
      ) {
        supported.add(next.id);
        queue.push(next);
      }
    }
  }

  return active.filter((w) => !supported.has(w.id)).map((w) => w.id);
}

export function snapToBuildGrid(
  px: number,
  py: number,
  pz: number,
  aimYaw: number,
  shape: BuildShape,
  groundY = py,
): {
  x: number;
  y: number;
  z: number;
  yaw: number;
  width: number;
  height: number;
  depth: number;
  gridKey: string;
} {
  const cardinalYaw = Math.round(aimYaw / (Math.PI * 0.5)) * (Math.PI * 0.5);
  const fwdX = Math.round(Math.sin(cardinalYaw)) || 0;
  const fwdZ = Math.round(Math.cos(cardinalYaw)) || 0;
  // Snap directly to the 4m imaginary box the player is currently standing inside (no forward jump!)
  const gridX = Math.round(px / FORTNITE_GRID_SIZE) * FORTNITE_GRID_SIZE || 0;
  const gridZ = Math.round(pz / FORTNITE_GRID_SIZE) * FORTNITE_GRID_SIZE || 0;
  const baseCellY = Math.max(groundY, Math.floor((py + 0.35) / FORTNITE_WALL_HEIGHT) * FORTNITE_WALL_HEIGHT);
  const snappedY = Math.abs(py - groundY) < 1.2 ? groundY : baseCellY;

  if (shape === 'wall') {
    const wallX = gridX + fwdX * (FORTNITE_GRID_SIZE * 0.5) || 0;
    const wallZ = gridZ + fwdZ * (FORTNITE_GRID_SIZE * 0.5) || 0;
    const out = {
      x: wallX,
      y: snappedY,
      z: wallZ,
      yaw: cardinalYaw,
      width: FORTNITE_GRID_SIZE,
      height: FORTNITE_WALL_HEIGHT,
      depth: 0.42,
    };
    return { ...out, gridKey: getBuildGridKey(out, shape) };
  }
  if (shape === 'floor') {
    const out = {
      x: gridX,
      y: Math.max(groundY + 0.04, snappedY),
      z: gridZ,
      yaw: cardinalYaw,
      width: FORTNITE_GRID_SIZE,
      height: 0.28,
      depth: FORTNITE_GRID_SIZE,
    };
    return { ...out, gridKey: getBuildGridKey(out, shape) };
  }
  if (shape === 'cone') {
    const out = {
      x: gridX,
      y: snappedY,
      z: gridZ,
      yaw: cardinalYaw,
      width: FORTNITE_GRID_SIZE,
      height: 2.3,
      depth: FORTNITE_GRID_SIZE,
    };
    return { ...out, gridKey: getBuildGridKey(out, shape) };
  }
  const out = {
    x: gridX,
    y: snappedY,
    z: gridZ,
    yaw: cardinalYaw,
    width: FORTNITE_GRID_SIZE,
    height: FORTNITE_WALL_HEIGHT,
    depth: FORTNITE_GRID_SIZE,
  };
  return { ...out, gridKey: getBuildGridKey(out, shape) };
}

export function computeBattleBusPose(
  progress: number,
  islandRadius = OPEN_WORLD_RADIUS,
): { x: number; y: number; z: number; yaw: number } {
  const t = Math.max(0, Math.min(1, progress));
  const span = islandRadius * 0.88;
  const startX = -span * 0.82;
  const startZ = -span * 0.72;
  const endX = span * 0.82;
  const endZ = span * 0.72;
  const x = startX + (endX - startX) * t;
  const z = startZ + (endZ - startZ) * t;
  const yaw = Math.atan2(endX - startX, endZ - startZ);
  return { x, y: 66, z, yaw };
}

export const MAX_STORM_PHASES = 7;

export function computeStormPhase(
  phase: number,
  islandRadius = OPEN_WORLD_RADIUS,
): {
  phase: number;
  startRadius: number;
  minRadius: number;
  shrinkPerSec: number;
  centerX: number;
  centerZ: number;
  damagePerSec: number;
  phaseDurationSec: number;
  xpBonus: number;
} {
  const w = Math.max(1, Math.min(MAX_STORM_PHASES, Math.floor(phase)));
  const maxSafe = Math.max(52, islandRadius - 10);
  const startRadius = Math.max(24, Math.round(maxSafe * Math.pow(0.76, w - 1)));
  const minRadius = w >= MAX_STORM_PHASES ? 8 : Math.max(12, Math.round(maxSafe * Math.pow(0.76, w)));
  const durationTable = [92, 82, 72, 62, 54, 46, 40];
  const phaseDurationSec = durationTable[w - 1] ?? 40;
  const shrinkPerSec = Number((Math.max(4, startRadius - minRadius) / phaseDurationSec).toFixed(2));
  const angle = w * 1.95;
  const offsetDist = w === 1 ? 0 : Math.min(islandRadius * 0.30, 12 + w * 6);
  const damageTable = [1.0, 1.5, 2.5, 3.5, 5.0, 6.5, 8.0];
  return {
    phase: w,
    startRadius,
    minRadius,
    shrinkPerSec,
    centerX: Math.round(Math.cos(angle) * offsetDist),
    centerZ: Math.round(Math.sin(angle) * offsetDist),
    damagePerSec: damageTable[w - 1] ?? 8.0,
    phaseDurationSec,
    xpBonus: 180 + w * 85,
  };
}

export function xpRequiredForLevel(level: number): number {
  const safeLvl = Math.max(0, Math.floor(level));
  return 1500 + safeLvl * 350;
}

export function calculateLevelFromXp(xp: number): {
  level: number;
  xpIntoLevel: number;
  xpNeededForNext: number;
  progressPct: number;
} {
  let remaining = Math.max(0, Math.floor(xp));
  let level = 0;
  while (level < 200) {
    const need = xpRequiredForLevel(level);
    if (remaining < need) {
      return {
        level,
        xpIntoLevel: remaining,
        xpNeededForNext: need,
        progressPct: Math.round((remaining / need) * 100),
      };
    }
    remaining -= need;
    level += 1;
  }
  const capNeed = xpRequiredForLevel(level);
  return { level, xpIntoLevel: capNeed, xpNeededForNext: capNeed, progressPct: 100 };
}

export const BATTLE_PASS_LEVEL_PRICE_VBUCKS = 1000;

export function totalXpForLevel(targetLevel: number): number {
  const safeTarget = Math.max(0, Math.min(200, Math.floor(targetLevel)));
  let total = 0;
  for (let i = 0; i < safeTarget; i += 1) {
    total += xpRequiredForLevel(i);
  }
  return total;
}

export function buyBattlePassLevels(
  currentXp: number,
  currentVbucks: number,
  levelsToBuy: number,
): { ok: boolean; xp: number; vbucks: number; levelsBought: number; cost: number } {
  const safeCount = Math.max(0, Math.floor(levelsToBuy));
  if (safeCount <= 0) {
    return { ok: false, xp: currentXp, vbucks: currentVbucks, levelsBought: 0, cost: 0 };
  }
  const { level: currentLevel } = calculateLevelFromXp(currentXp);
  const clampedTarget = Math.min(200, currentLevel + safeCount);
  const actualCount = clampedTarget - currentLevel;
  if (actualCount <= 0) {
    return { ok: false, xp: currentXp, vbucks: currentVbucks, levelsBought: 0, cost: 0 };
  }
  const cost = actualCount * BATTLE_PASS_LEVEL_PRICE_VBUCKS;
  if (currentVbucks < cost) {
    return { ok: false, xp: currentXp, vbucks: currentVbucks, levelsBought: 0, cost };
  }
  const nextXp = Math.max(currentXp, totalXpForLevel(clampedTarget));
  return {
    ok: true,
    xp: nextXp,
    vbucks: currentVbucks - cost,
    levelsBought: actualCount,
    cost,
  };
}

/**
 * Resets player XP/Level back to 0 when the calendar month rolls over to a new Battle Pass season,
 * while preserving all unlocked cosmetics, V-Bucks, wins, friends, and loadout.
 */
export function applyMonthlySeasonReset<T extends { xp: number; lastSeasonId?: string }>(
  profile: T,
  currentSeasonId: string,
): { profile: T; resetOccurred: boolean } {
  if (profile.lastSeasonId && profile.lastSeasonId !== currentSeasonId) {
    return {
      profile: {
        ...profile,
        xp: 0,
        lastSeasonId: currentSeasonId,
      },
      resetOccurred: true,
    };
  }
  if (!profile.lastSeasonId) {
    return {
      profile: {
        ...profile,
        lastSeasonId: currentSeasonId,
      },
      resetOccurred: false,
    };
  }
  return { profile, resetOccurred: false };
}

export function getRarityColorHex(rarity: RarityTier = 'common'): string {
  return RARITY_COLORS[rarity]?.hex ?? '#9CA3AF';
}

export interface ComputedFighterStats {
  maxHp: number;
  speed: number;
  jumpForce: number;
  pickaxeDamage: number;
  staminaRegen: number;
}

export function computeFighterStats(_loadout?: FighterLoadout): ComputedFighterStats {
  // Authentic Fortnite: uniform competitive hitpoints & movement speed across all outfits (no pay-to-win stats)
  return {
    maxHp: 100,
    speed: 9.6,
    jumpForce: 13.8,
    pickaxeDamage: 20,
    staminaRegen: 22,
  };
}

interface BuildingAnchor {
  id: string;
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  floors: number;
  roofColor: string;
  wallColor: string;
  doorAxis: 'ns' | 'ew';
  accent: string;
}

const FULL_BUILDING_ANCHORS: BuildingAnchor[] = [
  { id: 'bldg_north_outpost', name: 'Sakura Citadel', x: 0, z: -96, w: 22, d: 18, h: 6.4, floors: 2, roofColor: '#EC4899', wallColor: '#F1F5F9', doorAxis: 'ns', accent: '#F472B6' },
  { id: 'bldg_south_barn', name: 'Retail Row Depot', x: 0, z: 90, w: 22, d: 18, h: 5.8, floors: 1, roofColor: '#DC2626', wallColor: '#FDE68A', doorAxis: 'ns', accent: '#38BDF8' },
  { id: 'bldg_west_lodge', name: 'Pleasant Park House', x: -76, z: -56, w: 19, d: 18, h: 6.0, floors: 2, roofColor: '#2563EB', wallColor: '#F8FAFC', doorAxis: 'ew', accent: '#4ADE80' },
  { id: 'bldg_east_depot', name: 'Retail Mega Mall', x: 76, z: 58, w: 21, d: 18, h: 6.2, floors: 2, roofColor: '#F59E0B', wallColor: '#E2E8F0', doorAxis: 'ew', accent: '#F97316' },
  { id: 'bldg_nw_cabin', name: 'Sandy Shores Villa', x: -72, z: 64, w: 18, d: 16, h: 5.6, floors: 1, roofColor: '#EA580C', wallColor: '#FEF3C7', doorAxis: 'ew', accent: '#F59E0B' },
  { id: 'bldg_se_bunker', name: 'Loot Lake Boathouse', x: 68, z: -56, w: 20, d: 18, h: 5.8, floors: 1, roofColor: '#0284C7', wallColor: '#E0F2FE', doorAxis: 'ew', accent: '#38BDF8' },
  { id: 'bldg_center_ruin', name: 'Tilted Clock Tower', x: 0, z: 0, w: 24, d: 20, h: 7.4, floors: 3, roofColor: '#1E3A8A', wallColor: '#CBD5E1', doorAxis: 'ns', accent: '#60A5FA' },
  { id: 'bldg_far_station', name: 'Salty Brick Manor', x: -120, z: 4, w: 19, d: 17, h: 5.8, floors: 2, roofColor: '#991B1B', wallColor: '#FCA5A5', doorAxis: 'ew', accent: '#A855F7' },
  { id: 'bldg_east_station', name: 'Greasy Grove Diner', x: 120, z: -4, w: 19, d: 17, h: 5.8, floors: 1, roofColor: '#059669', wallColor: '#ECFDF5', doorAxis: 'ew', accent: '#F59E0B' },
  { id: 'bldg_tilted_west', name: 'Tilted Apartments', x: -40, z: -10, w: 18, d: 16, h: 6.4, floors: 2, roofColor: '#334155', wallColor: '#E2E8F0', doorAxis: 'ew', accent: '#38BDF8' },
  { id: 'bldg_tilted_east', name: 'Tilted Pawn Shop', x: 40, z: 12, w: 18, d: 16, h: 6.2, floors: 2, roofColor: '#0F766E', wallColor: '#F1F5F9', doorAxis: 'ew', accent: '#FACC15' },
  { id: 'bldg_north_west', name: 'Pleasant Corner Home', x: -66, z: -124, w: 19, d: 17, h: 6.0, floors: 2, roofColor: '#1D4ED8', wallColor: '#F8FAFC', doorAxis: 'ns', accent: '#4ADE80' },
  { id: 'bldg_north_east', name: 'Anarchy Farm Barn', x: 66, z: -124, w: 20, d: 17, h: 5.8, floors: 1, roofColor: '#B91C1C', wallColor: '#FEF3C7', doorAxis: 'ns', accent: '#F97316' },
  { id: 'bldg_south_west', name: 'Fatal Fields Mill', x: -66, z: 126, w: 19, d: 17, h: 5.8, floors: 1, roofColor: '#CA8A04', wallColor: '#FEF9C3', doorAxis: 'ns', accent: '#84CC16' },
  { id: 'bldg_south_east', name: 'Paradise Hotel', x: 66, z: 126, w: 20, d: 17, h: 6.8, floors: 2, roofColor: '#0369A1', wallColor: '#E0F2FE', doorAxis: 'ns', accent: '#F472B6' },
  { id: 'bldg_outer_nw', name: 'Haunted Chapel', x: -132, z: -88, w: 19, d: 17, h: 6.6, floors: 2, roofColor: '#4C1D95', wallColor: '#DDD6FE', doorAxis: 'ew', accent: '#A78BFA' },
  { id: 'bldg_outer_ne', name: 'Lonely Lodge Cabin', x: 134, z: -84, w: 19, d: 17, h: 5.8, floors: 1, roofColor: '#92400E', wallColor: '#FDE68A', doorAxis: 'ew', accent: '#34D399' },
  { id: 'bldg_outer_sw', name: 'Shifty Mine Shed', x: -132, z: 92, w: 19, d: 17, h: 5.6, floors: 1, roofColor: '#475569', wallColor: '#CBD5E1', doorAxis: 'ew', accent: '#FBBF24' },
  { id: 'bldg_outer_se', name: 'Moisty Warehouse', x: 134, z: 88, w: 19, d: 17, h: 6.2, floors: 2, roofColor: '#047857', wallColor: '#D1FAE5', doorAxis: 'ew', accent: '#22D3EE' },
  { id: 'bldg_mid_nw_villa', name: 'Snobby Shores Villa', x: -140, z: -38, w: 18, d: 16, h: 6.0, floors: 2, roofColor: '#0284C7', wallColor: '#F8FAFC', doorAxis: 'ew', accent: '#38BDF8' },
  { id: 'bldg_mid_ne_villa', name: 'Wailing Ranger House', x: 140, z: -40, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#15803D', wallColor: '#ECFDF5', doorAxis: 'ew', accent: '#86EFAC' },
  { id: 'bldg_mid_sw_shop', name: 'Flush Factory Annex', x: -142, z: 44, w: 19, d: 16, h: 6.2, floors: 2, roofColor: '#1D4ED8', wallColor: '#E2E8F0', doorAxis: 'ew', accent: '#60A5FA' },
  { id: 'bldg_mid_se_shop', name: 'Lucky Pagoda Hall', x: 142, z: 42, w: 18, d: 16, h: 6.4, floors: 2, roofColor: '#DC2626', wallColor: '#FFF7ED', doorAxis: 'ew', accent: '#FACC15' },
  { id: 'bldg_north_cap', name: 'Junk Junction Depot', x: 0, z: -152, w: 20, d: 17, h: 6.0, floors: 2, roofColor: '#334155', wallColor: '#E2E8F0', doorAxis: 'ns', accent: '#F59E0B' },
  { id: 'bldg_south_cap', name: 'Misty Meadows Inn', x: 0, z: 150, w: 20, d: 17, h: 6.4, floors: 2, roofColor: '#0F766E', wallColor: '#F1F5F9', doorAxis: 'ns', accent: '#4ADE80' },
  { id: 'bldg_inner_n', name: 'Tilted Garage West', x: -40, z: -50, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#475569', wallColor: '#E2E8F0', doorAxis: 'ns', accent: '#38BDF8' },
  { id: 'bldg_inner_s', name: 'Tilted Cinema East', x: 40, z: 54, w: 18, d: 16, h: 6.2, floors: 2, roofColor: '#7C3AED', wallColor: '#F5F3FF', doorAxis: 'ns', accent: '#C084FC' },
];

const COMPACT_BUILDING_ANCHORS: BuildingAnchor[] = [
  { id: 'compact_center_keep', name: 'Tilted Central Tower', x: 0, z: 0, w: 22, d: 18, h: 6.4, floors: 2, roofColor: '#1D4ED8', wallColor: '#E2E8F0', doorAxis: 'ns', accent: '#F59E0B' },
  { id: 'compact_north_hall', name: 'Pleasant North House', x: -34, z: -44, w: 18, d: 16, h: 5.6, floors: 1, roofColor: '#16A34A', wallColor: '#F8FAFC', doorAxis: 'ew', accent: '#38BDF8' },
  { id: 'compact_south_hall', name: 'Retail South Store', x: 34, z: 44, w: 18, d: 16, h: 5.6, floors: 1, roofColor: '#DC2626', wallColor: '#FEF3C7', doorAxis: 'ew', accent: '#10B981' },
  { id: 'compact_west_depot', name: 'Salty West Barn', x: -46, z: 36, w: 18, d: 16, h: 5.6, floors: 1, roofColor: '#EA580C', wallColor: '#E2E8F0', doorAxis: 'ns', accent: '#F97316' },
  { id: 'compact_east_depot', name: 'Loot East Boathouse', x: 46, z: -36, w: 18, d: 16, h: 5.6, floors: 1, roofColor: '#7C3AED', wallColor: '#F1F5F9', doorAxis: 'ns', accent: '#A855F7' },
  { id: 'compact_north_gate', name: 'Pleasant Clockhouse', x: 0, z: -82, w: 19, d: 16, h: 6.2, floors: 2, roofColor: '#2563EB', wallColor: '#F8FAFC', doorAxis: 'ns', accent: '#FACC15' },
  { id: 'compact_south_gate', name: 'Dusty Supply Barn', x: 0, z: 82, w: 19, d: 16, h: 5.8, floors: 1, roofColor: '#B45309', wallColor: '#FEF3C7', doorAxis: 'ns', accent: '#38BDF8' },
  { id: 'compact_west_gate', name: 'Salty Roadside Diner', x: -86, z: 0, w: 18, d: 16, h: 5.6, floors: 1, roofColor: '#059669', wallColor: '#ECFDF5', doorAxis: 'ew', accent: '#F97316' },
  { id: 'compact_east_gate', name: 'Retail Arcade Shop', x: 86, z: 0, w: 18, d: 16, h: 6.0, floors: 2, roofColor: '#BE123C', wallColor: '#FFE4E6', doorAxis: 'ew', accent: '#4ADE80' },
  { id: 'compact_far_nw', name: 'Tomato Town House', x: -80, z: -82, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#DC2626', wallColor: '#FFFBEB', doorAxis: 'ns', accent: '#22C55E' },
  { id: 'compact_far_ne', name: 'Lazy Links Lodge', x: 80, z: -80, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#0284C7', wallColor: '#F0F9FF', doorAxis: 'ns', accent: '#38BDF8' },
  { id: 'compact_far_sw', name: 'Greasy Corner Cafe', x: -80, z: 80, w: 18, d: 16, h: 5.6, floors: 1, roofColor: '#CA8A04', wallColor: '#FEF9C3', doorAxis: 'ns', accent: '#F97316' },
  { id: 'compact_far_se', name: 'Paradise Beach Shack', x: 80, z: 80, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#0D9488', wallColor: '#CCFBF1', doorAxis: 'ns', accent: '#2DD4BF' },
  { id: 'compact_mid_nw', name: 'Haunted Manor Cabin', x: -46, z: -4, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#4C1D95', wallColor: '#EDE9FE', doorAxis: 'ew', accent: '#A78BFA' },
  { id: 'compact_mid_ne', name: 'Salty Brick Shop', x: 46, z: 4, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#B91C1C', wallColor: '#FEE2E2', doorAxis: 'ew', accent: '#FACC15' },
];

const DESERT_BUILDING_ANCHORS: BuildingAnchor[] = [
  { id: 'bldg_north_outpost', name: 'Sandstone Citadel', x: 0, z: -96, w: 22, d: 18, h: 7.2, floors: 2, roofColor: '#B45309', wallColor: '#FDE68A', doorAxis: 'ns', accent: '#F59E0B' },
  { id: 'bldg_south_barn', name: 'Oasis Market', x: 0, z: 90, w: 22, d: 18, h: 5.8, floors: 1, roofColor: '#0D9488', wallColor: '#FEF3C7', doorAxis: 'ns', accent: '#2DD4BF' },
  { id: 'bldg_west_lodge', name: 'Mirage Outpost', x: -76, z: -56, w: 19, d: 18, h: 6.2, floors: 2, roofColor: '#C2410C', wallColor: '#FCD34D', doorAxis: 'ew', accent: '#FB923C' },
  { id: 'bldg_east_depot', name: 'Canyon Spire', x: 76, z: 58, w: 21, d: 18, h: 6.6, floors: 2, roofColor: '#9A3412', wallColor: '#FED7AA', doorAxis: 'ew', accent: '#FBBF24' },
  { id: 'bldg_nw_cabin', name: 'Dusty Saloon', x: -72, z: 64, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#78350F', wallColor: '#FDE68A', doorAxis: 'ew', accent: '#F97316' },
  { id: 'bldg_se_bunker', name: 'Sunburst Plaza', x: 68, z: -56, w: 20, d: 18, h: 5.8, floors: 1, roofColor: '#0891B2', wallColor: '#FEF9C3', doorAxis: 'ew', accent: '#22D3EE' },
  { id: 'bldg_center_ruin', name: 'Mesa Fortress', x: 0, z: 0, w: 24, d: 20, h: 7.8, floors: 3, roofColor: '#B91C1C', wallColor: '#FDBA74', doorAxis: 'ns', accent: '#FACC15' },
  { id: 'bldg_far_station', name: 'Cactus Ridge', x: -120, z: 4, w: 19, d: 17, h: 5.8, floors: 2, roofColor: '#15803D', wallColor: '#FEF3C7', doorAxis: 'ew', accent: '#4ADE80' },
  { id: 'bldg_east_station', name: 'Red Rock Manor', x: 120, z: -4, w: 19, d: 17, h: 6.0, floors: 1, roofColor: '#9F1239', wallColor: '#FED7AA', doorAxis: 'ew', accent: '#FB7185' },
  { id: 'bldg_tilted_west', name: 'Dune Barracks', x: -40, z: -10, w: 18, d: 16, h: 6.2, floors: 2, roofColor: '#92400E', wallColor: '#FDE68A', doorAxis: 'ew', accent: '#FBBF24' },
  { id: 'bldg_tilted_east', name: 'Bazaar Trading Post', x: 40, z: 12, w: 18, d: 16, h: 6.0, floors: 2, roofColor: '#0F766E', wallColor: '#FEF3C7', doorAxis: 'ew', accent: '#2DD4BF' },
  { id: 'bldg_north_west', name: 'Scorpion Watchtower', x: -66, z: -124, w: 19, d: 17, h: 6.6, floors: 2, roofColor: '#991B1B', wallColor: '#FDBA74', doorAxis: 'ns', accent: '#F59E0B' },
  { id: 'bldg_north_east', name: 'Solar Relay Station', x: 66, z: -124, w: 20, d: 17, h: 5.8, floors: 1, roofColor: '#0369A1', wallColor: '#FEF9C3', doorAxis: 'ns', accent: '#38BDF8' },
  { id: 'bldg_south_west', name: 'Dusty Trading Depot', x: -66, z: 126, w: 19, d: 17, h: 5.8, floors: 1, roofColor: '#A16207', wallColor: '#FCD34D', doorAxis: 'ns', accent: '#FB923C' },
  { id: 'bldg_south_east', name: 'Sunset Cantina', x: 66, z: 126, w: 20, d: 17, h: 6.6, floors: 2, roofColor: '#BE123C', wallColor: '#FED7AA', doorAxis: 'ns', accent: '#FACC15' },
  { id: 'bldg_outer_nw', name: 'Bandit Hideout', x: -132, z: -88, w: 19, d: 17, h: 6.4, floors: 2, roofColor: '#78350F', wallColor: '#FDBA74', doorAxis: 'ew', accent: '#F97316' },
  { id: 'bldg_outer_ne', name: 'Canyon Motel', x: 134, z: -84, w: 19, d: 17, h: 5.8, floors: 1, roofColor: '#B45309', wallColor: '#FEF3C7', doorAxis: 'ew', accent: '#F472B6' },
  { id: 'bldg_outer_sw', name: 'Badlands Garage', x: -132, z: 92, w: 19, d: 17, h: 5.8, floors: 1, roofColor: '#451A03', wallColor: '#FDE68A', doorAxis: 'ew', accent: '#34D399' },
  { id: 'bldg_outer_se', name: 'Sandstorm Hangar', x: 134, z: 88, w: 19, d: 17, h: 6.4, floors: 2, roofColor: '#0E7490', wallColor: '#FED7AA', doorAxis: 'ew', accent: '#22D3EE' },
  { id: 'bldg_mid_nw_villa', name: 'Adobe Courtyard', x: -140, z: -38, w: 18, d: 16, h: 6.0, floors: 2, roofColor: '#9A3412', wallColor: '#FED7AA', doorAxis: 'ew', accent: '#FBBF24' },
  { id: 'bldg_mid_ne_villa', name: 'Dune Caravan Inn', x: 140, z: -40, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#CA8A04', wallColor: '#FEF3C7', doorAxis: 'ew', accent: '#F59E0B' },
  { id: 'bldg_mid_sw_shop', name: 'Oasis Fuel Station', x: -142, z: 44, w: 19, d: 16, h: 6.0, floors: 2, roofColor: '#0F766E', wallColor: '#CCFBF1', doorAxis: 'ew', accent: '#2DD4BF' },
  { id: 'bldg_mid_se_shop', name: 'Sun Temple Annex', x: 142, z: 42, w: 18, d: 16, h: 6.4, floors: 2, roofColor: '#B45309', wallColor: '#FDE68A', doorAxis: 'ew', accent: '#FB923C' },
  { id: 'bldg_north_cap', name: 'Coyote Outpost North', x: 0, z: -152, w: 20, d: 17, h: 6.2, floors: 2, roofColor: '#7C2D12', wallColor: '#FDBA74', doorAxis: 'ns', accent: '#FACC15' },
  { id: 'bldg_south_cap', name: 'Nomad Rest Stop', x: 0, z: 150, w: 20, d: 17, h: 6.2, floors: 2, roofColor: '#0E7490', wallColor: '#FEF9C3', doorAxis: 'ns', accent: '#38BDF8' },
  { id: 'bldg_inner_n', name: 'Red Mesa Armory', x: -40, z: -50, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#991B1B', wallColor: '#FED7AA', doorAxis: 'ns', accent: '#F59E0B' },
  { id: 'bldg_inner_s', name: 'Arroyo Bunkhouse', x: 40, z: 54, w: 18, d: 16, h: 6.0, floors: 2, roofColor: '#B45309', wallColor: '#FDE68A', doorAxis: 'ns', accent: '#2DD4BF' },
];

const NEON_BUILDING_ANCHORS: BuildingAnchor[] = [
  { id: 'compact_center_keep', name: 'Reboot Nexus', x: 0, z: 0, w: 22, d: 18, h: 7.2, floors: 2, roofColor: '#0E7490', wallColor: '#1E293B', doorAxis: 'ns', accent: '#22D3EE' },
  { id: 'compact_north_hall', name: 'Slurp Arcade', x: -34, z: -44, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#A21CAF', wallColor: '#1E1B4B', doorAxis: 'ew', accent: '#F0ABFC' },
  { id: 'compact_south_hall', name: 'Volt Plaza', x: 34, z: 44, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#4338CA', wallColor: '#0F172A', doorAxis: 'ew', accent: '#38BDF8' },
  { id: 'compact_west_depot', name: 'Cyber Docks', x: -46, z: 36, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#BE185D', wallColor: '#172554', doorAxis: 'ns', accent: '#F472B6' },
  { id: 'compact_east_depot', name: 'Synth Tower', x: 46, z: -36, w: 18, d: 16, h: 6.2, floors: 1, roofColor: '#0F766E', wallColor: '#1E1B4B', doorAxis: 'ns', accent: '#2DD4BF' },
  { id: 'compact_north_gate', name: 'Hyperion Spire', x: 0, z: -82, w: 19, d: 16, h: 6.4, floors: 2, roofColor: '#1D4ED8', wallColor: '#0F172A', doorAxis: 'ns', accent: '#22D3EE' },
  { id: 'compact_south_gate', name: 'Pulse Power Hub', x: 0, z: 82, w: 19, d: 16, h: 5.8, floors: 1, roofColor: '#7E22CE', wallColor: '#1E1B4B', doorAxis: 'ns', accent: '#E879F9' },
  { id: 'compact_west_gate', name: 'Data Vault West', x: -86, z: 0, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#0E7490', wallColor: '#172554', doorAxis: 'ew', accent: '#38BDF8' },
  { id: 'compact_east_gate', name: 'Holo Arena East', x: 86, z: 0, w: 18, d: 16, h: 6.2, floors: 2, roofColor: '#9D174D', wallColor: '#1E293B', doorAxis: 'ew', accent: '#F472B6' },
  { id: 'compact_far_nw', name: 'Laser Loft Club', x: -80, z: -82, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#4338CA', wallColor: '#0F172A', doorAxis: 'ns', accent: '#2DD4BF' },
  { id: 'compact_far_ne', name: 'Neon Drift Bay', x: 80, z: -80, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#0E7490', wallColor: '#1E1B4B', doorAxis: 'ns', accent: '#38BDF8' },
  { id: 'compact_far_sw', name: 'Prism Byte Lab', x: -80, z: 80, w: 18, d: 16, h: 5.6, floors: 1, roofColor: '#701A75', wallColor: '#0F172A', doorAxis: 'ns', accent: '#E879F9' },
  { id: 'compact_far_se', name: 'Circuit Night Market', x: 80, z: 80, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#0F766E', wallColor: '#172554', doorAxis: 'ns', accent: '#2DD4BF' },
  { id: 'compact_mid_nw', name: 'Optic Relay West', x: -46, z: -4, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#1E3A8A', wallColor: '#0F172A', doorAxis: 'ew', accent: '#60A5FA' },
  { id: 'compact_mid_ne', name: 'Vapor Diner East', x: 46, z: 4, w: 18, d: 16, h: 5.8, floors: 1, roofColor: '#9D174D', wallColor: '#1E1B4B', doorAxis: 'ew', accent: '#F472B6' },
];

function getBuildingAnchors(compact: boolean, biome: MapBiome = compact ? 'neon' : 'emerald'): BuildingAnchor[] {
  if (compact) {
    return biome === 'neon' ? NEON_BUILDING_ANCHORS : COMPACT_BUILDING_ANCHORS;
  }
  return biome === 'desert' ? DESERT_BUILDING_ANCHORS : FULL_BUILDING_ANCHORS;
}

export function getTerrainMountains(islandSeed: number, compact = false): TerrainMountain[] {
  const phase = (islandSeed % 6) * 0.25;
  // Gentle low scenic perimeter knolls — leaves vast open flat buildable land across the island interior!
  if (compact) {
    return [
      { id: 'mt_c_nw', x: -102 + Math.sin(phase) * 4, z: -96, radius: 28, height: 3.6 },
      { id: 'mt_c_ne', x: 102, z: -98 + Math.cos(phase) * 4, radius: 28, height: 4.0 },
      { id: 'mt_c_sw', x: -100, z: 98, radius: 26, height: 3.4 },
      { id: 'mt_c_se', x: 104, z: 94, radius: 28, height: 3.8 },
    ];
  }
  return [
    { id: 'mt_far_nw', x: -178 + Math.sin(phase) * 6, z: -168, radius: 42, height: 5.2 },
    { id: 'mt_far_ne', x: 176, z: -170 + Math.cos(phase) * 6, radius: 44, height: 5.6 },
    { id: 'mt_far_sw', x: -174, z: 172, radius: 40, height: 4.8 },
    { id: 'mt_far_se', x: 178, z: 168, radius: 42, height: 5.4 },
  ];
}

function sampleRawTerrainHeight(
  x: number,
  z: number,
  islandSeed: number,
  compact = false,
  islandRadius?: number,
): number {
  const seed = (islandSeed % 7) * 0.4;
  // Very gentle open plains undulation so builds snap cleanly and fighting across open land feels great
  let h =
    Math.sin(x * 0.018 + seed) * 0.34 +
    Math.cos(z * 0.02 - seed) * 0.3 +
    Math.sin((x + z) * 0.011) * 0.28 +
    Math.cos((x - z) * 0.024) * 0.12 +
    0.75;

  const mts = getTerrainMountains(islandSeed, compact);
  for (const mt of mts) {
    const dx = x - mt.x;
    const dz = z - mt.z;
    const d2 = dx * dx + dz * dz;
    const r2 = mt.radius * mt.radius;
    if (d2 < r2) {
      const t = 1 - d2 / r2;
      h += mt.height * t * t;
    }
  }

  const worldRadius = islandRadius ?? (compact ? COMPACT_ISLAND_RADIUS : OPEN_WORLD_RADIUS);
  const rimStart = worldRadius - 10;
  const radial = Math.hypot(x, z);
  if (radial > rimStart) {
    const rimT = Math.min(1.25, (radial - rimStart) / 36);
    const crag = 1 + 0.08 * Math.sin(Math.atan2(z, x) * 9 + seed);
    h += rimT * rimT * 8.5 * crag;
  }

  return Math.max(0.2, h);
}

export function getTerrainHeightAt(
  x: number,
  z: number,
  islandSeed = 1,
  compact = false,
  islandRadius?: number,
  biome?: MapBiome,
): number {
  let h = sampleRawTerrainHeight(x, z, islandSeed, compact, islandRadius);
  const anchors = getBuildingAnchors(compact, biome);
  for (const b of anchors) {
    const padHalfW = b.w * 0.5 + 4.5;
    const padHalfD = b.d * 0.5 + 4.5;
    const dx = Math.abs(x - b.x);
    const dz = Math.abs(z - b.z);
    if (dx < padHalfW + 8 && dz < padHalfD + 8) {
      const baseH = sampleRawTerrainHeight(b.x, b.z, islandSeed, compact, islandRadius);
      const ex = Math.max(0, dx - padHalfW) / 8;
      const ez = Math.max(0, dz - padHalfD) / 8;
      const distT = Math.min(1, Math.hypot(ex, ez));
      const blend = distT * distT * (3 - 2 * distT);
      h = baseH * (1 - blend) + h * blend;
    }
  }
  return h;
}

function buildBuildingDoorways(b: BuildingAnchor) {
  const hw = b.w / 2;
  const hd = b.d / 2;
  const ap = 4.2;
  if (b.doorAxis === 'ns') {
    return [
      { side: 'north' as const, x: b.x, z: b.z - hd, approachX: b.x, approachZ: b.z - hd - ap },
      { side: 'south' as const, x: b.x, z: b.z + hd, approachX: b.x, approachZ: b.z + hd + ap },
    ];
  }
  return [
    { side: 'west' as const, x: b.x - hw, z: b.z, approachX: b.x - hw - ap, approachZ: b.z },
    { side: 'east' as const, x: b.x + hw, z: b.z, approachX: b.x + hw + ap, approachZ: b.z },
  ];
}

function buildBuildingWalls(b: BuildingAnchor, baseY: number): WallSegmentAABB[] {
  const hw = b.w / 2;
  const hd = b.d / 2;
  const t = 0.6;
  const doorHalf = 2.6;
  const topY = baseY + b.h;
  const walls: WallSegmentAABB[] = [];

  if (b.doorAxis === 'ns') {
    walls.push(
      { id: `${b.id}_n1`, minX: b.x - hw, maxX: b.x - doorHalf, minZ: b.z - hd - t / 2, maxZ: b.z - hd + t / 2, baseY, topY },
      { id: `${b.id}_n2`, minX: b.x + doorHalf, maxX: b.x + hw, minZ: b.z - hd - t / 2, maxZ: b.z - hd + t / 2, baseY, topY },
      { id: `${b.id}_s1`, minX: b.x - hw, maxX: b.x - doorHalf, minZ: b.z + hd - t / 2, maxZ: b.z + hd + t / 2, baseY, topY },
      { id: `${b.id}_s2`, minX: b.x + doorHalf, maxX: b.x + hw, minZ: b.z + hd - t / 2, maxZ: b.z + hd + t / 2, baseY, topY },
    );
  } else {
    walls.push(
      { id: `${b.id}_n`, minX: b.x - hw, maxX: b.x + hw, minZ: b.z - hd - t / 2, maxZ: b.z - hd + t / 2, baseY, topY },
      { id: `${b.id}_s`, minX: b.x - hw, maxX: b.x + hw, minZ: b.z + hd - t / 2, maxZ: b.z + hd + t / 2, baseY, topY },
    );
  }

  if (b.doorAxis === 'ew') {
    walls.push(
      { id: `${b.id}_w1`, minX: b.x - hw - t / 2, maxX: b.x - hw + t / 2, minZ: b.z - hd, maxZ: b.z - doorHalf, baseY, topY },
      { id: `${b.id}_w2`, minX: b.x - hw - t / 2, maxX: b.x - hw + t / 2, minZ: b.z + doorHalf, maxZ: b.z + hd, baseY, topY },
      { id: `${b.id}_e1`, minX: b.x + hw - t / 2, maxX: b.x + hw + t / 2, minZ: b.z - hd, maxZ: b.z - doorHalf, baseY, topY },
      { id: `${b.id}_e2`, minX: b.x + hw - t / 2, maxX: b.x + hw + t / 2, minZ: b.z + doorHalf, maxZ: b.z + hd, baseY, topY },
    );
  } else {
    walls.push(
      { id: `${b.id}_w`, minX: b.x - hw - t / 2, maxX: b.x - hw + t / 2, minZ: b.z - hd, maxZ: b.z + hd, baseY, topY },
      { id: `${b.id}_e`, minX: b.x + hw - t / 2, maxX: b.x + hw + t / 2, minZ: b.z - hd, maxZ: b.z + hd, baseY, topY },
    );
  }

  return walls;
}

export function generateArenaLayout(
  islandSeed = 1,
  options?: { compact?: boolean; training?: boolean; biome?: MapBiome; playerCount?: number; radiusOverride?: number },
): ArenaLayout {
  const compact = Boolean(options?.compact);
  const training = Boolean(options?.training);
  const biome: MapBiome = options?.biome ?? (compact ? 'neon' : 'emerald');
  const worldRadius =
    options?.radiusOverride ??
    (options?.playerCount !== undefined
      ? computeIslandRadiusForPlayerCount(options.playerCount, compact)
      : compact
        ? COMPACT_ISLAND_RADIUS
        : OPEN_WORLD_RADIUS);
  const laserStart = Math.max(compact ? COMPACT_LASER_START_RADIUS : LASER_START_RADIUS, worldRadius - 10);
  const laserShrink = compact ? COMPACT_LASER_SHRINK_PER_SEC : LASER_SHRINK_PER_SEC;

  const mountains = getTerrainMountains(islandSeed, compact);
  const anchors = getBuildingAnchors(compact, biome);
  const buildings: ArenaBuilding[] = anchors.map((b) => {
    const baseY = getTerrainHeightAt(b.x, b.z, islandSeed, compact, worldRadius, biome);
    const doorways = buildBuildingDoorways(b);
    return {
      id: b.id,
      name: b.name,
      x: b.x,
      z: b.z,
      baseY,
      width: b.w,
      depth: b.d,
      height: b.h,
      floors: b.floors,
      roofColor: b.roofColor,
      wallColor: b.wallColor,
      doorSide: doorways[0].side,
      doorways,
      accentColor: b.accent,
      walls: buildBuildingWalls(b, baseY),
    };
  });

  const lootSpawns: LootSpawn[] = [];
  const chests: ChestSpawn[] = [];
  const harvestNodes: HarvestNode[] = [];
  const gunCycle: GunId[] = [
    'rust_pistol',
    'marksman_rifle',
    'viper_smg',
    'compact_smg',
    'foundry_shotgun',
    'marksman_rifle',
    'pulse_carbine',
    'apex_railgun',
  ];
  const rarityCycle: RarityTier[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'];

  buildings.forEach((b, idx) => {
    const floorY = b.baseY + 0.16;
    const gunId = gunCycle[(idx + islandSeed) % gunCycle.length];
    const rarity = rarityCycle[(idx + islandSeed) % rarityCycle.length];
    lootSpawns.push(
      {
        id: `loot_b_gun_${idx}`,
        kind: 'gun',
        gunId,
        rarity,
        amount: 36,
        x: b.x - 4.2,
        y: floorY,
        z: b.z - 3.2,
        buildingId: b.id,
      },
      {
        id: `loot_b_heal_${idx}`,
        kind: idx % 3 === 0 ? 'medkit' : idx % 3 === 1 ? 'big_shield' : 'mini_shield',
        rarity: idx % 3 === 2 ? 'uncommon' : 'rare',
        amount: idx % 3 === 2 ? 3 : 1,
        x: b.x + 4.2,
        y: floorY,
        z: b.z + 3.2,
        buildingId: b.id,
      },
      {
        id: `loot_b_util_${idx}`,
        kind: idx % 3 === 0 ? 'bunker' : idx % 3 === 1 ? 'grappler' : 'chug_splash',
        rarity: 'rare',
        amount: idx % 3 === 0 ? 3 : idx % 3 === 1 ? 6 : 2,
        x: b.x + 4.0,
        y: floorY,
        z: b.z - 3.4,
        buildingId: b.id,
      },
      {
        id: `loot_b_build_${idx}`,
        kind: 'build_pack',
        rarity: 'uncommon',
        amount: 60,
        x: b.x - 4.0,
        y: floorY,
        z: b.z + 3.4,
        buildingId: b.id,
      },
    );

    chests.push({
      id: `chest_b_${idx}`,
      x: b.x + (idx % 2 === 0 ? -5.4 : 5.4),
      y: floorY,
      z: b.z + (idx % 2 === 0 ? 4.4 : -4.4),
      rare: idx === 0 || idx === 6,
      buildingId: b.id,
    });
  });

  const fieldCoords: Array<{
    x: number;
    z: number;
    kind: LootSpawn['kind'];
    gunId?: GunId;
    rarity?: RarityTier;
    amount: number;
  }> = compact
    ? [
        { x: -16, z: -26, kind: 'gun', gunId: 'viper_smg', rarity: 'uncommon', amount: 40 },
        { x: 16, z: 26, kind: 'gun', gunId: 'foundry_shotgun', rarity: 'rare', amount: 30 },
        { x: -25, z: 24, kind: 'gun', gunId: 'marksman_rifle', rarity: 'epic', amount: 30 },
        { x: 18, z: -18, kind: 'gun', gunId: 'marksman_rifle', rarity: 'legendary', amount: 30 },
        { x: 25, z: -24, kind: 'bunker', rarity: 'rare', amount: 3 },
        { x: 0, z: -56, kind: 'gun', gunId: 'pulse_carbine', rarity: 'epic', amount: 40 },
        { x: 0, z: 56, kind: 'big_shield', rarity: 'rare', amount: 2 },
        { x: -64, z: -2, kind: 'grappler', rarity: 'epic', amount: 6 },
        { x: 64, z: 2, kind: 'mini_shield', rarity: 'uncommon', amount: 3 },
        { x: -20, z: 54, kind: 'build_pack', rarity: 'uncommon', amount: 75 },
        { x: 20, z: -54, kind: 'gun', gunId: 'apex_railgun', rarity: 'mythic', amount: 36 },
      ]
    : [
        { x: -115, z: -64, kind: 'gun', gunId: 'viper_smg', rarity: 'uncommon', amount: 40 },
        { x: -108, z: -84, kind: 'mini_shield', rarity: 'uncommon', amount: 3 },
        { x: 112, z: 68, kind: 'gun', gunId: 'pulse_carbine', rarity: 'epic', amount: 40 },
        { x: 105, z: 86, kind: 'big_shield', rarity: 'rare', amount: 2 },
        { x: -34, z: -60, kind: 'gun', gunId: 'marksman_rifle', rarity: 'rare', amount: 30 },
        { x: 38, z: -66, kind: 'bunker', rarity: 'rare', amount: 3 },
        { x: -46, z: 66, kind: 'grappler', rarity: 'epic', amount: 6 },
        { x: 42, z: 62, kind: 'gun', gunId: 'foundry_shotgun', rarity: 'rare', amount: 30 },
        { x: -15, z: 34, kind: 'bandage', rarity: 'common', amount: 5 },
        { x: 20, z: -32, kind: 'medkit', rarity: 'uncommon', amount: 1 },
        { x: -46, z: -30, kind: 'gun', gunId: 'marksman_rifle', rarity: 'legendary', amount: 30 },
        { x: 12, z: 14, kind: 'gun', gunId: 'marksman_rifle', rarity: 'epic', amount: 30 },
        { x: 44, z: -34, kind: 'chug_splash', rarity: 'rare', amount: 2 },
        { x: -94, z: -18, kind: 'gun', gunId: 'marksman_rifle', rarity: 'epic', amount: 30 },
        { x: 96, z: 22, kind: 'build_pack', rarity: 'uncommon', amount: 90 },
        { x: -6, z: -135, kind: 'gun', gunId: 'apex_railgun', rarity: 'mythic', amount: 36 },
        { x: 8, z: 134, kind: 'gun', gunId: 'marksman_rifle', rarity: 'legendary', amount: 30 },
        { x: -58, z: -50, kind: 'gun', gunId: 'rust_pistol', rarity: 'common', amount: 36 },
        { x: 58, z: 50, kind: 'gun', gunId: 'rust_pistol', rarity: 'uncommon', amount: 36 },
        { x: 74, z: -48, kind: 'gun', gunId: 'marksman_rifle', rarity: 'legendary', amount: 30 },
        { x: -78, z: 48, kind: 'gun', gunId: 'apex_railgun', rarity: 'mythic', amount: 36 },
      ];

  // Add golden-angle distributed loot ring for 50-player full matches so everyone can arm up cleanly
  if (!compact) {
    const extraKinds: Array<LootSpawn['kind']> = [
      'gun',
      'gun',
      'mini_shield',
      'ammo',
      'gun',
      'big_shield',
      'build_pack',
      'bandage',
    ];
    const extraCount = worldRadius > 200 ? 48 : 28;
    const maxLootDist = Math.max(116, worldRadius - 42);
    for (let i = 0; i < extraCount; i++) {
      const angle = i * 2.399963 + islandSeed * 0.37;
      const dist = 36 + ((i * 29) % Math.max(40, maxLootDist - 36));
      const lx = Math.round(Math.cos(angle) * dist);
      const lz = Math.round(Math.sin(angle) * dist);
      const hitsBuilding = buildings.some(
        (b) => Math.abs(lx - b.x) < b.width * 0.6 + 3 && Math.abs(lz - b.z) < b.depth * 0.6 + 3,
      );
      if (hitsBuilding) continue;
      const kind = extraKinds[i % extraKinds.length];
      fieldCoords.push({
        x: lx,
        z: lz,
        kind,
        gunId: kind === 'gun' ? gunCycle[(i + islandSeed) % gunCycle.length] : undefined,
        rarity: rarityCycle[(i + islandSeed) % rarityCycle.length],
        amount: kind === 'ammo' ? 32 : kind === 'build_pack' ? 75 : kind === 'mini_shield' ? 3 : kind === 'gun' ? 36 : 2,
      });
    }
  }

  // Training Island places starter floor guns (including a Sniper Rifle!), minis, and mats right near player spawn (-62, -58)
  if (training) {
    fieldCoords.push(
      { x: -54, z: -50, kind: 'gun', gunId: 'rust_pistol', rarity: 'uncommon', amount: 36 },
      { x: -50, z: -54, kind: 'gun', gunId: 'pulse_carbine', rarity: 'rare', amount: 48 },
      { x: -56, z: -58, kind: 'gun', gunId: 'marksman_rifle', rarity: 'legendary', amount: 30 },
      { x: -56, z: -46, kind: 'mini_shield', rarity: 'uncommon', amount: 3 },
      { x: -48, z: -48, kind: 'build_pack', rarity: 'uncommon', amount: 90 },
    );
  }

  fieldCoords.forEach((fc, idx) => {
    lootSpawns.push({
      id: `loot_field_${idx}`,
      kind: fc.kind,
      gunId: fc.gunId,
      rarity: fc.rarity ?? 'common',
      amount: fc.amount,
      x: fc.x,
      y: getTerrainHeightAt(fc.x, fc.z, islandSeed, compact, worldRadius, biome) + 0.12,
      z: fc.z,
    });
  });

  const poiChestCoords = compact
    ? [
        { x: -52, z: -42, rare: false },
        { x: 18, z: 18, rare: true },
        { x: 0, z: 48, rare: false },
      ]
    : [
        { x: ISLAND_POIS[1].x + 10, z: ISLAND_POIS[1].z + 8, rare: false },
        { x: ISLAND_POIS[2].x - 8, z: ISLAND_POIS[2].z + 10, rare: true },
        { x: ISLAND_POIS[3].x - 10, z: ISLAND_POIS[3].z - 10, rare: false },
        { x: ISLAND_POIS[4].x + 12, z: ISLAND_POIS[4].z - 8, rare: false },
        { x: ISLAND_POIS[5].x, z: ISLAND_POIS[5].z + 14, rare: true },
      ];
  poiChestCoords.forEach((pc, idx) => {
    chests.push({
      id: `chest_poi_${idx}`,
      x: pc.x,
      y: getTerrainHeightAt(pc.x, pc.z, islandSeed, compact, worldRadius, biome) + 0.1,
      z: pc.z,
      rare: pc.rare,
    });
  });

  const nodeRing = compact ? 24 : 44;
  for (let i = 0; i < nodeRing; i++) {
    const angle = (i / nodeRing) * Math.PI * 2 + 0.27;
    const dist = (compact ? 26 : 42) + ((i * 37) % Math.max(40, worldRadius - 56));
    const nx = Math.round(Math.cos(angle) * dist);
    const nz = Math.round(Math.sin(angle) * dist);
    const hitsBuilding = buildings.some(
      (b) => Math.abs(nx - b.x) < b.width * 0.65 + 4 && Math.abs(nz - b.z) < b.depth * 0.65 + 4,
    );
    if (hitsBuilding) continue;
    const kind: HarvestNode['kind'] = i % 5 === 0 ? 'crate' : i % 3 === 0 ? 'rock' : 'tree';
    const material: MaterialType = kind === 'tree' ? 'wood' : kind === 'rock' ? 'brick' : 'metal';
    harvestNodes.push({
      id: `node_${i}`,
      kind,
      material,
      x: nx,
      y: getTerrainHeightAt(nx, nz, islandSeed, compact, worldRadius, biome),
      z: nz,
      hp: kind === 'tree' ? 120 : kind === 'rock' ? 150 : 180,
      maxHp: kind === 'tree' ? 120 : kind === 'rock' ? 150 : 180,
      yieldPerHit: kind === 'tree' ? 20 : kind === 'rock' ? 16 : 15,
    });
  }

  if (training) {
    harvestNodes.push({
      id: 'node_train_tree',
      kind: 'tree',
      material: 'wood',
      x: -58,
      y: getTerrainHeightAt(-58, -42, islandSeed, compact, worldRadius, biome),
      z: -42,
      hp: 120,
      maxHp: 120,
      yieldPerHit: 25,
    });
  }

  const spawnSpread = Math.max(98, worldRadius - 42);
  const rawSpawns = compact
    ? [
        { x: -62, z: -58 },
        { x: 62, z: 58 },
        { x: -62, z: 58 },
        { x: 62, z: -58 },
        ...Array.from({ length: 16 }, (_, i) => {
          const angle = i * 2.399963 + 0.3;
          const dist = 30 + ((i * 17) % Math.max(30, worldRadius - 52));
          let sx = Math.round(Math.cos(angle) * dist);
          let sz = Math.round(Math.sin(angle) * dist);
          const hit = buildings.find(
            (b) => Math.abs(sx - b.x) < b.width * 0.5 + 3 && Math.abs(sz - b.z) < b.depth * 0.5 + 3,
          );
          if (hit) {
            sx += sx >= hit.x ? hit.width * 0.6 : -hit.width * 0.6;
            sz += sz >= hit.z ? hit.depth * 0.6 : -hit.depth * 0.6;
          }
          return { x: sx, z: sz };
        }),
      ]
    : [
        { x: -Math.round(spawnSpread * 0.72), z: -Math.round(spawnSpread * 0.45) },
        { x: Math.round(spawnSpread * 0.72), z: Math.round(spawnSpread * 0.45) },
        { x: -Math.round(spawnSpread * 0.68), z: Math.round(spawnSpread * 0.5) },
        { x: Math.round(spawnSpread * 0.68), z: -Math.round(spawnSpread * 0.5) },
        { x: -24, z: -Math.round(spawnSpread * 0.85) },
        { x: 24, z: Math.round(spawnSpread * 0.85) },
        ...Array.from({ length: 44 }, (_, i) => {
          const angle = i * 2.399963 + 0.5 + islandSeed * 0.17;
          const dist = 48 + ((i * 31) % Math.max(60, spawnSpread - 48));
          let sx = Math.round(Math.cos(angle) * dist);
          let sz = Math.round(Math.sin(angle) * dist);
          // Push clear of building interiors so bots don't spawn stuck inside walls
          const hit = buildings.find(
            (b) => Math.abs(sx - b.x) < b.width * 0.5 + 3 && Math.abs(sz - b.z) < b.depth * 0.5 + 3,
          );
          if (hit) {
            sx += sx >= hit.x ? hit.width * 0.6 : -hit.width * 0.6;
            sz += sz >= hit.z ? hit.depth * 0.6 : -hit.depth * 0.6;
          }
          return { x: sx, z: sz };
        }),
      ];

  const spawnPoints = rawSpawns.map((s) => ({
    x: s.x,
    y: getTerrainHeightAt(s.x, s.z, islandSeed, compact, worldRadius, biome),
    z: s.z,
    yaw: Math.atan2(-s.x, -s.z),
  }));

  // Lush Fortnite hiding bushes scattered across clear land on every map
  const targetBushCount = compact ? 22 : 36;
  const bushes: Array<{ id: string; x: number; y: number; z: number; radius: number }> = [];
  for (let i = 0; i < targetBushCount * 3 && bushes.length < targetBushCount; i++) {
    const angle = i * 2.399963 + islandSeed * 0.41 + 1.1;
    const minDist = compact ? 18 : 24;
    const maxDist = Math.max(minDist + 20, worldRadius - 24);
    const dist = minDist + ((i * 37 + islandSeed * 19) % Math.max(12, maxDist - minDist));
    const bx = Math.round(Math.cos(angle) * dist);
    const bz = Math.round(Math.sin(angle) * dist);
    const hitsBuilding = buildings.some(
      (b) => Math.abs(bx - b.x) < b.width * 0.5 + 4.5 && Math.abs(bz - b.z) < b.depth * 0.5 + 4.5,
    );
    if (hitsBuilding) continue;
    if (bushes.some((existing) => Math.hypot(existing.x - bx, existing.z - bz) < 11)) continue;
    bushes.push({
      id: `bush_${bushes.length}`,
      x: bx,
      y: getTerrainHeightAt(bx, bz, islandSeed, compact, worldRadius, biome),
      z: bz,
      radius: 2.35 + (bushes.length % 3) * 0.22,
    });
  }

  return {
    islandSeed,
    compact,
    biome,
    radius: worldRadius,
    laserStartRadius: laserStart,
    laserMinRadius: LASER_MIN_RADIUS,
    laserShrinkPerSec: laserShrink,
    laserCenterX: 0,
    laserCenterZ: 0,
    buildings,
    mountains,
    lootSpawns,
    chests,
    harvestNodes,
    bushes,
    spawnPoints,
  };
}

export function findContainingBush(
  x: number,
  z: number,
  bushes?: ReadonlyArray<{ id: string; x: number; z: number; radius: number }>,
): { id: string; x: number; z: number; radius: number } | null {
  if (!bushes || bushes.length === 0) return null;
  for (let i = 0; i < bushes.length; i++) {
    const b = bushes[i];
    if (Math.hypot(x - b.x, z - b.z) <= b.radius * 0.92) return b;
  }
  return null;
}

export function getBuildPieceSurfaceY(
  x: number,
  z: number,
  prevY: number,
  seg: { x: number; y: number; z: number; width: number; height: number; depth: number; kind: 'build' | 'bunker'; shape?: string; yaw?: number },
): number | null {
  const shape = seg.shape ?? 'wall';
  const yaw = seg.yaw ?? 0;
  const dx = x - seg.x;
  const dz = z - seg.z;
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const localRight = dx * cosY - dz * sinY;
  const localFwd = dx * sinY + dz * cosY;

  if (shape === 'stairs') {
    if (Math.abs(localRight) <= seg.width * 0.5 + 0.35 && Math.abs(localFwd) <= seg.depth * 0.5 + 0.45) {
      const t = Math.max(0, Math.min(1, (localFwd + seg.depth * 0.5) / Math.max(0.2, seg.depth)));
      const rampY = seg.y + t * seg.height;
      if (prevY >= rampY - 1.45) {
        return rampY;
      }
    }
    return null;
  }

  if (shape === 'cone') {
    const hw = seg.width * 0.5 + 0.35;
    const hd = seg.depth * 0.5 + 0.35;
    if (Math.abs(localRight) <= hw && Math.abs(localFwd) <= hd) {
      const frac = Math.max(
        Math.abs(localRight) / Math.max(0.2, seg.width * 0.5),
        Math.abs(localFwd) / Math.max(0.2, seg.depth * 0.5),
      );
      const coneY = seg.y + Math.max(0, 1 - Math.min(1, frac)) * seg.height;
      if (prevY >= coneY - 1.35) {
        return coneY;
      }
    }
    return null;
  }

  if (shape === 'floor') {
    const topY = seg.y + seg.height;
    if (
      Math.abs(localRight) <= seg.width * 0.5 + 0.35 &&
      Math.abs(localFwd) <= seg.depth * 0.5 + 0.35 &&
      prevY >= topY - 1.15
    ) {
      return topY;
    }
    return null;
  }

  const topY = seg.y + seg.height;
  if (
    Math.abs(localRight) <= seg.width * 0.5 + 0.3 &&
    Math.abs(localFwd) <= seg.depth * 0.5 + 0.3 &&
    prevY >= topY - 0.55
  ) {
    return topY;
  }
  return null;
}

export function resolveBuildPieceHorizontal(
  x: number,
  z: number,
  y: number,
  rad: number,
  seg: { x: number; y: number; z: number; width: number; height: number; depth: number; kind: 'build' | 'bunker'; shape?: string; yaw?: number },
): { x: number; z: number } | null {
  const shape = seg.shape ?? 'wall';
  if (shape === 'stairs' || shape === 'floor' || shape === 'cone') return null;
  if (y >= seg.y + seg.height - 0.14 || y + 1.85 <= seg.y) return null;

  const yaw = seg.yaw ?? 0;
  const dx = x - seg.x;
  const dz = z - seg.z;
  const sinY = Math.sin(yaw);
  const cosY = Math.cos(yaw);
  const localRight = dx * cosY - dz * sinY;
  const localFwd = dx * sinY + dz * cosY;

  const hw = seg.width * 0.5;
  const hd = seg.depth * 0.5;
  const cx = Math.max(-hw, Math.min(hw, localRight));
  const cz = Math.max(-hd, Math.min(hd, localFwd));
  const ox = localRight - cx;
  const oz = localFwd - cz;
  const d2 = ox * ox + oz * oz;
  if (d2 >= rad * rad) return null;

  let nextRight = localRight;
  let nextFwd = localFwd;
  if (d2 > 0.0001) {
    const d = Math.sqrt(d2);
    const push = rad - d;
    nextRight += (ox / d) * push;
    nextFwd += (oz / d) * push;
  } else {
    nextFwd += localFwd >= 0 ? hd + rad - localFwd : -hd - rad - localFwd;
  }

  return {
    x: seg.x + nextRight * cosY + nextFwd * sinY,
    z: seg.z - nextRight * sinY + nextFwd * cosY,
  };
}

function segmentIntersectsRect(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dz = bz - az;
  const checks: Array<[number, number]> = [
    [-dx, ax - minX],
    [dx, maxX - ax],
    [-dz, az - minZ],
    [dz, maxZ - az],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-6) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

export function computeAiSteerPoint(
  fx: number,
  fz: number,
  goalX: number,
  goalZ: number,
  targetBuildingId: string | null | undefined,
  buildings: ArenaBuilding[],
): { x: number; z: number } {
  if (targetBuildingId) {
    const b = buildings.find((item) => item.id === targetBuildingId);
    if (b) {
      const inside =
        Math.abs(fx - b.x) < b.width * 0.45 && Math.abs(fz - b.z) < b.depth * 0.45;
      if (inside) {
        return { x: goalX, z: goalZ };
      }
      const door = [...b.doorways].sort(
        (a, c) => Math.hypot(a.approachX - fx, a.approachZ - fz) - Math.hypot(c.approachX - fx, c.approachZ - fz),
      )[0];
      if (door) {
        const distApproach = Math.hypot(door.approachX - fx, door.approachZ - fz);
        const distDoor = Math.hypot(door.x - fx, door.z - fz);
        const alignedWithDoor =
          ((door.side === 'north' || door.side === 'south') && Math.abs(fx - door.x) < 1.8 && distDoor < 6.0) ||
          ((door.side === 'east' || door.side === 'west') && Math.abs(fz - door.z) < 1.8 && distDoor < 6.0);
        if (alignedWithDoor || distApproach < 2.2) {
          // Once standing at the threshold, aim slightly inside the room so the bot steps cleanly through
          const inX = door.x + (b.x - door.x) * 0.25;
          const inZ = door.z + (b.z - door.z) * 0.25;
          return distDoor > 1.4 ? { x: door.x, z: door.z } : { x: inX, z: inZ };
        }
        goalX = door.approachX;
        goalZ = door.approachZ;
      }
    }
  }

  let nearestBlocking: ArenaBuilding | null = null;
  let nearestDist = Infinity;
  for (const b of buildings) {
    const inside =
      Math.abs(fx - b.x) < b.width * 0.48 && Math.abs(fz - b.z) < b.depth * 0.48;
    if (inside) {
      const goalOutside =
        Math.abs(goalX - b.x) > b.width * 0.5 || Math.abs(goalZ - b.z) > b.depth * 0.5;
      if (goalOutside && b.doorways.length > 0) {
        const exitDoor = [...b.doorways].sort(
          (a, c) => Math.hypot(a.approachX - goalX, a.approachZ - goalZ) - Math.hypot(c.approachX - goalX, c.approachZ - goalZ),
        )[0];
        const distToDoor = Math.hypot(exitDoor.x - fx, exitDoor.z - fz);
        return distToDoor > 1.8 ? { x: exitDoor.x, z: exitDoor.z } : { x: exitDoor.approachX, z: exitDoor.approachZ };
      }
      continue;
    }

    const pad = 1.1;
    const hit = segmentIntersectsRect(
      fx,
      fz,
      goalX,
      goalZ,
      b.x - b.width * 0.5 - pad,
      b.x + b.width * 0.5 + pad,
      b.z - b.depth * 0.5 - pad,
      b.z + b.depth * 0.5 + pad,
    );
    if (hit) {
      const d = Math.hypot(b.x - fx, b.z - fz);
      if (d < nearestDist) {
        nearestDist = d;
        nearestBlocking = b;
      }
    }
  }

  if (nearestBlocking) {
    const hw = nearestBlocking.width * 0.5 + 3.0;
    const hd = nearestBlocking.depth * 0.5 + 3.0;
    const corners = [
      { x: nearestBlocking.x - hw, z: nearestBlocking.z - hd },
      { x: nearestBlocking.x + hw, z: nearestBlocking.z - hd },
      { x: nearestBlocking.x - hw, z: nearestBlocking.z + hd },
      { x: nearestBlocking.x + hw, z: nearestBlocking.z + hd },
    ];
    let bestCorner = corners[0];
    let bestCost = Infinity;
    for (const c of corners) {
      const cost = Math.hypot(c.x - fx, c.z - fz) + Math.hypot(goalX - c.x, goalZ - c.z);
      if (cost < bestCost) {
        bestCost = cost;
        bestCorner = c;
      }
    }
    return bestCorner;
  }

  return { x: goalX, z: goalZ };
}

function segmentBoxEntryT(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
): number | null {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const checks: Array<[number, number]> = [
    [-dx, ax - minX],
    [dx, maxX - ax],
    [-dy, ay - minY],
    [dy, maxY - ay],
    [-dz, az - minZ],
    [dz, maxZ - az],
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-6) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return null;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return null;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1 ? t0 : null;
}

export interface BulletObstacleHit {
  t: number;
  x: number;
  y: number;
  z: number;
  kind: 'terrain' | 'building' | 'built_wall';
  wallIndex?: number;
}

export function traceBulletSegment(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  islandSeed: number,
  compact: boolean,
  buildings: ArenaBuilding[],
  builtWalls: Array<{
    x: number;
    y: number;
    z: number;
    width: number;
    height: number;
    depth: number;
    hp: number;
    shape?: string;
    yaw?: number;
  }> = [],
  options?: { terrainMargin?: number; includeFloorsAndStairs?: boolean; islandRadius?: number; biome?: MapBiome },
): BulletObstacleHit | null {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const segLen = Math.hypot(dx, dy, dz);
  if (segLen < 1e-4) return null;

  let bestT = Infinity;
  let bestKind: BulletObstacleHit['kind'] | null = null;
  let bestWallIndex: number | undefined;

  const minSegX = Math.min(ax, bx);
  const maxSegX = Math.max(ax, bx);
  const minSegZ = Math.min(az, bz);
  const maxSegZ = Math.max(az, bz);

  const recordHit = (t: number | null, kind: BulletObstacleHit['kind'], wallIndex?: number) => {
    if (t !== null && t < bestT) {
      bestT = t;
      bestKind = kind;
      bestWallIndex = wallIndex;
    }
  };

  const doorHeight = 3.25;
  const doorHalf = 2.6;
  for (const b of buildings) {
    const padX = b.width * 0.5 + 0.75;
    const padZ = b.depth * 0.5 + 0.75;
    if (maxSegX < b.x - padX || minSegX > b.x + padX || maxSegZ < b.z - padZ || minSegZ > b.z + padZ) {
      continue;
    }

    for (const w of b.walls) {
      recordHit(
        segmentBoxEntryT(ax, ay, az, bx, by, bz, w.minX, w.maxX, w.baseY, w.topY, w.minZ, w.maxZ),
        'building',
      );
    }

    recordHit(
      segmentBoxEntryT(
        ax,
        ay,
        az,
        bx,
        by,
        bz,
        b.x - b.width * 0.5 - 0.5,
        b.x + b.width * 0.5 + 0.5,
        b.baseY + b.height,
        b.baseY + b.height + 0.42,
        b.z - b.depth * 0.5 - 0.5,
        b.z + b.depth * 0.5 + 0.5,
      ),
      'building',
    );

    for (const door of b.doorways) {
      const ns = door.side === 'north' || door.side === 'south';
      const lintelHalfX = ns ? doorHalf + 0.2 : 0.34;
      const lintelHalfZ = ns ? 0.34 : doorHalf + 0.2;
      if (b.height > doorHeight) {
        recordHit(
          segmentBoxEntryT(
            ax,
            ay,
            az,
            bx,
            by,
            bz,
            door.x - lintelHalfX,
            door.x + lintelHalfX,
            b.baseY + doorHeight,
            b.baseY + b.height,
            door.z - lintelHalfZ,
            door.z + lintelHalfZ,
          ),
          'building',
        );
      }
      for (const off of [-doorHalf - 0.16, doorHalf + 0.16]) {
        const jx = ns ? door.x + off : door.x;
        const jz = ns ? door.z : door.z + off;
        recordHit(
          segmentBoxEntryT(
            ax,
            ay,
            az,
            bx,
            by,
            bz,
            jx - 0.18,
            jx + 0.18,
            b.baseY,
            b.baseY + doorHeight,
            jz - 0.36,
            jz + 0.36,
          ),
          'building',
        );
      }
    }
  }

  const includeAllPieces = options?.includeFloorsAndStairs ?? true;
  for (let i = 0; i < builtWalls.length; i++) {
    const bw = builtWalls[i];
    if (bw.hp <= 0) continue;
    const shape = bw.shape ?? 'wall';
    if (!includeAllPieces && (shape === 'stairs' || shape === 'floor')) continue;

    const yaw = bw.yaw ?? 0;
    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const dax = ax - bw.x;
    const daz = az - bw.z;
    const dbx = bx - bw.x;
    const dbz = bz - bw.z;
    const aRight = dax * cosY - daz * sinY;
    const aFwd = dax * sinY + daz * cosY;
    const bRight = dbx * cosY - dbz * sinY;
    const bFwd = dbx * sinY + dbz * cosY;

    if (shape === 'stairs') {
      const boxT = segmentBoxEntryT(
        aRight,
        ay,
        aFwd,
        bRight,
        by,
        bFwd,
        -bw.width * 0.5 - 0.08,
        bw.width * 0.5 + 0.08,
        bw.y - 0.15,
        bw.y + bw.height + 0.18,
        -bw.depth * 0.5 - 0.08,
        bw.depth * 0.5 + 0.08,
      );
      if (boxT !== null && boxT < bestT) {
        const steps = 10;
        const spanEnd = Math.min(1, bestT);
        for (let s = 0; s <= steps; s++) {
          const st = boxT + ((spanEnd - boxT) * s) / steps;
          const lr = aRight + (bRight - aRight) * st;
          const lf = aFwd + (bFwd - aFwd) * st;
          const ly = ay + dy * st;
          if (Math.abs(lr) <= bw.width * 0.5 + 0.08 && Math.abs(lf) <= bw.depth * 0.5 + 0.08) {
            const rampFrac = Math.max(0, Math.min(1, (lf + bw.depth * 0.5) / Math.max(0.2, bw.depth)));
            const rampTop = bw.y + rampFrac * bw.height;
            if (ly >= rampTop - 0.45 && ly <= rampTop + 0.18) {
              recordHit(st, 'built_wall', i);
              break;
            }
          }
        }
      }
      continue;
    }

    if (shape === 'cone') {
      const boxT = segmentBoxEntryT(
        aRight,
        ay,
        aFwd,
        bRight,
        by,
        bFwd,
        -bw.width * 0.5 - 0.08,
        bw.width * 0.5 + 0.08,
        bw.y,
        bw.y + bw.height + 0.15,
        -bw.depth * 0.5 - 0.08,
        bw.depth * 0.5 + 0.08,
      );
      if (boxT !== null && boxT < bestT) {
        const steps = 10;
        const spanEnd = Math.min(1, bestT);
        for (let s = 0; s <= steps; s++) {
          const st = boxT + ((spanEnd - boxT) * s) / steps;
          const lr = aRight + (bRight - aRight) * st;
          const lf = aFwd + (bFwd - aFwd) * st;
          const ly = ay + dy * st;
          const frac = Math.max(
            Math.abs(lr) / Math.max(0.2, bw.width * 0.5),
            Math.abs(lf) / Math.max(0.2, bw.depth * 0.5),
          );
          if (frac <= 1.04) {
            const coneTop = bw.y + Math.max(0, 1 - frac) * bw.height;
            if (ly >= bw.y && ly <= coneTop + 0.15) {
              recordHit(st, 'built_wall', i);
              break;
            }
          }
        }
      }
      continue;
    }

    const pad = shape === 'floor' ? 0.06 : 0.08;
    const hitT = segmentBoxEntryT(
      aRight,
      ay,
      aFwd,
      bRight,
      by,
      bFwd,
      -bw.width * 0.5 - pad,
      bw.width * 0.5 + pad,
      bw.y,
      bw.y + bw.height,
      -bw.depth * 0.5 - pad,
      bw.depth * 0.5 + pad,
    );
    recordHit(hitT, 'built_wall', i);
  }

  const terrainMargin = options?.terrainMargin ?? 0;
  const maxTerrainT = Math.min(1, bestT);
  const sampleDist = segLen * maxTerrainT;
  const steps = Math.max(2, Math.min(80, Math.ceil(sampleDist / 0.6)));
  for (let s = 1; s <= steps; s++) {
    const t = (maxTerrainT * s) / steps;
    const px = ax + dx * t;
    const py = ay + dy * t;
    const pz = az + dz * t;
    const th = getTerrainHeightAt(px, pz, islandSeed, compact, options?.islandRadius, options?.biome) + terrainMargin;
    if (py <= th) {
      recordHit(t, 'terrain');
      break;
    }
  }

  if (bestKind === null || !Number.isFinite(bestT)) return null;
  return {
    t: bestT,
    x: ax + dx * bestT,
    y: ay + dy * bestT,
    z: az + dz * bestT,
    kind: bestKind,
    wallIndex: bestWallIndex,
  };
}

export function hasLineOfSight(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  islandSeed: number,
  compact: boolean,
  buildings: ArenaBuilding[],
  builtWalls: Array<{
    x: number;
    y: number;
    z: number;
    width: number;
    height: number;
    depth: number;
    hp: number;
    shape?: string;
    yaw?: number;
  }> = [],
  islandRadius?: number,
  biome?: MapBiome,
): boolean {
  const startY = ay + 1.38;
  const endY = by + 1.22;
  const dist = Math.hypot(bx - ax, endY - startY, bz - az);
  if (dist < 1.2) return true;
  return (
    traceBulletSegment(ax, startY, az, bx, endY, bz, islandSeed, compact, buildings, builtWalls, {
      terrainMargin: 0.15,
      includeFloorsAndStairs: false,
      islandRadius,
      biome,
    }) === null
  );
}

export function shouldAiPrioritizeCombat(params: {
  enemyDist: number;
  hasLos: boolean;
  aggroTimer: number;
  totalAmmo: number;
  hasGun?: boolean;
  hpRatio: number;
}): boolean {
  if (params.hasGun === false) {
    // When unarmed with Pickaxe only, prioritize finding nearby gun loot unless nose-to-nose!
    return params.enemyDist <= 9.5;
  }
  if (params.enemyDist <= 15) return true;
  if (params.totalAmmo === 0 && params.enemyDist > 16) return false;
  if (params.aggroTimer > 0 || params.hasLos || params.enemyDist <= 42 || params.hpRatio < 0.92) {
    return true;
  }
  return false;
}

export interface AimAssistCandidate {
  id: string;
  callsign: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  team?: number;
}

export interface AimAssistLock {
  targetId: string;
  callsign: string;
  aimYaw: number;
  aimPitch: number;
  aimX: number;
  aimY: number;
  aimZ: number;
  distance: number;
}

export function findAimAssistTarget(params: {
  shooter: { id: string; x: number; y: number; z: number; team?: number };
  aimYaw: number;
  aimPitch?: number;
  maxRange: number;
  candidates: AimAssistCandidate[];
  islandSeed: number;
  compact: boolean;
  buildings: ArenaBuilding[];
  builtWalls?: Array<{
    x: number;
    y: number;
    z: number;
    width: number;
    height: number;
    depth: number;
    hp: number;
    shape?: string;
    yaw?: number;
  }>;
  coneRadians?: number;
}): AimAssistLock | null {
  const {
    shooter,
    aimYaw,
    aimPitch = 0,
    maxRange,
    candidates,
    islandSeed,
    compact,
    buildings,
    builtWalls = [],
    coneRadians = 0.28,
  } = params;

  let best: AimAssistLock | null = null;
  let bestScore = Infinity;
  const shooterEyeY = shooter.y + 1.38;

  for (const c of candidates) {
    if (c.id === shooter.id || c.hp <= 0) continue;
    if (shooter.team !== undefined && c.team !== undefined && shooter.team === c.team) continue;

    const dx = c.x - shooter.x;
    const dz = c.z - shooter.z;
    const targetY = c.y + 1.18;
    const dy = targetY - shooterEyeY;
    const horizDist = Math.hypot(dx, dz);
    const dist = Math.hypot(dx, dy, dz);
    if (dist < 0.6 || dist > maxRange) continue;

    const targetYaw = Math.atan2(dx, dz);
    const yawDiff = Math.abs(((targetYaw - aimYaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    const targetPitch = Math.atan2(dy, Math.max(0.5, horizDist));
    const pitchDiff = Math.abs(targetPitch - aimPitch);

    const maxYawCone = dist < 16 ? coneRadians * 1.38 : coneRadians;
    if (yawDiff > maxYawCone || pitchDiff > 0.45) continue;

    if (!hasLineOfSight(shooter.x, shooter.y, shooter.z, c.x, c.y, c.z, islandSeed, compact, buildings, builtWalls)) {
      continue;
    }

    const score = yawDiff + pitchDiff * 0.4 + (dist / Math.max(1, maxRange)) * 0.08;
    if (score < bestScore) {
      bestScore = score;
      best = {
        targetId: c.id,
        callsign: c.callsign,
        aimYaw: targetYaw,
        aimPitch: targetPitch,
        aimX: c.x,
        aimY: targetY,
        aimZ: c.z,
        distance: dist,
      };
    }
  }

  return best;
}

export interface AiShotSolution {
  aimYaw: number;
  aimPitch: number;
  spreadMultiplier: number;
  burstPauseSeconds: number;
  skill: number;
}

export function computeAiShotSolution(params: {
  shooterX: number;
  shooterY: number;
  shooterZ: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  targetVx?: number;
  targetVz?: number;
  islandSeed?: number;
  randYaw?: number;
  randPitch?: number;
  randPause?: number;
}): AiShotSolution {
  const {
    shooterX,
    shooterY,
    shooterZ,
    targetX,
    targetY,
    targetZ,
    targetVx = 0,
    targetVz = 0,
    islandSeed = 1,
    randYaw = Math.random(),
    randPitch = Math.random(),
    randPause = Math.random(),
  } = params;

  const dx = targetX - shooterX;
  const dz = targetZ - shooterZ;
  const horizDist = Math.max(0.5, Math.hypot(dx, dz));
  const dy = (targetY + 1.18) - (shooterY + 1.38);

  const baseYaw = Math.atan2(dx, dz);
  const basePitch = Math.atan2(dy, horizDist);

  const skill = Math.min(0.58, Math.max(0.22, 0.28 + (islandSeed % 5) * 0.045));
  const distFactor = 1 + Math.min(0.45, Math.max(0, horizDist - 12) * 0.015);
  const targetSpeed = Math.hypot(targetVx, targetVz);
  const strafeFactor = Math.min(1, targetSpeed / 9.5);
  const strafeError = strafeFactor * (1 - skill * 0.45) * 0.075;

  const maxYawErr = (0.135 - skill * 0.055) * distFactor + strafeError;
  const maxPitchErr = (0.078 - skill * 0.028) * (1 + strafeFactor * 0.35);

  const yawOffset = (randYaw * 2 - 1) * maxYawErr;
  const pitchOffset = (randPitch * 2 - 1) * maxPitchErr;

  return {
    aimYaw: baseYaw + yawOffset,
    aimPitch: Math.max(-0.48, Math.min(0.48, basePitch + pitchOffset)),
    spreadMultiplier: 2.1 - skill * 0.6,
    burstPauseSeconds: (0.72 - skill * 0.28) + randPause * 0.55,
    skill,
  };
}

export function encodeFightMeDna(profile: PlayerProfile): string {
  const payload = {
    id: profile.playerId,
    cs: profile.callsign,
    lv: calculateLevelFromXp(profile.xp).level,
    ld: sanitizeLoadout(profile.loadout),
    hr: {
      ag: Number(profile.heuristics.aggression.toFixed(2)),
      jr: Number(profile.heuristics.jumpRate.toFixed(2)),
      kr: Number(profile.heuristics.kickRatio.toFixed(2)),
      pr: Number(profile.heuristics.parryReflex.toFixed(2)),
      df: Number(profile.heuristics.dashFrequency.toFixed(2)),
    },
  };
  const json = JSON.stringify(payload);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(json, 'utf8').toString('base64url');
  }
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  bytes.forEach((b) => {
    bin += String.fromCharCode(b);
  });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export interface DecodedFightMeDna {
  playerId: string;
  callsign: string;
  accountLevel: number;
  loadout: FighterLoadout;
  heuristics: Partial<CombatHeuristics>;
}

export function decodeFightMeDna(dna: string): DecodedFightMeDna | null {
  try {
    let json = '';
    if (typeof Buffer !== 'undefined') {
      json = Buffer.from(dna, 'base64url').toString('utf8');
    } else {
      const b64 = dna.replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      json = new TextDecoder().decode(bytes);
    }
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed.cs !== 'string' || !parsed.ld) return null;
    return {
      playerId: String(parsed.id || 'challenger'),
      callsign: String(parsed.cs).slice(0, 18),
      accountLevel: Math.max(1, Number(parsed.lv) || 1),
      loadout: sanitizeLoadout(parsed.ld),
      heuristics: parsed.hr
        ? {
            aggression: Number(parsed.hr.ag) || 0.55,
            jumpRate: Number(parsed.hr.jr) || 0.35,
            kickRatio: Number(parsed.hr.kr) || 0.4,
            parryReflex: Number(parsed.hr.pr) || 0.3,
            dashFrequency: Number(parsed.hr.df) || 0.35,
          }
        : {},
    };
  } catch {
    return null;
  }
}

export function updateCombatHeuristics(
  current: CombatHeuristics,
  sample: {
    aggression: number;
    jumpRate: number;
    kickRatio: number;
    parryReflex: number;
    dashFrequency: number;
    won: boolean;
    limbKo: boolean;
    knockdown: boolean;
    rivalCallsign?: string;
  },
): CombatHeuristics {
  const alpha = 0.25;
  const blend = (prev: number, next: number) =>
    Number((prev * (1 - alpha) + Math.max(0, Math.min(1, next)) * alpha).toFixed(3));
  const matchesLogged = current.matchesLogged + 1;
  const limbKos = current.limbKos + (sample.limbKo ? 1 : 0);
  const knockdowns = current.knockdowns + (sample.knockdown ? 1 : 0);

  const revengeRivals = [...current.revengeRivals];
  if (!sample.won && sample.rivalCallsign && !revengeRivals.includes(sample.rivalCallsign)) {
    revengeRivals.unshift(sample.rivalCallsign);
    if (revengeRivals.length > 5) revengeRivals.pop();
  } else if (sample.won && sample.rivalCallsign) {
    const idx = revengeRivals.indexOf(sample.rivalCallsign);
    if (idx !== -1) revengeRivals.splice(idx, 1);
  }

  return {
    ...current,
    aggression: blend(current.aggression, sample.aggression),
    jumpRate: blend(current.jumpRate, sample.jumpRate),
    kickRatio: blend(current.kickRatio, sample.kickRatio),
    parryReflex: blend(current.parryReflex, sample.parryReflex),
    dashFrequency: blend(current.dashFrequency, sample.dashFrequency),
    matchesLogged,
    limbKos,
    knockdowns,
    scars: current.scars + (sample.won ? 0 : 1),
    revengeRivals,
  };
}

export function computeGiftCartTotal(items: GiftItem[]): number {
  return items.reduce((sum, item) => sum + Math.max(0, item.price), 0);
}

export function sanitizeMatchParticipants(
  participants: MatchParticipant[],
  localPlayerId?: string,
): MatchParticipant[] {
  const seenIds = new Set<string>();
  let localAssigned = false;
  let teamCounter = 2;
  const result: MatchParticipant[] = [];

  for (let i = 0; i < participants.length; i++) {
    const p = participants[i];
    if (!p || !p.id || seenIds.has(p.id)) continue;
    seenIds.add(p.id);

    const wantsLocal = localPlayerId ? p.id === localPlayerId : p.isLocalPlayer;
    const isLocalPlayer = wantsLocal && !localAssigned;
    if (isLocalPlayer) {
      localAssigned = true;
    }

    const team = isLocalPlayer
      ? 1
      : !wantsLocal && Number.isFinite(p.team) && p.team >= 1
      ? p.team
      : p.team >= 2
      ? p.team
      : teamCounter++;
    result.push({
      ...p,
      loadout: sanitizeLoadout(p.loadout),
      isLocalPlayer,
      team,
      spawnIndex: Number.isFinite(p.spawnIndex) ? p.spawnIndex : result.length,
    });
  }

  return result;
}

export function createRoyaleParticipants(params: {
  playerId: string;
  playerCallsign: string;
  playerLevel: number;
  playerLoadout: FighterLoadout;
  islandSeed: number;
  botCount: number;
  handlePool: ReadonlyArray<string>;
  seedOffset?: number;
  skinPool?: ReadonlyArray<SkinId>;
  pickaxePool?: ReadonlyArray<PickaxeId>;
  gliderPool?: ReadonlyArray<GliderId>;
  backGearPool?: ReadonlyArray<string>;
  teamMode?: TeamMode;
  fill?: boolean;
  partyMembers?: ReadonlyArray<MatchParticipant>;
}): MatchParticipant[] {
  const safeLoadout = sanitizeLoadout(params.playerLoadout);
  const usedNames = new Set<string>([params.playerCallsign.trim().toUpperCase()]);
  const count = Math.max(1, Math.floor(params.botCount));
  const poolLen = params.handlePool.length;
  const offset = Math.max(0, Math.floor(params.seedOffset ?? 0));
  const skinPool = params.skinPool?.length ? params.skinPool : undefined;
  const pickPool = params.pickaxePool?.length ? params.pickaxePool : undefined;
  const gliderPool = params.gliderPool?.length ? params.gliderPool : undefined;
  const backPool = params.backGearPool?.length ? params.backGearPool : undefined;
  const teamMode: TeamMode = params.teamMode ?? 'solo';
  const teamSize = getTeamSize(teamMode);
  const fill = params.fill !== false;

  const participants: MatchParticipant[] = [
    {
      id: params.playerId,
      callsign: params.playerCallsign,
      team: 1,
      isLocalPlayer: true,
      accountLevel: params.playerLevel,
      loadout: { ...safeLoadout },
      spawnIndex: 0,
    },
  ];

  // Add party teammates directly on Team 1
  let team1Count = 1;
  if (teamSize > 1 && params.partyMembers?.length) {
    for (const pm of params.partyMembers) {
      if (pm.id === params.playerId || team1Count >= teamSize) continue;
      usedNames.add(pm.callsign.trim().toUpperCase());
      participants.push({
        ...pm,
        team: 1,
        isLocalPlayer: false,
        loadout: sanitizeLoadout(pm.loadout),
        spawnIndex: participants.length,
      });
      team1Count += 1;
    }
  }

  const fillBotsNeeded = teamSize > 1 && fill ? Math.max(0, teamSize - team1Count) : 0;

  for (let i = 1; i <= count; i++) {
    let chosen = '';
    if (poolLen > 0) {
      const startIdx = (params.islandSeed + i * 7 + offset) % poolLen;
      for (let step = 0; step < poolLen; step++) {
        const candidate = params.handlePool[(startIdx + step) % poolLen];
        const key = candidate.trim().toUpperCase();
        if (key && !usedNames.has(key)) {
          chosen = candidate;
          usedNames.add(key);
          break;
        }
      }
    }
    if (!chosen) {
      let suffix = i;
      while (usedNames.has(`PLAYER_${suffix}`)) suffix += 1;
      chosen = `Player_${suffix}`;
      usedNames.add(chosen.toUpperCase());
    }

    const botLoadout: FighterLoadout = skinPool
      ? sanitizeLoadout({
          ...safeLoadout,
          skinId: skinPool[(i * 5 + params.islandSeed * 3 + offset) % skinPool.length],
          pickaxeId: pickPool
            ? pickPool[(i * 3 + params.islandSeed + offset) % pickPool.length]
            : safeLoadout.pickaxeId,
          gliderId: gliderPool
            ? gliderPool[(i * 2 + params.islandSeed + offset) % gliderPool.length]
            : safeLoadout.gliderId,
          backGearId: backPool
            ? backPool[(i * 3 + offset) % backPool.length]
            : safeLoadout.backGearId,
        })
      : { ...safeLoadout };

    const botTeam =
      i <= fillBotsNeeded
        ? 1
        : 2 + Math.floor((i - fillBotsNeeded - 1) / Math.max(1, teamSize));

    participants.push({
      id: `island_bot_${params.islandSeed}_${i}`,
      callsign: chosen,
      team: botTeam,
      isLocalPlayer: false,
      accountLevel: Math.max(1, params.playerLevel + ((i % 7) - 3)),
      loadout: botLoadout,
      spawnIndex: participants.length,
    });
  }

  return participants;
}

export function removeFriendRecord(friends: FriendRecord[], targetPlayerId: string): FriendRecord[] {
  return friends.filter((f) => f.playerId !== targetPlayerId);
}

export const BUILD_SHAPES_ORDER: readonly BuildShape[] = ['wall', 'floor', 'stairs', 'cone'];
export const BUILD_MATERIALS_ORDER: readonly MaterialType[] = ['wood', 'brick', 'metal'];

export function cycleBuildShape(current: BuildShape): BuildShape {
  const idx = BUILD_SHAPES_ORDER.indexOf(current);
  return BUILD_SHAPES_ORDER[(idx === -1 ? 0 : idx + 1) % BUILD_SHAPES_ORDER.length];
}

export function cycleBuildMaterialOrder(current: MaterialType): MaterialType {
  const idx = BUILD_MATERIALS_ORDER.indexOf(current);
  return BUILD_MATERIALS_ORDER[(idx === -1 ? 0 : idx + 1) % BUILD_MATERIALS_ORDER.length];
}

export function sanitizeChatText(raw: string, maxLength = 220): string {
  return String(raw ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function appendUniqueChatMessage(
  messages: ChatMessage[],
  incoming: ChatMessage,
  maxMessages = 80,
): ChatMessage[] {
  if (!incoming || !incoming.id || !incoming.text) return messages;
  if (messages.some((m) => m.id === incoming.id)) return messages;
  const next = [...messages, incoming];
  if (next.length > maxMessages) {
    return next.slice(next.length - maxMessages);
  }
  return next;
}

export type InventorySortMode = 'shotgun_first' | 'ar_first' | 'rarity';

const RARITY_SORT_RANK: Record<RarityTier, number> = {
  mythic: 6,
  legendary: 5,
  epic: 4,
  rare: 3,
  uncommon: 2,
  common: 1,
};

function getHotbarItemSortScore(item: HotbarItem, mode: InventorySortMode): number {
  if (item.kind === 'empty') return -1000;
  const rarityScore = (RARITY_SORT_RANK[item.rarity] ?? 1) * 10;
  if (mode === 'rarity') {
    const classTiebreak =
      item.kind === 'gun' ? 6 : item.kind === 'mobility' ? 4 : 2;
    return rarityScore + classTiebreak;
  }
  if (item.kind === 'gun') {
    const g = item.gunId;
    if (mode === 'shotgun_first') {
      if (g === 'foundry_shotgun') return 600 + rarityScore;
      if (g === 'viper_smg' || g === 'compact_smg') return 500 + rarityScore;
      if (g === 'pulse_carbine') return 400 + rarityScore;
      if (g === 'marksman_rifle' || g === 'apex_railgun') return 350 + rarityScore;
      return 300 + rarityScore;
    }
    // ar_first
    if (g === 'pulse_carbine') return 600 + rarityScore;
    if (g === 'foundry_shotgun') return 500 + rarityScore;
    if (g === 'viper_smg' || g === 'compact_smg') return 420 + rarityScore;
    if (g === 'marksman_rifle' || g === 'apex_railgun') return 360 + rarityScore;
    return 300 + rarityScore;
  }
  if (item.kind === 'mobility') {
    return (item.movementId === 'grappler' ? 220 : 200) + rarityScore;
  }
  if (item.kind === 'heal') {
    if (item.healId === 'chug_splash') return 180 + rarityScore;
    if (item.healId === 'mini_shield') return 170 + rarityScore;
    if (item.healId === 'big_shield') return 160 + rarityScore;
    if (item.healId === 'medkit') return 150 + rarityScore;
    return 140 + rarityScore;
  }
  return 100 + rarityScore;
}

/**
 * Pure inventory sorter: keeps Pickaxe locked at slot 0, sorts slots 1..5 by weapon-class preset or rarity,
 * and pushes empty slots cleanly to the end.
 */
export function sortHotbarItems(
  items: ReadonlyArray<HotbarItem>,
  mode: InventorySortMode = 'shotgun_first',
): HotbarItem[] {
  const bySlot = new Map<number, HotbarItem>();
  for (const it of items) bySlot.set(it.slot, it);
  const pickaxe: HotbarItem = bySlot.get(0) ?? {
    slot: 0,
    kind: 'pickaxe',
    name: 'Default Pickaxe',
    rarity: 'common',
  };
  const restSlots: HotbarSlot[] = [1, 2, 3, 4, 5];
  const rest: HotbarItem[] = restSlots.map(
    (s) =>
      bySlot.get(s) ?? {
        slot: s,
        kind: 'empty' as const,
        name: 'Empty',
        rarity: 'common' as const,
      },
  );
  const sorted = [...rest].sort((a, b) => getHotbarItemSortScore(b, mode) - getHotbarItemSortScore(a, mode));
  return [
    { ...pickaxe, slot: 0 },
    ...sorted.map((it, idx) => ({ ...it, slot: (idx + 1) as HotbarSlot })),
  ];
}
