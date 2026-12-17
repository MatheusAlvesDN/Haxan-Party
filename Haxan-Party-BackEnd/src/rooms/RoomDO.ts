// Sessão de jogo: um Durable Object por sala. É a ÚNICA autoridade sobre o estado do jogo.
// Clientes enviam intenções (ACTION); o servidor valida, aplica no motor do jogo e envia a cada
// conexão apenas a visão que ela pode ver (STATE). Serve tanto o modo online quanto o local.
import { DurableObject } from 'cloudflare:workers';
import type { Env } from '../types';
import type {
  ClientMessage, GameConfig, GameMode, RoomAction, RoomKind, RoomStage, RoomView, ServerMessage,
} from '../games/protocol';
import { ENGINES, isGameMode } from '../games';
import { cryptoRng, type Actor, type Seat, type Viewer } from '../games/engine';
import { loadGameContent } from '../games/content';
import { saveMatch } from '../routes/history';

interface SeatRec extends Seat {
  userId: string | null;
}

interface Room {
  code: string;
  kind: RoomKind;
  createdBy: string;
  stage: RoomStage;
  gameMode: GameMode;
  seats: SeatRec[];
  hostSeatId: string | null;
  themeIds: string[];
  themeNames: string[];
  config: GameConfig;
  version: number;
}

interface GameRec {
  mode: GameMode;
  seatIds: string[];
  state: unknown;
}

interface Attachment {
  seatId: string | null; // null = controlador da sala local
  connId: string;
  userId: string;
  userName: string;
  joined: boolean;
}

export interface CreateRoomArgs {
  code: string;
  kind: RoomKind;
  createdBy: string;
  createdByName: string;
  mode?: GameMode;
  players?: string[];
}

const EMPTY_ROOM_TTL_MS = 60 * 60 * 1000;
const MAX_MESSAGE_BYTES = 64 * 1024;
const MAX_SEATS = 30;

