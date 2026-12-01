import express from 'express';
import { createServer as createHttpServer } from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import {
  computeAuthoritativeMatchRewards,
  getMatchmakingQueueKey,
  getRankTierForPoints,
  getTeamSizeMaxMembers,
  normalizeGameMode,
} from './src/game/rules.ts';
import type { FlightPath, GameMode, RankTier, TeamSize } from './src/game/types.ts';
import { createCloudDownloadRouter } from './server/cloudRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

interface PlayerSession {
  uid: string;
  nickname: string;
  level: number;
  characterId: string;
  rankPoints: number;
  rankTier: RankTier;
  status: 'online' | 'in_lobby' | 'in_match';
  partyId: string | null;
  matchId: string | null;
  pingMs: number;
  lastHeartbeat: number;
  ws: WebSocket;
}

interface PartyMemberData {
  uid: string;
  nickname: string;
  level: number;
  characterId: string;
  ready: boolean;
  isLeader: boolean;
  voiceActive: boolean;
  pingMs: number;
}

interface PartyRoom {
  partyId: string;
  leaderUid: string;
  mode: GameMode;
  teamSize: TeamSize;
  status: 'open' | 'matchmaking' | 'in_match';
  members: Map<string, PartyMemberData>;
}

interface MatchCombatant {
  uid: string;
  nickname: string;
  characterId: string;
  teamId: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  hp: number;
  armor: number;
  stance: string;
  weaponId: string;
  scopeId?: string;
  kills: number;
  shooting: boolean;
}

interface MatchRoom {
  matchId: string;
  mode: GameMode;
  teamSize: TeamSize;
  queueKey: string;
  seed: number;
  flightPath: FlightPath;
  createdAt: number;
  startedAt: number;
  combatants: Map<string, MatchCombatant>;
  takenLootIds: Set<string>;
  validatedUids: Set<string>;
}

interface ServerLeaderboardRecord {
  uid: string;
  playerCode: string;
  nickname: string;
  level: number;
  rankTier: RankTier;
  rankPoints: number;
  totalWins: number;
  totalEliminations: number;
  characterId: string;
  seasonNumber: number;
  updatedAt: number;
}

const sessions = new Map<string, PlayerSession>();
const parties = new Map<string, PartyRoom>();
const matches = new Map<string, MatchRoom>();
const matchmakingQueues = new Map<string, { partyId: string; queuedAt: number }[]>();
const queueTimers = new Map<string, NodeJS.Timeout>();
const serverLeaderboard = new Map<string, ServerLeaderboardRecord>();

function sendJson(ws: WebSocket, type: string, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type, payload }));
  }
}

function serializeParty(party: PartyRoom) {
  return {
    partyId: party.partyId,
    leaderUid: party.leaderUid,
    mode: party.mode,
    teamSize: party.teamSize,
    status: party.status,
    members: Array.from(party.members.values()),
  };
}

function broadcastParty(party: PartyRoom) {
  const data = serializeParty(party);
  for (const member of party.members.values()) {
    const sess = sessions.get(member.uid);
    if (sess) {
      sendJson(sess.ws, 'party:state', data);
    }
  }
}

function broadcastPresence() {
  const onlineList = Array.from(sessions.values()).map((s) => ({
    uid: s.uid,
    nickname: s.nickname,
    level: s.level,
    characterId: s.characterId,
    status: s.status,
    pingMs: s.pingMs,
  }));
  for (const s of sessions.values()) {
    sendJson(s.ws, 'presence:update', onlineList);
  }
}

function generateBermudaFlightPath(seed: number): FlightPath {
  const angle = ((seed % 360) * Math.PI) / 180;
  const dist = 165;
  const startX = Math.cos(angle) * dist;
  const startZ = Math.sin(angle) * dist;
  const endX = -startX;
  const endZ = -startZ;
  return {
    startX: Number(startX.toFixed(1)),
    startZ: Number(startZ.toFixed(1)),
    endX: Number(endX.toFixed(1)),
    endZ: Number(endZ.toFixed(1)),
    altitude: 88,
    durationSec: 18,
  };
}

