import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CombatHud, PostMatchOutcome } from './components/CombatHud';
import { ItemShopModal } from './components/ItemShopModal';
import { LoadingSplash } from './components/LoadingSplash';
import { MatchmakingOverlay } from './components/MatchmakingOverlay';
import { OnboardingModal } from './components/OnboardingModal';
import { LockerShopTab, RigWorkshopModal } from './components/RigWorkshopModal';
import { FriendsModal, SettingsModal } from './components/SocialModals';
import { SpireMapModal } from './components/SpireMapModal';
import { IncomingInvite, OnlinePlayerEntry, TitleScreen } from './components/TitleScreen';
import lobbyCosmicBackdrop from './assets/images/lobby_cosmic_swirl_1798627854416.jpg';
import { Arena3DEngine, MatchStartConfig, VirtualInputState } from './game/arenaEngine';
import { soundEngine } from './game/audio';
import {
  BATTLE_PASS_PRICE_VBUCKS,
  BOT_SKIN_POOL,
  DEFAULT_LOADOUT,
  GLIDERS,
  LOCKER_EXTRAS,
  PICKAXES,
  SHADOW_PLAYER_HANDLES,
  createInitialProfile,
  getBattlePassItemIds,
  getCurrentSeasonId,
  getMonthlyBattlePassSeason,
} from './game/catalog';
import {
  appendUniqueChatMessage,
  applyMonthlySeasonReset,
  buyBattlePassLevels,
  calculateLevelFromXp,
  createRoyaleParticipants,
  decodeFightMeDna,
  getBattlePassClaimKey,
  removeFriendRecord,
  sanitizeChatText,
  sanitizeLoadout,
  sanitizeMatchParticipants,
  updateCombatHeuristics,
} from './game/rules';
import {
  BattlePassTierDef,
  ChatChannel,
  ChatMessage,
  CombatSnapshot,
  EmoteId,
  FighterLoadout,
  GiftBundle,
  GiftItem,
  GliderId,
  LobbyPlayMode,
  LootPickupMode,
  MatchMode,
  MatchParticipant,
  PartyState,
  PickaxeId,
  PlayerProfile,
  ShopBundleDef,
  SkinId,
  TeamMode,
} from './game/types';

const STORAGE_KEY = 'fortnite_profile_v1';

let initialSeasonResetHappened = false;

function loadOrCreateProfile(): PlayerProfile {
  const currentSeasonId = getCurrentSeasonId();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.playerId) {
        const fallback = createInitialProfile(
          parsed.playerId,
          parsed.friendCode || `FN-${Math.floor(1000 + Math.random() * 9000)}`,
        );
        const unlocked = Array.from(
          new Set([
            ...fallback.unlockedItems,
            ...(Array.isArray(parsed.unlockedItems) ? parsed.unlockedItems : []),
          ]),
        );
        const merged: PlayerProfile = {
          ...fallback,
          ...parsed,
          unlockedItems: unlocked,
          claimedPassTiers: Array.isArray(parsed.claimedPassTiers) ? parsed.claimedPassTiers : [],
          claimedPassKeys: Array.isArray(parsed.claimedPassKeys) ? parsed.claimedPassKeys : [],
          ownedPassSeasons: Array.isArray(parsed.ownedPassSeasons) ? parsed.ownedPassSeasons : [],
          lastSeasonId: typeof parsed.lastSeasonId === 'string' ? parsed.lastSeasonId : undefined,
          friends: Array.isArray(parsed.friends) ? parsed.friends : [],
          loadout: sanitizeLoadout(parsed.loadout),
          heuristics: { ...fallback.heuristics, ...(parsed.heuristics ?? {}) },
        };
        const { profile: resetProfile, resetOccurred } = applyMonthlySeasonReset(merged, currentSeasonId);
        if (resetOccurred) initialSeasonResetHappened = true;
        if (!localStorage.getItem('fn_owner_100k_v1')) {
          localStorage.setItem('fn_owner_100k_v1', '1');
          resetProfile.vbucks = Math.max(resetProfile.vbucks, 100000);
        }
        if (!localStorage.getItem('fn_owner_plus_500k_v1')) {
          localStorage.setItem('fn_owner_plus_500k_v1', '1');
          resetProfile.vbucks += 500000;
        }
        return resetProfile;
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  const pid = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const code = `FN-${Math.floor(1000 + Math.random() * 9000)}`;
  try {
    localStorage.setItem('fn_owner_100k_v1', '1');
    localStorage.setItem('fn_owner_plus_500k_v1', '1');
  } catch {
    // ignore storage quota errors
  }
  return createInitialProfile(pid, code);
}

function getTabSessionSuffix(): string {
  try {
    const key = 'fortnite_tab_id';
    let id = sessionStorage.getItem(key);
    if (!id) {
      id = Math.random().toString(36).slice(2, 8);
      sessionStorage.setItem(key, id);
    }
    return id;
  } catch {
    return Math.random().toString(36).slice(2, 8);
  }
}


