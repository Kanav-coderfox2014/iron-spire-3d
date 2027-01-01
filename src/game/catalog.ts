import {
  BattlePassTierDef,
  CosmeticItemDef,
  EmoteId,
  FighterLoadout,
  GliderDef,
  GliderId,
  GunDef,
  IslandPoiDef,
  MonthlyBattlePassSeason,
  PickaxeDef,
  PickaxeId,
  PlayerProfile,
  RarityTier,
  SkinId,
  WholeSkinDef,
} from './types';

export const RARITY_COLORS: Record<
  RarityTier,
  { name: string; hex: string; border: string; bg: string }
> = {
  common: { name: 'Common', hex: '#9CA3AF', border: '#9CA3AF', bg: 'rgba(107, 114, 128, 0.35)' },
  uncommon: { name: 'Uncommon', hex: '#22C55E', border: '#4ADE80', bg: 'rgba(22, 163, 74, 0.35)' },
  rare: { name: 'Rare', hex: '#3B82F6', border: '#60A5FA', bg: 'rgba(37, 99, 235, 0.38)' },
  epic: { name: 'Epic', hex: '#A855F7', border: '#C084FC', bg: 'rgba(147, 51, 234, 0.4)' },
  legendary: { name: 'Legendary', hex: '#F59E0B', border: '#FBBF24', bg: 'rgba(217, 119, 6, 0.42)' },
  mythic: { name: 'Mythic', hex: '#FDE047', border: '#FEF08A', bg: 'rgba(234, 179, 8, 0.46)' },
};

// In-match Island loot & ballistics ONLY — NEVER sold or equipped in Locker/Shop!
export const GUN_CATALOG: GunDef[] = [
  {
    id: 'rust_pistol',
    name: 'Tactical Pistol',
    tier: 1,
    defaultRarity: 'common',
    damage: 22,
    pellets: 1,
    fireRate: 3.8,
    magSize: 12,
    startingReserve: 36,
    reloadSeconds: 1.1,
    range: 105,
    spread: 0.015,
    projectileSpeed: 140,
    color: '#9CA3AF',
    desc: 'Crisp semi-auto Battle Royale sidearm looted on the Island.',
  },
  {
    id: 'viper_smg',
    name: 'Twin-Mag SMG',
    tier: 2,
    defaultRarity: 'uncommon',
    damage: 16,
    pellets: 1,
    fireRate: 7.4,
    magSize: 20,
    startingReserve: 60,
    reloadSeconds: 1.2,
    range: 110,
    spread: 0.034,
    projectileSpeed: 145,
    color: '#22C55E',
    desc: 'High-RPM close-quarters shredder for tearing through builds & Shields.',
  },
  {
    id: 'compact_smg',
    name: 'Compact SMG',
    tier: 2,
    defaultRarity: 'rare',
    damage: 18,
    pellets: 1,
    fireRate: 8.6,
    magSize: 28,
    startingReserve: 84,
    reloadSeconds: 1.35,
    range: 98,
    spread: 0.041,
    projectileSpeed: 148,
    color: '#3B82F6',
    desc: 'Ultra-rapid P90-style submachine gun built to melt close-range targets.',
  },
  {
    id: 'foundry_shotgun',
    name: 'Pump Shotgun',
    tier: 3,
    defaultRarity: 'rare',
    damage: 15,
    pellets: 5,
    fireRate: 1.35,
    magSize: 6,
    startingReserve: 18,
    reloadSeconds: 1.4,
    range: 62,
    spread: 0.072,
    projectileSpeed: 120,
    color: '#3B82F6',
    desc: 'Iconic pump-action shotgun built for box fights and quick edits.',
  },
  {
    id: 'pulse_carbine',
    name: 'Striker Assault Rifle',
    tier: 4,
    defaultRarity: 'epic',
    damage: 26,
    pellets: 1,
    fireRate: 5.2,
    magSize: 24,
    startingReserve: 72,
    reloadSeconds: 1.3,
    range: 165,
    spread: 0.013,
    projectileSpeed: 170,
    color: '#A855F7',
    desc: 'Flagship Battle Royale automatic rifle calibrated for mid-to-long range beams.',
  },
  {
    id: 'marksman_rifle',
    name: 'Reaper Sniper Rifle',
    tier: 5,
    defaultRarity: 'legendary',
    damage: 46,
    pellets: 1,
    fireRate: 1.65,
    magSize: 5,
    startingReserve: 15,
    reloadSeconds: 1.5,
    range: 230,
    spread: 0.005,
    projectileSpeed: 210,
    color: '#F59E0B',
    desc: 'High-velocity scoped sniper built to crack Shields across POIs.',
  },
  {
    id: 'apex_railgun',
    name: 'Mythic Striker Burst',
    tier: 6,
    defaultRarity: 'mythic',
    damage: 54,
    pellets: 1,
    fireRate: 2.1,
    magSize: 12,
    startingReserve: 36,
    reloadSeconds: 1.35,
    range: 250,
    spread: 0.003,
    projectileSpeed: 230,
    color: '#FDE047',
    desc: 'Mythic Island weapon found inside Rare Chests and central POIs.',
  },
];

export const ISLAND_POIS: IslandPoiDef[] = [
  { id: 'poi_tilted', name: 'Tilted Towers', x: 0, z: 0, biome: 'city', color: '#60A5FA' },
  { id: 'poi_pleasant', name: 'Pleasant Park', x: -72, z: -64, biome: 'meadow', color: '#4ADE80' },
  { id: 'poi_loot_lake', name: 'Loot Lake', x: 66, z: -56, biome: 'lake', color: '#38BDF8' },
  { id: 'poi_retail', name: 'Retail Row', x: 74, z: 62, biome: 'city', color: '#FBBF24' },
  { id: 'poi_coral', name: 'Sandy Shores', x: -70, z: 68, biome: 'desert', color: '#F59E0B' },
  { id: 'poi_citadel', name: 'Sakura Citadel', x: 0, z: -102, biome: 'sakura', color: '#F472B6' },
];

export const LOADING_TIPS: string[] = [
  'Press [SPACE] over a POI to jump from the Battle Bus and deploy your Glider!',
  'Everyone starts empty-handed with just a Pickaxe [1] — search Chests & buildings for weapons!',
  'Hit trees, boulders, and crates with your Pickaxe [1] to harvest Wood, Brick, and Metal.',
  'Press [Q] or [B] in Battle Royale & Reload to snap Walls, Floors, Stairs, and Cones.',
  'Drink Mini Shields first (up to 50 Shield), then pop a Big Shield Potion to reach 100 Shield!',
  'In Reload mode, automatic sky-drop Reboots keep bringing you back while Reboots are active!',
];

