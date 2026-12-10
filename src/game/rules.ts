import {
  ARMOR_SETS,
  DEFAULT_LOADOUT,
  RIG_MODULES,
  STRATA,
} from './catalog';
import {
  ArenaHazardZone,
  ArenaLayout,
  ArenaPlatform,
  ArenaPortal,
  CombatHeuristics,
  FighterLoadout,
  GiftItem,
  PlayerProfile,
} from './types';

export const ARMOR_SHATTER_THRESHOLD = 0.35;

export function calculateDoubleDownMultiplier(streak: number): number {
  const clamped = Math.max(0, Math.min(3, Math.floor(streak)));
  return Math.pow(2, clamped); // 1x, 2x, 4x, 8x
}

export function calculateBossEmeraldReward(stratumId: number): number {
  const clamped = Math.max(1, Math.min(50, Math.floor(stratumId)));
  return 25 + clamped * 15 + (clamped === 50 ? 60 : 0);
}

export function calculateSpireRank(highestClearedStratum: number): number {
  const cleared = Math.max(0, Math.min(50, Math.floor(highestClearedStratum)));
  if (cleared >= 50) return 1;
  return Math.max(2, 500 - cleared * 10);
}

export interface ComputedFighterStats {
  maxHp: number;
  baseHp: number;
  armorHp: number;
  speed: number;
  jumpForce: number;
  lightDamage: number;
  heavyDamage: number;
  parryWindow: number;
  dashCooldown: number;
  dashImpulse: number;
  staminaRegen: number;
  knockbackResist: number;
}

export function computeFighterStats(loadout: FighterLoadout): ComputedFighterStats {
  const rig = RIG_MODULES.find((r) => r.id === loadout.rigId) ?? RIG_MODULES[0];
  const armor = ARMOR_SETS.find((a) => a.id === loadout.armorId) ?? ARMOR_SETS[0];

  const cog = Math.max(-1, Math.min(1, loadout.sliders?.centerOfGravity ?? 0));
  const mass = Math.max(-1, Math.min(1, loadout.sliders?.limbMass ?? 0));
  const dashSlider = Math.max(-1, Math.min(1, loadout.sliders?.dashImpulse ?? 0));

  const baseHp = 100 + rig.hpBonus;
  const armorHp = armor.bonusHp;
  const maxHp = Math.max(70, baseHp + armorHp);

  const speed = 8.6 * rig.speedMult * (1 - mass * 0.06);
  const jumpForce = 12.6 * rig.jumpMult * (1 - cog * 0.06);
  const lightDamage = Math.round(12 * rig.damageMult * (1 + mass * 0.09));
  const heavyDamage = Math.round(23 * rig.damageMult * (1 + mass * 0.12));
  const parryWindow = 0.42 * rig.parryWindowMult;
  const dashCooldown = 1.25 * rig.dashCooldownMult * (1 + dashSlider * 0.12);
  const dashImpulse = 17.5 * (1 + dashSlider * 0.18);
  const staminaRegen = 22 * rig.staminaRegenMult;
  const knockbackResist = 1 + armor.plateDensity * 0.35 + Math.max(0, cog) * 0.15;

  return {
    maxHp,
    baseHp,
    armorHp,
    speed,
    jumpForce,
    lightDamage,
    heavyDamage,
    parryWindow,
    dashCooldown,
    dashImpulse,
    staminaRegen,
    knockbackResist,
  };
}

export function isArmorShattered(hp: number, maxHp: number, armorHp: number): boolean {
  if (armorHp <= 0 || maxHp <= 0) return false;
  return hp / maxHp < ARMOR_SHATTER_THRESHOLD;
}

export function encodeFightMeDna(profile: PlayerProfile): string {
  const payload = {
    id: profile.playerId,
    cs: profile.callsign,
    rk: profile.spireRank,
    st: profile.highestUnlockedStratum,
    ld: profile.loadout,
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
  spireRank: number;
  stratum: number;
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
      spireRank: Number(parsed.rk) || 250,
      stratum: Number(parsed.st) || 1,
      loadout: { ...DEFAULT_LOADOUT, ...parsed.ld },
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
  const cyberLimbTier: 0 | 1 | 2 | 3 =
    limbKos >= 12 ? 3 : limbKos >= 6 ? 2 : limbKos >= 2 ? 1 : current.cyberLimbTier;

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
    cyberLimbTier,
    scars: current.scars + (sample.won ? 0 : 1),
    revengeRivals,
  };
}

export function computeGiftCartTotal(items: GiftItem[]): number {
  return items.reduce((sum, item) => sum + Math.max(0, item.price), 0);
}

/**
 * Generates a huge multi-tier 3D Cyber-Forge Spire Arena (~110m diameter)
 * scaling vertical floors (2..8), catwalk bastions, 4-portal warp networks,
 * repair orb pedestals, and stratum hazards.
 */
