import React, { useState } from 'react';
import { Gift, Palette, Send, Sparkles, X } from 'lucide-react';
import {
  ARMOR_SETS,
  CHASSIS_PRESETS,
  CORE_PRESETS,
  CRED_COSMETICS,
  EMERALD_VAULT_ITEMS,
  PREMADE_SKINS,
  RIG_MODULES,
  TACTICAL_RELICS,
} from '../game/catalog';
import { computeFighterStats, computeGiftCartTotal } from '../game/rules';
import { FighterPose } from '../game/threeFighter';
import {
  CustomSkinConfig,
  GiftItem,
  PlayerProfile,
} from '../game/types';
import { FighterPreview3D } from './FighterPreview3D';

interface RigWorkshopModalProps {
  profile: PlayerProfile;
  onUpdateProfile: (updater: (prev: PlayerProfile) => PlayerProfile) => void;
  onSendGiftBatch: (toPlayerId: string, items: GiftItem[]) => Promise<boolean>;
  onClose: () => void;
}

type WorkshopTab = 'chassis' | 'armor' | 'appearance' | 'vault';

export const RigWorkshopModal: React.FC<RigWorkshopModalProps> = ({
  profile,
  onUpdateProfile,
  onSendGiftBatch,
  onClose,
}) => {
  const [tab, setTab] = useState<WorkshopTab>('chassis');
  const [previewView, setPreviewView] = useState<'side' | 'front' | 'back'>('front');
  const [previewPose, setPreviewPose] = useState<FighterPose>('idle');
  const [shatteredPreview, setShatteredPreview] = useState(false);

  const [callsignDraft, setCallsignDraft] = useState(profile.callsign);
  const [giftCart, setGiftCart] = useState<GiftItem[]>([]);
  const [giftTargetId, setGiftTargetId] = useState(profile.friends[0]?.playerId ?? '');
  const [giftStatus, setGiftStatus] = useState('');

  const [skinStudioOpen, setSkinStudioOpen] = useState(false);

  const stats = computeFighterStats(profile.loadout);
  const giftTotal = computeGiftCartTotal(giftCart);

  const isUnlocked = (id: string) => profile.unlockedItems.includes(id);

  const buyOrEquipCredItem = (id: string, price: number, apply: (prev: PlayerProfile) => PlayerProfile) => {
    if (isUnlocked(id) || price === 0) {
      onUpdateProfile(apply);
      return;
    }
    if (profile.safeCreds < price) return;
    onUpdateProfile((prev) => {
      const next = apply(prev);
      return {
        ...next,
        safeCreds: prev.safeCreds - price,
        unlockedItems: [...prev.unlockedItems, id],
      };
    });
  };

  const buyOrEquipEmeraldItem = (id: string, cost: number, apply: (prev: PlayerProfile) => PlayerProfile) => {
    if (isUnlocked(id) || cost === 0) {
      onUpdateProfile(apply);
      return;
    }
    if (profile.emeralds < cost) return;
    onUpdateProfile((prev) => {
      const next = apply(prev);
      return {
        ...next,
        emeralds: prev.emeralds - cost,
        unlockedItems: [...prev.unlockedItems, id],
      };
    });
  };

  const addToGiftCart = (item: GiftItem) => {
    setGiftStatus('');
    setGiftCart((prev) => [...prev, item]);
  };

  const handleSendCart = async () => {
    if (giftCart.length === 0) return;
    if (!giftTargetId) {
      setGiftStatus('Add a friend first to send gifts.');
      return;
    }
    if (profile.safeCreds < giftTotal) {
      setGiftStatus('Insufficient Safe Creds for this gift bundle.');
      return;
    }
    const ok = await onSendGiftBatch(giftTargetId, giftCart);
    if (ok) {
      onUpdateProfile((prev) => ({
        ...prev,
        safeCreds: Math.max(0, prev.safeCreds - giftTotal),
      }));
      setGiftCart([]);
      setGiftStatus('Gift bundle dispatched!');
    } else {
      setGiftStatus('Failed to dispatch gift bundle.');
    }
  };

  const updateCustomSkin = (patch: Partial<CustomSkinConfig>) => {
    onUpdateProfile((prev) => ({
      ...prev,
      loadout: {
        ...prev.loadout,
        skinId: 'custom_studio',
        customSkin: { ...prev.loadout.customSkin, ...patch },
      },
    }));
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Rig Workshop and Customizer"
    >
      <div className="animate-modal-enter w-full max-w-6xl h-[90vh] flex flex-col rounded-xl border border-white/15 bg-[#12161F] shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10 bg-[#0E1118]">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-white">
              RIG WORKSHOP &amp; CUSTOMIZER
            </h2>
            <div className="flex items-center gap-3 text-xs font-mono-tabular">
              <span className="text-amber-400 font-bold">
                {profile.safeCreds.toLocaleString()} Safe Creds
              </span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400 font-bold">
                {profile.emeralds.toLocaleString()} ◈ Emeralds
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Rig Workshop"
            className="rounded-lg border border-white/15 p-2 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main 2-Column Body */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Live 3D Turntable & Computed Stats */}
          <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-white/10 bg-[#0D1017] p-4 flex flex-col gap-3 overflow-y-auto">
            <FighterPreview3D
              loadout={profile.loadout}
              view={previewView}
              pose={previewPose}
              shattered={shatteredPreview}
              height={280}
            />

            {/* View & Pose Controls */}
            <div className="grid grid-cols-3 gap-1.5">
              {(['side', 'front', 'back'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setPreviewView(v)}
                  className={`py-1.5 rounded text-xs font-semibold capitalize cursor-pointer ${
                    previewView === v
                      ? 'bg-amber-500 text-[#0B0D11]'
                      : 'bg-[#171B24] text-slate-300 hover:text-white'
                  }`}
                >
                  {v} View
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {(['idle', 'light', 'heavy', 'parry'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPreviewPose(p)}
                  className={`py-1.5 rounded text-xs font-semibold capitalize cursor-pointer ${
                    previewPose === p
                      ? 'bg-sky-400 text-[#0B0D11]'
                      : 'bg-[#171B24] text-slate-300 hover:text-white'
                  }`}
                >
                  {p === 'light' ? 'Strike' : p === 'heavy' ? 'Kick' : p}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setShatteredPreview((s) => !s)}
              className={`w-full py-1.5 rounded border text-xs font-semibold cursor-pointer ${
                shatteredPreview
                  ? 'border-red-500 bg-red-500/15 text-red-300'
                  : 'border-white/10 bg-[#171B24] text-slate-300'
              }`}
            >
              {shatteredPreview ? 'Shattered Armor (<35% HP): ON' : 'Preview Shattered Armor (<35% HP)'}
            </button>

            {/* Computed Telemetry */}
            <div className="grid grid-cols-2 gap-2 text-xs font-mono-tabular border-t border-white/10 pt-3">
              <div className="rounded bg-[#0B0D11] p-2 border border-white/10">
                <div className="text-slate-400 text-[10px]">TOTAL HP</div>
                <div className="text-white font-bold">{stats.maxHp} ({stats.baseHp}+{stats.armorHp})</div>
              </div>
              <div className="rounded bg-[#0B0D11] p-2 border border-white/10">
                <div className="text-slate-400 text-[10px]">STRIKE / KICK</div>
                <div className="text-amber-400 font-bold">{stats.lightDamage} / {stats.heavyDamage} DMG</div>
              </div>
              <div className="rounded bg-[#0B0D11] p-2 border border-white/10">
                <div className="text-slate-400 text-[10px]">SPEED / JUMP</div>
                <div className="text-sky-400 font-bold">{stats.speed.toFixed(1)} / {stats.jumpForce.toFixed(1)}</div>
              </div>
              <div className="rounded bg-[#0B0D11] p-2 border border-white/10">
                <div className="text-slate-400 text-[10px]">CYBER LIMB TIER</div>
                <div className="text-emerald-400 font-bold">Tier {profile.heuristics.cyberLimbTier}</div>
              </div>
            </div>
          </div>

          {/* Right: 4 Tabs Content */}
          <div className="lg:col-span-8 flex flex-col min-h-0">
            <div className="flex flex-wrap items-center gap-1.5 px-5 py-3 border-b border-white/10 bg-[#0E1118]">
              {(
                [
                  { id: 'chassis', label: '1. Chassis & Tuning' },
                  { id: 'armor', label: '2. Armor Shop' },
                  { id: 'appearance', label: '3. Appearance & Gear' },
                  { id: 'vault', label: '4. Emerald Vault ◈' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === t.id
                      ? t.id === 'vault'
                        ? 'bg-emerald-500 text-[#0B0D11]'
                        : 'bg-amber-500 text-[#0B0D11]'
                      : 'bg-[#171B24] text-slate-300 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* TAB 1: CHASSIS & TUNING */}
              {tab === 'chassis' && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="ws-callsign" className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Callsign Editor
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="ws-callsign"
                          type="text"
                          maxLength={16}
                          value={callsignDraft}
                          onChange={(e) => setCallsignDraft(e.target.value)}
                          className="flex-1 rounded-lg border border-white/15 bg-[#0B0D11] px-3 py-2 text-sm font-mono-tabular text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const clean = callsignDraft.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '');
                            if (clean.length >= 2) {
                              onUpdateProfile((prev) => ({ ...prev, callsign: clean }));
                            }
                          }}
                          className="px-3.5 py-2 rounded-lg bg-amber-500 text-[#0B0D11] text-xs font-bold cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-slate-300 mb-1.5">
                        Body Frame Switcher
                      </span>
                      <div className="grid grid-cols-2 gap-2">
                        {(['boy', 'girl'] as const).map((fr) => (
                          <button
                            key={fr}
                            type="button"
                            onClick={() =>
                              onUpdateProfile((prev) => ({
                                ...prev,
                                loadout: { ...prev.loadout, frame: fr },
                              }))
                            }
                            className={`py-2 rounded-lg border text-xs font-bold cursor-pointer ${
                              profile.loadout.frame === fr
                                ? 'border-amber-500 bg-amber-500/15 text-white'
                                : 'border-white/10 bg-[#0B0D11] text-slate-400'
                            }`}
                          >
                            {fr === 'boy' ? 'Boy Frame' : 'Girl Frame'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* 3 Physics Sliders */}
                  <div className="rounded-xl border border-white/10 bg-[#0B0D11] p-4 space-y-3">
                    <h3 className="font-display text-lg font-bold text-white">Physics Tuning Sliders</h3>
                    {(
                      [
                        { key: 'centerOfGravity', label: 'Center of Gravity (Knockback vs Leap)' },
                        { key: 'limbMass', label: 'Limb Mass (Damage vs Speed)' },
                        { key: 'dashImpulse', label: 'Dash Impulse (Burst Distance vs Cooldown)' },
                      ] as const
                    ).map((sl) => (
                      <div key={sl.key} className="flex items-center gap-4">
                        <label htmlFor={`slider-${sl.key}`} className="w-56 text-xs text-slate-300">
                          {sl.label}
                        </label>
                        <input
                          id={`slider-${sl.key}`}
                          type="range"
                          min={-1}
                          max={1}
                          step={0.1}
                          value={profile.loadout.sliders[sl.key]}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            onUpdateProfile((prev) => ({
                              ...prev,
                              loadout: {
                                ...prev.loadout,
                                sliders: { ...prev.loadout.sliders, [sl.key]: val },
                              },
                            }));
                          }}
                          className="flex-1 accent-amber-500"
                        />
                        <span className="w-10 text-right text-xs font-mono-tabular text-amber-400">
                          {profile.loadout.sliders[sl.key].toFixed(1)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* 7 Rig Modules */}
                  <div>
                    <h3 className="font-display text-xl font-bold text-white mb-2.5">
                      Rig Modules (7 Balanced Frames)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {RIG_MODULES.map((rig) => {
                        const owned = isUnlocked(rig.id) || rig.price === 0;
                        const equipped = profile.loadout.rigId === rig.id;
                        return (
                          <div
                            key={rig.id}
                            className={`rounded-lg border p-3.5 ${
                              equipped
                                ? 'border-amber-500 bg-amber-500/10'
                                : 'border-white/10 bg-[#0B0D11]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-display text-lg font-bold text-white">{rig.name}</span>
                              <span className="text-xs font-mono-tabular text-amber-400">
                                {owned ? (equipped ? 'EQUIPPED' : 'OWNED') : `${rig.price} Creds`}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-1">{rig.role}</p>
                            <div className="mt-2.5 flex items-center justify-between gap-2">
                              <button
                                type="button"
                                disabled={!owned && profile.safeCreds < rig.price}
                                onClick={() =>
                                  buyOrEquipCredItem(rig.id, rig.price, (prev) => ({
                                    ...prev,
                                    loadout: { ...prev.loadout, rigId: rig.id },
                                  }))
                                }
                                className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer ${
                                  equipped
                                    ? 'bg-amber-500 text-[#0B0D11]'
                                    : owned || profile.safeCreds >= rig.price
                                    ? 'bg-[#1A202C] hover:bg-amber-500 hover:text-[#0B0D11] text-white'
                                    : 'bg-[#141821] text-slate-600 cursor-not-allowed'
                                }`}
                              >
                                {equipped ? 'Active' : owned ? 'Equip' : `Buy ${rig.price}`}
                              </button>
                              {rig.price > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    addToGiftCart({
                                      itemId: rig.id,
                                      name: rig.name,
                                      category: 'rig',
                                      price: rig.price,
                                    })
                                  }
                                  className="px-2.5 py-1.5 rounded border border-white/15 text-xs text-slate-300 hover:text-white cursor-pointer"
                                >
                                  + Gift
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}

              {/* TAB 2: ARMOR SHOP */}
              {tab === 'armor' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {ARMOR_SETS.map((armor) => {
                    const owned = isUnlocked(armor.id) || armor.price === 0;
                    const equipped = profile.loadout.armorId === armor.id;
                    return (
                      <div
                        key={armor.id}
                        className={`rounded-xl border p-4 ${
                          equipped
                            ? 'border-amber-500 bg-amber-500/10'
                            : 'border-white/10 bg-[#0B0D11]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <h3 className="font-display text-xl font-bold text-white">{armor.name}</h3>
                          <span className="font-mono-tabular text-xs font-bold text-emerald-400">
                            +{armor.bonusHp} HP
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 mt-1">{armor.desc}</p>
                        <div className="mt-3 flex items-center justify-between gap-2">
                          <button
                            type="button"
                            disabled={!owned && profile.safeCreds < armor.price}
                            onClick={() =>
                              buyOrEquipCredItem(armor.id, armor.price, (prev) => ({
                                ...prev,
                                loadout: { ...prev.loadout, armorId: armor.id },
                              }))
                            }
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                              equipped
                                ? 'bg-amber-500 text-[#0B0D11]'
                                : owned || profile.safeCreds >= armor.price
                                ? 'bg-[#1A202C] hover:bg-amber-500 hover:text-[#0B0D11] text-white'
                                : 'bg-[#141821] text-slate-600 cursor-not-allowed'
                            }`}
                          >
                            {equipped ? 'Equipped' : owned ? 'Equip' : `Buy ${armor.price} Creds`}
                          </button>
                          {armor.price > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                addToGiftCart({
                                  itemId: armor.id,
                                  name: armor.name,
                                  category: 'armor',
                                  price: armor.price,
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-white/15 text-xs text-slate-300 hover:text-white cursor-pointer"
                            >
                              + Gift
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 3: APPEARANCE & GEAR */}
              {tab === 'appearance' && (
                <div className="space-y-6">
                  {/* Colors + Custom Color Spectrum */}
                  <div className="rounded-xl border border-white/10 bg-[#0B0D11] p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-xl font-bold text-white">Chassis &amp; Energy Core Colors</h3>
                      {!profile.customSpectrumUnlocked ? (
                        <button
                          type="button"
                          disabled={profile.safeCreds < 1200}
                          onClick={() => {
                            if (profile.safeCreds < 1200) return;
                            onUpdateProfile((prev) => ({
                              ...prev,
                              safeCreds: prev.safeCreds - 1200,
                              customSpectrumUnlocked: true,
                            }));
                          }}
                          className="px-3 py-1.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold cursor-pointer disabled:opacity-40"
                        >
                          Unlock Custom Spectrum (1,200 Creds)
                        </button>
                      ) : (
                        <div className="flex items-center gap-3 text-xs">
                          <label className="flex items-center gap-1.5 text-slate-300">
                            Chassis
                            <input
                              type="color"
                              value={profile.loadout.chassisColor}
                              onChange={(e) =>
                                onUpdateProfile((prev) => ({
                                  ...prev,
                                  loadout: { ...prev.loadout, skinId: 'default', chassisColor: e.target.value },
                                }))
                              }
                              className="w-7 h-7 rounded bg-transparent cursor-pointer"
                            />
                          </label>
                          <label className="flex items-center gap-1.5 text-slate-300">
                            Core
                            <input
                              type="color"
                              value={profile.loadout.coreColor}
                              onChange={(e) =>
                                onUpdateProfile((prev) => ({
                                  ...prev,
                                  loadout: { ...prev.loadout, skinId: 'default', coreColor: e.target.value },
                                }))
                              }
                              className="w-7 h-7 rounded bg-transparent cursor-pointer"
                            />
                          </label>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="text-xs text-slate-400 mb-1.5">Chassis Presets</div>
                        <div className="flex flex-wrap gap-2">
                          {CHASSIS_PRESETS.map((c) => (
                            <button
                              key={c.hex}
                              type="button"
                              aria-label={c.name}
                              onClick={() =>
                                onUpdateProfile((prev) => ({
                                  ...prev,
                                  loadout: { ...prev.loadout, skinId: 'default', chassisColor: c.hex },
                                }))
                              }
                              className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                                profile.loadout.chassisColor === c.hex ? 'border-white scale-110' : 'border-white/20'
                              }`}
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-400 mb-1.5">Energy Core Presets</div>
                        <div className="flex flex-wrap gap-2">
                          {CORE_PRESETS.map((c) => (
                            <button
                              key={c.hex}
                              type="button"
                              aria-label={c.name}
                              onClick={() =>
                                onUpdateProfile((prev) => ({
                                  ...prev,
                                  loadout: { ...prev.loadout, skinId: 'default', coreColor: c.hex },
                                }))
                              }
                              className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                                profile.loadout.coreColor === c.hex ? 'border-white scale-110' : 'border-white/20'
                              }`}
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Headgear, Back Gear, Combat Auras */}
                  {(['headgear', 'backgear', 'aura'] as const).map((cat) => {
                    const list = CRED_COSMETICS.filter((c) => c.category === cat);
                    const field =
                      cat === 'headgear'
                        ? 'headgearId'
                        : cat === 'backgear'
                        ? 'backGearId'
                        : 'auraId';
                    return (
                      <div key={cat}>
                        <h3 className="font-display text-lg font-bold text-white uppercase mb-2">
                          {cat === 'headgear' ? 'Headgear (6)' : cat === 'backgear' ? 'Back Gear (5)' : 'Combat Auras (4)'}
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          {list.map((item) => {
                            const owned = isUnlocked(item.id) || item.price === 0;
                            const equipped = profile.loadout[field] === item.id;
                            return (
                              <div
                                key={item.id}
                                className={`rounded-lg border p-3 ${
                                  equipped ? 'border-amber-500 bg-amber-500/10' : 'border-white/10 bg-[#0B0D11]'
                                }`}
                              >
                                <div className="font-semibold text-sm text-white">{item.name}</div>
                                <div className="text-xs text-slate-400 mt-0.5">{item.desc}</div>
                                <div className="mt-2.5 flex items-center justify-between gap-1.5">
                                  <button
                                    type="button"
                                    disabled={!owned && profile.safeCreds < item.price}
                                    onClick={() =>
                                      buyOrEquipCredItem(item.id, item.price, (prev) => ({
                                        ...prev,
                                        loadout: { ...prev.loadout, [field]: item.id },
                                      }))
                                    }
                                    className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                                      equipped
                                        ? 'bg-amber-500 text-[#0B0D11]'
                                        : owned || profile.safeCreds >= item.price
                                        ? 'bg-[#1A202C] text-white hover:bg-amber-500 hover:text-[#0B0D11]'
                                        : 'bg-[#141821] text-slate-600 cursor-not-allowed'
                                    }`}
                                  >
                                    {equipped ? 'Equipped' : owned ? 'Equip' : `${item.price} C`}
                                  </button>
                                  {item.price > 0 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        addToGiftCart({
                                          itemId: item.id,
                                          name: item.name,
                                          category: cat,
                                          price: item.price,
                                        })
                                      }
                                      className="px-2 py-1 rounded border border-white/15 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                                    >
                                      + Gift
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}

                  {/* 6 Premade Signature Character Skins + Custom Skin Studio */}
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <h3 className="font-display text-xl font-bold text-white">
                        Signature Character Skins &amp; Custom Skin Studio
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          if (!profile.customSkinUnlocked) {
                            if (profile.safeCreds < 55000) return;
                            onUpdateProfile((prev) => ({
                              ...prev,
                              safeCreds: prev.safeCreds - 55000,
                              customSkinUnlocked: true,
                              loadout: { ...prev.loadout, skinId: 'custom_studio' },
                            }));
                          }
                          setSkinStudioOpen(true);
                        }}
                        disabled={!profile.customSkinUnlocked && profile.safeCreds < 55000}
                        className="px-3.5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#0B0D11] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                      >
                        <Palette className="w-4 h-4" />
                        {profile.customSkinUnlocked ? 'Open Custom Skin Studio' : 'Unlock Custom Skin Studio (55,000 Creds)'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {PREMADE_SKINS.map((sk) => {
                        const owned = isUnlocked(sk.id);
                        const equipped = profile.loadout.skinId === sk.id;
                        return (
                          <div
                            key={sk.id}
                            className={`rounded-lg border p-3 ${
                              equipped ? 'border-amber-500 bg-amber-500/10' : 'border-white/10 bg-[#0B0D11]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-display text-lg font-bold text-white">{sk.name}</span>
                              <span className="flex items-center gap-1">
                                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: sk.primary }} />
                                <span className="w-3 h-3 rounded-full" style={{ backgroundColor: sk.secondary }} />
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-1">{sk.desc}</p>
                            <div className="mt-2.5 flex items-center justify-between gap-2">
                              <button
                                type="button"
                                disabled={!owned && profile.safeCreds < sk.price}
                                onClick={() =>
                                  buyOrEquipCredItem(sk.id, sk.price, (prev) => ({
                                    ...prev,
                                    loadout: { ...prev.loadout, skinId: sk.id },
                                  }))
                                }
                                className={`px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                                  equipped
                                    ? 'bg-amber-500 text-[#0B0D11]'
                                    : owned || profile.safeCreds >= sk.price
                                    ? 'bg-[#1A202C] text-white'
                                    : 'bg-[#141821] text-slate-600 cursor-not-allowed'
                                }`}
                              >
                                {equipped ? 'Equipped' : owned ? 'Equip' : `${sk.price.toLocaleString()} C`}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  addToGiftCart({
                                    itemId: sk.id,
                                    name: sk.name,
                                    category: 'skin',
                                    price: sk.price,
                                  })
                                }
                                className="px-2 py-1 rounded border border-white/15 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                              >
                                + Gift
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: EMERALD VAULT */}
              {tab === 'vault' && (
                <div className="space-y-6">
                  {/* 7 Active Tactical Relics */}
                  <div>
                    <h3 className="font-display text-xl font-bold text-emerald-400 mb-2">
                      Active Tactical Relics (Activate with [E] Once Per Match)
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {TACTICAL_RELICS.map((rel) => {
                        const owned = isUnlocked(rel.id);
                        const equipped = profile.loadout.relicId === rel.id;
                        return (
                          <div
                            key={rel.id}
                            className={`rounded-lg border p-3.5 ${
                              equipped ? 'border-emerald-500 bg-emerald-500/15' : 'border-white/10 bg-[#0B0D11]'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-display text-lg font-bold text-white">{rel.name}</span>
                              <span className="text-xs font-mono-tabular text-emerald-400">
                                {owned ? (equipped ? 'EQUIPPED' : 'OWNED') : `${rel.emeraldCost} ◈`}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400 mt-1">{rel.summary}</p>
                            <button
                              type="button"
                              disabled={!owned && profile.emeralds < rel.emeraldCost}
                              onClick={() =>
                                buyOrEquipEmeraldItem(rel.id, rel.emeraldCost, (prev) => ({
                                  ...prev,
                                  loadout: { ...prev.loadout, relicId: rel.id },
                                }))
                              }
                              className={`mt-2.5 px-3 py-1.5 rounded text-xs font-bold cursor-pointer ${
                                equipped
                                  ? 'bg-emerald-500 text-[#0B0D11]'
                                  : owned || profile.emeralds >= rel.emeraldCost
                                  ? 'bg-[#1A202C] hover:bg-emerald-500 hover:text-[#0B0D11] text-white'
                                  : 'bg-[#141821] text-slate-600 cursor-not-allowed'
                              }`}
                            >
                              {equipped ? 'Active Relic' : owned ? 'Equip Relic' : `Unlock ${rel.emeraldCost} ◈`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Emerald Cosmetics Categories */}
                  {(
                    [
                      { cat: 'armor_skin', field: 'armorSkinId', title: 'Spray-Painted Armor Skins (10)' },
                      { cat: 'hair', field: 'hairId', title: 'Hair Styles (9)' },
                      { cat: 'face_accessory', field: 'faceAccessoryId', title: 'Face Accessories (9)' },
                      { cat: 'pet', field: 'petId', title: 'Floating Orbital Pets (9)' },
                      { cat: 'emerald_backgear', field: 'emeraldBackGearId', title: 'Emerald Back Gear (8)' },
                      { cat: 'weapon_trail', field: 'weaponTrailId', title: 'Weapon FX Trails (7)' },
                    ] as const
                  ).map((section) => {
                    const list = EMERALD_VAULT_ITEMS.filter((i) => i.category === section.cat);
                    return (
                      <div key={section.cat}>
                        <h3 className="font-display text-lg font-bold text-white mb-2">{section.title}</h3>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {list.map((item) => {
                            const owned = isUnlocked(item.id) || item.price === 0;
                            const equipped = profile.loadout[section.field] === item.id;
                            return (
                              <div
                                key={item.id}
                                className={`rounded-lg border p-2.5 ${
                                  equipped ? 'border-emerald-500 bg-emerald-500/15' : 'border-white/10 bg-[#0B0D11]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="text-sm font-semibold text-white truncate">{item.name}</span>
                                  {item.color && (
                                    <span
                                      className="w-3 h-3 rounded-full shrink-0 border border-white/20"
                                      style={{ backgroundColor: item.color }}
                                    />
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-400 mt-0.5 truncate">{item.desc}</div>
                                <button
                                  type="button"
                                  disabled={!owned && profile.emeralds < item.price}
                                  onClick={() =>
                                    buyOrEquipEmeraldItem(item.id, item.price, (prev) => ({
                                      ...prev,
                                      loadout: { ...prev.loadout, [section.field]: item.id },
                                    }))
                                  }
                                  className={`mt-2 w-full py-1 rounded text-xs font-bold cursor-pointer ${
                                    equipped
                                      ? 'bg-emerald-500 text-[#0B0D11]'
                                      : owned || profile.emeralds >= item.price
                                      ? 'bg-[#1A202C] hover:bg-emerald-500 hover:text-[#0B0D11] text-white'
                                      : 'bg-[#141821] text-slate-600 cursor-not-allowed'
                                  }`}
                                >
                                  {equipped ? 'Equipped' : owned ? 'Equip' : `${item.price} ◈`}
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Multi-Item Gift Cart Footer */}
            {giftCart.length > 0 && (
              <div className="border-t border-amber-500/35 bg-[#0E1118] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs">
                  <Gift className="w-4 h-4 text-amber-400" />
                  <span className="text-white font-semibold">
                    Gift Cart: {giftCart.length} item(s)
                  </span>
                  <span className="font-mono-tabular text-amber-400 font-bold">
                    Total: {giftTotal.toLocaleString()} Creds
                  </span>
                  {giftStatus && <span className="text-emerald-400 ml-2">{giftStatus}</span>}
                </div>
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Select Gift Recipient"
                    value={giftTargetId}
                    onChange={(e) => setGiftTargetId(e.target.value)}
                    className="rounded-lg border border-white/15 bg-[#0B0D11] px-2.5 py-1.5 text-xs text-white"
                  >
                    <option value="">Select Friend...</option>
                    {profile.friends.map((f) => (
                      <option key={f.playerId} value={f.playerId}>
                        {f.callsign} ({f.friendCode})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setGiftCart([])}
                    className="px-2.5 py-1.5 rounded-lg border border-white/10 text-xs text-slate-300 cursor-pointer"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={handleSendCart}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    Send Gift Bundle
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Custom Skin Studio Modal */}
      {skinStudioOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Custom Skin Studio"
        >
          <div className="animate-modal-enter w-full max-w-4xl rounded-xl border border-sky-500/40 bg-[#12161F] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-sky-400" />
                <h3 className="font-display text-2xl font-bold text-white">CUSTOM SKIN STUDIO</h3>
              </div>
              <button
                type="button"
                onClick={() => setSkinStudioOpen(false)}
                className="p-1.5 rounded border border-white/15 text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-5">
              <div className="md:col-span-5 space-y-2">
                <FighterPreview3D
                  loadout={{ ...profile.loadout, skinId: 'custom_studio' }}
                  view={previewView}
                  pose="idle"
                  height={260}
                />
                <div className="grid grid-cols-3 gap-1.5">
                  {(['front', 'back', 'side'] as const).map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setPreviewView(v)}
                      className={`py-1 rounded text-xs font-bold capitalize cursor-pointer ${
                        previewView === v ? 'bg-sky-400 text-[#0B0D11]' : 'bg-[#0B0D11] text-slate-300'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-7 grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-400 mb-1">Front Pattern</label>
                  <select
                    value={profile.loadout.customSkin.frontPattern}
                    onChange={(e) =>
                      updateCustomSkin({ frontPattern: e.target.value as CustomSkinConfig['frontPattern'] })
                    }
                    className="w-full rounded border border-white/15 bg-[#0B0D11] px-2.5 py-2 text-white"
                  >
                    <option value="chevron">Chevron</option>
                    <option value="ribbed">Ribbed</option>
                    <option value="hex">Circuit Hex</option>
                    <option value="split">Diagonal Split</option>
                    <option value="reactor">Reactor Veins</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">Back Motif</label>
                  <select
                    value={profile.loadout.customSkin.backMotif}
                    onChange={(e) =>
                      updateCustomSkin({ backMotif: e.target.value as CustomSkinConfig['backMotif'] })
                    }
                    className="w-full rounded border border-white/15 bg-[#0B0D11] px-2.5 py-2 text-white"
                  >
                    <option value="spine">Spinal Actuator</option>
                    <option value="wings">Aero Crest</option>
                    <option value="crest">Sovereign Crest</option>
                    <option value="thruster">Forge Thruster</option>
                    <option value="halo">Halo Array</option>
                  </select>
                </div>

                <label className="flex items-center justify-between rounded border border-white/10 bg-[#0B0D11] p-2.5 text-slate-200">
                  Front Primary
                  <input
                    type="color"
                    value={profile.loadout.customSkin.frontPrimary}
                    onChange={(e) => updateCustomSkin({ frontPrimary: e.target.value })}
                  />
                </label>
                <label className="flex items-center justify-between rounded border border-white/10 bg-[#0B0D11] p-2.5 text-slate-200">
                  Front Secondary
                  <input
                    type="color"
                    value={profile.loadout.customSkin.frontSecondary}
                    onChange={(e) => updateCustomSkin({ frontSecondary: e.target.value })}
                  />
                </label>
                <label className="flex items-center justify-between rounded border border-white/10 bg-[#0B0D11] p-2.5 text-slate-200">
                  Head Armor Color
                  <input
                    type="color"
                    value={profile.loadout.customSkin.headColor}
                    onChange={(e) => updateCustomSkin({ headColor: e.target.value })}
                  />
                </label>
                <label className="flex items-center justify-between rounded border border-white/10 bg-[#0B0D11] p-2.5 text-slate-200">
                  Eye / Visor Color
                  <input
                    type="color"
                    value={profile.loadout.customSkin.eyeColor}
                    onChange={(e) => updateCustomSkin({ eyeColor: e.target.value })}
                  />
                </label>

                <div className="col-span-2 flex justify-end pt-2">
                  <button
                    type="button"
                    onClick={() => setSkinStudioOpen(false)}
                    className="px-5 py-2 rounded-lg bg-sky-500 text-[#0B0D11] font-display text-base font-extrabold cursor-pointer"
                  >
                    Save &amp; Equip Custom Skin
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