// Whole Character Skins ONLY — everyone starts with Default Jonesy; NO color sliders/customization
export const SKIN_CATALOG: WholeSkinDef[] = [
  {
    id: 'jonesy_default',
    name: 'Jonesy',
    rarity: 'common',
    vbucksPrice: 0,
    primary: '#586647',
    secondary: '#9E8558',
    accent: '#7D8D69',
    skinTone: '#E8B38B',
    hairColor: '#E5BD4B',
    eyeColor: '#2563EB',
    desc: 'Original Battle Royale Recruit: olive sleeveless shirt, sage scarf, red bicep bandana, skull tattoo & cyan wrist comm.',
  },
  {
    id: 'blue_squire',
    name: 'Blue Squire',
    rarity: 'rare',
    vbucksPrice: 1200,
    passTier: 1,
    primary: '#1E40AF',
    secondary: '#64748B',
    accent: '#EAB308',
    skinTone: '#ECC099',
    hairColor: '#3F2D20',
    eyeColor: '#38BDF8',
    desc: 'Chapter 1 royal knight in cobalt chainmail, steel helm, and gold crest.',
  },
  {
    id: 'brite_bomber',
    name: 'Brite Bomber',
    rarity: 'rare',
    vbucksPrice: 1200,
    passTier: 2,
    primary: '#7C3AED',
    secondary: '#22D3EE',
    accent: '#F472B6',
    skinTone: '#F1C7A3',
    hairColor: '#EC4899',
    eyeColor: '#0EA5E9',
    desc: 'Iconic purple & cyan Llama bomber with hot-pink hair and mirrored shades.',
  },
  {
    id: 'drift',
    name: 'Drift',
    rarity: 'epic',
    vbucksPrice: 1500,
    passTier: 3,
    primary: '#F8FAFC',
    secondary: '#18181B',
    accent: '#EC4899',
    skinTone: '#ECC19B',
    hairColor: '#FDE047',
    eyeColor: '#38BDF8',
    desc: 'Rift-charged Kitsune fox mask, spiked blonde hair, and gold-trimmed trench coat.',
  },
  {
    id: 'raven',
    name: 'Raven',
    rarity: 'legendary',
    vbucksPrice: 2000,
    passTier: 4,
    primary: '#1E1B4B',
    secondary: '#312E81',
    accent: '#A855F7',
    skinTone: '#0F172A',
    hairColor: '#1E1B4B',
    eyeColor: '#C084FC',
    desc: 'Shadowy feathered cowl with glowing violet eyes and tattered trench.',
  },
  {
    id: 'peely',
    name: 'Agent Peely',
    rarity: 'epic',
    vbucksPrice: 1500,
    passTier: 5,
    primary: '#FACC15',
    secondary: '#111827',
    accent: '#F59E0B',
    skinTone: '#FACC15',
    hairColor: '#713F12',
    eyeColor: '#0F172A',
    desc: 'Secret-agent banana in a sharp black tuxedo, white dress shirt, bow tie & gold pocket square.',
  },
  {
    id: 'midas',
    name: 'Midas',
    rarity: 'legendary',
    vbucksPrice: 2000,
    passTier: 6,
    primary: '#18181B',
    secondary: '#F59E0B',
    accent: '#FEF08A',
    skinTone: '#FACC15',
    hairColor: '#27272A',
    eyeColor: '#F59E0B',
    desc: 'Gold-touched mastermind in a tailored charcoal suit, gold vest, and gilded arms.',
  },
  {
    id: 'black_knight',
    name: 'Black Knight',
    rarity: 'legendary',
    vbucksPrice: 2000,
    passTier: 7,
    primary: '#111827',
    secondary: '#374151',
    accent: '#EF4444',
    skinTone: '#111827',
    hairColor: '#111827',
    eyeColor: '#EF4444',
    desc: 'The dreaded dark knight of Wailing Woods with crimson slit eyes and iron visor.',
  },
  {
    id: 'omega',
    name: 'Omega',
    rarity: 'legendary',
    vbucksPrice: 2000,
    passTier: 8,
    primary: '#0F172A',
    secondary: '#334155',
    accent: '#F97316',
    skinTone: '#0F172A',
    hairColor: '#0F172A',
    eyeColor: '#F97316',
    desc: 'Tier 100 armored sentinel with blazing orange vents and carbon-alloy helmet.',
  },
  {
    id: 'galaxy',
    name: 'Galaxy',
    rarity: 'mythic',
    vbucksPrice: 2500,
    passTier: 10,
    primary: '#1E1B4B',
    secondary: '#6D28D9',
    accent: '#38BDF8',
    skinTone: '#312E81',
    hairColor: '#C084FC',
    eyeColor: '#E0F2FE',
    desc: 'Celestial starfield outfit swirling with constellations and cosmic light.',
  },
  {
    id: 'crimson_vanguard',
    name: 'Iron Man',
    rarity: 'mythic',
    vbucksPrice: 2200,
    passTier: 20,
    primary: '#B91C1C',
    secondary: '#EAB308',
    accent: '#38BDF8',
    skinTone: '#B91C1C',
    hairColor: '#EAB308',
    eyeColor: '#E0F2FE',
    desc: 'Mark 85 red & gold powered armor with glowing cyan Arc Reactor and palm repulsors.',
  },
  {
    id: 'paragon_cape',
    name: 'Superman',
    rarity: 'legendary',
    vbucksPrice: 2000,
    passTier: 16,
    primary: '#1D4ED8',
    secondary: '#DC2626',
    accent: '#FACC15',
    skinTone: '#E8B691',
    hairColor: '#18181B',
    eyeColor: '#38BDF8',
    desc: 'Man of Steel in his classic blue suit, red & gold chest shield, yellow belt, and flowing red cape.',
  },
  {
    id: 'azure_mystic',
    name: 'Mystique',
    rarity: 'epic',
    vbucksPrice: 1800,
    passTier: 12,
    primary: '#F8FAFC',
    secondary: '#1D4ED8',
    accent: '#F59E0B',
    skinTone: '#2563EB',
    hairColor: '#DC2626',
    eyeColor: '#FDE047',
    desc: 'Blue-skinned shapeshifter with flowing crimson hair, sleek white dress armor, and golden skull belt.',
  },
  {
    id: 'stw_commando',
    name: 'Ramirez',
    rarity: 'rare',
    vbucksPrice: 1200,
    passTier: 3,
    primary: '#1E293B',
    secondary: '#786240',
    accent: '#38BDF8',
    skinTone: '#D69B74',
    hairColor: '#291D16',
    eyeColor: '#451A03',
    desc: 'Save the World & Chapter 1 commando in tactical black tank, camo cargos, and brow goggles.',
  },
  {
    id: 'citadel_warden',
    name: 'Helsie',
    rarity: 'epic',
    vbucksPrice: 1500,
    passTier: 7,
    primary: '#18181B',
    secondary: '#3B82F6',
    accent: '#EC4899',
    skinTone: '#E9B994',
    hairColor: '#F472B6',
    eyeColor: '#0EA5E9',
    desc: 'High Stakes Club brawler in pinstripe open jacket, pink hair & cap, denim shorts, and high-tops.',
  },
  {
    id: 'constructor_penny',
    name: 'Penny',
    rarity: 'epic',
    vbucksPrice: 1500,
    passTier: 10,
    primary: '#78350F',
    secondary: '#1E293B',
    accent: '#38BDF8',
    skinTone: '#F1C19B',
    hairColor: '#FACC15',
    eyeColor: '#2563EB',
    desc: 'Save the World Constructor in cropped leather flight jacket, armored pauldron, and utility belt.',
  },
  // --- SHOP-EXCLUSIVE SKINS (Zero Battle Pass Overlap) ---
  { id: 'shop_renegade', name: 'Renegade Raider', rarity: 'legendary', vbucksPrice: 1200, primary: '#78350F', secondary: '#374151', accent: '#F97316', skinTone: '#E8B38B', hairColor: '#291D16', eyeColor: '#0F172A', desc: 'OG aviator helmet & leather raider vest from Season 1.' },
  { id: 'shop_aura', name: 'Aura', rarity: 'uncommon', vbucksPrice: 800, primary: '#F8FAFC', secondary: '#374151', accent: '#F59E0B', skinTone: '#EAB996', hairColor: '#451A03', eyeColor: '#1E3A8A', desc: 'Treasure hunter with crimson bandana, braids & golden cuffs.' },
  { id: 'shop_crystal', name: 'Crystal', rarity: 'uncommon', vbucksPrice: 800, primary: '#0EA5E9', secondary: '#1E293B', accent: '#38BDF8', skinTone: '#E9B994', hairColor: '#111827', eyeColor: '#0EA5E9', desc: 'Dinosaur specialist rocking teal glasses & tactical gear.' },
  { id: 'shop_sparkplug', name: 'Sparkplug', rarity: 'rare', vbucksPrice: 1200, primary: '#991B1B', secondary: '#1E293B', accent: '#FACC15', skinTone: '#D69B74', hairColor: '#1E293B', eyeColor: '#3B82F6', desc: 'Garage mechanic in crimson overalls & grease-stained cap.' },
  { id: 'shop_siren', name: 'Siren', rarity: 'rare', vbucksPrice: 1200, primary: '#0F172A', secondary: '#DC2626', accent: '#F8FAFC', skinTone: '#F1C19B', hairColor: '#111827', eyeColor: '#DC2626', desc: 'Sleek noir spy in tailored black blazer & eye patch.' },
  { id: 'shop_ruby', name: 'Ruby', rarity: 'rare', vbucksPrice: 1200, primary: '#DC2626', secondary: '#18181B', accent: '#F8FAFC', skinTone: '#E8B691', hairColor: '#111827', eyeColor: '#1F2937', desc: 'Street-style icon in signature crimson bomber & cap.' },
  { id: 'shop_fishstick', name: 'Fishstick', rarity: 'rare', vbucksPrice: 1200, primary: '#F97316', secondary: '#0284C7', accent: '#FDE047', skinTone: '#FB923C', hairColor: '#0284C7', eyeColor: '#0F172A', desc: 'Wide-eyed deep-sea legend sporting a blue tunic & beanie.' },
  { id: 'shop_meowscles', name: 'Meowscles', rarity: 'epic', vbucksPrice: 1500, primary: '#F8FAFC', secondary: '#1E293B', accent: '#EC4899', skinTone: '#F8FAFC', hairColor: '#64748B', eyeColor: '#18181B', desc: 'Ultra-buff calico brawler with gold chain & paw emblem.' },
  { id: 'shop_bushranger', name: 'Bushranger', rarity: 'rare', vbucksPrice: 1200, primary: '#166534', secondary: '#713F12', accent: '#4ADE80', skinTone: '#78350F', hairColor: '#22C55E', eyeColor: '#FACC15', desc: 'Forest guardian disguised in blooming leafy camouflage.' },
  { id: 'shop_skull_trooper', name: 'Skull Trooper', rarity: 'epic', vbucksPrice: 1500, primary: '#09090B', secondary: '#F8FAFC', accent: '#22D3EE', skinTone: '#E5E7EB', hairColor: '#09090B', eyeColor: '#38BDF8', desc: 'Iconic glowing skeleton bodysuit from Fortnitemares.' },
  { id: 'shop_ghoul_trooper', name: 'Ghoul Trooper', rarity: 'epic', vbucksPrice: 1500, primary: '#10B981', secondary: '#374151', accent: '#EC4899', skinTone: '#34D399', hairColor: '#1F2937', eyeColor: '#F8FAFC', desc: 'Classic teal zombie trooper with neon battle paint.' },
  { id: 'shop_catalyst', name: 'Catalyst', rarity: 'epic', vbucksPrice: 1500, primary: '#6D28D9', secondary: '#18181B', accent: '#F472B6', skinTone: '#F1C19B', hairColor: '#FDE047', eyeColor: '#C084FC', desc: 'Rift-charged Kitsune overcharge hoodie with electric trim.' },
  { id: 'shop_red_knight', name: 'Red Knight', rarity: 'legendary', vbucksPrice: 2000, primary: '#111827', secondary: '#991B1B', accent: '#EF4444', skinTone: '#111827', hairColor: '#111827', eyeColor: '#EF4444', desc: 'Crimson menace of Anarchy Acres in horned iron armor.' },
  { id: 'shop_cuddle_team', name: 'Cuddle Team Leader', rarity: 'legendary', vbucksPrice: 2000, primary: '#EC4899', secondary: '#F9A8D4', accent: '#111827', skinTone: '#F472B6', hairColor: '#EC4899', eyeColor: '#0F172A', desc: 'Bright pink bear mascot ready for Victory Royales.' },
  { id: 'shop_raptor', name: 'Raptor', rarity: 'legendary', vbucksPrice: 2000, primary: '#EAB308', secondary: '#3F6212', accent: '#F97316', skinTone: '#E8B38B', hairColor: '#FACC15', eyeColor: '#1E293B', desc: 'Royal bomber pilot in yellow ski mask & fur-lined jacket.' },
  { id: 'shop_ice_king', name: 'The Ice King', rarity: 'legendary', vbucksPrice: 2000, primary: '#1E3A8A', secondary: '#0F172A', accent: '#38BDF8', skinTone: '#0EA5E9', hairColor: '#BAE6FD', eyeColor: '#7DD3FC', desc: 'Ruler of Polar Peak encased in frost-forged armor.' },
  { id: 'shop_dark_bomber', name: 'Dark Bomber', rarity: 'rare', vbucksPrice: 1200, primary: '#2E1065', secondary: '#A855F7', accent: '#EC4899', skinTone: '#7E22CE', hairColor: '#C084FC', eyeColor: '#F472B6', desc: 'Cube-corrupted bomber glowing with Kevin energy.' },
  { id: 'shop_slurp_leviathan', name: 'Slurp Leviathan', rarity: 'epic', vbucksPrice: 1600, primary: '#0284C7', secondary: '#0F172A', accent: '#22D3EE', skinTone: '#38BDF8', hairColor: '#06B6D4', eyeColor: '#E0F2FE', desc: 'Pressurized aquatic tank powered by pure Slurp juice.' },
];

