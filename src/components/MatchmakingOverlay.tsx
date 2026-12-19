import React from 'react';
import { Loader2, Radar, Users, X } from 'lucide-react';
import { LobbyPlayMode, MatchParticipant } from '../game/types';
import { FighterAvatar } from './FighterAvatar';

interface MatchmakingOverlayProps {
  visible: boolean;
  mode: LobbyPlayMode;
  onlineCount: number;
  participants: MatchParticipant[];
  countdownSeconds: number;
  onCancel: () => void;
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
  participants,
  countdownSeconds,
  onCancel,
}) => {
  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Matchmaking Queue"
    >
      <div className="animate-modal-enter w-full max-w-lg rounded-2xl border-2 border-sky-400/50 bg-gradient-to-b from-[#0E245E] to-[#081229] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono-tabular uppercase tracking-widest text-[#FACC15] font-bold">
              <Radar className="w-4 h-4 animate-spin" />
              Preparing Battle Bus
            </div>
            <h2 className="font-display text-3xl font-black italic uppercase text-white mt-1">
              {MODE_LABELS[mode]}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-sky-400/30 bg-[#0D2154] p-2 text-sky-200 hover:text-white cursor-pointer"
            aria-label="Cancel Matchmaking"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-sky-400/25 bg-[#061029] p-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-sm text-sky-100">
            <Loader2 className="w-4 h-4 text-[#FACC15] animate-spin" />
            <span>
              {countdownSeconds > 0
                ? `Boarding Battle Bus in ${countdownSeconds}s...`
                : 'Loading Fortnite Island...'}
            </span>
          </div>
          <span className="font-mono-tabular text-xs text-sky-300 flex items-center gap-1">
            <Users className="w-3.5 h-3.5" />
            {onlineCount} Online
          </span>
        </div>

        {participants.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-2 max-h-52 overflow-y-auto">
            {participants.slice(0, 6).map((p) => (
              <div
                key={p.id}
                className="rounded-lg border border-sky-400/25 bg-[#09183F] p-2 flex items-center gap-2.5"
              >
                <FighterAvatar loadout={p.loadout} size={36} />
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-white truncate">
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

        <button
          type="button"
          onClick={onCancel}
          className="mt-5 w-full rounded-xl border border-sky-400/35 bg-[#0D2154] hover:border-red-400 text-sky-100 py-2.5 text-xs font-bold uppercase tracking-wider cursor-pointer"
        >
          Cancel Matchmaking
        </button>
      </div>
    </div>
  );
};
