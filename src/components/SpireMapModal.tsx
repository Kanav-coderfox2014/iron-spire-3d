import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Lock,
  MessageSquare,
  Shield,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import battlePassBackdrop from '../assets/images/battle_pass_arch_backdrop_1798627855075.jpg';
import {
  getMonthlyBattlePassSeason,
  getSkinDef,
  RARITY_COLORS,
} from '../game/catalog';
import {
  calculateLevelFromXp,
  getBattlePassClaimKey,
} from '../game/rules';
import { BattlePassTierDef, PlayerProfile, SkinId } from '../game/types';
import { FighterAvatar } from './FighterAvatar';

interface SpireMapModalProps {
  profile: PlayerProfile;
  onClaimTier: (tier: BattlePassTierDef, seasonId?: string) => void;
  onEquipSkin: (skinId: SkinId) => void;
  onOpenLocker?: () => void;
  onOpenShop?: () => void;
  onClose: () => void;
}

export const SpireMapModal: React.FC<SpireMapModalProps> = ({
  profile,
  onClaimTier,
  onEquipSkin,
  onOpenLocker,
  onOpenShop,
  onClose,
}) => {
  const [selectedPage, setSelectedPage] = useState(1);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [monthOffset, setMonthOffset] = useState<0 | 1>(0);
  const { level, xpIntoLevel, xpNeededForNext, progressPct } = calculateLevelFromXp(profile.xp);

  const season = useMemo(
    () => getMonthlyBattlePassSeason(new Date(), monthOffset),
    [monthOffset],
  );
  const isPreview = monthOffset !== 0;
  const pages = [1, 2, 3, 4, 5, 6];
  const claimedKeys = profile.claimedPassKeys ?? [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pageTiers = useMemo(
    () => season.tiers.filter((t) => t.page === selectedPage),
    [season, selectedPage],
  );

  // Featured season hero skins for the arched sunset center lineup
  const seasonSkinTiers = useMemo(
    () => season.tiers.filter((t) => t.rewardType === 'skin').slice(0, 8),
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
      !isPreview
        ? season.tiers.find(
            (t) =>
              level >= t.requiredLevel &&
              !claimedKeys.includes(getBattlePassClaimKey(season.seasonId, t.tier)),
          ) ?? null
        : null,
    [season, level, claimedKeys, isPreview],
  );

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
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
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
            </div>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div className="rounded-2xl bg-[#1A0B38]/60 border border-white/20 px-4 py-2 text-center min-w-[78px] shadow-lg">
              <div className="text-[10px] font-mono-tabular uppercase font-bold text-white/80 leading-none">
                LVL
              </div>
              <div className="font-display text-3xl font-black text-white leading-tight">
                {level}
              </div>
            </div>
            <div className="text-right drop-shadow">
              <div className="text-xs font-bold text-white">
                {totalClaimedThisMonth} / 24 Rewards Claimed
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

        {/* Center Full-Width Overlapping Season Skin Lineup (Exact Image 3 Stage) */}
        <div className={`${drawerOpen ? 'my-2' : 'my-4 sm:my-6'} flex items-end justify-center gap-1 sm:gap-2 overflow-x-auto pb-1`}>
          {seasonSkinTiers.map((tier, idx) => {
            const skinDef = getSkinDef(tier.itemId as SkinId);
            const isCenter = idx === 3 || idx === 4;
            const activeSelected = selectedPage === tier.page;
            const basePx = isCenter ? 168 : idx === 2 || idx === 5 ? 142 : idx === 1 || idx === 6 ? 124 : 112;
            const sizePx = drawerOpen ? Math.round(basePx * 0.68) : basePx;

            return (
              <button
                key={`${season.seasonId}-hero-${tier.tier}`}
                type="button"
                onClick={() => {
                  setSelectedPage(tier.page);
                  setDrawerOpen(true);
                }}
                title={`${skinDef.name} · Page ${tier.page} (LVL ${tier.requiredLevel})`}
                className={`group relative shrink-0 flex flex-col items-center cursor-pointer transition-transform duration-200 ${
                  isCenter ? 'z-20 -mx-2 sm:-mx-3' : idx === 2 || idx === 5 ? 'z-10 -mx-2' : 'z-0 -mx-1'
                } ${activeSelected ? 'scale-105' : 'hover:scale-105'}`}
              >
                <div
                  className={`rounded-2xl p-1 transition-all shadow-[0_14px_32px_rgba(0,0,0,0.45)] ${
                    activeSelected ? 'ring-2 ring-white' : 'ring-1 ring-white/20'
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
                <span className="mt-1.5 rounded-full bg-[#12072B]/80 px-2.5 py-0.5 text-[10px] font-display font-black uppercase tracking-wide text-white shadow opacity-90 group-hover:opacity-100 whitespace-nowrap">
                  {skinDef.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Expandable 4-Reward Tray for Selected Page (keeps Image 3 hero clean until inspected) */}
        {drawerOpen && (
          <div className="mb-3 rounded-2xl border border-white/25 bg-[#160A36]/92 p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <span className="font-display text-lg font-black italic uppercase text-[#FACC15]">
                  Page {selectedPage} Rewards
                </span>
                <span className="text-xs font-mono-tabular text-sky-200/85">
                  · Tier {(selectedPage - 1) * 4 + 1}–{selectedPage * 4}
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

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {pageTiers.map((tier) => {
                const unlocked = !isPreview && level >= tier.requiredLevel;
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
                          ) : (
                            <Sparkles className="w-6 h-6" style={{ color: tier.accentColor }} />
                          )}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-mono-tabular uppercase font-bold" style={{ color: rarityColor }}>
                          Tier {tier.tier} · LVL {tier.requiredLevel}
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
                          <button
                            type="button"
                            onClick={() => onEquipSkin(tier.itemId as SkinId)}
                            className={`w-full rounded-lg py-1.5 font-display text-xs font-black uppercase cursor-pointer flex items-center justify-center gap-1 ${
                              equippedSkin
                                ? 'bg-emerald-400/25 text-emerald-200 border border-emerald-400/50'
                                : 'bg-white text-[#1A0A35] hover:bg-[#FACC15]'
                            }`}
                          >
                            <Check className="w-3.5 h-3.5" />
                            {equippedSkin ? 'Equipped' : 'Equip Skin'}
                          </button>
                        ) : (
                          <div className="rounded-lg bg-emerald-400/20 py-1.5 text-center text-[10px] font-mono-tabular font-bold uppercase text-emerald-200">
                            Claimed
                          </div>
                        )
                      ) : unlocked ? (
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
                {seasonSkinTiers.slice(5, 8).map((t) => (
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
