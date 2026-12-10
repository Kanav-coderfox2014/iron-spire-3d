import React, { useEffect, useState } from 'react';
import { Pause, RotateCcw, Shield, UserPlus, Volume2, VolumeX, Zap } from 'lucide-react';
import { VirtualInputState } from '../game/arenaEngine';
import { TACTICAL_RELICS, TUTORIAL_STEPS } from '../game/catalog';
import { calculateDoubleDownMultiplier } from '../game/rules';
import { CombatSnapshot, FighterLoadout, MatchMode, PlayerProfile } from '../game/types';
import { FighterAvatar } from './FighterAvatar';

export interface PostMatchOutcome {
  won: boolean;
  mode: MatchMode;
  stratumId: number;
  isBossMatch: boolean;
  credsEarned: number;
  emeraldsEarned: number;
  rivalId: string;
  rivalCallsign: string;
  rivalRank: number;
  rivalLoadout: FighterLoadout;
  damageDealt: number;
  parriesLanded: number;
  hpRatioRemaining: number;
}

interface CombatHudProps {
  profile: PlayerProfile;
  snapshot: CombatSnapshot;
  mode: MatchMode;
  paused: boolean;
  muted: boolean;
  phoneMode: boolean;
  outcome: PostMatchOutcome | null;
  portalFlashColor: string | null;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onRestartMatch: () => void;
  onExitToTitle: () => void;
  onSkipTutorial: () => void;
  onCompleteTutorial: () => void;
  onCashOut: () => void;
  onDoubleDown: () => void;
  onAddFriendFromMatch: () => void;
  friendAddedInMatch: boolean;
  onVirtualInput: (next: Partial<VirtualInputState>) => void;
}