export function generateArenaLayout(stratumId: number): ArenaLayout {
  const stratum = STRATA.find((s) => s.id === stratumId) ?? STRATA[0];
  const radius = 52; // 104m playable crucible + outer abyssal vista
  const floors = stratum.floors;
  const platforms: ArenaPlatform[] = [];

  // Central Grand Crucible floor + 4 cardinal forging bastions + catwalk tiers
  platforms.push({
    id: 'main_crucible',
    x: 0,
    y: 0,
    z: 0,
    width: 68,
    depth: 68,
    thickness: 1.5,
    floorLevel: 1,
    passThrough: false,
  });

  // 4 Outer Quadrant Bastions connected by wide steel bridges (huge sprawling map)
  const bastionOffsets = [
    { id: 'bastion_north', x: 0, z: -42, w: 28, d: 20 },
    { id: 'bastion_south', x: 0, z: 42, w: 28, d: 20 },
    { id: 'bastion_east', x: 42, z: 0, w: 20, d: 28 },
    { id: 'bastion_west', x: -42, z: 0, w: 20, d: 28 },
  ];
  for (const b of bastionOffsets) {
    platforms.push({
      id: b.id,
      x: b.x,
      y: 0,
      z: b.z,
      width: b.w,
      depth: b.d,
      thickness: 1.5,
      floorLevel: 1,
      passThrough: false,
    });
  }

  // Elevated catwalk floors (floor 2 up to `floors`, 3.6m per floor)
  for (let f = 2; f <= floors; f++) {
    const y = (f - 1) * 3.6;
    const ringDist = Math.max(12, 26 - f * 2.1);
    const platWidth = Math.max(9, 15 - f * 0.7);
    const angleOffset = (f % 2) * (Math.PI / 4) + (stratumId % 3) * 0.15;

    for (let k = 0; k < 4; k++) {
      const a = angleOffset + (k * Math.PI) / 2;
      platforms.push({
        id: `catwalk_f${f}_${k}`,
        x: Math.round(Math.cos(a) * ringDist * 10) / 10,
        y,
        z: Math.round(Math.sin(a) * ringDist * 10) / 10,
        width: platWidth,
        depth: platWidth * 0.78,
        thickness: 0.45,
        floorLevel: f,
        passThrough: true,
      });
    }

    // Add central bridge overpass on even higher floors
    if (f >= 3 && f % 2 === 1) {
      platforms.push({
        id: `apex_deck_f${f}`,
        x: 0,
        y,
        z: 0,
        width: 14,
        depth: 14,
        thickness: 0.5,
        floorLevel: f,
        passThrough: true,
      });
    }
  }

  // Paired glowing Warp Portals (2 or 4 portals across distant quadrants + upper floors)
  const topY = Math.max(3.6, (Math.min(floors, 4) - 1) * 3.6);
  const portals: ArenaPortal[] = [
    {
      id: 'portal_west',
      pairId: 'alpha',
      x: -40,
      y: 0,
      z: 0,
      targetX: 36,
      targetY: 0,
      targetZ: 0,
      color: '#38BDF8',
    },
    {
      id: 'portal_east',
      pairId: 'alpha',
      x: 40,
      y: 0,
      z: 0,
      targetX: -36,
      targetY: 0,
      targetZ: 0,
      color: '#38BDF8',
    },
  ];
  if (stratum.portalCount >= 4 || floors >= 3) {
    portals.push(
      {
        id: 'portal_north',
        pairId: 'beta',
        x: 0,
        y: 0,
        z: -40,
        targetX: 0,
        targetY: topY + 0.5,
        targetZ: 14,
        color: '#F59E0B',
      },
      {
        id: 'portal_south_high',
        pairId: 'beta',
        x: 0,
        y: topY,
        z: 16,
        targetX: 0,
        targetY: 0.5,
        targetZ: -35,
        color: '#F59E0B',
      },
    );
  }

  // Repair Orb pedestals (+22 HP periodic spawns)
  const orbSpawns = [
    { x: 0, y: floors >= 3 ? 7.2 : 3.6, z: 0 },
    { x: -24, y: 0, z: -24 },
    { x: 24, y: 0, z: 24 },
    { x: 0, y: 0, z: 42 },
  ];

  // Stratum Hazards
  const hazards: ArenaHazardZone[] = [];
  if (stratum.hazard !== 'none') {
    const hazardCoords = [
      { x: -16, z: 16 },
      { x: 16, z: -16 },
      { x: 18, z: 18 },
      { x: -18, z: -18 },
    ];
    hazardCoords.forEach((hc, i) => {
      hazards.push({
        id: `hz_${i}`,
        type: stratum.hazard,
        x: hc.x,
        y: 0,
        z: hc.z,
        radius: 3.4,
      });
    });
  }

  // 6 well-spaced spawn points on open ground facing center (never inside walls)
  const spawnPoints = [
    { x: -14, y: 0, z: 10, yaw: Math.atan2(14, -10) },
    { x: 14, y: 0, z: -10, yaw: Math.atan2(-14, 10) },
    { x: -26, y: 0, z: -18, yaw: Math.atan2(26, 18) },
    { x: 26, y: 0, z: 18, yaw: Math.atan2(-26, -18) },
    { x: 0, y: 0, z: 36, yaw: Math.PI },
    { x: 0, y: 0, z: -36, yaw: 0 },
  ];

  return {
    stratumId,
    radius,
    floors,
    platforms,
    portals,
    orbSpawns,
    hazards,
    spawnPoints,
  };
}
