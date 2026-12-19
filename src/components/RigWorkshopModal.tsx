import React, { useMemo, useState } from 'react';
import {
  Check,
  Gift,
  Lock,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  EMOTES,
  GLIDERS,
  LOCKER_EXTRAS,
  PICKAXES,
  RARITY_COLORS,
  SKIN_CATALOG,
} from '../game/catalog';
import { computeGiftCartTotal } from '../game/rules';
import {
  EmoteId,
  GiftItem,
  GliderId,
  PickaxeId,
  PlayerProfile,
  RarityTier,
  SkinId,
} from '../game/types';
import { FighterAvatar } from './FighterAvatar';
import { FighterPreview3D } from './FighterPreview3D';

export type LockerShopTab = 'outfits' | 'gear' | 'extras' | 'shop';

interface RigWorkshopModalProps {
  profile: PlayerProfile;
  initialTab?: LockerShopTab;
  initialGiftFriendId?: string | null;
  onUpdateCallsign: (callsign: string) => void;
  onEquipSkin: (skinId: SkinId) => void;
  onEquipPickaxe: (pickaxeId: PickaxeId) => void;
  onEquipGlider: (gliderId: GliderId) => void;
  onEquipBackGear: (backGearId: string) => void;
  onEquipAura: (auraId: string) => void;
  onEquipEmote: (emoteId: EmoteId) => void;
  onBuyItem: (itemId: string, price: number) => void;
  onSendGiftCart: (
    friendId: string,
    items: GiftItem[],
  ) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

interface ShopCatalogEntry {
  id: string;
  name: string;
  category: 'Skin' | 'Pickaxe' | 'Glider' | 'Back Bling' | 'Contrail' | 'Emote';
  rarity: RarityTier;
  price: number;
  accent: string;
  desc: string;
}

export const RigWorkshopModal: React.FC<RigWorkshopModalProps> = ({
  profile,
  initialTab = 'outfits',
  initialGiftFriendId = null,
  onUpdateCallsign,
  onEquipSkin,
  onEquipPickaxe,
  onEquipGlider,
  onEquipBackGear,
  onEquipAura,
  onEquipEmote,
  onBuyItem,
  onSendGiftCart,
  onClose,
}) => {
  const [tab, setTab] = useState<LockerShopTab>(initialTab);
  const [callsignDraft, setCallsignDraft] = useState(profile.callsign);
  const [previewPose, setPreviewPose] = useState<'idle' | 'emote' | 'pickaxe' | 'glider'>('idle');
  const [giftFriendId, setGiftFriendId] = useState<string>(
    initialGiftFriendId || profile.friends[0]?.playerId || '',
  );
  const [giftCart, setGiftCart] = useState<GiftItem[]>([]);
  const [giftStatus, setGiftStatus] = useState<string | null>(null);
  const [sendingGift, setSendingGift] = useState(false);

  const unlockedSet = useMemo(() => new Set(profile.unlockedItems), [profile.unlockedItems]);

  const shopEntries = useMemo<ShopCatalogEntry[]>(() => {
    const skins: ShopCatalogEntry[] = SKIN_CATALOG.filter((s) => s.vbucksPrice > 0).map((s) => ({
      id: s.id,
      name: s.name,
      category: 'Skin',
      rarity: s.rarity,
      price: s.vbucksPrice,
      accent: s.accent,
      desc: s.desc,
    }));
    const picks: ShopCatalogEntry[] = PICKAXES.filter((p) => p.vbucksPrice > 0).map((p) => ({
      id: p.id,
      name: p.name,
      category: 'Pickaxe',
      rarity: p.rarity,
      price: p.vbucksPrice,
      accent: p.accentColor,
      desc: p.desc,
    }));
    const gliders: ShopCatalogEntry[] = GLIDERS.filter((g) => g.vbucksPrice > 0).map((g) => ({
      id: g.id,
      name: g.name,
      category: 'Glider',
      rarity: g.rarity,
      price: g.vbucksPrice,
      accent: g.wingColor,
      desc: g.desc,
    }));
    const extras: ShopCatalogEntry[] = LOCKER_EXTRAS.filter((e) => e.vbucksPrice > 0).map((e) => ({
      id: e.id,
      name: e.name,
      category: e.category === 'backgear' ? 'Back Bling' : 'Contrail',
      rarity: e.rarity,
      price: e.vbucksPrice,
      accent: e.color,
      desc: e.desc,
    }));
    const emotes: ShopCatalogEntry[] = EMOTES.filter((em) => em.vbucksPrice > 0).map((em) => ({
      id: em.id,
      name: em.name,
      category: 'Emote',
      rarity: 'rare',
      price: em.vbucksPrice,
      accent: '#FACC15',
      desc: em.desc,
    }));
    return [...skins, ...picks, ...gliders, ...extras, ...emotes];
  }, []);

  const giftTotal = computeGiftCartTotal(giftCart);

  const addToGiftCart = (entry: ShopCatalogEntry) => {
    setGiftCart((prev) =>
      prev.some((x) => x.itemId === entry.id)
        ? prev
        : [
            ...prev,
            {
              itemId: entry.id,
              name: entry.name,
              category: entry.category,
              price: entry.price,
            },
          ],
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
      setGiftStatus('Not enough V-Bucks for this gift bundle.');
      return;
    }
    setSendingGift(true);
    const res = await onSendGiftCart(giftFriendId, giftCart);
    setSendingGift(false);
    if (res.ok) {
      setGiftCart([]);
      setGiftStatus('Gift sent to Squad friend!');
    } else {
      setGiftStatus(res.error || 'Failed to deliver gift.');
    }
  };

  const tabs: Array<{ id: LockerShopTab; label: string }> = [
    { id: 'outfits', label: 'Outfits' },
    { id: 'gear', label: 'Pickaxes & Gliders' },
    { id: 'extras', label: 'Back Bling & Emotes' },
    { id: 'shop', label: 'Item Shop' },
  ];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Locker and Item Shop"
    >
      <div className="animate-modal-enter w-full max-w-6xl rounded-2xl border-2 border-sky-400/50 bg-gradient-to-b from-[#0E245E] to-[#081229] shadow-2xl overflow-hidden my-auto">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-sky-400/25 bg-[#09183F]">
          <div className="flex flex-wrap items-center gap-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  if (t.id === 'gear') setPreviewPose('pickaxe');
                  else if (t.id === 'extras') setPreviewPose('emote');
                  else setPreviewPose('idle');
                }}
                className={`rounded-xl px-4 py-2 font-display text-lg font-black italic uppercase tracking-wider cursor-pointer transition-colors ${
                  tab === t.id
                    ? 'bg-[#FACC15] text-[#09132B]'
                    : 'bg-[#0D2154] text-sky-100 hover:bg-[#1A3987]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl border border-[#38BDF8]/40 bg-[#061029] px-3.5 py-1.5 flex items-center gap-2">
              <span className="h-5 w-5 rounded-full bg-[#38BDF8] text-[#09132B] font-display text-xs font-black flex items-center justify-center">
                V
              </span>
              <span className="font-mono-tabular text-sm font-bold text-white">
                {profile.vbucks.toLocaleString()}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-sky-400/30 bg-[#0D2154] p-2 text-sky-200 hover:text-white cursor-pointer"
              aria-label="Close Locker"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left 3D Preview Stage */}
          <div className="lg:col-span-4 bg-[#071434] border-b lg:border-b-0 lg:border-r border-sky-400/25 p-5 flex flex-col items-center justify-between">
            <div className="w-full flex items-center justify-between gap-2">
              <span className="text-[11px] font-mono-tabular uppercase tracking-widest text-[#FACC15] font-bold">
                Equipped Locker
              </span>
              <div className="flex gap-1">
                {(['idle', 'pickaxe', 'glider', 'emote'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPreviewPose(p)}
                    className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase cursor-pointer ${
                      previewPose === p
                        ? 'bg-[#FACC15] text-[#09132B]'
                        : 'bg-[#0E245E] text-sky-200'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>

            <FighterPreview3D
              loadout={profile.loadout}
              width={260}
              height={320}
              pose={previewPose}
            />

            {/* Player Name Editor */}
            <div className="w-full space-y-2 pt-3 border-t border-sky-400/20">
              <label className="text-[10px] font-mono-tabular uppercase tracking-widest text-sky-300 block">
                Display Name
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={16}
                  value={callsignDraft}
                  onChange={(e) => setCallsignDraft(e.target.value)}
                  className="flex-1 rounded-lg border border-sky-400/35 bg-[#061029] px-3 py-1.5 font-display text-lg font-bold uppercase text-white focus:border-[#FACC15] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() =>
                    onUpdateCallsign(
                      callsignDraft.trim().toUpperCase().slice(0, 16) || 'JONESY_01',
                    )
                  }
                  className="rounded-lg bg-[#1D4ED8] hover:bg-[#FACC15] hover:text-[#09132B] px-3 py-1.5 font-display text-sm font-bold uppercase text-white cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          </div>

          {/* Right Tab Content */}
          <div className="lg:col-span-8 p-5 sm:p-6 max-h-[72vh] overflow-y-auto space-y-6">
            {tab === 'outfits' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h3 className="font-display text-2xl font-black italic uppercase text-white">
                      Character Outfits
                    </h3>
                    <p className="text-xs text-sky-200/80">
                      Equip whole Fortnite character skins unlocked via the Battle Pass or Item Shop.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {SKIN_CATALOG.map((skin) => {
                    const owned = unlockedSet.has(skin.id);
                    const equipped = profile.loadout.skinId === skin.id;
                    const rarityColor = RARITY_COLORS[skin.rarity].hex;
                    return (
                      <div
                        key={skin.id}
                        className={`rounded-xl border-2 p-3.5 flex flex-col justify-between transition-all ${
                          equipped
                            ? 'border-[#FACC15] bg-[#132F7A]'
                            : owned
                            ? 'border-sky-400/35 bg-[#09183F] hover:border-sky-300'
                            : 'border-sky-400/15 bg-[#061029]/90 opacity-80'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                              style={{
                                backgroundColor: `${rarityColor}22`,
                                color: rarityColor,
                                border: `1px solid ${rarityColor}66`,
                              }}
                            >
                              {skin.rarity}
                            </span>
                            <FighterAvatar
                              loadout={{ ...profile.loadout, skinId: skin.id }}
                              size={36}
                            />
                          </div>
                          <div className="mt-2 font-display text-xl font-black italic uppercase text-white">
                            {skin.name}
                          </div>
                          <p className="text-[11px] text-sky-200/80 mt-0.5 leading-snug">
                            {skin.desc}
                          </p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-sky-400/15">
                          {owned ? (
                            <button
                              type="button"
                              onClick={() => onEquipSkin(skin.id)}
                              className={`w-full rounded-lg py-1.5 font-display text-base font-extrabold uppercase cursor-pointer flex items-center justify-center gap-1.5 ${
                                equipped
                                  ? 'bg-[#FACC15] text-[#09132B]'
                                  : 'bg-[#1D4ED8] hover:bg-sky-500 text-white'
                              }`}
                            >
                              {equipped && <Check className="w-4 h-4" />}
                              {equipped ? 'Equipped' : 'Equip'}
                            </button>
                          ) : skin.vbucksPrice > 0 ? (
                            <button
                              type="button"
                              disabled={profile.vbucks < skin.vbucksPrice}
                              onClick={() => onBuyItem(skin.id, skin.vbucksPrice)}
                              className={`w-full rounded-lg py-1.5 font-mono-tabular text-xs font-bold uppercase cursor-pointer ${
                                profile.vbucks >= skin.vbucksPrice
                                  ? 'bg-[#38BDF8] hover:bg-[#FACC15] text-[#09132B]'
                                  : 'bg-[#0D2154] text-sky-400/50 cursor-not-allowed'
                              }`}
                            >
                              Buy · {skin.vbucksPrice.toLocaleString()} V-Bucks
                            </button>
                          ) : (
                            <div className="w-full rounded-lg py-1.5 text-center bg-[#061029] text-sky-300/75 text-[11px] font-mono-tabular flex items-center justify-center gap-1">
                              <Lock className="w-3.5 h-3.5" />
                              Battle Pass Tier {skin.passTier ?? 1}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {tab === 'gear' && (
              <div className="space-y-6">
                {/* Pickaxes */}
                <div>
                  <h3 className="font-display text-2xl font-black italic uppercase text-white mb-2.5">
                    Harvesting Tools (Pickaxes)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {PICKAXES.map((px) => {
                      const owned = unlockedSet.has(px.id);
                      const equipped = profile.loadout.pickaxeId === px.id;
                      return (
                        <div
                          key={px.id}
                          className={`rounded-xl border-2 p-3.5 flex flex-col justify-between ${
                            equipped
                              ? 'border-[#FACC15] bg-[#132F7A]'
                              : 'border-sky-400/30 bg-[#09183F]'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase text-sky-300">
                                {px.rarity}
                              </span>
                              <span
                                className="h-3.5 w-3.5 rounded-full border border-white/40"
                                style={{ backgroundColor: px.accentColor }}
                              />
                            </div>
                            <div className="mt-1.5 font-display text-xl font-black italic uppercase text-white">
                              {px.name}
                            </div>
                            <p className="text-[11px] text-sky-200/80 mt-0.5">{px.desc}</p>
                          </div>
                          <div className="mt-3">
                            {owned ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewPose('pickaxe');
                                  onEquipPickaxe(px.id);
                                }}
                                className={`w-full rounded-lg py-1.5 font-display text-base font-extrabold uppercase cursor-pointer ${
                                  equipped
                                    ? 'bg-[#FACC15] text-[#09132B]'
                                    : 'bg-[#1D4ED8] hover:bg-sky-500 text-white'
                                }`}
                              >
                                {equipped ? 'Equipped' : 'Equip'}
                              </button>
                            ) : px.vbucksPrice > 0 ? (
                              <button
                                type="button"
                                disabled={profile.vbucks < px.vbucksPrice}
                                onClick={() => onBuyItem(px.id, px.vbucksPrice)}
                                className={`w-full rounded-lg py-1.5 font-mono-tabular text-xs font-bold uppercase cursor-pointer ${
                                  profile.vbucks >= px.vbucksPrice
                                    ? 'bg-[#38BDF8] hover:bg-[#FACC15] text-[#09132B]'
                                    : 'bg-[#0D2154] text-sky-400/50 cursor-not-allowed'
                                }`}
                              >
                                Buy · {px.vbucksPrice} V-Bucks
                              </button>
                            ) : (
                              <div className="w-full rounded-lg py-1.5 text-center bg-[#061029] text-sky-300/75 text-[11px] font-mono-tabular">
                                Battle Pass Reward
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Gliders */}
                <div>
                  <h3 className="font-display text-2xl font-black italic uppercase text-white mb-2.5">
                    Gliders
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {GLIDERS.map((gl) => {
                      const owned = unlockedSet.has(gl.id);
                      const equipped = profile.loadout.gliderId === gl.id;
                      return (
                        <div
                          key={gl.id}
                          className={`rounded-xl border-2 p-3.5 flex flex-col justify-between ${
                            equipped
                              ? 'border-[#FACC15] bg-[#132F7A]'
                              : 'border-sky-400/30 bg-[#09183F]'
                          }`}
                        >
                          <div>
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-bold uppercase text-sky-300">
                                {gl.rarity}
                              </span>
                              <span
                                className="h-3.5 w-3.5 rounded-full border border-white/40"
                                style={{ backgroundColor: gl.wingColor }}
                              />
                            </div>
                            <div className="mt-1.5 font-display text-xl font-black italic uppercase text-white">
                              {gl.name}
                            </div>
                            <p className="text-[11px] text-sky-200/80 mt-0.5">{gl.desc}</p>
                          </div>
                          <div className="mt-3">
                            {owned ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setPreviewPose('glider');
                                  onEquipGlider(gl.id);
                                }}
                                className={`w-full rounded-lg py-1.5 font-display text-base font-extrabold uppercase cursor-pointer ${
                                  equipped
                                    ? 'bg-[#FACC15] text-[#09132B]'
                                    : 'bg-[#1D4ED8] hover:bg-sky-500 text-white'
                                }`}
                              >
                                {equipped ? 'Equipped' : 'Equip'}
                              </button>
                            ) : gl.vbucksPrice > 0 ? (
                              <button
                                type="button"
                                disabled={profile.vbucks < gl.vbucksPrice}
                                onClick={() => onBuyItem(gl.id, gl.vbucksPrice)}
                                className={`w-full rounded-lg py-1.5 font-mono-tabular text-xs font-bold uppercase cursor-pointer ${
                                  profile.vbucks >= gl.vbucksPrice
                                    ? 'bg-[#38BDF8] hover:bg-[#FACC15] text-[#09132B]'
                                    : 'bg-[#0D2154] text-sky-400/50 cursor-not-allowed'
                                }`}
                              >
                                Buy · {gl.vbucksPrice} V-Bucks
                              </button>
                            ) : (
                              <div className="w-full rounded-lg py-1.5 text-center bg-[#061029] text-sky-300/75 text-[11px] font-mono-tabular">
                                Battle Pass Reward
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === 'extras' && (
              <div className="space-y-6">
                {/* Back Bling & Contrails */}
                <div>
                  <h3 className="font-display text-2xl font-black italic uppercase text-white mb-2.5">
                    Back Bling &amp; Contrails
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {LOCKER_EXTRAS.map((extra) => {
                      const owned = unlockedSet.has(extra.id);
                      const equipped =
                        extra.category === 'backgear'
                          ? profile.loadout.backGearId === extra.id
                          : profile.loadout.auraId === extra.id;
                      return (
                        <div
                          key={extra.id}
                          className={`rounded-xl border-2 p-3.5 flex flex-col justify-between ${
                            equipped
                              ? 'border-[#FACC15] bg-[#132F7A]'
                              : 'border-sky-400/30 bg-[#09183F]'
                          }`}
                        >
                          <div>
                            <span className="text-[10px] font-mono-tabular uppercase text-sky-300">
                              {extra.category === 'backgear' ? 'Back Bling' : 'Contrail'} · {extra.rarity}
                            </span>
                            <div className="mt-1 font-display text-xl font-black italic uppercase text-white">
                              {extra.name}
                            </div>
                            <p className="text-[11px] text-sky-200/80 mt-0.5">{extra.desc}</p>
                          </div>
                          <div className="mt-3">
                            {owned ? (
                              <button
                                type="button"
                                onClick={() =>
                                  extra.category === 'backgear'
                                    ? onEquipBackGear(extra.id)
                                    : onEquipAura(extra.id)
                                }
                                className={`w-full rounded-lg py-1.5 font-display text-base font-extrabold uppercase cursor-pointer ${
                                  equipped
                                    ? 'bg-[#FACC15] text-[#09132B]'
                                    : 'bg-[#1D4ED8] hover:bg-sky-500 text-white'
                                }`}
                              >
                                {equipped ? 'Equipped' : 'Equip'}
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={profile.vbucks < extra.vbucksPrice}
                                onClick={() => onBuyItem(extra.id, extra.vbucksPrice)}
                                className={`w-full rounded-lg py-1.5 font-mono-tabular text-xs font-bold uppercase cursor-pointer ${
                                  profile.vbucks >= extra.vbucksPrice
                                    ? 'bg-[#38BDF8] hover:bg-[#FACC15] text-[#09132B]'
                                    : 'bg-[#0D2154] text-sky-400/50 cursor-not-allowed'
                                }`}
                              >
                                Buy · {extra.vbucksPrice} V-Bucks
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Emotes */}
                <div>
                  <h3 className="font-display text-2xl font-black italic uppercase text-white mb-2.5">
                    Lobby &amp; Victory Emotes
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {EMOTES.map((em) => {
                      const owned = unlockedSet.has(em.id);
                      const equipped = profile.loadout.emoteId === em.id;
                      return (
                        <div
                          key={em.id}
                          className={`rounded-xl border-2 p-3.5 flex items-center justify-between gap-3 ${
                            equipped
                              ? 'border-[#FACC15] bg-[#132F7A]'
                              : 'border-sky-400/30 bg-[#09183F]'
                          }`}
                        >
                          <div>
                            <div className="font-display text-xl font-black italic uppercase text-white">
                              {em.name}
                            </div>
                            <p className="text-[11px] text-sky-200/80">{em.desc}</p>
                          </div>
                          {owned ? (
                            <button
                              type="button"
                              onClick={() => {
                                setPreviewPose('emote');
                                onEquipEmote(em.id);
                              }}
                              className={`rounded-lg px-3.5 py-1.5 font-display text-base font-extrabold uppercase cursor-pointer shrink-0 ${
                                equipped
                                  ? 'bg-[#FACC15] text-[#09132B]'
                                  : 'bg-[#1D4ED8] hover:bg-sky-500 text-white'
                              }`}
                            >
                              {equipped ? 'Equipped' : 'Equip'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={profile.vbucks < em.vbucksPrice}
                              onClick={() => onBuyItem(em.id, em.vbucksPrice)}
                              className={`rounded-lg px-3.5 py-1.5 font-mono-tabular text-xs font-bold uppercase cursor-pointer shrink-0 ${
                                profile.vbucks >= em.vbucksPrice
                                  ? 'bg-[#38BDF8] hover:bg-[#FACC15] text-[#09132B]'
                                  : 'bg-[#0D2154] text-sky-400/50 cursor-not-allowed'
                              }`}
                            >
                              {em.vbucksPrice} V-Bucks
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {tab === 'shop' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-2xl font-black italic uppercase text-white flex items-center gap-2">
                      <ShoppingBag className="w-5 h-5 text-[#FACC15]" />
                      Item Shop · Featured Cosmetics
                    </h3>
                    <p className="text-xs text-sky-200/85">
                      Purchase Outfits, Pickaxes, Gliders, Back Bling, or Emotes—or Gift items to a Squad Friend. Weapons are looted only on the Island!
                    </p>
                  </div>
                </div>

                {/* Squad Gift Cart Bar */}
                <div className="rounded-xl border border-sky-400/35 bg-[#061029] p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Gift className="w-5 h-5 text-[#FACC15]" />
                    <span className="text-xs font-semibold text-sky-100">Gift Recipient:</span>
                    <select
                      value={giftFriendId}
                      onChange={(e) => setGiftFriendId(e.target.value)}
                      className="rounded-lg border border-sky-400/30 bg-[#0D2154] px-2.5 py-1 text-xs text-white"
                    >
                      {profile.friends.length === 0 ? (
                        <option value="">No Squad Friends Added</option>
                      ) : (
                        profile.friends.map((fr) => (
                          <option key={fr.playerId} value={fr.playerId}>
                            {fr.callsign} ({fr.friendCode})
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs text-sky-200">
                      Cart: {giftCart.length} ({giftTotal} V-Bucks)
                    </span>
                    {giftCart.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => setGiftCart([])}
                          className="rounded-lg border border-sky-400/30 p-1.5 text-sky-200 hover:text-white cursor-pointer"
                          title="Clear Gift Cart"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={sendingGift || !giftFriendId || profile.vbucks < giftTotal}
                          onClick={handleDispatchGift}
                          className="rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#09132B] px-3 py-1.5 font-display text-sm font-black uppercase cursor-pointer disabled:opacity-50"
                        >
                          {sendingGift ? 'Sending...' : 'Send Gift'}
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {giftStatus && (
                  <div className="rounded-lg border border-[#FACC15]/40 bg-[#FACC15]/10 px-3 py-2 text-xs text-[#FACC15] font-semibold">
                    {giftStatus}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {shopEntries.map((entry) => {
                    const owned = unlockedSet.has(entry.id);
                    const rarityColor = RARITY_COLORS[entry.rarity].hex;
                    const inCart = giftCart.some((g) => g.itemId === entry.id);
                    return (
                      <div
                        key={entry.id}
                        className="rounded-xl border border-sky-400/30 bg-[#09183F] p-3.5 flex flex-col justify-between"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                              style={{
                                backgroundColor: `${rarityColor}22`,
                                color: rarityColor,
                                border: `1px solid ${rarityColor}66`,
                              }}
                            >
                              {entry.category}
                            </span>
                            <Sparkles className="w-4 h-4" style={{ color: entry.accent }} />
                          </div>
                          <div className="mt-2 font-display text-xl font-black italic uppercase text-white">
                            {entry.name}
                          </div>
                          <p className="text-[11px] text-sky-200/80 mt-0.5 leading-snug">
                            {entry.desc}
                          </p>
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-sky-400/15 flex gap-2">
                          {owned ? (
                            <div className="flex-1 rounded-lg bg-emerald-400/15 border border-emerald-400/40 py-1.5 text-center font-mono-tabular text-xs font-bold text-emerald-300">
                              Owned
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={profile.vbucks < entry.price}
                              onClick={() => onBuyItem(entry.id, entry.price)}
                              className={`flex-1 rounded-lg py-1.5 font-mono-tabular text-xs font-bold uppercase cursor-pointer ${
                                profile.vbucks >= entry.price
                                  ? 'bg-[#38BDF8] hover:bg-[#FACC15] text-[#09132B]'
                                  : 'bg-[#0D2154] text-sky-400/50 cursor-not-allowed'
                              }`}
                            >
                              {entry.price.toLocaleString()} V
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={inCart}
                            onClick={() => addToGiftCart(entry)}
                            className="rounded-lg border border-sky-400/35 bg-[#0D2154] hover:border-[#FACC15] px-2.5 py-1.5 text-xs font-bold text-sky-100 cursor-pointer flex items-center gap-1 disabled:opacity-50"
                            title="Add to Squad Gift Cart"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Gift
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
