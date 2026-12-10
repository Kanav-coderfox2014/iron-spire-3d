import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CombatHud, PostMatchOutcome } from './components/CombatHud';
import { FighterAvatar } from './components/FighterAvatar';
import { MatchmakingOverlay } from './components/MatchmakingOverlay';
import { OnboardingModal } from './components/OnboardingModal';
import { RigWorkshopModal } from './components/RigWorkshopModal';
import { FriendsModal, PresentRevealModal } from './components/SocialModals';
import { SpireMapModal } from './components/SpireMapModal';
import { TitleScreen } from './components/TitleScreen';
import { Arena3DEngine, MatchStartConfig, VirtualInputState } from './game/arenaEngine';
import { soundEngine } from './game/audio';
import {
  createInitialProfile,
  DEFAULT_LOADOUT,
  SHADOW_PLAYER_HANDLES,
  STRATA,
} from './game/catalog';
import {
  calculateBossEmeraldReward,
  calculateDoubleDownMultiplier,
  calculateSpireRank,
  decodeFightMeDna,
  updateCombatHeuristics,
} from './game/rules';
import {
  BodyFrame,
  CombatSnapshot,
  FighterLoadout,
  GiftBundle,
  GiftItem,
  MatchMode,
  MatchParticipant,
  PlayerProfile,
} from './game/types';

const STORAGE_KEY = 'iron_spire_profile_v1';

function loadOrCreateProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.playerId) {
        const fallback = createInitialProfile(parsed.playerId, parsed.friendCode || 'IRON-1001');
        return {
          ...fallback,
          ...parsed,
          loadout: { ...fallback.loadout, ...(parsed.loadout ?? {}) },
          heuristics: { ...fallback.heuristics, ...(parsed.heuristics ?? {}) },
        };
      }
    }
  } catch {
    // ignore corrupted local storage
  }
  const pid = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const code = `IRON-${Math.floor(1000 + Math.random() * 9000)}`;
  return createInitialProfile(pid, code);
}

const INITIAL_SNAPSHOT: CombatSnapshot = {
  phase: 'active',
  countdownValue: 0,
  timeRemaining: 75,
  playerHp: 100,
  playerMaxHp: 100,
  playerStamina: 100,
  playerArmorBroken: false,
  playerCombo: 0,
  playerRelicUsed: false,
  playerRelicActiveLabel: '',
  rivalName: 'IRONJAW RUSK',
  rivalRank: 500,
  rivalHp: 100,
  rivalMaxHp: 100,
  rivalArmorBroken: false,
  rivalLoadout: DEFAULT_LOADOUT,
  aliveCount: 2,
  totalFighters: 2,
  kills: 0,
  damageDealt: 0,
  parriesLanded: 0,
  winnerId: null,
  winnerCallsign: null,
  tutorialStep: 0,
  tutorialPrompt: '',
  tutorialDone: false,
  bannerMessage: null,
};

function buildShadowLoadout(stratumId: number, seed: number): FighterLoadout {
  const frames: BodyFrame[] = ['boy', 'girl'];
  const colors = ['#1D4ED8', '#991B1B', '#047857', '#B45309', '#312E81', '#3B4252'];
  const cores = ['#F59E0B', '#38BDF8', '#10B981', '#EF4444', '#FACC15'];
  const armors = [
    'unplated',
    'scrapyard_ironclad',
    'cobalt_ceramic',
    'valkyrie_titanium',
    'obsidian_carapace',
    'apex_sovereign',
  ] as const;
  const armorIdx = Math.min(armors.length - 1, Math.floor(stratumId / 9));
  return {
    ...DEFAULT_LOADOUT,
    frame: frames[seed % 2],
    armorId: armors[armorIdx],
    chassisColor: colors[seed % colors.length],
    coreColor: cores[seed % cores.length],
    headgearId: seed % 3 === 0 ? 'hg_winged' : seed % 3 === 1 ? 'hg_oni_horns' : 'hg_none',
    backGearId: stratumId > 15 ? 'bg_thrusters' : 'bg_none',
  };
}

