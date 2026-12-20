import React, { useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Compass,
  Crown,
  Gift,
  MapPin,
  MessageSquare,
  Play,
  Settings,
  Shield,
  ShoppingBag,
  Sparkles,
  Swords,
  Users,
  Zap,
} from 'lucide-react';
import {
  DAILY_QUESTS,
  EMOTES,
  GLIDERS,
  ISLAND_POIS,
  PICKAXES,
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
  PlayerProfile,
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
  fromPlayerId: string;
  fromCallsign: string;
  fromLevel: number;
  fromLoadout: PlayerProfile['loadout'];
}

interface TitleScreenProps {
  profile: PlayerProfile;
  lobbyMode: LobbyPlayMode;
  selectedIslandSeed: number;
  selectedBotCount: number;
  matchSnapshot: CombatSnapshot | null;
  onlinePlayers: OnlinePlayerEntry[];
  onlineConnected: boolean;
  incomingInvite: IncomingInvite | null;
  incomingGifts: GiftBundle[];
  onSelectMode: (mode: LobbyPlayMode) => void;
  onSelectIslandSeed: (seed: number) => void;
  onSelectBotCount: (count: number) => void;
  onStartMatch: () => void;
  onOpenWorkshop: (tab?: LockerShopTab, giftFriendId?: string) => void;
  onOpenBattlePass: () => void;
  onOpenFriends: () => void;
  onOpenSettings: () => void;
  onChallengeFriend: (friendPlayerId: string) => void;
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
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
}> = [
  {
    id: 'battle_royale',
    title: 'BATTLE ROYALE',
    subtitle: 'Emerald Island · Battle Bus drop, loot guns & build cover',
    badge: '50 Players · Emerald Island',
    accent: 'from-[#1D4ED8] to-[#0E245E]',
  },
  {
    id: 'zero_build',
    title: 'ZERO BUILD',
    subtitle: 'Sunburst Mesa · Desert dunes, oasis lagoon & pure gunplay',
    badge: '50 Players · Sunburst Mesa',
    accent: 'from-[#B45309] to-[#451A03]',
  },
  {
    id: 'reload',
    title: 'RELOAD',
    subtitle: 'Neon Slurp District · Cyber twilight skyline & 2 Reboots',
    badge: '50 Players · Neon District',
    accent: 'from-[#7E22CE] to-[#1E1B4B]',
  },
  {
    id: 'tutorial',
    title: 'TRAINING ISLAND',
    subtitle: 'Practice Pickaxe harvesting, Gun looting, Building & Healing',
    badge: 'Guided Drills',
    accent: 'from-[#047857] to-[#062C22]',
  },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  profile,
  lobbyMode,
  selectedIslandSeed,
  selectedBotCount,
  onlinePlayers,
  onlineConnected,
  incomingInvite,
  incomingGifts,
  onSelectMode,
  onSelectIslandSeed,
  onSelectBotCount,
  onStartMatch,
  onOpenWorkshop,
  onOpenBattlePass,
  onOpenFriends,
  onOpenSettings,
  onChallengeFriend,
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
  const [chatOpen, setChatOpen] = useState(false);
  const { level, xpIntoLevel, xpNeededForNext, progressPct } = useMemo(
    () => calculateLevelFromXp(profile.xp),
    [profile.xp],
  );
  const xpPct = progressPct ?? Math.round((xpIntoLevel / Math.max(1, xpNeededForNext)) * 100);
  const activeSkin = getSkinDef(profile.loadout.skinId);
  const activePickaxe = PICKAXES.find((p) => p.id === profile.loadout.pickaxeId) ?? PICKAXES[0];
  const activeGlider = GLIDERS.find((g) => g.id === profile.loadout.gliderId) ?? GLIDERS[0];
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

  const onlineSquadFriends = profile.friends.filter((f) =>
    onlinePlayers.some((op) => op.playerId === f.playerId || op.basePlayerId === f.playerId),
  );

  return (
    <div className="fixed inset-0 z-20 pointer-events-none flex flex-col justify-between p-3 sm:p-5 select-none overflow-y-auto">
      {/* Top Fortnite Lobby Navigation Bar */}
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-sky-400/35 bg-[#081538]/92 p-1.5 shadow-xl">
          <button
            type="button"
            onClick={() => setNavTab('play')}
            className={`rounded-lg px-3.5 py-1.5 font-display text-lg font-black italic uppercase tracking-wider cursor-pointer transition-colors ${
              navTab === 'play'
                ? 'bg-[#FACC15] text-[#09132B]'
                : 'text-sky-100 hover:bg-[#142B68]'
            }`}
          >
            PLAY
          </button>
          <button
            type="button"
            onClick={() => onOpenWorkshop('outfits')}
            className="rounded-lg px-3.5 py-1.5 font-display text-lg font-black italic uppercase tracking-wider text-sky-100 hover:bg-[#142B68] cursor-pointer"
          >
            LOCKER
          </button>
          <button
            type="button"
            onClick={onOpenBattlePass}
            className="relative rounded-lg px-3.5 py-1.5 font-display text-lg font-black italic uppercase tracking-wider text-sky-100 hover:bg-[#142B68] cursor-pointer flex items-center gap-1.5"
          >
            <Award className="w-4 h-4 text-[#FACC15]" />
            BATTLE PASS
            {claimablePassCount > 0 && (
              <span className="rounded-full bg-[#FACC15] text-[#09132B] px-1.5 py-0.2 font-mono-tabular text-[10px] font-black">
                {claimablePassCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onOpenWorkshop('shop')}
            className="rounded-lg px-3.5 py-1.5 font-display text-lg font-black italic uppercase tracking-wider text-sky-100 hover:bg-[#142B68] cursor-pointer flex items-center gap-1.5"
          >
            <ShoppingBag className="w-4 h-4 text-sky-300" />
            ITEM SHOP
          </button>
          <button
            type="button"
            onClick={() => setNavTab(navTab === 'quests' ? 'play' : 'quests')}
            className={`rounded-lg px-3.5 py-1.5 font-display text-lg font-black italic uppercase tracking-wider cursor-pointer transition-colors ${
              navTab === 'quests'
                ? 'bg-[#38BDF8] text-[#09132B]'
                : 'text-sky-100 hover:bg-[#142B68]'
            }`}
          >
            QUESTS
          </button>
          <button
            type="button"
            onClick={onOpenFriends}
            className="rounded-lg px-3.5 py-1.5 font-display text-lg font-black italic uppercase tracking-wider text-sky-100 hover:bg-[#142B68] cursor-pointer flex items-center gap-1.5 transition-colors"
          >
            <Users className="w-4 h-4 text-emerald-300" />
            SQUAD ({profile.friends.length})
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
            className={`relative rounded-lg px-3.5 py-1.5 font-display text-lg font-black italic uppercase tracking-wider cursor-pointer flex items-center gap-1.5 transition-colors ${
              chatOpen
                ? 'bg-[#38BDF8] text-[#09132B]'
                : 'text-sky-100 hover:bg-[#142B68]'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            CHAT
            {!chatOpen && unreadChatCount > 0 && (
              <span className="rounded-full bg-[#FACC15] text-[#09132B] px-1.5 py-0.2 font-mono-tabular text-[10px] font-black">
                {unreadChatCount}
              </span>
            )}
          </button>
        </div>

        {/* Right Currency & Profile Strip */}
        <div className="flex flex-wrap items-center gap-2">
          {incomingGifts.length > 0 && (
            <button
              type="button"
              onClick={onClaimGifts}
              className="rounded-xl border border-[#FACC15] bg-[#1B1707]/95 px-3 py-1.5 font-mono-tabular text-xs font-bold text-[#FACC15] flex items-center gap-1.5 cursor-pointer animate-pulse"
            >
              <Gift className="w-4 h-4" />
              Claim {incomingGifts.length} Gift{incomingGifts.length > 1 ? 's' : ''}
            </button>
          )}

          <div className="rounded-xl border border-sky-400/35 bg-[#081538]/92 px-3 py-1.5 flex items-center gap-3 shadow-lg">
            <div className="flex items-center gap-1.5" title="V-Bucks">
              <span className="h-5 w-5 rounded-full bg-[#38BDF8] text-[#09132B] font-display text-xs font-black flex items-center justify-center">
                V
              </span>
              <span className="font-mono-tabular text-xs sm:text-sm font-bold text-white">
                {profile.vbucks.toLocaleString()}
              </span>
            </div>
            <div className="h-4 w-px bg-sky-400/25" />
            <div className="flex items-center gap-1.5" title="Gold Bars">
              <span className="h-4 w-4 rounded bg-[#FACC15] text-[#09132B] font-display text-[10px] font-black flex items-center justify-center">
                G
              </span>
              <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#FACC15]">
                {profile.goldBars.toLocaleString()}
              </span>
            </div>
            <div className="h-4 w-px bg-sky-400/25" />
            <div className="flex items-center gap-1" title="Victory Crowns">
              <Crown className="w-4 h-4 text-[#FACC15]" />
              <span className="font-mono-tabular text-xs sm:text-sm font-bold text-white">
                {profile.victoryCrowns}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="rounded-xl border border-sky-400/35 bg-[#081538]/92 p-2.5 text-sky-200 hover:text-white hover:border-[#FACC15] cursor-pointer"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Incoming Friend Duel Banner */}
      {incomingInvite && (
        <div className="pointer-events-auto self-center w-full max-w-md rounded-xl border-2 border-[#FACC15] bg-[#081538]/95 px-4 py-3 shadow-2xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <FighterAvatar loadout={incomingInvite.fromLoadout} size={40} />
            <div className="min-w-0">
              <div className="font-display text-lg font-bold text-white truncate">
                {incomingInvite.fromCallsign} invites you to a 1v1!
              </div>
              <div className="text-[11px] font-mono-tabular text-sky-300">
                LVL {incomingInvite.fromLevel}
              </div>
            </div>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onRespondInvite(true)}
              className="rounded-lg bg-[#FACC15] text-[#09132B] px-3 py-1.5 font-display text-sm font-black uppercase cursor-pointer"
            >
              Accept
            </button>
            <button
              type="button"
              onClick={() => onRespondInvite(false)}
              className="rounded-lg border border-sky-400/30 text-sky-200 px-2.5 py-1.5 text-xs cursor-pointer"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Middle / Bottom Split: Keep center 3D character clear! */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mt-auto">
        {/* Left: Player Card, Equipped Gear, Emote & Quests or Discover */}
        <div className="pointer-events-auto w-full lg:w-[390px] space-y-3">
          {navTab === 'quests' ? (
            <div className="rounded-2xl border border-sky-400/40 bg-[#081538]/92 p-4 shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-2xl font-black italic uppercase text-white flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-[#FACC15]" />
                  Daily Island Quests
                </h2>
                <button
                  type="button"
                  onClick={() => setNavTab('play')}
                  className="text-xs font-mono-tabular text-sky-300 hover:text-white cursor-pointer"
                >
                  Back to Play
                </button>
              </div>
              <div className="space-y-2">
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
                    <div
                      key={q.id}
                      className="rounded-xl border border-sky-400/25 bg-[#061029] p-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-white flex items-center gap-1.5">
                          {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                          {q.title}
                        </span>
                        <span className="font-mono-tabular text-[#FACC15] font-bold">
                          {q.reward}
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 rounded-full bg-[#0E245E] overflow-hidden">
                        <div
                          className={`h-full ${done ? 'bg-emerald-400' : 'bg-[#38BDF8]'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="mt-1 text-[10px] font-mono-tabular text-sky-300">
                        {Math.min(val, q.target)} / {q.target}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-sky-400/40 bg-[#081538]/92 p-4 shadow-2xl space-y-3">
              {/* Player Identity & XP Progress */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <FighterAvatar loadout={profile.loadout} size={50} />
                  <div className="min-w-0">
                    <div className="font-display text-2xl font-black italic uppercase text-white truncate leading-none">
                      {profile.callsign}
                    </div>
                    <div className="text-[11px] font-mono-tabular text-sky-200 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-[#FACC15] font-bold whitespace-nowrap">LVL {level}</span>
                      <span>·</span>
                      <span className="whitespace-nowrap">{profile.wins} Wins</span>
                      <span>·</span>
                      <span className="whitespace-nowrap">{profile.elims} Elims</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onTriggerEmote}
                  className="rounded-lg border border-sky-400/40 bg-[#142B68] hover:bg-[#FACC15] hover:text-[#09132B] px-3 py-1.5 font-display text-sm font-extrabold uppercase text-white cursor-pointer shrink-0"
                  title="Dance on Lobby Pedestal"
                >
                  {activeEmote.name}
                </button>
              </div>

              <div className="h-1.5 rounded-full bg-[#061029] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#38BDF8] to-[#FACC15]"
                  style={{ width: `${xpPct}%` }}
                />
              </div>

              {/* Active Equipped Summary */}
              <div className="grid grid-cols-3 gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => onOpenWorkshop('outfits')}
                  className="rounded-lg border border-sky-400/25 bg-[#061029] hover:border-[#FACC15] p-2 text-left cursor-pointer"
                >
                  <div className="text-[9px] font-mono-tabular uppercase text-sky-300">Outfit</div>
                  <div className="font-bold text-white truncate">{activeSkin.name}</div>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenWorkshop('gear')}
                  className="rounded-lg border border-sky-400/25 bg-[#061029] hover:border-[#FACC15] p-2 text-left cursor-pointer"
                >
                  <div className="text-[9px] font-mono-tabular uppercase text-sky-300">Pickaxe</div>
                  <div className="font-bold text-white truncate">{activePickaxe.name}</div>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenWorkshop('gear')}
                  className="rounded-lg border border-sky-400/25 bg-[#061029] hover:border-[#FACC15] p-2 text-left cursor-pointer"
                >
                  <div className="text-[9px] font-mono-tabular uppercase text-sky-300">Glider</div>
                  <div className="font-bold text-white truncate">{activeGlider.name}</div>
                </button>
              </div>

              {/* Online Squad Quick Challenge */}
              {onlineSquadFriends.length > 0 && (
                <div className="pt-2 border-t border-sky-400/20 flex items-center justify-between gap-2">
                  <span className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    {onlineSquadFriends[0].callsign} Online
                  </span>
                  <button
                    type="button"
                    onClick={() => onChallengeFriend(onlineSquadFriends[0].playerId)}
                    className="rounded bg-[#1D4ED8] hover:bg-[#FACC15] hover:text-[#09132B] px-2.5 py-1 text-[11px] font-bold uppercase text-white cursor-pointer"
                  >
                    Invite 1v1
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Discover 4 Official Modes + Drop POI + PLAY Button */}
        <div className="pointer-events-auto w-full lg:w-[440px] rounded-2xl border border-sky-400/45 bg-[#081538]/92 p-4 shadow-2xl space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono-tabular uppercase tracking-widest text-[#FACC15] font-bold flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5" />
              Discover · By Epic
            </span>
            <span className="text-[11px] font-mono-tabular text-sky-200 flex items-center gap-1">
              <span
                className={`h-2 w-2 rounded-full ${
                  onlineConnected ? 'bg-emerald-400' : 'bg-sky-400'
                }`}
              />
              {onlineConnected ? `${onlinePlayers.length} Online` : 'Island Ready'}
            </span>
          </div>

          {/* ONLY the 4 Official Modes */}
          <div className="grid grid-cols-2 gap-2">
            {DISCOVER_MODES.map((m) => {
              const selected = lobbyMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => onSelectMode(m.id)}
                  className={`rounded-xl border-2 p-2.5 text-left cursor-pointer transition-all bg-gradient-to-br ${
                    m.accent
                  } ${
                    selected
                      ? 'border-[#FACC15] ring-2 ring-[#FACC15]/40'
                      : 'border-sky-400/25 opacity-85 hover:opacity-100'
                  }`}
                >
                  <div className="font-display text-lg font-black italic uppercase text-white leading-tight">
                    {m.title}
                  </div>
                  <div className="text-[10px] font-mono-tabular text-sky-200/90 mt-0.5 truncate">
                    {m.badge}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Mode Details + Drop POI + Lobby Bot Count */}
          <div className="rounded-xl border border-sky-400/25 bg-[#061029] p-3 space-y-2.5">
            <div className="text-xs text-sky-100">{activeModeMeta.subtitle}</div>

            {lobbyMode !== 'tutorial' && (
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-sky-400/15">
                <div>
                  <label className="text-[10px] font-mono-tabular uppercase text-sky-300 flex items-center gap-1 mb-1">
                    <MapPin className="w-3 h-3 text-[#FACC15]" />
                    Island POI Focus
                  </label>
                  <select
                    value={selectedIslandSeed}
                    onChange={(e) => onSelectIslandSeed(Number(e.target.value))}
                    className="w-full rounded-lg border border-sky-400/30 bg-[#0D2154] px-2 py-1 text-xs font-semibold text-white"
                  >
                    {ISLAND_POIS.map((poi, idx) => (
                      <option key={poi.id} value={idx + 1}>
                        {poi.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-mono-tabular uppercase text-sky-300 flex items-center gap-1 mb-1">
                    <Swords className="w-3 h-3 text-sky-300" />
                    Lobby Players
                  </label>
                  <select
                    value={selectedBotCount}
                    onChange={(e) => onSelectBotCount(Number(e.target.value))}
                    className="w-full rounded-lg border border-sky-400/30 bg-[#0D2154] px-2 py-1 text-xs font-semibold text-white"
                  >
                    <option value={49}>50 Players (Full Royale)</option>
                    <option value={19}>20 Players (Quick Match)</option>
                    <option value={7}>8 Players (Skirmish)</option>
                  </select>
                </div>
              </div>
            )}

            <div className="text-[10px] font-mono-tabular text-sky-300/85 flex items-center justify-between">
              <span className="flex items-center gap-1">
                {lobbyMode === 'zero_build' ? (
                  <Shield className="w-3 h-3 text-sky-300" />
                ) : (
                  <Zap className="w-3 h-3 text-[#FACC15]" />
                )}
                Start: Pickaxe Only · Empty Slots
              </span>
              <span>{activePoi.name}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartMatch}
            className="w-full rounded-xl bg-[#FACC15] hover:bg-[#FDE047] text-[#09132B] py-3.5 font-display text-3xl font-black italic uppercase tracking-wider shadow-[0_10px_28px_rgba(250,204,21,0.38)] flex items-center justify-center gap-2.5 cursor-pointer transition-transform active:scale-[0.99]"
          >
            <Play className="w-6 h-6 fill-current" />
            PLAY!
          </button>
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
