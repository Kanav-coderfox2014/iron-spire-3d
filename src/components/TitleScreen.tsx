import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Crown,
  Gift,
  MapPin,
  MessageSquare,
  Music,
  Plus,
  Search,
  Settings,
  Swords,
  Users,
  X,
} from 'lucide-react';
import {
  DAILY_QUESTS,
  EMOTES,
  ISLAND_POIS,
  getMonthlyBattlePassSeason,
  getSkinDef,
} from '../game/catalog';
import { calculateLevelFromXp, getBattlePassClaimKey } from '../game/rules';
import {
  ChatChannel,
  ChatMessage,
  CombatSnapshot,
  GiftBundle,
  LobbyPlayMode,
  PartyState,
  PlayerProfile,
  TeamMode,
} from '../game/types';
import { ChatPanel } from './ChatPanel';
import { FighterAvatar } from './FighterAvatar';
import { LockerShopTab } from './RigWorkshopModal';

export interface OnlinePlayerEntry {
  playerId: string;
  basePlayerId?: string;
  friendCode: string;
  callsign: string;
  accountLevel: number;
  loadout: PlayerProfile['loadout'];
  online: boolean;
  inMatch: boolean;
}

export interface IncomingInvite {
  kind?: 'duel' | 'party';
  partyId?: string;
  teamMode?: TeamMode;
  fromPlayerId: string;
  fromCallsign: string;
  fromLevel: number;
  fromLoadout: PlayerProfile['loadout'];
}

interface TitleScreenProps {
  profile: PlayerProfile;
  lobbyMode: LobbyPlayMode;
  teamMode: TeamMode;
  fill: boolean;
  party: PartyState | null;
  selectedIslandSeed: number;
  selectedBotCount: number;
  matchSnapshot: CombatSnapshot | null;
  onlinePlayers: OnlinePlayerEntry[];
  onlineConnected: boolean;
  incomingInvite: IncomingInvite | null;
  incomingGifts: GiftBundle[];
  onSelectMode: (mode: LobbyPlayMode) => void;
  onSelectTeamMode: (tm: TeamMode) => void;
  onToggleFill: () => void;
  onSelectIslandSeed: (seed: number) => void;
  onSelectBotCount: (count: number) => void;
  onStartMatch: () => void;
  onOpenWorkshop: (tab?: LockerShopTab, giftFriendId?: string) => void;
  onOpenBattlePass: () => void;
  onOpenFriends: () => void;
  onOpenSettings: () => void;
  onChallengeFriend: (friendPlayerId: string) => void;
  onInviteToParty: (friendPlayerId: string) => void;
  onTogglePartyReady: () => void;
  onLeaveParty: () => void;
  onRespondInvite: (accepted: boolean) => void;
  onClaimGifts: () => void;
  onTriggerEmote: () => void;
  onResetTutorial: () => void;
  chatMessages: ChatMessage[];
  unreadChatCount: number;
  wsPlayerId: string;
  onSendChat: (channel: ChatChannel, text: string) => void;
  onClearUnreadChat: () => void;
}