export const PICKAXES: PickaxeDef[] = [
  {
    id: 'px_default',
    name: 'Default Pickaxe',
    rarity: 'common',
    vbucksPrice: 0,
    headColor: '#94A3B8',
    accentColor: '#38BDF8',
    desc: 'Classic Battle Royale steel harvesting tool.',
  },
  {
    id: 'px_rainbow_smash',
    name: 'Rainbow Smash',
    rarity: 'epic',
    vbucksPrice: 800,
    headColor: '#EC4899',
    accentColor: '#FDE047',
    desc: 'Horned Llama harvesting tool with glowing rainbow horn.',
  },
  {
    id: 'px_slurp_axe',
    name: 'Slurp Reactor Axe',
    rarity: 'rare',
    vbucksPrice: 800,
    headColor: '#06B6D4',
    accentColor: '#38BDF8',
    desc: 'Pressurized Slurp canister edge with glowing blue energy.',
  },
  {
    id: 'px_gold_crow',
    name: 'Golden King Crowbar',
    rarity: 'legendary',
    vbucksPrice: 1200,
    headColor: '#F59E0B',
    accentColor: '#FEF08A',
    desc: 'Solid 24k gilded harvesting pick.',
  },
  {
    id: 'px_rift_edge',
    name: 'Rift Edge',
    rarity: 'mythic',
    vbucksPrice: 1500,
    headColor: '#A855F7',
    accentColor: '#F472B6',
    desc: 'Dimensional rift-forged glowing pink scythe.',
  },
  {
    id: 'px_tech_hammer',
    name: 'BluGlo Mega Hammer',
    rarity: 'epic',
    vbucksPrice: 1000,
    headColor: '#64748B',
    accentColor: '#38BDF8',
    desc: 'Heavy twin-piston storm smasher powered by glowing cyan BluGlo.',
  },
  {
    id: 'px_ninja_katana',
    name: 'Dragon Edge Blade',
    rarity: 'legendary',
    vbucksPrice: 1200,
    headColor: '#E2E8F0',
    accentColor: '#EF4444',
    desc: 'Razor-honed twin-grip steel katana from the Citadel.',
  },
  // --- SHOP-EXCLUSIVE PICKAXES ---
  { id: 'px_star_wand', name: 'Star Wand', rarity: 'rare', vbucksPrice: 800, headColor: '#FDE047', accentColor: '#F472B6', desc: 'Sweat-classic golden star scepter with sparkle aura.' },
  { id: 'px_candy_axe', name: 'Candy Axe', rarity: 'epic', vbucksPrice: 1500, headColor: '#EF4444', accentColor: '#F8FAFC', desc: 'Festive striped candy cane axe wrapped in string lights.' },
  { id: 'px_lev_axe', name: 'Leviathan Frost Axe', rarity: 'epic', vbucksPrice: 1000, headColor: '#38BDF8', accentColor: '#E0F2FE', desc: 'Glacial rune blade radiating biting frost energy.' },
  { id: 'px_minty_axe', name: 'Merry Mint Axe', rarity: 'rare', vbucksPrice: 800, headColor: '#10B981', accentColor: '#34D399', desc: 'Mint-glowing collector harvesting tool.' },
  { id: 'px_harley_hitter', name: 'Harley Hitter', rarity: 'rare', vbucksPrice: 800, headColor: '#78350F', accentColor: '#EC4899', desc: 'Graffiti-wrapped wooden slugger built for fast swings.' },
  { id: 'px_ice_breaker', name: 'Ice Breaker', rarity: 'uncommon', vbucksPrice: 500, headColor: '#94A3B8', accentColor: '#38BDF8', desc: 'Classic compact tactical shovel favored by pros.' },
];

