import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Backpack,
  Check,
  Clock,
  Flame,
  Footprints,
  Gift,
  GlassWater,
  Image as ImageIcon,
  Package,
  Pickaxe,
  Plane,
  Search,
  Shirt,
  Smile,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  EMOTES,
  GLIDERS,
  LOCKER_EXTRAS,
  PICKAXES,
  RARITY_COLORS,
  SHOP_BUNDLES,
  SKIN_CATALOG,
  getBattlePassItemIds,
  getGliderDef,
  getPickaxeDef,
  getSkinDef,
} from '../game/catalog';
import { computeGiftCartTotal } from '../game/rules';
import {
  EmoteId,
  FighterLoadout,
  GiftItem,
  GliderId,
  PickaxeId,
  PlayerProfile,
  RarityTier,
  ShopBundleDef,
  ShopBundleItem,
  SkinId,
} from '../game/types';
import { FighterAvatar } from './FighterAvatar';
import { FighterPreview3D, PreviewViewPreset } from './FighterPreview3D';

type ShopItemKind =
  | 'outfit'
  | 'pickaxe'
  | 'glider'
  | 'backbling'
  | 'kicks'
  | 'aura'
  | 'cocktail'
  | 'loading_screen'
  | 'emote';

type ShopFilter = 'all' | 'bundle' | 'sweaty' | ShopItemKind;

interface ShopTile {
  id: string;
  name: string;
  kind: ShopItemKind;
  rarity: RarityTier;
  price: number;
  accent: string;
  secondary?: string;
  desc: string;
  categoryLabel: string;
  skinId?: SkinId;
  tag?: string;
}

interface ItemShopModalProps {
  profile: PlayerProfile;
  initialGiftFriendId?: string | null;
  onBuyItem: (itemId: string, price: number) => void;
  onBuyBundle: (bundle: ShopBundleDef) => void;
  onEquipBundle: (bundle: ShopBundleDef) => void;
  onEquipSkin: (skinId: SkinId) => void;
  onEquipPickaxe: (pickaxeId: PickaxeId) => void;
  onEquipGlider: (gliderId: GliderId) => void;
  onEquipBackGear: (backGearId: string) => void;
  onEquipAura: (auraId: string) => void;
  onEquipKicks?: (kicksId: string) => void;
  onEquipCocktail?: (cocktailId: string) => void;
  onEquipLoadingScreen?: (loadingScreenId: string) => void;
  onEquipEmote: (emoteId: EmoteId) => void;
  onSendGiftCart: (
    friendId: string,
    items: GiftItem[],
  ) => Promise<{ ok: boolean; error?: string }>;
  onOpenLocker: () => void;
  onOpenBattlePass: () => void;
  onClose: () => void;
}

const CARD_BG_BY_RARITY: Record<RarityTier, string> = {
  common: 'linear-gradient(180deg, #475569 0%, #1E293B 100%)',
  uncommon: 'linear-gradient(180deg, #16A34A 0%, #052E16 100%)',
  rare: 'linear-gradient(180deg, #0EA5E9 0%, #0C4A6E 100%)',
  epic: 'linear-gradient(180deg, #9333EA 0%, #2E1065 100%)',
  legendary: 'linear-gradient(180deg, #F59E0B 0%, #78350F 100%)',
  mythic: 'linear-gradient(180deg, #FACC15 0%, #92400E 65%, #451A03 100%)',
};

const RARITY_BAR_COLOR: Record<RarityTier, string> = {
  common: '#94A3B8',
  uncommon: '#4ADE80',
  rare: '#38BDF8',
  epic: '#D946EF',
  legendary: '#FBBF24',
  mythic: '#FEF08A',
};

function VBuckCoin({ size = 18 }: { size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full bg-gradient-to-br from-[#E2E8F0] via-[#94A3B8] to-[#38BDF8] text-[#0A192F] font-display font-black italic shadow-inner shrink-0 border border-white/60"
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.62)) }}
      aria-hidden="true"
    >
      V
    </span>
  );
}

function getBundleItemMeta(item: ShopBundleItem): { name: string; label: string; color: string; rarity: RarityTier } {
  if (item.kind === 'skin') {
    const s = getSkinDef(item.itemId);
    return { name: s.name, label: 'Outfit', color: s.accent, rarity: s.rarity };
  }
  if (item.kind === 'pickaxe') {
    const p = getPickaxeDef(item.itemId);
    return { name: p.name, label: 'Pickaxe', color: p.headColor, rarity: p.rarity };
  }
  if (item.kind === 'glider') {
    const g = getGliderDef(item.itemId);
    return { name: g.name, label: 'Glider', color: g.wingColor, rarity: g.rarity };
  }
  if (item.kind === 'emote') {
    const e = EMOTES.find((x) => x.id === item.itemId);
    return { name: e?.name ?? item.itemId, label: 'Emote', color: '#FACC15', rarity: e?.rarity ?? 'rare' };
  }
  const ex = LOCKER_EXTRAS.find((x) => x.id === item.itemId);
  const labelMap: Record<string, string> = {
    backgear: 'Back Bling',
    aura: 'Aura',
    kicks: 'Kicks',
    cocktail: 'Cocktail',
    loading_screen: 'Loading',
  };
  return {
    name: ex?.name ?? item.itemId,
    label: labelMap[item.kind] ?? 'Gear',
    color: ex?.color ?? '#38BDF8',
    rarity: ex?.rarity ?? 'rare',
  };
}

function applyBundleToLoadout(base: FighterLoadout, bundle: ShopBundleDef): FighterLoadout {
  const next = { ...base };
  for (const it of bundle.items) {
    if (it.kind === 'skin') next.skinId = it.itemId as SkinId;
    else if (it.kind === 'pickaxe') next.pickaxeId = it.itemId as PickaxeId;
    else if (it.kind === 'glider') next.gliderId = it.itemId as GliderId;
    else if (it.kind === 'backgear') next.backGearId = it.itemId;
    else if (it.kind === 'aura') next.auraId = it.itemId;
    else if (it.kind === 'kicks') next.kicksId = it.itemId;
    else if (it.kind === 'cocktail') next.cocktailId = it.itemId;
    else if (it.kind === 'loading_screen') next.loadingScreenId = it.itemId;
    else if (it.kind === 'emote') next.emoteId = it.itemId as EmoteId;
  }
  return next;
}

function getCountdownLabel(): string {
  const now = new Date();
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  const diffMs = Math.max(0, midnight.getTime() - now.getTime());
  const hrs = Math.floor(diffMs / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);
  if (hrs >= 1) return `${hrs} HOURS`;
  return `${mins} MINS`;
}