export default function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadOrCreateProfile());
  const [screen, setScreen] = useState<'title' | 'playing'>('title');
  const [selectedStratumId, setSelectedStratumId] = useState<number>(() =>
    loadOrCreateProfile().highestUnlockedStratum,
  );
  const [activeMode, setActiveMode] = useState<MatchMode>('exhibition');
  const [paused, setPaused] = useState(false);
  const [outcome, setOutcome] = useState<PostMatchOutcome | null>(null);
  const [friendAddedInMatch, setFriendAddedInMatch] = useState(false);
  const [portalFlashColor, setPortalFlashColor] = useState<string | null>(null);

  const [snapshot, setSnapshot] = useState<CombatSnapshot>(INITIAL_SNAPSHOT);
  const [muted, setMuted] = useState(false);
  const [volume, setVolume] = useState(0.65);
  const [phoneMode, setPhoneMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768;
  });

  // Modals
  const [spireOpen, setSpireOpen] = useState(false);
  const [workshopOpen, setWorkshopOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);

  // Matchmaking state
  const [matchmaking, setMatchmaking] = useState<{
    mode: 'online_quick' | 'online_brawl';
    stratumId: number;
    secondsRemaining: number;
    roster: MatchParticipant[];
    phaseLabel: string;
  } | null>(null);

  // Online / Social / Gifts
  const [onlinePlayers, setOnlinePlayers] = useState<
    Array<{
      playerId: string;
      friendCode: string;
      callsign: string;
      spireRank: number;
      stratum: number;
      loadout: FighterLoadout;
      online: boolean;
      inMatch?: boolean;
    }>
  >([]);
  const [incomingInvite, setIncomingInvite] = useState<{
    fromPlayerId: string;
    fromCallsign: string;
    fromRank: number;
    stratumId: number;
    fromLoadout: FighterLoadout;
  } | null>(null);
  const [pendingGifts, setPendingGifts] = useState<GiftBundle[]>([]);
  const [fightMeChallenge, setFightMeChallenge] = useState<ReturnType<typeof decodeFightMeDna>>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Arena3DEngine | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const lastMatchConfigRef = useRef<MatchStartConfig | null>(null);

  // Persist profile locally and sync to server
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    } catch {
      // ignore quota errors
    }
    fetch('/api/player/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        playerId: profile.playerId,
        friendCode: profile.friendCode,
        callsign: profile.callsign,
        spireRank: profile.spireRank,
        stratum: profile.highestUnlockedStratum,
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
  }, [profile]);

  // Sync body dataset state for testability and game shell hygiene
  useEffect(() => {
    if (screen === 'title') {
      document.body.dataset.state = 'title';
    } else if (outcome) {
      document.body.dataset.state = 'gameover';
    } else if (paused) {
      document.body.dataset.state = 'paused';
    } else {
      document.body.dataset.state = 'playing';
    }
  }, [screen, paused, outcome]);

  // Parse ?fightme= URL DNA (preventing self-fighting)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const dna = params.get('fightme');
    if (dna) {
      const decoded = decodeFightMeDna(dna);
      if (decoded && decoded.playerId !== profileRef.current.playerId) {
        setFightMeChallenge(decoded);
      }
    }
  }, []);

  // Mount Three.js 3D Arena Engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;
    const engine = new Arena3DEngine(mount, (snap) => {
      setSnapshot(snap);
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const launchMatch = useCallback(
    (
      mode: MatchMode,
      stratumId: number,
      participants: MatchParticipant[],
      options?: { initialHpRatio?: number; isServerAuthoritative?: boolean },
    ) => {
      const engine = engineRef.current;
      if (!engine) return;
      setSpireOpen(false);
      setWorkshopOpen(false);
      setFriendsOpen(false);
      setMatchmaking(null);
      setOutcome(null);
      setPaused(false);
      setFriendAddedInMatch(false);
      setActiveMode(mode);
      setScreen('playing');

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }

      const stratum = STRATA.find((s) => s.id === stratumId) ?? STRATA[0];
      const matchCfg: MatchStartConfig = {
        mode,
        stratumId,
        participants,
        initialHpRatio: options?.initialHpRatio,
        isServerAuthoritative: options?.isServerAuthoritative,
        onSendInput: options?.isServerAuthoritative
          ? (input) => {
              if (wsRef.current?.readyState === WebSocket.OPEN) {
                wsRef.current.send(JSON.stringify({ type: 'match:input', ...input }));
              }
            }
          : undefined,
        onPortalFlash: (color) => {
          setPortalFlashColor(color);
          setTimeout(() => setPortalFlashColor(null), 380);
        },
        onMatchEnd: (res) => {
          if (mode === 'tutorial') {
            setProfile((prev) => ({ ...prev, tutorialCompleted: true }));
            setScreen('title');
            engine.startExhibition(stratumId, profileRef.current.loadout);
            return;
          }

          const p = profileRef.current;
          const isBoss = mode === 'spire_boss';
          let credsEarned = 0;
          let emeraldsEarned = 0;

          setProfile((prev) => {
            const nextHeuristics = updateCombatHeuristics(prev.heuristics, {
              ...res.heuristicsSample,
              won: res.won,
              limbKo: res.limbKo,
              knockdown: res.knockdown,
              rivalCallsign: res.rivalCallsign,
            });

            if (!res.won) {
              return {
                ...prev,
                pocketCreds: 0,
                doubleDownStreak: 0,
                heuristics: nextHeuristics,
              };
            }

            if (mode === 'spire_duel' || mode === 'spire_boss') {
              const mult = calculateDoubleDownMultiplier(prev.doubleDownStreak);
              credsEarned = Math.round(stratum.baseCreds * mult * (isBoss ? 1.5 : 1));
              const prevWins = prev.stratumWins[stratumId] ?? 0;
              const nextWins = { ...prev.stratumWins, [stratumId]: prevWins + 1 };

              let nextCleared = prev.highestClearedStratum;
              let nextUnlocked = prev.highestUnlockedStratum;
              let nextBosses = prev.bossesDefeated;

              if (isBoss) {
                emeraldsEarned = calculateBossEmeraldReward(stratumId);
                if (!nextBosses.includes(stratumId)) {
                  nextBosses = [...nextBosses, stratumId];
                }
                nextCleared = Math.max(nextCleared, stratumId);
                nextUnlocked = Math.min(50, Math.max(nextUnlocked, stratumId + 1));
              }

              return {
                ...prev,
                pocketCreds: prev.pocketCreds + credsEarned,
                emeralds: prev.emeralds + emeraldsEarned,
                stratumWins: nextWins,
                highestClearedStratum: nextCleared,
                highestUnlockedStratum: nextUnlocked,
                bossesDefeated: nextBosses,
                spireRank: calculateSpireRank(nextCleared),
                heuristics: nextHeuristics,
              };
            }

            // Online / Friend / Fight Me wins award Safe Creds directly
            credsEarned = Math.round(stratum.baseCreds * 1.2);
            return {
              ...prev,
              safeCreds: prev.safeCreds + credsEarned,
              heuristics: nextHeuristics,
            };
          });

          setOutcome({
            won: res.won,
            mode,
            stratumId,
            isBossMatch: isBoss,
            credsEarned,
            emeraldsEarned,
            rivalId: res.rivalId,
            rivalCallsign: res.rivalCallsign,
            rivalRank: res.rivalRank,
            rivalLoadout: res.rivalLoadout,
            damageDealt: res.damageDealt,
            parriesLanded: res.parriesLanded,
            hpRatioRemaining: res.hpRatioRemaining,
          });
        },
      };

      lastMatchConfigRef.current = matchCfg;
      engine.startMatch(matchCfg);
    },
    [],
  );

  // Connect WebSocket /ws
  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws`;
    let ws: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        const p = profileRef.current;
        ws?.send(
          JSON.stringify({
            type: 'auth',
            playerId: p.playerId,
            friendCode: p.friendCode,
            callsign: p.callsign,
            spireRank: p.spireRank,
            stratum: p.highestUnlockedStratum,
            loadout: p.loadout,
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
          setOnlinePlayers(msg.players);
        } else if (msg.type === 'invite:incoming') {
          setIncomingInvite({
            fromPlayerId: String(msg.fromPlayerId),
            fromCallsign: String(msg.fromCallsign),
            fromRank: Number(msg.fromRank) || 250,
            stratumId: Number(msg.stratumId) || 1,
            fromLoadout: (msg.fromLoadout as FighterLoadout) ?? DEFAULT_LOADOUT,
          });
        } else if (msg.type === 'match:start') {
          const parts = (msg.participants as Array<{
            id: string;
            callsign: string;
            spireRank: number;
            loadout: FighterLoadout;
            spawnIndex: number;
          }>).map((pt) => ({
            ...pt,
            team: pt.id === profileRef.current.playerId ? 1 : 2,
            isLocalPlayer: pt.id === profileRef.current.playerId,
          }));
          launchMatch(
            (msg.mode as MatchMode) || 'online_quick',
            Number(msg.stratumId) || 1,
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
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = setTimeout(connect, 3000);
        }
      };
    };

    connect();
    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [launchMatch]);

  // Match Actions
  const startSpireDuel = useCallback(
    (stratumId: number, hpRatio = 1.0) => {
      const p = profileRef.current;
      const stratum = STRATA.find((s) => s.id === stratumId) ?? STRATA[0];
      const handle = SHADOW_PLAYER_HANDLES[(stratumId + p.heuristics.matchesLogged) % SHADOW_PLAYER_HANDLES.length];
      launchMatch(
        'spire_duel',
        stratumId,
        [
          {
            id: p.playerId,
            callsign: p.callsign,
            team: 1,
            isLocalPlayer: true,
            spireRank: p.spireRank,
            loadout: p.loadout,
            spawnIndex: 0,
          },
          {
            id: `spire_rival_${stratumId}`,
            callsign: handle,
            team: 2,
            isLocalPlayer: false,
            spireRank: Math.max(2, 500 - stratum.id * 9),
            loadout: buildShadowLoadout(stratumId, stratumId * 7),
            spawnIndex: 1,
          },
        ],
        { initialHpRatio: hpRatio },
      );
    },
    [launchMatch],
  );

  const startBossContract = useCallback(
    (stratumId: number) => {
      const p = profileRef.current;
      const stratum = STRATA.find((s) => s.id === stratumId) ?? STRATA[0];
      launchMatch('spire_boss', stratumId, [
        {
          id: p.playerId,
          callsign: p.callsign,
          team: 1,
          isLocalPlayer: true,
          spireRank: p.spireRank,
          loadout: p.loadout,
          spawnIndex: 0,
        },
        {
          id: `boss_${stratumId}`,
          callsign: stratum.bossName,
          team: 2,
          isLocalPlayer: false,
          isBoss: true,
          spireRank: Math.max(1, 500 - stratumId * 10),
          loadout: {
            ...buildShadowLoadout(stratumId, stratumId * 13),
            armorId: stratumId >= 35 ? 'apex_sovereign' : 'obsidian_carapace',
            headgearId: 'hg_apex_crown',
            auraId: 'aura_sovereign',
          },
          spawnIndex: 1,
        },
      ]);
    },
    [launchMatch],
  );

  const startTutorial = useCallback(() => {
    const p = profileRef.current;
    launchMatch('tutorial', 1, [
      {
        id: p.playerId,
        callsign: p.callsign,
        team: 1,
        isLocalPlayer: true,
        spireRank: p.spireRank,
        loadout: p.loadout,
        spawnIndex: 0,
      },
      {
        id: 'trainer_ai',
        callsign: '@TRAINER_AI',
        team: 2,
        isLocalPlayer: false,
        spireRank: 100,
        loadout: {
          ...DEFAULT_LOADOUT,
          chassisColor: '#1D4ED8',
          coreColor: '#38BDF8',
          armorId: 'cobalt_ceramic',
        },
        spawnIndex: 1,
      },
    ]);
  }, [launchMatch]);

  // Matchmaking Loading Flow (up to 10s searching for live humans, fills seamlessly with Shadow Fighters)
  const beginMatchmaking = useCallback(
    (mode: 'online_quick' | 'online_brawl') => {
      const p = profileRef.current;
      const stratumId =
        mode === 'online_brawl'
          ? selectedStratumId
          : STRATA[Math.floor(Math.random() * Math.min(50, p.highestUnlockedStratum + 8))].id;
      const localParticipant: MatchParticipant = {
        id: p.playerId,
        callsign: p.callsign,
        team: 1,
        isLocalPlayer: true,
        spireRank: p.spireRank,
        loadout: p.loadout,
        spawnIndex: 0,
      };
      setMatchmaking({
        mode,
        stratumId,
        secondsRemaining: 10,
        roster: [localParticipant],
        phaseLabel: 'Connecting to Spire WebSocket Relay...',
      });
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'queue:join', mode, stratumId }));
      }
    },
    [selectedStratumId],
  );

  const deployMatchmakingRoster = useCallback(
    (current: NonNullable<typeof matchmaking>) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'queue:leave' }));
      }
      const p = profileRef.current;
      const needed = current.mode === 'online_brawl' ? 4 : 2;
      const roster: MatchParticipant[] = [
        {
          id: p.playerId,
          callsign: p.callsign,
          team: 1,
          isLocalPlayer: true,
          spireRank: p.spireRank,
          loadout: p.loadout,
          spawnIndex: 0,
        },
      ];
      for (let i = 1; i < needed; i++) {
        const handle =
          SHADOW_PLAYER_HANDLES[(current.stratumId + i * 5) % SHADOW_PLAYER_HANDLES.length];
        roster.push({
          id: `arena_rival_${i}_${Date.now()}`,
          callsign: handle,
          team: i + 1,
          isLocalPlayer: false,
          spireRank: Math.max(12, 420 - current.stratumId * 6 - i * 17),
          loadout: buildShadowLoadout(current.stratumId, current.stratumId + i * 11),
          spawnIndex: i,
        });
      }
      launchMatch(current.mode, current.stratumId, roster);
    },
    [launchMatch],
  );

  // Matchmaking countdown ticker
  useEffect(() => {
    if (!matchmaking) return;
    const timer = setInterval(() => {
      setMatchmaking((prev) => {
        if (!prev) return null;
        const nextSec = prev.secondsRemaining - 1;
        const needed = prev.mode === 'online_brawl' ? 4 : 2;
        let nextRoster = prev.roster;
        let phaseLabel = 'Scanning live online fighters...';

        if (nextSec <= 6 && nextRoster.length < needed) {
          const idx = nextRoster.length;
          const handle =
            SHADOW_PLAYER_HANDLES[(prev.stratumId + idx * 5) % SHADOW_PLAYER_HANDLES.length];
          nextRoster = [
            ...nextRoster,
            {
              id: `queued_rival_${idx}`,
              callsign: handle,
              team: idx + 1,
              isLocalPlayer: false,
              spireRank: Math.max(15, 380 - prev.stratumId * 5 - idx * 19),
              loadout: buildShadowLoadout(prev.stratumId, prev.stratumId + idx * 11),
              spawnIndex: idx,
            },
          ];
          phaseLabel = 'Locking arena combatants into 3D crucible...';
        }
        if (nextSec <= 2) {
          phaseLabel = 'Compiling arena shaders & spawning portals...';
        }
        if (nextSec <= 0) {
          setTimeout(() => deployMatchmakingRoster({ ...prev, roster: nextRoster }), 0);
          return null;
        }
        return { ...prev, secondsRemaining: nextSec, roster: nextRoster, phaseLabel };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [matchmaking, deployMatchmakingRoster]);

  // Global Keyboard Shortcuts (P/Esc Pause, R Restart, M Mute, Enter/Space Start on Title)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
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
        profileRef.current.onboarded &&
        !spireOpen &&
        !workshopOpen &&
        !friendsOpen &&
        !matchmaking &&
        (e.code === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault();
        startSpireDuel(selectedStratumId);
        return;
      }

      if (screen === 'playing') {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          setPaused((p) => {
            const next = !p;
            engineRef.current?.setPaused(next);
            return next;
          });
        } else if (e.code === 'KeyR' && lastMatchConfigRef.current) {
          setOutcome(null);
          setPaused(false);
          engineRef.current?.startMatch(lastMatchConfigRef.current);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, spireOpen, workshopOpen, friendsOpen, matchmaking, selectedStratumId, startSpireDuel]);

  // Support ?autostart=1
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      setProfile((prev) => ({ ...prev, onboarded: true, tutorialCompleted: true }));
      setTimeout(() => startSpireDuel(1), 120);
    }
  }, [startSpireDuel]);

  const handleToggleMute = () => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  };

  const handleVolumeChange = (vol: number) => {
    setVolume(vol);
    if (vol > 0 && muted) {
      setMuted(false);
      soundEngine.setMuted(false);
    }
    soundEngine.setVolume(vol);
  };

  const handleReturnToTitle = () => {
    setPaused(false);
    setOutcome(null);
    setScreen('title');
    setActiveMode('exhibition');
    engineRef.current?.startExhibition(selectedStratumId, profile.loadout);
  };

  const handleUnwrapGifts = async () => {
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
  };

  const handleAddFriendByCode = async (code: string): Promise<string | null> => {
    try {
      const res = await fetch('/api/friends/add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playerId: profile.playerId, targetCodeOrId: code }),
      });
      const data = await res.json();
      if (!res.ok) return data.error || 'Could not add friend.';
      if (data.friend) {
        setProfile((prev) => ({
          ...prev,
          friends: prev.friends.some((f) => f.playerId === data.friend.playerId)
            ? prev.friends
            : [...prev.friends, data.friend],
        }));
      }
      return null;
    } catch {
      return 'Network error while adding friend.';
    }
  };

  const handleAddFriendFromMatch = async () => {
    if (!outcome) return;
    const code = `IRON-${outcome.rivalId.slice(-4).toUpperCase().padEnd(4, '7')}`;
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
          spireRank: outcome.rivalRank,
          stratum: outcome.stratumId,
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
              spireRank: outcome.rivalRank,
              stratum: outcome.stratumId,
              loadout: outcome.rivalLoadout,
            },
          ],
    }));
    setFriendAddedInMatch(true);
  };

  const handleSendGiftBatch = async (toPlayerId: string, items: GiftItem[]): Promise<boolean> => {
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
      return res.ok;
    } catch {
      return false;
    }
  };

  const handleVirtualInput = useCallback((next: Partial<VirtualInputState>) => {
    engineRef.current?.setVirtualInput(next);
  }, []);

  return (
    <div className="relative min-h-screen w-full bg-[#0B0D11] text-slate-100">
      {/* Isolated Full-Viewport 3D WebGL Canvas Mount */}
      <div
        ref={canvasMountRef}
        className="fixed inset-0 z-0 w-full h-full"
        data-testid="iron-spire-3d-canvas"
      />

      {/* Title Screen */}
      {screen === 'title' && (
        <TitleScreen
          profile={profile}
          selectedStratumId={selectedStratumId}
          onlineCount={onlinePlayers.length}
          phoneMode={phoneMode}
          muted={muted}
          volume={volume}
          fightMeBanner={
            fightMeChallenge
              ? `Challenger Ready: ${fightMeChallenge.callsign} (Rank #${fightMeChallenge.spireRank})`
              : null
          }
          onTogglePhoneMode={() => setPhoneMode((p) => !p)}
          onToggleMute={handleToggleMute}
          onVolumeChange={handleVolumeChange}
          onEnterPit={() => startSpireDuel(selectedStratumId)}
          onOnlineQuick={() => beginMatchmaking('online_quick')}
          onOnlineBrawl={() => beginMatchmaking('online_brawl')}
          onOpenFriends={() => setFriendsOpen(true)}
          onOpenSpireMap={() => setSpireOpen(true)}
          onOpenWorkshop={() => setWorkshopOpen(true)}
          onStartTutorial={startTutorial}
          onFightMeLaunch={
            fightMeChallenge
              ? () => {
                  const ch = fightMeChallenge;
                  setFightMeChallenge(null);
                  launchMatch('fight_me', ch.stratum, [
                    {
                      id: profile.playerId,
                      callsign: profile.callsign,
                      team: 1,
                      isLocalPlayer: true,
                      spireRank: profile.spireRank,
                      loadout: profile.loadout,
                      spawnIndex: 0,
                    },
                    {
                      id: ch.playerId,
                      callsign: ch.callsign,
                      team: 2,
                      isLocalPlayer: false,
                      spireRank: ch.spireRank,
                      loadout: ch.loadout,
                      heuristics: ch.heuristics,
                      spawnIndex: 1,
                    },
                  ]);
                }
              : undefined
          }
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
          portalFlashColor={portalFlashColor}
          onTogglePause={() => {
            setPaused((p) => {
              const next = !p;
              engineRef.current?.setPaused(next);
              return next;
            });
          }}
          onToggleMute={handleToggleMute}
          onRestartMatch={() => {
            if (lastMatchConfigRef.current) {
              setOutcome(null);
              setPaused(false);
              engineRef.current?.startMatch(lastMatchConfigRef.current);
            }
          }}
          onExitToTitle={handleReturnToTitle}
          onSkipTutorial={() => {
            setProfile((prev) => ({ ...prev, tutorialCompleted: true }));
            handleReturnToTitle();
          }}
          onCompleteTutorial={() => engineRef.current?.completeTutorial()}
          onCashOut={() => {
            setProfile((prev) => ({
              ...prev,
              safeCreds: prev.safeCreds + prev.pocketCreds,
              pocketCreds: 0,
              doubleDownStreak: 0,
            }));
            handleReturnToTitle();
          }}
          onDoubleDown={() => {
            setProfile((prev) => ({
              ...prev,
              doubleDownStreak: Math.min(3, prev.doubleDownStreak + 1),
            }));
            startSpireDuel(selectedStratumId, 0.65);
          }}
          onAddFriendFromMatch={handleAddFriendFromMatch}
          friendAddedInMatch={friendAddedInMatch}
          onVirtualInput={handleVirtualInput}
        />
      )}

      {/* Mandatory First-Login Onboarding Modal */}
      {!profile.onboarded && (
        <OnboardingModal
          initialCallsign={profile.callsign}
          initialBirthYear={profile.birthYear}
          initialFrame={profile.loadout.frame}
          onSubmit={({ callsign, birthYear, frame }) => {
            setProfile((prev) => ({
              ...prev,
              callsign,
              birthYear,
              onboarded: true,
              loadout: { ...prev.loadout, frame },
            }));
            setTimeout(() => startTutorial(), 80);
          }}
        />
      )}

      {/* Matchmaking Loading Screen */}
      {matchmaking && (
        <MatchmakingOverlay
          mode={matchmaking.mode}
          stratumId={matchmaking.stratumId}
          secondsRemaining={matchmaking.secondsRemaining}
          roster={matchmaking.roster}
          phaseLabel={matchmaking.phaseLabel}
          onCancel={() => {
            if (wsRef.current?.readyState === WebSocket.OPEN) {
              wsRef.current.send(JSON.stringify({ type: 'queue:leave' }));
            }
            setMatchmaking(null);
          }}
          onDeployNow={() => deployMatchmakingRoster(matchmaking)}
        />
      )}

      {/* Modals */}
      {spireOpen && (
        <SpireMapModal
          profile={profile}
          selectedStratumId={selectedStratumId}
          onSelectStratum={(id) => setSelectedStratumId(id)}
          onStartDuel={(id) => startSpireDuel(id)}
          onStartBoss={(id) => startBossContract(id)}
          onClose={() => setSpireOpen(false)}
        />
      )}

      {workshopOpen && (
        <RigWorkshopModal
          profile={profile}
          onUpdateProfile={(updater) => setProfile(updater)}
          onSendGiftBatch={handleSendGiftBatch}
          onClose={() => {
            setWorkshopOpen(false);
            if (screen === 'title') {
              engineRef.current?.startExhibition(selectedStratumId, profile.loadout);
            }
          }}
        />
      )}

      {friendsOpen && (
        <FriendsModal
          profile={profile}
          onlinePlayers={onlinePlayers}
          onAddFriendByCode={handleAddFriendByCode}
          onChallengeFriend={(targetPlayerId, stratumId) => {
            wsRef.current?.send(
              JSON.stringify({ type: 'invite:send', targetPlayerId, stratumId }),
            );
          }}
          onToggleFavoriteArena={(id) =>
            setProfile((prev) => ({
              ...prev,
              favoriteArenas: prev.favoriteArenas.includes(id)
                ? prev.favoriteArenas.filter((a) => a !== id)
                : [...prev.favoriteArenas, id],
            }))
          }
          onClose={() => setFriendsOpen(false)}
        />
      )}

      {/* Live Incoming 1v1 Friend Duel Invite */}
      {incomingInvite && (
        <div
          className="fixed bottom-5 right-5 z-50 w-80 rounded-xl border border-amber-500/50 bg-[#12161F] p-4 shadow-2xl animate-modal-enter"
          role="dialog"
          aria-label="Incoming Duel Challenge"
        >
          <div className="flex items-center gap-3">
            <FighterAvatar loadout={incomingInvite.fromLoadout} size={42} />
            <div>
              <div className="text-xs font-mono-tabular text-amber-400">LIVE 1v1 DUEL INVITE</div>
              <div className="font-display text-xl font-bold text-white">
                {incomingInvite.fromCallsign} (#{incomingInvite.fromRank})
              </div>
              <div className="text-xs text-slate-400">
                Arena: Stratum {incomingInvite.stratumId}
              </div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                wsRef.current?.send(
                  JSON.stringify({
                    type: 'invite:respond',
                    fromPlayerId: incomingInvite.fromPlayerId,
                    stratumId: incomingInvite.stratumId,
                    accepted: true,
                  }),
                );
                setIncomingInvite(null);
              }}
              className="rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0B0D11] py-2 text-xs font-extrabold cursor-pointer"
            >
              Accept Duel
            </button>
            <button
              type="button"
              onClick={() => {
                wsRef.current?.send(
                  JSON.stringify({
                    type: 'invite:respond',
                    fromPlayerId: incomingInvite.fromPlayerId,
                    stratumId: incomingInvite.stratumId,
                    accepted: false,
                  }),
                );
                setIncomingInvite(null);
              }}
              className="rounded-lg border border-white/15 text-slate-300 py-2 text-xs font-semibold cursor-pointer"
            >
              Decline
            </button>
          </div>
        </div>
      )}

      {/* Giant Interactive Present Box Reveal Modal */}
      {pendingGifts.length > 0 && profile.onboarded && (
        <PresentRevealModal bundles={pendingGifts} onUnwrapAll={handleUnwrapGifts} />
      )}
    </div>
  );
}
