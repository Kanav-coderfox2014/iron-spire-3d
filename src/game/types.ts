export type RarityTier = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic';
export type MaterialType = 'wood' | 'brick' | 'metal';
export type BuildShape = 'wall' | 'floor' | 'stairs' | 'cone';
export type LootPickupMode = 'manual' | 'auto';
export type SkyPhase = 'bus' | 'skydive' | 'glider' | 'ground';
export type LobbyPlayMode = 'battle_royale' | 'zero_build' | 'reload' | 'tutorial';

export type GunId =
  | 'rust_pistol'
  | 'viper_smg'
  | 'compact_smg'
  | 'foundry_shotgun'
  | 'pulse_carbine'
  | 'marksman_rifle'
  | 'apex_railgun';

export type MovementItemId = 'grappler' | 'bunker';
export type HealItemId = 'mini_shield' | 'big_shield' | 'bandage' | 'medkit' | 'chug_splash' | 'heal_rock';
export type HotbarSlot = 0 | 1 | 2 | 3 | 4 | 5;

export type SkinId =
  | 'jonesy_default'
  | 'blue_squire'
  | 'brite_bomber'
  | 'drift'
  | 'raven'
  | 'peely'
  | 'midas'
  | 'black_knight'
  | 'omega'
  | 'galaxy'
  | 'crimson_vanguard'
  | 'paragon_cape'
  | 'azure_mystic'
  | 'stw_commando'
  | 'citadel_warden'
  | 'constructor_penny'
  | 'shop_renegade'
  | 'shop_aura'
  | 'shop_crystal'
  | 'shop_sparkplug'
  | 'shop_siren'
  | 'shop_ruby'
  | 'shop_fishstick'
  | 'shop_meowscles'
  | 'shop_bushranger'
  | 'shop_skull_trooper'
  | 'shop_ghoul_trooper'
  | 'shop_catalyst'
  | 'shop_red_knight'
  | 'shop_cuddle_team'
  | 'shop_raptor'
  | 'shop_ice_king'
  | 'shop_dark_bomber'
  | 'shop_slurp_leviathan'
  // New Battle Pass Exclusive Skins (unique across all 3 monthly rotations = 36 skins total!)
  | 'bp_frost_valkyrie'
  | 'bp_aurora_fox'
  | 'bp_polar_knight'
  | 'bp_ember_ronin'
  | 'bp_cyber_reaper'
  | 'bp_neon_lynx'
  | 'bp_jade_monk'
  | 'bp_solar_titan'
  | 'bp_void_stalker'
  | 'bp_thunder_wolf'
  | 'bp_coral_captain'
  | 'bp_chrome_vanguard'
  | 'bp_magma_lord'
  | 'bp_starlight_sage'
  | 'bp_phantom_ace'
  | 'bp_sakura_ninja'
  | 'bp_prism_diver'
  | 'bp_obsidian_king'
  | 'bp_lunar_oracle'
  | 'bp_tempest_rider'
  | 'bp_hyper_dj'
  // Extra New Shop Exclusive Skins
  | 'shop_arctic_assassin'
  | 'shop_neon_brawler'
  | 'shop_disco_diva'
  | 'shop_samurai_jackal'
  | 'shop_banana_split'
  | 'shop_midnight_ops'
  // Mega Shop Wave (distinct male & female silhouettes, bundles & featured heroes)
  | 'shop_yule_trooper'
  | 'shop_beef_boss'
  | 'shop_dread_fate'
  | 'shop_bunny_brawler'
  | 'shop_beach_bomber'
  | 'shop_calamity'
  | 'shop_nova_astro'
  | 'shop_blackheart'
  | 'shop_magnus_viking'
  | 'shop_golden_lynx'
  | 'shop_street_skater'
  | 'shop_sakura_queen'
  // Sweaty Skins Pack (competitive favorites!)
  | 'sweat_joltara'
  | 'sweat_backlash'
  | 'sweat_surf_witch'
  | 'sweat_focus'
  | 'sweat_mogul_master'
  | 'sweat_par_patroller'
  | 'sweat_zadie'
  | 'sweat_dynamo'
  | 'sweat_shadow_midas'
  | 'sweat_travis_ace';

