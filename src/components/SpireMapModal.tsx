import React, { useEffect, useMemo, useState } from 'react';
import {
  Backpack,
  Calendar,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Footprints,
  GlassWater,
  Hammer,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Shield,
  Smile,
  Sparkles,
  Star,
  Wind,
  X,
} from 'lucide-react';
import battlePassBackdrop from '../assets/images/battle_pass_arch_backdrop_1798627855075.jpg';
import {
  getMonthlyBattlePassSeason,
  getSkinDef,
  RARITY_COLORS,
} from '../game/catalog';
import {
  BATTLE_PASS_LEVEL_PRICE_VBUCKS,
  calculateLevelFromXp,
  getBattlePassClaimKey,
} from '../game/rules';
import { BattlePassTierDef, FighterLoadout, PlayerProfile, SkinId } from '../game/types';
import { FighterAvatar } from './FighterAvatar';
import { FighterPreview3D, PreviewViewPreset } from './FighterPreview3D';

interface SpireMapModalProps {
  profile: PlayerProfile;
  onClaimTier: (tier: BattlePassTierDef, seasonId?: string) => void;
  onBuyPass?: (seasonId: string) => void;
  onBuyLevels?: (levelsToBuy: number) => void;
  onEquipSkin: (skinId: SkinId) => void;
  onOpenLocker?: () => void;
  onOpenShop?: () => void;
  onClose: () => void;
}