export class RoomDO extends DurableObject<Env> {
  private room: Room | null = null;
  private game: GameRec | null = null;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('{"type":"PING"}', '{"type":"PONG"}'));
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get<Room>('room')) ?? null;
      this.game = (await ctx.storage.get<GameRec>('game')) ?? null;
    });
  }

  private async persist() {
    await this.ctx.storage.put({ room: this.room, game: this.game });
  }

  // ---------------------------------------------------------------- RPC (Worker → DO)

  /** Cria a sala. Retorna false se o código já está em uso por alguém conectado. */
  async init(args: CreateRoomArgs): Promise<boolean> {
    if (this.room) return false;
    await this.ctx.storage.deleteAll();
    const seats: SeatRec[] =
      args.kind === 'local'
        ? (args.players ?? []).map((name, i) => ({
            id: `p${i + 1}`,
            name,
            // o dono da sala é associado ao jogador com o mesmo nome (para o histórico)
            userId: name.trim().toLowerCase() === args.createdByName.trim().toLowerCase() ? args.createdBy : null,
          }))
        : [];
    this.room = {
      code: args.code,
      kind: args.kind,
      createdBy: args.createdBy,
      stage: args.kind === 'local' ? 'setup' : 'lobby',
      gameMode: args.mode ?? 'classic',
      seats,
      hostSeatId: null,
      themeIds: [],
      themeNames: [],
      config: {},
      version: 1,
    };
    this.game = null;
    await this.persist();
    await this.ctx.storage.setAlarm(Date.now() + EMPTY_ROOM_TTL_MS);
    return true;
  }

  async info() {
    if (!this.room) return null;
    return { code: this.room.code, kind: this.room.kind, stage: this.room.stage, gameMode: this.room.gameMode, players: this.room.seats.length };
  }

  // ---------------------------------------------------------------- WebSocket

  async fetch(request: Request): Promise<Response> {
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Esperado WebSocket', { status: 426 });
    const room = this.room;
    if (!room) return new Response('Sala não encontrada', { status: 404 });

    const userId = request.headers.get('X-User-Id')!;
    const userName = decodeURIComponent(request.headers.get('X-User-Name') || 'Jogador');
    const clientId = (request.headers.get('X-Client-Id') || crypto.randomUUID()).slice(0, 64);
    if (room.kind === 'local' && userId !== room.createdBy) return new Response('Sala privada', { status: 403 });

    const connId = `${userId}:${clientId}`;
    for (const old of this.ctx.getWebSockets(connId)) {
      try {
        old.close(4000, 'Substituído por nova conexão');
      } catch {}
    }
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server, [connId]);
    server.serializeAttachment({ seatId: null, connId, userId, userName, joined: false } satisfies Attachment);
    const wsProto = request.headers.get('X-WS-Protocol');
    return new Response(null, {
      status: 101,
      webSocket: client,
      ...(wsProto ? { headers: { 'Sec-WebSocket-Protocol': wsProto } } : {}),
    });
  }

  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    const size = typeof raw === 'string' ? raw.length : raw.byteLength;
    if (size > MAX_MESSAGE_BYTES) return this.send(ws, { type: 'ERROR', message: 'Mensagem muito grande' });
    let msg: ClientMessage;
    try {
      msg = JSON.parse(typeof raw === 'string' ? raw : new TextDecoder().decode(raw));
    } catch {
      return;
    }
    const att = this.att(ws);
    if (!att || !this.room) return;

    if (msg.type === 'JOIN') return this.onJoin(ws, att, msg);
    if (!att.joined) return;

    switch (msg.type) {
      case 'ACTION': {
        const error = await this.onAction(att, msg.action);
        if (error) this.send(ws, { type: 'REJECTED', seq: msg.seq, reason: error });
        return;
      }
      case 'REACTION': {
        const seat = this.room.seats.find((s) => s.id === att.seatId);
        this.broadcastRaw({
          type: 'REACTION',
          seatId: att.seatId ?? '',
          playerName: seat?.name ?? att.userName,
          reactionType: String(msg.reactionType ?? '').slice(0, 32),
        });
        return;
      }
      case 'UPDATE_AVATAR': {
        const seat = this.room.seats.find((s) => s.id === att.seatId);
        if (!seat) return;
        seat.avatar = typeof msg.avatar === 'string' ? msg.avatar.slice(0, 200) : undefined;
        await this.commit();
        return;
      }
      case 'LEAVE': {
        await this.onDisconnect(att, ws);
        try {
          ws.close(1000, 'Saiu da sala');
        } catch {}
        return;
      }
    }
  }

  async webSocketClose(ws: WebSocket) {
    const att = this.att(ws);
    if (att) await this.onDisconnect(att, ws);
  }

  async webSocketError(ws: WebSocket) {
    await this.webSocketClose(ws);
  }

  async alarm() {
    const joined = this.ctx.getWebSockets().filter((s) => this.att(s)?.joined);
    if (joined.length === 0) {
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.close(1000, 'Sala expirada');
        } catch {}
      }
      await this.ctx.storage.deleteAll();
      this.room = null;
      this.game = null;
    }
  }

  // ---------------------------------------------------------------- conexão

  private async onJoin(ws: WebSocket, att: Attachment, msg: Extract<ClientMessage, { type: 'JOIN' }>) {
    const room = this.room!;
    if (room.kind === 'online') {
      const name = String(msg.playerName || att.userName).trim().slice(0, 40) || 'Jogador';
      const avatar = typeof msg.avatar === 'string' ? msg.avatar.slice(0, 200) : undefined;
      let seat =
        room.seats.find((s) => s.id === att.connId) ??
        (room.stage === 'playing'
          ? room.seats.find((s) => s.userId === att.userId && !this.isConnected(s.id, ws))
          : undefined);
      if (!seat) {
        if (room.stage === 'playing') {
          this.send(ws, { type: 'ERROR', message: 'A partida já está em andamento.' });
          ws.close(4003, 'Partida em andamento');
          return;
        }
        if (room.seats.length >= MAX_SEATS) {
          this.send(ws, { type: 'ERROR', message: 'Sala cheia' });
          ws.close(4003, 'Sala cheia');
          return;
        }
        seat = { id: att.connId, name, avatar, userId: att.userId };
        room.seats.push(seat);
      } else {
        seat.name = name;
        seat.avatar = avatar;
      }
      att.seatId = seat.id;
      if (!room.hostSeatId || !this.isConnected(room.hostSeatId, ws)) room.hostSeatId = seat.id;
    }
    att.joined = true;
    ws.serializeAttachment(att);
    await this.ctx.storage.deleteAlarm();
    await this.commit();
  }

  private async onDisconnect(att: Attachment, ws: WebSocket) {
    const room = this.room;
    if (!room || !att.joined) return;
    att.joined = false;
    try {
      ws.serializeAttachment(att);
    } catch {}
    // a mesma aba ou assento já reconectou?
    if (this.ctx.getWebSockets(att.connId).some((s) => s !== ws)) return;
    if (att.seatId && this.isConnected(att.seatId, ws)) return;

    if (room.kind === 'online' && att.seatId) {
      const inGame = this.game?.seatIds.includes(att.seatId);
      // fora de uma partida o assento é liberado; durante a partida fica (pode reconectar)
      if (!inGame) room.seats = room.seats.filter((s) => s.id !== att.seatId);
      if (room.hostSeatId === att.seatId) {
        const next = room.seats.find(
          (s) => s.id !== att.seatId && this.isConnected(s.id, ws) && (!this.game || this.game.seatIds.includes(s.id)),
        );
        room.hostSeatId = next?.id ?? (inGame ? att.seatId : null);
      }
    }
    if (this.ctx.getWebSockets().filter((s) => s !== ws && this.att(s)?.joined).length === 0) {
      await this.ctx.storage.setAlarm(Date.now() + EMPTY_ROOM_TTL_MS);
    }
    await this.commit(ws);
  }

  // ---------------------------------------------------------------- ações

  /** Retorna mensagem de erro, ou null se aplicou. */
  private async onAction(att: Attachment, action: RoomAction): Promise<string | null> {
    const room = this.room!;
    const actor: Actor = {
      seatId: att.seatId,
      isHost: room.kind === 'local' || att.seatId === room.hostSeatId,
      local: room.kind === 'local',
    };
    if (!action || typeof action !== 'object') return 'Ação inválida.';

    if (action.type === 'GAME') {
      if (room.stage !== 'playing' || !this.game) return 'Nenhuma partida em andamento.';
      if (!action.action || typeof action.action.type !== 'string') return 'Ação inválida.';
      const engine = ENGINES[this.game.mode];
      let result;
      try {
        result = engine.apply(this.game.state, action.action, actor, { rng: cryptoRng, now: Date.now() });
      } catch (err) {
        console.error('Erro no motor do jogo', err);
        return 'Ação inválida.';
      }
      if ('error' in result) return result.error;
      this.game = { ...this.game, state: result.state };
      await this.commit();
      if (result.report) await this.recordMatch(result.report);
      return null;
    }

    if (!actor.isHost) return 'Só o líder da sala pode fazer isso.';

    switch (action.type) {
      case 'SET_MODE':
        if (room.stage === 'playing') return 'Termine a partida antes.';
        if (!isGameMode(action.mode)) return 'Jogo inválido.';
        room.gameMode = action.mode;
        break;
      case 'OPEN_SETUP':
        if (room.stage !== 'lobby') return 'Agora não.';
        room.stage = 'setup';
        break;
      case 'BACK_TO_LOBBY':
        if (room.kind === 'local') return 'Sala local não tem lobby.';
        room.stage = 'lobby';
        this.game = null;
        this.pruneDisconnectedSeats();
        break;
      case 'END_GAME':
        room.stage = room.kind === 'local' ? 'setup' : 'lobby';
        this.game = null;
        this.pruneDisconnectedSeats();
        break;
      case 'START_GAME':
        return this.startGame(action.themeIds, action.config);
      default:
        return 'Ação desconhecida.';
    }
    await this.commit();
    return null;
  }

  private async startGame(themeIds: unknown, config: unknown): Promise<string | null> {
    const room = this.room!;
    if (room.stage === 'playing') return 'Já existe uma partida em andamento.';
    if (!Array.isArray(themeIds) || themeIds.some((t) => typeof t !== 'string')) return 'Temas inválidos.';
    const engine = ENGINES[room.gameMode];
    const seats = room.kind === 'local' ? room.seats : room.seats.filter((s) => this.isConnected(s.id));
    if (seats.length < engine.minPlayers) return `São necessários pelo menos ${engine.minPlayers} jogadores.`;

    let error: string | null = null;
    // bloqueia outras mensagens enquanto carrega o conteúdo (evita início duplo)
    await this.ctx.blockConcurrencyWhile(async () => {
      if (room.stage === 'playing') {
        error = 'Já existe uma partida em andamento.';
        return;
      }
      try {
        const content = await loadGameContent(this.env, room.gameMode, themeIds as string[], room.createdBy);
        this.pruneDisconnectedSeats();
        const activeSeats = room.kind === 'local' ? room.seats : room.seats.filter((s) => this.isConnected(s.id));
        if (activeSeats.length < engine.minPlayers) {
          error = `São necessários pelo menos ${engine.minPlayers} jogadores.`;
          return;
        }
        const state = engine.init(
          { seats: activeSeats, config: (config ?? {}) as GameConfig, content, local: room.kind === 'local' },
          { rng: cryptoRng, now: Date.now() },
        );
        this.game = { mode: room.gameMode, seatIds: activeSeats.map((s) => s.id), state };
        room.stage = 'playing';
        room.themeIds = content.map((t) => t.id);
        room.themeNames = content.map((t) => t.name);
        room.config = (config ?? {}) as GameConfig;
      } catch (err) {
        error = err instanceof Error ? err.message : 'Não foi possível iniciar.';
      }
    });
    if (error) return error;
    await this.commit();
    return null;
  }

  private pruneDisconnectedSeats() {
    const room = this.room!;
    if (room.kind === 'online') room.seats = room.seats.filter((s) => this.isConnected(s.id));
  }

  private async recordMatch(report: { result: Record<string, unknown>; players: { seatId: string; score?: number | null; won?: boolean | null }[] }) {
    const room = this.room!;
    const hostUserId = room.kind === 'local' ? room.createdBy : (room.seats.find((s) => s.id === room.hostSeatId)?.userId ?? room.createdBy);
    try {
      await saveMatch(this.env, hostUserId, {
        gameMode: room.gameMode,
        roomCode: room.kind === 'online' ? room.code : null,
        themeIds: room.themeIds,
        config: room.config as Record<string, unknown>,
        result: report.result,
        startedAt: null,
        players: report.players.map((p) => {
          const seat = room.seats.find((s) => s.id === p.seatId);
          return { name: seat?.name ?? 'Jogador', userId: seat?.userId ?? null, isMe: false, score: p.score ?? null, won: p.won ?? null };
        }),
      });
    } catch (err) {
      console.error('Falha ao salvar partida', err);
    }
  }

  // ---------------------------------------------------------------- estado → clientes

  private async commit(closing?: WebSocket) {
    this.room!.version++;
    await this.persist();
    this.broadcastState(closing);
  }

  private viewFor(att: Attachment, closing?: WebSocket): RoomView {
    const room = this.room!;
    const local = room.kind === 'local';
    const viewer: Viewer = { seatId: att.seatId, local };
    const now = Date.now();
    let game: RoomView['game'] = null;
    if (this.game) {
      const engine = ENGINES[this.game.mode];
      game = { mode: this.game.mode, state: engine.view(this.game.state, viewer, now) } as RoomView['game'];
    }
    return {
      code: room.code,
      kind: room.kind,
      stage: room.stage,
      gameMode: room.gameMode,
      seats: room.seats.map((s) => ({ id: s.id, name: s.name, avatar: s.avatar, connected: local || this.isConnected(s.id, closing) })),
      hostSeatId: room.hostSeatId,
      mySeatId: att.seatId,
      canControl: local || att.seatId === room.hostSeatId,
      themeNames: room.themeNames,
      game,
      version: room.version,
    };
  }

  private broadcastState(closing?: WebSocket) {
    for (const ws of this.ctx.getWebSockets()) {
      if (ws === closing) continue;
      const att = this.att(ws);
      if (!att?.joined) continue;
      this.send(ws, { type: 'STATE', room: this.viewFor(att, closing) });
    }
  }

  private broadcastRaw(msg: ServerMessage) {
    const payload = JSON.stringify(msg);
    for (const ws of this.ctx.getWebSockets()) {
      if (!this.att(ws)?.joined) continue;
      try {
        ws.send(payload);
      } catch {}
    }
  }

  // ---------------------------------------------------------------- utilitários

  private isConnected(seatId: string, except?: WebSocket) {
    return this.ctx
      .getWebSockets()
      .some((ws) => ws !== except && this.att(ws)?.joined && this.att(ws)?.seatId === seatId);
  }

  private att(ws: WebSocket): Attachment | null {
    try {
      return ws.deserializeAttachment() as Attachment;
    } catch {
      return null;
    }
  }

  private send(ws: WebSocket, data: ServerMessage) {
    try {
      ws.send(JSON.stringify(data));
    } catch {}
  }
}