export type PickaxeId =
  | 'px_default'
  | 'px_rainbow_smash'
  | 'px_slurp_axe'
  | 'px_gold_crow'
  | 'px_rift_edge'
  | 'px_tech_hammer'
  | 'px_ninja_katana'
  | 'px_star_wand'
  | 'px_candy_axe'
  | 'px_lev_axe'
  | 'px_minty_axe'
  | 'px_harley_hitter'
  | 'px_ice_breaker'
  | 'px_aurora_glaive'
  | 'px_lunar_scythe'
  | 'px_solar_halberd'
  | 'px_branch_basher'
  | 'px_patty_whacker'
  | 'px_crimson_scythe'
  | 'px_cyber_blade';

export type GliderId =
  | 'gl_blue_cruiser'
  | 'gl_victory_umbrella'
  | 'gl_cyber_wing'
  | 'gl_gold_sovereign'
  | 'gl_comet_rider'
  | 'gl_crimson_jet'
  | 'gl_citadel_sail'
  | 'gl_frost_wing'
  | 'gl_coral_cruiser'
  | 'gl_neon_manta'
  | 'gl_slurp_blimp'
  | 'gl_shadow_dragon'
  | 'gl_sakura_petal'
  | 'gl_aurora_phoenix'
  | 'gl_solar_jet'
  | 'gl_lunar_kite'
  | 'gl_magma_wing'
  | 'gl_disco_cloud'
  | 'gl_void_glider'
  | 'gl_flying_saucer'
  | 'gl_star_cruiser'
  | 'gl_crystal_wings';

export type EmoteId =
  | 'em_boogie'
  | 'em_floss'
  | 'em_takel'
  | 'em_salute'
  | 'em_hero_pose'
  | 'em_blade_stance'
  | 'em_griddy'
  | 'em_renegade'
  | 'em_orange_justice'
  | 'em_slurp_toast'
  | 'em_victory_wave'
  | 'em_disco_fever'
  | 'em_new_year_cheers'
  | 'em_snow_angel'
  | 'em_moonwalk'
  | 'em_air_guitar'
  | 'em_trophy_lift'
  | 'em_ninja_flip'
  | 'em_hype_dance'
  | 'em_party_popper'
  | 'em_laser_pointer';

export interface CombatHeuristics {
  aggression: number;
  jumpRate: number;
  kickRatio: number;
  parryReflex: number;
  dashFrequency: number;
  matchesLogged: number;
  limbKos: number;
  knockdowns: number;
  scars: number;
  trophies: string[];
  revengeRivals: string[];
}

export interface FighterLoadout {
  skinId: SkinId;
  pickaxeId: PickaxeId;
  gliderId: GliderId;
  backGearId: string;
  auraId: string;
  kicksId?: string;
  cocktailId?: string;
  loadingScreenId?: string;
  emoteId: EmoteId;
}

export interface GunDef {
  id: GunId;
  name: string;
  tier: number;
  defaultRarity: RarityTier;
  damage: number;
  pellets: number;
  fireRate: number;
  magSize: number;
  startingReserve: number;
  reloadSeconds: number;
  range: number;
  spread: number;
  projectileSpeed: number;
  color: string;
  desc: string;
}

export interface HotbarItem {
  slot: HotbarSlot;
  kind: 'pickaxe' | 'gun' | 'heal' | 'mobility' | 'empty';
  name: string;
  rarity: RarityTier;
  gunId?: GunId;
  healId?: HealItemId;
  movementId?: MovementItemId;
  magAmmo?: number;
  magCapacity?: number;
  reserveAmmo?: number;
  count?: number;
}

export interface PlayerProfile {
  playerId: string;
  friendCode: string;
  callsign: string;
  onboarded: boolean;
  tutorialCompleted: boolean;
  vbucks: number;
  goldBars: number;
  xp: number;
  victoryCrowns: number;
  wins: number;
  elims: number;
  unlockedItems: string[];
  claimedPassTiers: number[];
  claimedPassKeys?: string[];
  ownedPassSeasons?: string[];
  lastSeasonId?: string;
  friends: FriendRecord[];
  lootPickupMode: LootPickupMode;
  dailyProgress: {
    chests: number;
    harvest: number;
    elims: number;
  };
  loadout: FighterLoadout;
  heuristics: CombatHeuristics;
}

export interface FriendRecord {
  playerId: string;
  friendCode: string;
  callsign: string;
  accountLevel: number;
  loadout: FighterLoadout;
  online?: boolean;
}

