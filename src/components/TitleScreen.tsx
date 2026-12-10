import React from 'react';
import {
  BookOpen,
  Cpu,
  Globe,
  Map as MapIcon,
  Smartphone,
  Swords,
  Users,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { STRATA } from '../game/catalog';
import { PlayerProfile } from '../game/types';
import { FighterAvatar } from './FighterAvatar';

interface TitleScreenProps {
  profile: PlayerProfile;
  selectedStratumId: number;
  onlineCount: number;
  phoneMode: boolean;
  muted: boolean;
  volume: number;
  fightMeBanner: string | null;
  onTogglePhoneMode: () => void;
  onToggleMute: () => void;
  onVolumeChange: (vol: number) => void;
  onEnterPit: () => void;
  onOnlineQuick: () => void;
  onOnlineBrawl: () => void;
  onOpenFriends: () => void;
  onOpenSpireMap: () => void;
  onOpenWorkshop: () => void;
  onStartTutorial: () => void;
  onFightMeLaunch?: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  selectedStratumId,
  onlineCount,
  phoneMode,
  muted,
  volume,
  fightMeBanner,
  onTogglePhoneMode,
  onToggleMute,
  onVolumeChange,
  onEnterPit,
  onOnlineQuick,
  onOnlineBrawl,
  onOpenFriends,
  onOpenSpireMap,
  onOpenWorkshop,
  onStartTutorial,
  onFightMeLaunch,
}) => {
  const stratum = STRATA.find((s) => s.id === selectedStratumId) ?? STRATA[0];

  return (
    <div className="relative z-10 min-h-screen flex flex-col justify-between">
      {/* Top Telemetry Bar */}
      <header className="w-full border-b border-white/10 bg-[#0B0D11]/90 px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          {/* Fighter Identity & Rank */}
          <div className="flex items-center gap-3">
            <FighterAvatar loadout={profile.loadout} size={44} />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-xl font-extrabold text-white tracking-wide">
                  {profile.callsign}
                </span>
                <span className="text-xs font-mono-tabular text-amber-400 font-bold">
                  #{profile.spireRank}
                </span>
              </div>
              <div className="text-xs text-slate-400 flex items-center gap-2">
                <span>Stratum {stratum.id}: {stratum.name}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular text-slate-300">
                  Apex Overlord: @ETERNAL_OVERLORD
                </span>
              </div>
            </div>
          </div>

          {/* Currencies + Audio + Phone Mode */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-4 rounded-lg border border-white/10 bg-[#12161F] px-3.5 py-1.5 text-xs font-mono-tabular">
              <div>
                <span className="text-slate-400 mr-1.5">SAFE CREDS</span>
                <span className="text-amber-400 font-bold">{profile.safeCreds.toLocaleString()}</span>
              </div>
              <div className="h-3.5 w-px bg-white/10" />
              <div>
                <span className="text-slate-400 mr-1.5">EMERALDS</span>
                <span className="text-emerald-400 font-bold">{profile.emeralds.toLocaleString()} ◈</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onTogglePhoneMode}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                phoneMode
                  ? 'border-sky-400 bg-sky-400/15 text-sky-300'
                  : 'border-white/15 bg-[#12161F] text-slate-300 hover:text-white'
              }`}
              title="Toggle Phone Mode On-Screen Touch Controls"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Phone Mode {phoneMode ? 'ON' : 'OFF'}
            </button>

            <div className="flex items-center gap-2 rounded-lg border border-white/15 bg-[#12161F] px-2.5 py-1.5">
              <button
                type="button"
                aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
                onClick={onToggleMute}
                className="text-slate-200 hover:text-amber-400 cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                aria-label="Master Volume"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="w-16 accent-amber-500 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </header>

      {/* Main Hero Lockup Over Live 3D Exhibition Duel */}
      <main className="max-w-7xl mx-auto w-full px-4 sm:px-6 py-10 sm:py-16 flex flex-col justify-center min-h-[76vh]">
        <div className="max-w-xl rounded-2xl border border-white/10 bg-[#0B0D11]/82 p-6 sm:p-8 shadow-2xl">
          {/* Bespoke SVG Title Emblem */}
          <div className="flex items-center gap-3 mb-3">
            <svg viewBox="0 0 44 44" className="w-10 h-10 shrink-0" aria-hidden="true">
              <polygon points="22,2 40,14 34,40 10,40 4,14" fill="#171B24" stroke="#F59E0B" strokeWidth="2.5" />
              <polygon points="22,9 29,22 22,35 15,22" fill="#F59E0B" />
              <circle cx="22" cy="22" r="3.5" fill="#0B0D11" />
            </svg>
            <div>
              <h1 className="font-display text-5xl sm:text-6xl font-extrabold text-white tracking-tight leading-none">
                IRON SPIRE
              </h1>
              <p className="text-xs font-mono-tabular text-amber-400 tracking-widest uppercase mt-1">
                3D Third-Person Cyber-Forge Combat · 50 Strata
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed mb-6">
            Ascend 50 vertical cyber-forge strata in real-time 3D third-person arena combat. Shatter rival plating, master timed parries, warp across massive multi-tier crucibles, and claim Boss Emeralds.
          </p>

          {fightMeBanner && onFightMeLaunch && (
            <div className="mb-5 rounded-xl border border-sky-400/50 bg-sky-500/15 p-3.5 flex items-center justify-between gap-3">
              <div className="text-xs text-sky-200 font-semibold">{fightMeBanner}</div>
              <button
                type="button"
                onClick={onFightMeLaunch}
                className="px-3.5 py-2 rounded-lg bg-sky-400 text-[#0B0D11] font-display text-sm font-extrabold shrink-0 cursor-pointer"
              >
                Duel Challenger
              </button>
            </div>
          )}

          {/* Primary Action + Secondary Mode Grid */}
          <div className="space-y-3">
            <button
              type="button"
              data-start="true"
              onClick={onEnterPit}
              className="w-full rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0B0D11] py-3.5 px-6 font-display text-2xl font-extrabold tracking-wide flex items-center justify-center gap-2.5 transition-colors cursor-pointer shadow-lg"
            >
              <Swords className="w-6 h-6" />
              Enter The Pit — Stratum {stratum.id}
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onOnlineQuick}
                className="rounded-lg border border-sky-500/40 bg-sky-500/15 hover:bg-sky-500/25 text-white py-2.5 px-3 font-display text-lg font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Globe className="w-4 h-4 text-sky-400" />
                Online 1v1 ({onlineCount})
              </button>
              <button
                type="button"
                onClick={onOnlineBrawl}
                className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-white py-2.5 px-3 font-display text-lg font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Swords className="w-4 h-4 text-emerald-400" />
                Huge Arena Brawl
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={onOpenSpireMap}
                className="rounded-lg border border-white/15 bg-[#12161F] hover:border-amber-500/50 text-slate-100 py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5 text-amber-400" />
                The Spire ({profile.highestClearedStratum}/50)
              </button>
              <button
                type="button"
                onClick={onOpenWorkshop}
                className="rounded-lg border border-white/15 bg-[#12161F] hover:border-amber-500/50 text-slate-100 py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5 text-amber-400" />
                Rig Workshop
              </button>
              <button
                type="button"
                onClick={onOpenFriends}
                className="rounded-lg border border-white/15 bg-[#12161F] hover:border-sky-400/50 text-slate-100 py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-sky-400" />
                Friends
              </button>
              <button
                type="button"
                onClick={onStartTutorial}
                className="rounded-lg border border-white/15 bg-[#12161F] hover:border-emerald-400/50 text-slate-100 py-2.5 px-3 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                AI Tutorial
              </button>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-white/10 text-[11px] font-mono-tabular text-slate-400">
            WASD Move · Space Jump · J/Click Strike · K/R-Click Kick · Shift Dash · F Parry · Enter to Start
          </div>
        </div>
      </main>

      {/* Scrollable Below-the-Fold Combat Manual */}
      <section
        aria-label="How to Control and Fight"
        className="w-full bg-[#0B0D11]/95 border-t border-white/10 px-4 sm:px-6 py-12"
      >
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-2.5 mb-6">
            <BookOpen className="w-5 h-5 text-amber-400" />
            <h2 className="font-display text-3xl font-extrabold text-white">
              HOW TO CONTROL &amp; FIGHT — COMBAT MANUAL
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 text-sm">
            <div className="rounded-xl border border-white/10 bg-[#12161F] p-5">
              <h3 className="font-display text-xl font-bold text-amber-400 mb-2">
                Desktop 3D Controls
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-300 font-mono-tabular">
                <li>WASD / Arrows — 3D Movement</li>
                <li>Mouse Drag / Q &amp; E — Orbit Camera</li>
                <li>Spacebar — Jump (Hold for higher leap)</li>
                <li>C — Drop through elevated catwalks</li>
                <li>J / Z / Left-Click — Light Strike</li>
                <li>K / X / Right-Click — Heavy Kick</li>
                <li>L / Shift — Kinetic Dash</li>
                <li>F — Timed Parry Shield (stuns attacker)</li>
                <li>E — Activate Equipped Tactical Relic</li>
                <li>P / Esc — Pause · R — Restart · M — Mute</li>
              </ul>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#12161F] p-5">
              <h3 className="font-display text-xl font-bold text-sky-400 mb-2">
                Phone Mode &amp; Arena Mechanics
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed mb-3">
                Phone Mode auto-activates on touch devices (or toggle it in the top bar) to unlock responsive dual-thumb 3D movement and combat controls.
              </p>
              <ul className="space-y-1.5 text-xs text-slate-300">
                <li>
                  <span className="text-sky-400 font-semibold">Warp Portals:</span> Step into paired glowing energy gates to flank across quadrants or ascend upper catwalks instantly.
                </li>
                <li>
                  <span className="text-emerald-400 font-semibold">Repair Orbs:</span> Periodic glowing emerald crystals restore +22 HP on pickup.
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#12161F] p-5">
              <h3 className="font-display text-xl font-bold text-emerald-400 mb-2">
                Breakable Armor &amp; Boss Emeralds
              </h3>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed">
                <li>
                  <span className="text-white font-semibold">Breakable Armor:</span> Dropping below 35% HP visibly shatters your equipped body armor plating mid-match.
                </li>
                <li>
                  <span className="text-amber-400 font-semibold">Cash Out vs Double Down:</span> Bank Pocket Creds safely after a win, or Double Down (up to 8x) carrying 65% HP into the next match.
                </li>
                <li>
                  <span className="text-emerald-400 font-semibold">Boss Emeralds &amp; Relics:</span> Win 3 duels on a stratum to unlock its Boss. Defeating Bosses awards Emeralds ◈ for Vault Relics &amp; cosmetics.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
