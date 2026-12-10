export type BodyFrame = 'boy' | 'girl';

export type HazardType =
  | 'none'
  | 'steam_vents'
  | 'mag_walls'
  | 'neon_ice'
  | 'low_gravity'
  | 'laser_walls'
  | 'apex_shock';

export type RigModuleId =
  | 'scrap_striker'
  | 'foundry_juggernaut'
  | 'kinetic_acrobat'
  | 'counter_duelist'
  | 'furnace_berserker'
  | 'phantom_blink'
  | 'aegis_warden';

export type ArmorSetId =
  | 'unplated'
  | 'scrapyard_ironclad'
  | 'cobalt_ceramic'
  | 'valkyrie_titanium'
  | 'obsidian_carapace'
  | 'apex_sovereign';

export type RelicId =
  | 'none'
  | 'invisibility_cloak'
  | 'nano_self_repair'
  | 'titan_aegis'
  | 'hyper_overdrive'
  | 'chrono_phase_blink'
  | 'sovereign_lifesteal'
  | 'emerald_nova';

export type SkinId =
  | 'default'
  | 'cyber_kitsune'
  | 'royal_valkyrie'
  | 'shadow_shinobi'
  | 'solar_paladin'
  | 'crimson_oni'
  | 'astral_empress'
  | 'custom_studio';

export interface CustomSkinConfig {
  frontPattern: 'chevron' | 'ribbed' | 'hex' | 'split' | 'reactor';
  frontPrimary: string;
  frontSecondary: string;
  backMotif: 'spine' | 'wings' | 'crest' | 'thruster' | 'halo';
  backPrimary: string;
  backSecondary: string;
  headColor: string;
  eyeStyle: 'visor' | 'slit' | 'optic' | 'cyber' | 'royal';
  eyeColor: string;
  faceDetail: 'none' | 'scar' | 'tattoo' | 'mask_vent' | 'crown_mark';
}

export interface CombatHeuristics {
  aggression: number; // 0..1
  jumpRate: number; // 0..1
  kickRatio: number; // 0..1
  parryReflex: number; // 0..1
  dashFrequency: number; // 0..1
  matchesLogged: number;
  limbKos: number;
  knockdowns: number;
  cyberLimbTier: 0 | 1 | 2 | 3;
  scars: number;
  trophies: string[];
  revengeRivals: string[];
}

export interface FighterLoadout {
  frame: BodyFrame;
  rigId: RigModuleId;
  armorId: ArmorSetId;
  armorSkinId: string; // 'standard' or spray-painted emerald skin
  chassisColor: string;
  coreColor: string;
  headgearId: string;
  backGearId: string;
  emeraldBackGearId: string;
  auraId: string;
  skinId: SkinId;
  customSkin: CustomSkinConfig;
  relicId: RelicId;
  hairId: string;
  faceAccessoryId: string;
  petId: string;
  weaponTrailId: string;
  sliders: {
    centerOfGravity: number; // -1..1
    limbMass: number; // -1..1
    dashImpulse: number; // -1..1
  };
}

export interface PlayerProfile {
  playerId: string;
  friendCode: string;
  callsign: string;
  birthYear: number;
  onboarded: boolean;
  tutorialCompleted: boolean;
  safeCreds: number;
  pocketCreds: number;
  doubleDownStreak: number; // 0..3 -> 1x..8x
  emeralds: number;
  highestUnlockedStratum: number; // 1..50
  highestClearedStratum: number; // 0..50
  stratumWins: Record<number, number>; // wins on each stratum toward 3-win boss contract
  bossesDefeated: number[];
  spireRank: number; // 500 down to 1
  unlockedItems: string[];
  customSpectrumUnlocked: boolean;
  customSkinUnlocked: boolean;
  favoriteArenas: number[];
  friends: FriendRecord[];
  loadout: FighterLoadout;
  heuristics: CombatHeuristics;
}

export interface FriendRecord {
  playerId: string;
  friendCode: string;
  callsign: string;
  spireRank: number;
  stratum: number;
  loadout: FighterLoadout;
  online?: boolean;
}