export const GLIDERS: GliderDef[] = [
  {
    id: 'gl_blue_cruiser',
    name: 'The Glider',
    rarity: 'common',
    vbucksPrice: 0,
    wingColor: '#2563EB',
    trimColor: '#FACC15',
    desc: 'Classic blue-and-yellow Battle Royale deploy glider.',
  },
  {
    id: 'gl_victory_umbrella',
    name: 'The Umbrella',
    rarity: 'rare',
    vbucksPrice: 500,
    wingColor: '#CBD5E1',
    trimColor: '#38BDF8',
    desc: 'Iconic silver Victory umbrella.',
  },
  {
    id: 'gl_cyber_wing',
    name: 'Rift Rider',
    rarity: 'epic',
    vbucksPrice: 1000,
    wingColor: '#7C3AED',
    trimColor: '#F472B6',
    desc: 'Swept neon rift glider with purple plasma wings.',
  },
  {
    id: 'gl_gold_sovereign',
    name: 'Golden Sovereign',
    rarity: 'legendary',
    vbucksPrice: 1200,
    wingColor: '#D97706',
    trimColor: '#FEF08A',
    desc: 'Gilded royal wings crafted for champions.',
  },
  {
    id: 'gl_comet_rider',
    name: 'Discovery Comet',
    rarity: 'mythic',
    vbucksPrice: 1500,
    wingColor: '#1E1B4B',
    trimColor: '#38BDF8',
    desc: 'Cosmic starlight sail gliding across the Storm.',
  },
  {
    id: 'gl_crimson_jet',
    name: 'Vanguard Flight Wing',
    rarity: 'mythic',
    vbucksPrice: 1500,
    wingColor: '#B91C1C',
    trimColor: '#38BDF8',
    desc: 'Supersonic crimson-gold jet pack sail.',
  },
  {
    id: 'gl_citadel_sail',
    name: 'Citadel Royal Banner',
    rarity: 'epic',
    vbucksPrice: 1000,
    wingColor: '#1E40AF',
    trimColor: '#FACC15',
    desc: 'Medieval stone-fort crest glider.',
  },
  // --- SHOP-EXCLUSIVE GLIDERS ---
  { id: 'gl_frost_wing', name: 'Frostwing', rarity: 'legendary', vbucksPrice: 1500, wingColor: '#0EA5E9', trimColor: '#E0F2FE', desc: 'Crystalline ice dragon wings forged in the storm.' },
  { id: 'gl_coral_cruiser', name: 'Coral Cruiser', rarity: 'rare', vbucksPrice: 800, wingColor: '#06B6D4', trimColor: '#F472B6', desc: 'Tropical reef sail humming with island steel drums.' },
  { id: 'gl_neon_manta', name: 'Neon Manta', rarity: 'epic', vbucksPrice: 1200, wingColor: '#7C3AED', trimColor: '#22D3EE', desc: 'Cyber-wave manta glider pulsing electric cyan.' },
  { id: 'gl_slurp_blimp', name: 'Slurp Dirigible', rarity: 'epic', vbucksPrice: 1200, wingColor: '#0284C7', trimColor: '#4ADE80', desc: 'Oversized Slurp-filled balloon floating over POIs.' },
  { id: 'gl_shadow_dragon', name: 'Obsidian Wyvern', rarity: 'legendary', vbucksPrice: 1500, wingColor: '#0F172A', trimColor: '#A855F7', desc: 'Shadow-forged wing span glowing with violet runes.' },
  { id: 'gl_sakura_petal', name: 'Sakura Blossom Sail', rarity: 'rare', vbucksPrice: 800, wingColor: '#F472B6', trimColor: '#FCE7F3', desc: 'Springtime canopy drifting on pink petals.' },
];

