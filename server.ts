import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { DEFAULT_LOADOUT } from './src/game/catalog';
import {
  appendUniqueChatMessage,
  applyFortniteConsumable,
  applyHealConsumable,
  applyShieldAndHpDamage,
  computeFighterStats,
  computeNextLaserRadius,
  createStartingCombatState,
  findAimAssistTarget,
  generateArenaLayout,
  getBuildPieceSurfaceY,
  getGunDef,
  getTerrainHeightAt,
  LASER_MIN_RADIUS,
  LASER_SHRINK_PER_SEC,
  performMagReload,
  resolveBuildPieceHorizontal,
  sanitizeChatText,
  sanitizeLoadout,
  traceBulletSegment,
} from './src/game/rules';
import {
  BuildShape,
  BuiltWallSegment,
  ChatChannel,
  ChatMessage,
  FighterLoadout,
  GiftBundle,
  GiftItem,
  GunId,
  HealItemId,
  LootPickupMode,
  LootSpawn,
  MovementItemId,
  PartyMember,
  PartyState,
  TeamMode,
} from './src/game/types';

interface StoredPlayer {
  playerId: string;
  friendCode: string;
  callsign: string;
  accountLevel: number;
  loadout: FighterLoadout;
  friends: string[];
  updatedAt: number;
}

interface PersistedDb {
  players: Record<string, StoredPlayer>;
  gifts: GiftBundle[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'fortnite_island_db.json');

function loadDb(): PersistedDb {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      return {
        players: parsed.players ?? {},
        gifts: Array.isArray(parsed.gifts) ? parsed.gifts : [],
      };
    }
  } catch {
    // ignore corrupt db and re-init
  }
  return { players: {}, gifts: [] };
}

function saveDb(db: PersistedDb): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
  } catch {
    // ignore disk errors in read-only environments
  }
}

const db = loadDb();

interface LiveClient {
  ws: WebSocket;
  missedPongs: number;
  playerId: string;
  basePlayerId: string;
  friendCode: string;
  callsign: string;
  accountLevel: number;
  loadout: FighterLoadout;
  friendIds: Set<string>;
  roomId: string | null;
}

interface RoomFighterState {
  playerId: string;
  callsign: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  hp: number;
  maxHp: number;
  shield: number;
  stamina: number;
  action: 'idle' | 'run' | 'jump' | 'light' | 'heavy' | 'shoot' | 'reload' | 'heal' | 'grapple' | 'dash' | 'parry' | 'stun' | 'ko' | 'skydive' | 'glider' | 'pickaxe' | 'slide' | 'build';
  actionTimer: number;
  actionDuration: number;
  attackIndex: number;
  parryTimer: number;
  stunTimer: number;
  knockbackTimer: number;
  grounded: number | boolean;
  combo: number;
  gunId: GunId | null;
  magAmmo: number;
  reserveAmmo: number;
  fireCooldown: number;
  reloading: boolean;
  reloadTimer: number;
  movementItem: MovementItemId;
  grapplerCharges: number;
  bunkerCharges: number;
  bandages: number;
  healRocks: number;
  buildCharges: number;
  buildCooldown: number;
  buildShape: BuildShape;
  lootPickupMode: LootPickupMode;
  loadout: FighterLoadout;
}

interface RoomLootState extends LootSpawn {
  active: boolean;
  respawnTimer: number;
}

interface MatchRoom {
  roomId: string;
  islandSeed: number;
  mode: 'battle_royale' | 'zero_build' | 'reload' | 'friend_duel';
  phase: 'countdown' | 'active' | 'finished';
  countdown: number;
  laserRadius: number;
  fighters: Map<string, RoomFighterState>;
  loot: RoomLootState[];
  builtWalls: BuiltWallSegment[];
  layout: ReturnType<typeof generateArenaLayout>;
  wallCounter: number;
  winnerId: string | null;
  interval: NodeJS.Timeout | null;
}

const clientsBySocket = new Map<WebSocket, LiveClient>();
const clientsByPlayerId = new Map<string, LiveClient>();
const quickQueue: Array<{ playerId: string; mode: 'battle_royale' | 'zero_build' | 'reload' }> = [];
const rooms = new Map<string, MatchRoom>();
interface ServerParty {
  partyId: string;
  leaderId: string;
  teamMode: TeamMode;
  fill: boolean;
  members: Map<string, { playerId: string; callsign: string; accountLevel: number; loadout: FighterLoadout; ready: boolean }>;
}
const parties = new Map<string, ServerParty>();
const partyIdByPlayerId = new Map<string, string>();
let chatHistory: ChatMessage[] = [];
const seenClientChatKeys = new Map<string, number>();

function serializeParty(p: ServerParty): PartyState {
  const members: PartyMember[] = Array.from(p.members.values()).map((m) => ({
    playerId: m.playerId,
    callsign: m.callsign,
    accountLevel: m.accountLevel,
    loadout: m.loadout,
    ready: m.ready,
    isLeader: m.playerId === p.leaderId,
  }));
  return {
    partyId: p.partyId,
    leaderId: p.leaderId,
    teamMode: p.teamMode,
    fill: p.fill,
    members,
  };
}

function broadcastPartyUpdate(p: ServerParty): void {
  const payload = { type: 'party:update', party: serializeParty(p) };
  for (const pid of p.members.keys()) {
    const c = clientsByPlayerId.get(pid);
    if (c) sendJson(c.ws, payload);
  }
}

function removePlayerFromParty(playerId: string): void {
  const pid = partyIdByPlayerId.get(playerId);
  if (!pid) return;
  partyIdByPlayerId.delete(playerId);
  const p = parties.get(pid);
  const leaver = clientsByPlayerId.get(playerId);
  if (leaver) sendJson(leaver.ws, { type: 'party:update', party: null });
  if (!p) return;
  p.members.delete(playerId);
  if (p.members.size === 0) {
    parties.delete(pid);
    return;
  }
  if (p.leaderId === playerId) {
    const nextLeader = p.members.keys().next().value;
    if (nextLeader) p.leaderId = nextLeader;
  }
  broadcastPartyUpdate(p);
}

