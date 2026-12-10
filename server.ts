import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { DEFAULT_LOADOUT, STRATA } from './src/game/catalog';
import { computeFighterStats, generateArenaLayout } from './src/game/rules';
import { FighterLoadout, GiftBundle, GiftItem } from './src/game/types';

interface StoredPlayer {
  playerId: string;
  friendCode: string;
  callsign: string;
  spireRank: number;
  stratum: number;
  loadout: FighterLoadout;
  friends: string[]; // friend playerIds
  updatedAt: number;
}

interface PersistedDb {
  players: Record<string, StoredPlayer>;
  gifts: GiftBundle[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'iron_spire_db.json');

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
  isAlive: boolean;
  playerId: string;
  friendCode: string;
  callsign: string;
  spireRank: number;
  stratum: number;
  loadout: FighterLoadout;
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
  stamina: number;
  action: 'idle' | 'run' | 'jump' | 'light' | 'heavy' | 'dash' | 'parry' | 'stun' | 'ko';
  actionTimer: number;
  parryTimer: number;
  stunTimer: number;
  dashCooldown: number;
  portalCooldown: number;
  combo: number;
  loadout: FighterLoadout;
}

interface MatchRoom {
  roomId: string;
  stratumId: number;
  mode: 'online_quick' | 'online_brawl' | 'friend_duel';
  phase: 'countdown' | 'active' | 'finished';
  countdown: number;
  timeRemaining: number;
  fighters: Map<string, RoomFighterState>;
  orbs: Array<{ id: string; x: number; y: number; z: number; active: boolean; respawnTimer: number }>;
  winnerId: string | null;
  interval: NodeJS.Timeout | null;
}

