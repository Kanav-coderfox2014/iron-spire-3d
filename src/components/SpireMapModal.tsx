import React, { useMemo, useState } from 'react';
import { Lock, Skull, Swords, X } from 'lucide-react';
import { STRATA } from '../game/catalog';
import { PlayerProfile } from '../game/types';

interface SpireMapModalProps {
  profile: PlayerProfile;
  selectedStratumId: number;
  onSelectStratum: (stratumId: number) => void;
  onStartDuel: (stratumId: number) => void;
  onStartBoss: (stratumId: number) => void;
  onClose: () => void;
}

type TierFilter = 'all' | 'summit' | 'high' | 'lower';

export const SpireMapModal: React.FC<SpireMapModalProps> = ({
  profile,
  selectedStratumId,
  onSelectStratum,
  onStartDuel,
  onStartBoss,
  onClose,
}) => {
  const [filter, setFilter] = useState<TierFilter>('all');

  const filtered = useMemo(() => {
    const list = [...STRATA].reverse(); // Summit 50 down to 1
    if (filter === 'summit') return list.filter((s) => s.id >= 36);
    if (filter === 'high') return list.filter((s) => s.id >= 21 && s.id <= 35);
    if (filter === 'lower') return list.filter((s) => s.id <= 20);
    return list;
  }, [filter]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="The 50-Stratum Spire"
    >
      <div className="animate-modal-enter w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl border border-white/15 bg-[#12161F] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 border-b border-white/10 bg-[#0E1118]">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-white tracking-wide">
              THE IRON SPIRE ({profile.highestClearedStratum}/50)
            </h2>
            <p className="text-xs text-slate-400">
              Win 3 duels on a stratum to unlock its Boss Contract. Defeating a Boss awards Emeralds ◈ and opens the next floor.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Spire Map"
            className="rounded-lg border border-white/15 p-2 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tier Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 px-6 py-3 border-b border-white/10 bg-[#0B0D11]">
          {(
            [
              { id: 'all', label: 'All (50)' },
              { id: 'summit', label: 'Strata 36–50 (Summit)' },
              { id: 'high', label: 'Strata 21–35 (High)' },
              { id: 'lower', label: 'Strata 01–20 (Lower)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-amber-500 text-[#0B0D11]'
                  : 'bg-[#171B24] text-slate-300 hover:text-white border border-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Stratum List */}
        <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((s) => {
            const unlocked = s.id <= profile.highestUnlockedStratum;
            const cleared = profile.bossesDefeated.includes(s.id);
            const wins = profile.stratumWins[s.id] ?? 0;
            const bossReady = unlocked && (wins >= 3 || cleared);
            const isSelected = s.id === selectedStratumId;

            return (
              <div
                key={s.id}
                className={`rounded-xl border p-4 transition-colors ${
                  !unlocked
                    ? 'border-white/5 bg-[#0D1017]/70 opacity-60'
                    : isSelected
                    ? 'border-amber-500 bg-amber-500/10'
                    : 'border-white/10 bg-[#0B0D11] hover:border-white/25'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 text-xs font-mono-tabular text-slate-400">
                      <span className="text-amber-400 font-bold">STRATUM {String(s.id).padStart(2, '0')}</span>
                      <span aria-hidden="true">·</span>
                      <span>{s.tierLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{s.floors} Floors</span>
                    </div>
                    <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                      {s.name}
                    </h3>
                  </div>

                  {!unlocked ? (
                    <span className="inline-flex items-center gap-1 text-xs text-slate-500 font-mono-tabular">
                      <Lock className="w-3.5 h-3.5" /> Locked
                    </span>
                  ) : cleared ? (
                    <span className="text-xs font-mono-tabular font-bold text-emerald-400">
                      BOSS CLEARED
                    </span>
                  ) : (
                    <span className="text-xs font-mono-tabular text-sky-400">
                      Contract {Math.min(3, wins)}/3
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-300 font-mono-tabular">
                  <span>Base: {s.baseCreds.toLocaleString()} Creds</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-emerald-400">Boss: +{s.emeraldReward} ◈</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-slate-400">{s.hazardLabel}</span>
                </div>

                {unlocked && (
                  <div className="mt-3.5 flex items-center justify-between gap-2 pt-3 border-t border-white/10">
                    <div className="text-xs text-slate-400 truncate">
                      Boss: <span className="text-white font-semibold">{s.bossName}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onSelectStratum(s.id);
                          onStartDuel(s.id);
                        }}
                        className="rounded-lg bg-[#1A202C] hover:bg-amber-500 hover:text-[#0B0D11] text-white px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Swords className="w-3.5 h-3.5" />
                        Duel
                      </button>
                      <button
                        type="button"
                        disabled={!bossReady}
                        onClick={() => {
                          onSelectStratum(s.id);
                          onStartBoss(s.id);
                        }}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 ${
                          bossReady
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] cursor-pointer'
                            : 'bg-[#141821] text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        <Skull className="w-3.5 h-3.5" />
                        {bossReady ? 'Fight Boss' : `${Math.max(0, 3 - wins)} Wins Left`}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