export const CombatHud: React.FC<CombatHudProps> = ({
  profile,
  snapshot,
  mode,
  paused,
  muted,
  phoneMode,
  outcome,
  portalFlashColor,
  onTogglePause,
  onToggleMute,
  onRestartMatch,
  onExitToTitle,
  onSkipTutorial,
  onCompleteTutorial,
  onCashOut,
  onDoubleDown,
  onAddFriendFromMatch,
  friendAddedInMatch,
  onVirtualInput,
}) => {
  const [playerTrailHp, setPlayerTrailHp] = useState(snapshot.playerHp);
  const [rivalTrailHp, setRivalTrailHp] = useState(snapshot.rivalHp);

  useEffect(() => {
    const t = setTimeout(() => {
      setPlayerTrailHp(snapshot.playerHp);
      setRivalTrailHp(snapshot.rivalHp);
    }, 260);
    return () => clearTimeout(t);
  }, [snapshot.playerHp, snapshot.rivalHp]);

  const playerHpPct = Math.max(0, Math.min(100, (snapshot.playerHp / Math.max(1, snapshot.playerMaxHp)) * 100));
  const playerTrailPct = Math.max(0, Math.min(100, (playerTrailHp / Math.max(1, snapshot.playerMaxHp)) * 100));
  const rivalHpPct = Math.max(0, Math.min(100, (snapshot.rivalHp / Math.max(1, snapshot.rivalMaxHp)) * 100));
  const rivalTrailPct = Math.max(0, Math.min(100, (rivalTrailHp / Math.max(1, snapshot.rivalMaxHp)) * 100));

  const equippedRelic = TACTICAL_RELICS.find((r) => r.id === profile.loadout.relicId);
  const nextMultiplier = calculateDoubleDownMultiplier(profile.doubleDownStreak + 1);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none flex flex-col justify-between p-3 sm:p-5">
      {/* Portal Warp Flash Overlay */}
      {portalFlashColor && (
        <div
          className="fixed inset-0 pointer-events-none animate-portal-flash z-30"
          style={{ backgroundColor: portalFlashColor }}
        />
      )}

      {/* Critical Low HP Vignette */}
      {playerHpPct > 0 && playerHpPct < 28 && !outcome && (
        <div
          className="fixed inset-0 pointer-events-none z-10"
          style={{
            boxShadow: 'inset 0 0 90px rgba(239, 68, 68, 0.36)',
          }}
        />
      )}

      {/* Top Perimeter Cluster (<= 15% viewport height) */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Local Fighter Telemetry */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-white/15 bg-[#0B0D11]/90 px-3 py-2 min-w-[220px] sm:min-w-[280px] shadow-lg">
          <FighterAvatar loadout={profile.loadout} size={42} />
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-display text-base font-bold text-white truncate">
                {profile.callsign}
              </span>
              <span className="font-mono-tabular text-amber-400">
                {snapshot.playerHp}/{snapshot.playerMaxHp} HP
              </span>
            </div>

            {/* HP Bar with delayed trailing ghost */}
            <div className="relative h-2.5 w-full rounded-sm bg-[#1A202C] overflow-hidden mt-1">
              <div
                className="absolute inset-y-0 left-0 bg-red-400/50 transition-all duration-300"
                style={{ width: `${playerTrailPct}%` }}
              />
              <div
                className="relative h-full bg-amber-500 transition-all duration-100"
                style={{ width: `${playerHpPct}%` }}
              />
            </div>

            {/* Stamina + Armor Break / Relic status */}
            <div className="flex items-center justify-between gap-2 mt-1.5">
              <div className="h-1.5 flex-1 rounded-sm bg-[#1A202C] overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-75"
                  style={{ width: `${Math.max(0, Math.min(100, snapshot.playerStamina))}%` }}
                />
              </div>
              {snapshot.playerArmorBroken && (
                <span className="text-[10px] font-mono-tabular font-bold text-red-400">
                  SHATTERED
                </span>
              )}
              {equippedRelic && (
                <span
                  className={`text-[10px] font-mono-tabular font-semibold ${
                    snapshot.playerRelicUsed ? 'text-slate-500' : 'text-emerald-400'
                  }`}
                >
                  [E] {snapshot.playerRelicActiveLabel || (snapshot.playerRelicUsed ? 'USED' : equippedRelic.name.split(' ')[0])}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Top-Center: Round Clock & Compact Utility Controls */}
        <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-white/15 bg-[#0B0D11]/90 px-3 py-1.5 shadow-lg">
          <div className="text-center px-2">
            <div className="text-[10px] uppercase tracking-widest text-slate-400">
              {mode === 'online_brawl' ? `Alive ${snapshot.aliveCount}/${snapshot.totalFighters}` : 'Clock'}
            </div>
            <div className="font-mono-tabular text-2xl font-bold text-white leading-none">
              {mode === 'tutorial' ? 'TRAIN' : `${snapshot.timeRemaining}s`}
            </div>
          </div>

          <div className="h-7 w-px bg-white/10" />

          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            className="p-2 rounded-md border border-white/10 bg-[#141923] text-slate-200 hover:border-amber-500/50 cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Restart Match"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestartMatch();
            }}
            className="p-2 rounded-md border border-white/10 bg-[#141923] text-slate-200 hover:border-amber-500/50 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause Match"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="p-2 rounded-md border border-white/10 bg-[#141923] text-slate-200 hover:border-amber-500/50 cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {/* Top-Right: Rival Telemetry */}
        <div className="pointer-events-auto flex items-center gap-3 rounded-lg border border-white/15 bg-[#0B0D11]/90 px-3 py-2 min-w-[220px] sm:min-w-[280px] shadow-lg">
          <div className="flex-1 min-w-0 text-right">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono-tabular text-sky-400">
                {snapshot.rivalHp}/{snapshot.rivalMaxHp} HP
              </span>
              <span className="font-display text-base font-bold text-white truncate">
                {snapshot.rivalName}
              </span>
            </div>

            <div className="relative h-2.5 w-full rounded-sm bg-[#1A202C] overflow-hidden mt-1">
              <div
                className="absolute inset-y-0 right-0 bg-red-400/50 transition-all duration-300"
                style={{ width: `${rivalTrailPct}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-red-500 transition-all duration-100"
                style={{ width: `${rivalHpPct}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 mt-1">
              <span>{snapshot.rivalArmorBroken ? 'ARMOR SHATTERED' : '3D Lock-On'}</span>
              <span className="font-mono-tabular">Rank #{snapshot.rivalRank}</span>
            </div>
          </div>
          <FighterAvatar loadout={snapshot.rivalLoadout} size={42} />
        </div>
      </div>

      {/* Center Transient Callouts (Countdown, Combo, Event Banners) */}
      <div className="flex flex-col items-center justify-center pointer-events-none gap-2 -mt-28">
        {snapshot.phase === 'countdown' && snapshot.countdownValue > 0 && (
          <div className="font-display text-7xl sm:text-8xl font-extrabold text-amber-400 drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]">
            {snapshot.countdownValue}
          </div>
        )}

        {snapshot.bannerMessage && (
          <div className="animate-banner-in rounded-md border border-amber-500/40 bg-[#0B0D11]/95 px-4 py-1.5 font-display text-xl font-bold tracking-wider text-amber-300 shadow-lg">
            {snapshot.bannerMessage}
          </div>
        )}

        {snapshot.playerCombo >= 2 && (
          <div className="font-display text-3xl font-extrabold text-sky-400 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
            {snapshot.playerCombo}x COMBO
          </div>
        )}
      </div>

      {/* Bottom Area: AI Tutorial Strip OR Phone Mode Controls OR Subtle Control Hint */}
      <div className="flex flex-col gap-2">
        {mode === 'tutorial' && !outcome && (
          <div className="pointer-events-auto mx-auto w-full max-w-2xl rounded-xl border border-amber-500/40 bg-[#0B0D11]/95 p-4 shadow-xl">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-mono-tabular text-amber-400">
                  @TRAINER_AI · Step {snapshot.tutorialStep + 1} of {TUTORIAL_STEPS.length} — {TUTORIAL_STEPS[snapshot.tutorialStep]?.title}
                </div>
                <p className="text-sm text-slate-200 mt-1">{snapshot.tutorialPrompt}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {snapshot.tutorialStep === 5 && (
                  <button
                    type="button"
                    onClick={onCompleteTutorial}
                    className="rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] px-3.5 py-2 text-xs font-bold cursor-pointer"
                  >
                    Finish Training
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSkipTutorial}
                  className="rounded-lg border border-white/15 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
                >
                  Skip Tutorial
                </button>
              </div>
            </div>
          </div>
        )}

        {phoneMode && !outcome && !paused && (
          <div className="pointer-events-auto flex items-end justify-between gap-2 pb-1">
            {/* Left Thumb: 3D Movement Pad */}
            <div className="grid grid-cols-3 gap-1.5 bg-[#0B0D11]/80 p-2 rounded-xl border border-white/15">
              <div />
              <button
                type="button"
                onPointerDown={() => onVirtualInput({ forward: true })}
                onPointerUp={() => onVirtualInput({ forward: false })}
                onPointerLeave={() => onVirtualInput({ forward: false })}
                className="w-12 h-11 rounded-lg bg-[#1A202C] text-white font-bold text-xs active:bg-amber-500 active:text-black"
              >
                FWD
              </button>
              <div />
              <button
                type="button"
                onPointerDown={() => onVirtualInput({ left: true })}
                onPointerUp={() => onVirtualInput({ left: false })}
                onPointerLeave={() => onVirtualInput({ left: false })}
                className="w-12 h-11 rounded-lg bg-[#1A202C] text-white font-bold text-xs active:bg-amber-500 active:text-black"
              >
                LEFT
              </button>
              <button
                type="button"
                onPointerDown={() => onVirtualInput({ back: true })}
                onPointerUp={() => onVirtualInput({ back: false })}
                onPointerLeave={() => onVirtualInput({ back: false })}
                className="w-12 h-11 rounded-lg bg-[#1A202C] text-white font-bold text-xs active:bg-amber-500 active:text-black"
              >
                BACK
              </button>
              <button
                type="button"
                onPointerDown={() => onVirtualInput({ right: true })}
                onPointerUp={() => onVirtualInput({ right: false })}
                onPointerLeave={() => onVirtualInput({ right: false })}
                className="w-12 h-11 rounded-lg bg-[#1A202C] text-white font-bold text-xs active:bg-amber-500 active:text-black"
              >
                RIGHT
              </button>
            </div>

            {/* Right Thumb: Combat Actions */}
            <div className="grid grid-cols-4 gap-1.5 bg-[#0B0D11]/80 p-2 rounded-xl border border-white/15">
              <button
                type="button"
                onPointerDown={() => onVirtualInput({ jump: true })}
                onPointerUp={() => onVirtualInput({ jump: false })}
                className="px-3 h-11 rounded-lg bg-slate-800 text-white font-bold text-xs active:bg-sky-400 active:text-black"
              >
                Jump
              </button>
              <button
                type="button"
                onPointerDown={() => onVirtualInput({ drop: true })}
                onPointerUp={() => onVirtualInput({ drop: false })}
                className="px-3 h-11 rounded-lg bg-slate-800 text-white font-bold text-xs active:bg-sky-400 active:text-black"
              >
                Drop
              </button>
              <button
                type="button"
                onPointerDown={() => onVirtualInput({ dash: true })}
                onPointerUp={() => onVirtualInput({ dash: false })}
                className="px-3 h-11 rounded-lg bg-sky-600 text-white font-bold text-xs active:bg-sky-400 active:text-black"
              >
                Dash
              </button>
              <button
                type="button"
                onPointerDown={() => onVirtualInput({ parry: true })}
                onPointerUp={() => onVirtualInput({ parry: false })}
                className="px-3 h-11 rounded-lg bg-indigo-600 text-white font-bold text-xs active:bg-indigo-400"
              >
                Parry
              </button>
              <button
                type="button"
                onPointerDown={() => onVirtualInput({ light: true })}
                onPointerUp={() => onVirtualInput({ light: false })}
                className="col-span-2 h-11 rounded-lg bg-amber-500 text-[#0B0D11] font-extrabold text-xs active:bg-amber-400"
              >
                Strike
              </button>
              <button
                type="button"
                onPointerDown={() => onVirtualInput({ heavy: true })}
                onPointerUp={() => onVirtualInput({ heavy: false })}
                className="h-11 rounded-lg bg-orange-500 text-[#0B0D11] font-extrabold text-xs active:bg-orange-400"
              >
                Kick
              </button>
              <button
                type="button"
                onPointerDown={() => onVirtualInput({ relic: true })}
                onPointerUp={() => onVirtualInput({ relic: false })}
                className="h-11 rounded-lg bg-emerald-600 text-white font-bold text-xs active:bg-emerald-400"
              >
                Relic
              </button>
            </div>
          </div>
        )}

        {!phoneMode && !outcome && (
          <div className="text-center text-[11px] font-mono-tabular text-slate-400/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
            WASD Move · Mouse Drag / Q-E Orbit · Space Jump · C Drop · J/Click Strike · K/R-Click Kick · Shift Dash · F Parry · E Relic · P Pause
          </div>
        )}
      </div>

      {/* Pause Modal */}
      {paused && !outcome && (
        <div
          className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-black/75 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Match Paused"
        >
          <div className="animate-modal-enter w-full max-w-sm rounded-xl border border-white/15 bg-[#12161F] p-6 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-extrabold text-white">MATCH PAUSED</h2>
            <p className="text-xs text-slate-400 mt-1">
              Simulation frozen. Adjust audio or resume combat.
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] font-display text-lg font-extrabold py-2.5 cursor-pointer"
              >
                Resume Combat
              </button>
              <button
                type="button"
                onClick={onRestartMatch}
                className="w-full rounded-lg border border-white/15 bg-[#0B0D11] hover:border-white/30 text-white font-semibold py-2.5 text-sm cursor-pointer"
              >
                Restart Match
              </button>
              <button
                type="button"
                onClick={onExitToTitle}
                className="w-full rounded-lg border border-white/10 text-slate-300 hover:text-white py-2.5 text-sm cursor-pointer"
              >
                Return to Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Match Outcome Modal */}
      {outcome && (
        <div
          className="fixed inset-0 z-40 pointer-events-auto flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Match Result"
        >
          <div className="animate-modal-enter w-full max-w-lg rounded-xl border border-white/15 bg-[#12161F] p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-mono-tabular uppercase tracking-widest text-slate-400">
                  Stratum {outcome.stratumId} · {outcome.isBossMatch ? 'Boss Contract' : 'Arena Duel'}
                </p>
                <h2
                  className={`font-display text-4xl font-extrabold mt-0.5 ${
                    outcome.won ? 'text-amber-400' : 'text-red-400'
                  }`}
                >
                  {outcome.won ? 'VICTORY SECURED' : 'DEFEATED IN THE PIT'}
                </h2>
              </div>
              {outcome.emeraldsEarned > 0 && (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-right">
                  <div className="text-[10px] uppercase tracking-wider text-emerald-300">Boss Reward</div>
                  <div className="font-mono-tabular text-xl font-bold text-emerald-400">
                    +{outcome.emeraldsEarned} ◈
                  </div>
                </div>
              )}
            </div>

            {/* Opponent Card + Add Friend */}
            <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-[#0B0D11] p-3">
              <div className="flex items-center gap-3 min-w-0">
                <FighterAvatar loadout={outcome.rivalLoadout} size={44} />
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold text-white truncate">
                    {outcome.rivalCallsign}
                  </div>
                  <div className="text-xs font-mono-tabular text-slate-400">
                    Spire Rank #{outcome.rivalRank}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={friendAddedInMatch}
                onClick={onAddFriendFromMatch}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  friendAddedInMatch
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-[#1A202C] hover:bg-amber-500 hover:text-[#0B0D11] text-slate-200 border border-white/10'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                {friendAddedInMatch ? 'Friend Added' : '+ Add Friend'}
              </button>
            </div>

            {/* Mastery Stats */}
            <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-lg border border-white/10 bg-[#0B0D11] p-3">
                <div className="text-[10px] uppercase text-slate-400">Damage Dealt</div>
                <div className="font-mono-tabular text-xl font-bold text-white mt-0.5">
                  {outcome.damageDealt}
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0B0D11] p-3">
                <div className="text-[10px] uppercase text-slate-400">Parries</div>
                <div className="font-mono-tabular text-xl font-bold text-sky-400 mt-0.5">
                  {outcome.parriesLanded}
                </div>
              </div>
              <div className="rounded-lg border border-white/10 bg-[#0B0D11] p-3">
                <div className="text-[10px] uppercase text-slate-400">Pocket Creds</div>
                <div className="font-mono-tabular text-xl font-bold text-amber-400 mt-0.5">
                  {profile.pocketCreds.toLocaleString()}
                </div>
              </div>
            </div>

            {/* Push-Your-Luck Cash Out vs Double Down */}
            {outcome.won && (outcome.mode === 'spire_duel' || outcome.mode === 'spire_boss') ? (
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onCashOut}
                  className="rounded-lg border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 py-3 px-4 font-display text-lg font-bold tracking-wide cursor-pointer flex items-center justify-center gap-2"
                >
                  <Shield className="w-4 h-4" />
                  Cash Out (+{profile.pocketCreds.toLocaleString()})
                </button>
                <button
                  type="button"
                  onClick={onDoubleDown}
                  className="rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] py-3 px-4 font-display text-lg font-extrabold tracking-wide cursor-pointer flex items-center justify-center gap-2"
                >
                  <Zap className="w-4 h-4" />
                  Double Down ({nextMultiplier}x · 65% HP)
                </button>
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={onRestartMatch}
                  className="rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0D11] py-2.5 font-display text-lg font-extrabold cursor-pointer"
                >
                  Fight Again
                </button>
                <button
                  type="button"
                  onClick={onExitToTitle}
                  className="rounded-lg border border-white/15 text-slate-200 hover:border-white/30 py-2.5 font-semibold text-sm cursor-pointer"
                >
                  Return to Title
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