export type SkinBodyType = 'male' | 'female';
export type SkinHairStyle =
  | 'short_swept'
  | 'ponytail'
  | 'twin_tails'
  | 'bob'
  | 'long_waves'
  | 'braids'
  | 'spiky'
  | 'afro'
  | 'mohawk'
  | 'slick_back'
  | 'bun'
  | 'buzz'
  | 'none';
export type SkinHeadwear =
  | 'none'
  | 'cap'
  | 'helmet_knight'
  | 'helmet_mech'
  | 'fox_mask'
  | 'hood'
  | 'crown'
  | 'cat_ears'
  | 'bear_ears'
  | 'bandana'
  | 'goggles'
  | 'aviator'
  | 'beanie'
  | 'halo'
  | 'valkyrie'
  | 'horns'
  | 'headphones'
  | 'samurai_crest'
  | 'ski_mask'
  | 'bone_mask'
  | 'fish_head'
  | 'banana';
export type SkinFaceAccessory =
  | 'none'
  | 'shades'
  | 'glasses'
  | 'eyepatch'
  | 'visor'
  | 'scar'
  | 'forehead_gem'
  | 'paint'
  | 'beard';
export type SkinOutfitStyle =
  | 'tactical'
  | 'suit'
  | 'armor'
  | 'hoodie'
  | 'bomber'
  | 'coat'
  | 'dress_skirt'
  | 'tank_cargo'
  | 'mascot'
  | 'ninja'
  | 'cape_hero';

export interface WholeSkinDef {
  id: SkinId;
  name: string;
  rarity: RarityTier;
  vbucksPrice: number;
  passTier?: number;
  primary: string;
  secondary: string;
  accent: string;
  skinTone: string;
  hairColor: string;
  eyeColor: string;
  desc: string;
  bodyType?: SkinBodyType;
  hairStyle?: SkinHairStyle;
  headwear?: SkinHeadwear;
  accessory?: SkinFaceAccessory;
  outfitStyle?: SkinOutfitStyle;
  sweaty?: boolean;
}

export interface ShopBundleItem {
  kind: 'skin' | 'pickaxe' | 'glider' | 'backgear' | 'kicks' | 'aura' | 'cocktail' | 'emote' | 'loading_screen';
  itemId: string;
}

export interface ShopBundleDef {
  id: string;
  name: string;
  tag: string;
  rarity: RarityTier;
  priceVbucks: number;
  originalPrice: number;
  accentColor: string;
  secondaryColor: string;
  desc: string;
  items: ShopBundleItem[];
}

export interface BattlePassTierDef {
  tier: number;
  page: number;
  requiredLevel: number;
  rewardType:
    | 'skin'
    | 'pickaxe'
    | 'glider'
    | 'backgear'
    | 'emote'
    | 'kicks'
    | 'cocktail'
    | 'loading_screen'
    | 'vbucks';
  itemId: string;
  name: string;
  rarity: RarityTier;
  vbucksAmount?: number;
  previewColor: string;
  accentColor: string;
  desc: string;
}

export interface MonthlyBattlePassSeason {
  seasonId: string;
  monthLabel: string;
  title: string;
  subtitle: string;
  themeColor: string;
  accentColor: string;
  priceVbucks: number;
  totalVbucksReward: number;
  daysRemaining: number;
  tiers: BattlePassTierDef[];
}

export interface CosmeticItemDef {
  id: string;
  name: string;
  category: 'backgear' | 'aura' | 'kicks' | 'cocktail' | 'loading_screen';
  vbucksPrice: number;
  rarity: RarityTier;
  color: string;
  secondaryColor?: string;
  desc: string;
}

export interface PickaxeDef {
  id: PickaxeId;
  name: string;
  rarity: RarityTier;
  vbucksPrice: number;
  headColor: string;
  accentColor: string;
  desc: string;
}

export interface GliderDef {
  id: GliderId;
  name: string;
  rarity: RarityTier;
  vbucksPrice: number;
  wingColor: string;
  trimColor: string;
  desc: string;
}

export interface IslandPoiDef {
  id: string;
  name: string;
  x: number;
  z: number;
  biome: 'city' | 'meadow' | 'lake' | 'desert' | 'sakura';
  color: string;
}

export interface WallSegmentAABB {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  baseY: number;
  topY: number;
}

export interface BuildingDoorway {
  side: 'north' | 'south' | 'east' | 'west';
  x: number;
  z: number;
  approachX: number;
  approachZ: number;
}