const clientsBySocket = new Map<WebSocket, LiveClient>();
const clientsByPlayerId = new Map<string, LiveClient>();
const quickQueue: Array<{ playerId: string; mode: 'online_quick' | 'online_brawl'; stratumId: number }> = [];
const rooms = new Map<string, MatchRoom>();

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function getOnlineSnapshot() {
  return Array.from(clientsByPlayerId.values()).map((c) => ({
    playerId: c.playerId,
    friendCode: c.friendCode,
    callsign: c.callsign,
    spireRank: c.spireRank,
    stratum: c.stratum,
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
  stratumId: number,
  mode: 'online_quick' | 'online_brawl' | 'friend_duel',
): MatchRoom | null {
  const layout = generateArenaLayout(stratumId);
  const roomId = `room_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const fighters = new Map<string, RoomFighterState>();

  playerIds.forEach((pid, idx) => {
    const client = clientsByPlayerId.get(pid);
    if (!client) return;
    const sp = layout.spawnPoints[idx % layout.spawnPoints.length];
    const stats = computeFighterStats(client.loadout);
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
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      stamina: 100,
      action: 'idle',
      actionTimer: 0,
      parryTimer: 0,
      stunTimer: 0,
      dashCooldown: 0,
      portalCooldown: 0,
      combo: 0,
      loadout: client.loadout,
    });
  });

  if (fighters.size < 2) return null;

  const room: MatchRoom = {
    roomId,
    stratumId,
    mode,
    phase: 'countdown',
    countdown: 3,
    timeRemaining: 75,
    fighters,
    orbs: layout.orbSpawns.map((o, idx) => ({
      id: `orb_${idx}`,
      x: o.x,
      y: o.y + 1.1,
      z: o.z,
      active: true,
      respawnTimer: 0,
    })),
    winnerId: null,
    interval: null,
  };

  rooms.set(roomId, room);

  // Notify participants
  const participantMeta = Array.from(fighters.values()).map((f, idx) => {
    const cl = clientsByPlayerId.get(f.playerId);
    return {
      id: f.playerId,
      callsign: f.callsign,
      spireRank: cl?.spireRank ?? 250,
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
        stratumId,
        mode,
        participants: participantMeta,
      });
    }
  }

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
      room.timeRemaining = Math.max(0, room.timeRemaining - dt);

      // Update orbs
      for (const orb of room.orbs) {
        if (!orb.active) {
          orb.respawnTimer -= dt;
          if (orb.respawnTimer <= 0) orb.active = true;
        }
      }

      // Server-authoritative physics integration
      for (const f of room.fighters.values()) {
        if (f.hp <= 0) {
          f.action = 'ko';
          continue;
        }
        const stats = computeFighterStats(f.loadout);
        f.stamina = Math.min(100, f.stamina + stats.staminaRegen * dt);
        if (f.actionTimer > 0) f.actionTimer = Math.max(0, f.actionTimer - dt);
        if (f.parryTimer > 0) f.parryTimer = Math.max(0, f.parryTimer - dt);
        if (f.stunTimer > 0) f.stunTimer = Math.max(0, f.stunTimer - dt);
        if (f.dashCooldown > 0) f.dashCooldown = Math.max(0, f.dashCooldown - dt);
        if (f.portalCooldown > 0) f.portalCooldown = Math.max(0, f.portalCooldown - dt);

        if (f.actionTimer === 0 && f.stunTimer === 0) {
          const horiz = Math.hypot(f.vx, f.vz);
          f.action = f.y > 0.2 && Math.abs(f.vy) > 0.4 ? 'jump' : horiz > 1.2 ? 'run' : 'idle';
        }

        // Gravity & platform landing
        f.vy -= 25 * dt;
        const prevY = f.y;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;

        // Damping
        f.vx *= Math.exp(-8 * dt);
        f.vz *= Math.exp(-8 * dt);

        for (const p of layout.platforms) {
          const halfW = p.width / 2;
          const halfD = p.depth / 2;
          if (
            f.x >= p.x - halfW &&
            f.x <= p.x + halfW &&
            f.z >= p.z - halfD &&
            f.z <= p.z + halfD &&
            f.vy <= 0 &&
            prevY >= p.y - 0.3 &&
            f.y <= p.y
          ) {
            f.y = p.y;
            f.vy = 0;
          }
        }

        if (f.y < -12) {
          f.hp = Math.max(0, f.hp - 25);
          f.x = 0;
          f.y = 4;
          f.z = 0;
          f.vx = 0;
          f.vy = 0;
          f.vz = 0;
        }

        // Arena radial bounds
        const dist = Math.hypot(f.x, f.z);
        if (dist > layout.radius) {
          const s = layout.radius / dist;
          f.x *= s;
          f.z *= s;
        }

        // Portal check
        if (f.portalCooldown <= 0) {
          for (const portal of layout.portals) {
            if (Math.hypot(f.x - portal.x, f.z - portal.z) < 2.2 && Math.abs(f.y - portal.y) < 2.2) {
              f.x = portal.targetX;
              f.y = portal.targetY;
              f.z = portal.targetZ;
              f.portalCooldown = 2.0;
              break;
            }
          }
        }

        // Repair orb check
        for (const orb of room.orbs) {
          if (orb.active && Math.hypot(f.x - orb.x, f.z - orb.z) < 2.0 && Math.abs(f.y + 1 - orb.y) < 2.2) {
            orb.active = false;
            orb.respawnTimer = 14;
            f.hp = Math.min(f.maxHp, f.hp + 22);
          }
        }
      }

      const alive = Array.from(room.fighters.values()).filter((f) => f.hp > 0);
      if (alive.length <= 1 || room.timeRemaining <= 0) {
        room.phase = 'finished';
        if (alive.length === 1) {
          room.winnerId = alive[0].playerId;
        } else {
          const sorted = Array.from(room.fighters.values()).sort((a, b) => b.hp / b.maxHp - a.hp / a.maxHp);
          room.winnerId = sorted[0]?.playerId ?? null;
        }
      }
    }

    const statePayload = {
      type: 'match:state',
      roomId: room.roomId,
      phase: room.phase,
      countdown: Math.ceil(room.countdown),
      timeRemaining: room.timeRemaining,
      winnerId: room.winnerId,
      orbs: room.orbs.map((o) => ({ id: o.id, active: o.active })),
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
        stamina: f.stamina,
        action: f.action,
        stunTimer: f.stunTimer,
        combo: f.combo,
      })),
    };

    for (const pid of room.fighters.keys()) {
      const cl = clientsByPlayerId.get(pid);
      if (cl) sendJson(cl.ws, statePayload);
    }

    if (room.phase === 'finished' || tickAccum > 180) {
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
      friendCode: String(body.friendCode || `IRON-${playerId.slice(-4).toUpperCase()}`),
      callsign: String(body.callsign || 'STRIKER_01').slice(0, 18),
      spireRank: Number(body.spireRank) || 500,
      stratum: Number(body.stratum) || 1,
      loadout: body.loadout ? { ...DEFAULT_LOADOUT, ...body.loadout } : DEFAULT_LOADOUT,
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
        friendCode: String(targetSnapshot.friendCode || `IRON-${Math.floor(1000 + Math.random() * 9000)}`),
        callsign: String(targetSnapshot.callsign).slice(0, 18),
        spireRank: Number(targetSnapshot.spireRank) || 250,
        stratum: Number(targetSnapshot.stratum) || 1,
        loadout: targetSnapshot.loadout ?? DEFAULT_LOADOUT,
        friends: [],
        updatedAt: Date.now(),
      };
      db.players[found.playerId] = found;
    }

    if (!found) {
      res.status(404).json({ error: 'No fighter found with that Friend Code.' });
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
        spireRank: found.spireRank,
        stratum: found.stratum,
        loadout: found.loadout,
        online: clientsByPlayerId.has(found.playerId),
      },
    });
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
    const totalCreds = cleanItems.reduce((acc, i) => acc + i.price, 0);

    const bundle: GiftBundle = {
      giftId: `gift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      fromPlayerId: String(fromPlayerId),
      fromCallsign: String(fromCallsign || 'ALLY'),
      toPlayerId: String(toPlayerId),
      items: cleanItems,
      totalCreds,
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
      isAlive: true,
      playerId: '',
      friendCode: '',
      callsign: 'GUEST',
      spireRank: 500,
      stratum: 1,
      loadout: DEFAULT_LOADOUT,
      roomId: null,
    };
    clientsBySocket.set(ws, initialClient);

    ws.on('pong', () => {
      const cl = clientsBySocket.get(ws);
      if (cl) cl.isAlive = true;
    });

    ws.on('message', (raw) => {
      const cl = clientsBySocket.get(ws);
      if (!cl) return;
      cl.isAlive = true;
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
        cl.playerId = pid;
        cl.friendCode = String(msg.friendCode || `IRON-${pid.slice(-4).toUpperCase()}`);
        cl.callsign = String(msg.callsign || 'STRIKER_01').slice(0, 18);
        cl.spireRank = Number(msg.spireRank) || 500;
        cl.stratum = Number(msg.stratum) || 1;
        cl.loadout = msg.loadout ? { ...DEFAULT_LOADOUT, ...(msg.loadout as FighterLoadout) } : DEFAULT_LOADOUT;
        clientsByPlayerId.set(pid, cl);
        broadcastOnlineList();

        // Push any pending gifts right on WS auth
        const pending = db.gifts.filter((g) => g.toPlayerId === pid);
        if (pending.length > 0) {
          sendJson(ws, { type: 'gift:pending', bundles: pending });
        }
        return;
      }

      if (msg.type === 'queue:join') {
        if (!cl.playerId) return;
        const mode = msg.mode === 'online_brawl' ? 'online_brawl' : 'online_quick';
        const stratumId = Math.max(1, Math.min(50, Number(msg.stratumId) || 1));
        const existingIdx = quickQueue.findIndex((q) => q.playerId === cl.playerId);
        if (existingIdx !== -1) quickQueue.splice(existingIdx, 1);

        const matchIdx = quickQueue.findIndex((q) => q.playerId !== cl.playerId && q.mode === mode);
        if (matchIdx !== -1) {
          const opponent = quickQueue.splice(matchIdx, 1)[0];
          const chosenStratum = STRATA[Math.floor(Math.random() * STRATA.length)].id;
          createServerRoom([cl.playerId, opponent.playerId], chosenStratum, mode);
        } else {
          quickQueue.push({ playerId: cl.playerId, mode, stratumId });
        }
        return;
      }

      if (msg.type === 'queue:leave') {
        const idx = quickQueue.findIndex((q) => q.playerId === cl.playerId);
        if (idx !== -1) quickQueue.splice(idx, 1);
        return;
      }

      if (msg.type === 'invite:send') {
        const targetId = String(msg.targetPlayerId || '');
        const stratumId = Math.max(1, Math.min(50, Number(msg.stratumId) || 1));
        const target = clientsByPlayerId.get(targetId);
        if (!target) {
          sendJson(ws, { type: 'invite:error', message: 'Fighter went offline.' });
          return;
        }
        sendJson(target.ws, {
          type: 'invite:incoming',
          fromPlayerId: cl.playerId,
          fromCallsign: cl.callsign,
          fromRank: cl.spireRank,
          fromLoadout: cl.loadout,
          stratumId,
        });
        return;
      }

      if (msg.type === 'invite:respond') {
        const fromId = String(msg.fromPlayerId || '');
        const accepted = Boolean(msg.accepted);
        const stratumId = Math.max(1, Math.min(50, Number(msg.stratumId) || 1));
        const challenger = clientsByPlayerId.get(fromId);
        if (!challenger) return;
        if (!accepted) {
          sendJson(challenger.ws, {
            type: 'invite:declined',
            byCallsign: cl.callsign,
          });
          return;
        }
        createServerRoom([challenger.playerId, cl.playerId], stratumId, 'friend_duel');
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

        if (Math.abs(moveX) > 0.05 || Math.abs(moveZ) > 0.05) {
          const len = Math.hypot(moveX, moveZ) || 1;
          fighter.vx = (moveX / len) * stats.speed;
          fighter.vz = (moveZ / len) * stats.speed;
        }

        if (msg.jump && Math.abs(fighter.vy) < 0.05) {
          fighter.vy = stats.jumpForce;
        }

        if (msg.dash && fighter.dashCooldown <= 0 && fighter.stamina >= 18) {
          fighter.stamina -= 18;
          fighter.dashCooldown = stats.dashCooldown;
          fighter.action = 'dash';
          fighter.actionTimer = 0.22;
          fighter.vx = Math.sin(fighter.yaw) * stats.dashImpulse;
          fighter.vz = Math.cos(fighter.yaw) * stats.dashImpulse;
        }

        if (msg.parry && fighter.stamina >= 12) {
          fighter.stamina -= 12;
          fighter.parryTimer = stats.parryWindow;
          fighter.action = 'parry';
          fighter.actionTimer = stats.parryWindow;
        }

        if ((msg.attack === 'light' || msg.attack === 'heavy') && fighter.actionTimer <= 0) {
          const isHeavy = msg.attack === 'heavy';
          const cost = isHeavy ? 22 : 10;
          if (fighter.stamina >= cost) {
            fighter.stamina -= cost;
            fighter.action = isHeavy ? 'heavy' : 'light';
            fighter.actionTimer = isHeavy ? 0.36 : 0.22;

            // Server-authoritative melee hit check
            const reach = isHeavy ? 3.85 : 3.15;
            const dmg = isHeavy ? stats.heavyDamage : stats.lightDamage;
            for (const target of room.fighters.values()) {
              if (target.playerId === fighter.playerId || target.hp <= 0) continue;
              const dx = target.x - fighter.x;
              const dz = target.z - fighter.z;
              const dy = Math.abs(target.y - fighter.y);
              const dist = Math.hypot(dx, dz);
              if (dist <= reach && dy <= 2.4) {
                if (target.parryTimer > 0) {
                  fighter.stunTimer = 1.1;
                  fighter.action = 'stun';
                  fighter.vx = -Math.sin(fighter.yaw) * 10;
                  fighter.vz = -Math.cos(fighter.yaw) * 10;
                } else {
                  target.hp = Math.max(0, target.hp - dmg);
                  fighter.combo += 1;
                  const dirX = dist > 0.01 ? dx / dist : Math.sin(fighter.yaw);
                  const dirZ = dist > 0.01 ? dz / dist : Math.cos(fighter.yaw);
                  const kb = isHeavy ? 14 : 7;
                  target.vx += dirX * kb;
                  target.vz += dirZ * kb;
                  target.vy += isHeavy ? 5 : 2;
                }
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
        if (clientsByPlayerId.get(cl.playerId)?.ws === ws) {
          clientsByPlayerId.delete(cl.playerId);
          broadcastOnlineList();
        }
      }
    });
  });

  // 8-second ping/pong heartbeat to immediately mark disconnected/powered-off devices offline
  setInterval(() => {
    let changed = false;
    for (const [ws, cl] of clientsBySocket.entries()) {
      if (!cl.isAlive) {
        ws.terminate();
        clientsBySocket.delete(ws);
        if (cl.playerId && clientsByPlayerId.get(cl.playerId)?.ws === ws) {
          clientsByPlayerId.delete(cl.playerId);
          changed = true;
        }
        continue;
      }
      cl.isAlive = false;
      ws.ping();
    }
    if (changed) {
      broadcastOnlineList();
    }
  }, 8000);

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`Iron Spire server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Iron Spire server:', err);
  process.exit(1);
});
