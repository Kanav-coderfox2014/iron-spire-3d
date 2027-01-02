import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Backpack,
  Crosshair,
  Crown,
  Hammer,
  HeartPulse,
  Leaf,
  MapPin,
  Menu,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { VirtualInputState } from '../game/arenaEngine';
import { ISLAND_POIS, RARITY_COLORS, TUTORIAL_STEPS } from '../game/catalog';
import { calculateLevelFromXp, InventorySortMode, MAX_MATERIAL_PER_TYPE, MAX_STORM_PHASES } from '../game/rules';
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
import {
  AmmoTicksIcon,
  BuildBlueprintIcon,
  getAmmoTickKind,
  getRarityTileGradient,
  HammerWrenchIcon,
  HotbarItemIcon,
} from './HotbarIcons';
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
  onSwapSlots?: (slotA: HotbarSlot, slotB: HotbarSlot) => void;
  onAutoSortSlots?: (mode: InventorySortMode) => void;
  onMoveSlot?: (slot: HotbarSlot, dir: -1 | 1) => void;
  onDropSlot?: (slot: HotbarSlot) => void;
  onDropActiveSlot?: () => void;
  onCycleMaterial?: () => void;
  onEndMatchEarly?: () => void;
  onSetAds?: (held: boolean) => void;
  onSetMapPin?: (x: number, z: number) => void;
  onClearMapPin?: () => void;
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
  onSwapSlots,
  onAutoSortSlots,
  onMoveSlot,
  onDropSlot,
  onDropActiveSlot,
  onCycleMaterial,
  onEndMatchEarly,
  onSetAds,
  onSetMapPin,
  onClearMapPin,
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
  const [dragSlot, setDragSlot] = useState<HotbarSlot | null>(null);
  const [sortMode, setSortMode] = useState(false);
  const [sortPick, setSortPick] = useState<HotbarSlot | null>(null);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [sortPreset, setSortPreset] = useState<InventorySortMode>('shotgun_first');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || outcome) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'KeyI' || e.code === 'Tab') {
        e.preventDefault();
        setInventoryOpen((v) => !v);
      } else if (e.code === 'Escape' && inventoryOpen) {
        e.preventDefault();
        e.stopPropagation();
        setInventoryOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [paused, outcome, inventoryOpen]);

  useEffect(() => {
    if (inventoryOpen) {
      if (typeof document !== 'undefined' && document.pointerLockElement) {
        document.exitPointerLock?.();
      }
      onVirtualInput({
        left: false,
        right: false,
        forward: false,
        back: false,
        shoot: false,
      });
      onSetAds?.(false);
    } else {
      setSortPick(null);
      setDragSlot(null);
    }
  }, [inventoryOpen, onVirtualInput, onSetAds]);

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
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore browsers without pointer capture support
      }
      onVirtualInput({ [key]: true });
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Safe fallback
      }
      onVirtualInput({ [key]: false });
    },
    onLostPointerCapture: () => {
      onVirtualInput({ [key]: false });
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      onVirtualInput({ [key]: false });
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const pulseTimersRef = useRef<Partial<Record<keyof VirtualInputState, number>>>({});
  useEffect(() => {
    const timers = pulseTimersRef.current;
    return () => {
      for (const k of Object.keys(timers) as Array<keyof VirtualInputState>) {
        const id = timers[k];
        if (id !== undefined) window.clearTimeout(id);
      }
    };
  }, []);
  const pulseButton = (key: keyof VirtualInputState) => {
    const prev = pulseTimersRef.current[key];
    if (prev !== undefined) window.clearTimeout(prev);
    onVirtualInput({ [key]: true });
    pulseTimersRef.current[key] = window.setTimeout(() => {
      delete pulseTimersRef.current[key];
      onVirtualInput({ [key]: false });
    }, 120);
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
      {/* Teammate-Only Floating Nametags (Enemies never leak nametags) */}
      {!outcome &&
        snapshot.opponentTags
          .filter((tag) => tag.isTeammate !== false)
          .map((tag) => (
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
                    ? 'border-emerald-300/80 bg-[#07242A]/92'
                    : 'border-sky-300/85 bg-[#081A33]/95'
                }`}
              >
                <div className="flex items-center justify-center gap-1.5 text-[10px] font-mono-tabular font-bold text-white whitespace-nowrap">
                  {!tag.onScreen && (
                    <span className="text-sky-300">{tag.xPct < 50 ? '◀' : '▶'}</span>
                  )}
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400" />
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

      {/* Floating Map Ping Beacon */}
      {!outcome && snapshot.mapPin && (
        <div
          data-testid="world-map-pin"
          className="absolute z-10 pointer-events-none"
          style={{
            left: `${snapshot.mapPin.xPct}%`,
            top: `${snapshot.mapPin.yPct}%`,
            transform: 'translate(-50%, -100%)',
          }}
        >
          <div className="flex flex-col items-center">
            <div className="rounded-md border border-[#FACC15] bg-[#1F1A04]/92 px-2 py-0.5 flex items-center gap-1 text-[10px] font-mono-tabular font-black text-[#FACC15] shadow-lg whitespace-nowrap">
              {!snapshot.mapPin.onScreen && (
                <span>{snapshot.mapPin.xPct < 50 ? '◀' : '▶'}</span>
              )}
              <MapPin className="w-3 h-3" />
              <span>PING {snapshot.mapPin.distance}m</span>
            </div>
            <div className="w-1 h-4 bg-[#FACC15]/85 rounded-b shadow" />
          </div>
        </div>
      )}

      {/* Floating Reboot Van Markers (Auto-highlighted when teammate or local needs reboot) */}
      {!outcome &&
        snapshot.rebootVanMarkers?.map((van) => (
          <div
            key={van.id}
            data-testid={`world-reboot-van-${van.id}`}
            className="absolute z-10 pointer-events-none"
            style={{
              left: `${van.xPct}%`,
              top: `${van.yPct}%`,
              transform: 'translate(-50%, -100%)',
            }}
          >
            <div
              className={`rounded-md border px-2 py-0.5 flex items-center gap-1 text-[10px] font-mono-tabular font-black shadow-lg whitespace-nowrap ${
                van.urgent
                  ? 'border-cyan-200 bg-cyan-950/95 text-cyan-200 animate-pulse'
                  : 'border-cyan-400/75 bg-[#061A2B]/90 text-cyan-300'
              }`}
            >
              {!van.onScreen && <span>{van.xPct < 50 ? '◀' : '▶'}</span>}
              <HeartPulse className="w-3 h-3" />
              <span>{van.urgent ? 'REBOOT VAN' : 'VAN'} {van.distance}m</span>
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

      {/* Full Sniper Scope Optic Overlay when ADS with Marksman/Railgun */}
      {!outcome &&
        !paused &&
        snapshot.phase === 'active' &&
        snapshot.skyPhase === 'ground' &&
        snapshot.adsActive &&
        snapshot.adsZoomClass === 'sniper' && (
          <div
            data-testid="sniper-scope-overlay"
            className="absolute inset-0 pointer-events-none z-20 flex items-center justify-center overflow-hidden"
            style={{
              background:
                'radial-gradient(circle at center, transparent 22%, rgba(2, 6, 23, 0.92) 34%, rgba(2, 6, 23, 0.99) 100%)',
            }}
          >
            <div className="relative w-[min(62vw,420px)] h-[min(62vw,420px)] rounded-full border-[3px] border-slate-900/95 shadow-[inset_0_0_40px_rgba(0,0,0,0.9)] flex items-center justify-center">
              <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1.5px] bg-slate-950/90" />
              <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[1.5px] bg-slate-950/90" />
              {/* Mil-dot rangefinder ticks */}
              {[-72, -48, -24, 24, 48, 72].map((off) => (
                <React.Fragment key={off}>
                  <span
                    className="absolute top-1/2 -translate-y-1/2 w-[2px] h-2 bg-sky-300/80"
                    style={{ left: `calc(50% + ${off}px)` }}
                  />
                  <span
                    className="absolute left-1/2 -translate-x-1/2 h-[2px] w-2 bg-sky-300/80"
                    style={{ top: `calc(50% + ${off}px)` }}
                  />
                </React.Fragment>
              ))}
              <span className="w-2 h-2 rounded-full bg-red-500 shadow-[0_0_8px_#EF4444]" />
            </div>
          </div>
        )}

      {/* Visual Footstep Sound Indicator Ring (Fortnite Audio Visualizer!) */}
      {!outcome &&
        !paused &&
        snapshot.phase === 'active' &&
        snapshot.skyPhase === 'ground' &&
        (snapshot.footsteps?.length ?? 0) > 0 && (
          <div
            data-testid="footstep-radar-ring"
            className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
          >
            <div className="relative w-40 h-40 sm:w-48 sm:h-48 rounded-full">
              {snapshot.footsteps!.map((fs) => (
                <div
                  key={fs.id}
                  className="absolute inset-0 flex items-start justify-center"
                  style={{
                    transform: `rotate(${fs.angleDeg}deg)`,
                    opacity: Math.max(0.72, Math.min(1, fs.intensity)),
                  }}
                >
                  <div className="flex flex-col items-center -mt-2">
                    <div className="w-8 h-2 rounded-full bg-white border border-amber-300 shadow-[0_0_12px_rgba(250,204,21,1)]" />
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="#FACC15"
                      stroke="#0F172A"
                      strokeWidth="1.2"
                      className="mt-0.5 drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
                      aria-hidden="true"
                    >
                      <path d="M9 3c1.6 0 3 1.4 3 3.4 0 1.4-.5 2.7-1.1 3.7-.6 1-1.3 1.5-2.1 1.5s-1.5-.6-1.9-1.8C6.3 8 6.8 3 9 3zm-1.1 10.2c1.2-.2 2.4.4 2.7 1.4.2.8-.2 1.8-1 2.2-.8.4-1.9.1-2.4-.7-.5-.9-.2-2.7.7-2.9zm7.6-6.2c1.6 0 2.9 1.3 2.9 3.2 0 1.5-.5 2.9-1.2 3.9-.6.9-1.3 1.4-2.1 1.4s-1.4-.6-1.8-1.8C12.7 12.1 13.3 7 15.5 7zm-1.1 10.2c1.2-.2 2.3.4 2.6 1.4.2.8-.2 1.8-1 2.2-.8.4-1.9.1-2.3-.7-.5-.9-.2-2.7.7-2.9z" />
                    </svg>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      {/* Dynamic Weapon-Class Fortnite Crosshair (Hidden during Battle Bus / Skydive / Sniper Scope) */}
      {!outcome &&
        !paused &&
        snapshot.phase === 'active' &&
        snapshot.skyPhase === 'ground' &&
        !(snapshot.adsActive && snapshot.adsZoomClass === 'sniper') && (
          <div
            data-testid="gun-crosshair"
            data-ads={snapshot.adsActive ? 'true' : 'false'}
            data-ads-class={snapshot.adsZoomClass ?? 'hip'}
            className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
          >
            {(() => {
              const isShotgunAds = snapshot.adsActive && snapshot.adsZoomClass === 'shotgun';
              const isRifleAds = snapshot.adsActive && snapshot.adsZoomClass === 'rifle';
              const gap = isRifleAds ? 4 : isShotgunAds ? 13 : snapshot.buildMode ? 12 : 9;
              const tickColor = snapshot.buildMode
                ? 'bg-sky-300'
                : snapshot.aimLockedTarget
                ? 'bg-[#FACC15]'
                : 'bg-white';
              const tickLen = isRifleAds ? 'w-2 h-[2px]' : isShotgunAds ? 'w-3.5 h-[2.5px]' : 'w-2.5 h-[2px]';
              const vTickLen = isRifleAds ? 'w-[2px] h-2' : isShotgunAds ? 'w-[2.5px] h-3.5' : 'w-[2px] h-2.5';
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
                  {/* Shotgun wide spread ring */}
                  {isShotgunAds && (
                    <span className="absolute w-10 h-10 rounded-full border-2 border-white/75 shadow-[0_0_6px_rgba(0,0,0,0.85)]" />
                  )}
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
                  {snapshot.buildLimitWarning && (
                    <span className="absolute top-12 whitespace-nowrap rounded bg-red-950/92 border border-red-400/80 px-2 py-0.5 text-[9px] font-mono-tabular font-black tracking-wider text-red-200 shadow">
                      {snapshot.buildLimitWarning}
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
                aria-label="Match Menu"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePause();
                }}
                className="p-1.5 rounded border border-sky-400/30 bg-[#0D2154] text-sky-100 hover:text-[#FACC15] cursor-pointer"
              >
                <Menu className="w-3.5 h-3.5" />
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
                {snapshot.rebootVanMarkers?.some((v) => v.urgent) ? (
                  <span className="text-cyan-300 font-bold animate-pulse">REBOOT MARKED!</span>
                ) : snapshot.mapPin ? (
                  <span className="text-[#FACC15] font-bold">Pin: {snapshot.mapPin.distance}m</span>
                ) : (
                  <span className="text-slate-300">Click map to pin</span>
                )}
              </div>
              {snapshot.mapPin && onClearMapPin && (
                <button
                  type="button"
                  data-testid="clear-map-pin-btn"
                  onClick={onClearMapPin}
                  className="text-[9px] font-bold text-[#FACC15] hover:text-white cursor-pointer"
                >
                  Clear Pin
                </button>
              )}
            </div>

            {/* Live Island Radar (Click to Mark Location / Right-Click to Clear) */}
            <svg
              width={phoneMode ? 88 : 112}
              height={phoneMode ? 88 : 112}
              viewBox={`0 0 ${mapSize} ${mapSize}`}
              aria-label="Fortnite Island Minimap"
              data-testid="island-minimap"
              onClick={(e) => {
                if (!onSetMapPin) return;
                const rect = e.currentTarget.getBoundingClientRect();
                if (rect.width <= 0 || rect.height <= 0) return;
                const vx = ((e.clientX - rect.left) / rect.width) * mapSize;
                const vy = ((e.clientY - rect.top) / rect.height) * mapSize;
                const wx = (vx - mapSize / 2) / mapScale;
                const wz = (vy - mapSize / 2) / mapScale;
                onSetMapPin(wx, wz);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                onClearMapPin?.();
              }}
              className="rounded-lg border border-sky-300/45 bg-[#0D47A1] shrink-0 cursor-crosshair"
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
              {/* Reboot Vans (Cyan square markers, pulsing ring when urgent) */}
              {snapshot.rebootVans?.map((van, i) => {
                const vanId = `van_${i}`;
                const vx = toMapX(van.x);
                const vy = toMapY(van.z);
                const urgent = Boolean(
                  snapshot.rebootVanMarkers?.some((m) => m.id === vanId && m.urgent),
                );
                return (
                  <g key={vanId}>
                    {urgent && (
                      <circle
                        cx={vx}
                        cy={vy}
                        r="7"
                        fill="none"
                        stroke="#22D3EE"
                        strokeWidth="1.4"
                        opacity="0.9"
                      />
                    )}
                    <rect
                      x={vx - 2.6}
                      y={vy - 2.6}
                      width="5.2"
                      height="5.2"
                      rx="1"
                      fill={urgent ? '#22D3EE' : '#0891B2'}
                      stroke="#FFFFFF"
                      strokeWidth="0.7"
                    />
                  </g>
                );
              })}
              {/* Alive Teammates Only */}
              {snapshot.minimapRivals.map((rv) => (
                <circle
                  key={rv.id}
                  cx={toMapX(rv.x)}
                  cy={toMapY(rv.z)}
                  r="3"
                  fill="#34D399"
                  stroke="#FFFFFF"
                  strokeWidth="0.9"
                />
              ))}
              {/* Marked Map Pin */}
              {snapshot.mapPin && (
                <g transform={`translate(${toMapX(snapshot.mapPin.x)}, ${toMapY(snapshot.mapPin.z)})`}>
                  <polygon
                    points="0,-6 4.5,0 0,6 -4.5,0"
                    fill="#FACC15"
                    stroke="#09132B"
                    strokeWidth="1"
                  />
                  <circle r="1.4" fill="#09132B" />
                </g>
              )}
              {/* Local Player Arrow */}
              <g transform={`translate(${pMapX}, ${pMapY}) rotate(${pArrowDeg})`}>
                <polygon points="0,-6 4.5,5 0,2.5 -4.5,5" fill="#FACC15" stroke="#09132B" strokeWidth="1" />
              </g>
            </svg>
          </div>
        </div>
      </div>

      {/* Upper-Center Prompts: Battle Bus Drop, Glider, Reboot Van, DBNO, Spectating, Chests & Loot */}
      <div className="relative z-20 flex flex-col items-center justify-start pointer-events-none gap-1.5 mb-auto mt-1">
        {/* Squadmates Strip (Duo / Trio / Squad) */}
        {!outcome && snapshot.teammates && snapshot.teammates.length > 0 && (
          <div className="fixed top-20 left-3 z-20 flex flex-col gap-1.5 pointer-events-none" data-testid="squad-hud-strip">
            {snapshot.teammates.map((mate) => (
              <div
                key={mate.id}
                className={`rounded-lg border px-2.5 py-1.5 flex items-center gap-2 min-w-[148px] shadow-lg ${
                  mate.eliminated
                    ? 'border-slate-500/40 bg-[#081433]/80 opacity-80'
                    : mate.dbno
                    ? 'border-red-400 bg-red-950/88'
                    : 'border-sky-400/40 bg-[#081433]/90'
                }`}
              >
                <FighterAvatar loadout={mate.loadout} size={24} />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-bold text-white truncate flex items-center justify-between gap-1">
                    <span className="truncate">{mate.callsign}</span>
                    {mate.dbno && <span className="text-red-300 font-mono-tabular">DOWN</span>}
                    {mate.eliminated && (
                      <span className="text-sky-300 font-mono-tabular">
                        {mate.rebootCardAvailable ? 'CARD' : 'OUT'}
                      </span>
                    )}
                  </div>
                  {!mate.eliminated && (
                    <div className="mt-0.5 space-y-0.5">
                      {mate.shield > 0 && (
                        <div className="h-1 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div className="h-full bg-[#38BDF8]" style={{ width: `${Math.min(100, mate.shield)}%` }} />
                        </div>
                      )}
                      <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full ${mate.dbno ? 'bg-red-500' : 'bg-emerald-400'}`}
                          style={{ width: `${Math.min(100, Math.round((mate.hp / Math.max(1, mate.maxHp)) * 100))}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Hidden in Bush Stealth Badge */}
        {snapshot.inBush && !outcome && (
          <div
            data-testid="bush-hidden-badge"
            className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/70 bg-emerald-950/90 px-3.5 py-1 text-[11px] font-display font-black italic uppercase tracking-wider text-emerald-200 shadow-lg"
          >
            <Leaf className="w-3.5 h-3.5 text-emerald-400" />
            HIDDEN IN BUSH
          </div>
        )}

        {/* DBNO Overlay (stays on own screen while revivable by teammate!) */}
        {snapshot.dbno && !outcome && (
          <div className="rounded-xl border-2 border-red-400 bg-red-950/92 px-5 py-2.5 text-center shadow-2xl mt-4">
            <div className="font-display text-2xl font-black italic text-red-200 uppercase">
              KNOCKED DOWN!
            </div>
            <div className="text-xs font-mono-tabular text-red-100 mt-0.5">
              {snapshot.revivingTeammateName
                ? `${snapshot.revivingTeammateName} IS REVIVING YOU (${Math.round((snapshot.reviveProgress ?? 0) * 100)}%)`
                : `Bleed out in ${(snapshot.dbnoBleedSeconds ?? 0).toFixed(1)}s · Waiting for teammate revive`}
            </div>
          </div>
        )}

        {/* Live Teammate Spectating Bar (when eliminated with teammate alive) */}
        {!outcome && snapshot.spectating?.active && snapshot.spectating.kind === 'teammate' && (
          <div className="pointer-events-auto rounded-xl border-2 border-sky-400 bg-[#081433]/92 px-5 py-2.5 text-center shadow-2xl mt-2 flex flex-col items-center gap-1.5" data-testid="spectating-banner">
            <div className="text-[11px] font-mono-tabular uppercase tracking-widest text-sky-300 font-bold">
              SPECTATING TEAMMATE
            </div>
            <div className="font-display text-2xl font-black italic text-white leading-none">
              {snapshot.spectating.callsign}
            </div>
            <div className="text-[11px] font-mono-tabular text-emerald-300">
              HP {snapshot.spectating.hp} · Shield {snapshot.spectating.shield} · {snapshot.spectating.kills} Elims
            </div>
            {snapshot.spectating.canReboot && (
              <div className="text-[10px] font-mono-tabular text-[#FACC15]">
                Your teammate can reboot you at a Reboot Van [E]!
              </div>
            )}
            <button
              type="button"
              onClick={onExitToTitle}
              className="mt-1 rounded-lg border border-sky-400/40 bg-[#10265E] hover:border-[#FACC15] px-3 py-1 text-xs font-bold text-white cursor-pointer"
            >
              Return to Lobby
            </button>
          </div>
        )}

        {snapshot.skyPhase === 'bus' && !outcome && (
          <div className={`pointer-events-auto flex flex-col items-center ${phoneMode ? 'gap-1.5 mt-1 max-w-[340px]' : 'gap-2 mt-4'}`}>
            <div className={`rounded-lg border-2 border-[#FACC15] bg-[#081433]/94 font-display font-black italic text-[#FACC15] shadow-2xl fn-skew text-center ${
              phoneMode ? 'px-2.5 py-1 text-xs leading-tight' : 'px-5 py-2 text-xl sm:text-2xl'
            }`}>
              <span className="fn-unskew inline-block">
                {phoneMode
                  ? `BATTLE BUS · ${Math.round(snapshot.altitude)}m`
                  : `BATTLE BUS FLYING · PRESS [SPACE] TO DROP! (${Math.round(snapshot.altitude)}m)`}
              </span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => pulseButton('jump')}
                className={`rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#09132B] font-display font-black italic shadow-lg cursor-pointer ${
                  phoneMode ? 'px-3 py-1 text-xs' : 'px-5 py-2 text-lg'
                }`}
              >
                {phoneMode ? 'JUMP FROM BUS' : 'JUMP FROM BATTLE BUS'}
              </button>
              {!snapshot.thankedBusDriver ? (
                <button
                  type="button"
                  data-testid="thank-bus-driver-btn"
                  onClick={() => pulseButton('interactChest')}
                  className={`rounded-lg border border-sky-300/70 bg-[#0D2154]/95 hover:bg-sky-400 hover:text-[#09132B] text-sky-100 font-mono-tabular font-extrabold shadow-lg cursor-pointer ${
                    phoneMode ? 'px-2.5 py-1 text-[10px]' : 'px-3.5 py-2 text-xs'
                  }`}
                >
                  {phoneMode ? 'THANK DRIVER' : '[E] THANK THE BUS DRIVER'}
                </button>
              ) : (
                <div className={`rounded-lg border border-emerald-400/70 bg-emerald-950/90 font-mono-tabular font-bold text-emerald-300 shadow ${
                  phoneMode ? 'px-2 py-1 text-[10px]' : 'px-3.5 py-2 text-xs'
                }`}>
                  {phoneMode ? 'THANKED ✓' : 'BUS DRIVER THANKED ✓'}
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
          <div className={`animate-banner-in rounded-md border border-[#FACC15]/70 bg-[#081433]/95 font-display font-black italic tracking-wider text-[#FACC15] shadow-xl text-center ${
            phoneMode ? 'max-w-[330px] px-2.5 py-0.5 text-xs leading-tight' : 'px-4 py-1 text-lg sm:text-xl'
          }`}>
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

        {/* Floating Elevated Mobile Touch Controls (clear of hotbar, safe-area swipe bar, and top minimap) */}
        {!outcome && !paused && phoneMode && (
          <>
            {/* Left Thumb D-Pad */}
            <div
              data-testid="mobile-dpad"
              className="pointer-events-auto fixed left-2.5 bottom-[106px] [@media(min-height:580px)]:bottom-32 z-30 grid grid-cols-3 gap-1 bg-[#081433]/92 p-1.5 rounded-2xl border border-sky-400/40 shadow-2xl touch-none"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div />
              <button
                type="button"
                aria-label="Move Forward"
                {...bindHoldButton('forward')}
                className="w-10 h-9 rounded-lg bg-[#0F2357] border border-sky-400/30 text-white font-black text-[11px] touch-none select-none active:bg-[#FACC15] active:text-[#09132B]"
              >
                ▲
              </button>
              <div />
              <button
                type="button"
                aria-label="Move Left"
                {...bindHoldButton('left')}
                className="w-10 h-9 rounded-lg bg-[#0F2357] border border-sky-400/30 text-white font-black text-[11px] touch-none select-none active:bg-[#FACC15] active:text-[#09132B]"
              >
                ◀
              </button>
              <button
                type="button"
                aria-label="Move Back"
                {...bindHoldButton('back')}
                className="w-10 h-9 rounded-lg bg-[#0F2357] border border-sky-400/30 text-white font-black text-[11px] touch-none select-none active:bg-[#FACC15] active:text-[#09132B]"
              >
                ▼
              </button>
              <button
                type="button"
                aria-label="Move Right"
                {...bindHoldButton('right')}
                className="w-10 h-9 rounded-lg bg-[#0F2357] border border-sky-400/30 text-white font-black text-[11px] touch-none select-none active:bg-[#FACC15] active:text-[#09132B]"
              >
                ▶
              </button>
            </div>

            {/* Right Thumb Action Cluster */}
            <div
              data-testid="mobile-actions"
              className="pointer-events-auto fixed right-2.5 bottom-[106px] [@media(min-height:580px)]:bottom-32 z-30 grid grid-cols-3 gap-1 bg-[#081433]/92 p-1.5 rounded-2xl border border-sky-400/40 shadow-2xl touch-none"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label="Shoot"
                {...bindHoldButton('shoot')}
                className="col-span-2 h-9 rounded-lg bg-[#FACC15] text-[#09132B] font-black text-xs tracking-wide touch-none select-none active:bg-white"
              >
                FIRE
              </button>
              <button
                type="button"
                aria-label="Jump or Glider"
                {...bindHoldButton('jump')}
                className="h-9 px-2 rounded-lg bg-sky-500 text-[#09132B] font-black text-[10px] touch-none select-none active:bg-white"
              >
                JUMP
              </button>
              <button
                type="button"
                aria-label="Aim Down Sights"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {
                    // Ignore
                  }
                  onSetAds?.(true);
                }}
                onPointerUp={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  try {
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  } catch {
                    // Ignore
                  }
                  onSetAds?.(false);
                }}
                onLostPointerCapture={() => onSetAds?.(false)}
                onPointerCancel={() => onSetAds?.(false)}
                onContextMenu={(e) => e.preventDefault()}
                className={`h-9 px-1.5 rounded-lg font-black text-[10px] touch-none select-none ${
                  snapshot.adsActive ? 'bg-[#38BDF8] text-[#09132B]' : 'bg-[#0F2357] border border-sky-400/30 text-sky-100'
                }`}
              >
                {snapshot.adsActive ? 'AIM ON' : 'AIM'}
              </button>
              <button
                type="button"
                aria-label="Reload"
                {...bindHoldButton('reload')}
                className="h-9 px-1.5 rounded-lg bg-[#0F2357] border border-sky-400/30 text-white font-bold text-[9px] touch-none select-none active:bg-sky-300 active:text-[#09132B]"
              >
                RELOAD
              </button>
              <button
                type="button"
                aria-label="Slide"
                {...bindHoldButton('slide')}
                className="h-9 px-1.5 rounded-lg bg-[#1E293B] border border-sky-400/30 text-sky-200 font-bold text-[9px] touch-none select-none active:bg-[#38BDF8] active:text-[#09132B]"
              >
                SLIDE
              </button>
              <button
                type="button"
                aria-label="Open Chest or Loot"
                {...bindHoldButton('interactChest')}
                className="h-9 px-1.5 rounded-lg bg-emerald-400 text-[#09132B] font-extrabold text-[9px] touch-none select-none active:bg-white"
              >
                LOOT
              </button>
              <button
                type="button"
                aria-label="Pickaxe Swing"
                {...bindHoldButton('pickaxe')}
                className="h-9 px-1.5 rounded-lg bg-orange-400 text-[#09132B] font-extrabold text-[9px] touch-none select-none active:bg-white"
              >
                AXE
              </button>
              <button
                type="button"
                aria-label="Build Piece"
                {...bindHoldButton('build')}
                className="h-9 px-1.5 rounded-lg bg-sky-400 text-[#09132B] font-extrabold text-[9px] touch-none select-none active:bg-white"
              >
                BUILD
              </button>
            </div>
          </>
        )}

        {/* Main Bottom Battle Royale Row */}
        {!outcome && !paused && (
          <div className={`flex items-end justify-between pb-[max(env(safe-area-inset-bottom),4px)] ${
            phoneMode ? 'flex-nowrap gap-1.5' : 'flex-wrap lg:flex-nowrap gap-2'
          }`}>

            {/* Bottom-Left/Center: Fortnite Shield + Health + Stamina Bars */}
            <div className={`pointer-events-auto rounded-xl border border-sky-400/35 bg-[#081433]/92 shadow-xl shrink-0 ${
              phoneMode ? 'w-32 px-2 py-1.5' : 'px-3 py-2 w-full sm:w-64'
            }`}>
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

            {/* Bottom-Right: Materials + Fortnite Glowing Blueprint Build Row + Square Rarity Icon Hotbar */}
            <div
              className={`pointer-events-auto flex flex-col items-end min-w-0 ${
                phoneMode ? 'gap-0.5 flex-1 w-auto' : 'gap-1.5 w-full sm:w-auto'
              }`}
              onPointerDown={(e) => e.stopPropagation()}
            >
              {/* Compact top utility row: Materials [V], Emote [Y], Auto-Sort, Inventory [I], Drop */}
              <div className={`flex items-center justify-end max-w-full flex-wrap ${phoneMode ? 'gap-1' : 'gap-1.5'}`}>
                {!snapshot.zeroBuildMode && (
                  <button
                    type="button"
                    data-testid="build-cycle-material-btn"
                    onClick={() => (onCycleMaterial ? onCycleMaterial() : pulseButton('cycleMaterial'))}
                    className={`rounded-lg border border-sky-400/35 bg-[#081433]/92 flex items-center font-mono-tabular cursor-pointer transition-colors hover:border-[#FACC15] shrink-0 ${
                      phoneMode ? 'px-1.5 py-0.5 gap-1 text-[9px]' : 'px-2 py-0.5 gap-2 text-[10px]'
                    }`}
                    title="Cycle Wood / Brick / Metal [V]"
                  >
                    <span className={snapshot.activeMaterial === 'wood' ? 'text-[#FACC15] font-bold underline' : 'text-amber-200'}>
                      W:{snapshot.materials.wood}/{MAX_MATERIAL_PER_TYPE}
                    </span>
                    <span className={snapshot.activeMaterial === 'brick' ? 'text-[#FACC15] font-bold underline' : 'text-orange-200'}>
                      B:{snapshot.materials.brick}/{MAX_MATERIAL_PER_TYPE}
                    </span>
                    <span className={snapshot.activeMaterial === 'metal' ? 'text-[#FACC15] font-bold underline' : 'text-sky-200'}>
                      M:{snapshot.materials.metal}/{MAX_MATERIAL_PER_TYPE}
                    </span>
                    {!phoneMode && <span className="text-slate-400">[V]</span>}
                  </button>
                )}

                {!phoneMode && snapshot.skyPhase === 'ground' && (
                  <button
                    type="button"
                    data-testid="desktop-fire-btn"
                    tabIndex={-1}
                    {...bindHoldButton('shoot')}
                    title="Hold to Shoot [Q]"
                    className="rounded-lg border border-amber-200 bg-[#FACC15] hover:bg-[#FDE047] active:bg-white px-3 py-1 text-[11px] font-mono-tabular font-black text-[#09132B] flex items-center gap-1 cursor-pointer shadow-lg transition-colors"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    FIRE [Q]
                  </button>
                )}

                {onSetAds && !phoneMode && snapshot.skyPhase === 'ground' && (
                  <button
                    type="button"
                    data-testid="desktop-aim-btn"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onSetAds(!snapshot.adsActive);
                    }}
                    title="Toggle Aim Down Sights [C / Right-Click]"
                    className={`rounded-lg border px-3 py-1 text-[11px] font-mono-tabular font-black flex items-center gap-1 cursor-pointer shadow-lg transition-colors ${
                      snapshot.adsActive
                        ? 'border-[#FACC15] bg-sky-400 text-[#09132B]'
                        : 'border-sky-300/75 bg-[#0C2B6B] text-white hover:border-[#FACC15] hover:text-[#FACC15]'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    {snapshot.adsActive ? 'AIM ON [C]' : 'AIM [C]'}
                  </button>
                )}

                {onTriggerEmote && !phoneMode && snapshot.skyPhase === 'ground' && (
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onTriggerEmote(profile.loadout.emoteId);
                    }}
                    className="rounded-lg border border-sky-400/35 bg-[#081433]/92 hover:border-[#FACC15] px-2 py-0.5 text-[10px] font-mono-tabular font-bold text-sky-200 hover:text-[#FACC15] flex items-center gap-1 cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3 text-[#FACC15]" />
                    [Y]
                  </button>
                )}

                {onAutoSortSlots && (
                  <button
                    type="button"
                    data-testid="auto-sort-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onAutoSortSlots(sortPreset);
                    }}
                    className={`rounded-lg border border-[#FACC15]/70 bg-[#FACC15] hover:bg-[#FDE047] font-mono-tabular font-black text-[#09132B] flex items-center gap-1 cursor-pointer shadow ${
                      phoneMode ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-0.5 text-[10px]'
                    }`}
                  >
                    <ArrowLeftRight className="w-2.5 h-2.5" />
                    {phoneMode ? 'SORT' : 'AUTO-SORT'}
                  </button>
                )}

                <button
                  type="button"
                  data-testid="inventory-btn"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setInventoryOpen((v) => !v);
                  }}
                  className={`rounded-lg border font-mono-tabular font-bold flex items-center gap-1 cursor-pointer ${
                    phoneMode ? 'px-2 py-0.5 text-[9px]' : 'px-2.5 py-0.5 text-[10px]'
                  } ${
                    inventoryOpen
                      ? 'bg-sky-400 border-sky-200 text-[#09132B]'
                      : 'bg-[#081433]/94 border-sky-400/45 text-sky-100 hover:border-[#FACC15]'
                  }`}
                >
                  <Backpack className="w-2.5 h-2.5" />
                  {phoneMode ? 'BAG' : 'INVENTORY [I]'}
                </button>

                {onDropActiveSlot && snapshot.activeSlot !== 0 && (
                  <button
                    type="button"
                    data-testid="drop-slot-btn"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onDropActiveSlot();
                    }}
                    className={`rounded-lg border border-red-400/45 bg-red-950/90 hover:border-red-300 font-mono-tabular font-bold text-red-200 cursor-pointer ${
                      phoneMode ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
                    }`}
                  >
                    DROP [{snapshot.activeSlot + 1}]
                  </button>
                )}
              </div>

              {/* Glowing Blue 3D Build Blueprint Icons Row (Matching Reference Image) */}
              {!snapshot.zeroBuildMode && (
                <div className="flex items-center justify-center self-center gap-2 sm:gap-3 pt-0.5" data-testid="build-blueprint-row">
                  <button
                    type="button"
                    data-testid="build-mode-toggle"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      pulseButton('toggleBuild');
                    }}
                    title="Toggle Build Mode [B]"
                    className={`flex flex-col items-center cursor-pointer transition-transform active:scale-95 ${
                      snapshot.buildMode ? 'scale-110' : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    <HammerWrenchIcon active={snapshot.buildMode} className={phoneMode ? 'w-5 h-5' : 'w-7 h-7'} />
                    <span className={`mt-0.5 rounded px-1 py-px text-[9px] font-mono-tabular font-black leading-none ${
                      snapshot.buildMode ? 'bg-sky-300 text-[#09132B]' : 'bg-[#081433]/80 text-white'
                    }`}>
                      B
                    </span>
                  </button>

                  {(
                    [
                      { id: 'wall', label: 'Z', key: 'setBuildWall' },
                      { id: 'floor', label: 'X', key: 'setBuildFloor' },
                      { id: 'stairs', label: 'F', key: 'setBuildStairs' },
                      { id: 'cone', label: 'G', key: 'setBuildCone' },
                    ] as const
                  ).map((piece) => {
                    const selected = snapshot.buildMode && snapshot.buildShape === piece.id;
                    return (
                      <button
                        key={piece.id}
                        type="button"
                        data-testid={`build-shape-${piece.id}`}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          e.currentTarget.blur();
                          pulseButton(piece.key);
                        }}
                        title={`Auto-build ${piece.id.toUpperCase()} [${piece.label}]`}
                        className={`flex flex-col items-center cursor-pointer transition-transform active:scale-95 ${
                          selected ? 'scale-115 -translate-y-0.5' : 'opacity-90 hover:opacity-100'
                        }`}
                      >
                        <BuildBlueprintIcon
                          shape={piece.id}
                          active={selected}
                          className={phoneMode ? 'w-6 h-6' : 'w-9 h-9'}
                        />
                        <span className={`mt-0.5 rounded px-1 py-px text-[9px] font-mono-tabular font-black leading-none ${
                          selected ? 'bg-sky-300 text-[#09132B]' : 'bg-[#081433]/80 text-sky-100'
                        }`}>
                          {piece.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Square Fortnite-Style Rarity-Gradient Weapon/Item Icon Tiles + Green Keycaps Underneath */}
              <div className={`flex items-end max-w-full overflow-x-auto pb-0.5 ${phoneMode ? 'gap-1' : 'gap-2'}`} data-testid="fortnite-hotbar">
                {snapshot.hotbar.map((item) => {
                  const isActive = snapshot.activeSlot === item.slot && !snapshot.buildMode;
                  const isSortSelected = sortMode && sortPick === item.slot;
                  const isEmpty = item.kind === 'empty';
                  const slotKey = (['slot1', 'slot2', 'slot3', 'slot4', 'slot5', 'slot6'] as const)[item.slot];
                  const tileCount =
                    item.kind === 'gun'
                      ? String((item.magAmmo ?? 0) + (item.reserveAmmo ?? 0))
                      : item.count !== undefined
                      ? String(item.count)
                      : '';
                  const tickKind = item.kind === 'gun' ? getAmmoTickKind(item.gunId) : 'none';
                  const tileSize = phoneMode ? 'w-11 h-11' : 'w-[62px] h-[62px] sm:w-[72px] sm:h-[72px]';
                  const keySize = phoneMode ? 'w-5 h-5 text-[10px]' : 'w-6 h-6 sm:w-7 sm:h-7 text-xs sm:text-sm';

                  return (
                    <div key={item.slot} className="flex flex-col items-center gap-1 shrink-0">
                      <button
                        type="button"
                        draggable={item.slot !== 0 && Boolean(onSwapSlots)}
                        onDragStart={() => {
                          if (item.slot !== 0) setDragSlot(item.slot);
                        }}
                        onDragOver={(e) => {
                          if (item.slot !== 0 && dragSlot !== null) e.preventDefault();
                        }}
                        onDrop={() => {
                          if (item.slot !== 0 && dragSlot !== null && dragSlot !== item.slot) {
                            onSwapSlots?.(dragSlot, item.slot);
                          }
                          setDragSlot(null);
                        }}
                        onDragEnd={() => setDragSlot(null)}
                        data-testid={`hotbar-slot-${item.slot}`}
                        aria-label={item.name}
                        title={item.name}
                        onClick={() => {
                          if (sortMode && item.slot !== 0 && onSwapSlots) {
                            if (sortPick === null) {
                              setSortPick(item.slot);
                            } else {
                              if (sortPick !== item.slot) onSwapSlots(sortPick, item.slot);
                              setSortPick(null);
                              setSortMode(false);
                            }
                            return;
                          }
                          if (onSelectSlot) onSelectSlot(item.slot);
                          else if (slotKey) pulseButton(slotKey);
                        }}
                        className={`relative rounded-[4px] overflow-hidden cursor-pointer transition-transform ${tileSize} ${
                          isActive || isSortSelected
                            ? '-translate-y-1.5 scale-[1.04] border-[3px] border-white shadow-[0_8px_20px_rgba(0,0,0,0.5)]'
                            : 'border border-white/25 hover:border-white/70 opacity-95'
                        }`}
                        style={{
                          background: isSortSelected
                            ? 'linear-gradient(145deg, #67E8F9 0%, #0891B2 100%)'
                            : getRarityTileGradient(item.rarity, isEmpty),
                        }}
                      >
                        {!isEmpty && (
                          <div className="absolute inset-0 p-1 flex items-center justify-center">
                            <HotbarItemIcon item={item} className="w-full h-full drop-shadow-[0_3px_5px_rgba(0,0,0,0.45)]" />
                          </div>
                        )}
                        {tileCount && !isEmpty && (
                          <div className="absolute bottom-0.5 right-1 flex items-center gap-0.5 text-white font-display font-black leading-none drop-shadow-[0_1.5px_2px_rgba(0,0,0,0.9)]">
                            <span className={phoneMode ? 'text-[11px]' : 'text-sm sm:text-base'}>{tileCount}</span>
                            {tickKind !== 'none' && !phoneMode && <AmmoTicksIcon kind={tickKind} />}
                          </div>
                        )}
                      </button>

                      {/* Translucent Green Numbered Keycap Badge matching reference image */}
                      <div
                        className={`rounded-[3px] border border-emerald-200/45 bg-emerald-950/35 flex items-center justify-center font-display font-black text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] ${keySize}`}
                      >
                        {item.slot + 1}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {!phoneMode && !outcome && (
          <div className="hidden sm:block text-center text-[10px] font-mono-tabular text-sky-100/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
            [WASD] Move · [Q] Fire · [C / RMB] Aim · [Shift] Sprint · [1-6] Hotbar · [E] Revive / Reboot / Chest · [B] Build · [Z] Wall · [X] Floor · [F] Stairs · [G] Cone · [V] Mat · [Y] Emote · [Esc / P] Menu
          </div>
        )}
      </div>

      {/* Live Online Match Menu (Simulation Never Pauses) */}
      {paused && !outcome && (
        <div
          className="absolute inset-0 z-40 pointer-events-auto flex items-start sm:items-center justify-center bg-black/65 p-3 sm:p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Match Menu"
        >
          <div className="animate-modal-enter w-full max-w-md my-auto rounded-xl border border-sky-400/35 bg-[#091638] p-5 text-center shadow-2xl">
            <h2 className="font-display text-3xl font-black italic text-white">MATCH MENU</h2>
            <p className="text-xs text-sky-200 mt-1">
              Live online match — gameplay keeps running in real time and never stops, even if you switch tabs.
            </p>
            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#09132B] font-display text-lg font-black py-2.5 cursor-pointer transition-colors"
              >
                CLOSE MENU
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

      {/* Post-Match Victory Royale / Eliminated Modal (or live killer spectating bar in Solo) */}
      {outcome && !outcome.won && snapshot.spectating?.active ? (
        <div
          className="absolute inset-x-0 bottom-3 z-40 pointer-events-none flex flex-col items-center gap-2 px-3"
          data-testid="killer-spectating-overlay"
        >
          <div className="pointer-events-auto rounded-xl border-2 border-red-400/80 bg-[#091638]/92 px-4 py-3 shadow-2xl w-full max-w-lg flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[10px] font-mono-tabular uppercase tracking-widest text-red-300 font-bold">
                ELIMINATED · SPECTATING {snapshot.spectating.callsign}
              </div>
              <div className="text-xs font-mono-tabular text-sky-200 mt-0.5">
                HP {snapshot.spectating.hp} · Shield {snapshot.spectating.shield} · {outcome.killsEarned} Your Elims · +{outcome.xpEarned} XP
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRestartMatch}
                className="rounded-lg bg-[#FACC15] hover:bg-[#FDE047] text-[#09132B] px-3.5 py-2 font-display text-lg font-black italic cursor-pointer"
              >
                READY UP!
              </button>
              <button
                type="button"
                onClick={onExitToTitle}
                className="rounded-lg border border-sky-400/40 bg-[#10265E] text-sky-100 hover:text-white px-3 py-2 text-xs font-bold cursor-pointer"
              >
                Lobby
              </button>
            </div>
          </div>
        </div>
      ) : outcome && (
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

      {/* Solid-Backed Inventory & Sort Modal ([I] / [Tab] / Button) */}
      {inventoryOpen && !paused && !outcome && (
        <div
          className="absolute inset-0 z-40 pointer-events-auto flex items-start sm:items-center justify-center bg-[#030A1C]/78 p-3 sm:p-4 overflow-y-auto overscroll-contain touch-pan-y"
          role="dialog"
          aria-modal="true"
          aria-label="Inventory and Sort"
          onClick={() => setInventoryOpen(false)}
        >
          <div
            data-testid="inventory-panel"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[94vh] overflow-y-auto my-auto rounded-2xl border border-sky-400/45 bg-[#081433] p-4 sm:p-5 shadow-2xl text-white"
          >
            <div className="flex items-center justify-between gap-3 border-b border-sky-400/20 pb-3">
              <div className="flex items-center gap-2">
                <Backpack className="w-5 h-5 text-[#FACC15]" />
                <h2 className="font-display text-2xl font-black italic tracking-wide uppercase">
                  Inventory & Sort
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close inventory"
                onClick={() => setInventoryOpen(false)}
                className="rounded-lg border border-sky-400/35 bg-[#0E1E46] hover:border-[#FACC15] p-1.5 text-sky-200 hover:text-white cursor-pointer touch-manipulation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-sky-300 mr-1">
                  Order:
                </span>
                {([
                  { id: 'shotgun_first', label: 'Shotgun First' },
                  { id: 'ar_first', label: 'AR First' },
                  { id: 'rarity', label: 'By Rarity' },
                ] as const).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSortPreset(opt.id)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold cursor-pointer transition-colors touch-manipulation ${
                      sortPreset === opt.id
                        ? 'bg-sky-400 border-sky-200 text-[#09132B]'
                        : 'bg-[#0E1E46] border-sky-400/30 text-sky-200 hover:border-sky-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {onAutoSortSlots && (
                <button
                  type="button"
                  data-testid="inventory-sort-now-btn"
                  onClick={() => onAutoSortSlots(sortPreset)}
                  className="rounded-lg bg-[#FACC15] hover:bg-[#FDE047] px-3.5 py-1.5 text-xs font-mono-tabular font-black text-[#09132B] flex items-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  SORT NOW
                </button>
              )}
            </div>

            <p className="mt-2 text-[11px] text-sky-300/90">
              {sortPick !== null
                ? `Selected slot [${sortPick + 1}] — tap another slot to swap.`
                : 'Drag slots, use ◀ ▶ arrows, or tap two slots to swap.'}
            </p>

            <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {snapshot.hotbar.map((item) => {
                const rarityStyle = RARITY_COLORS[item.rarity];
                const isPickaxe = item.slot === 0;
                const isEmpty = item.kind === 'empty';
                const isSelectedForSwap = sortPick === item.slot;
                const qtyText =
                  item.kind === 'gun'
                    ? `${item.magAmmo ?? 0} / ${item.reserveAmmo ?? 0}`
                    : item.count !== undefined
                    ? `x${item.count}`
                    : isPickaxe
                    ? 'LOCKED'
                    : '';
                return (
                  <div
                    key={item.slot}
                    data-testid={`inventory-slot-${item.slot}`}
                    draggable={!isPickaxe && Boolean(onSwapSlots)}
                    onClick={() => {
                      if (isPickaxe || !onSwapSlots) return;
                      if (sortPick === null) {
                        setSortPick(item.slot);
                      } else {
                        if (sortPick !== item.slot) {
                          onSwapSlots(sortPick, item.slot);
                        }
                        setSortPick(null);
                      }
                    }}
                    onDragStart={() => {
                      if (!isPickaxe) setDragSlot(item.slot);
                    }}
                    onDragOver={(e) => {
                      if (!isPickaxe && dragSlot !== null) e.preventDefault();
                    }}
                    onDrop={() => {
                      if (!isPickaxe && dragSlot !== null && dragSlot !== item.slot) {
                        onSwapSlots?.(dragSlot, item.slot);
                      }
                      setDragSlot(null);
                    }}
                    onDragEnd={() => setDragSlot(null)}
                    className={`rounded-xl border p-2.5 flex flex-col justify-between gap-2 min-h-[104px] touch-manipulation transition-colors ${
                      !isPickaxe && onSwapSlots ? 'cursor-pointer' : ''
                    } ${isSelectedForSwap ? 'ring-2 ring-[#FACC15]' : ''}`}
                    style={{
                      borderColor: isSelectedForSwap
                        ? '#FACC15'
                        : isEmpty
                        ? 'rgba(56,189,248,0.22)'
                        : rarityStyle.hex,
                      backgroundColor: isEmpty ? '#061029' : '#0E1E46',
                    }}
                  >
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-mono-tabular text-sky-300">
                        <span className="font-bold">[{item.slot + 1}]</span>
                        <span className="uppercase font-bold" style={{ color: isEmpty ? '#64748B' : rarityStyle.hex }}>
                          {isSelectedForSwap ? 'SWAP?' : isEmpty ? 'EMPTY' : rarityStyle.name}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-extrabold uppercase truncate text-white">
                        {item.name}
                      </div>
                      {qtyText && (
                        <div className="mt-0.5 text-[11px] font-mono-tabular text-sky-200">
                          {qtyText}
                        </div>
                      )}
                    </div>

                    {!isPickaxe && (
                      <div className="flex items-center justify-between gap-1 pt-1 border-t border-white/10">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={item.slot <= 1}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSortPick(null);
                              onMoveSlot?.(item.slot, -1);
                            }}
                            aria-label={`Move slot ${item.slot + 1} left`}
                            className="rounded border border-sky-400/30 bg-[#081433] hover:border-[#FACC15] disabled:opacity-35 px-1.5 py-0.5 text-[10px] font-bold cursor-pointer disabled:cursor-default touch-manipulation"
                          >
                            ◀
                          </button>
                          <button
                            type="button"
                            disabled={item.slot >= 5}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSortPick(null);
                              onMoveSlot?.(item.slot, 1);
                            }}
                            aria-label={`Move slot ${item.slot + 1} right`}
                            className="rounded border border-sky-400/30 bg-[#081433] hover:border-[#FACC15] disabled:opacity-35 px-1.5 py-0.5 text-[10px] font-bold cursor-pointer disabled:cursor-default touch-manipulation"
                          >
                            ▶
                          </button>
                        </div>
                        {!isEmpty && (onDropSlot || onDropActiveSlot) && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSortPick(null);
                              if (onDropSlot) onDropSlot(item.slot);
                              else if (item.slot === snapshot.activeSlot) onDropActiveSlot?.();
                            }}
                            className="rounded border border-red-400/45 bg-red-950/85 hover:border-red-300 px-1.5 py-0.5 text-[10px] font-bold text-red-200 flex items-center gap-1 cursor-pointer touch-manipulation"
                          >
                            <Trash2 className="w-3 h-3" />
                            DROP
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-4 gap-2 border-t border-sky-400/20 pt-3 text-center">
              <div className="rounded-lg bg-[#061029] border border-sky-400/20 py-1.5">
                <div className="text-[10px] text-amber-300 font-bold">WOOD</div>
                <div className="text-sm font-mono-tabular font-black">{snapshot.materials.wood}/{MAX_MATERIAL_PER_TYPE}</div>
              </div>
              <div className="rounded-lg bg-[#061029] border border-sky-400/20 py-1.5">
                <div className="text-[10px] text-orange-300 font-bold">BRICK</div>
                <div className="text-sm font-mono-tabular font-black">{snapshot.materials.brick}/{MAX_MATERIAL_PER_TYPE}</div>
              </div>
              <div className="rounded-lg bg-[#061029] border border-sky-400/20 py-1.5">
                <div className="text-[10px] text-slate-300 font-bold">METAL</div>
                <div className="text-sm font-mono-tabular font-black">{snapshot.materials.metal}/{MAX_MATERIAL_PER_TYPE}</div>
              </div>
              <div className="rounded-lg bg-[#061029] border border-sky-400/20 py-1.5">
                <div className="text-[10px] text-[#FACC15] font-bold">AMMO</div>
                <div className="text-sm font-mono-tabular font-black">{snapshot.slot1.reserveAmmo}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
