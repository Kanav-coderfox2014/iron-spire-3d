import React, { useEffect, useMemo, useState } from 'react';
import {
  Backpack,
  Check,
  Footprints,
  GlassWater,
  Heart,
  Image as ImageIcon,
  Plus,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Smile,
  Sparkles,
  X,
} from 'lucide-react';
import {
  EMOTES,
  getBattlePassItemIds,
  GLIDERS,
  LOCKER_EXTRAS,
  PICKAXES,
  RARITY_COLORS,
  SKIN_CATALOG,
} from '../game/catalog';
import {
  EmoteId,
  GliderId,
  PickaxeId,
  PlayerProfile,
  RarityTier,
  SkinId,
} from '../game/types';
import { FighterAvatar } from './FighterAvatar';
import { FighterPreview3D } from './FighterPreview3D';

export type LockerShopTab = 'outfits' | 'gear' | 'extras' | 'shop';
type LockerSubTab =
  | 'outfit'
  | 'backbling'
  | 'pickaxe'
  | 'glider'
  | 'kicks'
  | 'aura'
  | 'cocktail'
  | 'loading_screen'
  | 'emote';
type SortMode = 'rarity' | 'name';

interface RigWorkshopModalProps {
  profile: PlayerProfile;
  initialTab?: LockerShopTab;
  onUpdateCallsign: (callsign: string) => void;
  onEquipSkin: (skinId: SkinId) => void;
  onEquipPickaxe: (pickaxeId: PickaxeId) => void;
  onEquipGlider: (gliderId: GliderId) => void;
  onEquipBackGear: (backGearId: string) => void;
  onEquipAura: (auraId: string) => void;
  onEquipKicks?: (kicksId: string) => void;
  onEquipCocktail?: (cocktailId: string) => void;
  onEquipLoadingScreen?: (loadingScreenId: string) => void;
  onEquipEmote: (emoteId: EmoteId) => void;
  onOpenShop?: () => void;
  onClose: () => void;
}

interface LockerTile {
  id: string;
  name: string;
  kind: LockerSubTab;
  rarity: RarityTier;
  price: number;
  passTier?: number;
  accent: string;
  secondary?: string;
  desc: string;
  setLabel: string;
  categoryLabel: string;
  skinId?: SkinId;
}

const RARITY_TILE_BG: Record<RarityTier, string> = {
  common: 'linear-gradient(155deg, #64748B 0%, #334155 100%)',
  uncommon: 'linear-gradient(155deg, #22C55E 0%, #14532D 100%)',
  rare: 'linear-gradient(155deg, #38BDF8 0%, #1E40AF 100%)',
  epic: 'linear-gradient(155deg, #C084FC 0%, #581C87 100%)',
  legendary: 'linear-gradient(155deg, #FBBF24 0%, #B45309 100%)',
  mythic: 'linear-gradient(155deg, #FEF08A 0%, #CA8A04 55%, #78350F 100%)',
};

const RARITY_ORDER: Record<RarityTier, number> = {
  mythic: 6,
  legendary: 5,
  epic: 4,
  rare: 3,
  uncommon: 2,
  common: 1,
};

const FAVORITES_KEY = 'fn_locker_favorites_v1';

function mapInitialTab(t: LockerShopTab): LockerSubTab {
  if (t === 'gear') return 'pickaxe';
  if (t === 'extras') return 'backbling';
  return 'outfit';
}