function getOrCreateParty(leader: LiveClient, teamMode: TeamMode = 'duo', fill = true): ServerParty {
  const existingId = partyIdByPlayerId.get(leader.playerId);
  if (existingId && parties.has(existingId)) {
    return parties.get(existingId)!;
  }
  const partyId = `pty_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const party: ServerParty = {
    partyId,
    leaderId: leader.playerId,
    teamMode,
    fill,
    members: new Map([
      [
        leader.playerId,
        {
          playerId: leader.playerId,
          callsign: leader.callsign,
          accountLevel: leader.accountLevel,
          loadout: leader.loadout,
          ready: false,
        },
      ],
    ]),
  };
  parties.set(partyId, party);
  partyIdByPlayerId.set(leader.playerId, partyId);
  return party;
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function areSquadPeers(a: LiveClient | null, bBaseId: string, b?: LiveClient | null): boolean {
  const aBaseId = a?.basePlayerId ?? '';
  if (!aBaseId || !bBaseId) return false;
  if (aBaseId === bBaseId) return true;
  if (a?.friendIds.has(bBaseId) || b?.friendIds.has(aBaseId)) return true;
  const pa = db.players[aBaseId];
  const pb = db.players[bBaseId];
  return Boolean(pa?.friends.includes(bBaseId) || pb?.friends.includes(aBaseId));
}

function getOnlineSnapshot() {
  return Array.from(clientsByPlayerId.values()).map((c) => ({
    playerId: c.playerId,
    basePlayerId: c.basePlayerId,
    friendCode: c.friendCode,
    callsign: c.callsign,
    accountLevel: c.accountLevel,
    loadout: c.loadout,
    online: true,
    inMatch: Boolean(c.roomId),
  }));
}

function broadcastOnlineList(): void {
  const list = getOnlineSnapshot();
  for (const client of clientsByPlayerId.values()) {
    sendJson(client.ws, { type: 'online:list', players: list });
  }
}

function createServerRoom(
  playerIds: string[],
  mode: 'battle_royale' | 'zero_build' | 'reload' | 'friend_duel',
): MatchRoom | null {
  const islandSeed = 1 + Math.floor(Math.random() * 6);
  const layout = generateArenaLayout(islandSeed, { compact: mode === 'reload' });
  const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const fighters = new Map<string, RoomFighterState>();

  const uniqueIds = Array.from(new Set(playerIds));
  uniqueIds.forEach((pid, idx) => {
    const qIdx = quickQueue.findIndex((q) => q.playerId === pid);
    if (qIdx !== -1) quickQueue.splice(qIdx, 1);
    const client = clientsByPlayerId.get(pid);
    if (!client) return;
    const sp = layout.spawnPoints[idx % layout.spawnPoints.length];
    const start = createStartingCombatState();
    client.roomId = roomId;
    fighters.set(pid, {
      playerId: pid,
      callsign: client.callsign,
      x: sp.x,
      y: sp.y,
      z: sp.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: sp.yaw,
      hp: start.hp,
      maxHp: start.maxHp,
      shield: start.shield,
      stamina: 100,
      action: 'idle',
      actionTimer: 0,
      actionDuration: 0.35,
      attackIndex: 0,
      parryTimer: 0,
      stunTimer: 0,
      knockbackTimer: 0,
      grounded: true,
      combo: 0,
      gunId: null,
      magAmmo: 0,
      reserveAmmo: 0,
      fireCooldown: 0,
      reloading: false,
      reloadTimer: 0,
      movementItem: 'grappler',
      grapplerCharges: 0,
      bunkerCharges: 0,
      bandages: 0,
      healRocks: 0,
      buildCharges: 0,
      buildCooldown: 0,
      buildShape: 'wall',
      lootPickupMode: 'manual',
      loadout: sanitizeLoadout(client.loadout),
    });
  });

  if (fighters.size < 2) return null;

  const room: MatchRoom = {
    roomId,
    islandSeed,
    mode,
    phase: 'countdown',
    countdown: 3,
    laserRadius: layout.laserStartRadius,
    fighters,
    loot: layout.lootSpawns.map((l) => ({ ...l, active: true, respawnTimer: 0 })),
    builtWalls: [],
    layout,
    wallCounter: 0,
    winnerId: null,
    interval: null,
  };

  rooms.set(roomId, room);

  const participantMeta = Array.from(fighters.values()).map((f, idx) => {
    const cl = clientsByPlayerId.get(f.playerId);
    return {
      id: f.playerId,
      callsign: f.callsign,
      accountLevel: cl?.accountLevel ?? 1,
      loadout: f.loadout,
      spawnIndex: idx,
    };
  });

  for (const pid of fighters.keys()) {
    const cl = clientsByPlayerId.get(pid);
    if (cl) {
      sendJson(cl.ws, {
        type: 'match:start',
        roomId,
        islandSeed,
        mode,
        participants: participantMeta,
      });
    }
  }
  broadcastOnlineList();

  let tickAccum = 0;
  room.interval = setInterval(() => {
    const dt = 1 / 30;
    tickAccum += dt;

    if (room.phase === 'countdown') {
      room.countdown -= dt;
      if (room.countdown <= 0) {
        room.phase = 'active';
        room.countdown = 0;
      }
    } else if (room.phase === 'active') {
      room.laserRadius = computeNextLaserRadius(room.laserRadius, LASER_SHRINK_PER_SEC, LASER_MIN_RADIUS, dt);

      for (const ls of room.loot) {
        if (!ls.active) {
          ls.respawnTimer -= dt;
          if (ls.respawnTimer <= 0) ls.active = true;
        }
      }

      const gravity = 25.5;
      for (const f of room.fighters.values()) {
        if (f.hp <= 0) {
          f.action = 'ko';
          f.vx *= Math.exp(-6 * dt);
          f.vz *= Math.exp(-6 * dt);
          continue;
        }
        const stats = computeFighterStats(f.loadout);
        f.stamina = Math.min(100, f.stamina + stats.staminaRegen * dt);
        if (f.actionTimer > 0) f.actionTimer = Math.max(0, f.actionTimer - dt);
        if (f.fireCooldown > 0) f.fireCooldown = Math.max(0, f.fireCooldown - dt);
        if (f.buildCooldown > 0) f.buildCooldown = Math.max(0, f.buildCooldown - dt);
        if (f.parryTimer > 0) f.parryTimer = Math.max(0, f.parryTimer - dt);
        if (f.stunTimer > 0) f.stunTimer = Math.max(0, f.stunTimer - dt);
        if (f.knockbackTimer > 0) f.knockbackTimer = Math.max(0, f.knockbackTimer - dt);

        if (f.reloading && f.gunId) {
          f.reloadTimer -= dt;
          if (f.reloadTimer <= 0) {
            f.reloading = false;
            const res = performMagReload(f.magAmmo, f.reserveAmmo, getGunDef(f.gunId).magSize);
            f.magAmmo = res.magAmmo;
            f.reserveAmmo = res.reserveAmmo;
          }
        }

        if (Math.hypot(f.x - layout.laserCenterX, f.z - layout.laserCenterZ) > room.laserRadius) {
          f.hp = Math.max(0, f.hp - 8.5 * dt);
        }

        if (f.stunTimer > 0) {
          f.action = 'stun';
        } else if (f.reloading) {
          f.action = 'reload';
        } else if (f.actionTimer === 0) {
          const horiz = Math.hypot(f.vx, f.vz);
          f.action = !f.grounded ? 'jump' : horiz > 1.2 ? 'run' : 'idle';
        }

        f.vy -= gravity * dt;
        const prevY = f.y;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;

        const damp = f.grounded ? 8.2 : 2.0;
        f.vx *= Math.exp(-damp * dt);
        f.vz *= Math.exp(-damp * dt);

        const dist = Math.hypot(f.x, f.z);
        if (dist > layout.radius - 2) {
          const s = (layout.radius - 2) / dist;
          f.x *= s;
          f.z *= s;
        }

        const rad = 0.46;
        for (const b of layout.buildings) {
          if (Math.abs(f.x - b.x) > b.width * 0.7 + 2 || Math.abs(f.z - b.z) > b.depth * 0.7 + 2) continue;
          for (const w of b.walls) {
            if (f.y >= w.topY - 0.12 || f.y + 1.85 <= w.baseY) continue;
            const cx = Math.max(w.minX, Math.min(w.maxX, f.x));
            const cz = Math.max(w.minZ, Math.min(w.maxZ, f.z));
            const dx = f.x - cx;
            const dz = f.z - cz;
            const d2 = dx * dx + dz * dz;
            if (d2 < rad * rad && d2 > 0.0001) {
              const d = Math.sqrt(d2);
              f.x += (dx / d) * (rad - d);
              f.z += (dz / d) * (rad - d);
            }
          }
          for (const bw of room.builtWalls) {
            if (bw.hp <= 0) continue;
            const pushed = resolveBuildPieceHorizontal(f.x, f.z, f.y, rad, bw);
            if (pushed) {
              f.x = pushed.x;
              f.z = pushed.z;
            }
          }
        }

        let surfaceY = getTerrainHeightAt(f.x, f.z, room.islandSeed, layout.compact, layout.radius, layout.biome);
        for (const b of layout.buildings) {
          if (Math.abs(f.x - b.x) <= b.width * 0.5 + 0.4 && Math.abs(f.z - b.z) <= b.depth * 0.5 + 0.4) {
            const roofY = b.baseY + b.height + 0.34;
            if (prevY >= roofY - 0.55) surfaceY = Math.max(surfaceY, roofY);
            else surfaceY = Math.max(surfaceY, b.baseY + 0.16);
          }
        }
        for (const bw of room.builtWalls) {
          if (bw.hp <= 0) continue;
          const pieceY = getBuildPieceSurfaceY(f.x, f.z, prevY, bw);
          if (pieceY !== null) {
            surfaceY = Math.max(surfaceY, pieceY);
          }
        }
        if (f.y < surfaceY) {
          f.y = surfaceY;
          if (f.vy < 0) f.vy = 0;
          if (f.vy <= 0.1) f.grounded = true;
        } else if (f.y <= surfaceY + 0.02 && f.vy <= 0.1) {
          f.y = surfaceY;
          f.vy = 0;
          f.grounded = true;
        } else if (f.y > surfaceY + 0.14) {
          f.grounded = false;
        }

        if (f.lootPickupMode === 'auto') {
          for (const ls of room.loot) {
            if (!ls.active) continue;
            if (Math.hypot(f.x - ls.x, f.z - ls.z) < 2.3 && Math.abs(f.y - ls.y) < 2.6) {
              if (ls.kind === 'gun' && ls.gunId) {
                const fg = getGunDef(ls.gunId);
                if (!f.gunId || fg.tier > getGunDef(f.gunId).tier) {
                  f.gunId = fg.id;
                  f.magAmmo = fg.magSize;
                  f.reserveAmmo = fg.startingReserve;
                } else {
                  f.reserveAmmo += 18;
                }
              } else if (ls.kind === 'ammo') f.reserveAmmo += ls.amount;
              else if (ls.kind === 'grappler') { f.movementItem = 'grappler'; f.grapplerCharges = Math.min(12, f.grapplerCharges + ls.amount); }
              else if (ls.kind === 'bunker') { f.movementItem = 'bunker'; f.bunkerCharges += ls.amount; }
              else if (ls.kind === 'bandage' || ls.kind === 'medkit') f.bandages += ls.amount;
              else if (ls.kind === 'heal_rock' || ls.kind === 'mini_shield' || ls.kind === 'big_shield' || ls.kind === 'chug_splash') f.healRocks += ls.amount;
              else if (ls.kind === 'build_pack') f.buildCharges += Math.max(4, Math.floor(ls.amount / 10));
              ls.active = false;
              ls.respawnTimer = 26;
              break;
            }
          }
        }
      }

      room.builtWalls = room.builtWalls.filter((w) => w.hp > 0);
      const alive = Array.from(room.fighters.values()).filter((f) => f.hp > 0);
      if (alive.length <= 1) {
        room.phase = 'finished';
        room.winnerId = alive[0]?.playerId ?? null;
      }
    }

    const statePayload = {
      type: 'match:state',
      roomId: room.roomId,
      phase: room.phase,
      countdown: Math.ceil(room.countdown),
      laserRadius: room.laserRadius,
      winnerId: room.winnerId,
      loot: room.loot.map((l) => ({ id: l.id, active: l.active })),
      builtWalls: room.builtWalls,
      fighters: Array.from(room.fighters.values()).map((f) => ({
        playerId: f.playerId,
        x: f.x,
        y: f.y,
        z: f.z,
        vx: f.vx,
        vy: f.vy,
        vz: f.vz,
        yaw: f.yaw,
        hp: f.hp,
        maxHp: f.maxHp,
        shield: f.shield,
        stamina: f.stamina,
        action: f.action,
        actionTimer: f.actionTimer,
        actionDuration: f.actionDuration,
        attackIndex: f.attackIndex,
        stunTimer: f.stunTimer,
        combo: f.combo,
        gunId: f.gunId,
        magAmmo: f.magAmmo,
        reserveAmmo: f.reserveAmmo,
        reloading: f.reloading,
        movementItem: f.movementItem,
        movementCharges: f.movementItem === 'grappler' ? f.grapplerCharges : f.bunkerCharges,
        bandages: f.bandages,
        healRocks: f.healRocks,
        buildCharges: f.buildCharges,
      })),
    };

    for (const pid of room.fighters.keys()) {
      const cl = clientsByPlayerId.get(pid);
      if (cl) sendJson(cl.ws, statePayload);
    }

    if (room.phase === 'finished' || tickAccum > 600) {
      if (room.interval) clearInterval(room.interval);
      for (const pid of room.fighters.keys()) {
        const cl = clientsByPlayerId.get(pid);
        if (cl && cl.roomId === room.roomId) cl.roomId = null;
      }
      rooms.delete(room.roomId);
      broadcastOnlineList();
    }
  }, 1000 / 30);

  return room;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, onlineCount: clientsByPlayerId.size });
  });

  app.get('/api/online', (_req, res) => {
    res.json({ players: getOnlineSnapshot() });
  });

  app.post('/api/player/sync', (req, res) => {
    const body = req.body ?? {};
    const playerId = String(body.playerId || '').trim();
    if (!playerId) {
      res.status(400).json({ error: 'Missing playerId' });
      return;
    }
    const stored: StoredPlayer = {
      playerId,
      friendCode: String(body.friendCode || `FN-${playerId.slice(-4).toUpperCase()}`),
      callsign: String(body.callsign || 'JONESY_01').slice(0, 18),
      accountLevel: Math.max(1, Number(body.accountLevel) || 1),
      loadout: sanitizeLoadout(body.loadout),
      friends: Array.isArray(body.friends) ? body.friends : db.players[playerId]?.friends ?? [],
      updatedAt: Date.now(),
    };
    db.players[playerId] = stored;
    saveDb(db);

    const pendingGifts = db.gifts.filter((g) => g.toPlayerId === playerId);
    res.json({ ok: true, pendingGifts });
  });

  app.post('/api/friends/add', (req, res) => {
    const { playerId, targetCodeOrId, targetSnapshot } = req.body ?? {};
    if (!playerId || !targetCodeOrId) {
      res.status(400).json({ error: 'Missing parameters' });
      return;
    }

    const query = String(targetCodeOrId).trim().toUpperCase();
    let found: StoredPlayer | undefined = Object.values(db.players).find(
      (p) => p.friendCode.toUpperCase() === query || p.playerId.toUpperCase() === query,
    );

    if (!found && targetSnapshot && typeof targetSnapshot.callsign === 'string') {
      found = {
        playerId: String(targetSnapshot.playerId || `shadow_${Date.now()}`),
        friendCode: String(targetSnapshot.friendCode || `FN-${Math.floor(1000 + Math.random() * 9000)}`),
        callsign: String(targetSnapshot.callsign).slice(0, 18),
        accountLevel: Math.max(1, Number(targetSnapshot.accountLevel) || 1),
        loadout: sanitizeLoadout(targetSnapshot.loadout),
        friends: [],
        updatedAt: Date.now(),
      };
      db.players[found.playerId] = found;
    }

    if (!found) {
      res.status(404).json({ error: 'No player found with that Friend Code.' });
      return;
    }
    if (found.playerId === playerId) {
      res.status(400).json({ error: 'Cannot add yourself as a friend.' });
      return;
    }

    const requester = db.players[playerId];
    if (requester && !requester.friends.includes(found.playerId)) {
      requester.friends.push(found.playerId);
    }
    saveDb(db);

    res.json({
      ok: true,
      friend: {
        playerId: found.playerId,
        friendCode: found.friendCode,
        callsign: found.callsign,
        accountLevel: found.accountLevel,
        loadout: found.loadout,
        online: clientsByPlayerId.has(found.playerId),
      },
    });
  });

  app.post('/api/friends/remove', (req, res) => {
    const { playerId, targetPlayerId } = req.body ?? {};
    const pid = String(playerId || '').trim();
    const targetId = String(targetPlayerId || '').trim();
    if (!pid || !targetId) {
      res.status(400).json({ error: 'Missing parameters' });
      return;
    }
    const requester = db.players[pid];
    if (requester) {
      requester.friends = requester.friends.filter((fid) => fid !== targetId);
      requester.updatedAt = Date.now();
      saveDb(db);
    }
    res.json({ ok: true });
  });

  app.post('/api/gifts/send-batch', (req, res) => {
    const { fromPlayerId, fromCallsign, toPlayerId, items } = req.body ?? {};
    if (!fromPlayerId || !toPlayerId || !Array.isArray(items) || items.length === 0) {
      res.status(400).json({ error: 'Invalid gift bundle payload' });
      return;
    }

    const cleanItems: GiftItem[] = items.map((it: GiftItem) => ({
      itemId: String(it.itemId),
      name: String(it.name),
      category: String(it.category),
      price: Math.max(0, Number(it.price) || 0),
    }));
    const totalVbucks = cleanItems.reduce((acc, i) => acc + i.price, 0);

    const bundle: GiftBundle = {
      giftId: `gift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      fromPlayerId: String(fromPlayerId),
      fromCallsign: String(fromCallsign || 'SQUAD'),
      toPlayerId: String(toPlayerId),
      items: cleanItems,
      totalVbucks,
      createdAt: Date.now(),
    };

    db.gifts.push(bundle);
    saveDb(db);

    const recipient = clientsByPlayerId.get(String(toPlayerId));
    if (recipient) {
      sendJson(recipient.ws, { type: 'gift:received', bundle });
    }

    res.json({ ok: true, bundle });
  });

  app.post('/api/gifts/claim', (req, res) => {
    const playerId = String(req.body?.playerId || '');
    if (!playerId) {
      res.status(400).json({ error: 'Missing playerId' });
      return;
    }
    const claimed = db.gifts.filter((g) => g.toPlayerId === playerId);
    if (claimed.length > 0) {
      db.gifts = db.gifts.filter((g) => g.toPlayerId !== playerId);
      saveDb(db);
    }
    res.json({ ok: true, bundles: claimed });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const initialClient: LiveClient = {
      ws,
      missedPongs: 0,
      playerId: '',
      basePlayerId: '',
      friendCode: '',
      callsign: 'GUEST',
      accountLevel: 1,
      loadout: DEFAULT_LOADOUT,
      friendIds: new Set<string>(),
      roomId: null,
    };
    clientsBySocket.set(ws, initialClient);

    ws.on('pong', () => {
      const cl = clientsBySocket.get(ws);
      if (cl) cl.missedPongs = 0;
    });

    ws.on('message', (raw) => {
      const cl = clientsBySocket.get(ws);
      if (!cl) return;
      cl.missedPongs = 0;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      if (msg.type === 'ping') {
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (msg.type === 'auth') {
        const pid = String(msg.playerId || '').trim();
        if (!pid) return;
        const basePid = String(msg.basePlayerId || pid).trim();
        cl.playerId = pid;
        cl.basePlayerId = basePid;
        cl.friendCode = String(msg.friendCode || `FN-${basePid.slice(-4).toUpperCase()}`);
        cl.callsign = String(msg.callsign || 'JONESY_01').slice(0, 18);
        cl.accountLevel = Math.max(1, Number(msg.accountLevel) || 1);
        cl.loadout = sanitizeLoadout(msg.loadout as Partial<FighterLoadout>);
        const nextFriends = new Set<string>(db.players[basePid]?.friends ?? []);
        if (Array.isArray(msg.friendIds)) {
          for (const fid of msg.friendIds) {
            const cleanFid = String(fid || '').trim();
            if (cleanFid) nextFriends.add(cleanFid);
          }
        }
        cl.friendIds = nextFriends;
        clientsByPlayerId.set(pid, cl);
        broadcastOnlineList();

        const visibleHistory = chatHistory.filter(
          (m) =>
            m.channel === 'global' ||
            (m.channel === 'squad' &&
              areSquadPeers(cl, m.senderBaseId || m.senderId)),
        );
        sendJson(ws, { type: 'chat:history', messages: visibleHistory });

        const pending = db.gifts.filter((g) => g.toPlayerId === basePid || g.toPlayerId === pid);
        if (pending.length > 0) {
          sendJson(ws, { type: 'gift:pending', bundles: pending });
        }
        return;
      }

      if (msg.type === 'chat:send') {
        if (!cl.playerId) return;
        const channel: ChatChannel = msg.channel === 'squad' ? 'squad' : 'global';
        const cleanText = sanitizeChatText(String(msg.text ?? ''), 220);
        if (!cleanText) return;

        const clientMsgId = String(msg.clientMsgId || '').trim();
        if (clientMsgId) {
          const dedupeKey = `${cl.basePlayerId}:${clientMsgId}`;
          if (seenClientChatKeys.has(dedupeKey)) return;
          seenClientChatKeys.set(dedupeKey, Date.now());
          if (seenClientChatKeys.size > 400) {
            const oldestKey = seenClientChatKeys.keys().next().value;
            if (oldestKey) seenClientChatKeys.delete(oldestKey);
          }
        }

        const chatMsg: ChatMessage = {
          id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          channel,
          senderId: cl.playerId,
          senderBaseId: cl.basePlayerId,
          senderCallsign: cl.callsign,
          senderSkinId: cl.loadout.skinId,
          text: cleanText,
          createdAt: Date.now(),
        };
        chatHistory = appendUniqueChatMessage(chatHistory, chatMsg, 80);

        for (const target of clientsByPlayerId.values()) {
          if (
            channel === 'global' ||
            areSquadPeers(cl, target.basePlayerId, target)
          ) {
            sendJson(target.ws, { type: 'chat:message', message: chatMsg });
          }
        }
        return;
      }

      if (msg.type === 'queue:join') {
        if (!cl.playerId) return;
        if (cl.roomId && !rooms.has(cl.roomId)) cl.roomId = null;
        const mode = msg.mode === 'zero_build' ? 'zero_build' : msg.mode === 'reload' ? 'reload' : 'battle_royale';
        const existingIdx = quickQueue.findIndex((q) => q.playerId === cl.playerId);
        if (existingIdx !== -1) quickQueue.splice(existingIdx, 1);

        const matchIdx = quickQueue.findIndex((q) => {
          if (q.playerId === cl.playerId || q.mode !== mode) return false;
          const other = clientsByPlayerId.get(q.playerId);
          return Boolean(other && !other.roomId && other.basePlayerId !== cl.basePlayerId);
        });
        if (matchIdx !== -1) {
          const opponent = quickQueue.splice(matchIdx, 1)[0];
          const room = createServerRoom([cl.playerId, opponent.playerId], mode);
          if (!room) {
            quickQueue.push({ playerId: cl.playerId, mode });
            sendJson(ws, { type: 'queue:status', queued: true, mode, queueSize: quickQueue.length });
          }
        } else {
          quickQueue.push({ playerId: cl.playerId, mode });
          sendJson(ws, { type: 'queue:status', queued: true, mode, queueSize: quickQueue.length });
        }
        return;
      }

      if (msg.type === 'queue:leave') {
        const idx = quickQueue.findIndex((q) => q.playerId === cl.playerId);
        if (idx !== -1) quickQueue.splice(idx, 1);
        sendJson(ws, { type: 'queue:status', queued: false, queueSize: quickQueue.length });
        return;
      }

      if (msg.type === 'invite:send') {
        const targetId = String(msg.targetPlayerId || '').trim();
        if (!targetId || targetId === cl.playerId) return;
        const target =
          clientsByPlayerId.get(targetId) ??
          Array.from(clientsByPlayerId.values()).find(
            (c) => c.basePlayerId === targetId && c.playerId !== cl.playerId,
          );
        if (!target || target.playerId === cl.playerId) {
          sendJson(ws, { type: 'invite:error', message: 'Player is offline or unavailable.' });
          return;
        }
        if (target.roomId && !rooms.has(target.roomId)) target.roomId = null;
        if (target.roomId) {
          sendJson(ws, { type: 'invite:error', message: `${target.callsign} is already in a match.` });
          return;
        }
        sendJson(target.ws, {
          type: 'invite:incoming',
          fromPlayerId: cl.playerId,
          fromCallsign: cl.callsign,
          fromLevel: cl.accountLevel,
          fromLoadout: cl.loadout,
        });
        sendJson(ws, {
          type: 'invite:sent',
          toCallsign: target.callsign,
        });
        return;
      }

      if (msg.type === 'party:invite') {
        if (!cl.playerId) return;
        const targetId = String(msg.targetPlayerId || '').trim();
        if (!targetId || targetId === cl.playerId) return;
        const target =
          clientsByPlayerId.get(targetId) ??
          Array.from(clientsByPlayerId.values()).find(
            (c) => c.basePlayerId === targetId && c.playerId !== cl.playerId,
          );
        if (!target || target.playerId === cl.playerId) {
          sendJson(ws, { type: 'invite:error', message: 'Player is offline or unavailable.' });
          return;
        }
        const rawMode = String(msg.teamMode || 'duo');
        const teamMode: TeamMode =
          rawMode === 'solo' || rawMode === 'trio' || rawMode === 'squad' ? rawMode : 'duo';
        const p = getOrCreateParty(cl, teamMode, msg.fill !== false);
        broadcastPartyUpdate(p);
        sendJson(target.ws, {
          type: 'party:incoming',
          partyId: p.partyId,
          fromPlayerId: cl.playerId,
          fromCallsign: cl.callsign,
          fromLevel: cl.accountLevel,
          fromLoadout: cl.loadout,
          teamMode: p.teamMode,
        });
        sendJson(ws, {
          type: 'invite:sent',
          toCallsign: target.callsign,
        });
        return;
      }

      if (msg.type === 'party:respond') {
        if (!cl.playerId) return;
        const fromId = String(msg.fromPlayerId || '').trim();
        const accepted = Boolean(msg.accepted);
        const partyId = String(msg.partyId || '');
        const leader =
          clientsByPlayerId.get(fromId) ??
          Array.from(clientsByPlayerId.values()).find((c) => c.basePlayerId === fromId && c.playerId !== cl.playerId);
        if (!accepted) {
          if (leader) {
            sendJson(leader.ws, { type: 'invite:declined', byCallsign: cl.callsign });
          }
          return;
        }
        let p = partyId ? parties.get(partyId) : undefined;
        if (!p && leader) {
          const existing = partyIdByPlayerId.get(leader.playerId);
          if (existing) p = parties.get(existing);
        }
        if (!p) {
          sendJson(ws, { type: 'invite:error', message: 'Party is no longer available.' });
          return;
        }
        if (p.members.size >= 4) {
          sendJson(ws, { type: 'invite:error', message: 'Party is already full (4/4).' });
          return;
        }
        removePlayerFromParty(cl.playerId);
        if (p.members.size === 1 && p.teamMode === 'solo') p.teamMode = 'duo';
        else if (p.members.size === 2 && p.teamMode === 'duo') p.teamMode = 'trio';
        else if (p.members.size >= 3) p.teamMode = 'squad';
        p.members.set(cl.playerId, {
          playerId: cl.playerId,
          callsign: cl.callsign,
          accountLevel: cl.accountLevel,
          loadout: cl.loadout,
          ready: false,
        });
        partyIdByPlayerId.set(cl.playerId, p.partyId);
        broadcastPartyUpdate(p);
        return;
      }

      if (msg.type === 'party:leave') {
        if (cl.playerId) removePlayerFromParty(cl.playerId);
        return;
      }

      if (msg.type === 'party:config') {
        const pid = partyIdByPlayerId.get(cl.playerId);
        const p = pid ? parties.get(pid) : undefined;
        if (!p || p.leaderId !== cl.playerId) return;
        const rawMode = String(msg.teamMode || p.teamMode);
        if (rawMode === 'solo' || rawMode === 'duo' || rawMode === 'trio' || rawMode === 'squad') {
          p.teamMode = rawMode;
        }
        if (typeof msg.fill === 'boolean') p.fill = msg.fill;
        broadcastPartyUpdate(p);
        return;
      }

      if (msg.type === 'party:ready') {
        const pid = partyIdByPlayerId.get(cl.playerId);
        const p = pid ? parties.get(pid) : undefined;
        if (!p) return;
        const member = p.members.get(cl.playerId);
        if (!member) return;
        member.ready = typeof msg.ready === 'boolean' ? msg.ready : !member.ready;
        broadcastPartyUpdate(p);
        const allReady = p.members.size >= 2 && Array.from(p.members.values()).every((m) => m.ready);
        if (allReady) {
          const mode = msg.mode === 'zero_build' ? 'zero_build' : msg.mode === 'reload' ? 'reload' : 'battle_royale';
          const islandSeed = Math.max(1, Number(msg.islandSeed) || 1);
          const botCount = Math.max(4, Math.min(49, Number(msg.botCount) || 19));
          const payload = {
            type: 'party:launch',
            mode,
            islandSeed,
            botCount,
            teamMode: p.teamMode,
            fill: p.fill,
            members: Array.from(p.members.values()).map((m) => ({
              playerId: m.playerId,
              callsign: m.callsign,
              accountLevel: m.accountLevel,
              loadout: m.loadout,
            })),
          };
          for (const m of p.members.values()) {
            m.ready = false;
            const c = clientsByPlayerId.get(m.playerId);
            if (c) sendJson(c.ws, payload);
          }
          broadcastPartyUpdate(p);
        }
        return;
      }

      if (msg.type === 'invite:respond') {
        const fromId = String(msg.fromPlayerId || '').trim();
        if (!fromId || fromId === cl.playerId) return;
        const accepted = Boolean(msg.accepted);
        const challenger =
          clientsByPlayerId.get(fromId) ??
          Array.from(clientsByPlayerId.values()).find(
            (c) => c.basePlayerId === fromId && c.playerId !== cl.playerId,
          );
        if (!challenger) {
          sendJson(ws, { type: 'invite:error', message: 'Challenger disconnected.' });
          return;
        }
        if (!accepted) {
          sendJson(challenger.ws, {
            type: 'invite:declined',
            byCallsign: cl.callsign,
          });
          return;
        }
        if (challenger.roomId && !rooms.has(challenger.roomId)) challenger.roomId = null;
        if (cl.roomId && !rooms.has(cl.roomId)) cl.roomId = null;
        if (challenger.roomId) {
          sendJson(ws, { type: 'invite:error', message: `${challenger.callsign} already joined another match.` });
          return;
        }
        const room = createServerRoom([challenger.playerId, cl.playerId], 'friend_duel');
        if (!room) {
          sendJson(ws, { type: 'invite:error', message: 'Could not initialize match.' });
          sendJson(challenger.ws, { type: 'invite:error', message: 'Could not initialize match.' });
        }
        return;
      }

      if (msg.type === 'match:leave' && cl.roomId) {
        const room = rooms.get(cl.roomId);
        const rf = room?.fighters.get(cl.playerId);
        if (rf) rf.hp = 0;
        cl.roomId = null;
        broadcastOnlineList();
        return;
      }

      if (msg.type === 'match:input' && cl.roomId) {
        const room = rooms.get(cl.roomId);
        if (!room || room.phase !== 'active') return;
        const fighter = room.fighters.get(cl.playerId);
        if (!fighter || fighter.hp <= 0 || fighter.stunTimer > 0) return;

        const stats = computeFighterStats(fighter.loadout);
        const moveX = Math.max(-1, Math.min(1, Number(msg.moveX) || 0));
        const moveZ = Math.max(-1, Math.min(1, Number(msg.moveZ) || 0));
        const yaw = Number(msg.yaw);
        if (!Number.isNaN(yaw)) fighter.yaw = yaw;

        if (fighter.knockbackTimer <= 0 && (Math.abs(moveX) > 0.05 || Math.abs(moveZ) > 0.05)) {
          const len = Math.hypot(moveX, moveZ) || 1;
          fighter.vx = (moveX / len) * stats.speed;
          fighter.vz = (moveZ / len) * stats.speed;
        }

        if (msg.jump && fighter.grounded) {
          fighter.vy = stats.jumpForce;
          fighter.grounded = false;
        }

        if (msg.buildShape === 'wall' || msg.buildShape === 'stairs' || msg.buildShape === 'floor' || msg.buildShape === 'cone') {
          fighter.buildShape = msg.buildShape;
        }
        if (msg.lootPickupMode === 'manual' || msg.lootPickupMode === 'auto') {
          fighter.lootPickupMode = msg.lootPickupMode;
        }

        if (msg.pickupLoot) {
          let bestLoot: RoomLootState | null = null;
          let bestDist = 3.2;
          for (const ls of room.loot) {
            if (!ls.active) continue;
            const d = Math.hypot(fighter.x - ls.x, fighter.z - ls.z);
            if (d < bestDist && Math.abs(fighter.y - ls.y) < 3.0) {
              bestDist = d;
              bestLoot = ls;
            }
          }
          if (bestLoot) {
            if (bestLoot.kind === 'gun' && bestLoot.gunId) {
              const fg = getGunDef(bestLoot.gunId);
              if (!fighter.gunId || fg.tier > getGunDef(fighter.gunId).tier) {
                fighter.gunId = fg.id;
                fighter.magAmmo = fg.magSize;
                fighter.reserveAmmo = fg.startingReserve;
              } else {
                fighter.reserveAmmo += 18;
              }
            } else if (bestLoot.kind === 'ammo') fighter.reserveAmmo += bestLoot.amount;
            else if (bestLoot.kind === 'grappler') { fighter.movementItem = 'grappler'; fighter.grapplerCharges = Math.min(12, fighter.grapplerCharges + bestLoot.amount); }
            else if (bestLoot.kind === 'bunker') { fighter.movementItem = 'bunker'; fighter.bunkerCharges += bestLoot.amount; }
            else if (bestLoot.kind === 'bandage' || bestLoot.kind === 'medkit') fighter.bandages += bestLoot.amount;
            else if (bestLoot.kind === 'heal_rock' || bestLoot.kind === 'mini_shield' || bestLoot.kind === 'big_shield' || bestLoot.kind === 'chug_splash') fighter.healRocks += bestLoot.amount;
            else if (bestLoot.kind === 'build_pack') fighter.buildCharges += Math.max(4, Math.floor(bestLoot.amount / 10));
            bestLoot.active = false;
            bestLoot.respawnTimer = 26;
          }
        }

        if (msg.reload && fighter.gunId && !fighter.reloading && fighter.reserveAmmo > 0) {
          const gun = getGunDef(fighter.gunId);
          if (fighter.magAmmo < gun.magSize) {
            fighter.reloading = true;
            fighter.reloadTimer = gun.reloadSeconds;
          }
        }

        if (msg.shoot && fighter.gunId && !fighter.reloading && fighter.fireCooldown <= 0) {
          const gun = getGunDef(fighter.gunId);
          if (fighter.magAmmo > 0) {
            fighter.magAmmo -= 1;
            fighter.fireCooldown = 1 / gun.fireRate;
            fighter.action = 'shoot';
            fighter.actionTimer = 0.16;
            fighter.actionDuration = 0.16;
            const totalDmg = gun.damage * gun.pellets;

            const lock = findAimAssistTarget({
              shooter: { id: fighter.playerId, x: fighter.x, y: fighter.y, z: fighter.z },
              aimYaw: fighter.yaw,
              maxRange: gun.range,
              candidates: Array.from(room.fighters.values()).map((rf) => ({
                id: rf.playerId,
                callsign: rf.callsign,
                x: rf.x,
                y: rf.y,
                z: rf.z,
                hp: rf.hp,
              })),
              islandSeed: room.islandSeed,
              compact: room.layout.compact,
              buildings: room.layout.buildings,
              builtWalls: room.builtWalls,
              coneRadians: 0.28,
            });

            const effectiveYaw = lock ? lock.aimYaw : fighter.yaw;
            const aimX = Math.sin(effectiveYaw);
            const aimZ = Math.cos(effectiveYaw);
            const shotY = fighter.y + 1.35;
            const endX = fighter.x + aimX * gun.range;
            const endY = lock ? shotY + Math.sin(lock.aimPitch) * gun.range : shotY;
            const endZ = fighter.z + aimZ * gun.range;
            const obsHit = traceBulletSegment(
              fighter.x,
              shotY,
              fighter.z,
              endX,
              endY,
              endZ,
              room.islandSeed,
              room.layout.compact,
              room.layout.buildings,
              room.builtWalls,
              { islandRadius: room.layout.radius, biome: room.layout.biome },
            );
            const maxShotDist = obsHit ? obsHit.t * gun.range : gun.range + 1;

            let closestTarget: typeof fighter | null = null;
            let closestDist = maxShotDist;
            for (const target of room.fighters.values()) {
              if (target.playerId === fighter.playerId || target.hp <= 0) continue;
              const dx = target.x - fighter.x;
              const dz = target.z - fighter.z;
              const along = dx * aimX + dz * aimZ;
              if (along > 0 && along <= gun.range && along < closestDist) {
                const perp = Math.abs(dx * aimZ - dz * aimX);
                if (perp <= 1.25 && Math.abs(target.y - fighter.y) < 3.5) {
                  closestTarget = target;
                  closestDist = along;
                }
              }
            }

            if (closestTarget) {
              if (closestTarget.parryTimer <= 0) {
                const dmgRes = applyShieldAndHpDamage(closestTarget.hp, closestTarget.shield, totalDmg, false);
                closestTarget.hp = dmgRes.hp;
                closestTarget.shield = dmgRes.shield;
              }
            } else if (obsHit && obsHit.kind === 'built_wall' && obsHit.wallIndex !== undefined) {
              const bw = room.builtWalls[obsHit.wallIndex];
              if (bw) bw.hp = Math.max(0, bw.hp - totalDmg);
            }
          } else if (fighter.reserveAmmo > 0) {
            fighter.reloading = true;
            fighter.reloadTimer = gun.reloadSeconds;
          }
        }

        if (msg.useSlot2) {
          if (fighter.movementItem === 'grappler' && fighter.grapplerCharges > 0) {
            fighter.grapplerCharges -= 1;
            fighter.action = 'grapple';
            fighter.actionTimer = 0.45;
            fighter.actionDuration = 0.45;
            fighter.vx = Math.sin(fighter.yaw) * 22;
            fighter.vy = 6.5;
            fighter.vz = Math.cos(fighter.yaw) * 22;
            fighter.grounded = false;
          } else if (fighter.movementItem === 'bunker' && fighter.bunkerCharges > 0) {
            fighter.bunkerCharges -= 1;
            const by = getTerrainHeightAt(fighter.x, fighter.z, room.islandSeed, room.layout.compact, room.layout.radius, room.layout.biome) - 0.15;
            const r = 3.1;
            room.builtWalls.push(
              { id: `sw_${++room.wallCounter}`, ownerId: fighter.playerId, x: fighter.x, y: by, z: fighter.z - r, width: r * 2, height: 3.3, depth: 0.48, hp: 165, maxHp: 165, kind: 'bunker', shape: 'wall', yaw: 0 },
              { id: `sw_${++room.wallCounter}`, ownerId: fighter.playerId, x: fighter.x, y: by, z: fighter.z + r, width: r * 2, height: 3.3, depth: 0.48, hp: 165, maxHp: 165, kind: 'bunker', shape: 'wall', yaw: 0 },
              { id: `sw_${++room.wallCounter}`, ownerId: fighter.playerId, x: fighter.x - r, y: by, z: fighter.z, width: r * 2, height: 3.3, depth: 0.48, hp: 165, maxHp: 165, kind: 'bunker', shape: 'wall', yaw: Math.PI * 0.5 },
              { id: `sw_${++room.wallCounter}`, ownerId: fighter.playerId, x: fighter.x + r, y: by, z: fighter.z, width: r * 2, height: 3.3, depth: 0.48, hp: 165, maxHp: 165, kind: 'bunker', shape: 'wall', yaw: Math.PI * 0.5 },
            );
          }
        }

        if (msg.build && room.mode !== 'zero_build' && fighter.buildCooldown <= 0 && fighter.buildCharges > 0) {
          fighter.buildCharges -= 1;
          fighter.buildCooldown = 0.35;
          const shape = fighter.buildShape ?? 'wall';
          const yaw = fighter.yaw;
          const distAhead = shape === 'wall' ? 2.4 : 2.9;
          const px = fighter.x + Math.sin(yaw) * distAhead;
          const pz = fighter.z + Math.cos(yaw) * distAhead;
          const groundY = getTerrainHeightAt(px, pz, room.islandSeed, room.layout.compact, room.layout.radius, room.layout.biome);
          const baseY = Math.max(groundY - 0.1, fighter.y - 0.08);
          if (shape === 'wall') {
            room.builtWalls.push({
              id: `sw_${++room.wallCounter}`,
              ownerId: fighter.playerId,
              x: px,
              y: baseY,
              z: pz,
              width: 4.0,
              height: 3.2,
              depth: 0.46,
              hp: 150,
              maxHp: 150,
              kind: 'build',
              shape: 'wall',
              yaw,
            });
          } else if (shape === 'stairs') {
            room.builtWalls.push({
              id: `sw_${++room.wallCounter}`,
              ownerId: fighter.playerId,
              x: px,
              y: baseY,
              z: pz,
              width: 4.0,
              height: 3.2,
              depth: 4.0,
              hp: 150,
              maxHp: 150,
              kind: 'build',
              shape: 'stairs',
              yaw,
            });
          } else if (shape === 'cone') {
            room.builtWalls.push({
              id: `sw_${++room.wallCounter}`,
              ownerId: fighter.playerId,
              x: px,
              y: baseY,
              z: pz,
              width: 4.0,
              height: 2.3,
              depth: 4.0,
              hp: 150,
              maxHp: 150,
              kind: 'build',
              shape: 'cone',
              yaw,
            });
          } else {
            room.builtWalls.push({
              id: `sw_${++room.wallCounter}`,
              ownerId: fighter.playerId,
              x: px,
              y: baseY,
              z: pz,
              width: 4.0,
              height: 0.28,
              depth: 4.0,
              hp: 150,
              maxHp: 150,
              kind: 'build',
              shape: 'floor',
              yaw,
            });
          }
        }

        if (msg.useSlot3 === 'bandage' && fighter.bandages > 0 && fighter.hp < fighter.maxHp) {
          fighter.bandages -= 1;
          fighter.hp = applyHealConsumable('bandage', fighter.hp, fighter.maxHp);
        } else if (msg.useSlot3 && fighter.healRocks > 0) {
          const applied = applyFortniteConsumable(msg.useSlot3 as HealItemId, fighter.hp, fighter.shield, fighter.maxHp, 100);
          if (applied.applied) {
            fighter.healRocks -= 1;
            fighter.hp = applied.hp;
            fighter.shield = applied.shield;
          }
        }

        if ((msg.attack === 'light' || msg.attack === 'heavy') && fighter.actionTimer <= 0) {
          const cost = 8;
          if (fighter.stamina >= cost) {
            fighter.stamina -= cost;
            fighter.attackIndex = (fighter.attackIndex + 1) % 2;
            fighter.action = 'pickaxe';
            fighter.actionTimer = 0.34;
            fighter.actionDuration = 0.34;

            const reach = 3.2;
            const dmg = stats.pickaxeDamage;
            for (const target of room.fighters.values()) {
              if (target.playerId === fighter.playerId || target.hp <= 0) continue;
              const dx = target.x - fighter.x;
              const dz = target.z - fighter.z;
              const dy = Math.abs(target.y - fighter.y);
              const dist = Math.hypot(dx, dz);
              if (dist <= reach && dy <= 2.45) {
                const dmgRes = applyShieldAndHpDamage(target.hp, target.shield, dmg, false);
                target.hp = dmgRes.hp;
                target.shield = dmgRes.shield;
                fighter.combo += 1;
                const dirX = dist > 0.01 ? dx / dist : Math.sin(fighter.yaw);
                const dirZ = dist > 0.01 ? dz / dist : Math.cos(fighter.yaw);
                target.knockbackTimer = 0.2;
                target.vx += dirX * 5.2;
                target.vz += dirZ * 5.2;
              }
            }
          }
        }
      }
    });

    ws.on('close', () => {
      const cl = clientsBySocket.get(ws);
      clientsBySocket.delete(ws);
      if (cl && cl.playerId) {
        const idx = quickQueue.findIndex((q) => q.playerId === cl.playerId);
        if (idx !== -1) quickQueue.splice(idx, 1);
        removePlayerFromParty(cl.playerId);
        if (cl.roomId) {
          const room = rooms.get(cl.roomId);
          const rf = room?.fighters.get(cl.playerId);
          if (rf) rf.hp = 0;
        }
        if (clientsByPlayerId.get(cl.playerId)?.ws === ws) {
          clientsByPlayerId.delete(cl.playerId);
          broadcastOnlineList();
        }
      }
    });
  });

  setInterval(() => {
    let changed = false;
    for (const [ws, cl] of clientsBySocket.entries()) {
      if (cl.missedPongs >= 2) {
        ws.terminate();
        clientsBySocket.delete(ws);
        if (cl.playerId) {
          const idx = quickQueue.findIndex((q) => q.playerId === cl.playerId);
          if (idx !== -1) quickQueue.splice(idx, 1);
          if (cl.roomId) {
            const room = rooms.get(cl.roomId);
            const rf = room?.fighters.get(cl.playerId);
            if (rf) rf.hp = 0;
          }
          if (clientsByPlayerId.get(cl.playerId)?.ws === ws) {
            clientsByPlayerId.delete(cl.playerId);
            changed = true;
          }
        }
        continue;
      }
      cl.missedPongs += 1;
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping();
      }
    }
    if (changed) {
      broadcastOnlineList();
    }
  }, 15000);

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Fortnite server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Fortnite server:', err);
  process.exit(1);
});