export interface ArenaBuilding {
  id: string;
  name: string;
  x: number;
  z: number;
  baseY: number;
  width: number;
  depth: number;
  height: number;
  floors?: number;
  roofColor?: string;
  wallColor?: string;
  doorSide: 'north' | 'south' | 'east' | 'west';
  doorways: BuildingDoorway[];
  accentColor: string;
  walls: WallSegmentAABB[];
}

export interface TerrainMountain {
  id: string;
  x: number;
  z: number;
  radius: number;
  height: number;
}

export type LootKind =
  | 'gun'
  | 'ammo'
  | 'grappler'
  | 'bunker'
  | 'mini_shield'
  | 'big_shield'
  | 'bandage'
  | 'medkit'
  | 'chug_splash'
  | 'heal_rock'
  | 'build_pack';

export interface LootSpawn {
  id: string;
  kind: LootKind;
  gunId?: GunId;
  rarity?: RarityTier;
  amount: number;
  x: number;
  y: number;
  z: number;
  buildingId?: string;
}

export interface ChestSpawn {
  id: string;
  x: number;
  y: number;
  z: number;
  rare: boolean;
  buildingId?: string;
}

export interface HarvestNode {
  id: string;
  kind: 'tree' | 'rock' | 'crate';
  material: MaterialType;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  yieldPerHit: number;
}

export interface BuiltWallSegment {
  id: string;
  ownerId: string;
  x: number;
  y: number;
  z: number;
  width: number;
  height: number;
  depth: number;
  hp: number;
  maxHp: number;
  kind: 'build' | 'bunker';
  shape?: BuildShape;
  material?: MaterialType;
  yaw?: number;
  gridKey?: string;
}

export type MapBiome = 'emerald' | 'desert' | 'neon';

export interface BushSpot {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
}

export interface ArenaLayout {
  islandSeed: number;
  compact: boolean;
  biome: MapBiome;
  radius: number;
  laserStartRadius: number;
  laserMinRadius: number;
  laserShrinkPerSec: number;
  laserCenterX: number;
  laserCenterZ: number;
  buildings: ArenaBuilding[];
  mountains: TerrainMountain[];
  lootSpawns: LootSpawn[];
  chests: ChestSpawn[];
  harvestNodes: HarvestNode[];
  bushes?: BushSpot[];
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
  totalVbucks: number;
  createdAt: number;
}

export type MatchMode =
  | 'exhibition'
  | 'tutorial'
  | 'battle_royale'
  | 'zero_build'
  | 'reload'
  | 'friend_duel'
  | 'fight_me';

export interface MatchParticipant {
  id: string;
  callsign: string;
  team: number;
  isLocalPlayer: boolean;
  accountLevel: number;
  loadout: FighterLoadout;
  heuristics?: Partial<CombatHeuristics>;
  spawnIndex: number;
}

export interface NametagProjection {
  id: string;
  callsign: string;
  xPct: number;
  yPct: number;
  inFront: boolean;
  onScreen: boolean;
  distance: number;
  hpPct: number;
  shieldPct: number;
  gunName: string;
  isTeammate?: boolean;
}

export interface MapPinSnapshot {
  x: number;
  z: number;
  xPct: number;
  yPct: number;
  onScreen: boolean;
  distance: number;
}

export interface RebootVanMarker {
  id: string;
  x: number;
  z: number;
  xPct: number;
  yPct: number;
  onScreen: boolean;
  distance: number;
  urgent: boolean;
}

export interface FloatingDamageEvent {
  id: number;
  xPct: number;
  yPct: number;
  amount: number;
  isCrit: boolean;
  isShield: boolean;
  age: number;
}

export interface KillFeedEntry {
  id: string;
  killer: string;
  victim: string;
  weapon: string;
  rarity: RarityTier;
  distance: number;
}

export interface MinimapFighterBlip {
  id: string;
  x: number;
  z: number;
  isEnemy: boolean;
}

export interface FootstepIndicator {
  id: string;
  angleDeg: number;
  distance: number;
  intensity: number;
}

export type AdsZoomClass = 'sniper' | 'rifle' | 'shotgun' | null;