export const LOCKER_EXTRAS: CosmeticItemDef[] = [
  // Back Blings
  { id: 'bg_none', name: 'No Back Bling', category: 'backgear', vbucksPrice: 0, rarity: 'common', color: '#64748B', desc: 'Clean unencumbered back.' },
  { id: 'bg_thrusters', name: 'Sky Jetpack', category: 'backgear', vbucksPrice: 500, rarity: 'rare', color: '#38BDF8', desc: 'Dual drop boosters.' },
  { id: 'bg_blade_rack', name: 'Wolfpack Katana', category: 'backgear', vbucksPrice: 800, rarity: 'epic', color: '#F59E0B', desc: 'Signature Back Bling sword.' },
  { id: 'bg_cape_shroud', name: 'Banner Cape', category: 'backgear', vbucksPrice: 600, rarity: 'rare', color: '#2563EB', desc: 'Flowing Battle Royale cape.' },
  { id: 'bg_valkyrie_wings', name: 'Rift Wings', category: 'backgear', vbucksPrice: 1200, rarity: 'legendary', color: '#A855F7', desc: 'Luminous violet wings.' },
  { id: 'bg_paragon_cape', name: 'Crimson Hero Cape', category: 'backgear', vbucksPrice: 900, rarity: 'legendary', color: '#DC2626', desc: 'Flowing scarlet cape worn by island paragons.' },
  { id: 'bg_bluglo_pack', name: 'BluGlo Tank', category: 'backgear', vbucksPrice: 700, rarity: 'epic', color: '#06B6D4', desc: 'Pressurized glowing Storm-shield energy canister.' },
  { id: 'bg_cuddle_bow', name: 'Cuddle Bow', category: 'backgear', vbucksPrice: 500, rarity: 'rare', color: '#EC4899', desc: 'Oversized pink satin ribbon bow.' },
  { id: 'bg_sun_sprout', name: 'Sun Sprout', category: 'backgear', vbucksPrice: 200, rarity: 'uncommon', color: '#FACC15', desc: 'Sunny tiny sunflower backpack.' },
  { id: 'bg_love_wings', name: 'Love Wings', category: 'backgear', vbucksPrice: 1200, rarity: 'legendary', color: '#CBD5E1', desc: 'Carved marble angel wings from the Shop.' },
  { id: 'bg_ghost_portal', name: 'Ghost Portal', category: 'backgear', vbucksPrice: 1000, rarity: 'epic', color: '#22D3EE', desc: 'Swirling spectral doorway emitting blue fog.' },
  { id: 'bg_star_shield', name: 'Starlight Shield', category: 'backgear', vbucksPrice: 800, rarity: 'epic', color: '#3B82F6', desc: 'Constellation emblem buckler.' },
  { id: 'bg_slurp_barrel_bg', name: 'Mini Slurp Barrel', category: 'backgear', vbucksPrice: 600, rarity: 'rare', color: '#0EA5E9', desc: 'Sloshing shield-energy keg.' },

  // Auras & Contrails
  { id: 'aura_none', name: 'Default Contrail', category: 'aura', vbucksPrice: 0, rarity: 'common', color: '#94A3B8', desc: 'Standard skydive wind.' },
  { id: 'aura_ember', name: 'Lava Contrail', category: 'aura', vbucksPrice: 400, rarity: 'uncommon', color: '#F59E0B', desc: 'Golden ember swirl.' },
  { id: 'aura_arc', name: 'Lightning Contrail', category: 'aura', vbucksPrice: 600, rarity: 'rare', color: '#38BDF8', desc: 'Electric cyan Storm ring.' },
  { id: 'aura_sovereign', name: 'Slurp Contrail', category: 'aura', vbucksPrice: 900, rarity: 'epic', color: '#10B981', desc: 'Radiant Slurp energy ring.' },
  { id: 'aura_prismatic', name: 'Prismatic Storm Aura', category: 'aura', vbucksPrice: 700, rarity: 'epic', color: '#E879F9', secondaryColor: '#38BDF8', desc: 'Rainbow lightning orbiting your boots.' },
  { id: 'aura_flaming_comet', name: 'Flaming Comet Trail', category: 'aura', vbucksPrice: 600, rarity: 'rare', color: '#F97316', secondaryColor: '#FDE047', desc: 'Blazing meteor plasma ring.' },
  { id: 'aura_sakura', name: 'Sakura Petal Aura', category: 'aura', vbucksPrice: 500, rarity: 'rare', color: '#F472B6', secondaryColor: '#FCE7F3', desc: 'Floating pink cherry-blossom petals.' },
  { id: 'aura_void_rift', name: 'Void Rift Aura', category: 'aura', vbucksPrice: 800, rarity: 'legendary', color: '#7C3AED', secondaryColor: '#0F172A', desc: 'Crackling Zero-Point dimensional rift.' },
  { id: 'aura_cyber_pulse', name: 'Neon Cyber Pulse', category: 'aura', vbucksPrice: 600, rarity: 'rare', color: '#22D3EE', secondaryColor: '#EC4899', desc: 'Pulsing retro-synth floor grid glow.' },
  { id: 'aura_gold_dust', name: '24K Gold Dust Aura', category: 'aura', vbucksPrice: 900, rarity: 'legendary', color: '#FACC15', secondaryColor: '#D97706', desc: 'Shimmering golden sparkles inspired by Midas.' },
  { id: 'aura_aurora', name: 'Aurora Borealis Trail', category: 'aura', vbucksPrice: 700, rarity: 'epic', color: '#34D399', secondaryColor: '#60A5FA', desc: 'Northern lights ribbon swirling around you.' },
  { id: 'aura_emerald_loot', name: 'Emerald Loot Glow', category: 'aura', vbucksPrice: 400, rarity: 'uncommon', color: '#22C55E', secondaryColor: '#A3E635', desc: 'Fresh mythic-drop sparkle mist.' },
  { id: 'aura_frostbite', name: 'Frostbite Blizzard Aura', category: 'aura', vbucksPrice: 600, rarity: 'rare', color: '#BAE6FD', secondaryColor: '#0284C7', desc: 'Icy snowstorm vortex circling your feet.' },
  { id: 'aura_slurp_bubble', name: 'Slurp Bubble Aura', category: 'aura', vbucksPrice: 500, rarity: 'rare', color: '#06B6D4', secondaryColor: '#4ADE80', desc: 'Fizzy blue Slurp bubbles rising upward.' },

  // Kicks (Sneakers & Boots!)
  { id: 'kicks_none', name: 'Default Boots', category: 'kicks', vbucksPrice: 0, rarity: 'common', color: '#64748B', desc: 'Standard outfit footwear.' },
  { id: 'kicks_air_rift', name: 'Air Rift High-Tops', category: 'kicks', vbucksPrice: 800, rarity: 'legendary', color: '#EF4444', secondaryColor: '#F8FAFC', desc: 'Iconic red-and-white high-top court kicks.' },
  { id: 'kicks_galaxy_runner', name: 'Galaxy Runner Kicks', category: 'kicks', vbucksPrice: 1000, rarity: 'mythic', color: '#4C1D95', secondaryColor: '#38BDF8', desc: 'Starfield-laced glowing cosmic sneakers.' },
  { id: 'kicks_gold_midas', name: 'Golden Midas High-Tops', category: 'kicks', vbucksPrice: 900, rarity: 'legendary', color: '#F59E0B', secondaryColor: '#18181B', desc: 'Solid gold toe-caps & black leather soles.' },
  { id: 'kicks_slurp_splash', name: 'Slurp Splash Trainers', category: 'kicks', vbucksPrice: 600, rarity: 'rare', color: '#06B6D4', secondaryColor: '#4ADE80', desc: 'Translucent cyan bubbles under every step.' },
  { id: 'kicks_crimson_vel', name: 'Crimson Velocity Boots', category: 'kicks', vbucksPrice: 700, rarity: 'epic', color: '#B91C1C', secondaryColor: '#FACC15', desc: 'Jet-trimmed armored sprint boots.' },
  { id: 'kicks_peely_slip', name: 'Peely Slip-Ons', category: 'kicks', vbucksPrice: 500, rarity: 'rare', color: '#FACC15', secondaryColor: '#713F12', desc: 'Fresh yellow banana-peel lounge slippers.' },
  { id: 'kicks_storm_jays', name: 'Storm Lightning Jays', category: 'kicks', vbucksPrice: 800, rarity: 'epic', color: '#7C3AED', secondaryColor: '#E879F9', desc: 'Electric purple kicks crackling with Storm energy.' },
  { id: 'kicks_zero_carbon', name: 'Zero Point Carbon Kicks', category: 'kicks', vbucksPrice: 900, rarity: 'legendary', color: '#0F172A', secondaryColor: '#22D3EE', desc: 'Stealth matte-black tech runners with cyan air soles.' },

  // Cocktails & Party Drinks!
  { id: 'ck_none', name: 'No Drink Charm', category: 'cocktail', vbucksPrice: 0, rarity: 'common', color: '#64748B', desc: 'Standard belt slot.' },
  { id: 'ck_slurp_mojito', name: 'Slurp Mojito', category: 'cocktail', vbucksPrice: 400, rarity: 'rare', color: '#06B6D4', secondaryColor: '#4ADE80', desc: 'Crisp mint-lime Slurp mocktail in a frosted glass.' },
  { id: 'ck_chug_spritz', name: 'Chug Splash Spritz', category: 'cocktail', vbucksPrice: 500, rarity: 'epic', color: '#38BDF8', secondaryColor: '#F8FAFC', desc: 'Sparkling fizzy shield spritz bursting with energy.' },
  { id: 'ck_midas_fizz', name: 'Golden Midas Fizz', category: 'cocktail', vbucksPrice: 600, rarity: 'legendary', color: '#FACC15', secondaryColor: '#D97706', desc: '24K sparkling citrus mocktail topped with gold leaf.' },
  { id: 'ck_stormberry', name: 'StormBerry Mocktail', category: 'cocktail', vbucksPrice: 400, rarity: 'rare', color: '#A855F7', secondaryColor: '#EC4899', desc: 'Electric violet berry blend harvested from the edge of the zone.' },
  { id: 'ck_victory_elixir', name: 'Victory Royale Elixir', category: 'cocktail', vbucksPrice: 700, rarity: 'mythic', color: '#FDE047', secondaryColor: '#38BDF8', desc: 'Radiant golden goblet brewed for Island champions.' },
  { id: 'ck_shield_cooler', name: 'Shield Surge Cooler', category: 'cocktail', vbucksPrice: 300, rarity: 'uncommon', color: '#0EA5E9', secondaryColor: '#BAE6FD', desc: 'Chilled electric-blue refresher for long rotations.' },
  { id: 'ck_peely_colada', name: 'Peely Colada', category: 'cocktail', vbucksPrice: 500, rarity: 'epic', color: '#FDE047', secondaryColor: '#FB923C', desc: 'Tropical banana-pineapple island beach drink with umbrella.' },
  { id: 'ck_sakura_tea', name: 'Sakura Rift Tea', category: 'cocktail', vbucksPrice: 400, rarity: 'rare', color: '#F472B6', secondaryColor: '#FCE7F3', desc: 'Fragrant iced blossom tea steeped at Sakura Citadel.' },
];