const DISCOVER_MODES: Array<{
  id: LobbyPlayMode;
  titleLine1: string;
  titleLine2: string;
  label: string;
  subtitle: string;
  badge: string;
  accent: string;
}> = [
  {
    id: 'battle_royale',
    titleLine1: 'BATTLE',
    titleLine2: 'ROYALE',
    label: 'Build',
    subtitle: 'Emerald Island · Battle Bus drop, loot guns & build cover',
    badge: 'Up to 100 Players · Emerald Island',
    accent: 'from-[#1D4ED8] to-[#0E245E]',
  },
  {
    id: 'zero_build',
    titleLine1: 'ZERO',
    titleLine2: 'BUILD',
    label: 'Zero Build',
    subtitle: 'Sunburst Mesa · Desert dunes, oasis lagoon & pure gunplay',
    badge: 'Up to 100 Players · Sunburst Mesa',
    accent: 'from-[#B45309] to-[#451A03]',
  },
  {
    id: 'reload',
    titleLine1: 'RELOAD',
    titleLine2: 'ROYALE',
    label: 'Reload',
    subtitle: 'Neon Slurp District · Cyber twilight skyline & 2 Reboots',
    badge: 'Up to 100 Players · Neon District',
    accent: 'from-[#7E22CE] to-[#1E1B4B]',
  },
  {
    id: 'tutorial',
    titleLine1: 'TRAINING',
    titleLine2: 'ISLAND',
    label: 'Training',
    subtitle: 'Practice Pickaxe harvesting, Gun looting, Building & Healing',
    badge: 'Guided Drills',
    accent: 'from-[#047857] to-[#062C22]',
  },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  lobbyMode,
  teamMode,
  fill,
  party,
  selectedIslandSeed,
  selectedBotCount,
  onlinePlayers,
  onlineConnected,
  incomingInvite,
  incomingGifts,
  onSelectMode,
  onSelectTeamMode,
  onToggleFill,
  onSelectIslandSeed,
  onSelectBotCount,
  onStartMatch,
  onOpenWorkshop,
  onOpenBattlePass,
  onOpenFriends,
  onOpenSettings,
  onChallengeFriend,
  onInviteToParty,
  onTogglePartyReady,
  onLeaveParty,
  onRespondInvite,
  onClaimGifts,
  onTriggerEmote,
  chatMessages,
  unreadChatCount,
  wsPlayerId,
  onSendChat,
  onClearUnreadChat,
}) => {
  const [navTab, setNavTab] = useState<'play' | 'quests'>('play');
  const [modeDrawerOpen, setModeDrawerOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const { level, xpIntoLevel, xpNeededForNext, progressPct } = useMemo(
    () => calculateLevelFromXp(profile.xp),
    [profile.xp],
  );
  const xpPct = progressPct ?? Math.round((xpIntoLevel / Math.max(1, xpNeededForNext)) * 100);
  const activeSkin = getSkinDef(profile.loadout.skinId);
  const activeEmote = EMOTES.find((e) => e.id === profile.loadout.emoteId) ?? EMOTES[0];
  const activeModeMeta = DISCOVER_MODES.find((m) => m.id === lobbyMode) ?? DISCOVER_MODES[0];
  const activePoi = ISLAND_POIS[Math.max(0, (selectedIslandSeed - 1) % ISLAND_POIS.length)];

  const currentSeason = useMemo(() => getMonthlyBattlePassSeason(), []);
  const claimedKeys = profile.claimedPassKeys ?? [];
  const claimablePassCount = currentSeason.tiers.filter(
    (t) =>
      level >= t.requiredLevel &&
      !claimedKeys.includes(getBattlePassClaimKey(currentSeason.seasonId, t.tier)),
  ).length;

  const otherOnlinePlayers = onlinePlayers.filter(
    (op) => op.playerId !== wsPlayerId && op.basePlayerId !== profile.playerId,
  );
  const onlineSquadFriends = profile.friends.filter((f) =>
    onlinePlayers.some((op) => op.playerId === f.playerId || op.basePlayerId === f.playerId),
  );
  const partyTeammates = (party?.members ?? []).filter((m) => m.playerId !== wsPlayerId);

  const modeSummaryLabel =
    lobbyMode === 'tutorial'
      ? 'Guided Drills'
      : `${activeModeMeta.label}, ${teamMode.charAt(0).toUpperCase() + teamMode.slice(1)}${
          teamMode !== 'solo' ? `, ${fill ? 'Fill' : 'No Fill'}` : ''
        }`;

  return (
    <div className="fixed inset-0 z-20 pointer-events-auto lg:pointer-events-none flex flex-col justify-between p-3 sm:p-5 select-none overflow-y-auto overscroll-contain touch-pan-y">
      {/* Top Floating Fortnite Navigation Bar (matching cosmic lobby reference) */}
      <header className="pointer-events-auto flex items-center justify-between gap-2 w-full">
        <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar py-0.5">
          <button
            type="button"
            onClick={() => onOpenWorkshop('outfits')}
            className="hidden sm:flex items-center justify-center w-8 h-8 rounded-full text-white/85 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
            aria-label="Search Locker"
            title="Search Locker"
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setNavTab('play')}
            className={`rounded-md px-3 py-1 font-display text-sm sm:text-base font-black italic uppercase tracking-wider cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              navTab === 'play'
                ? 'bg-[#F3E8FF] text-[#1A0926] shadow-md'
                : 'text-white/90 hover:text-white hover:bg-white/10'
            }`}
          >
            PLAY
          </button>
          <button
            type="button"
            data-testid="nav-locker-btn"
            onClick={() => onOpenWorkshop('outfits')}
            className="rounded-md px-2.5 sm:px-3 py-1 font-display text-sm sm:text-base font-black italic uppercase tracking-wider text-white/90 hover:text-white hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
          >
            LOCKER
          </button>
          <button
            type="button"
            data-testid="nav-passes-btn"
            onClick={onOpenBattlePass}
            className="relative rounded-md px-2.5 sm:px-3 py-1 font-display text-sm sm:text-base font-black italic uppercase tracking-wider text-white/90 hover:text-white hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1"
          >
            PASSES
            {claimablePassCount > 0 && (
              <span className="inline-block w-2 h-2 rounded-full bg-[#FACC15] -mt-2" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onOpenWorkshop('shop')}
            className="rounded-md px-2.5 sm:px-3 py-1 font-display text-sm sm:text-base font-black italic uppercase tracking-wider text-white/90 hover:text-white hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
          >
            SHOP
          </button>
          <button
            type="button"
            onClick={() => setNavTab(navTab === 'quests' ? 'play' : 'quests')}
            className={`rounded-md px-2.5 sm:px-3 py-1 font-display text-sm sm:text-base font-black italic uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
              navTab === 'quests'
                ? 'bg-[#38BDF8] text-[#09132B]'
                : 'text-white/90 hover:text-white hover:bg-white/10'
            }`}
          >
            QUESTS
          </button>
          <button
            type="button"
            onClick={onOpenFriends}
            className="rounded-md px-2.5 sm:px-3 py-1 font-display text-sm sm:text-base font-black italic uppercase tracking-wider text-white/90 hover:text-white hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
          >
            SQUAD
          </button>
          <button
            type="button"
            data-testid="lobby-chat-toggle"
            onClick={() => {
              setChatOpen((v) => {
                const next = !v;
                if (next) onClearUnreadChat();
                return next;
              });
            }}
            className={`relative rounded-md px-2.5 sm:px-3 py-1 font-display text-sm sm:text-base font-black italic uppercase tracking-wider cursor-pointer whitespace-nowrap shrink-0 ${
              chatOpen ? 'bg-[#F3E8FF] text-[#1A0926]' : 'text-white/90 hover:text-white hover:bg-white/10'
            }`}
          >
            CHAT
            {!chatOpen && unreadChatCount > 0 && (
              <span className="ml-1 inline-flex items-center justify-center rounded-full bg-[#FACC15] text-[#09132B] px-1.5 font-mono-tabular text-[10px] font-black">
                {unreadChatCount}
              </span>
            )}
          </button>
        </div>

        {/* Right V-Bucks, Gold, Crowns, Settings & Avatar */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {incomingGifts.length > 0 && (
            <button
              type="button"
              onClick={onClaimGifts}
              className="rounded-lg border border-[#FACC15] bg-[#1B1707]/90 px-2.5 py-1 font-mono-tabular text-xs font-bold text-[#FACC15] flex items-center gap-1 cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              {incomingGifts.length}
            </button>
          )}

          <div className="hidden md:flex items-center gap-2.5 text-white font-mono-tabular text-sm font-bold drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
            <span className="flex items-center gap-1" title="V-Bucks">
              <span className="w-4 h-4 rounded-full bg-white/90 text-[#1A0926] text-[10px] font-display font-black flex items-center justify-center">
                V
              </span>
              {profile.vbucks.toLocaleString()}
            </span>
            <span className="opacity-40">·</span>
            <span className="flex items-center gap-1 text-[#FACC15]" title="Gold Bars">
              {profile.goldBars.toLocaleString()}G
            </span>
            <span className="opacity-40">·</span>
            <span className="flex items-center gap-1" title="Victory Crowns">
              <Crown className="w-3.5 h-3.5 text-[#FACC15]" />
              {profile.victoryCrowns}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-full p-2 text-white/90 hover:text-white hover:bg-white/15 cursor-pointer"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onOpenWorkshop('outfits')}
            className="relative cursor-pointer shrink-0 rounded-full ring-2 ring-emerald-400/80 overflow-hidden"
            title={`${profile.callsign} · Open Locker`}
          >
            <FighterAvatar loadout={profile.loadout} size={32} className="rounded-full border-0" />
          </button>
        </div>
      </header>

      {/* Incoming Friend / Party Invite Banner */}
      {incomingInvite && (
        <div className="pointer-events-auto self-center w-full max-w-md rounded-2xl border-2 border-[#FACC15] bg-[#1D0B2B]/95 px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FighterAvatar loadout={incomingInvite.fromLoadout} size={40} />
            <div className="min-w-0">
              <div className="font-display text-lg font-bold text-white truncate">
                {incomingInvite.kind === 'party'
                  ? `${incomingInvite.fromCallsign} invites you to ${(incomingInvite.teamMode ?? 'duo').toUpperCase()}!`
                  : `${incomingInvite.fromCallsign} invites you to a 1v1!`}
              </div>
              <div className="text-[11px] font-mono-tabular text-amber-300">
                LVL {incomingInvite.fromLevel}
              </div>
            </div>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onRespondInvite(true)}
              className="rounded-lg bg-[#FACC15] text-[#1A0926] px-3 py-1.5 font-display text-sm font-black uppercase cursor-pointer"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => onRespondInvite(false)}
              className="rounded-lg border border-white/25 text-white/80 px-2.5 py-1.5 text-xs cursor-pointer"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Center Pedestal Callsign Tag & Flanking Party '+' Pedestal Buttons */}
      <div className="hidden lg:flex items-start justify-center pointer-events-none flex-1 relative min-h-[240px]">
        {/* Local Hero Overhead Tag */}
        <div className="absolute top-[11%] left-1/2 -translate-x-1/2 flex items-center gap-2 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
          <span className="inline-flex items-center gap-1 rounded bg-[#DC2626] px-1.5 py-0.5 font-mono-tabular text-[11px] font-black text-white shadow">
            {level}
          </span>
          <span className="font-display text-lg font-black uppercase tracking-wide text-white">
            {profile.callsign}
          </span>
        </div>

        {/* Left Party '+' Slot */}
        <button
          type="button"
          onClick={onOpenFriends}
          title="Invite a Friend to Party"
          className="pointer-events-auto absolute left-[28%] top-[54%] -translate-x-1/2 w-10 h-10 rounded-full bg-[#1C0D2C]/85 border border-white/30 hover:border-[#FACC15] hover:scale-110 text-white flex items-center justify-center shadow-lg transition-transform cursor-pointer"
        >
          <Plus className="w-5 h-5" />
        </button>

        {/* Right Party Slot (shows joined friend tag or '+' button) */}
        {partyTeammates.length > 0 ? (
          <div className="absolute left-[72%] top-[22%] -translate-x-1/2 flex items-center gap-1.5 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
            <span className="rounded bg-[#EAB308] px-1.5 py-0.5 font-mono-tabular text-[10px] font-black text-[#1A0926]">
              {partyTeammates[0].accountLevel}
            </span>
            <span className="font-display text-base font-black text-white">
              {partyTeammates[0].callsign}
            </span>
            <span className={`text-[10px] font-mono-tabular font-bold ${partyTeammates[0].ready ? 'text-emerald-300' : 'text-amber-300'}`}>
              {partyTeammates[0].ready ? 'READY' : 'WAIT'}
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              if (otherOnlinePlayers.length > 0) {
                onInviteToParty(otherOnlinePlayers[0].playerId);
              } else {
                onOpenFriends();
              }
            }}
            title={otherOnlinePlayers.length > 0 ? `Invite ${otherOnlinePlayers[0].callsign}` : 'Open Squad'}
            className="pointer-events-auto absolute left-[72%] top-[54%] -translate-x-1/2 w-10 h-10 rounded-full bg-[#1C0D2C]/85 border border-white/30 hover:border-[#FACC15] hover:scale-110 text-white flex items-center justify-center shadow-lg transition-transform cursor-pointer"
          >
            <Plus className="w-5 h-5" />
          </button>
        )}

        {/* Top-Right Stylized Season Level Badge (matching Image 1's ring badge) */}
        <div className="absolute top-3 right-1 flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-3">
            <div className="text-right leading-none">
              <div className="font-display text-lg font-black italic uppercase tracking-wider text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
                SEASON LEVEL
              </div>
              <div className="text-[10px] font-mono-tabular text-violet-200/90 mt-0.5">
                {onlineConnected ? `${onlinePlayers.length} Online` : 'Island Ready'} · {activePoi.name}
              </div>
            </div>
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-[#38BDF8] via-[#4F46E5] to-[#9333EA] p-[3px] shadow-[0_0_24px_rgba(124,58,237,0.85)]">
              <div className="w-full h-full rounded-full bg-[#160A36] flex items-center justify-center font-display text-3xl font-black italic text-white">
                {level}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 rounded bg-gradient-to-r from-[#2563EB] to-[#7C3AED] px-3 py-1 -skew-x-12 shadow-lg">
            <span className="skew-x-12 font-display text-xs font-black italic uppercase tracking-wider text-white">
              WINS {profile.wins} · ELIMS {profile.elims}
            </span>
          </div>
        </div>
      </div>

      {/* Main Lower Row: Left Purple Battle Royale Card + Bottom-Right Quick Chips */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mt-auto w-full">
        {/* Left Floating Deep-Plum Card (Image 1 Signature Card) */}
        <div className="pointer-events-auto w-full lg:w-[290px] space-y-2.5">
          {navTab === 'quests' ? (
            <div className="rounded-2xl border border-white/20 bg-[#260D38]/92 p-4 shadow-2xl space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-black italic uppercase text-white">
                  Daily Quests
                </h2>
                <button
                  type="button"
                  onClick={() => setNavTab('play')}
                  className="text-xs font-bold text-violet-200 hover:text-white cursor-pointer"
                >
                  Done
                </button>
              </div>
              {DAILY_QUESTS.map((q) => {
                const val =
                  q.id === 'q_chests'
                    ? profile.dailyProgress.chests
                    : q.id === 'q_harvest'
                    ? profile.dailyProgress.harvest
                    : profile.dailyProgress.elims;
                const pct = Math.min(100, Math.round((val / q.target) * 100));
                const done = val >= q.target;
                return (
                  <div key={q.id} className="rounded-xl bg-white/8 p-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-white font-semibold">
                      <span className="truncate">{q.title}</span>
                      <span className="font-mono-tabular text-[#FACC15] shrink-0">{q.reward}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-black/40 overflow-hidden">
                      <div
                        className={`h-full ${done ? 'bg-emerald-400' : 'bg-[#38BDF8]'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="relative rounded-2xl border border-white/15 bg-[#2A0E3D]/90 p-4 shadow-[0_18px_48px_rgba(0,0,0,0.55)] space-y-3">
              {/* Huge Bold Stacked Title */}
              <div className="text-center pt-1 pb-0.5 leading-[0.9]">
                <div className="font-display text-4xl sm:text-5xl font-black uppercase tracking-tight text-white drop-shadow-[0_3px_8px_rgba(0,0,0,0.55)]">
                  {activeModeMeta.titleLine1}
                </div>
                <div className="font-display text-4xl sm:text-5xl font-black uppercase tracking-tight text-white drop-shadow-[0_3px_8px_rgba(0,0,0,0.55)]">
                  {activeModeMeta.titleLine2}
                </div>
              </div>

              {/* Mode / Team / Fill Summary Button (opens clean Mode Picker Popover) */}
              <button
                type="button"
                data-testid="mode-picker-toggle"
                onClick={() => setModeDrawerOpen((o) => !o)}
                className="w-full rounded-xl bg-white/15 hover:bg-white/25 border border-white/15 px-3.5 py-2.5 text-sm font-bold text-white flex items-center justify-between gap-2 cursor-pointer transition-colors"
              >
                <span className="truncate flex items-center gap-2">
                  <span className="opacity-80">≡</span>
                  {modeSummaryLabel}
                </span>
                <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${modeDrawerOpen ? 'rotate-180' : ''}`} />
              </button>

              {/* Inline Team Size Row (Quick 1-tap access without opening drawer) */}
              {lobbyMode !== 'tutorial' && (
                <div className="flex items-center justify-between gap-1">
                  {(['solo', 'duo', 'trio', 'squad'] as const).map((tm) => (
                    <button
                      key={tm}
                      type="button"
                      data-testid={`team-mode-${tm}`}
                      onClick={() => onSelectTeamMode(tm)}
                      className={`flex-1 rounded-lg py-1.5 text-[10px] font-mono-tabular font-black uppercase cursor-pointer transition-colors ${
                        teamMode === tm
                          ? 'bg-white text-[#1D0A2B]'
                          : 'bg-white/10 text-violet-100 hover:bg-white/20'
                      }`}
                    >
                      {tm}
                    </button>
                  ))}
                  {teamMode !== 'solo' && (
                    <button
                      type="button"
                      data-testid="team-fill-toggle"
                      onClick={onToggleFill}
                      className={`rounded-lg px-2 py-1.5 text-[10px] font-mono-tabular font-black uppercase cursor-pointer shrink-0 ${
                        fill
                          ? 'bg-emerald-400 text-[#052E16]'
                          : 'bg-white/10 text-white/75'
                      }`}
                    >
                      {fill ? 'FILL' : 'NO'}
                    </button>
                  )}
                </div>
              )}

              {/* Golden-Lilac Accent Secondary Button (analogous to Equip A Sprite) */}
              <button
                type="button"
                onClick={() => onOpenWorkshop('outfits')}
                className="w-full rounded-xl bg-gradient-to-r from-[#FFF5CC] via-[#FDE68A] to-[#F5D0FE] hover:brightness-105 text-[#1A0926] py-2.5 px-3 font-display text-base font-black uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer shadow"
              >
                <span className="truncate">{activeSkin.name} · Locker</span>
              </button>

              {/* Primary Fortnite Yellow PLAY! / READY UP Button */}
              {party && party.members.length >= 2 && lobbyMode !== 'tutorial' ? (() => {
                const me = party.members.find((m) => m.playerId === wsPlayerId);
                const myReady = Boolean(me?.ready);
                const readyCount = party.members.filter((m) => m.ready).length;
                return (
                  <button
                    type="button"
                    data-testid="party-ready-btn"
                    onClick={onTogglePartyReady}
                    className={`w-full rounded-xl py-3 font-display text-2xl font-black uppercase tracking-wider shadow-lg flex items-center justify-center gap-2 cursor-pointer transition-transform active:scale-[0.98] ${
                      myReady
                        ? 'bg-emerald-400 text-[#052E16]'
                        : 'bg-[#FACC15] hover:bg-[#FDE047] text-[#1A0926]'
                    }`}
                  >
                    <CheckCircle2 className="w-5 h-5" />
                    {myReady ? `READY (${readyCount}/${party.members.length})` : `READY UP (${readyCount}/${party.members.length})`}
                  </button>
                );
              })() : (
                <button
                  type="button"
                  data-testid="play-match-btn"
                  onClick={onStartMatch}
                  className="w-full rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#1A0926] py-3 font-display text-2xl font-black uppercase tracking-wider shadow-[0_8px_24px_rgba(250,204,21,0.45)] cursor-pointer transition-transform active:scale-[0.98]"
                >
                  PLAY!
                </button>
              )}

              {/* Active Party Strip or Online Quick Invite */}
              {party && party.members.length > 0 && (
                <div className="pt-2 border-t border-white/15 space-y-1.5" data-testid="party-panel">
                  <div className="flex items-center justify-between text-[10px] font-mono-tabular text-violet-200 uppercase">
                    <span className="font-bold flex items-center gap-1">
                      <Users className="w-3 h-3 text-[#FACC15]" />
                      Party {party.members.length}/4 · {party.teamMode}
                    </span>
                    <button
                      type="button"
                      onClick={onLeaveParty}
                      className="text-rose-300 hover:text-rose-200 font-bold cursor-pointer"
                    >
                      Leave
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {party.members.map((pm) => (
                      <span
                        key={pm.playerId}
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          pm.ready ? 'bg-emerald-500/30 text-emerald-200' : 'bg-white/10 text-white'
                        }`}
                      >
                        {pm.isLeader ? '★ ' : ''}{pm.callsign}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {otherOnlinePlayers.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {otherOnlinePlayers.slice(0, 3).map((op) => (
                    <button
                      key={op.playerId}
                      type="button"
                      onClick={() => onInviteToParty(op.playerId)}
                      className="rounded-lg bg-white/12 hover:bg-white/25 px-2 py-1 text-[10px] font-mono-tabular font-bold text-white cursor-pointer"
                    >
                      + Invite {op.callsign}
                    </button>
                  ))}
                </div>
              )}

              {/* Expandable Mode, POI & Bot Count Drawer */}
              {modeDrawerOpen && (
                <div className="lg:absolute lg:left-[calc(100%+12px)] lg:bottom-0 lg:w-[340px] rounded-2xl border border-white/20 bg-[#210A30]/95 p-3.5 shadow-2xl space-y-3 z-30">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-sm font-black italic uppercase tracking-wider text-[#FACC15]">
                      Select Island &amp; Mode
                    </span>
                    <button
                      type="button"
                      onClick={() => setModeDrawerOpen(false)}
                      className="text-white/70 hover:text-white cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {DISCOVER_MODES.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMode(m.id)}
                        className={`rounded-xl border p-2 text-left cursor-pointer bg-gradient-to-br ${m.accent} ${
                          lobbyMode === m.id ? 'border-[#FACC15] ring-1 ring-[#FACC15]' : 'border-white/15 opacity-85 hover:opacity-100'
                        }`}
                      >
                        <div className="font-display text-sm font-black italic uppercase text-white leading-tight">
                          {m.titleLine1} {m.titleLine2}
                        </div>
                        <div className="text-[9px] font-mono-tabular text-sky-100/90 mt-0.5 truncate">
                          {m.badge}
                        </div>
                      </button>
                    ))}
                  </div>

                  {lobbyMode !== 'tutorial' && (
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/15">
                      <div>
                        <label className="text-[9px] font-mono-tabular uppercase text-violet-200 flex items-center gap-1 mb-1">
                          <MapPin className="w-3 h-3 text-[#FACC15]" />
                          Drop POI
                        </label>
                        <select
                          value={selectedIslandSeed}
                          onChange={(e) => onSelectIslandSeed(Number(e.target.value))}
                          className="w-full rounded-lg border border-white/20 bg-[#12051B] px-2 py-1 text-xs font-semibold text-white"
                        >
                          {ISLAND_POIS.map((poi, idx) => (
                            <option key={poi.id} value={idx + 1}>
                              {poi.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[9px] font-mono-tabular uppercase text-violet-200 flex items-center gap-1 mb-1">
                          <Swords className="w-3 h-3 text-sky-300" />
                          Players
                        </label>
                        <select
                          value={selectedBotCount}
                          onChange={(e) => onSelectBotCount(Number(e.target.value))}
                          className="w-full rounded-lg border border-white/20 bg-[#12051B] px-2 py-1 text-xs font-semibold text-white"
                        >
                          <option value={99}>100 Players</option>
                          <option value={49}>50 Players</option>
                          <option value={19}>20 Players</option>
                          <option value={7}>8 Players</option>
                        </select>
                      </div>
                    </div>
                  )}

                  {onlineSquadFriends.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onChallengeFriend(onlineSquadFriends[0].playerId)}
                      className="w-full rounded-lg bg-[#2563EB] hover:bg-[#3B82F6] py-1.5 text-xs font-bold uppercase text-white cursor-pointer"
                    >
                      Challenge {onlineSquadFriends[0].callsign} (1v1)
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom-Right Quick Action Chips (Image 1 Layout) */}
        <div className="pointer-events-auto flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            {/* Level Progress Square */}
            <button
              type="button"
              onClick={onOpenBattlePass}
              title={`Level ${level} · ${xpPct}% to next level`}
              className="w-14 h-14 rounded-2xl border border-white/25 bg-[#1B0B2A]/80 hover:border-[#FACC15] flex flex-col items-center justify-center cursor-pointer transition-colors"
            >
              <span className="text-[9px] font-mono-tabular font-bold text-violet-200 leading-none">LVL</span>
              <span className="font-display text-2xl font-black italic text-white leading-none">{level}</span>
              <div className="w-9 h-1 rounded-full bg-white/15 mt-1 overflow-hidden">
                <div className="h-full bg-[#FACC15]" style={{ width: `${xpPct}%` }} />
              </div>
            </button>

            {/* Emote Button */}
            <button
              type="button"
              onClick={onTriggerEmote}
              title={`Emote: ${activeEmote.name}`}
              className="w-14 h-14 rounded-2xl border border-white/25 bg-[#1B0B2A]/80 hover:border-[#FACC15] text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <Music className="w-6 h-6" />
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs font-semibold text-white/90 drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]">
            <button
              type="button"
              onClick={() => {
                setChatOpen((v) => {
                  const next = !v;
                  if (next) onClearUnreadChat();
                  return next;
                });
              }}
              className="flex items-center gap-1.5 hover:text-white cursor-pointer"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Chat
            </button>
            <button
              type="button"
              onClick={onTriggerEmote}
              className="hover:text-white cursor-pointer"
            >
              Emote
            </button>
            <button
              type="button"
              onClick={() => onOpenWorkshop('outfits')}
              className="hover:text-white cursor-pointer"
            >
              Locker
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Between-Match Lobby & Squad Chat Drawer */}
      {chatOpen && (
        <div className="pointer-events-auto fixed bottom-4 left-4 right-4 sm:left-5 sm:right-auto sm:w-[400px] z-30">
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
            onClose={() => setChatOpen(false)}
          />
        </div>
      )}
    </div>
  );
};
