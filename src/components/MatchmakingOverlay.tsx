import React from 'react';
import { Loader2, Play, Radar, Users, X } from 'lucide-react';
import { LobbyPlayMode, MatchParticipant } from '../game/types';
import { FighterAvatar } from './FighterAvatar';

interface MatchmakingOverlayProps {
  visible: boolean;
  mode: LobbyPlayMode;
  onlineCount: number;
  queueSize?: number;
  onlineConnected?: boolean;
  participants: MatchParticipant[];
  countdownSeconds: number;
  onCancel: () => void;
  onDropNow?: () => void;
}

const MODE_LABELS: Record<LobbyPlayMode, string> = {
  battle_royale: 'Battle Royale · Solo',
  zero_build: 'Zero Build · Solo',
  reload: 'Reload · Reboot Active',
  tutorial: 'Training Island',
};

export const MatchmakingOverlay: React.FC<MatchmakingOverlayProps> = ({
  visible,
  mode,
  onlineCount,
  queueSize = 0,
  onlineConnected = false,
  participants,
  countdownSeconds,
  onCancel,
  onDropNow,
}) => {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto overscroll-contain touch-pan-y"
      role="dialog"
      aria-modal="true"
      aria-label="Matchmaking Queue"
    >
      <div className="animate-modal-enter w-full max-w-lg max-h-[94vh] overflow-y-auto rounded-2xl border-2 border-sky-400/50 bg-gradient-to-b from-[#0E245E] to-[#081229] p-4 sm:p-6 shadow-2xl my-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-[11px] sm:text-xs font-mono-tabular uppercase tracking-widest text-[#FACC15] font-bold">
              <Radar className="w-4 h-4 animate-spin" />
              {onlineConnected ? 'Matchmaking Active' : 'Preparing Battle Bus'}
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black italic uppercase text-white mt-0.5 leading-tight">
              {MODE_LABELS[mode]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-sky-400/30 bg-[#0D2154] p-2 text-sky-200 hover:text-white cursor-pointer touch-manipulation shrink-0"
            aria-label="Cancel Matchmaking"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 sm:mt-4 rounded-xl border border-sky-400/25 bg-[#061029] p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm text-sky-100">
            <Loader2 className="w-4 h-4 text-[#FACC15] animate-spin shrink-0" />
            <span>
              {countdownSeconds > 0
                ? `Finding players · Boarding in ${countdownSeconds}s...`
                : 'Loading Fortnite Island...'}
            </span>
          </div>
          <span className="font-mono-tabular text-[11px] sm:text-xs text-sky-300 flex items-center gap-1">
            <Users className="w-3.5 h-3.5" />
            {onlineConnected
              ? `${Math.max(1, queueSize)} Queued · ${Math.max(1, onlineCount)} Online`
              : `${Math.max(1, onlineCount)} Ready`}
          </span>
        </div>

        {participants.length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-2 max-h-40 sm:max-h-52 overflow-y-auto">
            {participants.slice(0, 6).map((p) => (
              <div
                key={p.id}
                className="rounded-lg border border-sky-400/25 bg-[#09183F] p-2 flex items-center gap-2"
              >
                <FighterAvatar loadout={p.loadout} size={32} />
                <div className="min-w-0">
                  <div className="font-display text-xs sm:text-sm font-bold text-white truncate">
                    {p.callsign}
                  </div>
                  <div className="text-[10px] font-mono-tabular text-sky-300">
                    LVL {p.accountLevel} {p.isLocalPlayer ? '· YOU' : ''}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="mt-4 flex flex-col sm:flex-row gap-2">
          {onDropNow && (
            <button
              type="button"
              data-testid="matchmaking-drop-now-btn"
              onClick={onDropNow}
              className="flex-1 rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#09132B] py-2.5 font-display text-lg font-black italic uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer touch-manipulation"
            >
              <Play className="w-4 h-4 fill-current" />
              Drop Now
            </button>
          )}
          <button
            type="button"
            data-testid="matchmaking-cancel-btn"
            onClick={onCancel}
            className={`${onDropNow ? 'sm:w-40' : 'w-full'} rounded-xl border border-sky-400/35 bg-[#0D2154] hover:border-red-400 text-sky-100 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer touch-manipulation`}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