export const RigWorkshopModal: React.FC<RigWorkshopModalProps> = ({
  profile,
  initialTab = 'outfits',
  onUpdateCallsign,
  onEquipSkin,
  onEquipPickaxe,
  onEquipGlider,
  onEquipBackGear,
  onEquipAura,
  onEquipKicks,
  onEquipCocktail,
  onEquipLoadingScreen,
  onEquipEmote,
  onOpenShop,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<LockerSubTab>(() => mapInitialTab(initialTab));
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOpen, setSortOpen] = useState(false);
  const [sortMode, setSortMode] = useState<SortMode>('rarity');
  const [editingName, setEditingName] = useState(false);
  const [callsignDraft, setCallsignDraft] = useState(profile.callsign);
  const [previewPose, setPreviewPose] = useState<'idle' | 'emote' | 'pickaxe' | 'glider'>(() =>
    initialTab === 'gear' ? 'pickaxe' : initialTab === 'extras' ? 'emote' : 'idle',
  );
  const [selectedId, setSelectedId] = useState<string>(() => profile.loadout.skinId);
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FAVORITES_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // ignore storage quota errors
    }
  }, [favorites]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const unlockedSet = useMemo(() => new Set(profile.unlockedItems), [profile.unlockedItems]);
  const favoriteSet = useMemo(() => new Set(favorites), [favorites]);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const bpIds = useMemo(() => getBattlePassItemIds(), []);

  const allCatalogTiles = useMemo<Record<LockerSubTab, LockerTile[]>>(() => {
    const outfit: LockerTile[] = SKIN_CATALOG.map((s) => ({
      id: s.id,
      name: s.name,
      kind: 'outfit',
      rarity: s.rarity,
      price: s.vbucksPrice,
      passTier: s.passTier,
      accent: s.accent,
      secondary: s.primary,
      desc: s.desc,
      setLabel: bpIds.has(s.id)
        ? `Battle Pass Exclusive${s.passTier ? ` · Tier ${s.passTier}` : ''}`
        : s.vbucksPrice > 0
        ? 'Item Shop Series'
        : 'Original Recruit',
      categoryLabel: 'OUTFIT',
      skinId: s.id,
    }));
    const backbling: LockerTile[] = LOCKER_EXTRAS.filter((e) => e.category === 'backgear').map((e) => ({
      id: e.id,
      name: e.name,
      kind: 'backbling',
      rarity: e.rarity,
      price: e.vbucksPrice,
      accent: e.color,
      desc: e.desc,
      setLabel: bpIds.has(e.id) ? 'Battle Pass Back Bling' : 'Back Bling',
      categoryLabel: 'BACK BLING',
    }));
    const aura: LockerTile[] = LOCKER_EXTRAS.filter((e) => e.category === 'aura').map((e) => ({
      id: e.id,
      name: e.name,
      kind: 'aura',
      rarity: e.rarity,
      price: e.vbucksPrice,
      accent: e.color,
      desc: e.desc,
      setLabel: bpIds.has(e.id) ? 'Battle Pass Aura' : 'Aura & Contrail',
      categoryLabel: 'AURA',
    }));
    const kicks: LockerTile[] = LOCKER_EXTRAS.filter((e) => e.category === 'kicks').map((e) => ({
      id: e.id,
      name: e.name,
      kind: 'kicks',
      rarity: e.rarity,
      price: e.vbucksPrice,
      accent: e.color,
      desc: e.desc,
      setLabel: 'Sneakers / Kicks',
      categoryLabel: 'KICKS',
    }));
    const cocktail: LockerTile[] = LOCKER_EXTRAS.filter((e) => e.category === 'cocktail').map((e) => ({
      id: e.id,
      name: e.name,
      kind: 'cocktail',
      rarity: e.rarity,
      price: e.vbucksPrice,
      accent: e.color,
      secondary: e.secondaryColor,
      desc: e.desc,
      setLabel: bpIds.has(e.id) ? 'Battle Pass Cocktail' : 'Lobby Drink / Cocktail',
      categoryLabel: 'COCKTAIL',
    }));
    const loading_screen: LockerTile[] = LOCKER_EXTRAS.filter((e) => e.category === 'loading_screen').map((e) => ({
      id: e.id,
      name: e.name,
      kind: 'loading_screen',
      rarity: e.rarity,
      price: e.vbucksPrice,
      accent: e.color,
      secondary: e.secondaryColor,
      desc: e.desc,
      setLabel: bpIds.has(e.id) ? 'Battle Pass Loading Screen' : 'Island Loading Art',
      categoryLabel: 'LOADING',
    }));
    const pickaxe: LockerTile[] = PICKAXES.map((p) => ({
      id: p.id,
      name: p.name,
      kind: 'pickaxe',
      rarity: p.rarity,
      price: p.vbucksPrice,
      accent: p.headColor,
      secondary: p.accentColor,
      desc: p.desc,
      setLabel: bpIds.has(p.id) ? 'Battle Pass Pickaxe' : 'Harvesting Tool',
      categoryLabel: 'PICKAXE',
    }));
    const glider: LockerTile[] = GLIDERS.map((g) => ({
      id: g.id,
      name: g.name,
      kind: 'glider',
      rarity: g.rarity,
      price: g.vbucksPrice,
      accent: g.wingColor,
      secondary: g.trimColor,
      desc: g.desc,
      setLabel: bpIds.has(g.id) ? 'Battle Pass Glider' : 'Glider Sail',
      categoryLabel: 'GLIDER',
    }));
    const emote: LockerTile[] = EMOTES.map((em) => ({
      id: em.id,
      name: em.name,
      kind: 'emote',
      rarity: em.rarity,
      price: em.vbucksPrice,
      accent: '#FACC15',
      secondary: '#38BDF8',
      desc: em.desc,
      setLabel: bpIds.has(em.id) ? 'Battle Pass Emote' : 'Lobby & Victory Emote',
      categoryLabel: 'EMOTE',
    }));
    return { outfit, backbling, pickaxe, glider, kicks, aura, cocktail, loading_screen, emote };
  }, [bpIds]);

  // Locker strictly displays ONLY items the player already owns!
  const activeRawList = useMemo(() => {
    return allCatalogTiles[subTab].filter((item) => unlockedSet.has(item.id));
  }, [subTab, allCatalogTiles, unlockedSet]);

  const filteredTiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = activeRawList.filter((item) => {
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.rarity.toLowerCase().includes(q) &&
        !item.categoryLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      const fa = favoriteSet.has(a.id) ? 1 : 0;
      const fb = favoriteSet.has(b.id) ? 1 : 0;
      if (fa !== fb) return fb - fa;
      if (sortMode === 'name') return a.name.localeCompare(b.name);
      return RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity];
    });
  }, [activeRawList, searchQuery, sortMode, favoriteSet]);

  const inspectedItem = useMemo(() => {
    const inTab = activeRawList.find((x) => x.id === selectedId);
    if (inTab) return inTab;
    return filteredTiles[0] ?? activeRawList[0] ?? allCatalogTiles.outfit[0];
  }, [activeRawList, filteredTiles, selectedId, allCatalogTiles]);

  const previewLoadout = useMemo(() => {
    const base = { ...profile.loadout };
    if (!inspectedItem) return base;
    if (inspectedItem.kind === 'outfit' && inspectedItem.skinId) {
      base.skinId = inspectedItem.skinId;
    } else if (inspectedItem.kind === 'pickaxe') {
      base.pickaxeId = inspectedItem.id as PickaxeId;
    } else if (inspectedItem.kind === 'glider') {
      base.gliderId = inspectedItem.id as GliderId;
    } else if (inspectedItem.kind === 'backbling') {
      base.backGearId = inspectedItem.id;
    } else if (inspectedItem.kind === 'aura') {
      base.auraId = inspectedItem.id;
    } else if (inspectedItem.kind === 'kicks') {
      base.kicksId = inspectedItem.id;
    } else if (inspectedItem.kind === 'cocktail') {
      base.cocktailId = inspectedItem.id;
    } else if (inspectedItem.kind === 'loading_screen') {
      base.loadingScreenId = inspectedItem.id;
    } else if (inspectedItem.kind === 'emote') {
      base.emoteId = inspectedItem.id as EmoteId;
    }
    return base;
  }, [profile.loadout, inspectedItem]);

  const isEquipped = (item: LockerTile): boolean => {
    if (item.kind === 'outfit') return profile.loadout.skinId === item.id;
    if (item.kind === 'pickaxe') return profile.loadout.pickaxeId === item.id;
    if (item.kind === 'glider') return profile.loadout.gliderId === item.id;
    if (item.kind === 'backbling') return profile.loadout.backGearId === item.id;
    if (item.kind === 'aura') return profile.loadout.auraId === item.id;
    if (item.kind === 'kicks') return (profile.loadout.kicksId ?? 'kicks_none') === item.id;
    if (item.kind === 'cocktail') return (profile.loadout.cocktailId ?? 'ck_none') === item.id;
    if (item.kind === 'loading_screen') return (profile.loadout.loadingScreenId ?? 'ls_island_drop') === item.id;
    if (item.kind === 'emote') return profile.loadout.emoteId === item.id;
    return false;
  };

  const equipItem = (item: LockerTile) => {
    if (item.kind === 'outfit') onEquipSkin(item.id as SkinId);
    else if (item.kind === 'pickaxe') {
      setPreviewPose('pickaxe');
      onEquipPickaxe(item.id as PickaxeId);
    } else if (item.kind === 'glider') {
      setPreviewPose('glider');
      onEquipGlider(item.id as GliderId);
    } else if (item.kind === 'backbling') onEquipBackGear(item.id);
    else if (item.kind === 'aura') onEquipAura(item.id);
    else if (item.kind === 'kicks') onEquipKicks?.(item.id);
    else if (item.kind === 'cocktail') onEquipCocktail?.(item.id);
    else if (item.kind === 'loading_screen') onEquipLoadingScreen?.(item.id);
    else if (item.kind === 'emote') {
      setPreviewPose('emote');
      onEquipEmote(item.id as EmoteId);
    }
  };

  const headingByTab: Record<LockerSubTab, string> = {
    outfit: 'CHARACTER',
    backbling: 'BACK BLING',
    pickaxe: 'PICKAXE',
    glider: 'GLIDER',
    kicks: 'KICKS',
    aura: 'AURAS',
    cocktail: 'COCKTAILS',
    loading_screen: 'LOADING',
    emote: 'EMOTES',
  };

  const subTabs: Array<{ id: LockerSubTab; label: string }> = [
    { id: 'outfit', label: 'OUTFIT' },
    { id: 'backbling', label: 'BACK BLING' },
    { id: 'pickaxe', label: 'PICKAXE' },
    { id: 'glider', label: 'GLIDER' },
    { id: 'kicks', label: 'KICKS' },
    { id: 'aura', label: 'AURAS' },
    { id: 'cocktail', label: 'COCKTAILS' },
    { id: 'loading_screen', label: 'LOADING' },
    { id: 'emote', label: 'EMOTES' },
  ];

  const handleSwitchTab = (next: LockerSubTab) => {
    setSubTab(next);
    setSearchQuery('');
    if (next === 'pickaxe') {
      setPreviewPose('pickaxe');
      setSelectedId(profile.loadout.pickaxeId);
    } else if (next === 'glider') {
      setPreviewPose('glider');
      setSelectedId(profile.loadout.gliderId);
    } else if (next === 'emote') {
      setPreviewPose('emote');
      setSelectedId(profile.loadout.emoteId);
    } else if (next === 'backbling') {
      setPreviewPose('idle');
      setSelectedId(profile.loadout.backGearId);
    } else if (next === 'aura') {
      setPreviewPose('idle');
      setSelectedId(profile.loadout.auraId);
    } else if (next === 'kicks') {
      setPreviewPose('idle');
      setSelectedId(profile.loadout.kicksId ?? 'kicks_none');
    } else if (next === 'cocktail') {
      setPreviewPose('idle');
      setSelectedId(profile.loadout.cocktailId ?? 'ck_none');
    } else if (next === 'loading_screen') {
      setPreviewPose('idle');
      setSelectedId(profile.loadout.loadingScreenId ?? 'ls_island_drop');
    } else {
      setPreviewPose('idle');
      setSelectedId(profile.loadout.skinId);
    }
  };

  const activeFilterCount = sortMode !== 'rarity' ? 1 : 0;

  return (
    <div
      className="fixed inset-0 z-40 overflow-y-auto select-none text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Locker and Character Skins"
      data-testid="locker-modal"
      style={{
        background:
          'radial-gradient(circle at 26% 36%, #1479F2 0%, #0952B8 38%, #042E75 74%, #021842 100%)',
      }}
    >
      {/* Subtle diagonal Fortnite Locker sheen */}
      <div
        className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          backgroundImage:
            'repeating-linear-gradient(128deg, rgba(255,255,255,0.06) 0px, rgba(255,255,255,0.06) 2px, transparent 2px, transparent 68px)',
        }}
      />

      <div className="relative z-10 min-h-full w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-4 sm:py-6 flex flex-col">
        {/* Main Two-Column Locker Stage (matching Image 2) */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* LEFT: Open 3D Character Stage & Bottom-Left Rarity Metadata Block */}
          <div className="lg:col-span-5 flex flex-col justify-between min-h-[380px] sm:min-h-[520px]">
            {/* Top-left subtle pose buttons & V-Bucks indicator */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1">
                {(['idle', 'pickaxe', 'glider', 'emote'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPreviewPose(p)}
                    className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                      previewPose === p
                        ? 'bg-white text-[#04245C]'
                        : 'bg-[#031B4B]/60 text-sky-100 hover:bg-[#031B4B]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div className="rounded-lg bg-[#031B4B]/70 border border-white/15 px-3 py-1 flex items-center gap-1.5 font-mono-tabular text-xs font-bold">
                <span className="w-4 h-4 rounded-full bg-[#38BDF8] text-[#04245C] text-[10px] font-display font-black flex items-center justify-center">
                  V
                </span>
                {profile.vbucks.toLocaleString()}
              </div>
            </div>

            {/* Live Full-Height 3D Character Showcase */}
            <div className="flex-1 flex items-center justify-center my-2">
              <FighterPreview3D
                loadout={previewLoadout}
                width={310}
                height={370}
                pose={previewPose}
              />
            </div>

            {/* Bottom-Left Series / Rarity Info Block (Exact Image 2 Composition) */}
            {inspectedItem && (
              <div className="space-y-2.5 max-w-md">
                <div className="flex items-center gap-2">
                  <span
                    className="inline-block -skew-x-12 px-2.5 py-0.5 text-[11px] font-display font-black italic uppercase tracking-wider shadow"
                    style={{
                      backgroundColor: RARITY_COLORS[inspectedItem.rarity].hex,
                      color: inspectedItem.rarity === 'mythic' || inspectedItem.rarity === 'legendary' ? '#09132B' : '#FFFFFF',
                    }}
                  >
                    <span className="inline-block skew-x-12">{inspectedItem.rarity} SERIES</span>
                  </span>
                  <span className="font-display text-xs font-bold italic uppercase tracking-wider text-sky-100/90">
                    {inspectedItem.categoryLabel} · FORTNITE STYLE
                  </span>
                </div>

                <h2 className="font-display text-4xl sm:text-5xl font-black italic uppercase tracking-tight text-white leading-[0.92] drop-shadow-[0_4px_12px_rgba(0,0,0,0.45)]">
                  {inspectedItem.name}
                </h2>

                <p className="text-xs sm:text-sm text-sky-100/90 leading-snug">
                  {inspectedItem.desc}
                </p>
                <div className="text-xs text-sky-200/80">
                  {inspectedItem.setLabel}
                  {inspectedItem.passTier ? ` · Unlockable in Battle Pass` : ''}
                </div>

                <div className="pt-1 flex flex-wrap items-center gap-2 text-[11px]">
                  <span className="rounded-md bg-[#031B4B]/70 px-2 py-0.5 text-sky-100 font-semibold">
                    Battle Royale
                  </span>
                  <span className="rounded-md bg-[#031B4B]/70 px-2 py-0.5 text-sky-100 font-semibold">
                    Zero Build
                  </span>
                  <span className="rounded-md bg-[#031B4B]/70 px-2 py-0.5 text-sky-100 font-semibold">
                    Reload
                  </span>
                </div>

                {/* Primary Equip / Favorite Actions (Owned-Only Locker) */}
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="locker-equip-btn"
                    onClick={() => equipItem(inspectedItem)}
                    className={`rounded-lg px-5 py-2 font-display text-lg font-black italic uppercase tracking-wider cursor-pointer flex items-center gap-1.5 shadow-lg transition-transform active:scale-95 ${
                      isEquipped(inspectedItem)
                        ? 'bg-[#FACC15] text-[#09132B]'
                        : 'bg-white hover:bg-[#FACC15] text-[#04245C]'
                    }`}
                  >
                    {isEquipped(inspectedItem) && <Check className="w-4 h-4" />}
                    {isEquipped(inspectedItem) ? 'EQUIPPED' : 'EQUIP'}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleFavorite(inspectedItem.id)}
                    className={`rounded-lg p-2.5 cursor-pointer border transition-colors ${
                      favoriteSet.has(inspectedItem.id)
                        ? 'bg-rose-500 border-rose-300 text-white'
                        : 'bg-[#031B4B]/70 border-white/20 text-white/85 hover:border-white'
                    }`}
                    title={favoriteSet.has(inspectedItem.id) ? 'Remove Favorite' : 'Add Favorite'}
                    aria-label="Toggle Favorite"
                  >
                    <Heart className={`w-4 h-4 ${favoriteSet.has(inspectedItem.id) ? 'fill-current' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingName((v) => !v)}
                    className="rounded-lg border border-white/20 bg-[#031B4B]/70 hover:bg-[#031B4B] px-3 py-2 text-xs font-bold uppercase text-sky-100 cursor-pointer"
                  >
                    {editingName ? 'Close Name' : 'Edit Name'}
                  </button>
                </div>

                {editingName && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      maxLength={16}
                      value={callsignDraft}
                      onChange={(e) => setCallsignDraft(e.target.value)}
                      className="flex-1 rounded-lg border border-white/30 bg-[#031B4B]/90 px-3 py-1.5 font-display text-base font-bold uppercase text-white focus:border-[#FACC15] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateCallsign(callsignDraft.trim().toUpperCase().slice(0, 16) || 'JONESY_01');
                        setEditingName(false);
                      }}
                      className="rounded-lg bg-[#FACC15] text-[#04245C] px-3.5 py-1.5 font-display text-sm font-black uppercase cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT: CHARACTER Heading, Horizontal White Tabs, Search/Sort & 6-Column Square Grid */}
          <div className="lg:col-span-7 flex flex-col min-h-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-baseline gap-3">
                <h1 className="font-display text-4xl sm:text-5xl font-black italic uppercase tracking-tight text-white leading-none">
                  {headingByTab[subTab]}
                </h1>
                <span
                  data-testid="locker-owned-count"
                  className="rounded-full bg-[#031B4B]/75 border border-white/20 px-2.5 py-0.5 text-[10px] font-mono-tabular font-bold uppercase text-[#FACC15]"
                >
                  {activeRawList.length} OWNED
                </span>
              </div>
              <div className="flex items-center gap-2">
                {onOpenShop && (
                  <button
                    type="button"
                    data-testid="locker-open-shop-btn"
                    onClick={onOpenShop}
                    className="rounded-full bg-[#FACC15] hover:bg-[#FDE047] text-[#04245C] px-3.5 py-1.5 font-display text-xs font-black italic uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow transition-transform active:scale-95"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    ITEM SHOP
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-full bg-[#031B4B]/75 hover:bg-white hover:text-[#04245C] p-2 text-white cursor-pointer transition-colors"
                  aria-label="Close Locker"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Category Sub-Tabs (Image 2 Style: active crisp white pill) */}
            <div className="mt-3 flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {subTabs.map((t) => {
                const active = subTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    data-testid={`locker-tab-${t.id}`}
                    onClick={() => handleSwitchTab(t.id)}
                    className={`rounded-md px-2 py-1 font-display text-[11px] sm:text-xs font-black italic uppercase tracking-wide cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-[#04245C] shadow-md'
                        : 'text-sky-100/90 hover:bg-white/15 hover:text-white'
                    }`}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>

            {/* Search & Sort/Filter Controls (Image 2 Exact Bar) */}
            <div className="mt-3 flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-4 h-4 text-white/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search"
                  className="w-full rounded-full bg-[#031B4B]/55 border border-white/20 pl-9 pr-4 py-2 text-sm font-semibold text-white placeholder-sky-200/65 focus:border-white focus:outline-none"
                />
              </div>

              <button
                type="button"
                onClick={() => setSortOpen((v) => !v)}
                className="rounded-full bg-[#031B4B]/65 hover:bg-[#031B4B] border border-white/20 px-4 py-2 text-xs font-display font-black italic uppercase tracking-wider text-white flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                SORT AND FILTER
                {activeFilterCount > 0 && (
                  <span className="inline-flex items-center justify-center w-5 h-5 rounded-full bg-[#FACC15] text-[#04245C] font-mono-tabular text-[10px] font-black">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            </div>

            {sortOpen && (
              <div className="mt-2 rounded-xl bg-[#031B4B]/90 border border-white/20 p-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-sky-200 font-bold uppercase mr-1">Sort:</span>
                {(['rarity', 'name'] as const).map((sm) => (
                  <button
                    key={sm}
                    type="button"
                    onClick={() => setSortMode(sm)}
                    className={`rounded-md px-2.5 py-1 font-bold uppercase cursor-pointer ${
                      sortMode === sm ? 'bg-white text-[#04245C]' : 'bg-white/10 text-sky-100'
                    }`}
                  >
                    {sm}
                  </button>
                ))}
                <span className="ml-auto text-[11px] font-semibold text-sky-200/80">
                  Showing owned items only
                </span>
              </div>
            )}

            {/* Dense Rounded Square Tile Grid (Image 2 Iconic Skin Grid) */}
            <div className="mt-3 flex-1 max-h-[56vh] overflow-y-auto pr-1.5">
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5 pb-4">
                {filteredTiles.map((item) => {
                  const owned = unlockedSet.has(item.id);
                  const equipped = isEquipped(item);
                  const selected = inspectedItem?.id === item.id;
                  const fav = favoriteSet.has(item.id);

                  return (
                    <button
                      key={`${item.kind}-${item.id}`}
                      type="button"
                      data-testid={`locker-tile-${item.id}`}
                      onClick={() => setSelectedId(item.id)}
                      onDoubleClick={() => {
                        if (owned) equipItem(item);
                      }}
                      style={{ background: RARITY_TILE_BG[item.rarity] }}
                      className={`group relative aspect-square rounded-xl overflow-hidden cursor-pointer transition-transform focus:outline-none ${
                        selected
                          ? 'ring-[3px] ring-white shadow-[0_0_20px_rgba(255,255,255,0.75)] scale-[1.03] z-10'
                          : equipped
                          ? 'ring-[3px] ring-[#FACC15]'
                          : 'ring-1 ring-white/25 hover:ring-white/75 hover:scale-[1.02]'
                      }`}
                    >
                      {/* Full-bleed Skin Portrait or Stylized Cosmetic Icon */}
                      {item.skinId ? (
                        <div className="w-full h-full flex items-center justify-center p-1">
                          <FighterAvatar
                            loadout={{ ...profile.loadout, skinId: item.skinId }}
                            size={86}
                            transparentBg
                            className="w-full h-full"
                          />
                        </div>
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center p-2 pb-5 text-center relative">
                          <span className="absolute top-1.5 left-1.5 rounded bg-black/45 px-1 py-0.5 text-[7px] font-mono-tabular font-bold uppercase tracking-wider text-white">
                            {item.categoryLabel}
                          </span>
                          {item.kind === 'kicks' ? (
                            <Footprints
                              className="w-8 h-8 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                              style={{ color: item.accent === '#111827' ? '#FFFFFF' : item.accent }}
                            />
                          ) : item.kind === 'cocktail' ? (
                            <GlassWater
                              className="w-8 h-8 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                              style={{ color: item.accent === '#111827' ? '#FFFFFF' : item.accent }}
                            />
                          ) : item.kind === 'loading_screen' ? (
                            <div
                              className="w-full h-10 rounded-md border border-white/40 shadow-inner flex items-center justify-center mb-0.5"
                              style={{
                                background: `linear-gradient(135deg, ${item.accent} 0%, ${item.secondary ?? '#0F172A'} 100%)`,
                              }}
                            >
                              <ImageIcon className="w-5 h-5 text-white drop-shadow" />
                            </div>
                          ) : item.kind === 'backbling' ? (
                            <Backpack
                              className="w-8 h-8 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                              style={{ color: item.accent === '#111827' ? '#FFFFFF' : item.accent }}
                            />
                          ) : item.kind === 'emote' ? (
                            <Smile
                              className="w-8 h-8 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                              style={{ color: item.accent === '#111827' ? '#FFFFFF' : item.accent }}
                            />
                          ) : (
                            <Sparkles
                              className="w-8 h-8 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                              style={{ color: item.accent === '#111827' ? '#FFFFFF' : item.accent }}
                            />
                          )}
                          <span className="mt-1 rounded bg-black/40 px-1 py-0.5 text-[9px] font-display font-black uppercase leading-tight text-white drop-shadow line-clamp-2">
                            {item.name}
                          </span>
                        </div>
                      )}

                      {/* Top-right favorite heart */}
                      {fav && (
                        <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-white text-[#04245C] flex items-center justify-center shadow">
                          <Heart className="w-2.5 h-2.5 fill-current text-rose-500" />
                        </span>
                      )}

                      {/* Equipped checkmark badge */}
                      {equipped && (
                        <span className="absolute bottom-1.5 right-1.5 rounded-full bg-[#FACC15] text-[#04245C] w-5 h-5 flex items-center justify-center shadow font-black">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}

                      {/* Bottom name strip on hover / selection */}
                      {item.skinId && (
                        <span className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent pt-3 pb-1 px-1.5 text-[9px] font-display font-black uppercase tracking-wide text-white text-left truncate opacity-0 group-hover:opacity-100 transition-opacity">
                          {item.name}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {filteredTiles.length === 0 && (
                <div className="rounded-xl bg-[#031B4B]/55 border border-white/15 p-8 text-center space-y-3">
                  <div className="text-sky-100 text-sm font-semibold">
                    {searchQuery.trim()
                      ? `No owned ${headingByTab[subTab].toLowerCase()} match "${searchQuery}".`
                      : `You only see owned items here. Unlock more ${headingByTab[subTab].toLowerCase()} in the Item Shop or Battle Pass!`}
                  </div>
                  {onOpenShop && (
                    <button
                      type="button"
                      onClick={onOpenShop}
                      className="rounded-full bg-[#FACC15] hover:bg-[#FDE047] text-[#04245C] px-4 py-1.5 font-display text-xs font-black italic uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer shadow"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      BROWSE ITEM SHOP
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Bottom-Right Action Hint Bar (Image 2 Footer) */}
            <div className="mt-auto pt-3 flex items-center justify-end gap-4 text-xs font-bold text-white/90">
              {inspectedItem && unlockedSet.has(inspectedItem.id) && (
                <button
                  type="button"
                  onClick={() => equipItem(inspectedItem)}
                  className="hover:text-[#FACC15] cursor-pointer flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Equip
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-[#031B4B]/75 hover:bg-white hover:text-[#04245C] px-4 py-1.5 font-display text-sm font-black italic uppercase tracking-wider cursor-pointer transition-colors"
              >
                Back
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