function removeFromQueue(partyId: string) {
  for (const [qKey, list] of matchmakingQueues.entries()) {
    const filtered = list.filter((e) => e.partyId !== partyId);
    if (filtered.length !== list.length) {
      matchmakingQueues.set(qKey, filtered);
    }
  }
  const timer = queueTimers.get(partyId);
  if (timer) {
    clearTimeout(timer);
    queueTimers.delete(partyId);
  }
}

function launchMatchFromQueue(queueKey: string) {
  const queued = matchmakingQueues.get(queueKey) || [];
  if (queued.length === 0) return;

  const activeParties: PartyRoom[] = [];
  let totalHumanCount = 0;
  while (queued.length > 0 && totalHumanCount < 16) {
    const entry = queued.shift()!;
    const t = queueTimers.get(entry.partyId);
    if (t) {
      clearTimeout(t);
      queueTimers.delete(entry.partyId);
    }
    const p = parties.get(entry.partyId);
    if (p && p.status === 'matchmaking' && p.members.size > 0) {
      activeParties.push(p);
      totalHumanCount += p.members.size;
    }
  }
  matchmakingQueues.set(queueKey, queued);

  if (activeParties.length === 0) return;

  const [rawMode, rawTeam] = queueKey.split(':');
  const mode = normalizeGameMode(rawMode);
  const teamSize: TeamSize =
    rawTeam === 'Solo' || rawTeam === 'Duo' || rawTeam === 'Squad' ? rawTeam : 'Squad';

  const matchId = `M-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
  const seed = Math.floor(Math.random() * 100000);
  const flightPath = generateBermudaFlightPath(seed);

  const matchRoom: MatchRoom = {
    matchId,
    mode,
    teamSize,
    queueKey,
    seed,
    flightPath,
    createdAt: Date.now(),
    startedAt: Date.now() + 1400,
    combatants: new Map(),
    takenLootIds: new Set(),
    validatedUids: new Set(),
  };

  let idx = 0;
  for (const p of activeParties) {
    for (const m of p.members.values()) {
      const angle = (idx / Math.max(1, totalHumanCount)) * Math.PI * 2;
      const spawnX = Math.cos(angle) * 24;
      const spawnZ = Math.sin(angle) * 24;
      matchRoom.combatants.set(m.uid, {
        uid: m.uid,
        nickname: m.nickname,
        characterId: m.characterId,
        teamId: p.partyId,
        x: spawnX,
        y: 0,
        z: spawnZ,
        yaw: 0,
        hp: 100,
        armor: 0,
        stance: 'stand',
        weaponId: 'p22',
        scopeId: 'none',
        kills: 0,
        shooting: false,
      });
      const ms = sessions.get(m.uid);
      if (ms) {
        ms.matchId = matchId;
        ms.status = 'in_match';
      }
      idx++;
    }
  }

  matches.set(matchId, matchRoom);
  const allCombatants = Array.from(matchRoom.combatants.values());

  for (const p of activeParties) {
    for (const m of p.members.values()) {
      const ms = sessions.get(m.uid);
      if (ms) {
        sendJson(ms.ws, 'match:assigned', {
          matchId,
          mode,
          teamSize,
          queueKey,
          seed,
          flightPath,
          partyId: p.partyId,
          combatants: allCombatants,
        });
      }
    }
    p.status = 'in_match';
    broadcastParty(p);
  }

  broadcastPresence();
}

function removeFromParty(uid: string) {
  const sess = sessions.get(uid);
  if (!sess || !sess.partyId) return;
  const party = parties.get(sess.partyId);
  sess.partyId = null;
  if (!party) return;

  party.members.delete(uid);
  if (party.members.size === 0) {
    removeFromQueue(party.partyId);
    parties.delete(party.partyId);
    return;
  }
  if (party.leaderUid === uid) {
    const nextLeader = Array.from(party.members.values())[0];
    if (nextLeader) {
      party.leaderUid = nextLeader.uid;
      nextLeader.isLeader = true;
    }
  }
  broadcastParty(party);
}

function ensurePartyForUser(sess: PlayerSession): PartyRoom {
  if (sess.partyId && parties.has(sess.partyId)) {
    return parties.get(sess.partyId)!;
  }
  const partyId = `PTY-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const party: PartyRoom = {
    partyId,
    leaderUid: sess.uid,
    mode: 'Classic',
    teamSize: 'Squad',
    status: 'open',
    members: new Map([
      [
        sess.uid,
        {
          uid: sess.uid,
          nickname: sess.nickname,
          level: sess.level,
          characterId: sess.characterId,
          ready: true,
          isLeader: true,
          voiceActive: false,
          pingMs: sess.pingMs,
        },
      ],
    ]),
  };
  parties.set(partyId, party);
  sess.partyId = partyId;
  return party;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      onlinePlayers: sessions.size,
      activeParties: parties.size,
      activeMatches: matches.size,
      queues: Object.fromEntries(
        Array.from(matchmakingQueues.entries()).map(([k, v]) => [k, v.length])
      ),
    });
  });

  app.use('/api/cloud', createCloudDownloadRouter());

  app.get('/api/online-players', (_req, res) => {
    res.json({
      players: Array.from(sessions.values()).map((s) => ({
        uid: s.uid,
        nickname: s.nickname,
        level: s.level,
        characterId: s.characterId,
        status: s.status,
      })),
    });
  });

  app.get('/api/leaderboard', (_req, res) => {
    const entries = Array.from(serverLeaderboard.values())
      .sort((a, b) => b.rankPoints - a.rankPoints)
      .slice(0, 30);
    res.json({ entries });
  });

  app.post('/api/match/validate', (req, res) => {
    const body = req.body || {};
    const matchId = typeof body.matchId === 'string' ? body.matchId : '';
    const uid = typeof body.uid === 'string' ? body.uid.slice(0, 128) : '';
    const nickname = typeof body.nickname === 'string' ? body.nickname.slice(0, 24) : 'Survivor';
    const playerCode = typeof body.playerCode === 'string' ? body.playerCode.slice(0, 16) : 'LS-0001';
    const characterId = typeof body.characterId === 'string' ? body.characterId.slice(0, 64) : 'char_kael';
    const mode = normalizeGameMode(typeof body.mode === 'string' ? body.mode : 'Classic');
    const teamSize: TeamSize =
      body.teamSize === 'Solo' || body.teamSize === 'Duo' || body.teamSize === 'Squad'
        ? body.teamSize
        : 'Squad';

    if (!uid) {
      return res.status(400).json({ ok: false, error: 'Missing player UID' });
    }

    const room = matchId ? matches.get(matchId) : undefined;
    if (room) {
      if (room.validatedUids.has(uid)) {
        return res.status(409).json({ ok: false, error: 'Match result already validated' });
      }
      room.validatedUids.add(uid);
    }

    const totalPlayers = Math.max(2, Math.min(30, Number(body.totalPlayers || 18)));
    const placement = Math.max(1, Math.min(totalPlayers, Number(body.placement || totalPlayers)));
    const eliminations = Math.max(0, Math.min(totalPlayers - 1, Number(body.eliminations || 0)));
    const damageDealt = Math.max(0, Math.min(8000, Number(body.damageDealt || 0)));
    const elapsedSecFromRoom = room
      ? Math.max(1, Math.round((Date.now() - room.createdAt) / 1000))
      : 1800;
    const survivalSeconds = Math.max(
      0,
      Math.min(elapsedSecFromRoom + 15, Number(body.survivalSeconds || 0))
    );

    const rewards = computeAuthoritativeMatchRewards({
      mode,
      teamSize,
      placement,
      totalPlayers,
      eliminations,
      damageDealt,
      survivalSeconds,
    });

    const currentRp = Math.max(0, Number(body.currentRankPoints || 0));
    const nextRp = Math.max(0, currentRp + rewards.rankDelta);
    const nextTier = getRankTierForPoints(nextRp);

    const prevRecord = serverLeaderboard.get(uid);
    serverLeaderboard.set(uid, {
      uid,
      playerCode,
      nickname,
      level: Math.max(1, Number(body.level || prevRecord?.level || 1)),
      rankTier: nextTier,
      rankPoints: nextRp,
      totalWins: (prevRecord?.totalWins || 0) + (placement === 1 && mode !== 'Training Ground' ? 1 : 0),
      totalEliminations: (prevRecord?.totalEliminations || 0) + eliminations,
      characterId,
      seasonNumber: Math.max(1, Number(body.seasonNumber || 1)),
      updatedAt: Date.now(),
    });

    return res.json({
      ok: true,
      validated: true,
      matchId: room?.matchId || matchId || 'offline_local',
      ...rewards,
      nextRankPoints: nextRp,
      nextRankTier: nextTier,
    });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  const httpServer = createHttpServer(app);
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });

  wss.on('connection', (ws) => {
    let boundUid: string | null = null;

    ws.on('message', (raw) => {
      let msg: { type?: string; payload?: Record<string, unknown> };
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      const type = msg.type;
      const payload = msg.payload || {};

      if (type === 'auth:hello') {
        const uid = String(payload.uid || `guest_${Math.random().toString(36).slice(2, 8)}`);
        const nickname = String(payload.nickname || 'Survivor').slice(0, 24);
        const level = Number(payload.level || 1);
        const characterId = String(payload.characterId || 'char_kael');
        const rankPoints = Math.max(0, Number(payload.rankPoints || 180));
        const rankTier = getRankTierForPoints(rankPoints);
        const playerCode = String(payload.playerCode || 'LS-1001').slice(0, 16);

        const existing = sessions.get(uid);
        const activeMatchId = existing?.matchId || null;
        const activePartyId = existing?.partyId || null;

        boundUid = uid;
        const session: PlayerSession = {
          uid,
          nickname,
          level,
          characterId,
          rankPoints,
          rankTier,
          status: activeMatchId ? 'in_match' : 'in_lobby',
          partyId: activePartyId,
          matchId: activeMatchId,
          pingMs: 24,
          lastHeartbeat: Date.now(),
          ws,
        };
        sessions.set(uid, session);

        serverLeaderboard.set(uid, {
          uid,
          playerCode,
          nickname,
          level,
          rankTier,
          rankPoints,
          totalWins: Number(payload.totalWins || 0),
          totalEliminations: Number(payload.totalEliminations || 0),
          characterId,
          seasonNumber: Number(payload.seasonNumber || 1),
          updatedAt: Date.now(),
        });

        const party = ensurePartyForUser(session);
        const member = party.members.get(uid);
        if (member) {
          member.nickname = nickname;
          member.level = level;
          member.characterId = characterId;
        }
        sendJson(ws, 'auth:welcome', {
          uid,
          party: serializeParty(party),
          reconnectMatchId: activeMatchId,
        });
        broadcastParty(party);
        broadcastPresence();
        return;
      }

      if (!boundUid) return;
      const sess = sessions.get(boundUid);
      if (!sess) return;

      if (type === 'ping') {
        const clientTs = Number(payload.ts || Date.now());
        const rtt = Math.max(8, Math.min(280, Number(payload.lastRtt || 24)));
        sess.pingMs = rtt;
        sess.lastHeartbeat = Date.now();
        if (sess.partyId) {
          const p = parties.get(sess.partyId);
          const m = p?.members.get(sess.uid);
          if (m) m.pingMs = rtt;
        }
        sendJson(ws, 'pong', { ts: clientTs, serverTime: Date.now() });
        return;
      }

      if (type === 'profile:sync') {
        if (typeof payload.nickname === 'string') sess.nickname = payload.nickname.slice(0, 24);
        if (typeof payload.level === 'number') sess.level = payload.level;
        if (typeof payload.characterId === 'string') sess.characterId = payload.characterId;
        if (typeof payload.rankPoints === 'number') {
          sess.rankPoints = Math.max(0, payload.rankPoints);
          sess.rankTier = getRankTierForPoints(sess.rankPoints);
        }
        const existingLb = serverLeaderboard.get(sess.uid);
        if (existingLb) {
          existingLb.nickname = sess.nickname;
          existingLb.level = sess.level;
          existingLb.characterId = sess.characterId;
          existingLb.rankPoints = sess.rankPoints;
          existingLb.rankTier = sess.rankTier;
          if (typeof payload.totalWins === 'number') existingLb.totalWins = payload.totalWins;
          if (typeof payload.totalEliminations === 'number') {
            existingLb.totalEliminations = payload.totalEliminations;
          }
          existingLb.updatedAt = Date.now();
        }
        if (sess.partyId) {
          const p = parties.get(sess.partyId);
          const m = p?.members.get(sess.uid);
          if (m) {
            m.nickname = sess.nickname;
            m.level = sess.level;
            m.characterId = sess.characterId;
            if (p) broadcastParty(p);
          }
        }
        broadcastPresence();
        return;
      }

      if (type === 'party:create') {
        removeFromParty(sess.uid);
        const p = ensurePartyForUser(sess);
        broadcastParty(p);
        return;
      }

      if (type === 'party:join') {
        const targetPartyId = String(payload.partyId || '').trim();
        const targetParty = parties.get(targetPartyId);
        if (!targetParty) {
          sendJson(ws, 'error', { message: 'Party tidak ditemukan.' });
          return;
        }
        const maxCap = getTeamSizeMaxMembers(targetParty.teamSize);
        if (targetParty.members.size >= maxCap) {
          sendJson(ws, 'error', {
            message: `Party ${targetParty.teamSize} sudah penuh (maks ${maxCap} pemain).`,
          });
          return;
        }
        removeFromParty(sess.uid);
        sess.partyId = targetParty.partyId;
        targetParty.members.set(sess.uid, {
          uid: sess.uid,
          nickname: sess.nickname,
          level: sess.level,
          characterId: sess.characterId,
          ready: false,
          isLeader: false,
          voiceActive: false,
          pingMs: sess.pingMs,
        });
        broadcastParty(targetParty);
        return;
      }

      if (type === 'party:invite') {
        const toUid = String(payload.toUid || '');
        const p = ensurePartyForUser(sess);
        const targetSess = sessions.get(toUid);
        if (targetSess) {
          sendJson(targetSess.ws, 'party:invited', {
            id: `INV-${Date.now()}`,
            partyId: p.partyId,
            fromUid: sess.uid,
            fromNickname: sess.nickname,
            toUid,
            mode: p.mode,
            teamSize: p.teamSize,
            status: 'pending',
            createdAt: new Date().toISOString(),
          });
        }
        return;
      }

      if (type === 'party:ready') {
        const p = ensurePartyForUser(sess);
        const m = p.members.get(sess.uid);
        if (m) {
          m.ready = Boolean(payload.ready);
          broadcastParty(p);
        }
        return;
      }

      if (type === 'party:voice') {
        const p = ensurePartyForUser(sess);
        const m = p.members.get(sess.uid);
        if (m) {
          m.voiceActive = Boolean(payload.active);
          broadcastParty(p);
        }
        return;
      }

      if (type === 'party:mode') {
        const p = ensurePartyForUser(sess);
        if (p.leaderUid === sess.uid) {
          if (typeof payload.mode === 'string') {
            p.mode = normalizeGameMode(payload.mode);
          }
          if (payload.teamSize === 'Solo' || payload.teamSize === 'Duo' || payload.teamSize === 'Squad') {
            p.teamSize = payload.teamSize;
          }
          broadcastParty(p);
        }
        return;
      }

      if (type === 'party:kick') {
        const targetUid = String(payload.targetUid || '');
        const p = ensurePartyForUser(sess);
        if (p.leaderUid === sess.uid && targetUid && targetUid !== sess.uid && p.members.has(targetUid)) {
          removeFromParty(targetUid);
          const kickedSess = sessions.get(targetUid);
          if (kickedSess) {
            const soloParty = ensurePartyForUser(kickedSess);
            sendJson(kickedSess.ws, 'party:kicked', { reason: 'Dikeluarkan oleh pemimpin party.' });
            broadcastParty(soloParty);
          }
        }
        return;
      }

      if (type === 'party:chat') {
        const text = String(payload.text || '').trim().slice(0, 140);
        if (!text) return;
        const p = ensurePartyForUser(sess);
        for (const m of p.members.values()) {
          const ms = sessions.get(m.uid);
          if (ms) {
            sendJson(ms.ws, 'party:chat_msg', {
              id: `MSG-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              senderUid: sess.uid,
              senderNickname: sess.nickname,
              text,
              ts: Date.now(),
            });
          }
        }
        return;
      }

      if (type === 'match:find') {
        const p = ensurePartyForUser(sess);
        if (p.leaderUid !== sess.uid) {
          sendJson(ws, 'error', { message: 'Hanya pemimpin party yang bisa memulai matchmaking.' });
          return;
        }
        const mode = normalizeGameMode(typeof payload.mode === 'string' ? payload.mode : p.mode);
        const teamSize: TeamSize =
          payload.teamSize === 'Solo' || payload.teamSize === 'Duo' || payload.teamSize === 'Squad'
            ? payload.teamSize
            : p.teamSize;

        const maxMembers = mode === 'Training Ground' ? 4 : getTeamSizeMaxMembers(teamSize);
        if (p.members.size > maxMembers) {
          sendJson(ws, 'error', {
            message: `Mode ${mode} (${teamSize}) maksimal ${maxMembers} pemain per party.`,
          });
          return;
        }

        p.mode = mode;
        p.teamSize = teamSize;
        p.status = 'matchmaking';
        broadcastParty(p);

        const queueKey = getMatchmakingQueueKey(mode, teamSize);
        removeFromQueue(p.partyId);
        const qList = matchmakingQueues.get(queueKey) || [];
        qList.push({ partyId: p.partyId, queuedAt: Date.now() });
        matchmakingQueues.set(queueKey, qList);

        if (qList.length >= 2) {
          launchMatchFromQueue(queueKey);
        } else {
          const timer = setTimeout(() => {
            launchMatchFromQueue(queueKey);
          }, 450);
          queueTimers.set(p.partyId, timer);
        }
        return;
      }

      if (type === 'match:cancel') {
        const p = ensurePartyForUser(sess);
        if (p.leaderUid === sess.uid && p.status === 'matchmaking') {
          removeFromQueue(p.partyId);
          p.status = 'open';
          broadcastParty(p);
        }
        return;
      }

      if (type === 'match:state') {
        if (!sess.matchId) return;
        const match = matches.get(sess.matchId);
        if (!match) return;
        const c = match.combatants.get(sess.uid);
        if (!c) return;
        c.x = Number(payload.x ?? c.x);
        c.y = Number(payload.y ?? c.y);
        c.z = Number(payload.z ?? c.z);
        c.yaw = Number(payload.yaw ?? c.yaw);
        c.hp = Number(payload.hp ?? c.hp);
        c.armor = Number(payload.armor ?? c.armor);
        c.stance = String(payload.stance ?? c.stance);
        c.weaponId = String(payload.weaponId ?? c.weaponId);
        if (typeof payload.scopeId === 'string') c.scopeId = payload.scopeId;
        c.kills = Number(payload.kills ?? c.kills);
        c.shooting = Boolean(payload.shooting);

        for (const other of match.combatants.values()) {
          if (other.uid !== sess.uid) {
            const os = sessions.get(other.uid);
            if (os) {
              sendJson(os.ws, 'match:remote_state', c);
            }
          }
        }
        return;
      }

      if (type === 'match:loot_pickup') {
        if (!sess.matchId) return;
        const match = matches.get(sess.matchId);
        const lootId = String(payload.lootId || '');
        if (!match || !lootId || match.takenLootIds.has(lootId)) return;
        match.takenLootIds.add(lootId);
        for (const other of match.combatants.values()) {
          const os = sessions.get(other.uid);
          if (os) {
            sendJson(os.ws, 'match:loot_taken', { lootId, byUid: sess.uid });
          }
        }
        return;
      }

      if (type === 'match:leave') {
        if (sess.matchId) {
          const match = matches.get(sess.matchId);
          if (match) {
            match.combatants.delete(sess.uid);
            if (match.combatants.size === 0) {
              matches.delete(sess.matchId);
            }
          }
          sess.matchId = null;
        }
        sess.status = 'in_lobby';
        if (sess.partyId) {
          const p = parties.get(sess.partyId);
          if (p) {
            p.status = 'open';
            broadcastParty(p);
          }
        }
        broadcastPresence();
        return;
      }
    });

    ws.on('close', () => {
      if (!boundUid) return;
      const sess = sessions.get(boundUid);
      if (sess && sess.ws === ws) {
        removeFromParty(boundUid);
        sessions.delete(boundUid);
        broadcastPresence();
      }
    });
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Last Survivor server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Last Survivor server:', err);
  process.exit(1);
});
