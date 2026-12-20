import React, { useEffect, useState } from 'react';
import {
  Crown,
  Hammer,
  HeartPulse,
  Pause,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { VirtualInputState } from '../game/arenaEngine';
import { ISLAND_POIS, RARITY_COLORS, TUTORIAL_STEPS } from '../game/catalog';
import { calculateLevelFromXp, MAX_STORM_PHASES } from '../game/rules';
import {
  ChatChannel,
  ChatMessage,
  CombatSnapshot,
  EmoteId,
  FighterLoadout,
  HotbarSlot,
  MatchMode,
  PlayerProfile,
} from '../game/types';
import { ChatPanel } from './ChatPanel';
import { FighterAvatar } from './FighterAvatar';
import { OnlinePlayerEntry } from './TitleScreen';

export interface PostMatchOutcome {
  won: boolean;
  mode: MatchMode;
  islandSeed: number;
  goldEarned: number;
  xpEarned: number;
  crownsEarned: number;
  killsEarned: number;
  rivalId: string;
  rivalCallsign: string;
  rivalLevel: number;
  rivalLoadout: FighterLoadout;
  damageDealt: number;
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
  onToggleLootMode?: () => void;
  onRestartMatch: () => void;
  onExitToTitle: () => void;
  onSkipTutorial: () => void;
  onCompleteTutorial: () => void;
  onAddFriendFromMatch: () => void;
  onSelectSlot?: (slot: HotbarSlot) => void;
  onCycleMaterial?: () => void;
  onEndMatchEarly?: () => void;
  onSetAds?: (held: boolean) => void;
  onTriggerEmote?: (emoteId?: EmoteId) => void;
  friendAddedInMatch: boolean;
  onVirtualInput: (next: Partial<VirtualInputState>) => void;
  chatMessages: ChatMessage[];
  onlinePlayers: OnlinePlayerEntry[];
  onlineConnected: boolean;
  wsPlayerId: string;
  onSendChat: (channel: ChatChannel, text: string) => void;
  onClearUnreadChat: () => void;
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
  onToggleLootMode,
  onRestartMatch,
  onExitToTitle,
  onSkipTutorial,
  onCompleteTutorial,
  onAddFriendFromMatch,
  onSelectSlot,
  onCycleMaterial,
  onEndMatchEarly,
  onSetAds,
  onTriggerEmote,
  friendAddedInMatch,
  onVirtualInput,
  chatMessages,
  onlinePlayers,
  onlineConnected,
  wsPlayerId,
  onSendChat,
  onClearUnreadChat,
}) => {
  const [playerTrailHp, setPlayerTrailHp] = useState(snapshot.playerHp);
  const [showPauseChat, setShowPauseChat] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setPlayerTrailHp(snapshot.playerHp);
    }, 260);
    return () => clearTimeout(t);
  }, [snapshot.playerHp]);

  useEffect(() => {
    if (paused || Boolean(outcome)) {
      onVirtualInput({
        left: false,
        right: false,
        forward: false,
        back: false,
        jump: false,
        sprint: false,
        slide: false,
        shoot: false,
        reload: false,
        light: false,
        heavy: false,
        pickaxe: false,
        slot1: false,
        slot2: false,
        slot3: false,
        slot4: false,
        slot5: false,
        slot6: false,
        swapHeal: false,
        build: false,
        toggleBuild: false,
        cycleBuild: false,
        cycleMaterial: false,
        setBuildWall: false,
        setBuildStairs: false,
        setBuildFloor: false,
        setBuildCone: false,
        pickupLoot: false,
        interactChest: false,
        parry: false,
      });
    }
  }, [paused, outcome, onVirtualInput]);

  const playerHpPct = Math.max(0, Math.min(100, (snapshot.playerHp / Math.max(1, snapshot.playerMaxHp)) * 100));
  const playerTrailPct = Math.max(0, Math.min(100, (playerTrailHp / Math.max(1, snapshot.playerMaxHp)) * 100));
  const playerShieldPct = Math.max(0, Math.min(100, (snapshot.playerShield / Math.max(1, snapshot.playerMaxShield)) * 100));
  const totalBullets = snapshot.slot1.magAmmo + snapshot.slot1.reserveAmmo;
  const levelInfo = calculateLevelFromXp((profile.xp ?? 0) + snapshot.xpEarned);

  const bindHoldButton = (key: keyof VirtualInputState) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      onVirtualInput({ [key]: true });
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      onVirtualInput({ [key]: false });
    },
    onPointerLeave: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      onVirtualInput({ [key]: false });
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      onVirtualInput({ [key]: false });
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const pulseButton = (key: keyof VirtualInputState) => {
    onVirtualInput({ [key]: true });
    setTimeout(() => onVirtualInput({ [key]: false }), 65);
  };

  // Minimap coordinate mapping (128x128 SVG viewport)
  const mapSize = 128;
  const mapScale = (mapSize * 0.45) / Math.max(80, snapshot.islandRadius);
  const toMapX = (wx: number) => mapSize / 2 + wx * mapScale;
  const toMapY = (wz: number) => mapSize / 2 + wz * mapScale;
  const stormR = Math.max(4, snapshot.laserRadius * mapScale);
  const stormCx = toMapX(snapshot.stormCenterX);
  const stormCy = toMapY(snapshot.stormCenterZ);
  const pMapX = toMapX(snapshot.playerX);
  const pMapY = toMapY(snapshot.playerZ);
  const pArrowDeg = (snapshot.playerYaw * 180) / Math.PI;

  return (
    <div
      className={`absolute inset-0 z-20 pointer-events-none select-none flex flex-col justify-between ${
        phoneMode ? 'p-2' : 'p-3 sm:p-4'
      }`}
    >
      {/* Floating Opponent Nametags with Shield + HP */}
      {!outcome &&
        snapshot.opponentTags.map((tag) => (
          <div
            key={tag.id}
            data-testid={`nametag-${tag.id}`}
            className="absolute z-10 pointer-events-none"
            style={{
              left: `${tag.xPct}%`,
              top: `${tag.yPct}%`,
              transform: 'translate(-50%, -100%)',
            }}
          >
            <div
              className={`rounded-md border px-2 py-0.5 text-center shadow-lg ${
                tag.onScreen
                  ? 'border-sky-300/70 bg-[#081433]/92'
                  : 'border-[#FACC15]/85 bg-[#1B1707]/95'
              }`}
            >
              <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono-tabular font-bold text-white whitespace-nowrap">
                {!tag.onScreen && (
                  <span className="text-[#FACC15]">{tag.xPct < 50 ? '◀' : '▶'}</span>
                )}
                <span>{tag.callsign}</span>
                <span className="text-sky-300">{tag.distance}m</span>
              </div>
              {tag.shieldPct > 0 && (
                <div className="mt-0.5 h-1 w-16 mx-auto rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-[#38BDF8]" style={{ width: `${tag.shieldPct}%` }} />
                </div>
              )}
              <div className="mt-0.5 h-1 w-16 mx-auto rounded-full bg-slate-800 overflow-hidden">
                <div className="h-full bg-emerald-400" style={{ width: `${tag.hpPct}%` }} />
              </div>
            </div>
          </div>
        ))}

      {/* Floating Damage Numbers (Fortnite Style: Blue Shield, Bold Gold Crit, White HP) */}
      {!outcome &&
        snapshot.floatingDamage.map((dmg) => (
          <div
            key={dmg.id}
            className={`absolute z-20 pointer-events-none font-display font-black drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] ${
              dmg.isCrit
                ? 'text-2xl sm:text-3xl text-[#FACC15]'
                : dmg.isShield
                ? 'text-lg sm:text-xl text-[#38BDF8]'
                : 'text-lg sm:text-xl text-white'
            }`}
            style={{
              left: `${dmg.xPct}%`,
              top: `${dmg.yPct - dmg.age * 7}%`,
              transform: 'translate(-50%, -50%)',
              opacity: Math.max(0, 1 - dmg.age * 1.15),
            }}
          >
            {dmg.amount}
            {dmg.isCrit ? '!' : ''}
          </div>
        ))}

      {/* Dynamic 4-Tick Fortnite Crosshair (Hidden during Battle Bus / Skydive) */}
      {!outcome && !paused && snapshot.phase === 'active' && snapshot.skyPhase === 'ground' && (
        <div
          data-testid="gun-crosshair"
          data-ads={snapshot.adsActive ? 'true' : 'false'}
          className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
        >
          {(() => {
            const gap = snapshot.adsActive ? 5 : snapshot.buildMode ? 12 : 9;
            const tickColor = snapshot.buildMode
              ? 'bg-sky-300'
              : snapshot.aimLockedTarget
              ? 'bg-[#FACC15]'
              : 'bg-white';
            const tickLen = snapshot.adsActive ? 'w-2 h-[2px]' : 'w-2.5 h-[2px]';
            const vTickLen = snapshot.adsActive ? 'w-[2px] h-2' : 'w-[2px] h-2.5';
            return (
              <div className="relative flex items-center justify-center">
                {/* Center dot */}
                <span
                  className={`w-1.5 h-1.5 rounded-full shadow-[0_0_6px_rgba(0,0,0,0.9)] ${
                    snapshot.aimLockedTarget
                      ? 'bg-red-500 shadow-[0_0_8px_#EF4444]'
                      : snapshot.adsActive
                      ? 'bg-[#38BDF8]'
                      : 'bg-[#FACC15]'
                  }`}
                />
                {/* Top tick */}
                <span
                  className={`absolute ${vTickLen} ${tickColor} transition-all duration-75 shadow-[0_1px_3px_rgba(0,0,0,0.95)]`}
                  style={{ transform: `translateY(-${gap}px)` }}
                />
                {/* Bottom tick */}
                <span
                  className={`absolute ${vTickLen} ${tickColor} transition-all duration-75 shadow-[0_1px_3px_rgba(0,0,0,0.95)]`}
                  style={{ transform: `translateY(${gap}px)` }}
                />
                {/* Left tick */}
                <span
                  className={`absolute ${tickLen} ${tickColor} transition-all duration-75 shadow-[0_1px_3px_rgba(0,0,0,0.95)]`}
                  style={{ transform: `translateX(-${gap}px)` }}
                />
                {/* Right tick */}
                <span
                  className={`absolute ${tickLen} ${tickColor} transition-all duration-75 shadow-[0_1px_3px_rgba(0,0,0,0.95)]`}
                  style={{ transform: `translateX(${gap}px)` }}
                />
                {snapshot.aimLockedTarget && (
                  <span className="absolute top-7 whitespace-nowrap rounded bg-[#081433]/92 border border-[#FACC15]/70 px-1.5 py-0.5 text-[9px] font-mono-tabular font-bold tracking-wider text-[#FACC15] shadow">
                    LOCK · {snapshot.aimLockedTarget}
                  </span>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Portal / Flash Overlay */}
      {portalFlashColor && (
        <div
          className="absolute inset-0 pointer-events-none animate-portal-flash z-30"
          style={{ backgroundColor: portalFlashColor }}
        />
      )}

      {/* Critical Low HP or Storm Vignette */}
      {((playerHpPct > 0 && playerHpPct < 28) || snapshot.outsideLaser) && !outcome && (
        <div
          className="absolute inset-0 pointer-events-none z-10"
          style={{
            boxShadow: snapshot.outsideLaser
              ? 'inset 0 0 110px rgba(168, 85, 247, 0.56)'
              : 'inset 0 0 85px rgba(239, 68, 68, 0.34)',
          }}
        />
      )}

      {/* Top Perimeter Row: Squad Identity & Kill Feed (Left) + Live Minimap & Alive/Storm Stats (Right) */}
      <div className="relative z-20 flex items-start justify-between gap-2">
        {/* Top-Left: Player Card, Level, Wave & Controls + Kill Feed */}
        <div className="flex flex-col gap-1.5 max-w-[290px] sm:max-w-[330px]">
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl border border-sky-400/35 bg-[#081433]/92 px-2.5 py-2 shadow-xl">
            <FighterAvatar loadout={profile.loadout} size={phoneMode ? 30 : 36} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-sm sm:text-base font-extrabold text-white truncate">
                  {profile.callsign}
                </span>
                <span className="rounded bg-[#1D4ED8] px-1.5 py-0.5 text-[9px] font-mono-tabular font-bold text-sky-100 shrink-0">
                  LVL {levelInfo.level}
                </span>
                {snapshot.crownsHeld > 0 && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] font-mono-tabular font-bold text-[#FACC15] shrink-0">
                    <Crown className="w-3 h-3" />
                    {snapshot.crownsHeld}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-[10px] font-mono-tabular text-sky-200 mt-0.5">
                <span className="text-sky-300 font-bold">STORM {snapshot.stormPhase}/{MAX_STORM_PHASES}</span>
                <span>+{snapshot.xpEarned} XP</span>
                {snapshot.reloadMode && (
                  <span className="text-violet-300 font-bold">
                    {snapshot.reloadRebootsActive
                      ? `REBOOTS: ${snapshot.reloadRebootsRemaining}`
                      : 'REBOOTS OFF'}
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {onToggleLootMode && (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Toggle Loot Pickup Mode"
                  data-testid="hud-loot-mode-toggle"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onToggleLootMode();
                  }}
                  className="px-1.5 py-1 rounded border border-sky-400/30 bg-[#0D2154] text-[10px] font-mono-tabular font-bold text-sky-100 cursor-pointer"
                  title="Toggle Manual [T]/[E] vs Auto Walk-Over Pickup"
                >
                  {snapshot.lootPickupMode === 'manual' ? '[T]' : 'Auto'}
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                aria-label={muted ? 'Unmute Audio' : 'Mute Audio'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleMute();
                }}
                className="p-1.5 rounded border border-sky-400/30 bg-[#0D2154] text-sky-100 hover:text-[#FACC15] cursor-pointer"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Restart Match"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onRestartMatch();
                }}
                className="p-1.5 rounded border border-sky-400/30 bg-[#0D2154] text-sky-100 hover:text-[#FACC15] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause Match"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePause();
                }}
                className="p-1.5 rounded border border-sky-400/30 bg-[#0D2154] text-sky-100 hover:text-[#FACC15] cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Live Kill Feed */}
          {snapshot.killFeed.length > 0 && !phoneMode && (
            <div className="space-y-1">
              {snapshot.killFeed.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="inline-flex items-center gap-1.5 rounded bg-[#081433]/88 border border-sky-400/20 px-2 py-0.5 text-[10px] font-mono-tabular text-white shadow"
                >
                  <span className="text-[#FACC15] font-bold">{entry.killer}</span>
                  <span style={{ color: RARITY_COLORS[entry.rarity].hex }}>[{entry.weapon}]</span>
                  <span className="text-red-300 font-bold">{entry.victim}</span>
                  <span className="text-slate-300">{entry.distance}m</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top-Right: Live Fortnite Island SVG Minimap + Alive / Eliminations / Storm Timer */}
        <div className="pointer-events-auto flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-2 rounded-xl border border-sky-400/35 bg-[#081433]/92 p-1.5 shadow-xl">
            {/* Alive / Elims / Storm Strip */}
            <div className="flex flex-col gap-1 px-1.5 text-right font-mono-tabular">
              <div className="flex items-center justify-end gap-1.5 text-xs font-bold text-white">
                <Users className="w-3.5 h-3.5 text-sky-300" />
                <span>{snapshot.aliveCount}</span>
                <span className="text-slate-400">|</span>
                <Skull className="w-3.5 h-3.5 text-[#FACC15]" />
                <span className="text-[#FACC15]">{snapshot.kills}</span>
              </div>
              <div
                className={`text-[10px] font-bold ${
                  snapshot.outsideLaser ? 'text-purple-300' : 'text-sky-200'
                }`}
              >
                {snapshot.outsideLaser
                  ? 'IN STORM!'
                  : `STORM ${snapshot.stormPhaseSecondsLeft}s`}
              </div>
              <div className="text-[10px] text-slate-300">
                Zone {snapshot.laserRadius}m
              </div>
              <div className="text-[9px] text-sky-300 truncate max-w-[96px]">
                {snapshot.rivalName}: {snapshot.rivalDistance}m
              </div>
            </div>

            {/* Live Island Radar */}
            <svg
              width={phoneMode ? 88 : 112}
              height={phoneMode ? 88 : 112}
              viewBox={`0 0 ${mapSize} ${mapSize}`}
              aria-label="Fortnite Island Minimap"
              className="rounded-lg border border-sky-300/45 bg-[#0D47A1] shrink-0"
            >
              {/* Island Meadow Disc */}
              <circle cx={mapSize / 2} cy={mapSize / 2} r={mapSize * 0.44} fill="#388E3C" stroke="#EAB308" strokeWidth="1.5" />
              {/* Loot Lake */}
              <circle cx={toMapX(66)} cy={toMapY(-56)} r={11} fill="#38BDF8" opacity="0.85" />
              {/* POI Letters */}
              {ISLAND_POIS.map((poi) => (
                <text
                  key={poi.id}
                  x={toMapX(poi.x)}
                  y={toMapY(poi.z)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill="#F8FAFC"
                  fontSize="7"
                  fontWeight="bold"
                  opacity="0.85"
                >
                  {poi.name.charAt(0)}
                </text>
              ))}
              {/* Storm Safe Zone Ring */}
              <circle
                cx={stormCx}
                cy={stormCy}
                r={stormR}
                fill="rgba(168, 85, 247, 0.14)"
                stroke="#F8FAFC"
                strokeWidth="1.6"
                strokeDasharray="4 2"
              />
              {/* Rivals */}
              {snapshot.minimapRivals.map((rv) => (
                <circle
                  key={rv.id}
                  cx={toMapX(rv.x)}
                  cy={toMapY(rv.z)}
                  r="3"
                  fill="#EF4444"
                  stroke="#FFFFFF"
                  strokeWidth="0.8"
                />
              ))}
              {/* Local Player Arrow */}
              <g transform={`translate(${pMapX}, ${pMapY}) rotate(${pArrowDeg})`}>
                <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#FACC15" stroke="#09132B" strokeWidth="1" />
              </g>
            </svg>
          </div>
        </div>
      </div>

      {/* Upper-Center Prompts: Battle Bus Drop, Glider, Reboot Van, Chests & Loot */}
      <div className="relative z-20 flex flex-col items-center justify-start pointer-events-none gap-1.5 mb-auto mt-1">
        {snapshot.skyPhase === 'bus' && !outcome && (
          <div className="pointer-events-auto flex flex-col items-center gap-2 mt-4">
            <div className="rounded-lg border-2 border-[#FACC15] bg-[#081433]/94 px-5 py-2 font-display text-xl sm:text-2xl font-black italic text-[#FACC15] shadow-2xl fn-skew">
              <span className="fn-unskew inline-block">
                BATTLE BUS FLYING · PRESS [SPACE] TO DROP! ({Math.round(snapshot.altitude)}m)
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => pulseButton('jump')}
                className="rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#09132B] px-5 py-2 font-display text-lg font-black italic shadow-lg cursor-pointer"
              >
                JUMP FROM BATTLE BUS
              </button>
              {!snapshot.thankedBusDriver ? (
                <button
                  type="button"
                  data-testid="thank-bus-driver-btn"
                  onClick={() => pulseButton('interactChest')}
                  className="rounded-lg border border-sky-300/70 bg-[#0D2154]/95 hover:bg-sky-400 hover:text-[#09132B] text-sky-100 px-3.5 py-2 text-xs font-mono-tabular font-extrabold shadow-lg cursor-pointer"
                >
                  [E] THANK THE BUS DRIVER
                </button>
              ) : (
                <div className="rounded-lg border border-emerald-400/70 bg-emerald-950/90 px-3.5 py-2 text-xs font-mono-tabular font-bold text-emerald-300 shadow">
                  BUS DRIVER THANKED ✓
                </div>
              )}
            </div>
          </div>
        )}

        {snapshot.skyPhase === 'skydive' && !outcome && (
          <button
            type="button"
            onClick={() => pulseButton('jump')}
            className="pointer-events-auto mt-3 rounded-lg border border-sky-300 bg-[#081433]/92 px-4 py-1.5 font-display text-lg font-bold text-sky-200 shadow-lg cursor-pointer"
          >
            SKYDIVING ({Math.round(snapshot.altitude)}m) · PRESS [SPACE] TO OPEN GLIDER
          </button>
        )}

        {snapshot.skyPhase === 'glider' && !outcome && (
          <div className="mt-2 rounded-lg border border-sky-300/60 bg-[#081433]/88 px-3.5 py-1 text-xs font-mono-tabular font-bold text-sky-200 shadow">
            GLIDING TO ISLAND · {Math.round(snapshot.altitude)}m
          </div>
        )}

        {snapshot.rebootTimer > 0 && !outcome && (
          <div className="rounded-lg border-2 border-sky-400 bg-[#091638]/95 px-4 py-2 font-display text-xl font-black text-sky-200 shadow-xl">
            REBOOT VAN RESPAWN IN {snapshot.rebootTimer.toFixed(1)}s...
          </div>
        )}

        {snapshot.phase === 'countdown' && snapshot.countdownValue > 0 && (
          <div className="mt-6 font-display text-6xl sm:text-7xl font-black text-[#FACC15] drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]">
            {snapshot.countdownValue}
          </div>
        )}

        {snapshot.outsideLaser && !outcome && (
          <div className="rounded-md border border-purple-400 bg-purple-950/92 px-3 py-1 text-xs font-mono-tabular font-bold text-purple-100 shadow-lg">
            STORM DAMAGE! HEAD INSIDE SAFE ZONE ({snapshot.distanceFromCenter}m / {snapshot.laserRadius}m)
          </div>
        )}

        {snapshot.nearbyInteractPrompt && !outcome && (
          <button
            type="button"
            data-testid="nearby-chest-prompt"
            onClick={() => pulseButton('interactChest')}
            className="pointer-events-auto rounded-md border border-[#FACC15] bg-[#081433]/95 hover:bg-[#FACC15] hover:text-[#09132B] px-3.5 py-1.5 text-xs font-mono-tabular font-extrabold text-[#FACC15] shadow-lg cursor-pointer"
          >
            {snapshot.nearbyInteractPrompt}
          </button>
        )}

        {(snapshot.nearbyLootPrompt || snapshot.nearbyLootLabel) && !outcome && (
          <button
            type="button"
            data-testid="nearby-loot-prompt"
            onClick={() => pulseButton('pickupLoot')}
            className="pointer-events-auto rounded-md border border-emerald-400/80 bg-[#081433]/95 hover:bg-emerald-400 hover:text-[#09132B] px-3 py-1 text-xs font-mono-tabular font-bold text-emerald-300 shadow-lg cursor-pointer"
          >
            {snapshot.nearbyLootPrompt ?? `[T] PICK UP ${snapshot.nearbyLootLabel}`}
          </button>
        )}

        {snapshot.slot1.gunId !== null && totalBullets === 0 && snapshot.activeSlot === 1 && !outcome && (
          <div className="rounded-md border border-orange-400/70 bg-[#1B1208]/92 px-3 py-1 text-xs font-mono-tabular text-orange-200 shadow">
            AMMO EMPTY · PRESS [1] PICKAXE OR LOOT AMMO
          </div>
        )}

        {snapshot.bannerMessage && (
          <div className="animate-banner-in rounded-md border border-[#FACC15]/70 bg-[#081433]/95 px-4 py-1 font-display text-lg sm:text-xl font-black italic tracking-wider text-[#FACC15] shadow-xl">
            {snapshot.bannerMessage}
          </div>
        )}
      </div>

      {/* Bottom HUD Area: Tutorial Strip + Reload/Heal Bar + Fortnite Shield/HP + 6-Slot Hotbar + Build Pieces */}
      <div className="relative z-20 flex flex-col gap-2">
        {mode === 'tutorial' && !outcome && (
          <div className="pointer-events-auto mx-auto w-full max-w-2xl rounded-xl border border-[#FACC15]/55 bg-[#081433]/95 p-3.5 shadow-xl">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-mono-tabular text-[#FACC15] font-bold">
                  ISLAND TRAINING · Step {snapshot.tutorialStep + 1} of {TUTORIAL_STEPS.length} — {TUTORIAL_STEPS[snapshot.tutorialStep]?.title}
                </div>
                <p className="text-xs sm:text-sm text-sky-100 mt-0.5">{snapshot.tutorialPrompt}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {snapshot.tutorialStep === 5 && (
                  <button
                    type="button"
                    onClick={onCompleteTutorial}
                    className="rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#09132B] px-3 py-1.5 text-xs font-extrabold cursor-pointer"
                  >
                    Finish Training
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSkipTutorial}
                  className="rounded-lg border border-sky-400/30 px-3 py-1.5 text-xs font-semibold text-sky-200 hover:text-white cursor-pointer"
                >
                  Skip
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Active Reload / Heal Channel Progress Bar */}
        {(snapshot.slot1.reloading || snapshot.slot3.healing) && !outcome && (
          <div className="mx-auto w-56 rounded-lg border border-sky-400/35 bg-[#081433]/95 px-3 py-1.5 text-center shadow-lg">
            <div className="text-[11px] font-mono-tabular font-bold text-[#FACC15]">
              {snapshot.slot1.reloading
                ? `RELOADING ${snapshot.slot1.gunName.toUpperCase()}...`
                : `USING ${snapshot.slot3.healLabel.toUpperCase()}...`}
            </div>
            <div className="mt-1 h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-75 ${
                  snapshot.slot1.reloading ? 'bg-[#FACC15]' : 'bg-[#38BDF8]'
                }`}
                style={{
                  width: `${Math.round(
                    (snapshot.slot1.reloading
                      ? snapshot.slot1.reloadProgress
                      : snapshot.slot3.healProgress) * 100,
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Main Bottom Battle Royale Row */}
        {!outcome && !paused && (
          <div className="flex flex-wrap lg:flex-nowrap items-end justify-between gap-2">
            {/* Phone Left Thumb D-Pad */}
            {phoneMode && (
              <div
                className="pointer-events-auto grid grid-cols-3 gap-1 bg-[#081433]/92 p-1.5 rounded-xl border border-sky-400/30 touch-none shrink-0"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <div />
                <button
                  type="button"
                  aria-label="Move Forward"
                  {...bindHoldButton('forward')}
                  className="w-10 h-9 rounded-lg bg-[#0F2357] text-white font-bold text-[10px] touch-none select-none active:bg-[#FACC15] active:text-[#09132B]"
                >
                  FWD
                </button>
                <div />
                <button
                  type="button"
                  aria-label="Move Left"
                  {...bindHoldButton('left')}
                  className="w-10 h-9 rounded-lg bg-[#0F2357] text-white font-bold text-[10px] touch-none select-none active:bg-[#FACC15] active:text-[#09132B]"
                >
                  LEFT
                </button>
                <button
                  type="button"
                  aria-label="Move Back"
                  {...bindHoldButton('back')}
                  className="w-10 h-9 rounded-lg bg-[#0F2357] text-white font-bold text-[10px] touch-none select-none active:bg-[#FACC15] active:text-[#09132B]"
                >
                  BACK
                </button>
                <button
                  type="button"
                  aria-label="Move Right"
                  {...bindHoldButton('right')}
                  className="w-10 h-9 rounded-lg bg-[#0F2357] text-white font-bold text-[10px] touch-none select-none active:bg-[#FACC15] active:text-[#09132B]"
                >
                  RIGHT
                </button>
              </div>
            )}

            {/* Bottom-Left/Center: Fortnite Shield + Health + Stamina Bars */}
            <div className="pointer-events-auto rounded-xl border border-sky-400/35 bg-[#081433]/92 px-3 py-2 shadow-xl w-full sm:w-64 shrink-0">
              {/* Shield Bar */}
              <div className="flex items-center gap-2 text-[11px] font-mono-tabular">
                <Shield className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" />
                <div className="flex-1 h-2.5 rounded-sm bg-[#060E24] overflow-hidden border border-sky-400/20">
                  <div
                    className="h-full bg-[#38BDF8] transition-all duration-100"
                    style={{ width: `${playerShieldPct}%` }}
                  />
                </div>
                <span className="w-8 text-right font-bold text-[#38BDF8]">
                  {Math.round(snapshot.playerShield)}
                </span>
              </div>

              {/* Health Bar */}
              <div className="flex items-center gap-2 text-xs font-mono-tabular mt-1.5">
                <HeartPulse className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <div className="relative flex-1 h-3 rounded-sm bg-[#060E24] overflow-hidden border border-emerald-400/25">
                  <div
                    className="absolute inset-y-0 left-0 bg-red-400/60 transition-all duration-300"
                    style={{ width: `${playerTrailPct}%` }}
                  />
                  <div
                    className="relative h-full bg-emerald-400 transition-all duration-100"
                    style={{ width: `${playerHpPct}%` }}
                  />
                </div>
                <span className="w-8 text-right font-bold text-white">
                  {Math.round(snapshot.playerHp)}
                </span>
              </div>

              {/* Stamina Micro-Bar */}
              <div className="flex items-center justify-between gap-2 mt-1.5 text-[9px] font-mono-tabular text-slate-300">
                <div className="flex-1 h-1 rounded-full bg-[#060E24] overflow-hidden">
                  <div
                    className="h-full bg-[#FACC15] transition-all duration-75"
                    style={{ width: `${Math.max(0, Math.min(100, snapshot.playerStamina))}%` }}
                  />
                </div>
                <span className="text-[#FACC15] font-bold">
                  {snapshot.playerSliding ? 'SLIDE' : snapshot.playerSprinting ? 'SPRINT' : 'STAMINA'}
                </span>
              </div>
            </div>

            {/* Bottom-Right: Materials + 4 Build Pieces + 6-Slot Rarity Inventory Hotbar */}
            <div
              className="pointer-events-auto flex flex-col items-end gap-1.5 w-full sm:w-auto min-w-0"
              onPointerDown={(e) => e.stopPropagation()}
            >
              {/* Materials + 4 Build Tiles */}
              {!snapshot.zeroBuildMode && (
                <div className="flex flex-wrap items-center justify-end gap-1.5">
                  {/* Materials Counter [V] */}
                  <button
                    type="button"
                    data-testid="build-cycle-material-btn"
                    onClick={() => (onCycleMaterial ? onCycleMaterial() : pulseButton('cycleMaterial'))}
                    className="rounded-lg border border-sky-400/30 bg-[#081433]/92 px-2 py-1 flex items-center gap-2 text-[10px] font-mono-tabular cursor-pointer transition-colors hover:border-[#FACC15]"
                    title="Cycle Wood / Brick / Metal [V]"
                  >
                    <span className={snapshot.activeMaterial === 'wood' ? 'text-[#FACC15] font-bold underline' : 'text-amber-200'}>
                      W:{snapshot.materials.wood}
                    </span>
                    <span className={snapshot.activeMaterial === 'brick' ? 'text-[#FACC15] font-bold underline' : 'text-orange-200'}>
                      B:{snapshot.materials.brick}
                    </span>
                    <span className={snapshot.activeMaterial === 'metal' ? 'text-[#FACC15] font-bold underline' : 'text-sky-200'}>
                      M:{snapshot.materials.metal}
                    </span>
                    <span className="text-slate-400">[V]</span>
                  </button>

                  {/* 4 Build Pieces (Wall / Floor / Stairs / Cone) + Q Toggle + [N] Shape Cycle */}
                  <div className="rounded-lg border border-sky-400/35 bg-[#081433]/92 p-1 flex items-center gap-1">
                    <button
                      type="button"
                      data-testid="build-mode-toggle"
                      onClick={() => pulseButton('toggleBuild')}
                      className={`rounded px-2 py-1 text-[10px] font-mono-tabular font-bold cursor-pointer flex items-center gap-1 transition-colors ${
                        snapshot.buildMode
                          ? 'bg-sky-400 text-[#09132B]'
                          : 'bg-[#0F2357] text-sky-200'
                      }`}
                    >
                      <Hammer className="w-3 h-3" />
                      [Q]
                    </button>
                    <button
                      type="button"
                      data-testid="build-cycle-shape-btn"
                      onClick={() => pulseButton('cycleBuild')}
                      title="Cycle Build Shape: Wall / Floor / Stairs / Cone [N]"
                      className="rounded bg-[#132C6D] hover:bg-sky-400 hover:text-[#09132B] text-sky-200 px-1.5 py-1 text-[10px] font-mono-tabular font-bold cursor-pointer transition-colors"
                    >
                      [N]
                    </button>
                    {(
                      [
                        { id: 'wall', label: 'Wall', key: 'setBuildWall' },
                        { id: 'floor', label: 'Floor', key: 'setBuildFloor' },
                        { id: 'stairs', label: 'Stairs', key: 'setBuildStairs' },
                        { id: 'cone', label: 'Cone', key: 'setBuildCone' },
                      ] as const
                    ).map((piece) => (
                      <button
                        key={piece.id}
                        type="button"
                        data-testid={`build-shape-${piece.id}`}
                        onClick={() => pulseButton(piece.key)}
                        className={`rounded px-1.5 py-1 text-[10px] font-mono-tabular font-bold cursor-pointer transition-colors ${
                          snapshot.buildShape === piece.id
                            ? 'bg-[#FACC15] text-[#09132B]'
                            : 'bg-[#0F2357] text-slate-200 hover:text-white'
                        }`}
                      >
                        {piece.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      data-testid="build-place-button"
                      onClick={() => pulseButton('build')}
                      className="rounded bg-emerald-400 hover:bg-emerald-300 text-[#09132B] px-2 py-1 text-[10px] font-mono-tabular font-extrabold cursor-pointer transition-colors"
                    >
                      [B] Place
                    </button>
                  </div>
                </div>
              )}

              {onTriggerEmote && !phoneMode && snapshot.skyPhase === 'ground' && (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onTriggerEmote(profile.loadout.emoteId);
                  }}
                  className="rounded-lg border border-sky-400/35 bg-[#081433]/92 hover:border-[#FACC15] px-2.5 py-1 text-[10px] font-mono-tabular font-bold text-sky-200 hover:text-[#FACC15] flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3 text-[#FACC15]" />
                  [Y] Emote
                </button>
              )}

              {/* 6-Slot Rarity-Colored Battle Royale Hotbar */}
              <div className="flex items-stretch gap-1 rounded-xl border border-sky-400/35 bg-[#081433]/94 p-1 shadow-xl max-w-full overflow-x-auto">
                {snapshot.hotbar.map((item) => {
                  const isActive = snapshot.activeSlot === item.slot && !snapshot.buildMode;
                  const rarityStyle = RARITY_COLORS[item.rarity];
                  const slotKey = (
                    ['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6'] as const
                  )[item.slot];
                  const ammoLabel =
                    item.kind === 'gun'
                      ? `${item.magAmmo ?? 0}/${item.reserveAmmo ?? 0}`
                      : item.count !== undefined
                      ? `x${item.count}`
                      : '';
                  return (
                    <button
                      key={item.slot}
                      type="button"
                      data-testid={`hotbar-slot-${item.slot}`}
                      onClick={() => {
                        if (onSelectSlot) onSelectSlot(item.slot);
                        else if (slotKey) pulseButton(slotKey);
                      }}
                      className={`rounded-lg border-2 px-2 py-1 text-left cursor-pointer min-w-[74px] sm:min-w-[92px] transition-transform ${
                        isActive ? '-translate-y-0.5 shadow-lg' : 'opacity-90 hover:opacity-100'
                      }`}
                      style={{
                        borderColor: isActive ? '#FACC15' : rarityStyle.border,
                        backgroundColor: isActive ? 'rgba(29, 78, 216, 0.55)' : rarityStyle.bg,
                      }}
                    >
                      <div className="flex items-center justify-between gap-1 text-[9px] font-mono-tabular text-sky-100">
                        <span className="font-bold">[{item.slot + 1}]</span>
                        {ammoLabel && (
                          <span className="text-[#FACC15] font-bold">{ammoLabel}</span>
                        )}
                      </div>
                      <div className="text-[10px] sm:text-[11px] font-bold text-white truncate mt-0.5">
                        {item.name}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Phone Right Thumb Actions */}
            {phoneMode && (
              <div
                className="pointer-events-auto grid grid-cols-4 gap-1 bg-[#081433]/92 p-1.5 rounded-xl border border-sky-400/30 touch-none shrink-0"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  aria-label="Shoot"
                  {...bindHoldButton('shoot')}
                  className="col-span-2 h-9 rounded-lg bg-[#FACC15] text-[#09132B] font-black text-xs touch-none select-none"
                >
                  FIRE
                </button>
                <button
                  type="button"
                  aria-label="Aim Down Sights"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onSetAds?.(true);
                  }}
                  onPointerUp={() => onSetAds?.(false)}
                  onPointerLeave={() => onSetAds?.(false)}
                  onPointerCancel={() => onSetAds?.(false)}
                  className={`h-9 px-1.5 rounded-lg font-bold text-[10px] touch-none select-none ${
                    snapshot.adsActive ? 'bg-[#38BDF8] text-[#09132B]' : 'bg-[#0F2357] text-sky-200'
                  }`}
                >
                  ADS
                </button>
                <button
                  type="button"
                  aria-label="Jump or Glider"
                  {...bindHoldButton('jump')}
                  className="h-9 px-1.5 rounded-lg bg-sky-500 text-[#09132B] font-bold text-[10px] touch-none select-none"
                >
                  Jump
                </button>
                <button
                  type="button"
                  aria-label="Reload"
                  {...bindHoldButton('reload')}
                  className="h-9 px-1.5 rounded-lg bg-[#0F2357] text-white font-bold text-[10px] touch-none select-none"
                >
                  Reload
                </button>
                <button
                  type="button"
                  aria-label="Open Chest or Loot"
                  {...bindHoldButton('interactChest')}
                  className="h-9 px-1.5 rounded-lg bg-emerald-400 text-[#09132B] font-extrabold text-[10px] touch-none select-none"
                >
                  Chest/T
                </button>
                <button
                  type="button"
                  aria-label="Pickaxe Swing"
                  {...bindHoldButton('pickaxe')}
                  className="h-9 px-1.5 rounded-lg bg-orange-400 text-[#09132B] font-extrabold text-[10px] touch-none select-none"
                >
                  Pickaxe
                </button>
                <button
                  type="button"
                  aria-label="Build Piece"
                  {...bindHoldButton('build')}
                  className="h-9 px-1.5 rounded-lg bg-sky-400 text-[#09132B] font-extrabold text-[10px] touch-none select-none"
                >
                  Build
                </button>
              </div>
            )}
          </div>
        )}

        {!phoneMode && !outcome && (
          <div className="hidden sm:block text-center text-[10px] font-mono-tabular text-sky-100/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
            [WASD] Move · [RMB Hold] ADS · [Shift] Sprint · [Ctrl/C] Slide · [Space] Bus Drop / Glider · [1-6] Hotbar · [E]/[T] Chests &amp; Llamas · [Q] Build · [N] Shape (Wall/Floor/Stairs/Cone) · [V] Material · [B] Place · [Y] Emote · [P] Pause
          </div>
        )}
      </div>

      {/* Pause Modal */}
      {paused && !outcome && (
        <div
          className="absolute inset-0 z-40 pointer-events-auto flex items-start sm:items-center justify-center bg-black/75 p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Match Paused"
        >
          <div className="animate-modal-enter w-full max-w-md my-auto rounded-xl border border-sky-400/35 bg-[#091638] p-5 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-black italic text-white">MATCH PAUSED</h2>
            <p className="text-xs text-sky-200 mt-1">
              Island simulation paused. Resume drop or chat with Squad &amp; Online players.
            </p>
            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#09132B] font-display text-lg font-black py-2.5 cursor-pointer transition-colors"
              >
                RESUME GAME
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowPauseChat((v) => !v);
                  onClearUnreadChat();
                }}
                className="w-full rounded-lg border border-sky-400/35 bg-[#122B68] hover:border-[#38BDF8] text-sky-100 font-semibold py-2 text-xs cursor-pointer transition-colors"
              >
                {showPauseChat ? 'Hide Squad & Online Chat' : 'Open Squad & Online Chat'}
              </button>
              {showPauseChat && (
                <div className="text-left">
                  <ChatPanel
                    messages={chatMessages}
                    currentPlayerId={wsPlayerId}
                    currentBasePlayerId={profile.playerId}
                    onlineCount={Math.max(1, onlinePlayers.length)}
                    squadCount={profile.friends.length}
                    onlineConnected={onlineConnected}
                    defaultChannel="global"
                    compact
                    onSendMessage={(ch, text) => {
                      onClearUnreadChat();
                      onSendChat(ch, text);
                    }}
                  />
                </div>
              )}
              <button
                type="button"
                onClick={onRestartMatch}
                className="w-full rounded-lg border border-sky-400/30 bg-[#0D2154] hover:border-sky-300 text-white font-semibold py-2.5 text-sm cursor-pointer transition-colors"
              >
                Drop Again
              </button>
              {onEndMatchEarly && (
                <button
                  type="button"
                  onClick={() => {
                    onTogglePause();
                    onEndMatchEarly();
                  }}
                  className="w-full rounded-lg border border-[#FACC15]/50 bg-[#1B1707] hover:bg-[#FACC15] hover:text-[#09132B] text-[#FACC15] font-bold py-2.5 text-sm cursor-pointer transition-colors"
                >
                  Collect Match XP &amp; Leave Island
                </button>
              )}
              <button
                type="button"
                onClick={onExitToTitle}
                className="w-full rounded-lg border border-sky-400/20 text-sky-200 hover:text-white py-2.5 text-sm cursor-pointer transition-colors"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Post-Match Victory Royale / Eliminated Modal */}
      {outcome && (
        <div
          className="absolute inset-0 z-40 pointer-events-auto flex items-start sm:items-center justify-center bg-black/80 p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Match Result"
        >
          <div className="animate-modal-enter w-full max-w-xl max-h-full overflow-y-auto my-auto rounded-xl border border-sky-400/40 bg-[#091638] p-5 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-mono-tabular uppercase tracking-widest text-sky-300">
                  {ISLAND_POIS[Math.max(0, (outcome.islandSeed - 1) % ISLAND_POIS.length)]?.name} ·{' '}
                  {outcome.mode.replace('_', ' ').toUpperCase()}
                </p>
                <h2
                  className={`font-display text-4xl sm:text-5xl font-black italic mt-0.5 ${
                    outcome.won ? 'text-[#FACC15]' : 'text-red-400'
                  }`}
                >
                  {outcome.won ? '#1 VICTORY ROYALE!' : 'ELIMINATED'}
                </h2>
              </div>
              {outcome.crownsEarned > 0 && (
                <div className="rounded-lg border border-[#FACC15] bg-[#FACC15]/15 px-3 py-2 text-center">
                  <Crown className="w-5 h-5 text-[#FACC15] mx-auto" />
                  <div className="font-mono-tabular text-xs font-bold text-[#FACC15] mt-0.5">
                    +{outcome.crownsEarned} Crown
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-sky-400/25 bg-[#061029] p-3">
              <div className="flex items-center gap-3 min-w-0">
                <FighterAvatar loadout={outcome.rivalLoadout} size={44} />
                <div className="min-w-0">
                  <div className="font-display text-lg font-bold text-white truncate">
                    {outcome.rivalCallsign}
                  </div>
                  <div className="text-xs font-mono-tabular text-sky-200">
                    LVL {outcome.rivalLevel} · Rival
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={friendAddedInMatch}
                onClick={onAddFriendFromMatch}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer ${
                  friendAddedInMatch
                    ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/40'
                    : 'bg-[#1A3987] hover:bg-[#FACC15] hover:text-[#09132B] text-white border border-sky-400/30'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                {friendAddedInMatch ? 'Friend Added' : '+ Add Friend'}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2 text-center">
              <div className="rounded-lg border border-sky-400/20 bg-[#061029] p-2.5">
                <div className="text-[10px] uppercase text-sky-300">Elims</div>
                <div className="font-mono-tabular text-xl font-bold text-white mt-0.5">
                  {outcome.killsEarned}
                </div>
              </div>
              <div className="rounded-lg border border-sky-400/20 bg-[#061029] p-2.5">
                <div className="text-[10px] uppercase text-sky-300">Damage</div>
                <div className="font-mono-tabular text-xl font-bold text-white mt-0.5">
                  {outcome.damageDealt}
                </div>
              </div>
              <div className="rounded-lg border border-sky-400/20 bg-[#061029] p-2.5">
                <div className="text-[10px] uppercase text-sky-300">XP</div>
                <div className="font-mono-tabular text-xl font-bold text-sky-300 mt-0.5">
                  +{outcome.xpEarned}
                </div>
              </div>
              <div className="rounded-lg border border-sky-400/20 bg-[#061029] p-2.5">
                <div className="text-[10px] uppercase text-sky-300">Gold</div>
                <div className="font-mono-tabular text-xl font-bold text-[#FACC15] mt-0.5">
                  +{outcome.goldEarned}
                </div>
              </div>
            </div>

            <div className="mt-4">
              <ChatPanel
                messages={chatMessages}
                currentPlayerId={wsPlayerId}
                currentBasePlayerId={profile.playerId}
                onlineCount={Math.max(1, onlinePlayers.length)}
                squadCount={profile.friends.length}
                onlineConnected={onlineConnected}
                defaultChannel="global"
                compact
                title="Between-Match Chat"
                onSendMessage={(ch, text) => {
                  onClearUnreadChat();
                  onSendChat(ch, text);
                }}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={onRestartMatch}
                className="rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#09132B] py-2.5 font-display text-xl font-black italic cursor-pointer transition-colors"
              >
                READY UP!
              </button>
              <button
                type="button"
                onClick={onExitToTitle}
                className="rounded-lg border border-sky-400/30 text-sky-100 hover:text-white py-2.5 font-semibold text-sm cursor-pointer transition-colors"
              >
                Return to Lobby
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
