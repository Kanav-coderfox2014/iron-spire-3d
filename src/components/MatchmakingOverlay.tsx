import React from 'react';
import { X } from 'lucide-react';
import { STRATA } from '../game/catalog';
import { MatchParticipant } from '../game/types';
import { FighterAvatar } from './FighterAvatar';

interface MatchmakingOverlayProps {
  mode: 'online_quick' | 'online_brawl';
  stratumId: number;
  secondsRemaining: number;
  roster: MatchParticipant[];
  phaseLabel: string;
  onCancel: () => void;
  onDeployNow: () => void;
}

export const MatchmakingOverlay: React.FC<MatchmakingOverlayProps> = ({
  mode,
  stratumId,
  secondsRemaining,
  roster,
  phaseLabel,
  onCancel,
  onDeployNow,
}) => {
  const stratum = STRATA.find((s) => s.id === stratumId) ?? STRATA[0];
  const progressPct = Math.min(100, Math.max(8, ((10 - secondsRemaining) / 10) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0D11]/95 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Arena Matchmaking"
    >
      <div className="animate-modal-enter w-full max-w-3xl rounded-xl border border-white/15 bg-[#12161F] shadow-2xl overflow-hidden">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#0E1118]">
          <div>
            <p className="text-xs font-mono-tabular uppercase tracking-widest text-sky-400">
              {mode === 'online_brawl' ? 'Huge 3D Arena · 4-Fighter Pit Brawl' : 'Online 1v1 Quick Match'}
            </p>
            <h2 className="font-display text-3xl font-extrabold text-white tracking-wide">
              STRATUM {stratum.id}: {stratum.name.toUpperCase()}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white hover:border-white/30 flex items-center gap-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
            Cancel
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Arena Summary Strip */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-white/10 bg-[#0B0D11] px-4 py-3 text-xs text-slate-300">
            <div className="flex items-center gap-3">
              <span className="font-semibold text-amber-400">{stratum.floors} Vertical Floors</span>
              <span aria-hidden="true">·</span>
              <span>{stratum.portalCount} Warp Portals</span>
              <span aria-hidden="true">·</span>
              <span>Hazard: {stratum.hazardLabel}</span>
            </div>
            <div className="font-mono-tabular text-sky-300">
              Deploying in {Math.max(0, secondsRemaining)}s
            </div>
          </div>

          {/* Fighter Roster Cards */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Arena Combatant Roster
              </span>
              <span className="text-xs font-mono-tabular text-emerald-400">
                {roster.length} / {mode === 'online_brawl' ? 4 : 2} Fighters Locked
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {roster.map((fighter) => (
                <div
                  key={fighter.id}
                  className={`flex items-center gap-3.5 rounded-lg border p-3.5 ${
                    fighter.isLocalPlayer
                      ? 'border-amber-500/45 bg-amber-500/10'
                      : 'border-white/10 bg-[#0B0D11]'
                  }`}
                >
                  <FighterAvatar loadout={fighter.loadout} size={48} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xl font-bold text-white truncate">
                        {fighter.callsign}
                      </span>
                      <span className="text-xs font-mono-tabular text-amber-400 shrink-0">
                        Rank #{fighter.spireRank}
                      </span>
                    </div>
                    <div className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
                      <span>{fighter.loadout.frame === 'girl' ? 'Girl Frame' : 'Boy Frame'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{fighter.isLocalPlayer ? 'You' : 'Ready'}</span>
                    </div>
                  </div>
                </div>
              ))}

              {roster.length < (mode === 'online_brawl' ? 4 : 2) && (
                <div className="flex items-center justify-center rounded-lg border border-dashed border-white/15 bg-[#0B0D11]/60 p-4 text-xs text-slate-400">
                  Scanning Spire relay for challenger...
                </div>
              )}
            </div>
          </div>

          {/* Clean Matchmaking Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">{phaseLabel}</span>
              <span className="font-mono-tabular text-amber-400">{Math.round(progressPct)}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#0B0D11] border border-white/10 overflow-hidden">
              <div
                className="h-full bg-amber-500 transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <p className="text-xs text-slate-400">
              Searching live online players first; open slots auto-fill with ranked arena challengers after countdown.
            </p>
            <button
              type="button"
              onClick={onDeployNow}
              className="rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] px-4 py-2 font-display text-base font-extrabold tracking-wide whitespace-nowrap shrink-0 cursor-pointer"
            >
              Launch Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