export const SpireMapModal: React.FC<SpireMapModalProps> = ({
  profile,
  onClaimTier,
  onBuyPass,
  onBuyLevels,
  onEquipSkin,
  onOpenLocker,
  onOpenShop,
  onClose,
}) => {
  const [selectedPage, setSelectedPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [monthOffset, setMonthOffset] = useState<0 | 1>(0);
  const [inspectedSkinTier, setInspectedSkinTier] = useState<BattlePassTierDef | null>(null);
  const [detailPose, setDetailPose] = useState<'idle' | 'pickaxe' | 'glider' | 'emote'>('idle');
  const [detailViewPreset, setDetailViewPreset] = useState<PreviewViewPreset>('full');
  const { level, xpIntoLevel, xpNeededForNext, progressPct } = calculateLevelFromXp(profile.xp);

  const season = useMemo(
    () => getMonthlyBattlePassSeason(new Date(), monthOffset),
    [monthOffset],
  );
  const isPreview = monthOffset !== 0;
  const pages = [1, 2, 3, 4, 5, 6];
  const claimedKeys = profile.claimedPassKeys ?? [];
  const ownsCurrentPass = Boolean(profile.ownedPassSeasons?.includes(season.seasonId));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (inspectedSkinTier) {
          setInspectedSkinTier(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, inspectedSkinTier]);

  const pageTiers = useMemo(
    () => season.tiers.filter((t) => t.page === selectedPage),
    [season, selectedPage],
  );

  // All 12 unique season skins for the arched sunset center lineup
  const seasonSkinTiers = useMemo(
    () => season.tiers.filter((t) => t.rewardType === 'skin').slice(0, 12),
    [season],
  );

  const maxPassLevel = useMemo(
    () => season.tiers.reduce((mx, t) => Math.max(mx, t.requiredLevel), 1),
    [season],
  );

  const totalClaimedThisMonth = useMemo(
    () =>
      season.tiers.filter((t) =>
        claimedKeys.includes(getBattlePassClaimKey(season.seasonId, t.tier)),
      ).length,
    [season, claimedKeys],
  );

  const nextClaimableTier = useMemo(
    () =>
      !isPreview && ownsCurrentPass
        ? season.tiers.find(
            (t) =>
              level >= t.requiredLevel &&
              !claimedKeys.includes(getBattlePassClaimKey(season.seasonId, t.tier)),
          ) ?? null
        : null,
    [season, level, claimedKeys, isPreview, ownsCurrentPass],
  );

  // Full-Viewport Fortnite Battle Pass Skin Detail Screen (matching reference image_437adaae.png!)
  if (inspectedSkinTier) {
    const activeSkin = getSkinDef(inspectedSkinTier.itemId as SkinId);
    const activePage = inspectedSkinTier.page;
    const activePageTiers = season.tiers.filter((t) => t.page === activePage);
    const claimKey = getBattlePassClaimKey(season.seasonId, inspectedSkinTier.tier);
    const isClaimed = !isPreview && claimedKeys.includes(claimKey);
    const levelMet = !isPreview && level >= inspectedSkinTier.requiredLevel;
    const equipped = profile.loadout.skinId === activeSkin.id;
    const activeIdx = seasonSkinTiers.findIndex((t) => t.tier === inspectedSkinTier.tier);
    const nextSkinTier = seasonSkinTiers[(activeIdx + 1) % Math.max(1, seasonSkinTiers.length)];

    const previewLoadout: FighterLoadout = {
      ...profile.loadout,
      skinId: activeSkin.id,
    };

    const cycleDetailView = () => {
      if (detailPose === 'idle' && detailViewPreset === 'full') {
        setDetailPose('emote');
      } else if (detailPose === 'emote') {
        setDetailPose('pickaxe');
      } else if (detailPose === 'pickaxe') {
        setDetailPose('idle');
        setDetailViewPreset('back');
      } else {
        setDetailPose('idle');
        setDetailViewPreset('full');
      }
    };

    return (
      <div
        className="fixed inset-0 z-50 overflow-hidden select-none text-white flex flex-col justify-between"
        role="dialog"
        aria-modal="true"
        aria-label={`${activeSkin.name} Battle Pass Outfit`}
        data-testid="bp-skin-detail-modal"
        style={{
          background:
            'radial-gradient(circle at 50% 48%, #F4A8BC 0%, #E07A9A 26%, #C24D6B 52%, #7D2948 76%, #3D1230 100%)',
        }}
      >
        {/* Concentric Sunset Swirl Arches matching reference image */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[1120px] h-[1120px] rounded-full border-[56px] border-white/10" />
          <div className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[820px] h-[820px] rounded-full border-[44px] border-white/12" />
          <div className="absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full bg-white/10" />
          <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#1A081E]/95 via-[#2B0C29]/65 to-transparent" />
        </div>

        {/* Top Bar: Center Circular Character Portrait Row + Right LVL Badge */}
        <div className="relative z-20 flex items-start justify-between px-4 sm:px-8 pt-4 gap-3">
          <div className="w-[72px] hidden sm:block" />

          <div className="flex items-center gap-1.5 sm:gap-2 bg-[#210A1E]/70 border border-white/25 rounded-full px-3 py-1.5 overflow-x-auto max-w-[78vw] shadow-xl">
            {seasonSkinTiers.slice(0, 8).map((st) => {
              const sDef = getSkinDef(st.itemId as SkinId);
              const isSelected = st.tier === inspectedSkinTier.tier;
              const isLocked = !ownsCurrentPass || level < st.requiredLevel;
              return (
                <button
                  key={`chip-${st.tier}`}
                  type="button"
                  onClick={() => {
                    setInspectedSkinTier(st);
                    setSelectedPage(st.page);
                    setDetailPose('idle');
                    setDetailViewPreset('full');
                  }}
                  title={sDef.name}
                  className={`relative rounded-full shrink-0 transition-transform cursor-pointer ${
                    isSelected
                      ? 'w-11 h-11 ring-[3px] ring-white scale-110 z-10'
                      : 'w-9 h-9 ring-1 ring-white/35 opacity-85 hover:opacity-100 hover:scale-105'
                  }`}
                  style={{
                    background: `radial-gradient(circle, ${sDef.accent}CC 0%, ${sDef.primary}EE 100%)`,
                  }}
                >
                  <FighterAvatar
                    loadout={{ ...profile.loadout, skinId: sDef.id }}
                    size={isSelected ? 40 : 32}
                    transparentBg
                    className="rounded-full"
                  />
                  {isLocked && (
                    <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#120616] border border-white/60 flex items-center justify-center">
                      <Lock className="w-2.5 h-2.5 text-white" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl bg-[#240B20]/75 border border-white/25 px-3.5 py-1.5 text-center min-w-[66px] shadow-xl shrink-0">
            <div className="text-[10px] font-mono-tabular uppercase font-bold text-white/80 leading-none">
              LVL
            </div>
            <div className="font-display text-2xl sm:text-3xl font-black text-white leading-tight">
              {level}
            </div>
          </div>
        </div>

        {/* Center Main Stage: Left Text | Center Full-Body 3D Preview | Right Stacked CTAs */}
        <div className="relative z-10 flex-1 grid grid-cols-1 md:grid-cols-12 items-center px-5 sm:px-10 gap-2 min-h-0">
          {/* Left: OUTFIT - FORTNITE STYLE + Huge Italic Name + Description */}
          <div className="md:col-span-4 space-y-1.5 md:pb-24">
            <div className="font-display text-xs sm:text-sm font-black italic uppercase tracking-widest text-[#FDE6EE] drop-shadow">
              OUTFIT — FORTNITE STYLE
            </div>
            <h1 className="font-display text-4xl sm:text-6xl font-black italic uppercase tracking-tight text-white leading-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.45)]">
              {activeSkin.name}
            </h1>
            <p className="text-xs sm:text-sm text-white/95 max-w-xs leading-snug drop-shadow pt-1">
              {activeSkin.desc}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-2 text-[10px] font-mono-tabular uppercase">
              <span className="rounded-full bg-black/35 border border-white/25 px-2.5 py-0.5 font-bold">
                {activeSkin.bodyType === 'female' ? 'Female Style' : 'Male Style'}
              </span>
              <span className="rounded-full bg-black/35 border border-white/25 px-2.5 py-0.5 font-bold">
                {(activeSkin.outfitStyle ?? 'tactical').replace('_', ' ')}
              </span>
              <span className="rounded-full bg-black/35 border border-white/25 px-2.5 py-0.5 font-bold">
                {activeSkin.rarity}
              </span>
            </div>
          </div>

          {/* Center: Full-Body Live Interactive 3D Character */}
          <div className="md:col-span-4 flex items-center justify-center">
            <FighterPreview3D
              loadout={previewLoadout}
              width={320}
              height={420}
              pose={detailPose}
              viewPreset={detailViewPreset}
            />
          </div>

          {/* Right: Stacked Action Buttons (Yellow CTA + Black Requires Pill + Soft Pink View Reward) */}
          <div className="md:col-span-4 flex flex-col items-stretch md:items-end gap-2.5 md:pb-24">
            {isPreview ? (
              <div className="w-full max-w-[260px] rounded-full bg-[#19091E] border border-white/20 py-2.5 px-6 text-center font-display text-sm font-black italic uppercase tracking-wider text-sky-200">
                NEXT MONTH · LVL {inspectedSkinTier.requiredLevel}
              </div>
            ) : isClaimed ? (
              <button
                type="button"
                onClick={() => onEquipSkin(activeSkin.id)}
                className="w-full max-w-[260px] rounded-xl bg-[#EEFF00] hover:bg-[#F7FF66] text-[#140A1F] py-2.5 px-6 font-display text-lg font-black italic uppercase tracking-wider shadow-[0_8px_24px_rgba(238,255,0,0.45)] cursor-pointer transition-transform active:scale-95"
              >
                {equipped ? 'EQUIPPED ✓' : 'EQUIP OUTFIT'}
              </button>
            ) : !ownsCurrentPass ? (
              <button
                type="button"
                disabled={profile.vbucks < season.priceVbucks}
                onClick={() => onBuyPass?.(season.seasonId)}
                className="w-full max-w-[260px] rounded-xl bg-[#EEFF00] hover:bg-[#F7FF66] disabled:opacity-50 text-[#140A1F] py-2.5 px-6 font-display text-lg font-black italic uppercase tracking-wider shadow-[0_8px_24px_rgba(238,255,0,0.45)] cursor-pointer transition-transform active:scale-95"
              >
                GET BATTLE PASS
              </button>
            ) : levelMet ? (
              <button
                type="button"
                onClick={() => onClaimTier(inspectedSkinTier, season.seasonId)}
                className="w-full max-w-[260px] rounded-xl bg-[#EEFF00] hover:bg-[#F7FF66] text-[#140A1F] py-2.5 px-6 font-display text-lg font-black italic uppercase tracking-wider shadow-[0_8px_24px_rgba(238,255,0,0.45)] cursor-pointer transition-transform active:scale-95"
              >
                CLAIM OUTFIT
              </button>
            ) : (
              <div className="w-full max-w-[260px] rounded-xl bg-[#EEFF00]/80 text-[#140A1F] py-2.5 px-6 text-center font-display text-lg font-black italic uppercase tracking-wider">
                LOCKED OUTFIT
              </div>
            )}

            <div className="w-full max-w-[260px] rounded-full bg-[#120A1E] border border-white/15 py-1.5 px-5 text-center font-display text-xs sm:text-sm font-black italic uppercase tracking-widest text-white shadow">
              {isClaimed ? 'UNLOCKED' : `REQUIRES LVL ${inspectedSkinTier.requiredLevel}`}
            </div>

            {!isPreview && !levelMet && onBuyLevels && (
              <button
                type="button"
                data-testid="bp-detail-buy-to-level-btn"
                disabled={
                  profile.vbucks < (inspectedSkinTier.requiredLevel - level) * BATTLE_PASS_LEVEL_PRICE_VBUCKS
                }
                onClick={() => onBuyLevels(inspectedSkinTier.requiredLevel - level)}
                className={`w-full max-w-[260px] rounded-xl py-2 px-5 font-display text-xs sm:text-sm font-black italic uppercase tracking-wider shadow transition-transform ${
                  profile.vbucks >= (inspectedSkinTier.requiredLevel - level) * BATTLE_PASS_LEVEL_PRICE_VBUCKS
                    ? 'bg-sky-400 hover:bg-sky-300 text-[#09132B] cursor-pointer active:scale-95'
                    : 'bg-white/15 text-white/50 cursor-not-allowed'
                }`}
              >
                BUY TO LVL {inspectedSkinTier.requiredLevel} ·{' '}
                {((inspectedSkinTier.requiredLevel - level) * BATTLE_PASS_LEVEL_PRICE_VBUCKS).toLocaleString()} V
              </button>
            )}

            <button
              type="button"
              data-testid="bp-detail-view-reward-btn"
              onClick={cycleDetailView}
              className="w-full max-w-[260px] rounded-xl bg-[#FBE5EE]/92 hover:bg-white text-[#230B20] border-2 border-white py-2.5 px-6 font-display text-base sm:text-lg font-black italic uppercase tracking-wider shadow-lg cursor-pointer transition-transform active:scale-95"
            >
              VIEW REWARD · {detailPose === 'idle' && detailViewPreset === 'back' ? 'BACK' : detailPose.toUpperCase()}
            </button>
          </div>
        </div>

        {/* Bottom Reward Strip + Page Switcher + ESC BACK */}
        <div className="relative z-20 px-4 sm:px-8 pb-3 pt-1 flex flex-col gap-2.5">
          <div className="flex items-end justify-center gap-2 sm:gap-2.5 overflow-x-auto pb-1">
            {activePageTiers.map((t) => {
              const isSelf = t.tier === inspectedSkinTier.tier;
              const isTUnlocked = ownsCurrentPass && level >= t.requiredLevel && !isPreview;
              const tSkin = t.rewardType === 'skin' ? getSkinDef(t.itemId as SkinId) : null;
              return (
                <button
                  key={`strip-${t.tier}`}
                  type="button"
                  onClick={() => {
                    if (t.rewardType === 'skin') {
                      setInspectedSkinTier(t);
                      setDetailPose('idle');
                      setDetailViewPreset('full');
                    } else if (t.rewardType === 'emote') {
                      setDetailPose('emote');
                      setDetailViewPreset('full');
                    } else if (t.rewardType === 'pickaxe') {
                      setDetailPose('pickaxe');
                      setDetailViewPreset('full');
                    } else if (t.rewardType === 'glider') {
                      setDetailPose('glider');
                      setDetailViewPreset('full');
                    } else if (t.rewardType === 'backgear') {
                      setDetailPose('idle');
                      setDetailViewPreset('back');
                    } else if (t.rewardType === 'kicks') {
                      setDetailPose('idle');
                      setDetailViewPreset('feet');
                    }
                  }}
                  style={{
                    background: isSelf
                      ? `linear-gradient(160deg, #FB923C 0%, #EA580C 60%, #7C2D12 100%)`
                      : `linear-gradient(160deg, ${t.accentColor}99 0%, #24102F 100%)`,
                  }}
                  className={`relative shrink-0 rounded-xl overflow-hidden flex flex-col items-center justify-center transition-transform cursor-pointer ${
                    isSelf
                      ? 'w-[132px] sm:w-[154px] h-[108px] sm:h-[118px] ring-[3px] ring-white scale-105 shadow-[0_0_24px_rgba(255,255,255,0.6)]'
                      : 'w-[78px] sm:w-[88px] h-[94px] sm:h-[102px] ring-1 ring-white/30 hover:scale-105'
                  }`}
                >
                  {!isTUnlocked && (
                    <span className="absolute top-1.5 left-1.5 w-4 h-4 rounded-full bg-black/65 flex items-center justify-center">
                      <Lock className="w-2.5 h-2.5 text-white" />
                    </span>
                  )}
                  {tSkin ? (
                    <FighterAvatar loadout={{ ...profile.loadout, skinId: tSkin.id }} size={isSelf ? 92 : 68} transparentBg />
                  ) : t.rewardType === 'vbucks' ? (
                    <span className="w-11 h-11 rounded-full bg-gradient-to-br from-white via-sky-200 to-sky-500 text-[#0A192F] font-display text-2xl font-black italic flex items-center justify-center shadow-lg">
                      V
                    </span>
                  ) : t.rewardType === 'kicks' ? (
                    <Footprints className="w-9 h-9 text-white drop-shadow" />
                  ) : t.rewardType === 'cocktail' ? (
                    <GlassWater className="w-9 h-9 text-white drop-shadow" />
                  ) : t.rewardType === 'emote' ? (
                    <Smile className="w-9 h-9 text-white drop-shadow" />
                  ) : t.rewardType === 'loading_screen' ? (
                    <ImageIcon className="w-9 h-9 text-white drop-shadow" />
                  ) : t.rewardType === 'backgear' ? (
                    <Backpack className="w-9 h-9 text-white drop-shadow" />
                  ) : t.rewardType === 'pickaxe' ? (
                    <Hammer className="w-9 h-9 text-white drop-shadow" />
                  ) : t.rewardType === 'glider' ? (
                    <Wind className="w-9 h-9 text-white drop-shadow" />
                  ) : (
                    <Sparkles className="w-9 h-9 text-white drop-shadow" />
                  )}
                </button>
              );
            })}

            {/* Next Outfit Teaser Card */}
            {nextSkinTier && nextSkinTier.tier !== inspectedSkinTier.tier && (
              <button
                type="button"
                onClick={() => {
                  setInspectedSkinTier(nextSkinTier);
                  setSelectedPage(nextSkinTier.page);
                  setDetailPose('idle');
                  setDetailViewPreset('full');
                }}
                className="relative w-[132px] sm:w-[154px] h-[94px] sm:h-[102px] shrink-0 rounded-xl overflow-hidden bg-gradient-to-br from-[#F472B6]/70 via-[#6B21A8]/80 to-[#1E1036] ring-1 ring-white/35 hover:ring-white cursor-pointer flex items-center justify-between px-2.5"
              >
                <div className="text-left leading-none z-10">
                  <div className="text-[8px] font-mono-tabular uppercase text-white/80">FORTNITE</div>
                  <div className="font-display text-xs font-black italic uppercase text-white">NEXT SKIN</div>
                </div>
                <FighterAvatar
                  loadout={{ ...profile.loadout, skinId: nextSkinTier.itemId as SkinId }}
                  size={68}
                  transparentBg
                />
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="hidden sm:inline text-[10px] font-mono-tabular text-white/60">
              {season.monthLabel} · Page {activePage}/6
            </span>

            <div className="flex items-center gap-2 mx-auto">
              <button
                type="button"
                onClick={() => {
                  const prevIdx = (activeIdx - 1 + seasonSkinTiers.length) % seasonSkinTiers.length;
                  setInspectedSkinTier(seasonSkinTiers[prevIdx]);
                  setSelectedPage(seasonSkinTiers[prevIdx].page);
                }}
                className="w-7 h-7 rounded-md bg-white/20 hover:bg-white/35 flex items-center justify-center cursor-pointer"
                aria-label="Previous Skin"
              >
                <ChevronLeft className="w-4 h-4 text-white" />
              </button>
              <span className="font-display text-sm font-black italic text-white px-2">
                {activeIdx + 1}/{seasonSkinTiers.length}
              </span>
              <button
                type="button"
                onClick={() => {
                  const nextIdx = (activeIdx + 1) % seasonSkinTiers.length;
                  setInspectedSkinTier(seasonSkinTiers[nextIdx]);
                  setSelectedPage(seasonSkinTiers[nextIdx].page);
                }}
                className="w-7 h-7 rounded-md bg-white/20 hover:bg-white/35 flex items-center justify-center cursor-pointer"
                aria-label="Next Skin"
              >
                <ChevronRight className="w-4 h-4 text-white" />
              </button>
            </div>

            <button
              type="button"
              data-testid="bp-detail-back-btn"
              onClick={() => setInspectedSkinTier(null)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-black/45 hover:bg-white hover:text-[#1A0A35] border border-white/25 px-3 py-1.5 font-display text-xs font-black italic uppercase tracking-wider cursor-pointer transition-colors"
            >
              <span className="rounded bg-white text-[#120616] px-1.5 py-0.5 text-[9px] not-italic font-mono-tabular">ESC</span>
              BACK
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-40 overflow-y-auto select-none text-white bg-[#140A2E]"
      role="dialog"
      aria-modal="true"
      aria-label="Battle Pass"
      data-testid="battle-pass-modal"
    >
      {/* Full-Viewport Sunset-to-Violet Concentric Arched Sky Backdrop (Image 3) */}
      <div className="fixed inset-0 pointer-events-none">
        <img
          src={battlePassBackdrop}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#1A0D3D]/35 via-transparent to-[#0D0620]/90" />
      </div>

      <div className="relative z-10 min-h-full w-full max-w-[1440px] mx-auto px-4 sm:px-8 py-4 sm:py-5 flex flex-col justify-between">
        {/* Top Fortnite Navigation Bar (Exact Image 3 Layout) */}
        <header className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md px-3 py-1 font-display text-sm sm:text-base font-black italic uppercase tracking-wider text-white/90 hover:text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              PLAY
            </button>
            <button
              type="button"
              onClick={() => (onOpenLocker ? onOpenLocker() : onClose())}
              className="rounded-md px-3 py-1 font-display text-sm sm:text-base font-black italic uppercase tracking-wider text-white/90 hover:text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              LOCKER
            </button>
            <span className="rounded-md bg-[#E9D5FF] text-[#1A0A35] px-3 py-1 font-display text-sm sm:text-base font-black italic uppercase tracking-wider whitespace-nowrap shadow">
              PASSES
            </span>
            <button
              type="button"
              onClick={() => (onOpenShop ? onOpenShop() : onClose())}
              className="rounded-md px-3 py-1 font-display text-sm sm:text-base font-black italic uppercase tracking-wider text-white/90 hover:text-white hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              SHOP
            </button>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1.5 font-mono-tabular text-sm font-bold text-white drop-shadow">
              <span className="w-4 h-4 rounded-full bg-white text-[#1A0A35] text-[10px] font-display font-black flex items-center justify-center">
                V
              </span>
              {profile.vbucks.toLocaleString()}
            </div>
            <FighterAvatar loadout={profile.loadout} size={32} className="rounded-full border border-emerald-400" />
            <button
              type="button"
              onClick={onClose}
              className="rounded-full bg-black/35 hover:bg-white hover:text-[#1A0A35] p-1.5 text-white cursor-pointer transition-colors"
              aria-label="Close Battle Pass"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Hero Upper Band: Crest + BATTLE PASS Title + Action Buttons (left) & LVL Square (right) */}
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-slate-100 via-slate-300 to-slate-500 border border-white/60 shadow-xl flex items-center justify-center text-[#1A0A35]">
                <Shield className="w-7 h-7 fill-current" />
              </div>
              <div>
                <h1 className="font-display text-3xl sm:text-5xl font-black italic uppercase tracking-tight text-white leading-none drop-shadow-[0_3px_10px_rgba(0,0,0,0.45)]">
                  BATTLE PASS
                </h1>
                <div className="text-xs sm:text-sm font-display font-bold uppercase tracking-widest text-white/90 mt-0.5 drop-shadow">
                  {season.title} · {isPreview ? 'NEXT MONTH PREVIEW' : `${season.daysRemaining}D LEFT`}
                </div>
                <div className="mt-1.5 inline-flex items-center gap-2 rounded-full bg-black/45 border border-white/20 px-3 py-0.5 text-[10px] sm:text-[11px] font-mono-tabular font-bold text-[#FACC15]">
                  <span>{season.priceVbucks.toLocaleString()} V → {season.totalVbucksReward.toLocaleString()} V BACK</span>
                  <span className="text-white/40">·</span>
                  <span className="text-sky-200">{seasonSkinTiers.length} UNIQUE SKINS</span>
                  <span className="text-white/40">·</span>
                  <span className="text-emerald-300">KICKS · COCKTAILS · EMOTES · SCREENS</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {!isPreview && !ownsCurrentPass ? (
                <button
                  type="button"
                  data-testid="bp-buy-btn"
                  disabled={profile.vbucks < season.priceVbucks}
                  onClick={() => onBuyPass?.(season.seasonId)}
                  className={`rounded-lg px-5 py-2.5 font-display text-sm sm:text-base font-black uppercase tracking-wider shadow-[0_8px_22px_rgba(250,204,21,0.4)] transition-transform ${
                    profile.vbucks >= season.priceVbucks
                      ? 'bg-[#FACC15] hover:bg-[#FDE047] text-[#1A0A35] cursor-pointer active:scale-95'
                      : 'bg-white/20 text-white/60 cursor-not-allowed'
                  }`}
                >
                  BUY PASS · {season.priceVbucks.toLocaleString()} V
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="bp-primary-cta"
                  onClick={() => {
                    if (nextClaimableTier) {
                      onClaimTier(nextClaimableTier, season.seasonId);
                    } else {
                      setDrawerOpen(true);
                    }
                  }}
                  className="rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#1A0A35] px-5 py-2.5 font-display text-sm sm:text-base font-black uppercase tracking-wider cursor-pointer shadow-[0_8px_22px_rgba(250,204,21,0.4)] transition-transform active:scale-95"
                >
                  {nextClaimableTier ? `CLAIM TIER ${nextClaimableTier.tier}` : 'VIEW PASS REWARDS'}
                </button>
              )}
              <button
                type="button"
                data-testid="bp-next-month-toggle"
                onClick={() => {
                  setMonthOffset((m) => (m === 0 ? 1 : 0));
                  setSelectedPage(1);
                }}
                className={`rounded-lg px-4 py-2.5 font-display text-xs sm:text-sm font-black uppercase tracking-wider cursor-pointer flex items-center gap-1.5 transition-colors ${
                  isPreview
                    ? 'bg-white text-[#1A0A35]'
                    : 'bg-white/20 hover:bg-white/30 text-white'
                }`}
              >
                <Calendar className="w-4 h-4" />
                {isPreview ? 'BACK TO THIS MONTH' : 'PREVIEW NEXT MONTH'}
              </button>
              {!isPreview && onBuyLevels && (
                <>
                  <button
                    type="button"
                    data-testid="bp-buy-1-lvl-btn"
                    disabled={profile.vbucks < BATTLE_PASS_LEVEL_PRICE_VBUCKS}
                    onClick={() => onBuyLevels(1)}
                    className={`rounded-lg px-3.5 py-2.5 font-display text-xs sm:text-sm font-black uppercase tracking-wider transition-colors ${
                      profile.vbucks >= BATTLE_PASS_LEVEL_PRICE_VBUCKS
                        ? 'bg-sky-400 hover:bg-sky-300 text-[#09132B] cursor-pointer shadow'
                        : 'bg-white/15 text-white/50 cursor-not-allowed'
                    }`}
                  >
                    +1 LVL · 1,000 V
                  </button>
                  <button
                    type="button"
                    data-testid="bp-buy-5-lvl-btn"
                    disabled={profile.vbucks < BATTLE_PASS_LEVEL_PRICE_VBUCKS * 5}
                    onClick={() => onBuyLevels(5)}
                    className={`rounded-lg px-3.5 py-2.5 font-display text-xs sm:text-sm font-black uppercase tracking-wider transition-colors ${
                      profile.vbucks >= BATTLE_PASS_LEVEL_PRICE_VBUCKS * 5
                        ? 'bg-indigo-400 hover:bg-indigo-300 text-[#09132B] cursor-pointer shadow'
                        : 'bg-white/15 text-white/50 cursor-not-allowed'
                    }`}
                  >
                    +5 LVL · 5,000 V
                  </button>
                  {level < maxPassLevel && (
                    <button
                      type="button"
                      data-testid="bp-buy-max-lvl-btn"
                      disabled={
                        profile.vbucks < (maxPassLevel - level) * BATTLE_PASS_LEVEL_PRICE_VBUCKS
                      }
                      onClick={() => onBuyLevels(maxPassLevel - level)}
                      className={`rounded-lg px-3.5 py-2.5 font-display text-xs sm:text-sm font-black uppercase tracking-wider transition-colors ${
                        profile.vbucks >= (maxPassLevel - level) * BATTLE_PASS_LEVEL_PRICE_VBUCKS
                          ? 'bg-emerald-400 hover:bg-emerald-300 text-[#062C22] cursor-pointer shadow'
                          : 'bg-white/15 text-white/50 cursor-not-allowed'
                      }`}
                    >
                      MAX LVL {maxPassLevel} ·{' '}
                      {((maxPassLevel - level) * BATTLE_PASS_LEVEL_PRICE_VBUCKS).toLocaleString()} V
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="rounded-2xl bg-[#1A0B38]/60 border border-white/20 px-4 py-2 text-center min-w-[78px] shadow-lg">
              <div className="text-[10px] font-mono-tabular uppercase font-bold text-white/80 leading-none">
                LVL
              </div>
              <div className="font-display text-3xl font-black text-white leading-tight" data-testid="bp-level-value">
                {level}
              </div>
            </div>
            <div className="text-right drop-shadow">
              <div className="text-xs font-bold text-white">
                {totalClaimedThisMonth} / {season.tiers.length} Rewards Claimed
              </div>
              <div className="mt-1 w-40 h-1.5 rounded-full bg-black/40 overflow-hidden ml-auto">
                <div
                  className="h-full bg-gradient-to-r from-[#38BDF8] to-[#FACC15]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="text-[10px] font-mono-tabular text-white/80 mt-0.5">
                {xpIntoLevel.toLocaleString()} / {xpNeededForNext.toLocaleString()} XP
              </div>
            </div>
          </div>
        </div>

        {/* Center Full-Width Overlapping 12-Skin Season Lineup */}
        <div
          data-testid="bp-skin-lineup"
          className={`${drawerOpen ? 'my-2' : 'my-4 sm:my-6'} flex items-end justify-start xl:justify-center gap-1 overflow-x-auto pb-2 px-1`}
        >
          {seasonSkinTiers.map((tier, idx) => {
            const skinDef = getSkinDef(tier.itemId as SkinId);
            const distFromCenter = Math.abs(idx - 5.5);
            const isCenter = distFromCenter <= 1;
            const activeSelected = selectedPage === tier.page;
            const basePx = isCenter ? 100 : distFromCenter <= 2.5 ? 88 : distFromCenter <= 4 ? 78 : 70;
            const sizePx = drawerOpen ? Math.round(basePx * 0.82) : basePx;

            return (
              <button
                key={`${season.seasonId}-hero-${tier.tier}`}
                type="button"
                data-testid={`bp-hero-skin-${skinDef.id}`}
                onClick={() => {
                  setSelectedPage(tier.page);
                  setInspectedSkinTier(tier);
                  setDetailPose('idle');
                  setDetailViewPreset('full');
                }}
                title={`${skinDef.name} · Page ${tier.page} (LVL ${tier.requiredLevel})`}
                className={`group relative shrink-0 flex flex-col items-center cursor-pointer transition-transform duration-200 ${
                  isCenter ? 'z-20' : 'z-10'
                } ${activeSelected ? 'scale-105' : 'hover:scale-105'}`}
              >
                <div
                  className={`rounded-2xl p-0.5 transition-all shadow-[0_12px_26px_rgba(0,0,0,0.45)] ${
                    activeSelected ? 'ring-2 ring-white' : 'ring-1 ring-white/25'
                  }`}
                  style={{
                    background: `radial-gradient(circle at 50% 25%, ${skinDef.accent}CC, ${skinDef.primary}EE 72%, rgba(16,8,38,0.92) 100%)`,
                  }}
                >
                  <FighterAvatar
                    loadout={{ ...profile.loadout, skinId: skinDef.id }}
                    size={sizePx}
                    transparentBg
                  />
                </div>
                <span className="mt-1 rounded-full bg-[#12072B]/85 px-2 py-0.5 text-[9px] font-display font-black uppercase tracking-wide text-white shadow opacity-90 group-hover:opacity-100 whitespace-nowrap max-w-[100px] truncate">
                  {skinDef.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Expandable 6-Reward Tray for Selected Page */}
        {drawerOpen && (
          <div className="mb-3 rounded-2xl border border-white/25 bg-[#160A36]/92 p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-black italic uppercase text-[#FACC15]">
                  Page {selectedPage} Rewards
                </span>
                <span className="text-xs font-mono-tabular text-sky-200/85">
                  · Tier {(selectedPage - 1) * 6 + 1}–{selectedPage * 6}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="text-xs font-bold uppercase text-white/80 hover:text-white cursor-pointer flex items-center gap-1"
              >
                Hide <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {pageTiers.map((tier) => {
                const levelMet = !isPreview && level >= tier.requiredLevel;
                const unlocked = levelMet && ownsCurrentPass;
                const claimKey = getBattlePassClaimKey(season.seasonId, tier.tier);
                const claimed = !isPreview && claimedKeys.includes(claimKey);
                const rarityColor = RARITY_COLORS[tier.rarity].hex;
                const isSkin = tier.rewardType === 'skin';
                const equippedSkin = isSkin && profile.loadout.skinId === tier.itemId;
                const skinDef = isSkin ? getSkinDef(tier.itemId as SkinId) : null;

                return (
                  <div
                    key={`${season.seasonId}-${tier.tier}`}
                    className={`rounded-xl border p-3 flex flex-col justify-between ${
                      claimed
                        ? 'border-emerald-400/70 bg-emerald-950/35'
                        : unlocked
                        ? 'border-[#FACC15] bg-white/10'
                        : 'border-white/15 bg-black/30'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {isSkin && skinDef ? (
                        <FighterAvatar
                          loadout={{ ...profile.loadout, skinId: skinDef.id }}
                          size={48}
                          className="rounded-lg border-white/25"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                          {tier.rewardType === 'vbucks' ? (
                            <span className="font-display text-2xl font-black text-[#38BDF8]">V</span>
                          ) : tier.rewardType === 'kicks' ? (
                            <Footprints className="w-6 h-6" style={{ color: tier.accentColor }} />
                          ) : tier.rewardType === 'cocktail' ? (
                            <GlassWater className="w-6 h-6" style={{ color: tier.accentColor }} />
                          ) : tier.rewardType === 'emote' ? (
                            <Smile className="w-6 h-6" style={{ color: tier.accentColor }} />
                          ) : tier.rewardType === 'loading_screen' ? (
                            <ImageIcon className="w-6 h-6" style={{ color: tier.accentColor }} />
                          ) : tier.rewardType === 'backgear' ? (
                            <Backpack className="w-6 h-6" style={{ color: tier.accentColor }} />
                          ) : tier.rewardType === 'pickaxe' ? (
                            <Hammer className="w-6 h-6" style={{ color: tier.accentColor }} />
                          ) : tier.rewardType === 'glider' ? (
                            <Wind className="w-6 h-6" style={{ color: tier.accentColor }} />
                          ) : (
                            <Sparkles className="w-6 h-6" style={{ color: tier.accentColor }} />
                          )}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-mono-tabular uppercase font-bold" style={{ color: rarityColor }}>
                          Tier {tier.tier} · LVL {tier.requiredLevel} · {tier.rewardType.replace('_', ' ')}
                        </div>
                        <div className="font-display text-base font-black italic uppercase text-white truncate">
                          {tier.name}
                        </div>
                        <div className="text-[10px] text-white/75 truncate">{tier.desc}</div>
                      </div>
                    </div>

                    <div className="mt-2.5">
                      {isPreview ? (
                        <div className="rounded-lg bg-black/40 py-1.5 text-center text-[10px] font-mono-tabular uppercase text-sky-200">
                          Next Month · LVL {tier.requiredLevel}
                        </div>
                      ) : claimed ? (
                        isSkin ? (
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setInspectedSkinTier(tier);
                                setDetailPose('idle');
                                setDetailViewPreset('full');
                              }}
                              className="rounded-lg bg-white/15 hover:bg-white/30 px-2.5 py-1.5 font-display text-xs font-black uppercase text-white cursor-pointer"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => onEquipSkin(tier.itemId as SkinId)}
                              className={`flex-1 rounded-lg py-1.5 font-display text-xs font-black uppercase cursor-pointer flex items-center justify-center gap-1 ${
                                equippedSkin
                                  ? 'bg-emerald-400/25 text-emerald-200 border border-emerald-400/50'
                                  : 'bg-white text-[#1A0A35] hover:bg-[#FACC15]'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" />
                              {equippedSkin ? 'Equipped' : 'Equip Skin'}
                            </button>
                          </div>
                        ) : (
                          <div className="rounded-lg bg-emerald-400/20 py-1.5 text-center text-[10px] font-mono-tabular font-bold uppercase text-emerald-200">
                            Claimed
                          </div>
                        )
                      ) : !ownsCurrentPass ? (
                        <button
                          type="button"
                          disabled={profile.vbucks < season.priceVbucks}
                          onClick={() => onBuyPass?.(season.seasonId)}
                          className="w-full rounded-lg bg-white/15 hover:bg-[#FACC15] hover:text-[#1A0A35] disabled:opacity-50 py-1.5 text-center text-[10px] font-mono-tabular font-bold uppercase text-[#FACC15] flex items-center justify-center gap-1 cursor-pointer transition-colors"
                        >
                          <Lock className="w-3 h-3" />
                          Buy Pass ({season.priceVbucks.toLocaleString()} V)
                        </button>
                      ) : levelMet ? (
                        <button
                          type="button"
                          onClick={() => onClaimTier(tier, season.seasonId)}
                          className="w-full rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#1A0A35] py-1.5 font-display text-sm font-black italic uppercase cursor-pointer flex items-center justify-center gap-1"
                        >
                          <Star className="w-3.5 h-3.5 fill-current" />
                          Claim Reward
                        </button>
                      ) : (
                        <div className="rounded-lg bg-black/40 py-1.5 text-center text-[10px] font-mono-tabular uppercase text-white/60 flex items-center justify-center gap-1">
                          <Lock className="w-3 h-3" />
                          Reach LVL {tier.requiredLevel}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Bottom Horizontal Reward/Page Strip (Exact Image 3 Signature Row) */}
        <div className="space-y-3">
          <div className="flex items-stretch justify-center gap-2 sm:gap-2.5 overflow-x-auto pb-1">
            {pages.map((p) => {
              const pageList = season.tiers.filter((t) => t.page === p);
              const claimedCount = pageList.filter((t) =>
                claimedKeys.includes(getBattlePassClaimKey(season.seasonId, t.tier)),
              ).length;
              const headlineSkin = pageList.find((t) => t.rewardType === 'skin');
              const minLvl = Math.min(...pageList.map((t) => t.requiredLevel));
              const active = selectedPage === p && drawerOpen;
              const sDef = headlineSkin ? getSkinDef(headlineSkin.itemId as SkinId) : null;

              return (
                <button
                  key={p}
                  type="button"
                  data-testid={`bp-page-${p}`}
                  onClick={() => {
                    if (selectedPage === p && drawerOpen) {
                      setDrawerOpen(false);
                    } else {
                      setSelectedPage(p);
                      setDrawerOpen(true);
                    }
                  }}
                  style={{
                    background: sDef
                      ? `linear-gradient(160deg, ${sDef.accent}AA 0%, ${sDef.primary}DD 100%)`
                      : 'linear-gradient(160deg, #4F46E5 0%, #1E1B4B 100%)',
                  }}
                  className={`relative w-[84px] sm:w-[98px] h-[108px] sm:h-[120px] shrink-0 rounded-xl overflow-hidden flex flex-col justify-between cursor-pointer transition-transform ${
                    active
                      ? 'ring-[3px] ring-white scale-105 shadow-[0_0_20px_rgba(255,255,255,0.65)]'
                      : 'ring-1 ring-white/25 hover:scale-105 hover:ring-white/80'
                  }`}
                >
                  {sDef && (
                    <FighterAvatar
                      loadout={{ ...profile.loadout, skinId: sDef.id }}
                      size={90}
                      transparentBg
                      className="w-full h-full"
                    />
                  )}
                  <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/90 via-black/60 to-transparent pt-3 pb-1 text-center font-display text-[11px] font-black italic uppercase tracking-wider text-white">
                    {p === 1 ? `${claimedCount}/${pageList.length}` : `LVL ${minLvl}`}
                  </div>
                </button>
              );
            })}

            {/* Bonus Rewards Wide Card on the Right (Exact Image 3) */}
            <button
              type="button"
              onClick={() => {
                setSelectedPage(6);
                setDrawerOpen(true);
              }}
              className="relative w-[170px] sm:w-[210px] h-[108px] sm:h-[120px] shrink-0 rounded-xl overflow-hidden bg-gradient-to-br from-[#3B1F6E] via-[#1F1240] to-[#0D0720] ring-1 ring-white/30 hover:ring-white cursor-pointer flex flex-col justify-end p-2.5 transition-transform hover:scale-[1.03]"
            >
              <div className="absolute inset-x-2 top-2 flex items-center justify-center -space-x-3">
                {seasonSkinTiers.slice(9, 12).map((t) => (
                  <FighterAvatar
                    key={`bonus-${t.tier}`}
                    loadout={{ ...profile.loadout, skinId: t.itemId as SkinId }}
                    size={56}
                    transparentBg
                    className="rounded-lg border border-white/35 bg-[#12082A]/70 shadow-md"
                  />
                ))}
              </div>
              <div className="relative z-10 text-center font-display text-xs font-black italic uppercase tracking-wider text-white drop-shadow flex items-center justify-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#FACC15]" />
                Bonus Rewards
                <ChevronRight className="w-3.5 h-3.5" />
              </div>
            </button>
          </div>

          {/* Centered Bottom White Pill & Right Chat Hint (Exact Image 3) */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <span className="hidden sm:inline-block text-[10px] font-mono-tabular text-white/55">
              {season.monthLabel}
            </span>
            <button
              type="button"
              onClick={() => setDrawerOpen((o) => !o)}
              className="mx-auto rounded-xl bg-[#EFE5FF] hover:bg-white text-[#1A0A35] px-6 py-2 font-display text-sm font-black uppercase tracking-wider flex items-center gap-1.5 cursor-pointer shadow-lg transition-transform active:scale-95"
            >
              <ChevronDown className={`w-4 h-4 transition-transform ${drawerOpen ? 'rotate-180' : ''}`} />
              {drawerOpen ? 'HIDE REWARDS' : 'MORE PASSES & TIERS'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="hidden sm:flex items-center gap-1.5 rounded-lg bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-bold uppercase text-white cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Back
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
