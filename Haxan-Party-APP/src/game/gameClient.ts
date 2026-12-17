// Conexão com a sala de jogo no servidor. O cliente NÃO tem lógica de jogo:
// ele envia intenções (ACTION) e recebe a visão pronta (STATE) para exibir.
// Arquivo compartilhado entre ito-web e ito-app — mantenha os dois iguais.
import { api, ApiError, getFreshAccessToken } from '../services/api';
import type { ClientMessage, GameAction, RoomAction, RoomView, ServerMessage } from './protocol';

export type ConnectionStatus = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed';

type Listener = () => void;

export interface ClientEvents {
  onRejected?: (reason: string) => void;
  onError?: (message: string) => void;
  onReaction?: (seatId: string, playerName: string, reactionType: string) => void;
}

/** Id estável por aba (reconexão sem duplicar jogador; permite 2 abas da mesma conta). */
function getClientId(): string {
  try {
    let id = sessionStorage.getItem('ito_client_id');
    if (!id) {
      id = Math.random().toString(36).slice(2, 12);
      sessionStorage.setItem('ito_client_id', id);
    }
    return id;
  } catch {
    return Math.random().toString(36).slice(2, 12);
  }
}

export class GameClient {
  room: RoomView | null = null;
  status: ConnectionStatus = 'idle';
  code: string | null = null;

  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private events: ClientEvents = {};
  private seq = 0;
  private closedByUser = false;
  private attempts = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private profile: { name: string; avatar?: string } = { name: 'Jogador' };

  setEvents(events: ClientEvents) {
    this.events = events;
  }

  subscribe(l: Listener) {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  }

  private emit() {
    this.listeners.forEach((l) => l());
  }

  // ---------------------------------------------------------------- salas

  async createOnline(name: string, avatar?: string) {
    const { code } = await api.rooms.create({ kind: 'online' });
    await this.connect(code, name, avatar);
    return code;
  }

  async createLocal(mode: RoomView['gameMode'], players: string[], name: string) {
    const { code } = await api.rooms.create({ kind: 'local', mode, players });
    await this.connect(code, name);
    return code;
  }

  async join(code: string, name: string, avatar?: string) {
    const normalized = code.toUpperCase().trim();
    try {
      await api.rooms.get(normalized);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) throw new Error('Sala não encontrada! Confira o código de 4 letras.');
      throw err;
    }
    await this.connect(normalized, name, avatar);
  }

  leave() {
    this.closedByUser = true;
    this.send({ type: 'LEAVE' });
    this.teardown();
    this.room = null;
    this.code = null;
    this.status = 'idle';
    this.emit();
  }

  // ---------------------------------------------------------------- envio

  /** Ação de sala (lobby/setup) ou, com GAME, de jogo. */
  act(action: RoomAction) {
    this.send({ type: 'ACTION', seq: ++this.seq, action });
  }

  game(action: GameAction) {
    this.act({ type: 'GAME', action });
  }

  react(reactionType: string) {
    this.send({ type: 'REACTION', reactionType });
  }

  updateAvatar(avatar: string) {
    this.profile.avatar = avatar;
    this.send({ type: 'UPDATE_AVATAR', avatar });
  }

  // ---------------------------------------------------------------- conexão

  private connect(code: string, name: string, avatar?: string): Promise<void> {
    this.teardown();
    this.closedByUser = false;
    this.attempts = 0;
    this.code = code;
    this.profile = { name, avatar };
    this.room = null;
    return this.open(true);
  }

  private async open(first: boolean): Promise<void> {
    const token = await getFreshAccessToken();
    if (!token) throw new Error('Entre (ou jogue como convidado) para continuar.');
    if (this.closedByUser) return;
    this.status = first ? 'connecting' : 'reconnecting';
    this.emit();

    return new Promise((resolve, reject) => {
      const ws = new WebSocket(api.rooms.wsUrl(this.code!, getClientId()), ['haxan-v1', `bearer.${token}`]);
      this.ws = ws;
      let settled = false;

      ws.onopen = () => {
        this.send({ type: 'JOIN', playerName: this.profile.name, avatar: this.profile.avatar });
        this.startHeartbeat();
      };
      ws.onmessage = (e) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(e.data);
        } catch {
          return;
        }
        if (msg.type === 'STATE') {
          this.room = msg.room;
          this.status = 'open';
          this.attempts = 0;
          if (!settled) {
            settled = true;
            resolve();
          }
          this.emit();
        } else if (msg.type === 'REJECTED') {
          this.events.onRejected?.(msg.reason);
        } else if (msg.type === 'REACTION') {
          this.events.onReaction?.(msg.seatId, msg.playerName, msg.reactionType);
        } else if (msg.type === 'ERROR') {
          this.events.onError?.(msg.message);
        }
      };
      ws.onclose = (e) => {
        if (this.ws !== ws) return;
        this.stopHeartbeat();
        if (!settled) {
          settled = true;
          reject(new Error(e.code === 4003 ? 'Sala cheia.' : 'Não foi possível entrar na sala.'));
          this.status = 'closed';
          this.emit();
          return;
        }
        if (this.closedByUser || e.code === 4000 || e.code === 4003) {
          this.status = 'closed';
          this.emit();
          return;
        }
        this.scheduleReconnect();
      };
    });
  }

  private scheduleReconnect() {
    if (!this.code || this.closedByUser) return;
    if (this.attempts >= 6) {
      this.status = 'closed';
      this.events.onError?.('Conexão perdida com a sala.');
      this.emit();
      return;
    }
    this.attempts++;
    this.status = 'reconnecting';
    this.emit();
    const delay = Math.min(1000 * 2 ** (this.attempts - 1), 8000);
    this.retryTimer = setTimeout(() => {
      this.open(false).catch(() => this.scheduleReconnect());
    }, delay);
  }

  private teardown() {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
    this.stopHeartbeat();
    const ws = this.ws;
    this.ws = null;
    if (ws) {
      try {
        ws.close(1000);
      } catch {}
    }
  }

  private send(msg: ClientMessage) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  private startHeartbeat() {
    this.stopHeartbeat();
    this.heartbeat = setInterval(() => this.send({ type: 'PING' }), 25_000);
  }

  private stopHeartbeat() {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
  }
}

export const gameClient = new GameClient();