export interface RigModuleDef {
  id: RigModuleId;
  name: string;
  price: number;
  role: string;
  hpBonus: number;
  speedMult: number;
  jumpMult: number;
  damageMult: number;
  parryWindowMult: number;
  dashCooldownMult: number;
  staminaRegenMult: number;
}

export interface ArmorSetDef {
  id: ArmorSetId;
  name: string;
  bonusHp: number;
  price: number;
  metalness: number;
  roughness: number;
  plateDensity: number;
  desc: string;
}

export interface TacticalRelicDef {
  id: RelicId;
  name: string;
  emeraldCost: number;
  summary: string;
  accent: string;
}

export interface CosmeticItemDef {
  id: string;
  name: string;
  category:
    | 'headgear'
    | 'backgear'
    | 'aura'
    | 'armor_skin'
    | 'hair'
    | 'face_accessory'
    | 'pet'
    | 'emerald_backgear'
    | 'weapon_trail';
  currency: 'creds' | 'emeralds';
  price: number;
  color?: string;
  secondaryColor?: string;
  desc: string;
}

export interface PremadeSkinDef {
  id: SkinId;
  name: string;
  price: number;
  primary: string;
  secondary: string;
  accent: string;
  eyeColor: string;
  desc: string;
}

export interface StratumDef {
  id: number;
  name: string;
  tierLabel: 'Lower' | 'High' | 'Summit';
  floors: number;
  bossName: string;
  bossCallsign: string;
  baseCreds: number;
  emeraldReward: number;
  hazard: HazardType;
  hazardLabel: string;
  ambientHex: string;
  accentHex: string;
  portalCount: number;
}

export interface ArenaPlatform {
  id: string;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  thickness: number;
  floorLevel: number;
  passThrough: boolean;
  isRamp?: boolean;
  rampAxis?: 'x' | 'z';
  rampSlope?: number;
}

export interface ArenaPortal {
  id: string;
  pairId: string;
  x: number;
  y: number;
  z: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  color: string;
}

export interface ArenaHazardZone {
  id: string;
  type: HazardType;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface ArenaLayout {
  stratumId: number;
  radius: number;
  floors: number;
  platforms: ArenaPlatform[];
  portals: ArenaPortal[];
  orbSpawns: Array<{ x: number; y: number; z: number }>;
  hazards: ArenaHazardZone[];
  spawnPoints: Array<{ x: number; y: number; z: number; yaw: number }>;
}

export interface GiftItem {
  itemId: string;
  name: string;
  category: string;
  price: number;
}

export interface GiftBundle {
  giftId: string;
  fromPlayerId: string;
  fromCallsign: string;
  toPlayerId: string;
  items: GiftItem[];
  totalCreds: number;
  createdAt: number;
}

export type MatchMode =
  | 'exhibition'
  | 'tutorial'
  | 'spire_duel'
  | 'spire_boss'
  | 'online_quick'
  | 'online_brawl'
  | 'friend_duel'
  | 'fight_me';

export interface MatchParticipant {
  id: string;
  callsign: string;
  team: number;
  isLocalPlayer: boolean;
  isBoss?: boolean;
  spireRank: number;
  loadout: FighterLoadout;
  heuristics?: Partial<CombatHeuristics>;
  spawnIndex: number;
}

export interface CombatSnapshot {
  phase: 'countdown' | 'active' | 'finished';
  countdownValue: number;
  timeRemaining: number;
  playerHp: number;
  playerMaxHp: number;
  playerStamina: number;
  playerArmorBroken: boolean;
  playerCombo: number;
  playerRelicUsed: boolean;
  playerRelicActiveLabel: string;
  rivalName: string;
  rivalRank: number;
  rivalHp: number;
  rivalMaxHp: number;
  rivalArmorBroken: boolean;
  rivalLoadout: FighterLoadout;
  aliveCount: number;
  totalFighters: number;
  kills: number;
  damageDealt: number;
  parriesLanded: number;
  winnerId: string | null;
  winnerCallsign: string | null;
  tutorialStep: number;
  tutorialPrompt: string;
  tutorialDone: boolean;
  bannerMessage: string | null;
}