export interface CombatSnapshot {
  phase: 'countdown' | 'active' | 'finished';
  countdownValue: number;
  skyPhase: SkyPhase;
  altitude: number;
  busProgress: number;
  playerHp: number;
  playerMaxHp: number;
  playerShield: number;
  playerMaxShield: number;
  playerStamina: number;
  playerSprinting: boolean;
  playerSliding: boolean;
  playerCombo: number;
  buildMode: boolean;
  zeroBuildMode: boolean;
  reloadMode: boolean;
  reloadRebootsActive: boolean;
  reloadRebootsRemaining: number;
  rebootTimer: number;
  activeSlot: HotbarSlot;
  hotbar: HotbarItem[];
  slot1: {
    gunId: GunId | null;
    gunName: string;
    rarity: RarityTier;
    magAmmo: number;
    magCapacity: number;
    reserveAmmo: number;
    reloading: boolean;
    reloadProgress: number;
  };
  slot2: {
    itemId: MovementItemId;
    label: string;
    charges: number;
    maxCharges: number;
    activePulling: boolean;
    pullSecondsLeft: number;
  };
  slot3: {
    activeHeal: HealItemId;
    miniShields: number;
    bigShields: number;
    bandages: number;
    medkits: number;
    chugSplashes: number;
    healRocks: number;
    healing: boolean;
    healProgress: number;
    healLabel: string;
  };
  materials: {
    wood: number;
    brick: number;
    metal: number;
  };
  activeMaterial: MaterialType;
  buildShape: BuildShape;
  lootPickupMode: LootPickupMode;
  stormPhase: number;
  stormPhaseSecondsLeft: number;
  laserRadius: number;
  laserMaxRadius: number;
  laserShrinkRate: number;
  stormCenterX: number;
  stormCenterZ: number;
  distanceFromCenter: number;
  outsideLaser: boolean;
  nearbyInteractPrompt: string | null;
  nearbyLootLabel: string | null;
  nearbyLootPrompt: string | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  islandRadius: number;
  minimapRivals: MinimapFighterBlip[];
  rivalName: string;
  rivalLevel: number;
  rivalHp: number;
  rivalMaxHp: number;
  rivalShield: number;
  rivalLoadout: FighterLoadout;
  rivalDistance: number;
  aimLockedTarget: string | null;
  opponentTags: NametagProjection[];
  floatingDamage: FloatingDamageEvent[];
  killFeed: KillFeedEntry[];
  aliveCount: number;
  totalFighters: number;
  kills: number;
  xpEarned: number;
  goldEarned: number;
  crownsHeld: number;
  damageDealt: number;
  winnerId: string | null;
  winnerCallsign: string | null;
  tutorialStep: number;
  tutorialPrompt: string;
  tutorialDone: boolean;
  bannerMessage: string | null;
  adsActive?: boolean;
  adsZoomClass?: AdsZoomClass;
  buildLimitWarning?: string | null;
  footsteps?: FootstepIndicator[];
  thankedBusDriver?: boolean;
  questsProgress?: {
    chests: number;
    harvest: number;
    elims: number;
  };
  teamMode?: TeamMode;
  dbno?: boolean;
  dbnoBleedSeconds?: number;
  reviveProgress?: number;
  revivingTeammateName?: string | null;
  teammates?: TeammateHudInfo[];
  spectating?: SpectatingState | null;
  killerId?: string | null;
  killerCallsign?: string | null;
  mapPin?: MapPinSnapshot | null;
  rebootVans?: ReadonlyArray<{ x: number; z: number }>;
  rebootVanMarkers?: RebootVanMarker[];
  inBush?: boolean;
}

export type TeamMode = 'solo' | 'duo' | 'trio' | 'squad';
export type SpectatorTargetKind = 'killer' | 'teammate' | null;

export interface PartyMember {
  playerId: string;
  callsign: string;
  accountLevel: number;
  loadout: FighterLoadout;
  ready: boolean;
  isLeader: boolean;
}

export interface PartyState {
  partyId: string;
  leaderId: string;
  teamMode: TeamMode;
  fill: boolean;
  members: PartyMember[];
}

export interface TeammateHudInfo {
  id: string;
  callsign: string;
  hp: number;
  maxHp: number;
  shield: number;
  dbno: boolean;
  eliminated: boolean;
  rebootCardAvailable: boolean;
  loadout: FighterLoadout;
}

export interface SpectatingState {
  active: boolean;
  kind: SpectatorTargetKind;
  targetId: string;
  callsign: string;
  hp: number;
  shield: number;
  kills: number;
  canReboot: boolean;
}

export type ChatChannel = 'global' | 'squad';

export interface ChatMessage {
  id: string;
  channel: ChatChannel;
  senderId: string;
  senderBaseId?: string;
  senderCallsign: string;
  senderSkinId?: SkinId;
  text: string;
  createdAt: number;
}
