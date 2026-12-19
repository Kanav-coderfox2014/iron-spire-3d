import React, { useMemo, useState } from 'react';
import {
  Award,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Lock,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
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
  onClose: () => void;
}

export const SpireMapModal: React.FC<SpireMapModalProps> = ({
  profile,
  onClaimTier,
  onEquipSkin,
  onClose,
}) => {
  const [selectedPage, setSelectedPage] = useState(1);
  const [monthOffset, setMonthOffset] = useState<0 | 1>(0);
  const { level, xpIntoLevel, xpNeededForNext, progressPct } = calculateLevelFromXp(profile.xp);

  const season = useMemo(
    () => getMonthlyBattlePassSeason(new Date(), monthOffset),
    [monthOffset],
  );
  const isPreview = monthOffset !== 0;
  const pages = [1, 2, 3, 4, 5, 6];
  const claimedKeys = profile.claimedPassKeys ?? [];

  const pageTiers = useMemo(
    () => season.tiers.filter((t) => t.page === selectedPage),
    [season, selectedPage],
  );

  const totalClaimedThisMonth = useMemo(
    () =>
      season.tiers.filter((t) =>
        claimedKeys.includes(getBattlePassClaimKey(season.seasonId, t.tier)),
      ).length,
    [season, claimedKeys],
  );

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Battle Pass"
    >
      <div className="animate-modal-enter w-full max-w-6xl rounded-2xl border-2 border-sky-400/50 bg-gradient-to-b from-[#0E245E] to-[#081229] p-4 sm:p-6 shadow-2xl my-auto">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-sky-400/25">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular uppercase tracking-widest text-[#FACC15] font-bold">
              <Award className="w-4 h-4" />
              <span>{season.monthLabel}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1 text-sky-200">
                <Clock className="w-3.5 h-3.5 text-sky-300" />
                {isPreview ? 'Coming Next Month' : `${season.daysRemaining}d left this month`}
              </span>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-black italic uppercase tracking-wide text-white mt-0.5">
              {season.title}
            </h2>
            <p className="text-xs text-sky-200/85 mt-0.5">{season.subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              data-testid="bp-next-month-toggle"
              onClick={() => {
                setMonthOffset((m) => (m === 0 ? 1 : 0));
                setSelectedPage(1);
              }}
              className={`rounded-xl border px-3.5 py-2 font-display text-sm font-extrabold uppercase tracking-wider cursor-pointer flex items-center gap-1.5 transition-colors ${
                isPreview
                  ? 'border-[#FACC15] bg-[#FACC15] text-[#09132B]'
                  : 'border-sky-400/40 bg-[#0D2154] text-sky-100 hover:border-[#FACC15]'
              }`}
            >
              <Calendar className="w-4 h-4" />
              {isPreview ? 'Back to This Month' : 'Preview Next Month'}
              <ChevronRight className="w-4 h-4" />
            </button>

            <div className="rounded-xl border border-sky-400/35 bg-[#061029] px-3.5 py-1.5 text-right min-w-[140px]">
              <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-sky-300">
                Season Level · {totalClaimedThisMonth}/24
              </div>
              <div className="font-display text-2xl font-black text-[#FACC15] leading-none">
                LVL {level}
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-[#0E245E] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#38BDF8] to-[#FACC15]"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <div className="text-[10px] font-mono-tabular text-sky-200/80 mt-0.5">
                {xpIntoLevel.toLocaleString()} / {xpNeededForNext.toLocaleString()} XP
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-sky-400/30 bg-[#0D2154] p-2.5 text-sky-200 hover:text-white cursor-pointer"
              aria-label="Close Battle Pass"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Page Tabs 1-6 (4 rewards/page = 24 tiers total) */}
        <div className="mt-4 flex flex-wrap gap-2">
          {pages.map((p) => {
            const pageList = season.tiers.filter((t) => t.page === p);
            const unlockedCount = pageList.filter((t) => level >= t.requiredLevel).length;
            const active = selectedPage === p;
            return (
              <button
                key={p}
                type="button"
                data-testid={`bp-page-${p}`}
                onClick={() => setSelectedPage(p)}
                className={`rounded-xl px-3.5 py-2 font-display text-base font-extrabold uppercase tracking-wider cursor-pointer border transition-colors ${
                  active
                    ? 'bg-[#FACC15] text-[#09132B] border-[#FACC15]'
                    : 'bg-[#09183F] text-sky-100 border-sky-400/30 hover:border-sky-300'
                }`}
              >
                Page {p}{' '}
                <span className="font-mono-tabular text-xs opacity-80">
                  ({unlockedCount}/{pageList.length})
                </span>
              </button>
            );
          })}
        </div>

        {/* 4 Rewards for Selected Page */}
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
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
                className={`rounded-2xl border-2 p-4 flex flex-col justify-between transition-all ${
                  claimed
                    ? 'border-emerald-400/60 bg-[#0A1F3F]'
                    : unlocked
                    ? 'border-[#FACC15] bg-[#102763] shadow-[0_0_24px_rgba(250,204,21,0.18)]'
                    : 'border-sky-400/20 bg-[#07122D]/90 opacity-90'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[11px] font-bold uppercase tracking-widest text-sky-200">
                      Tier {tier.tier} · LVL {tier.requiredLevel}
                    </span>
                    <span
                      className="rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                      style={{
                        backgroundColor: `${rarityColor}22`,
                        color: rarityColor,
                        border: `1px solid ${rarityColor}66`,
                      }}
                    >
                      {tier.rarity}
                    </span>
                  </div>

                  {/* Visual preview card (Whole Skin Avatar or Cosmetic) */}
                  <div
                    className="mt-3 h-28 rounded-xl border border-white/10 flex flex-col items-center justify-center relative overflow-hidden"
                    style={{
                      background: `radial-gradient(circle at 50% 25%, ${tier.accentColor}44, ${tier.previewColor}66 65%, #061029 100%)`,
                    }}
                  >
                    {isSkin && skinDef ? (
                      <div className="flex flex-col items-center">
                        <FighterAvatar
                          loadout={{
                            ...profile.loadout,
                            skinId: skinDef.id,
                          }}
                          size={64}
                          className="border-2 shadow-lg"
                        />
                        <span className="mt-1 text-[10px] font-mono-tabular uppercase tracking-widest text-white/95 font-bold">
                          Whole Character Outfit
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center">
                        {tier.rewardType === 'vbucks' ? (
                          <div className="w-12 h-12 rounded-full bg-[#38BDF8] text-[#09132B] border-2 border-white flex items-center justify-center font-display text-2xl font-black shadow-lg">
                            V
                          </div>
                        ) : (
                          <Sparkles className="w-9 h-9" style={{ color: tier.accentColor }} />
                        )}
                        <span className="mt-1.5 text-[10px] font-mono-tabular uppercase tracking-widest text-white/95 font-bold">
                          {tier.rewardType === 'vbucks'
                            ? `${tier.vbucksAmount ?? 100} V-Bucks`
                            : tier.rewardType === 'backgear'
                            ? 'Back Bling'
                            : tier.rewardType.toUpperCase()}
                        </span>
                      </div>
                    )}
                  </div>

                  <h3 className="mt-3 font-display text-xl font-black italic uppercase text-white leading-tight">
                    {tier.name}
                  </h3>
                  <p className="text-xs text-sky-200/85 mt-1 leading-snug">{tier.desc}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-sky-400/20">
                  {isPreview ? (
                    <div className="w-full rounded-xl py-2 text-center bg-[#061029] border border-sky-400/25 text-sky-200 font-mono-tabular text-[11px] uppercase flex items-center justify-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-[#FACC15]" />
                      Next Month · LVL {tier.requiredLevel}
                    </div>
                  ) : claimed ? (
                    isSkin ? (
                      <button
                        type="button"
                        onClick={() => onEquipSkin(tier.itemId as SkinId)}
                        className={`w-full rounded-xl py-2 font-display text-base font-extrabold uppercase tracking-wider cursor-pointer flex items-center justify-center gap-1.5 ${
                          equippedSkin
                            ? 'bg-emerald-400/20 text-emerald-200 border border-emerald-400/60'
                            : 'bg-[#1D4ED8] hover:bg-[#FACC15] hover:text-[#09132B] text-white'
                        }`}
                      >
                        <Check className="w-4 h-4" />
                        {equippedSkin ? 'Equipped' : 'Equip Skin'}
                      </button>
                    ) : (
                      <div className="w-full rounded-xl py-2 text-center bg-emerald-400/15 border border-emerald-400/40 text-emerald-300 font-mono-tabular text-xs font-bold uppercase flex items-center justify-center gap-1.5">
                        <Check className="w-3.5 h-3.5" />
                        Claimed
                      </div>
                    )
                  ) : unlocked ? (
                    <button
                      type="button"
                      onClick={() => onClaimTier(tier, season.seasonId)}
                      className="w-full rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#09132B] py-2 font-display text-lg font-black italic uppercase tracking-wider cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <Star className="w-4 h-4 fill-current" />
                      Claim Reward
                    </button>
                  ) : (
                    <div className="w-full rounded-xl py-2 text-center bg-[#061029] border border-sky-400/20 text-sky-300/70 font-mono-tabular text-xs uppercase flex items-center justify-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      Reach LVL {tier.requiredLevel}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