export const EMOTES: Array<{ id: EmoteId; name: string; rarity: RarityTier; vbucksPrice: number; desc: string }> = [
  { id: 'em_boogie', name: 'Dance Moves', rarity: 'common', vbucksPrice: 0, desc: 'Classic Fortnite clap, step & groove default dance.' },
  { id: 'em_floss', name: 'The Floss', rarity: 'epic', vbucksPrice: 500, desc: 'Iconic rapid front-back hip arm swing.' },
  { id: 'em_takel', name: 'Take The L', rarity: 'rare', vbucksPrice: 500, desc: 'Forehead L salute with alternating high-kick hop.' },
  { id: 'em_salute', name: 'Salute', rarity: 'uncommon', vbucksPrice: 200, desc: 'Crisp Battle Bus military salute.' },
  { id: 'em_hero_pose', name: 'Repulsor Charge', rarity: 'epic', vbucksPrice: 600, desc: 'Power-up stance raising glowing Arc repulsor gauntlets.' },
  { id: 'em_blade_stance', name: 'Katana Flourish', rarity: 'rare', vbucksPrice: 400, desc: 'Focused warrior guard spin.' },
  // --- SHOP-EXCLUSIVE EMOTES ---
  { id: 'em_griddy', name: 'Get Griddy', rarity: 'epic', vbucksPrice: 500, desc: 'Viral heel-toe victory groove straight out of the endzone.' },
  { id: 'em_renegade', name: 'Renegade Groove', rarity: 'rare', vbucksPrice: 500, desc: 'Quick high-tempo arms & shoulder bounce routine.' },
  { id: 'em_orange_justice', name: 'Orange Justice', rarity: 'epic', vbucksPrice: 500, desc: 'Legendary high-energy arm-pump contest winner.' },
  { id: 'em_slurp_toast', name: 'Slurp Toast', rarity: 'rare', vbucksPrice: 300, desc: 'Raise a glowing glass of Slurp Mojito to the squad!' },
  { id: 'em_victory_wave', name: 'Crown Wave', rarity: 'legendary', vbucksPrice: 800, desc: 'Royal Victory Crown salute with golden sparkle burst.' },
  { id: 'em_disco_fever', name: 'Disco Fever', rarity: 'epic', vbucksPrice: 800, desc: '70s spotlight finger-point boogie across the stage.' },
];

const MONTHLY_PASS_ROTATIONS: Array<{
  title: string;
  subtitle: string;
  themeColor: string;
  accentColor: string;
  skinIds: [SkinId, SkinId, SkinId, SkinId, SkinId, SkinId, SkinId, SkinId];
  pickaxeIds: [PickaxeId, PickaxeId, PickaxeId];
  gliderIds: [GliderId, GliderId, GliderId];
  backGearIds: [string, string, string];
  emoteIds: [EmoteId, EmoteId];
}> = [
  {
    title: 'Chapter Legends & Heroes',
    subtitle: '24 Monthly Tiers · Ramirez, Penny, Agent Peely, Midas, Superman & Iron Man',
    themeColor: '#6D28D9',
    accentColor: '#FACC15',
    skinIds: ['stw_commando', 'blue_squire', 'citadel_warden', 'constructor_penny', 'peely', 'midas', 'paragon_cape', 'crimson_vanguard'],
    pickaxeIds: ['px_tech_hammer', 'px_gold_crow', 'px_ninja_katana'],
    gliderIds: ['gl_victory_umbrella', 'gl_citadel_sail', 'gl_crimson_jet'],
    backGearIds: ['bg_bluglo_pack', 'bg_paragon_cape', 'bg_blade_rack'],
    emoteIds: ['em_hero_pose', 'em_floss'],
  },
  {
    title: 'Citadel & Rift Champions',
    subtitle: '24 Monthly Tiers · Mystique, Drift, Galaxy, Helsie & Black Knight',
    themeColor: '#1D4ED8',
    accentColor: '#38BDF8',
    skinIds: ['brite_bomber', 'citadel_warden', 'drift', 'azure_mystic', 'raven', 'black_knight', 'omega', 'galaxy'],
    pickaxeIds: ['px_slurp_axe', 'px_rainbow_smash', 'px_rift_edge'],
    gliderIds: ['gl_citadel_sail', 'gl_cyber_wing', 'gl_comet_rider'],
    backGearIds: ['bg_cape_shroud', 'bg_thrusters', 'bg_valkyrie_wings'],
    emoteIds: ['em_blade_stance', 'em_takel'],
  },
  {
    title: 'Golden Empire & Nexus War',
    subtitle: '24 Monthly Tiers · Midas, Agent Peely, Mystique, Superman & Iron Man',
    themeColor: '#B45309',
    accentColor: '#FDE047',
    skinIds: ['constructor_penny', 'stw_commando', 'peely', 'midas', 'azure_mystic', 'paragon_cape', 'black_knight', 'crimson_vanguard'],
    pickaxeIds: ['px_gold_crow', 'px_tech_hammer', 'px_rift_edge'],
    gliderIds: ['gl_gold_sovereign', 'gl_crimson_jet', 'gl_comet_rider'],
    backGearIds: ['bg_blade_rack', 'bg_bluglo_pack', 'bg_paragon_cape'],
    emoteIds: ['em_salute', 'em_hero_pose'],
  },
];

const MONTHLY_LEVEL_REQS = [
  1, 2, 4, 5,
  7, 9, 10, 12,
  14, 16, 17, 19,
  21, 23, 25, 27,
  29, 31, 33, 35,
  36, 38, 39, 40,
] as const;