function CosmeticArtwork({ item, size = 'md' }: { item: ShopTile; size?: 'sm' | 'md' | 'lg' }) {
  const iconCls =
    size === 'lg' ? 'w-16 h-16' : size === 'sm' ? 'w-10 h-10' : 'w-14 h-14';
  const color = item.accent === '#111827' ? '#F8FAFC' : item.accent;

  if (item.kind === 'loading_screen') {
    return (
      <div
        className={`${size === 'lg' ? 'w-44 h-24' : 'w-32 h-18'} rounded-lg border-2 border-white/45 shadow-2xl flex items-center justify-center`}
        style={{
          background: `linear-gradient(135deg, ${item.accent} 0%, ${item.secondary ?? '#0F172A'} 100%)`,
        }}
      >
        <ImageIcon className="w-8 h-8 text-white drop-shadow" />
      </div>
    );
  }

  if (item.kind === 'pickaxe') {
    if (item.id === 'px_branch_basher') {
      return (
        <svg viewBox="0 0 120 120" className={`${size === 'lg' ? 'w-32 h-32' : 'w-28 h-28'} drop-shadow-[0_12px_16px_rgba(0,0,0,0.7)]`}>
          <line x1="26" y1="100" x2="88" y2="28" stroke="#5C3A21" strokeWidth="9" strokeLinecap="round" />
          <polygon points="88,16 62,56 106,46" fill="#15803D" stroke="#052E16" strokeWidth="2" />
          <polygon points="74,30 48,66 94,58" fill="#16A34A" stroke="#052E16" strokeWidth="2" />
          <circle cx="80" cy="34" r="5" fill="#EF4444" />
          <circle cx="66" cy="52" r="5" fill="#FACC15" />
          <circle cx="88" cy="50" r="4.5" fill="#38BDF8" />
          <polygon points="94,10 97,18 106,19 99,24 101,32 94,27 87,32 89,24 82,19 91,18" fill="#FACC15" />
        </svg>
      );
    }
    if (item.id === 'px_patty_whacker') {
      return (
        <svg viewBox="0 0 120 120" className={`${size === 'lg' ? 'w-32 h-32' : 'w-28 h-28'} drop-shadow-[0_12px_16px_rgba(0,0,0,0.7)]`}>
          <rect x="30" y="54" width="12" height="58" rx="4" transform="rotate(38 36 82)" fill="#78350F" stroke="#1E293B" strokeWidth="2.5" />
          <polygon points="56,16 106,44 82,78 40,48" fill="#CBD5E1" stroke="#334155" strokeWidth="3" />
          <line x1="60" y1="30" x2="88" y2="48" stroke="#334155" strokeWidth="5" strokeLinecap="round" />
          <line x1="52" y1="42" x2="80" y2="60" stroke="#334155" strokeWidth="5" strokeLinecap="round" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 120 120" className={`${size === 'lg' ? 'w-32 h-32' : 'w-28 h-28'} drop-shadow-[0_12px_16px_rgba(0,0,0,0.7)]`}>
        <rect x="54" y="28" width="12" height="80" rx="4" transform="rotate(-38 60 70)" fill="#1E293B" stroke="#0F172A" strokeWidth="3" />
        <path
          d="M18 36 Q60 4 102 38 L86 52 Q58 26 30 48 Z"
          fill={color}
          stroke="#FFFFFF"
          strokeWidth="3"
        />
        <circle cx="58" cy="30" r="8" fill={item.secondary ?? '#FACC15'} stroke="#0F172A" strokeWidth="2.5" />
      </svg>
    );
  }

  if (item.kind === 'glider') {
    if (item.id === 'gl_flying_saucer') {
      return (
        <svg viewBox="0 0 150 96" className={`${size === 'lg' ? 'w-36 h-24' : 'w-32 h-22'} drop-shadow-[0_12px_16px_rgba(0,0,0,0.7)]`}>
          <polygon points="8,36 52,20 56,56 12,62" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2.5" />
          <polygon points="142,36 98,20 94,56 138,62" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2.5" />
          <rect x="50" y="26" width="50" height="30" rx="8" fill="#FACC15" stroke="#92400E" strokeWidth="2.5" />
          <rect x="56" y="46" width="14" height="26" rx="6" fill="#FDE047" stroke="#A16207" strokeWidth="2" />
          <rect x="80" y="46" width="14" height="26" rx="6" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 150 96" className={`${size === 'lg' ? 'w-36 h-24' : 'w-32 h-22'} drop-shadow-[0_12px_16px_rgba(0,0,0,0.65)]`}>
        <polygon points="6,46 58,14 92,14 144,46 92,62 58,62" fill={color} stroke="#FFFFFF" strokeWidth="3" />
        <polygon points="52,14 98,14 90,62 60,62" fill={item.secondary ?? '#1E293B'} opacity="0.9" />
        <line x1="75" y1="62" x2="75" y2="86" stroke="#E2E8F0" strokeWidth="3.5" />
        <line x1="56" y1="86" x2="94" y2="86" stroke="#FACC15" strokeWidth="5" strokeLinecap="round" />
      </svg>
    );
  }

  if (item.kind === 'kicks') {
    return (
      <svg viewBox="0 0 130 88" className={`${size === 'lg' ? 'w-32 h-22' : 'w-28 h-20'} drop-shadow-[0_10px_14px_rgba(0,0,0,0.7)]`}>
        <path d="M18 58 L28 18 L52 18 L66 42 L106 46 C116 48 118 62 112 68 L18 68 Z" fill={color} stroke="#FFFFFF" strokeWidth="3" strokeLinejoin="round" />
        <rect x="14" y="64" width="102" height="11" rx="4" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2.5" />
        <path d="M44 48 L72 52 L92 54" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
      </svg>
    );
  }

  if (item.kind === 'cocktail') {
    return (
      <svg viewBox="0 0 110 120" className={`${size === 'lg' ? 'w-28 h-28' : 'w-24 h-24'} drop-shadow-[0_10px_14px_rgba(0,0,0,0.65)]`}>
        <line x1="68" y1="16" x2="54" y2="62" stroke="#FACC15" strokeWidth="4.5" strokeLinecap="round" />
        <polygon points="24,34 86,34 55,74" fill={color} stroke="#FFFFFF" strokeWidth="3" />
        <rect x="52" y="74" width="6" height="28" fill="#E2E8F0" />
        <ellipse cx="55" cy="102" rx="22" ry="5.5" fill="#E2E8F0" />
        <circle cx="80" cy="30" r="8" fill={item.secondary ?? '#FACC15'} stroke="#FFFFFF" strokeWidth="2" />
      </svg>
    );
  }

  if (item.kind === 'backbling') {
    const svgCls = `${size === 'lg' ? 'w-32 h-32' : 'w-24 h-24'} drop-shadow-[0_10px_14px_rgba(0,0,0,0.7)]`;
    if (item.id === 'bg_sun_sprout') {
      return (
        <svg viewBox="0 0 110 120" className={svgCls}>
          <path d="M55 72 L55 38" stroke="#16A34A" strokeWidth="6" strokeLinecap="round" />
          <ellipse cx="42" cy="58" rx="12" ry="6" transform="rotate(-25 42 58)" fill="#22C55E" />
          <ellipse cx="68" cy="54" rx="12" ry="6" transform="rotate(25 68 54)" fill="#22C55E" />
          <circle cx="55" cy="30" r="18" fill="#FACC15" stroke="#CA8A04" strokeWidth="3" />
          <circle cx="55" cy="30" r="9" fill="#451A03" />
          <polygon points="36,72 74,72 68,104 42,104" fill="#B45309" stroke="#78350F" strokeWidth="3" />
          <rect x="32" y="68" width="46" height="8" rx="3" fill="#D97706" />
        </svg>
      );
    }
    if (item.id === 'bg_cuddle_bow') {
      return (
        <svg viewBox="0 0 130 110" className={svgCls}>
          <polygon points="56,56 32,96 46,98 62,62" fill="#DB2777" stroke="#FFFFFF" strokeWidth="2.5" />
          <polygon points="74,56 98,96 84,98 68,62" fill="#DB2777" stroke="#FFFFFF" strokeWidth="2.5" />
          <ellipse cx="38" cy="44" rx="28" ry="19" transform="rotate(-14 38 44)" fill="#EC4899" stroke="#FFFFFF" strokeWidth="3" />
          <ellipse cx="92" cy="44" rx="28" ry="19" transform="rotate(14 92 44)" fill="#EC4899" stroke="#FFFFFF" strokeWidth="3" />
          <circle cx="65" cy="46" r="12" fill="#F472B6" stroke="#FFFFFF" strokeWidth="3" />
        </svg>
      );
    }
    if (item.id === 'bg_love_wings' || item.id === 'bg_valkyrie_wings') {
      return (
        <svg viewBox="0 0 140 110" className={svgCls}>
          <path d="M68 62 L24 18 L10 38 L34 62 L18 76 L58 84 Z" fill={color} stroke="#FFFFFF" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M72 62 L116 18 L130 38 L106 62 L122 76 L82 84 Z" fill={color} stroke="#FFFFFF" strokeWidth="2.5" strokeLinejoin="round" />
          <rect x="64" y="48" width="12" height="32" rx="4" fill="#1E293B" />
        </svg>
      );
    }
    if (item.id === 'bg_ghost_portal') {
      return (
        <svg viewBox="0 0 120 120" className={svgCls}>
          <path d="M24 98 L24 54 A36 36 0 0 1 96 54 L96 98 Z" fill="#334155" stroke="#0F172A" strokeWidth="4" />
          <path d="M36 96 L36 56 A24 24 0 0 1 84 56 L84 96 Z" fill="#06B6D4" stroke="#A5F3FC" strokeWidth="3" />
          <circle cx="60" cy="58" r="11" fill="#ECFEFF" />
        </svg>
      );
    }
    if (item.id === 'bg_star_shield') {
      return (
        <svg viewBox="0 0 120 120" className={svgCls}>
          <circle cx="60" cy="60" r="44" fill={color} stroke="#E2E8F0" strokeWidth="7" />
          <polygon points="60,26 68,50 94,60 68,70 60,94 52,70 26,60 52,50" fill="#FACC15" stroke="#FFFFFF" strokeWidth="2" />
        </svg>
      );
    }
    if (item.id === 'bg_slurp_barrel_bg') {
      return (
        <svg viewBox="0 0 110 120" className={svgCls}>
          <rect x="28" y="24" width="54" height="72" rx="14" fill="#78350F" stroke="#451A03" strokeWidth="3" />
          <rect x="26" y="38" width="58" height="8" rx="2" fill="#1E293B" />
          <rect x="26" y="74" width="58" height="8" rx="2" fill="#1E293B" />
          <ellipse cx="55" cy="24" rx="22" ry="7" fill="#38BDF8" stroke="#E0F2FE" strokeWidth="2" />
          <rect x="50" y="54" width="10" height="12" rx="2" fill="#22D3EE" />
        </svg>
      );
    }
    return (
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 blur-2xl opacity-45 rounded-full" style={{ backgroundColor: color }} />
        <Backpack className={`${iconCls} relative drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]`} style={{ color }} />
      </div>
    );
  }

  if (item.kind === 'emote') {
    return (
      <div className="relative flex items-center justify-center">
        <div className="absolute inset-0 blur-2xl opacity-50 rounded-full" style={{ backgroundColor: color }} />
        <Smile className={`${iconCls} relative drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]`} style={{ color }} />
      </div>
    );
  }

  return (
    <div className="relative flex items-center justify-center">
      <div className="absolute inset-0 blur-2xl opacity-65 rounded-full" style={{ backgroundColor: color }} />
      <Sparkles className={`${iconCls} relative drop-shadow-[0_6px_12px_rgba(0,0,0,0.65)]`} style={{ color }} />
    </div>
  );
}

export const ItemShopModal: React.FC<ItemShopModalProps> = ({
  profile,
  initialGiftFriendId = null,
  onBuyItem,
  onBuyBundle,
  onEquipBundle,
  onEquipSkin,
  onEquipPickaxe,
  onEquipGlider,
  onEquipBackGear,
  onEquipAura,
  onEquipKicks,
  onEquipCocktail,
  onEquipLoadingScreen,
  onEquipEmote,
  onSendGiftCart,
  onOpenLocker,
  onOpenBattlePass,
  onClose,
}) => {
  const [filter, setFilter] = useState<ShopFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [countdown, setCountdown] = useState(() => getCountdownLabel());
  const [scrollProgress, setScrollProgress] = useState(0);
  const [inspectTarget, setInspectTarget] = useState<
    { type: 'item'; item: ShopTile } | { type: 'bundle'; bundle: ShopBundleDef } | null
  >(null);
  const [inspectPose, setInspectPose] = useState<'idle' | 'pickaxe' | 'glider' | 'emote'>('idle');
  const [inspectViewPreset, setInspectViewPreset] = useState<PreviewViewPreset>('full');
  const [giftFriendId, setGiftFriendId] = useState<string>(
    initialGiftFriendId || profile.friends[0]?.playerId || '',
  );
  const [giftCart, setGiftCart] = useState<GiftItem[]>([]);
  const [giftStatus, setGiftStatus] = useState<string | null>(null);
  const [sendingGift, setSendingGift] = useState(false);

  const featuredScrollRef = useRef<HTMLDivElement | null>(null);
  const lowerSectionsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getCountdownLabel()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inspectTarget) setInspectTarget(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectTarget, onClose]);

  const unlockedSet = useMemo(() => new Set(profile.unlockedItems), [profile.unlockedItems]);
  const bpIds = useMemo(() => getBattlePassItemIds(), []);

  // Strictly Shop-exclusive cosmetics — zero Battle Pass items allowed!
  const allShopTiles = useMemo<ShopTile[]>(() => {
    const outfits: ShopTile[] = SKIN_CATALOG.filter((s) => s.vbucksPrice > 0 && !bpIds.has(s.id)).map((s) => ({
      id: s.id,
      name: s.name,
      kind: 'outfit',
      rarity: s.rarity,
      price: s.vbucksPrice,
      accent: s.accent,
      secondary: s.primary,
      desc: s.desc,
      categoryLabel: s.sweaty ? 'SWEATY OUTFIT' : 'OUTFIT',
      skinId: s.id,
      tag: s.sweaty ? 'SWEATY' : undefined,
    }));
    const pickaxes: ShopTile[] = PICKAXES.filter((p) => p.vbucksPrice > 0 && !bpIds.has(p.id)).map((p) => ({
      id: p.id,
      name: p.name,
      kind: 'pickaxe',
      rarity: p.rarity,
      price: p.vbucksPrice,
      accent: p.headColor,
      secondary: p.accentColor,
      desc: p.desc,
      categoryLabel: 'PICKAXE',
    }));
    const gliders: ShopTile[] = GLIDERS.filter((g) => g.vbucksPrice > 0 && !bpIds.has(g.id)).map((g) => ({
      id: g.id,
      name: g.name,
      kind: 'glider',
      rarity: g.rarity,
      price: g.vbucksPrice,
      accent: g.wingColor,
      secondary: g.trimColor,
      desc: g.desc,
      categoryLabel: 'GLIDER',
    }));
    const backblings: ShopTile[] = LOCKER_EXTRAS.filter(
      (e) => e.category === 'backgear' && e.vbucksPrice > 0 && !bpIds.has(e.id),
    ).map((e) => ({
      id: e.id,
      name: e.name,
      kind: 'backbling',
      rarity: e.rarity,
      price: e.vbucksPrice,
      accent: e.color,
      desc: e.desc,
      categoryLabel: 'BACK BLING',
    }));
    const kicks: ShopTile[] = LOCKER_EXTRAS.filter(
      (e) => e.category === 'kicks' && e.vbucksPrice > 0 && !bpIds.has(e.id),
    ).map((e) => ({
      id: e.id,
      name: e.name,
      kind: 'kicks',
      rarity: e.rarity,
      price: e.vbucksPrice,
      accent: e.color,
      desc: e.desc,
      categoryLabel: 'KICKS',
    }));
    const auras: ShopTile[] = LOCKER_EXTRAS.filter(
      (e) => e.category === 'aura' && e.vbucksPrice > 0 && !bpIds.has(e.id),
    ).map((e) => ({
      id: e.id,
      name: e.name,
      kind: 'aura',
      rarity: e.rarity,
      price: e.vbucksPrice,
      accent: e.color,
      desc: e.desc,
      categoryLabel: 'AURA',
    }));
    const cocktails: ShopTile[] = LOCKER_EXTRAS.filter(
      (e) => e.category === 'cocktail' && e.vbucksPrice > 0 && !bpIds.has(e.id),
    ).map((e) => ({
      id: e.id,
      name: e.name,
      kind: 'cocktail',
      rarity: e.rarity,
      price: e.vbucksPrice,
      accent: e.color,
      secondary: e.secondaryColor,
      desc: e.desc,
      categoryLabel: 'COCKTAIL',
    }));
    const loadings: ShopTile[] = LOCKER_EXTRAS.filter(
      (e) => e.category === 'loading_screen' && e.vbucksPrice > 0 && !bpIds.has(e.id),
    ).map((e) => ({
      id: e.id,
      name: e.name,
      kind: 'loading_screen',
      rarity: e.rarity,
      price: e.vbucksPrice,
      accent: e.color,
      secondary: e.secondaryColor,
      desc: e.desc,
      categoryLabel: 'LOADING',
    }));
    const emotes: ShopTile[] = EMOTES.filter((e) => e.vbucksPrice > 0 && !bpIds.has(e.id)).map((e) => ({
      id: e.id,
      name: e.name,
      kind: 'emote',
      rarity: e.rarity,
      price: e.vbucksPrice,
      accent: '#FACC15',
      secondary: '#38BDF8',
      desc: e.desc,
      categoryLabel: 'EMOTE',
    }));

    return [...outfits, ...pickaxes, ...gliders, ...backblings, ...kicks, ...auras, ...cocktails, ...loadings, ...emotes];
  }, [bpIds]);

  const tileById = useMemo(() => {
    const m = new Map<string, ShopTile>();
    for (const t of allShopTiles) m.set(t.id, t);
    return m;
  }, [allShopTiles]);

  // Featured asymmetric masonry columns matching the user's screenshot!
  // Tall Hero Bundle/Skin Card paired beside 2 stacked half-height cards from the same set.
  const featuredColumns = useMemo(() => {
    const defs: Array<
      | { kind: 'tall-bundle'; bundleId: string; bgOverride?: string }
      | { kind: 'stack'; topId: string; bottomId: string; bgTop?: string; bgBottom?: string }
    > = [
      { kind: 'tall-bundle', bundleId: 'bundle_sweaty_trio', bgOverride: 'linear-gradient(180deg, #3F3F46 0%, #09090B 100%)' },
      { kind: 'stack', topId: 'px_star_wand', bottomId: 'kicks_air_rift', bgTop: 'linear-gradient(180deg, #EC4899 0%, #4A044E 100%)', bgBottom: 'linear-gradient(180deg, #38BDF8 0%, #0F172A 100%)' },
      { kind: 'tall-bundle', bundleId: 'bundle_yule_trooper', bgOverride: 'linear-gradient(180deg, #991B1B 0%, #3F0A0A 100%)' },
      { kind: 'stack', topId: 'px_branch_basher', bottomId: 'kicks_crimson_vel', bgTop: 'linear-gradient(180deg, #991B1B 0%, #2D0808 100%)', bgBottom: 'linear-gradient(180deg, #7F1D1D 0%, #1F0909 100%)' },
      { kind: 'tall-bundle', bundleId: 'bundle_clean_arena', bgOverride: 'linear-gradient(180deg, #F43F5E 0%, #4C0519 100%)' },
      { kind: 'stack', topId: 'px_ice_breaker', bottomId: 'bg_sun_sprout', bgTop: 'linear-gradient(180deg, #0EA5E9 0%, #082F49 100%)', bgBottom: 'linear-gradient(180deg, #16A34A 0%, #052E16 100%)' },
      { kind: 'tall-bundle', bundleId: 'bundle_durrr_burger', bgOverride: 'linear-gradient(180deg, #F59E0B 0%, #92400E 55%, #451A03 100%)' },
      { kind: 'stack', topId: 'px_patty_whacker', bottomId: 'gl_flying_saucer', bgTop: 'linear-gradient(180deg, #FBBF24 0%, #B45309 100%)', bgBottom: 'linear-gradient(180deg, #F59E0B 0%, #92400E 100%)' },
      { kind: 'tall-bundle', bundleId: 'bundle_dread_fate', bgOverride: 'linear-gradient(180deg, #6B21A8 0%, #1E1036 100%)' },
      { kind: 'stack', topId: 'px_crimson_scythe', bottomId: 'bg_ghost_portal', bgTop: 'linear-gradient(180deg, #581C87 0%, #170B2C 100%)', bgBottom: 'linear-gradient(180deg, #4C1D95 0%, #150A2A 100%)' },
      { kind: 'tall-bundle', bundleId: 'bundle_golden_lynx', bgOverride: 'linear-gradient(180deg, #EAB308 0%, #713F12 65%, #18181B 100%)' },
      { kind: 'stack', topId: 'kicks_royal_crown', bottomId: 'bg_love_wings' },
      { kind: 'tall-bundle', bundleId: 'bundle_sakura_queen', bgOverride: 'linear-gradient(180deg, #EC4899 0%, #831843 100%)' },
      { kind: 'stack', topId: 'gl_sakura_petal', bottomId: 'kicks_sakura_lows' },
      { kind: 'tall-bundle', bundleId: 'bundle_neon_brawler', bgOverride: 'linear-gradient(180deg, #06B6D4 0%, #1E1B4B 100%)' },
      { kind: 'stack', topId: 'px_cyber_blade', bottomId: 'kicks_neon_drift' },
    ];
    return defs;
  }, []);

  const handleFeaturedScroll = () => {
    const el = featuredScrollRef.current;
    if (!el) return;
    const max = Math.max(1, el.scrollWidth - el.clientWidth);
    setScrollProgress(Math.min(1, el.scrollLeft / max));
  };

  const scrollFeaturedRight = () => {
    const el = featuredScrollRef.current;
    if (!el) return;
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 16) {
      el.scrollTo({ left: 0, behavior: 'smooth' });
    } else {
      el.scrollBy({ left: 460, behavior: 'smooth' });
    }
  };

  const queryLower = searchQuery.trim().toLowerCase();

  const visibleBundles = useMemo(() => {
    if (filter !== 'all' && filter !== 'bundle' && filter !== 'sweaty') return [];
    const baseList =
      filter === 'sweaty'
        ? SHOP_BUNDLES.filter((b) => b.id === 'bundle_sweaty_trio' || b.id === 'bundle_clean_arena')
        : SHOP_BUNDLES;
    if (!queryLower) return baseList;
    return baseList.filter(
      (b) =>
        b.name.toLowerCase().includes(queryLower) ||
        b.desc.toLowerCase().includes(queryLower) ||
        b.items.some((it) => getBundleItemMeta(it).name.toLowerCase().includes(queryLower)),
    );
  }, [filter, queryLower]);

  const visibleItems = useMemo(() => {
    if (filter === 'bundle') return [];
    return allShopTiles.filter((t) => {
      if (filter === 'sweaty') {
        if (t.kind !== 'outfit' || !t.skinId || !getSkinDef(t.skinId).sweaty) return false;
      } else if (filter !== 'all' && t.kind !== filter) {
        return false;
      }
      if (
        queryLower &&
        !t.name.toLowerCase().includes(queryLower) &&
        !t.categoryLabel.toLowerCase().includes(queryLower) &&
        !t.rarity.toLowerCase().includes(queryLower)
      ) {
        return false;
      }
      return true;
    });
  }, [allShopTiles, filter, queryLower]);

  const groupedSections = useMemo(() => {
    const byKind = (kinds: ShopItemKind[]) => visibleItems.filter((t) => kinds.includes(t.kind));
    const sweatyOutfits = visibleItems.filter((t) => t.kind === 'outfit' && t.skinId && getSkinDef(t.skinId).sweaty);
    const otherOutfits = visibleItems.filter((t) => t.kind === 'outfit' && !(t.skinId && getSkinDef(t.skinId).sweaty));
    return [
      { id: 'sweaty', title: 'SWEATY SKINS · COMPETITIVE ICONS', items: sweatyOutfits },
      { id: 'outfits', title: 'OUTFITS & CHARACTERS', items: otherOutfits },
      { id: 'kicks', title: 'KICKS & DRIP', items: byKind(['kicks']) },
      { id: 'pickaxes', title: 'PICKAXES & HARVESTING TOOLS', items: byKind(['pickaxe']) },
      { id: 'gliders', title: 'GLIDERS & SAILS', items: byKind(['glider']) },
      { id: 'backblings', title: 'BACK BLINGS & AURAS', items: byKind(['backbling', 'aura']) },
      { id: 'extras', title: 'COCKTAILS, EMOTES & LOADING SCREENS', items: byKind(['cocktail', 'emote', 'loading_screen']) },
    ].filter((sec) => sec.items.length > 0);
  }, [visibleItems]);

  const giftTotal = computeGiftCartTotal(giftCart);

  const addItemToGiftCart = (item: ShopTile) => {
    const catMap: Record<ShopItemKind, GiftItem['category']> = {
      outfit: 'Skin',
      pickaxe: 'Pickaxe',
      glider: 'Glider',
      backbling: 'Back Bling',
      kicks: 'Kicks',
      aura: 'Aura',
      cocktail: 'Cocktail',
      loading_screen: 'Aura',
      emote: 'Emote',
    };
    setGiftCart((prev) =>
      prev.some((x) => x.itemId === item.id)
        ? prev
        : [...prev, { itemId: item.id, name: item.name, category: catMap[item.kind], price: item.price }],
    );
    setGiftStatus(null);
  };

  const handleDispatchGift = async () => {
    if (!giftFriendId) {
      setGiftStatus('Add a Squad friend first to send gifts.');
      return;
    }
    if (giftCart.length === 0) return;
    if (profile.vbucks < giftTotal) {
      setGiftStatus('Not enough V-Bucks for this gift cart.');
      return;
    }
    setSendingGift(true);
    const res = await onSendGiftCart(giftFriendId, giftCart);
    setSendingGift(false);
    if (res.ok) {
      setGiftCart([]);
      setGiftStatus('Gift delivered to your Squad friend!');
    } else {
      setGiftStatus(res.error || 'Could not send gift.');
    }
  };

  const equipSingleItem = (item: ShopTile) => {
    if (item.kind === 'outfit') onEquipSkin(item.id as SkinId);
    else if (item.kind === 'pickaxe') onEquipPickaxe(item.id as PickaxeId);
    else if (item.kind === 'glider') onEquipGlider(item.id as GliderId);
    else if (item.kind === 'backbling') onEquipBackGear(item.id);
    else if (item.kind === 'aura') onEquipAura(item.id);
    else if (item.kind === 'kicks') onEquipKicks?.(item.id);
    else if (item.kind === 'cocktail') onEquipCocktail?.(item.id);
    else if (item.kind === 'loading_screen') onEquipLoadingScreen?.(item.id);
    else if (item.kind === 'emote') onEquipEmote(item.id as EmoteId);
  };

  const isSingleEquipped = (item: ShopTile): boolean => {
    if (item.kind === 'outfit') return profile.loadout.skinId === item.id;
    if (item.kind === 'pickaxe') return profile.loadout.pickaxeId === item.id;
    if (item.kind === 'glider') return profile.loadout.gliderId === item.id;
    if (item.kind === 'backbling') return profile.loadout.backGearId === item.id;
    if (item.kind === 'aura') return profile.loadout.auraId === item.id;
    if (item.kind === 'kicks') return (profile.loadout.kicksId ?? 'kicks_none') === item.id;
    if (item.kind === 'cocktail') return (profile.loadout.cocktailId ?? 'ck_none') === item.id;
    if (item.kind === 'loading_screen') return (profile.loadout.loadingScreenId ?? 'ls_island_drop') === item.id;
    return profile.loadout.emoteId === item.id;
  };

  const openInspectItem = (item: ShopTile) => {
    setInspectTarget({ type: 'item', item });
    setInspectPose(
      item.kind === 'pickaxe' ? 'pickaxe' : item.kind === 'glider' ? 'glider' : item.kind === 'emote' ? 'emote' : 'idle',
    );
    setInspectViewPreset(
      item.kind === 'kicks' ? 'feet' : item.kind === 'backbling' ? 'back' : 'full',
    );
  };

  const openInspectBundle = (bundle: ShopBundleDef) => {
    setInspectTarget({ type: 'bundle', bundle });
    setInspectPose('idle');
    setInspectViewPreset('full');
  };

  const previewLoadout = useMemo<FighterLoadout>(() => {
    if (!inspectTarget) return profile.loadout;
    if (inspectTarget.type === 'bundle') {
      return applyBundleToLoadout(profile.loadout, inspectTarget.bundle);
    }
    const it = inspectTarget.item;
    const next = { ...profile.loadout };
    if (it.kind === 'outfit' && it.skinId) next.skinId = it.skinId;
    else if (it.kind === 'pickaxe') next.pickaxeId = it.id as PickaxeId;
    else if (it.kind === 'glider') next.gliderId = it.id as GliderId;
    else if (it.kind === 'backbling') next.backGearId = it.id;
    else if (it.kind === 'aura') next.auraId = it.id;
    else if (it.kind === 'kicks') next.kicksId = it.id;
    else if (it.kind === 'cocktail') next.cocktailId = it.id;
    else if (it.kind === 'loading_screen') next.loadingScreenId = it.id;
    else if (it.kind === 'emote') next.emoteId = it.id as EmoteId;
    return next;
  }, [inspectTarget, profile.loadout]);

  const filterChips: Array<{ id: ShopFilter; label: string; icon: React.ReactNode }> = [
    { id: 'all', label: 'ALL', icon: <Sparkles className="w-3 h-3" /> },
    { id: 'sweaty', label: 'SWEATY', icon: <Flame className="w-3 h-3" /> },
    { id: 'bundle', label: `BUNDLES (${SHOP_BUNDLES.length})`, icon: <Package className="w-3 h-3" /> },
    { id: 'outfit', label: 'OUTFITS', icon: <Shirt className="w-3 h-3" /> },
    { id: 'kicks', label: 'KICKS', icon: <Footprints className="w-3 h-3" /> },
    { id: 'pickaxe', label: 'PICKAXES', icon: <Pickaxe className="w-3 h-3" /> },
    { id: 'glider', label: 'GLIDERS', icon: <Plane className="w-3 h-3" /> },
    { id: 'backbling', label: 'BACK BLING', icon: <Backpack className="w-3 h-3" /> },
    { id: 'aura', label: 'AURAS', icon: <Sparkles className="w-3 h-3" /> },
    { id: 'cocktail', label: 'COCKTAILS', icon: <GlassWater className="w-3 h-3" /> },
    { id: 'emote', label: 'EMOTES', icon: <Smile className="w-3 h-3" /> },
    { id: 'loading_screen', label: 'LOADING', icon: <ImageIcon className="w-3 h-3" /> },
  ];

  const getBundleStats = (bundle: ShopBundleDef) => {
    const ownedCount = bundle.items.filter((x) => unlockedSet.has(x.itemId)).length;
    const allOwned = ownedCount === bundle.items.length;
    const savings = Math.max(0, bundle.originalPrice - bundle.priceVbucks);
    return { ownedCount, allOwned, savings };
  };

  return (
    <div
      className="fixed inset-0 z-40 overflow-y-auto select-none text-white"
      role="dialog"
      aria-modal="true"
      aria-label="Fortnite Item Shop"
      data-testid="item-shop-modal"
      style={{
        background: 'linear-gradient(155deg, #27324D 0%, #17233E 44%, #0C152B 100%)',
      }}
    >
      {/* Classic Fortnite Diagonal Architectural Backdrop Stripes */}
      <div
        className="pointer-events-none fixed inset-0 opacity-30"
        style={{
          backgroundImage:
            'repeating-linear-gradient(118deg, rgba(10,16,32,0.55) 0px, rgba(10,16,32,0.55) 26px, transparent 26px, transparent 84px)',
        }}
      />
      <div
        className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          background:
            'radial-gradient(ellipse at 25% 18%, rgba(56,189,248,0.22) 0%, transparent 55%), radial-gradient(ellipse at 82% 12%, rgba(168,85,247,0.18) 0%, transparent 45%)',
        }}
      />
      {/* Left cyan vertical accent bar matching screenshot */}
      <div className="pointer-events-none fixed left-0 top-[14%] h-24 w-1.5 bg-[#67E8F9] shadow-[0_0_16px_rgba(103,232,249,0.8)]" />

      {/* Top Navigation Header Bar (Exact Fortnite Item Shop Bar) */}
      <header className="sticky top-0 z-30 h-14 px-3 sm:px-6 flex items-center justify-between gap-2 bg-[#131C32]/90 border-b border-white/10 shadow-lg">
        {/* Left Squad Counter Badge */}
        <div className="flex items-center gap-2">
          <div className="rounded bg-[#2563EB] px-2.5 py-1 flex items-center gap-1.5 shadow border border-white/20">
            <Users className="w-3.5 h-3.5 text-white" />
            <span className="font-mono-tabular text-xs font-black">{profile.friends.length || 1}</span>
          </div>
          <span className="hidden md:inline-block font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-sky-200/80">
            {allShopTiles.length} ITEMS · {SHOP_BUNDLES.length} BUNDLES
          </span>
        </div>

        {/* Center Top Navigation Tabs */}
        <nav className="flex items-center gap-1 sm:gap-2 font-display text-xs sm:text-sm font-black uppercase tracking-wider">
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-1.5 text-white/80 hover:text-white cursor-pointer transition-colors"
          >
            PLAY
          </button>
          <button
            type="button"
            onClick={onOpenBattlePass}
            className="px-2.5 py-1.5 text-white/80 hover:text-white cursor-pointer transition-colors whitespace-nowrap"
          >
            BATTLE PASS
          </button>
          <button
            type="button"
            data-testid="shop-nav-locker"
            onClick={onOpenLocker}
            className="px-2.5 py-1.5 text-white/80 hover:text-white cursor-pointer transition-colors"
          >
            LOCKER
          </button>
          <span
            className="px-3.5 py-1.5 bg-white text-[#0D1A33] font-black shadow-md -skew-x-12 inline-block"
          >
            <span className="skew-x-12 inline-block whitespace-nowrap">ITEM SHOP</span>
          </span>
        </nav>

        {/* Right V-Bucks Box & Close */}
        <div className="flex items-center gap-2">
          <div
            data-testid="shop-vbucks-balance"
            className="rounded bg-[#1D4ED8] border border-[#60A5FA]/60 px-2.5 py-1 flex items-center gap-1.5 shadow-md"
          >
            <VBuckCoin size={18} />
            <span className="font-mono-tabular text-xs sm:text-sm font-black tracking-wide">
              {profile.vbucks.toLocaleString()}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Item Shop"
            className="rounded bg-[#1E293B]/90 hover:bg-white hover:text-[#0C152B] p-1.5 text-white border border-white/20 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      <main className="relative z-10 max-w-[1460px] mx-auto px-4 sm:px-8 pt-5 pb-20">
        {/* === FEATURED HERO MASONRY ROW (Matching User Screenshot!) === */}
        <section aria-label="Featured Item Shop">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-baseline gap-3">
              <h1 className="font-display text-3xl sm:text-4xl font-black italic uppercase tracking-tight text-white drop-shadow-[0_3px_10px_rgba(0,0,0,0.55)]">
                FEATURED
              </h1>
              <span className="flex items-center gap-1.5 font-display text-sm sm:text-base font-black italic uppercase text-[#67E8F9] tracking-wide">
                <Clock className="w-4 h-4" />
                {countdown}
              </span>
            </div>
            <span className="rounded-full bg-black/45 border border-white/15 px-3 py-1 text-[10px] font-mono-tabular font-bold text-[#FACC15] uppercase tracking-wider">
              Battle Pass Skins Never Sold Here
            </span>
          </div>

          <div className="relative">
            {/* Horizontal asymmetric carousel */}
            <div
              ref={featuredScrollRef}
              onScroll={handleFeaturedScroll}
              className="flex gap-3.5 overflow-x-auto no-scrollbar pb-3 pr-14 scroll-smooth"
            >
              {featuredColumns.map((col, idx) => {
                if (col.kind === 'tall-bundle') {
                  const bundle = SHOP_BUNDLES.find((b) => b.id === col.bundleId);
                  if (!bundle) return null;
                  const heroSkinItem = bundle.items.find((x) => x.kind === 'skin');
                  const heroSkinId = (heroSkinItem?.itemId as SkinId) ?? 'shop_yule_trooper';
                  const { allOwned, ownedCount } = getBundleStats(bundle);
                  const heroSkin = getSkinDef(heroSkinId);
                  return (
                    <button
                      key={`feat-tall-${bundle.id}`}
                      type="button"
                      data-testid={`featured-bundle-${bundle.id}`}
                      onClick={() => openInspectBundle(bundle)}
                      style={{ background: col.bgOverride ?? CARD_BG_BY_RARITY[bundle.rarity] }}
                      className="group relative w-[224px] h-[396px] shrink-0 overflow-hidden text-left shadow-[0_14px_30px_rgba(0,0,0,0.55)] border-2 border-white/15 hover:border-[#FACC15] hover:scale-[1.015] transition-all cursor-pointer flex flex-col justify-between"
                    >
                      {/* Skewed Yellow Callout Tag (exact Fortnite style!) */}
                      <div className="relative z-20 p-2">
                        <span className="inline-block -skew-x-12 bg-[#FEF08A] text-[#0A1020] px-2.5 py-0.5 font-display text-[11px] font-black italic uppercase tracking-wider shadow-md border border-black/15">
                          <span className="inline-block skew-x-12">{bundle.tag}</span>
                        </span>
                      </div>

                      {/* Subtle radial spotlight behind character */}
                      <div
                        className="pointer-events-none absolute inset-x-0 top-10 h-64 opacity-50 blur-2xl"
                        style={{
                          background: `radial-gradient(circle, ${bundle.accentColor} 0%, transparent 70%)`,
                        }}
                      />

                      {/* Full-height stylized character portrait */}
                      <div className="relative z-10 flex-1 flex items-center justify-center -mt-4 overflow-hidden">
                        <FighterAvatar
                          loadout={applyBundleToLoadout(profile.loadout, bundle)}
                          size={215}
                          transparentBg
                          className="w-[215px] h-[250px] scale-[1.08] group-hover:scale-[1.13] transition-transform duration-300"
                        />
                      </div>

                      {/* Bottom Diagonal Rarity Strip + Charcoal Title + Black Price Strip */}
                      <div className="relative z-20">
                        <div
                          className="px-3 py-2 border-t-[4px] flex flex-col"
                          style={{
                            borderColor: RARITY_BAR_COLOR[bundle.rarity],
                            background: 'linear-gradient(180deg, rgba(25,28,38,0.96) 0%, rgba(16,18,26,0.99) 100%)',
                          }}
                        >
                          <span className="font-mono-tabular text-[9px] font-bold uppercase tracking-wider text-sky-300/90 leading-none mb-0.5">
                            {bundle.items.length}-ITEM BUNDLE · {heroSkin.bodyType === 'female' ? '♀' : '♂'} {heroSkin.name}
                          </span>
                          <span className="font-display text-lg font-black italic uppercase leading-tight text-white truncate">
                            {bundle.name}
                          </span>
                        </div>
                        <div className="bg-black/95 px-3 py-1.5 flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono-tabular font-bold text-[#FDE047] line-through opacity-75">
                            {allOwned ? '' : `${bundle.originalPrice.toLocaleString()}`}
                          </span>
                          {allOwned ? (
                            <span className="flex items-center gap-1 font-display text-xs font-black italic uppercase text-emerald-400">
                              <Check className="w-3.5 h-3.5" /> OWNED
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5 font-mono-tabular text-sm font-black text-white">
                              {ownedCount > 0 && (
                                <span className="text-[9px] text-emerald-300 font-bold mr-1">
                                  {ownedCount}/{bundle.items.length}
                                </span>
                              )}
                              {bundle.priceVbucks.toLocaleString()}
                              <VBuckCoin size={17} />
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                }

                const topItem = tileById.get(col.topId);
                const bottomItem = tileById.get(col.bottomId);
                return (
                  <div key={`feat-stack-${idx}`} className="w-[208px] h-[396px] shrink-0 flex flex-col gap-3">
                    {[
                      { item: topItem, bg: col.bgTop },
                      { item: bottomItem, bg: col.bgBottom },
                    ].map(({ item, bg }, subIdx) => {
                      if (!item) return null;
                      const owned = unlockedSet.has(item.id);
                      return (
                        <button
                          key={`feat-sub-${item.id}-${subIdx}`}
                          type="button"
                          data-testid={`shop-card-${item.id}`}
                          onClick={() => openInspectItem(item)}
                          style={{ background: bg ?? CARD_BG_BY_RARITY[item.rarity] }}
                          className="group relative flex-1 overflow-hidden text-left shadow-[0_10px_22px_rgba(0,0,0,0.48)] border-2 border-white/15 hover:border-[#FACC15] hover:scale-[1.02] transition-all cursor-pointer flex flex-col justify-between"
                        >
                          <div className="absolute top-1.5 left-1.5 z-20 rounded bg-black/50 px-1.5 py-0.5 text-[8px] font-mono-tabular font-bold uppercase tracking-wider text-sky-100">
                            {item.categoryLabel}
                          </div>
                          <div className="flex-1 flex items-center justify-center p-2 pt-5 group-hover:scale-110 transition-transform duration-300">
                            <CosmeticArtwork item={item} size="md" />
                          </div>
                          <div>
                            <div
                              className="px-2.5 py-1 border-t-[3px]"
                              style={{
                                borderColor: RARITY_BAR_COLOR[item.rarity],
                                background: 'rgba(18,22,32,0.96)',
                              }}
                            >
                              <div className="font-display text-sm font-black italic uppercase text-white truncate">
                                {item.name}
                              </div>
                            </div>
                            <div className="bg-black/95 px-2.5 py-1 flex items-center justify-end gap-1.5">
                              {owned ? (
                                <span className="flex items-center gap-1 font-display text-[11px] font-black italic uppercase text-emerald-400">
                                  <Check className="w-3 h-3" /> OWNED
                                </span>
                              ) : (
                                <>
                                  <span className="font-mono-tabular text-xs font-black text-white">
                                    {item.price.toLocaleString()}
                                  </span>
                                  <VBuckCoin size={15} />
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>

            {/* Right-Side Blue Circular Arrow Button (Exact Screenshot Match!) */}
            <button
              type="button"
              onClick={scrollFeaturedRight}
              aria-label="Scroll Featured Shop Right"
              className="hidden sm:flex absolute right-1 top-1/2 -translate-y-1/2 z-20 w-12 h-12 rounded-full bg-[#2563EB] hover:bg-[#3B82F6] border-2 border-[#93C5FD] shadow-[0_8px_24px_rgba(37,99,235,0.65)] items-center justify-center text-white cursor-pointer transition-transform active:scale-95"
            >
              <ArrowRight className="w-6 h-6 stroke-[3]" />
            </button>
          </div>

          {/* Horizontal Blue Progress Bar underneath Featured */}
          <div className="mt-1 mx-auto max-w-[920px] h-1.5 rounded-full bg-[#0A1328] overflow-hidden border border-white/10">
            <div
              className="h-full bg-gradient-to-r from-[#38BDF8] to-[#2563EB] transition-all duration-200"
              style={{ width: `${Math.max(18, Math.round(scrollProgress * 100 + 25))}%` }}
            />
          </div>

          {/* Floating Blue ↓ NEXT Pill (Exact Screenshot Match!) */}
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={() => lowerSectionsRef.current?.scrollIntoView({ behavior: 'smooth' })}
              className="rounded-full bg-[#2563EB] hover:bg-[#3B82F6] border border-[#93C5FD]/60 px-6 py-2 font-display text-sm font-black italic uppercase tracking-wider text-white shadow-[0_8px_24px_rgba(37,99,235,0.55)] flex items-center gap-2 cursor-pointer transition-transform active:scale-95"
            >
              <ArrowDown className="w-4 h-4 stroke-[3]" />
              NEXT · ALL {allShopTiles.length} ITEMS &amp; {SHOP_BUNDLES.length} BUNDLES
            </button>
          </div>
        </section>

        {/* === LOWER HUGE SHOP SECTIONS === */}
        <div ref={lowerSectionsRef} className="mt-8 pt-4 scroll-mt-16 space-y-8">
          {/* Category Filter Pills + Search Bar + Gift Cart Bar (non-sticky so it never covers cards) */}
          <div className="relative rounded-xl bg-[#101A32]/95 border border-white/15 p-3 shadow-xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-sky-200/70 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  data-testid="shop-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search ${allShopTiles.length} items & ${SHOP_BUNDLES.length} bundles...`}
                  className="w-full rounded-full bg-[#091224] border border-white/20 pl-9 pr-4 py-1.5 text-sm font-semibold text-white placeholder-sky-200/55 focus:border-[#38BDF8] focus:outline-none"
                />
              </div>

              {/* Compact Gift Recipient Selector */}
              <div className="flex items-center gap-2 rounded-full bg-[#091224] border border-white/15 px-3 py-1 text-xs">
                <Gift className="w-3.5 h-3.5 text-[#FACC15]" />
                <select
                  value={giftFriendId}
                  onChange={(e) => setGiftFriendId(e.target.value)}
                  className="bg-transparent text-white font-semibold focus:outline-none max-w-[140px]"
                  aria-label="Gift Recipient"
                >
                  {profile.friends.length === 0 ? (
                    <option value="" className="bg-[#091224]">Add Friend to Gift</option>
                  ) : (
                    profile.friends.map((fr) => (
                      <option key={fr.playerId} value={fr.playerId} className="bg-[#091224]">
                        {fr.callsign}
                      </option>
                    ))
                  )}
                </select>
                {giftCart.length > 0 && (
                  <>
                    <span className="font-mono-tabular font-black text-[#FACC15]">
                      {giftCart.length} ({giftTotal} V)
                    </span>
                    <button
                      type="button"
                      onClick={() => setGiftCart([])}
                      className="text-sky-300 hover:text-white cursor-pointer"
                      aria-label="Clear gift cart"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={sendingGift || !giftFriendId || profile.vbucks < giftTotal}
                      onClick={handleDispatchGift}
                      className="rounded-full bg-[#FACC15] text-[#091224] px-2.5 py-0.5 font-display text-[11px] font-black uppercase cursor-pointer disabled:opacity-50"
                    >
                      {sendingGift ? '...' : 'SEND'}
                    </button>
                  </>
                )}
              </div>
            </div>

            {giftStatus && (
              <div className="text-xs font-bold text-[#FACC15] px-2">{giftStatus}</div>
            )}

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5" data-testid="shop-filter-chips">
              {filterChips.map((chip) => {
                const active = filter === chip.id;
                return (
                  <button
                    key={chip.id}
                    type="button"
                    data-testid={`shop-filter-${chip.id}`}
                    onClick={() => {
                      setFilter(chip.id);
                      if (chip.id !== 'all') {
                        window.setTimeout(() => {
                          lowerSectionsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                        }, 40);
                      }
                    }}
                    className={`rounded-md px-2.5 py-1 flex items-center gap-1 font-display text-[11px] font-black italic uppercase tracking-wider whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bg-white text-[#0A152C] shadow-md'
                        : 'bg-[#1D2B4C] text-sky-100/90 hover:bg-[#283B66]'
                    }`}
                  >
                    {chip.icon}
                    {chip.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* === BUNDLES SECTION (12 Curated Multi-Item Bundles) === */}
          {visibleBundles.length > 0 && (
            <section data-testid="shop-bundles-section">
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display text-2xl sm:text-3xl font-black italic uppercase tracking-tight text-white flex items-center gap-2">
                  <Package className="w-6 h-6 text-[#FACC15]" />
                  VALUE BUNDLES
                  <span className="text-sm font-mono-tabular not-italic text-[#67E8F9] ml-1">
                    ({visibleBundles.length})
                  </span>
                </h2>
                <span className="text-xs font-semibold text-sky-200">
                  Outfit + Pickaxe + Back Bling / Glider / Kicks discounted together
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {visibleBundles.map((bundle) => {
                  const { allOwned, ownedCount, savings } = getBundleStats(bundle);
                  return (
                    <button
                      key={bundle.id}
                      type="button"
                      data-testid={`shop-bundle-${bundle.id}`}
                      onClick={() => openInspectBundle(bundle)}
                      style={{
                        background: `linear-gradient(155deg, ${bundle.accentColor} 0%, ${bundle.secondaryColor} 100%)`,
                      }}
                      className="group relative h-[270px] overflow-hidden text-left shadow-[0_12px_28px_rgba(0,0,0,0.5)] border-2 border-white/20 hover:border-[#FACC15] hover:scale-[1.015] transition-all cursor-pointer flex flex-col justify-between"
                    >
                      <div className="relative z-20 p-2.5 flex items-start justify-between gap-2">
                        <span className="-skew-x-12 inline-block bg-[#FEF08A] text-[#091224] px-2 py-0.5 font-display text-[10px] font-black italic uppercase shadow">
                          <span className="skew-x-12 inline-block">{bundle.tag}</span>
                        </span>
                        <span className="rounded bg-black/55 px-1.5 py-0.5 font-mono-tabular text-[9px] font-black text-emerald-300">
                          SAVE {savings.toLocaleString()} V
                        </span>
                      </div>

                      {/* Portrait + Included Item Tags */}
                      <div className="relative z-10 flex-1 flex items-center justify-between px-3 -mt-3">
                        <div className="w-[140px] h-[165px] flex items-center justify-center">
                          <FighterAvatar
                            loadout={applyBundleToLoadout(profile.loadout, bundle)}
                            size={145}
                            transparentBg
                            className="w-full h-full group-hover:scale-110 transition-transform duration-300"
                          />
                        </div>
                        <div className="flex-1 pl-2 space-y-1">
                          {bundle.items.map((it) => {
                            const meta = getBundleItemMeta(it);
                            const own = unlockedSet.has(it.itemId);
                            return (
                              <div
                                key={`${bundle.id}-${it.itemId}`}
                                className="rounded bg-black/55 border border-white/15 px-2 py-0.5 text-[10px] font-bold flex items-center justify-between gap-1"
                              >
                                <span className="truncate text-white">{meta.name}</span>
                                {own && <Check className="w-3 h-3 text-emerald-400 shrink-0" />}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="relative z-20">
                        <div
                          className="px-3 py-1.5 border-t-[4px]"
                          style={{
                            borderColor: RARITY_BAR_COLOR[bundle.rarity],
                            background: 'rgba(15,18,28,0.96)',
                          }}
                        >
                          <div className="font-display text-base font-black italic uppercase text-white truncate">
                            {bundle.name}
                          </div>
                        </div>
                        <div className="bg-black/95 px-3 py-1.5 flex items-center justify-between">
                          <span className="text-[10px] font-mono-tabular font-bold text-slate-400 line-through">
                            {allOwned ? '' : bundle.originalPrice.toLocaleString()}
                          </span>
                          {allOwned ? (
                            <span className="flex items-center gap-1 font-display text-xs font-black italic uppercase text-emerald-400">
                              <Check className="w-3.5 h-3.5" /> ALL OWNED
                            </span>
                          ) : (
                            <span className="flex items-center gap-1.5 font-mono-tabular text-sm font-black text-white">
                              {ownedCount > 0 && (
                                <span className="text-[9px] text-emerald-300">{ownedCount}/{bundle.items.length}</span>
                              )}
                              {bundle.priceVbucks.toLocaleString()}
                              <VBuckCoin size={16} />
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* === INDIVIDUAL ITEM SECTIONS (OUTFITS, KICKS, PICKAXES, GLIDERS, BACK BLINGS, AURAS, COCKTAILS, EMOTES, LOADING) === */}
          {groupedSections.map((sec) => (
            <section key={sec.id} data-testid={`shop-section-${sec.id}`}>
              <div className="flex items-baseline gap-2.5 mb-3">
                <h2 className="font-display text-2xl sm:text-3xl font-black italic uppercase tracking-tight text-white">
                  {sec.title}
                </h2>
                <span className="font-mono-tabular text-xs font-bold text-[#67E8F9]">
                  {sec.items.length}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3.5">
                {sec.items.map((item) => {
                  const owned = unlockedSet.has(item.id);
                  const skinMeta = item.skinId ? getSkinDef(item.skinId) : null;
                  return (
                    <button
                      key={`${item.kind}-${item.id}`}
                      type="button"
                      data-testid={`shop-grid-card-${item.id}`}
                      onClick={() => openInspectItem(item)}
                      style={{ background: CARD_BG_BY_RARITY[item.rarity] }}
                      className="group relative h-[228px] overflow-hidden text-left shadow-[0_10px_22px_rgba(0,0,0,0.45)] border-2 border-white/15 hover:border-[#FACC15] hover:scale-[1.025] transition-all cursor-pointer flex flex-col justify-between"
                    >
                      <div className="relative z-20 p-1.5 flex items-center justify-between gap-1">
                        <span className="rounded bg-black/50 px-1.5 py-0.5 text-[8px] font-mono-tabular font-bold uppercase tracking-wider text-sky-100">
                          {item.categoryLabel}
                        </span>
                        {skinMeta && (
                          <span className="rounded bg-black/50 px-1.5 py-0.5 text-[8px] font-mono-tabular font-bold uppercase text-white/90">
                            {skinMeta.bodyType === 'female' ? '♀' : '♂'}
                          </span>
                        )}
                      </div>

                      <div className="relative z-10 flex-1 flex items-center justify-center overflow-hidden -mt-2">
                        {item.skinId ? (
                          <FighterAvatar
                            loadout={{ ...profile.loadout, skinId: item.skinId }}
                            size={135}
                            transparentBg
                            className="w-[135px] h-[145px] group-hover:scale-110 transition-transform duration-300"
                          />
                        ) : (
                          <div className="group-hover:scale-110 transition-transform duration-300">
                            <CosmeticArtwork item={item} size="md" />
                          </div>
                        )}
                      </div>

                      <div className="relative z-20">
                        <div
                          className="px-2.5 py-1 border-t-[3px]"
                          style={{
                            borderColor: RARITY_BAR_COLOR[item.rarity],
                            background: 'rgba(18,22,32,0.96)',
                          }}
                        >
                          <div className="font-display text-sm font-black italic uppercase text-white truncate">
                            {item.name}
                          </div>
                        </div>
                        <div className="bg-black/95 px-2.5 py-1 flex items-center justify-end gap-1.5">
                          {owned ? (
                            <span className="flex items-center gap-1 font-display text-[11px] font-black italic uppercase text-emerald-400">
                              <Check className="w-3 h-3" /> OWNED
                            </span>
                          ) : (
                            <>
                              <span className="font-mono-tabular text-xs font-black text-white">
                                {item.price.toLocaleString()}
                              </span>
                              <VBuckCoin size={15} />
                            </>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}

          {visibleBundles.length === 0 && groupedSections.length === 0 && (
            <div className="rounded-xl bg-[#0B152A]/80 border border-white/15 p-10 text-center text-sky-100 font-semibold">
              No Item Shop items match &ldquo;{searchQuery}&rdquo;.
            </div>
          )}
        </div>
      </main>

      {/* === INSPECT & BUY / BUNDLE PREVIEW OVERLAY (Live 3D Rotation!) === */}
      {inspectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75"
          data-testid="shop-inspect-modal"
          onClick={() => setInspectTarget(null)}
        >
          <div
            className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border-2 border-white/25 shadow-[0_24px_60px_rgba(0,0,0,0.85)] grid grid-cols-1 md:grid-cols-12"
            style={{
              background: 'radial-gradient(circle at 28% 35%, #165CC8 0%, #0A2E6E 48%, #071633 100%)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setInspectTarget(null)}
              aria-label="Close Preview"
              className="absolute top-3 right-3 z-20 rounded-full bg-black/55 hover:bg-white hover:text-[#0A152C] p-2 text-white cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Left: Live 3D Character Preview (with dynamic Bundle item buttons!) */}
            <div className="md:col-span-6 p-5 flex flex-col items-center justify-center min-h-[340px]">
              <div className="flex flex-wrap items-center justify-center gap-1 mb-2" data-testid="shop-preview-controls">
                {inspectTarget.type === 'bundle' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => { setInspectPose('idle'); setInspectViewPreset('full'); }}
                      className={`rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                        inspectPose === 'idle' && inspectViewPreset === 'full' ? 'bg-white text-[#071633]' : 'bg-black/45 text-sky-100 hover:bg-black/65'
                      }`}
                    >
                      Outfit &amp; Aura
                    </button>
                    {inspectTarget.bundle.items.some((x) => x.kind === 'kicks') && (
                      <button
                        type="button"
                        onClick={() => { setInspectPose('idle'); setInspectViewPreset('feet'); }}
                        className={`rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                          inspectViewPreset === 'feet' ? 'bg-[#FACC15] text-[#071633]' : 'bg-black/45 text-sky-100 hover:bg-black/65'
                        }`}
                      >
                        Kicks + Aura
                      </button>
                    )}
                    {inspectTarget.bundle.items.some((x) => x.kind === 'backgear') && (
                      <button
                        type="button"
                        onClick={() => { setInspectPose('idle'); setInspectViewPreset('back'); }}
                        className={`rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                          inspectViewPreset === 'back' ? 'bg-[#FACC15] text-[#071633]' : 'bg-black/45 text-sky-100 hover:bg-black/65'
                        }`}
                      >
                        Back Bling
                      </button>
                    )}
                    {inspectTarget.bundle.items.some((x) => x.kind === 'pickaxe') && (
                      <button
                        type="button"
                        onClick={() => { setInspectPose('pickaxe'); setInspectViewPreset('full'); }}
                        className={`rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                          inspectPose === 'pickaxe' ? 'bg-white text-[#071633]' : 'bg-black/45 text-sky-100 hover:bg-black/65'
                        }`}
                      >
                        Pickaxe
                      </button>
                    )}
                    {inspectTarget.bundle.items.some((x) => x.kind === 'glider') && (
                      <button
                        type="button"
                        onClick={() => { setInspectPose('glider'); setInspectViewPreset('full'); }}
                        className={`rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                          inspectPose === 'glider' ? 'bg-white text-[#071633]' : 'bg-black/45 text-sky-100 hover:bg-black/65'
                        }`}
                      >
                        Glider
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => { setInspectPose('emote'); setInspectViewPreset('full'); }}
                      className={`rounded px-2 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                        inspectPose === 'emote' ? 'bg-white text-[#071633]' : 'bg-black/45 text-sky-100 hover:bg-black/65'
                      }`}
                    >
                      Emote
                    </button>
                  </>
                ) : (
                  (['idle', 'pickaxe', 'glider', 'emote'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setInspectPose(p);
                        setInspectViewPreset(
                          p === 'idle' && inspectTarget.item.kind === 'kicks'
                            ? 'feet'
                            : p === 'idle' && inspectTarget.item.kind === 'backbling'
                              ? 'back'
                              : 'full',
                        );
                      }}
                      className={`rounded px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                        inspectPose === p ? 'bg-white text-[#071633]' : 'bg-black/45 text-sky-100 hover:bg-black/65'
                      }`}
                    >
                      {p}
                    </button>
                  ))
                )}
              </div>
              <FighterPreview3D
                loadout={previewLoadout}
                width={290}
                height={340}
                pose={inspectPose}
                viewPreset={inspectViewPreset}
              />
              <div className="text-[11px] text-sky-200/80 font-semibold mt-1">
                {inspectTarget.type === 'bundle'
                  ? 'All bundle items equipped together · Click tabs or drag to inspect'
                  : 'Drag to rotate 3D character preview'}
              </div>
            </div>

            {/* Right: Metadata, Bundle Checklist & Buy/Equip/Gift Controls */}
            <div className="md:col-span-6 p-6 flex flex-col justify-between bg-black/25 space-y-4">
              {inspectTarget.type === 'bundle' ? (() => {
                const bundle = inspectTarget.bundle;
                const { allOwned, ownedCount, savings } = getBundleStats(bundle);
                const canAfford = profile.vbucks >= bundle.priceVbucks;
                return (
                  <>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <span className="-skew-x-12 inline-block bg-[#FEF08A] text-[#0A1020] px-2.5 py-0.5 font-display text-[11px] font-black italic uppercase">
                          <span className="skew-x-12 inline-block">{bundle.tag}</span>
                        </span>
                        <span
                          className="rounded px-2 py-0.5 font-display text-[10px] font-black uppercase"
                          style={{ backgroundColor: RARITY_COLORS[bundle.rarity].hex, color: '#091224' }}
                        >
                          {bundle.rarity} BUNDLE
                        </span>
                      </div>

                      <h2 className="font-display text-3xl sm:text-4xl font-black italic uppercase leading-none text-white">
                        {bundle.name}
                      </h2>
                      <p className="text-sm text-sky-100/90 leading-snug">{bundle.desc}</p>

                      {/* Included Bundle Items Checklist */}
                      <div className="space-y-1.5 pt-2">
                        <div className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-sky-300">
                          Includes {bundle.items.length} Items ({ownedCount} Already Owned)
                        </div>
                        {bundle.items.map((bi) => {
                          const meta = getBundleItemMeta(bi);
                          const own = unlockedSet.has(bi.itemId);
                          return (
                            <button
                              key={bi.itemId}
                              type="button"
                              onClick={() => {
                                if (bi.kind === 'kicks' || bi.kind === 'aura') {
                                  setInspectPose('idle');
                                  setInspectViewPreset('feet');
                                } else if (bi.kind === 'backgear') {
                                  setInspectPose('idle');
                                  setInspectViewPreset('back');
                                } else if (bi.kind === 'pickaxe') {
                                  setInspectPose('pickaxe');
                                  setInspectViewPreset('full');
                                } else if (bi.kind === 'glider') {
                                  setInspectPose('glider');
                                  setInspectViewPreset('full');
                                } else if (bi.kind === 'emote') {
                                  setInspectPose('emote');
                                  setInspectViewPreset('full');
                                } else {
                                  setInspectPose('idle');
                                  setInspectViewPreset('full');
                                }
                              }}
                              className="w-full text-left rounded-lg bg-black/45 hover:bg-white/15 border border-white/15 hover:border-[#FACC15]/70 px-3 py-2 flex items-center justify-between gap-2 cursor-pointer transition-colors"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: meta.color }} />
                                <div>
                                  <div className="font-display text-sm font-black uppercase text-white leading-tight">
                                    {meta.name}
                                  </div>
                                  <div className="text-[10px] font-mono-tabular uppercase text-sky-200/80">
                                    {meta.label} · {meta.rarity} · Click to preview
                                  </div>
                                </div>
                              </div>
                              {own ? (
                                <span className="text-[11px] font-display font-black uppercase text-emerald-400 flex items-center gap-1">
                                  <Check className="w-3.5 h-3.5" /> Owned
                                </span>
                              ) : (
                                <span className="text-[10px] font-mono-tabular uppercase text-yellow-200">Included</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="pt-3 space-y-2.5 border-t border-white/15">
                      {!allOwned && (
                        <div className="flex items-baseline justify-between">
                          <span className="text-xs font-semibold text-emerald-300">
                            Save {savings.toLocaleString()} V vs buying separately!
                          </span>
                          <span className="font-mono-tabular text-xs text-slate-300 line-through">
                            {bundle.originalPrice.toLocaleString()} V
                          </span>
                        </div>
                      )}
                      {allOwned ? (
                        <button
                          type="button"
                          data-testid="shop-equip-bundle-btn"
                          onClick={() => {
                            onEquipBundle(bundle);
                            setInspectTarget(null);
                          }}
                          className="w-full rounded-xl bg-white hover:bg-[#FACC15] text-[#071633] py-3 font-display text-xl font-black italic uppercase tracking-wider cursor-pointer shadow-lg transition-colors"
                        >
                          EQUIP ENTIRE BUNDLE
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid="shop-buy-bundle-btn"
                          disabled={!canAfford}
                          onClick={() => onBuyBundle(bundle)}
                          className={`w-full rounded-xl py-3 font-display text-xl font-black italic uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-95 ${
                            canAfford
                              ? 'bg-[#FACC15] hover:bg-[#FDE047] text-[#071633] cursor-pointer'
                              : 'bg-slate-700/70 text-slate-300 cursor-not-allowed'
                          }`}
                        >
                          BUY BUNDLE · {bundle.priceVbucks.toLocaleString()}
                          <VBuckCoin size={20} />
                        </button>
                      )}
                      {!allOwned && !canAfford && (
                        <div className="text-center text-xs font-semibold text-rose-300">
                          Need {(bundle.priceVbucks - profile.vbucks).toLocaleString()} more V-Bucks — play matches or claim Battle Pass V-Bucks!
                        </div>
                      )}
                    </div>
                  </>
                );
              })() : (() => {
                const item = inspectTarget.item;
                const owned = unlockedSet.has(item.id);
                const equipped = isSingleEquipped(item);
                const canAfford = profile.vbucks >= item.price;
                const skinMeta = item.skinId ? getSkinDef(item.skinId) : null;
                return (
                  <>
                    <div className="space-y-3">
                      <div className="flex items-center gap-2">
                        <span
                          className="-skew-x-12 inline-block px-2.5 py-0.5 font-display text-[11px] font-black italic uppercase"
                          style={{
                            backgroundColor: RARITY_COLORS[item.rarity].hex,
                            color: item.rarity === 'mythic' || item.rarity === 'legendary' ? '#091224' : '#FFFFFF',
                          }}
                        >
                          <span className="skew-x-12 inline-block">{item.rarity} {item.categoryLabel}</span>
                        </span>
                        {skinMeta && (
                          <span className="rounded bg-black/50 px-2 py-0.5 text-[10px] font-mono-tabular font-bold uppercase text-sky-200">
                            {skinMeta.bodyType === 'female' ? 'Female Style' : 'Male Style'}
                          </span>
                        )}
                      </div>

                      <h2 className="font-display text-3xl sm:text-4xl font-black italic uppercase leading-none text-white">
                        {item.name}
                      </h2>
                      <p className="text-sm text-sky-100/90 leading-snug">{item.desc}</p>

                      {skinMeta && (
                        <div className="grid grid-cols-2 gap-2 pt-2 text-[11px]">
                          <div className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5">
                            <span className="text-sky-300 uppercase text-[9px] block">Hair Style</span>
                            <span className="font-bold uppercase text-white">{(skinMeta.hairStyle ?? 'none').replace('_', ' ')}</span>
                          </div>
                          <div className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5">
                            <span className="text-sky-300 uppercase text-[9px] block">Headwear</span>
                            <span className="font-bold uppercase text-white">{(skinMeta.headwear ?? 'none').replace('_', ' ')}</span>
                          </div>
                          <div className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5">
                            <span className="text-sky-300 uppercase text-[9px] block">Outfit Fit</span>
                            <span className="font-bold uppercase text-white">{(skinMeta.outfitStyle ?? 'tactical').replace('_', ' ')}</span>
                          </div>
                          <div className="rounded-lg bg-black/40 border border-white/15 px-2.5 py-1.5">
                            <span className="text-sky-300 uppercase text-[9px] block">Accessory</span>
                            <span className="font-bold uppercase text-white">{(skinMeta.accessory ?? 'none').replace('_', ' ')}</span>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-3 space-y-2 border-t border-white/15">
                      {owned ? (
                        <button
                          type="button"
                          data-testid="shop-equip-item-btn"
                          onClick={() => equipSingleItem(item)}
                          className={`w-full rounded-xl py-3 font-display text-xl font-black italic uppercase tracking-wider cursor-pointer shadow-lg flex items-center justify-center gap-2 ${
                            equipped
                              ? 'bg-[#FACC15] text-[#071633]'
                              : 'bg-white hover:bg-[#FACC15] text-[#071633]'
                          }`}
                        >
                          {equipped && <Check className="w-5 h-5" />}
                          {equipped ? 'EQUIPPED' : 'EQUIP NOW'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          data-testid="shop-buy-item-btn"
                          disabled={!canAfford}
                          onClick={() => onBuyItem(item.id, item.price)}
                          className={`w-full rounded-xl py-3 font-display text-xl font-black italic uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-95 ${
                            canAfford
                              ? 'bg-[#FACC15] hover:bg-[#FDE047] text-[#071633] cursor-pointer'
                              : 'bg-slate-700/70 text-slate-300 cursor-not-allowed'
                          }`}
                        >
                          BUY · {item.price.toLocaleString()}
                          <VBuckCoin size={20} />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => addItemToGiftCart(item)}
                        className="w-full rounded-xl border border-white/25 bg-[#091A3B]/85 hover:border-[#FACC15] py-2 font-display text-sm font-black italic uppercase tracking-wider text-white flex items-center justify-center gap-2 cursor-pointer"
                      >
                        <Gift className="w-4 h-4 text-[#FACC15]" />
                        ADD TO FRIEND GIFT CART
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