const INITIAL_SNAPSHOT: CombatSnapshot = {
  phase: 'active',
  countdownValue: 0,
  skyPhase: 'ground',
  altitude: 0,
  busProgress: 0,
  playerHp: 100,
  playerMaxHp: 100,
  playerShield: 0,
  playerMaxShield: 100,
  playerStamina: 100,
  playerSprinting: false,
  playerSliding: false,
  playerCombo: 0,
  buildMode: false,
  zeroBuildMode: false,
  reloadMode: false,
  reloadRebootsActive: false,
  reloadRebootsRemaining: 0,
  rebootTimer: 0,
  activeSlot: 0,
  hotbar: [
    { slot: 0, kind: 'pickaxe', name: 'Pickaxe', rarity: 'common' },
    { slot: 1, kind: 'empty', name: 'Empty', rarity: 'common' },
    { slot: 2, kind: 'empty', name: 'Empty', rarity: 'common' },
    { slot: 3, kind: 'empty', name: 'Empty', rarity: 'common' },
    { slot: 4, kind: 'empty', name: 'Empty', rarity: 'common' },
    { slot: 5, kind: 'empty', name: 'Empty', rarity: 'common' },
  ],
  slot1: {
    gunId: null,
    gunName: 'Empty',
    rarity: 'common',
    magAmmo: 0,
    magCapacity: 0,
    reserveAmmo: 0,
    reloading: false,
    reloadProgress: 0,
  },
  slot2: {
    itemId: 'grappler',
    label: 'Empty',
    charges: 0,
    maxCharges: 12,
    activePulling: false,
    pullSecondsLeft: 0,
  },
  slot3: {
    activeHeal: 'mini_shield',
    miniShields: 0,
    bigShields: 0,
    bandages: 0,
    medkits: 0,
    chugSplashes: 0,
    healRocks: 0,
    healing: false,
    healProgress: 0,
    healLabel: 'Empty',
  },
  materials: { wood: 0, brick: 0, metal: 0 },
  activeMaterial: 'wood',
  buildShape: 'wall',
  lootPickupMode: 'manual',
  stormPhase: 1,
  stormPhaseSecondsLeft: 50,
  laserRadius: 170,
  laserMaxRadius: 170,
  laserShrinkRate: 0.55,
  stormCenterX: 0,
  stormCenterZ: 0,
  distanceFromCenter: 0,
  outsideLaser: false,
  nearbyInteractPrompt: null,
  nearbyLootLabel: null,
  nearbyLootPrompt: null,
  playerX: 0,
  playerZ: 0,
  playerYaw: 0,
  islandRadius: 250,
  minimapRivals: [],
  rivalName: 'TiltedKing',
  rivalLevel: 12,
  rivalHp: 100,
  rivalMaxHp: 100,
  rivalShield: 0,
  rivalLoadout: DEFAULT_LOADOUT,
  rivalDistance: 120,
  aimLockedTarget: null,
  opponentTags: [],
  floatingDamage: [],
  killFeed: [],
  aliveCount: 50,
  totalFighters: 50,
  kills: 0,
  xpEarned: 0,
  goldEarned: 0,
  crownsHeld: 0,
  damageDealt: 0,
  winnerId: null,
  winnerCallsign: null,
  tutorialStep: 0,
  tutorialPrompt: '',
  tutorialDone: false,
  bannerMessage: null,
  adsActive: false,
  thankedBusDriver: false,
  questsProgress: { chests: 0, harvest: 0, elims: 0 },
};

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadOrCreateProfile());
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') !== '1';
  });
  const [screen, setScreen] = useState<'title' | 'playing'>('title');
  const [lobbyMode, setLobbyMode] = useState<LobbyPlayMode>('battle_royale');
  const [selectedIslandSeed, setSelectedIslandSeed] = useState<number>(1);
  const [selectedBotCount, setSelectedBotCount] = useState<number>(49);
  const [activeMode, setActiveMode] = useState<MatchMode>('exhibition');
  const [paused, setPaused] = useState(false);
  const [outcome, setOutcome] = useState<PostMatchOutcome | null>(null);
  const [friendAddedInMatch, setFriendAddedInMatch] = useState(false);

  const [snapshot, setSnapshot] = useState<CombatSnapshot>(INITIAL_SNAPSHOT);
  const [muted, setMuted] = useState(false);
  const [phoneMode, setPhoneMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  });
  const [viewport, setViewport] = useState<{ vw: number; vh: number }>(() =>
    typeof window === 'undefined'
      ? { vw: 1280, vh: 720 }
      : { vw: window.innerWidth, vh: window.innerHeight },
  );

  // Modals
  const [battlePassOpen, setBattlePassOpen] = useState(false);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [shopOpen, setShopOpen] = useState(false);
  const [workshopTab, setWorkshopTab] = useState<LockerShopTab>('outfits');
  const [giftFriendId, setGiftFriendId] = useState<string | null>(null);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Online / Social / Gifts / Chat
  const [onlinePlayers, setOnlinePlayers] = useState<OnlinePlayerEntry[]>([]);
  const [onlineConnected, setOnlineConnected] = useState(false);
  const [incomingInvite, setIncomingInvite] = useState<IncomingInvite | null>(null);
  const [inviteBanner, setInviteBanner] = useState<{ tone: 'info' | 'error'; text: string } | null>(() =>
    initialSeasonResetHappened
      ? {
          tone: 'info',
          text: 'Happy New Year! New monthly Battle Pass started — Level reset to 0.',
        }
      : null,
  );
  const [pendingGifts, setPendingGifts] = useState<GiftBundle[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [matchmakingActive, setMatchmakingActive] = useState(false);
  const [matchmakingMode, setMatchmakingMode] = useState<LobbyPlayMode>('battle_royale');
  const [matchmakingCountdown, setMatchmakingCountdown] = useState(0);
  const [matchmakingQueueSize, setMatchmakingQueueSize] = useState(0);
  const [teamMode, setTeamMode] = useState<TeamMode>('solo');
  const [fill, setFill] = useState<boolean>(true);
  const [party, setParty] = useState<PartyState | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Arena3DEngine | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const tabSuffixRef = useRef<string>(getTabSessionSuffix());
  const wsPlayerIdRef = useRef<string>('');
  const activeRoomIdRef = useRef<string | null>(null);
  const matchmakingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const matchmakingModeRef = useRef<LobbyPlayMode>('battle_royale');
  const selectedIslandSeedRef = useRef<number>(selectedIslandSeed);
  const selectedBotCountRef = useRef<number>(selectedBotCount);
  const teamModeRef = useRef<TeamMode>(teamMode);
  const fillRef = useRef<boolean>(fill);
  selectedIslandSeedRef.current = selectedIslandSeed;
  selectedBotCountRef.current = selectedBotCount;
  teamModeRef.current = teamMode;
  fillRef.current = fill;
  const profileRef = useRef(profile);
  profileRef.current = profile;
  wsPlayerIdRef.current = `${profile.playerId}__${tabSuffixRef.current}`;
  const lastMatchConfigRef = useRef<MatchStartConfig | null>(null);
  const latestQuestsRef = useRef<{ chests: number; harvest: number; elims: number }>({
    chests: 0,
    harvest: 0,
    elims: 0,
  });

  const clearMatchmakingTimer = useCallback(() => {
    if (matchmakingTimerRef.current !== null) {
      clearInterval(matchmakingTimerRef.current);
      matchmakingTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearMatchmakingTimer();
    };
  }, [clearMatchmakingTimer]);

  // Dismiss loading splash after brief warmup
  useEffect(() => {
    if (!showSplash) return;
    const t = window.setTimeout(() => setShowSplash(false), 950);
    return () => window.clearTimeout(t);
  }, [showSplash]);

  // Landscape orientation helper for mobile
  const forceLandscape = phoneMode && screen === 'playing' && viewport.vh > viewport.vw;
  useEffect(() => {
    const onResize = () => {
      setViewport({ vw: window.innerWidth, vh: window.innerHeight });
      setPhoneMode(window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setLandscapeRotated(forceLandscape);
  }, [forceLandscape]);

  useEffect(() => {
    if (!inviteBanner) return;
    const t = window.setTimeout(() => setInviteBanner(null), 5000);
    return () => window.clearTimeout(t);
  }, [inviteBanner]);

  // Sync profile locally & to Express server
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore quota errors
    }
    const lvl = calculateLevelFromXp(profile.xp).level;
    fetch('/api/player/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: profile.playerId,
        friendCode: profile.friendCode,
        callsign: profile.callsign,
        accountLevel: lvl,
        loadout: profile.loadout,
        friends: profile.friends.map((f) => f.playerId),
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.pendingGifts) && data.pendingGifts.length > 0) {
          setPendingGifts(data.pendingGifts);
        }
      })
      .catch(() => {});

    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'auth',
          playerId: wsPlayerIdRef.current,
          basePlayerId: profile.playerId,
          friendCode: profile.friendCode,
          callsign: profile.callsign,
          accountLevel: lvl,
          loadout: profile.loadout,
        }),
      );
    }
  }, [profile]);

  // Mount Three.js Arena3DEngine once (must run BEFORE startExhibition sync so engineRef.current is ready)
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const engine = new Arena3DEngine(mount, (snap) => {
      if (snap.questsProgress) {
        latestQuestsRef.current = snap.questsProgress;
      }
      setSnapshot(snap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keep Lobby 3D stage synced with equipped skin/pickaxe/glider
  useEffect(() => {
    if (screen === 'title' && activeMode === 'exhibition') {
      engineRef.current?.startExhibition(selectedIslandSeed, profile.loadout);
    }
  }, [screen, activeMode, selectedIslandSeed, profile.loadout]);

  // Document dataset state for Playwright / accessibility hooks
  useEffect(() => {
    if (screen === 'title') document.body.dataset.state = 'title';
    else if (outcome) document.body.dataset.state = 'gameover';
    else document.body.dataset.state = 'playing';
  }, [screen, outcome]);

  const launchMatch = useCallback(
    (
      mode: MatchMode,
      islandSeed: number,
      participants: MatchParticipant[],
      options?: { isServerAuthoritative?: boolean; quickDrop?: boolean; teamMode?: TeamMode; fill?: boolean },
    ) => {
      const engine = engineRef.current;
      if (!engine) return;
      const sanitized = sanitizeMatchParticipants(participants);
      if (sanitized.length < 2) return;

      clearMatchmakingTimer();
      setMatchmakingActive(false);
      setMatchmakingCountdown(0);
      setShowSplash(false);
      setBattlePassOpen(false);
      setWorkshopOpen(false);
      setFriendsOpen(false);
      setSettingsOpen(false);
      setOutcome(null);
      setPaused(false);
      setFriendAddedInMatch(false);
      setActiveMode(mode);
      setScreen('playing');

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }

      const matchCfg: MatchStartConfig = {
        mode,
        teamMode: options?.teamMode ?? teamModeRef.current,
        fill: options?.fill ?? fillRef.current,
        islandSeed,
        participants: sanitized,
        lootPickupMode: profileRef.current.lootPickupMode ?? 'manual',
        quickDrop: options?.quickDrop,
        isServerAuthoritative: options?.isServerAuthoritative,
        onSendInput: options?.isServerAuthoritative
          ? (input) => {
              if (wsRef.current?.readyState === WebSocket.OPEN) {
                wsRef.current.send(JSON.stringify({ type: 'match:input', ...input }));
              }
            }
          : undefined,
        onMatchEnd: (res) => {
          activeRoomIdRef.current = null;
          if (mode === 'tutorial') {
            setProfile((prev) => ({
              ...prev,
              tutorialCompleted: true,
              xp: (prev.xp ?? 0) + res.xpEarned,
              goldBars: prev.goldBars + res.goldEarned,
            }));
            setScreen('title');
            setActiveMode('exhibition');
            engine.startExhibition(islandSeed, profileRef.current.loadout);
            return;
          }

          const vbucksBonus = res.won ? 100 : 0;
          setProfile((prev) => {
            const nextHeuristics = updateCombatHeuristics(prev.heuristics, {
              ...res.heuristicsSample,
              won: res.won,
              limbKo: false,
              knockdown: res.knockdown,
              rivalCallsign: res.rivalCallsign,
            });
            const q = latestQuestsRef.current;
            const prevDaily = prev.dailyProgress ?? { chests: 0, harvest: 0, elims: 0 };
            return {
              ...prev,
              xp: (prev.xp ?? 0) + res.xpEarned,
              goldBars: prev.goldBars + res.goldEarned,
              vbucks: prev.vbucks + vbucksBonus,
              victoryCrowns: prev.victoryCrowns + res.crownsEarned,
              wins: prev.wins + (res.won ? 1 : 0),
              elims: prev.elims + res.killsEarned,
              dailyProgress: {
                chests: prevDaily.chests + (q.chests || 0),
                harvest: prevDaily.harvest + (q.harvest || 0),
                elims: prevDaily.elims + Math.max(res.killsEarned, q.elims || 0),
              },
              heuristics: nextHeuristics,
            };
          });

          setOutcome({
            won: res.won,
            mode,
            islandSeed,
            goldEarned: res.goldEarned,
            xpEarned: res.xpEarned,
            crownsEarned: res.crownsEarned,
            killsEarned: res.killsEarned,
            rivalId: res.rivalId,
            rivalCallsign: res.rivalCallsign,
            rivalLevel: res.rivalLevel,
            rivalLoadout: res.rivalLoadout,
            damageDealt: res.damageDealt,
            hpRatioRemaining: res.hpRatioRemaining,
          });
        },
      };

      lastMatchConfigRef.current = matchCfg;
      engine.startMatch(matchCfg);
    },
    [clearMatchmakingTimer],
  );

  // ?fight= DNA URL 1v1 challenge support
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const dna = params.get('fight');
    if (dna) {
      const decoded = decodeFightMeDna(dna);
      if (decoded && decoded.callsign !== profileRef.current.callsign) {
        const p = profileRef.current;
        const myLvl = calculateLevelFromXp(p.xp).level;
        setTimeout(() => {
          launchMatch('fight_me', 1, [
            {
              id: p.playerId,
              callsign: p.callsign,
              team: 1,
              isLocalPlayer: true,
              accountLevel: myLvl,
              loadout: p.loadout,
              spawnIndex: 0,
            },
            {
              id: 'fight_me_rival',
              callsign: decoded.callsign,
              team: 2,
              isLocalPlayer: false,
              accountLevel: myLvl + 2,
              loadout: decoded.loadout,
              heuristics: decoded.heuristics,
              spawnIndex: 1,
            },
          ], { quickDrop: true });
        }, 250);
      }
    }
  }, [launchMatch]);

  // Connect WebSocket /ws
  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let keepAliveTimer: ReturnType<typeof setInterval> | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setOnlineConnected(true);
        const p = profileRef.current;
        ws?.send(
          JSON.stringify({
            type: 'auth',
            playerId: wsPlayerIdRef.current,
            basePlayerId: p.playerId,
            friendCode: p.friendCode,
            callsign: p.callsign,
            accountLevel: calculateLevelFromXp(p.xp).level,
            loadout: p.loadout,
            friendIds: p.friends.map((f) => f.playerId),
          }),
        );
      };

      ws.onmessage = (evt) => {
        let msg: Record<string, unknown>;
        try {
          msg = JSON.parse(evt.data);
        } catch {
          return;
        }

        if (msg.type === 'online:list' && Array.isArray(msg.players)) {
          setOnlinePlayers(msg.players as OnlinePlayerEntry[]);
        } else if (msg.type === 'invite:sent') {
          setInviteBanner({
            tone: 'info',
            text: `1v1 Invite sent to ${String(msg.toCallsign || 'Friend')}!`,
          });
        } else if (msg.type === 'invite:declined') {
          setInviteBanner({
            tone: 'error',
            text: `${String(msg.byCallsign || 'Player')} declined your invite.`,
          });
        } else if (msg.type === 'invite:error') {
          setInviteBanner({
            tone: 'error',
            text: String(msg.message || 'Could not send invite.'),
          });
        } else if (msg.type === 'invite:incoming') {
          setIncomingInvite({
            kind: 'duel',
            fromPlayerId: String(msg.fromPlayerId),
            fromCallsign: String(msg.fromCallsign),
            fromLevel: Number(msg.fromLevel) || 1,
            fromLoadout: sanitizeLoadout(msg.fromLoadout as Partial<FighterLoadout>),
          });
        } else if (msg.type === 'party:incoming') {
          const rawTm = String(msg.teamMode || 'duo');
          setIncomingInvite({
            kind: 'party',
            partyId: String(msg.partyId || ''),
            teamMode: (rawTm === 'solo' || rawTm === 'trio' || rawTm === 'squad' ? rawTm : 'duo') as TeamMode,
            fromPlayerId: String(msg.fromPlayerId),
            fromCallsign: String(msg.fromCallsign),
            fromLevel: Number(msg.fromLevel) || 1,
            fromLoadout: sanitizeLoadout(msg.fromLoadout as Partial<FighterLoadout>),
          });
        } else if (msg.type === 'party:update') {
          const nextParty = (msg.party ?? null) as PartyState | null;
          setParty(nextParty);
          if (nextParty) {
            setTeamMode(nextParty.teamMode);
            setFill(nextParty.fill);
          }
        } else if (msg.type === 'party:launch') {
          const launchMode = (
            msg.mode === 'zero_build' || msg.mode === 'reload' ? msg.mode : 'battle_royale'
          ) as 'battle_royale' | 'zero_build' | 'reload';
          const launchTm = (
            msg.teamMode === 'solo' || msg.teamMode === 'duo' || msg.teamMode === 'trio' || msg.teamMode === 'squad'
              ? msg.teamMode
              : 'duo'
          ) as TeamMode;
          const launchFill = msg.fill !== false;
          const launchSeed = Math.max(1, Number(msg.islandSeed) || 1);
          const launchBots = Math.max(4, Math.min(49, Number(msg.botCount) || 19));
          const members = Array.isArray(msg.members) ? msg.members : [];
          const p = profileRef.current;
          const myLvl = calculateLevelFromXp(p.xp).level;
          const partyParticipants: MatchParticipant[] = members
            .filter((m: Record<string, unknown>) => String(m.playerId) !== wsPlayerIdRef.current)
            .map((m: Record<string, unknown>, i: number) => ({
              id: String(m.playerId),
              callsign: String(m.callsign || `ALLY_${i + 1}`),
              team: 1,
              isLocalPlayer: false,
              accountLevel: Number(m.accountLevel) || 1,
              loadout: sanitizeLoadout(m.loadout as Partial<FighterLoadout>),
              spawnIndex: i + 1,
            }));
          const built = createRoyaleParticipants({
            playerId: p.playerId,
            playerCallsign: p.callsign,
            playerLevel: myLvl,
            playerLoadout: p.loadout,
            islandSeed: launchSeed,
            botCount: launchBots,
            handlePool: SHADOW_PLAYER_HANDLES,
            seedOffset: p.heuristics.matchesLogged,
            skinPool: BOT_SKIN_POOL,
            pickaxePool: PICKAXES.map((px) => px.id),
            gliderPool: GLIDERS.map((gl) => gl.id),
            backGearPool: LOCKER_EXTRAS.filter((ex) => ex.category === 'backgear').map((ex) => ex.id),
            teamMode: launchTm,
            fill: launchFill,
            partyMembers: partyParticipants,
          });
          setIncomingInvite(null);
          launchMatch(launchMode, launchSeed, built, { teamMode: launchTm, fill: launchFill });
        } else if (msg.type === 'match:start') {
          const incomingRoomId = String(msg.roomId || '');
          if (incomingRoomId && activeRoomIdRef.current === incomingRoomId) return;
          activeRoomIdRef.current = incomingRoomId || null;
          setIncomingInvite(null);
          setInviteBanner(null);
          const myWsId = wsPlayerIdRef.current;
          const parts = sanitizeMatchParticipants(
            (msg.participants as Array<{
              id: string;
              callsign: string;
              accountLevel: number;
              loadout: FighterLoadout;
              spawnIndex: number;
            }>).map((pt) => ({
              ...pt,
              team: pt.id === myWsId ? 1 : 2,
              isLocalPlayer: pt.id === myWsId,
            })),
            myWsId,
          );
          if (parts.length < 2 || !parts.some((pt) => pt.isLocalPlayer)) return;
          launchMatch(
            (msg.mode as MatchMode) || 'battle_royale',
            Number(msg.islandSeed) || 1,
            parts,
            { isServerAuthoritative: true },
          );
        } else if (msg.type === 'match:state') {
          engineRef.current?.applyServerState(
            msg as unknown as Parameters<Arena3DEngine['applyServerState']>[0],
          );
        } else if (msg.type === 'gift:received' && msg.bundle) {
          setPendingGifts((prev) => [...prev, msg.bundle as GiftBundle]);
        } else if (msg.type === 'gift:pending' && Array.isArray(msg.bundles)) {
          setPendingGifts(msg.bundles as GiftBundle[]);
        } else if (msg.type === 'chat:history' && Array.isArray(msg.messages)) {
          setChatMessages(
            (msg.messages as ChatMessage[]).reduce(
              (acc, item) => appendUniqueChatMessage(acc, item, 80),
              [] as ChatMessage[],
            ),
          );
        } else if (msg.type === 'chat:message' && msg.message) {
          const incoming = msg.message as ChatMessage;
          setChatMessages((prev) => appendUniqueChatMessage(prev, incoming, 80));
          if (
            incoming.senderId !== wsPlayerIdRef.current &&
            incoming.senderBaseId !== profileRef.current.playerId
          ) {
            setUnreadChatCount((c) => Math.min(99, c + 1));
          }
        } else if (msg.type === 'queue:status') {
          const nextSize = Number(msg.queueSize);
          if (Number.isFinite(nextSize)) {
            setMatchmakingQueueSize(Math.max(0, nextSize));
          }
          if (msg.queued === false) {
            clearMatchmakingTimer();
            setMatchmakingActive(false);
            setMatchmakingCountdown(0);
          }
        }
      };

      ws.onclose = () => {
        setOnlineConnected(false);
        if (!closed) {
          reconnectTimer = setTimeout(connect, 2500);
        }
      };
    };

    connect();
    keepAliveTimer = setInterval(() => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'ping' }));
      }
    }, 15000);
    return () => {
      closed = true;
      if (keepAliveTimer) clearInterval(keepAliveTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [launchMatch, clearMatchmakingTimer]);

  // Keep WebSocket profile & Squad friend IDs synced after onboarding/friend adds
  useEffect(() => {
    if (!onlineConnected || wsRef.current?.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(
      JSON.stringify({
        type: 'auth',
        playerId: wsPlayerIdRef.current,
        basePlayerId: profile.playerId,
        friendCode: profile.friendCode,
        callsign: profile.callsign,
        accountLevel: calculateLevelFromXp(profile.xp).level,
        loadout: profile.loadout,
        friendIds: profile.friends.map((f) => f.playerId),
      }),
    );
  }, [onlineConnected, profile.playerId, profile.friendCode, profile.callsign, profile.xp, profile.loadout, profile.friends]);

  const startRoyaleMode = useCallback(
    (
      mode: 'battle_royale' | 'zero_build' | 'reload',
      islandSeed: number,
      botCount: number,
      quickDrop = false,
    ) => {
      const p = profileRef.current;
      const myLvl = calculateLevelFromXp(p.xp).level;
      const participants = createRoyaleParticipants({
        playerId: p.playerId,
        playerCallsign: p.callsign,
        playerLevel: myLvl,
        playerLoadout: p.loadout,
        islandSeed,
        botCount,
        handlePool: SHADOW_PLAYER_HANDLES,
        seedOffset: p.heuristics.matchesLogged,
        skinPool: BOT_SKIN_POOL,
        pickaxePool: PICKAXES.map((px) => px.id),
        gliderPool: GLIDERS.map((gl) => gl.id),
        backGearPool: LOCKER_EXTRAS.filter((ex) => ex.category === 'backgear').map((ex) => ex.id),
        teamMode: teamModeRef.current,
        fill: fillRef.current,
      });
      launchMatch(mode, islandSeed, participants, {
        quickDrop,
        teamMode: teamModeRef.current,
        fill: fillRef.current,
      });
    },
    [launchMatch],
  );

  const startTutorial = useCallback(() => {
    const p = profileRef.current;
    const myLvl = calculateLevelFromXp(p.xp).level;
    launchMatch(
      'tutorial',
      1,
      [
        {
          id: p.playerId,
          callsign: p.callsign,
          team: 1,
          isLocalPlayer: true,
          accountLevel: myLvl,
          loadout: p.loadout,
          spawnIndex: 0,
        },
        {
          id: 'trainer_bot',
          callsign: '@TRAINER_BOT',
          team: 2,
          isLocalPlayer: false,
          accountLevel: 1,
          loadout: DEFAULT_LOADOUT,
          spawnIndex: 1,
        },
      ],
      { quickDrop: true },
    );
  }, [launchMatch]);

  const handleCancelMatchmaking = useCallback(() => {
    clearMatchmakingTimer();
    setMatchmakingActive(false);
    setMatchmakingCountdown(0);
    setMatchmakingQueueSize(0);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'queue:leave' }));
    }
  }, [clearMatchmakingTimer]);

  const handleDropNowFromQueue = useCallback(() => {
    const mode = matchmakingModeRef.current === 'tutorial' ? 'battle_royale' : matchmakingModeRef.current;
    clearMatchmakingTimer();
    setMatchmakingActive(false);
    setMatchmakingCountdown(0);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'queue:leave' }));
    }
    startRoyaleMode(mode, selectedIslandSeedRef.current, selectedBotCountRef.current, false);
  }, [clearMatchmakingTimer, startRoyaleMode]);

  const launchSelectedLobbyMode = useCallback(() => {
    if (lobbyMode === 'tutorial') {
      startTutorial();
      return;
    }
    clearMatchmakingTimer();
    const targetMode = lobbyMode;
    matchmakingModeRef.current = targetMode;
    setMatchmakingMode(targetMode);
    setMatchmakingActive(true);
    setMatchmakingCountdown(3);
    setMatchmakingQueueSize(1);
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'queue:join', mode: targetMode }));
    }
    let remaining = 3;
    matchmakingTimerRef.current = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearMatchmakingTimer();
        setMatchmakingCountdown(0);
        setMatchmakingActive(false);
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'queue:leave' }));
        }
        startRoyaleMode(
          targetMode,
          selectedIslandSeedRef.current,
          selectedBotCountRef.current,
          false,
        );
      } else {
        setMatchmakingCountdown(remaining);
      }
    }, 1000);
  }, [lobbyMode, clearMatchmakingTimer, startRoyaleMode, startTutorial]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.code === 'KeyM') {
        setMuted((m) => {
          const next = !m;
          soundEngine.setMuted(next);
          return next;
        });
      }

      if (
        screen === 'title' &&
        !showSplash &&
        profileRef.current.onboarded &&
        !battlePassOpen &&
        !workshopOpen &&
        !friendsOpen &&
        !settingsOpen &&
        !incomingInvite &&
        !matchmakingActive &&
        e.code === 'Enter'
      ) {
        e.preventDefault();
        launchSelectedLobbyMode();
        return;
      }

      if (screen === 'playing' && (e.code === 'Escape' || e.code === 'KeyP')) {
        setPaused((p) => {
          const next = !p;
          engineRef.current?.setPaused(next);
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    screen,
    showSplash,
    battlePassOpen,
    workshopOpen,
    friendsOpen,
    settingsOpen,
    incomingInvite,
    matchmakingActive,
    launchSelectedLobbyMode,
  ]);

  // Support ?autostart=1 — drops straight into Battle Royale
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setShowSplash(false);
      setProfile((prev) => ({ ...prev, onboarded: true, tutorialCompleted: true }));
      const t = window.setTimeout(() => startRoyaleMode('battle_royale', 1, 49, true), 120);
      return () => window.clearTimeout(t);
    }
  }, [startRoyaleMode]);

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  };

  const handleToggleLootMode = useCallback(() => {
    setProfile((prev) => {
      const next: LootPickupMode = prev.lootPickupMode === 'manual' ? 'auto' : 'manual';
      engineRef.current?.setLootPickupMode(next);
      return { ...prev, lootPickupMode: next };
    });
  }, []);

  const handleReturnToTitle = () => {
    if (
      lastMatchConfigRef.current?.isServerAuthoritative &&
      wsRef.current?.readyState === WebSocket.OPEN
    ) {
      wsRef.current.send(JSON.stringify({ type: 'match:leave' }));
    }
    activeRoomIdRef.current = null;
    setPaused(false);
    setOutcome(null);
    setScreen('title');
    setActiveMode('exhibition');
    engineRef.current?.startExhibition(selectedIslandSeed, profile.loadout);
  };

  const handleBuyPass = (seasonId: string) => {
    setProfile((prev) => {
      const owned = prev.ownedPassSeasons ?? [];
      if (owned.includes(seasonId) || prev.vbucks < BATTLE_PASS_PRICE_VBUCKS) return prev;
      return {
        ...prev,
        vbucks: prev.vbucks - BATTLE_PASS_PRICE_VBUCKS,
        ownedPassSeasons: [...owned, seasonId],
      };
    });
    setInviteBanner({
      tone: 'info',
      text: 'Battle Pass Unlocked! Earn up to 1,500 V-Bucks & 12 exclusive skins!',
    });
  };

  const handleBuyPassLevels = (levelsToBuy: number) => {
    setProfile((prev) => {
      const res = buyBattlePassLevels(prev.xp, prev.vbucks, levelsToBuy);
      if (!res.ok) return prev;
      return {
        ...prev,
        xp: res.xp,
        vbucks: res.vbucks,
      };
    });
    setInviteBanner({
      tone: 'info',
      text: `Purchased +${levelsToBuy} Battle Pass ${levelsToBuy === 1 ? 'Level' : 'Levels'}!`,
    });
  };

  const handleClaimPassTier = (tier: BattlePassTierDef, seasonId?: string) => {
    const activeSeasonId = seasonId ?? getMonthlyBattlePassSeason().seasonId;
    const claimKey = getBattlePassClaimKey(activeSeasonId, tier.tier);
    setProfile((prev) => {
      if (!(prev.ownedPassSeasons ?? []).includes(activeSeasonId)) return prev;
      const existingKeys = prev.claimedPassKeys ?? [];
      if (existingKeys.includes(claimKey)) return prev;
      const nextClaimedKeys = [...existingKeys, claimKey];
      const nextClaimed = prev.claimedPassTiers.includes(tier.tier)
        ? prev.claimedPassTiers
        : [...prev.claimedPassTiers, tier.tier];
      const nextUnlocked =
        tier.rewardType === 'vbucks'
          ? prev.unlockedItems
          : Array.from(new Set([...prev.unlockedItems, tier.itemId]));
      const nextVbucks =
        tier.rewardType === 'vbucks' ? prev.vbucks + (tier.vbucksAmount ?? 100) : prev.vbucks;
      const nextLoadout = { ...prev.loadout };
      if (tier.rewardType === 'skin') nextLoadout.skinId = tier.itemId as SkinId;
      else if (tier.rewardType === 'pickaxe') nextLoadout.pickaxeId = tier.itemId as PickaxeId;
      else if (tier.rewardType === 'glider') nextLoadout.gliderId = tier.itemId as GliderId;
      else if (tier.rewardType === 'backgear') nextLoadout.backGearId = tier.itemId;
      else if (tier.rewardType === 'emote') nextLoadout.emoteId = tier.itemId as EmoteId;
      else if (tier.rewardType === 'kicks') nextLoadout.kicksId = tier.itemId;
      else if (tier.rewardType === 'cocktail') nextLoadout.cocktailId = tier.itemId;
      else if (tier.rewardType === 'loading_screen') nextLoadout.loadingScreenId = tier.itemId;
      return {
        ...prev,
        claimedPassTiers: nextClaimed,
        claimedPassKeys: nextClaimedKeys,
        unlockedItems: nextUnlocked,
        vbucks: nextVbucks,
        loadout: nextLoadout,
      };
    });
  };

  const handleBuyItem = (itemId: string, price: number) => {
    // Strictly block buying Battle Pass exclusive items from the Item Shop
    if (getBattlePassItemIds().has(itemId)) return;
    setProfile((prev) => {
      if (prev.unlockedItems.includes(itemId) || prev.vbucks < price) return prev;
      return {
        ...prev,
        vbucks: prev.vbucks - price,
        unlockedItems: [...prev.unlockedItems, itemId],
      };
    });
  };

  const applyBundleLoadout = (base: FighterLoadout, bundle: ShopBundleDef): FighterLoadout => {
    const next = { ...base };
    for (const it of bundle.items) {
      if (it.kind === 'skin') next.skinId = it.itemId as SkinId;
      else if (it.kind === 'pickaxe') next.pickaxeId = it.itemId as PickaxeId;
      else if (it.kind === 'glider') next.gliderId = it.itemId as GliderId;
      else if (it.kind === 'backgear') next.backGearId = it.itemId;
      else if (it.kind === 'aura') next.auraId = it.itemId;
      else if (it.kind === 'kicks') next.kicksId = it.itemId;
      else if (it.kind === 'cocktail') next.cocktailId = it.itemId;
      else if (it.kind === 'loading_screen') next.loadingScreenId = it.itemId;
      else if (it.kind === 'emote') next.emoteId = it.itemId as EmoteId;
    }
    return next;
  };

  const handleBuyBundle = (bundle: ShopBundleDef) => {
    const bpIds = getBattlePassItemIds();
    // Never allow any Battle Pass exclusive item inside a purchasable bundle
    if (bundle.items.some((it) => bpIds.has(it.itemId))) return;
    setProfile((prev) => {
      const allOwned = bundle.items.every((it) => prev.unlockedItems.includes(it.itemId));
      if (allOwned || prev.vbucks < bundle.priceVbucks) return prev;
      const mergedUnlocked = Array.from(
        new Set([...prev.unlockedItems, ...bundle.items.map((it) => it.itemId)]),
      );
      return {
        ...prev,
        vbucks: prev.vbucks - bundle.priceVbucks,
        unlockedItems: mergedUnlocked,
        loadout: applyBundleLoadout(prev.loadout, bundle),
      };
    });
    setInviteBanner({
      tone: 'info',
      text: `Unlocked & equipped ${bundle.name}!`,
    });
  };

  const handleEquipBundle = (bundle: ShopBundleDef) => {
    setProfile((prev) => ({
      ...prev,
      loadout: applyBundleLoadout(prev.loadout, bundle),
    }));
  };

  const handleClaimGifts = () => {
    const allItemIds = pendingGifts.flatMap((b) => b.items.map((i) => i.itemId));
    setProfile((prev) => ({
      ...prev,
      unlockedItems: Array.from(new Set([...prev.unlockedItems, ...allItemIds])),
    }));
    setPendingGifts([]);
    fetch('/api/gifts/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: profile.playerId }),
    }).catch(() => {});
    setInviteBanner({ tone: 'info', text: 'Unwrapped Squad Gifts into your Locker!' });
  };

  const handleAddFriend = async (codeOrId: string): Promise<{ ok: boolean; error?: string }> => {
    try {
      const res = await fetch('/api/friends/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: profile.playerId, targetCodeOrId: codeOrId }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Could not add friend.' };
      if (data.friend) {
        setProfile((prev) => ({
          ...prev,
          friends: prev.friends.some((f) => f.playerId === data.friend.playerId)
            ? prev.friends
            : [...prev.friends, data.friend],
        }));
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while adding friend.' };
    }
  };

  const handleRemoveFriend = (targetPlayerId: string) => {
    setProfile((prev) => ({
      ...prev,
      friends: removeFriendRecord(prev.friends, targetPlayerId),
    }));
    fetch('/api/friends/remove', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ playerId: profile.playerId, targetPlayerId }),
    }).catch(() => {});
  };

  const handleAddFriendFromMatch = async () => {
    if (!outcome) return;
    const code = `FN-${outcome.rivalId.slice(-4).toUpperCase().padEnd(4, '7')}`;
    await fetch('/api/friends/add', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: profile.playerId,
        targetCodeOrId: outcome.rivalId,
        targetSnapshot: {
          playerId: outcome.rivalId,
          friendCode: code,
          callsign: outcome.rivalCallsign,
          accountLevel: outcome.rivalLevel,
          loadout: outcome.rivalLoadout,
        },
      }),
    }).catch(() => {});

    setProfile((prev) => ({
      ...prev,
      friends: prev.friends.some((f) => f.playerId === outcome.rivalId)
        ? prev.friends
        : [
            ...prev.friends,
            {
              playerId: outcome.rivalId,
              friendCode: code,
              callsign: outcome.rivalCallsign,
              accountLevel: outcome.rivalLevel,
              loadout: outcome.rivalLoadout,
            },
          ],
    }));
    setFriendAddedInMatch(true);
  };

  const handleSendGiftCart = async (
    toPlayerId: string,
    items: GiftItem[],
  ): Promise<{ ok: boolean; error?: string }> => {
    const cost = items.reduce((s, x) => s + x.price, 0);
    if (profile.vbucks < cost) return { ok: false, error: 'Insufficient V-Bucks.' };
    try {
      const res = await fetch('/api/gifts/send-batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fromPlayerId: profile.playerId,
          fromCallsign: profile.callsign,
          toPlayerId,
          items,
        }),
      });
      if (!res.ok) return { ok: false, error: 'Server rejected gift bundle.' };
      setProfile((prev) => ({ ...prev, vbucks: Math.max(0, prev.vbucks - cost) }));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Network error while sending gift.' };
    }
  };

  const handleVirtualInput = useCallback((next: Partial<VirtualInputState>) => {
    engineRef.current?.setVirtualInput(next);
  }, []);

  const handleSendChat = useCallback((channel: ChatChannel, rawText: string) => {
    const clean = sanitizeChatText(rawText, 220);
    if (!clean) return;
    if (wsRef.current?.readyState !== WebSocket.OPEN) {
      setInviteBanner({ tone: 'error', text: 'Reconnecting to chat server...' });
      return;
    }
    const clientMsgId = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
    wsRef.current.send(
      JSON.stringify({
        type: 'chat:send',
        clientMsgId,
        channel,
        text: clean,
      }),
    );
  }, []);

  const handleClearUnreadChat = useCallback(() => {
    setUnreadChatCount(0);
  }, []);

  return (
    <div
      data-landscape-forced={forceLandscape ? 'true' : 'false'}
      className={
        forceLandscape
          ? 'fixed top-0 left-0 bg-[#081229] text-slate-100 overflow-hidden'
          : 'fixed inset-0 bg-[#081229] text-slate-100 overflow-hidden'
      }
      style={
        forceLandscape
          ? {
              width: `${viewport.vh}px`,
              height: `${viewport.vw}px`,
              transform: 'rotate(90deg) translateY(-100%)',
              transformOrigin: 'top left',
            }
          : undefined
      }
    >
      {/* Cosmic Purple & Gold Lobby Backdrop (visible behind transparent 3D hero on Title Screen) */}
      {screen === 'title' && (
        <div className="fixed inset-0 z-0 pointer-events-none overflow-hidden bg-[#160726]">
          <img
            src={lobbyCosmicBackdrop}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center opacity-95"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#1A0830]/45 via-transparent to-[#0B0418]/70" />
          {/* Glowing Lobby Stage Pedestals (Center Hero + Flanking Party Slots) */}
          <div className="absolute left-1/2 bottom-[7%] sm:bottom-[8%] -translate-x-1/2 w-[260px] h-[52px] sm:w-[320px] sm:h-[60px] rounded-[50%] bg-white/90 shadow-[0_0_48px_rgba(255,255,255,0.85),0_0_95px_rgba(56,189,248,0.65)] border-[6px] border-[#38BDF8]/80" />
          <div className="hidden lg:block absolute left-[28%] bottom-[13%] -translate-x-1/2 w-[170px] h-[34px] rounded-[50%] bg-[#180D2B]/75 border-2 border-white/25 shadow-[0_0_24px_rgba(192,132,252,0.3)]" />
          <div className="hidden lg:block absolute left-[72%] bottom-[13%] -translate-x-1/2 w-[170px] h-[34px] rounded-[50%] bg-[#180D2B]/75 border-2 border-white/25 shadow-[0_0_24px_rgba(56,189,248,0.35)]" />
        </div>
      )}

      {/* Full-Viewport 3D WebGL Canvas Mount */}
      <div
        ref={canvasMountRef}
        className={
          screen === 'playing'
            ? 'absolute inset-0 z-0 w-full h-full pointer-events-auto'
            : 'fixed inset-0 z-0 w-full h-full pointer-events-none'
        }
        data-testid="fortnite-3d-canvas"
      />

      {/* Fortnite Loading Splash */}
      <LoadingSplash
        visible={showSplash && screen === 'title'}
        loadingScreenId={profile.loadout.loadingScreenId}
      />

      {/* Fortnite Lobby Screen */}
      {screen === 'title' && (
        <TitleScreen
          profile={profile}
          lobbyMode={lobbyMode}
          teamMode={teamMode}
          fill={fill}
          party={party}
          selectedIslandSeed={selectedIslandSeed}
          selectedBotCount={selectedBotCount}
          matchSnapshot={snapshot}
          onlinePlayers={onlinePlayers}
          onlineConnected={onlineConnected}
          incomingInvite={incomingInvite}
          incomingGifts={pendingGifts}
          onSelectMode={setLobbyMode}
          onSelectTeamMode={(tm) => {
            setTeamMode(tm);
            if (party && wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'party:config', teamMode: tm, fill }));
            }
          }}
          onToggleFill={() => {
            const next = !fill;
            setFill(next);
            if (party && wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'party:config', teamMode, fill: next }));
            }
          }}
          onSelectIslandSeed={setSelectedIslandSeed}
          onSelectBotCount={setSelectedBotCount}
          onStartMatch={launchSelectedLobbyMode}
          onOpenWorkshop={(tab = 'outfits', friendId) => {
            setGiftFriendId(friendId ?? null);
            if (tab === 'shop') {
              setWorkshopOpen(false);
              setShopOpen(true);
            } else {
              setShopOpen(false);
              setWorkshopTab(tab);
              setWorkshopOpen(true);
            }
          }}
          onOpenBattlePass={() => {
            setShopOpen(false);
            setWorkshopOpen(false);
            setBattlePassOpen(true);
          }}
          onOpenFriends={() => setFriendsOpen(true)}
          onOpenSettings={() => setSettingsOpen(true)}
          onChallengeFriend={(targetPlayerId) => {
            if (wsRef.current?.readyState !== WebSocket.OPEN) {
              setInviteBanner({ tone: 'error', text: 'Reconnecting to Island server...' });
              return;
            }
            wsRef.current.send(JSON.stringify({ type: 'invite:send', targetPlayerId }));
          }}
          onInviteToParty={(targetPlayerId) => {
            if (wsRef.current?.readyState !== WebSocket.OPEN) {
              setInviteBanner({ tone: 'error', text: 'Reconnecting to Island server...' });
              return;
            }
            const nextTm = teamMode === 'solo' ? 'duo' : teamMode;
            if (teamMode === 'solo') setTeamMode('duo');
            wsRef.current.send(JSON.stringify({ type: 'party:invite', targetPlayerId, teamMode: nextTm, fill }));
          }}
          onTogglePartyReady={() => {
            if (wsRef.current?.readyState !== WebSocket.OPEN || !party) return;
            const me = party.members.find((m) => m.playerId === wsPlayerIdRef.current);
            wsRef.current.send(
              JSON.stringify({
                type: 'party:ready',
                ready: !me?.ready,
                mode: lobbyMode === 'tutorial' ? 'battle_royale' : lobbyMode,
                islandSeed: selectedIslandSeed,
                botCount: selectedBotCount,
              }),
            );
          }}
          onLeaveParty={() => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'party:leave' }));
            }
            setParty(null);
          }}
          onRespondInvite={(accepted) => {
            if (!incomingInvite) return;
            if (incomingInvite.kind === 'party') {
              wsRef.current?.send(
                JSON.stringify({
                  type: 'party:respond',
                  partyId: incomingInvite.partyId,
                  fromPlayerId: incomingInvite.fromPlayerId,
                  accepted,
                }),
              );
            } else {
              wsRef.current?.send(
                JSON.stringify({
                  type: 'invite:respond',
                  fromPlayerId: incomingInvite.fromPlayerId,
                  accepted,
                }),
              );
            }
            setIncomingInvite(null);
          }}
          onClaimGifts={handleClaimGifts}
          onTriggerEmote={() => engineRef.current?.triggerLobbyEmote(profile.loadout.emoteId)}
          onResetTutorial={startTutorial}
          chatMessages={chatMessages}
          unreadChatCount={unreadChatCount}
          wsPlayerId={wsPlayerIdRef.current}
          onSendChat={handleSendChat}
          onClearUnreadChat={handleClearUnreadChat}
        />
      )}

      {/* Active 3D Combat HUD */}
      {screen === 'playing' && (
        <CombatHud
          profile={profile}
          snapshot={snapshot}
          mode={activeMode}
          paused={paused}
          muted={muted}
          phoneMode={phoneMode}
          outcome={outcome}
          portalFlashColor={null}
          onTogglePause={() => {
            setPaused((p) => {
              const next = !p;
              engineRef.current?.setPaused(next);
              return next;
            });
          }}
          onToggleMute={handleToggleMute}
          onToggleLootMode={handleToggleLootMode}
          onRestartMatch={() => {
            const cfg = lastMatchConfigRef.current;
            if (!cfg) return;
            if (cfg.isServerAuthoritative) {
              handleReturnToTitle();
              return;
            }
            setOutcome(null);
            setPaused(false);
            engineRef.current?.startMatch(cfg);
          }}
          onExitToTitle={handleReturnToTitle}
          onSkipTutorial={() => {
            setProfile((prev) => ({ ...prev, tutorialCompleted: true }));
            handleReturnToTitle();
          }}
          onCompleteTutorial={() => engineRef.current?.completeTutorial()}
          onAddFriendFromMatch={handleAddFriendFromMatch}
          onSelectSlot={(slot) => engineRef.current?.setActiveSlot(slot)}
          onSwapSlots={(a, b) => engineRef.current?.swapHotbarSlots(a, b)}
          onAutoSortSlots={(sortMode) => engineRef.current?.autoSortHotbar(sortMode)}
          onMoveSlot={(slot, dir) => engineRef.current?.moveHotbarSlot(slot, dir)}
          onDropSlot={(slot) => engineRef.current?.dropHotbarSlot(slot)}
          onDropActiveSlot={() => engineRef.current?.dropActiveHotbarSlot()}
          onCycleMaterial={() => engineRef.current?.cycleBuildMaterial()}
          onEndMatchEarly={() => engineRef.current?.endMatchEarly()}
          onSetAds={(held) => engineRef.current?.setAdsHeld(held)}
          onSetMapPin={(x, z) => engineRef.current?.setMapPin(x, z)}
          onClearMapPin={() => engineRef.current?.clearMapPin()}
          onTriggerEmote={(emoteId) => engineRef.current?.triggerLobbyEmote(emoteId)}
          friendAddedInMatch={friendAddedInMatch}
          onVirtualInput={handleVirtualInput}
          chatMessages={chatMessages}
          onlinePlayers={onlinePlayers}
          onlineConnected={onlineConnected}
          wsPlayerId={wsPlayerIdRef.current}
          onSendChat={handleSendChat}
          onClearUnreadChat={handleClearUnreadChat}
        />
      )}

      {/* First-Time Display Name Setup (Default Jonesy) */}
      {!profile.onboarded && !showSplash && (
        <OnboardingModal
          initialCallsign={profile.callsign}
          onSubmit={({ callsign }) => {
            setProfile((prev) => ({
              ...prev,
              callsign,
              onboarded: true,
              loadout: sanitizeLoadout(prev.loadout),
            }));
          }}
        />
      )}

      {/* Matchmaking Queue Overlay */}
      <MatchmakingOverlay
        visible={matchmakingActive && screen === 'title'}
        mode={matchmakingMode}
        onlineCount={onlinePlayers.length}
        queueSize={matchmakingQueueSize}
        onlineConnected={onlineConnected}
        participants={[
          {
            id: profile.playerId,
            callsign: profile.callsign,
            team: 1,
            isLocalPlayer: true,
            accountLevel: calculateLevelFromXp(profile.xp).level,
            loadout: profile.loadout,
            spawnIndex: 0,
          },
        ]}
        countdownSeconds={matchmakingCountdown}
        onCancel={handleCancelMatchmaking}
        onDropNow={handleDropNowFromQueue}
      />

      {/* Battle Pass Modal (12 Unique Skins + Gear + V-Bucks) */}
      {battlePassOpen && (
        <SpireMapModal
          profile={profile}
          onClaimTier={handleClaimPassTier}
          onBuyPass={handleBuyPass}
          onBuyLevels={handleBuyPassLevels}
          onEquipSkin={(skinId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, skinId } }))
          }
          onOpenLocker={() => {
            setBattlePassOpen(false);
            setShopOpen(false);
            setWorkshopTab('outfits');
            setWorkshopOpen(true);
          }}
          onOpenShop={() => {
            setBattlePassOpen(false);
            setWorkshopOpen(false);
            setShopOpen(true);
          }}
          onClose={() => setBattlePassOpen(false)}
        />
      )}

      {/* Owned-Only Locker Modal (Strictly separate from Item Shop) */}
      {workshopOpen && (
        <RigWorkshopModal
          profile={profile}
          initialTab={workshopTab}
          onUpdateCallsign={(callsign) =>
            setProfile((prev) => ({ ...prev, callsign }))
          }
          onEquipSkin={(skinId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, skinId } }))
          }
          onEquipPickaxe={(pickaxeId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, pickaxeId } }))
          }
          onEquipGlider={(gliderId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, gliderId } }))
          }
          onEquipBackGear={(backGearId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, backGearId } }))
          }
          onEquipAura={(auraId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, auraId } }))
          }
          onEquipKicks={(kicksId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, kicksId } }))
          }
          onEquipCocktail={(cocktailId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, cocktailId } }))
          }
          onEquipLoadingScreen={(loadingScreenId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, loadingScreenId } }))
          }
          onEquipEmote={(emoteId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, emoteId } }))
          }
          onOpenShop={() => {
            setWorkshopOpen(false);
            setShopOpen(true);
          }}
          onClose={() => setWorkshopOpen(false)}
        />
      )}

      {/* Standalone Fortnite Item Shop Modal (Featured Masonry + 12 Bundles + Huge Catalog) */}
      {shopOpen && (
        <ItemShopModal
          profile={profile}
          initialGiftFriendId={giftFriendId}
          onBuyItem={handleBuyItem}
          onBuyBundle={handleBuyBundle}
          onEquipBundle={handleEquipBundle}
          onEquipSkin={(skinId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, skinId } }))
          }
          onEquipPickaxe={(pickaxeId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, pickaxeId } }))
          }
          onEquipGlider={(gliderId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, gliderId } }))
          }
          onEquipBackGear={(backGearId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, backGearId } }))
          }
          onEquipAura={(auraId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, auraId } }))
          }
          onEquipKicks={(kicksId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, kicksId } }))
          }
          onEquipCocktail={(cocktailId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, cocktailId } }))
          }
          onEquipLoadingScreen={(loadingScreenId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, loadingScreenId } }))
          }
          onEquipEmote={(emoteId) =>
            setProfile((prev) => ({ ...prev, loadout: { ...prev.loadout, emoteId } }))
          }
          onSendGiftCart={handleSendGiftCart}
          onOpenLocker={() => {
            setShopOpen(false);
            setWorkshopTab('outfits');
            setWorkshopOpen(true);
          }}
          onOpenBattlePass={() => {
            setShopOpen(false);
            setBattlePassOpen(true);
          }}
          onClose={() => setShopOpen(false)}
        />
      )}

      {/* Squad / Friends Modal */}
      {friendsOpen && (
        <FriendsModal
          profile={profile}
          onlinePlayers={onlinePlayers}
          onlineConnected={onlineConnected}
          chatMessages={chatMessages}
          wsPlayerId={wsPlayerIdRef.current}
          onSendChat={handleSendChat}
          onClearUnreadChat={handleClearUnreadChat}
          onAddFriend={handleAddFriend}
          onRemoveFriend={handleRemoveFriend}
          onChallengeFriend={(targetPlayerId) => {
            if (wsRef.current?.readyState !== WebSocket.OPEN) {
              setInviteBanner({ tone: 'error', text: 'Reconnecting to Island server...' });
              return;
            }
            wsRef.current.send(JSON.stringify({ type: 'invite:send', targetPlayerId }));
            setFriendsOpen(false);
          }}
          onGiftFriend={(friendId) => {
            setFriendsOpen(false);
            setGiftFriendId(friendId);
            setWorkshopOpen(false);
            setShopOpen(true);
          }}
          onClose={() => setFriendsOpen(false)}
        />
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <SettingsModal
          profile={profile}
          onChangeLootPickupMode={(lootPickupMode) => {
            setProfile((prev) => ({ ...prev, lootPickupMode }));
            engineRef.current?.setLootPickupMode(lootPickupMode);
          }}
          onResetTutorial={startTutorial}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {/* Invite / Status Banner */}
      {inviteBanner && !incomingInvite && (
        <div
          className={`fixed inset-x-3 bottom-3 sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-80 z-50 rounded-xl border px-4 py-3 shadow-2xl animate-banner-in flex items-center justify-between gap-3 ${
            inviteBanner.tone === 'error'
              ? 'border-red-500/50 bg-[#1A1215] text-red-200'
              : 'border-sky-400/50 bg-[#081538] text-sky-200'
          }`}
          role="status"
        >
          <span className="text-xs font-medium">{inviteBanner.text}</span>
          <button
            type="button"
            onClick={() => setInviteBanner(null)}
            className="text-xs font-bold text-slate-300 hover:text-white shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}