export function getMonthlyBattlePassSeason(
  refDate: Date = new Date(),
  monthOffset = 0,
): MonthlyBattlePassSeason {
  const target = new Date(refDate.getFullYear(), refDate.getMonth() + monthOffset, 1);
  const year = target.getFullYear();
  const monthIdx = target.getMonth();
  const seasonId = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
  const monthLabel = target.toLocaleString('en-US', { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  const daysRemaining =
    monthOffset === 0 ? Math.max(1, daysInMonth - refDate.getDate() + 1) : daysInMonth;

  const rotIdx = ((year * 12 + monthIdx) % MONTHLY_PASS_ROTATIONS.length + MONTHLY_PASS_ROTATIONS.length) % MONTHLY_PASS_ROTATIONS.length;
  const rot = MONTHLY_PASS_ROTATIONS[rotIdx];

  const getSkin = (id: SkinId) => SKIN_CATALOG.find((s) => s.id === id) ?? SKIN_CATALOG[0];
  const getPick = (id: PickaxeId) => PICKAXES.find((p) => p.id === id) ?? PICKAXES[0];
  const getGlider = (id: GliderId) => GLIDERS.find((g) => g.id === id) ?? GLIDERS[0];
  const getBack = (id: string) => LOCKER_EXTRAS.find((b) => b.id === id) ?? LOCKER_EXTRAS[1];
  const getEmote = (id: EmoteId) => EMOTES.find((e) => e.id === id) ?? EMOTES[0];

  const s = rot.skinIds.map(getSkin);
  const p = rot.pickaxeIds.map(getPick);
  const g = rot.gliderIds.map(getGlider);
  const b = rot.backGearIds.map(getBack);
  const em = rot.emoteIds.map(getEmote);

  // 24 tiers across 6 pages (4 tiers per page) requiring LVL 1..40
  const rawDefs: Array<Omit<BattlePassTierDef, 'tier' | 'page' | 'requiredLevel'>> = [
    // Page 1
    { rewardType: 'skin', itemId: s[0].id, name: s[0].name, rarity: s[0].rarity, previewColor: s[0].primary, accentColor: s[0].accent, desc: `Whole Outfit · ${s[0].desc}` },
    { rewardType: 'vbucks', itemId: `bp_${seasonId}_vb1`, name: '100 V-Bucks', rarity: 'uncommon', vbucksAmount: 100, previewColor: '#38BDF8', accentColor: '#E0F2FE', desc: 'Monthly Battle Pass V-Bucks drop.' },
    { rewardType: 'backgear', itemId: b[0].id, name: b[0].name, rarity: b[0].rarity, previewColor: b[0].color, accentColor: '#FACC15', desc: `Back Bling · ${b[0].desc}` },
    { rewardType: 'pickaxe', itemId: p[0].id, name: p[0].name, rarity: p[0].rarity, previewColor: p[0].headColor, accentColor: p[0].accentColor, desc: `Pickaxe · ${p[0].desc}` },
    // Page 2
    { rewardType: 'skin', itemId: s[1].id, name: s[1].name, rarity: s[1].rarity, previewColor: s[1].primary, accentColor: s[1].accent, desc: `Whole Outfit · ${s[1].desc}` },
    { rewardType: 'emote', itemId: em[0].id, name: em[0].name, rarity: em[0].rarity, previewColor: '#1D4ED8', accentColor: '#FACC15', desc: `Emote · ${em[0].desc}` },
    { rewardType: 'glider', itemId: g[0].id, name: g[0].name, rarity: g[0].rarity, previewColor: g[0].wingColor, accentColor: g[0].trimColor, desc: `Glider · ${g[0].desc}` },
    { rewardType: 'vbucks', itemId: `bp_${seasonId}_vb2`, name: '150 V-Bucks', rarity: 'rare', vbucksAmount: 150, previewColor: '#0284C7', accentColor: '#BAE6FD', desc: 'Spend in the Item Shop on Skins & Gear.' },
    // Page 3
    { rewardType: 'skin', itemId: s[2].id, name: s[2].name, rarity: s[2].rarity, previewColor: s[2].primary, accentColor: s[2].accent, desc: `Whole Outfit · ${s[2].desc}` },
    { rewardType: 'backgear', itemId: b[1].id, name: b[1].name, rarity: b[1].rarity, previewColor: b[1].color, accentColor: '#FDE047', desc: `Back Bling · ${b[1].desc}` },
    { rewardType: 'vbucks', itemId: `bp_${seasonId}_vb3`, name: '150 V-Bucks', rarity: 'rare', vbucksAmount: 150, previewColor: '#0284C7', accentColor: '#E0F2FE', desc: 'Monthly V-Bucks progression reward.' },
    { rewardType: 'skin', itemId: s[3].id, name: s[3].name, rarity: s[3].rarity, previewColor: s[3].primary, accentColor: s[3].accent, desc: `Whole Outfit · ${s[3].desc}` },
    // Page 4
    { rewardType: 'pickaxe', itemId: p[1].id, name: p[1].name, rarity: p[1].rarity, previewColor: p[1].headColor, accentColor: p[1].accentColor, desc: `Pickaxe · ${p[1].desc}` },
    { rewardType: 'skin', itemId: s[4].id, name: s[4].name, rarity: s[4].rarity, previewColor: s[4].primary, accentColor: s[4].accent, desc: `Whole Outfit · ${s[4].desc}` },
    { rewardType: 'glider', itemId: g[1].id, name: g[1].name, rarity: g[1].rarity, previewColor: g[1].wingColor, accentColor: g[1].trimColor, desc: `Glider · ${g[1].desc}` },
    { rewardType: 'vbucks', itemId: `bp_${seasonId}_vb4`, name: '200 V-Bucks', rarity: 'epic', vbucksAmount: 200, previewColor: '#7C3AED', accentColor: '#F5D0FE', desc: 'Mid-season V-Bucks vault reward.' },
    // Page 5
    { rewardType: 'skin', itemId: s[5].id, name: s[5].name, rarity: s[5].rarity, previewColor: s[5].primary, accentColor: s[5].accent, desc: `Whole Outfit · ${s[5].desc}` },
    { rewardType: 'emote', itemId: em[1].id, name: em[1].name, rarity: em[1].rarity, previewColor: '#7C3AED', accentColor: '#FACC15', desc: `Emote · ${em[1].desc}` },
    { rewardType: 'backgear', itemId: b[2].id, name: b[2].name, rarity: b[2].rarity, previewColor: b[2].color, accentColor: '#FACC15', desc: `Back Bling · ${b[2].desc}` },
    { rewardType: 'skin', itemId: s[6].id, name: s[6].name, rarity: s[6].rarity, previewColor: s[6].primary, accentColor: s[6].accent, desc: `Whole Outfit · ${s[6].desc}` },
    // Page 6 (Capstone)
    { rewardType: 'pickaxe', itemId: p[2].id, name: p[2].name, rarity: p[2].rarity, previewColor: p[2].headColor, accentColor: p[2].accentColor, desc: `Pickaxe · ${p[2].desc}` },
    { rewardType: 'glider', itemId: g[2].id, name: g[2].name, rarity: g[2].rarity, previewColor: g[2].wingColor, accentColor: g[2].trimColor, desc: `Glider · ${g[2].desc}` },
    { rewardType: 'vbucks', itemId: `bp_${seasonId}_vb5`, name: '300 V-Bucks', rarity: 'legendary', vbucksAmount: 300, previewColor: '#D97706', accentColor: '#FEF08A', desc: 'Endgame V-Bucks jackpot!' },
    { rewardType: 'skin', itemId: s[7].id, name: s[7].name, rarity: s[7].rarity, previewColor: s[7].primary, accentColor: s[7].accent, desc: `Tier 100 Whole Outfit · ${s[7].desc}` },
  ];

  const tiers: BattlePassTierDef[] = rawDefs.map((item, idx) => ({
    ...item,
    tier: idx + 1,
    page: Math.floor(idx / 4) + 1,
    requiredLevel: MONTHLY_LEVEL_REQS[idx] ?? idx + 1,
  }));

  return {
    seasonId,
    monthLabel,
    title: rot.title,
    subtitle: rot.subtitle,
    themeColor: rot.themeColor,
    accentColor: rot.accentColor,
    daysRemaining,
    tiers,
  };
}

export const BATTLE_PASS_TIERS: BattlePassTierDef[] = getMonthlyBattlePassSeason().tiers;

/** Returns every cosmetic item ID featured in ANY monthly Battle Pass rotation so the Item Shop NEVER duplicates Battle Pass items. */
export function getBattlePassItemIds(): Set<string> {
  const ids = new Set<string>();
  for (const rot of MONTHLY_PASS_ROTATIONS) {
    rot.skinIds.forEach((id) => ids.add(id));
    rot.pickaxeIds.forEach((id) => ids.add(id));
    rot.gliderIds.forEach((id) => ids.add(id));
    rot.backGearIds.forEach((id) => ids.add(id));
    rot.emoteIds.forEach((id) => ids.add(id));
  }
  BATTLE_PASS_TIERS.forEach((t) => {
    if (t.rewardType !== 'vbucks') ids.add(t.itemId);
  });
  return ids;
}

export const DEFAULT_LOADOUT: FighterLoadout = {
  skinId: 'jonesy_default',
  pickaxeId: 'px_default',
  gliderId: 'gl_blue_cruiser',
  backGearId: 'bg_none',
  auraId: 'aura_none',
  kicksId: 'kicks_none',
  cocktailId: 'ck_none',
  emoteId: 'em_boogie',
};

export const DAILY_QUESTS = [
  {
    id: 'q_chests',
    stat: 'chests' as const,
    title: 'Search Chests on the Island',
    label: 'Search Chests on the Island',
    target: 3,
    goal: 3,
    reward: '+450 XP',
  },
  {
    id: 'q_harvest',
    stat: 'harvest' as const,
    title: 'Harvest Wood, Brick, or Metal',
    label: 'Harvest Wood, Brick, or Metal',
    target: 120,
    goal: 120,
    reward: '+450 XP',
  },
  {
    id: 'q_elims',
    stat: 'elims' as const,
    title: 'Eliminate Opponents',
    label: 'Eliminate Opponents',
    target: 2,
    goal: 2,
    reward: '+100 V-Bucks',
  },
] as const;

export const SHADOW_PLAYER_HANDLES = [
  'TiltedKing',
  'PeelyBot99',
  'Jonesy_BR',
  'AuraSweat',
  'DriftRift',
  'MidasGold',
  'BriteBomber',
  'RavenX',
  'RubyDrops',
  'Renegade77',
  'CrystalBox',
  'SirenAim',
  'Fishstick_',
  'OmegaZero',
  'Sparkplug',
  'Meowscles',
  'BlackKnight01',
  'SaltySniper',
  'LootLlamaGG',
  'PleasantPro',
  'RetailRunner',
  'StormChaser8',
  'VictoryCrown',
  'Crank90s_',
  'BoxFightAce',
  'PumpHeadshot',
  'ScarClutch',
  'ChugJugHero',
  'BushCamper42',
  'SkyBaseBoss',
  'SlurpJuiceTTV',
  'FlossMaster',
  'BoogieBomb',
  'MiniShields',
  'PortAFort',
  'GreasyGrove',
  'LazyLagoon',
  'ShiftyShafts',
  'TomatoTown',
  'FatalFields',
  'DustyDepot',
  'RiskyReels',
  'PolarPeak',
  'SunnySteps',
  'SteamyStacks',
  'SweatySands',
  'CoralCastle',
  'HollyHedges',
  'MistyMeadows',
  'CraggyCliffs',
  'BoneyBurbs',
  'ConeyCross',
  'MegaCity_',
  'ZeroBuildGod',
  'ReloadDemon',
  'RebootReady',
  'GliderRedeploy',
  'StormFlip',
  'RiftToGo',
  'KevTheCube',
];

export const BOT_SKIN_POOL: SkinId[] = [
  'jonesy_default',
  'stw_commando',
  'blue_squire',
  'brite_bomber',
  'citadel_warden',
  'constructor_penny',
  'drift',
  'azure_mystic',
  'raven',
  'peely',
  'midas',
  'paragon_cape',
  'crimson_vanguard',
  'black_knight',
  'omega',
  'galaxy',
];

export const TUTORIAL_STEPS = [
  {
    step: 0,
    title: 'Drop & Explore Training Island',
    instruction: 'You drop with ONLY a Pickaxe [1]! Use W/A/S/D, Shift to Sprint, Ctrl to Slide, Q to Fire, C to Aim, and Space to Jump/Glide.',
    targetAction: 'move',
  },
  {
    step: 1,
    title: 'Harvest Materials With Your Pickaxe',
    instruction: 'Swing your Pickaxe [1] (Left-Click / J) at trees, rocks, and crates to gather Wood, Brick, and Metal.',
    targetAction: 'melee',
  },
  {
    step: 2,
    title: 'Loot Weapons & Open Gold Chests',
    instruction: 'Press [E]/[T] to pick up the Pistol or Assault Rifle & search Chests — Guns fill slots [2-6]!',
    targetAction: 'shoot',
  },
  {
    step: 3,
    title: 'Fortnite 4-Piece Building',
    instruction: 'Cycle [N] between Wall / Floor / Stairs / Roof Cone, swap material [V], and press [B] (or Q) to build!',
    targetAction: 'mobility_build',
  },
  {
    step: 4,
    title: 'Drink Shields & Meds',
    instruction: 'Pick up Mini/Big Shields or Medkits and press [H] to heal & shield up!',
    targetAction: 'heal',
  },
  {
    step: 5,
    title: 'Victory Training Complete',
    instruction: 'Eliminate the target bot inside the Storm Circle or practice free-building!',
    targetAction: 'finish',
  },
];

export function getSkinDef(skinId?: SkinId | string): WholeSkinDef {
  return SKIN_CATALOG.find((s) => s.id === skinId) ?? SKIN_CATALOG[0];
}

export function getPickaxeDef(pickaxeId?: string): PickaxeDef {
  return PICKAXES.find((p) => p.id === pickaxeId) ?? PICKAXES[0];
}

export function getGliderDef(gliderId?: string): GliderDef {
  return GLIDERS.find((g) => g.id === gliderId) ?? GLIDERS[0];
}

export function createInitialProfile(
  playerId: string,
  friendCode: string,
): PlayerProfile {
  return {
    playerId,
    friendCode,
    callsign: 'JONESY_01',
    onboarded: false,
    tutorialCompleted: false,
    vbucks: 1200,
    goldBars: 500,
    xp: 0,
    victoryCrowns: 0,
    wins: 0,
    elims: 0,
    unlockedItems: [
      'jonesy_default',
      'px_default',
      'gl_blue_cruiser',
      'bg_none',
      'aura_none',
      'kicks_none',
      'ck_none',
      'em_boogie',
    ],
    claimedPassTiers: [],
    claimedPassKeys: [],
    friends: [],
    lootPickupMode: 'manual',
    dailyProgress: { chests: 0, harvest: 0, elims: 0 },
    loadout: { ...DEFAULT_LOADOUT },
    heuristics: {
      aggression: 0.52,
      jumpRate: 0.35,
      kickRatio: 0.4,
      parryReflex: 0.3,
      dashFrequency: 0.38,
      matchesLogged: 0,
      limbKos: 0,
      knockdowns: 0,
      scars: 0,
      trophies: [],
      revengeRivals: [],
    },
  };
}
