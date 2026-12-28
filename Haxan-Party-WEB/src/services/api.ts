// Cliente da API (Cloudflare Worker ito-backend).
// Arquivo compartilhado entre ito-web e ito-app — mantenha os dois iguais.
import { getIconComponent } from '../utils/iconMap';
import type { BaseTheme, ImpostorScenario } from '../types/game';
import type { SuperTrunfoAttribute, SuperTrunfoCard } from '../game/protocol';
import { session, type Session, type SessionUser } from './session';

/** Origem do backend. Padrão: https://backparty.haxan.com.br */
export const API_ORIGIN: string = (
  import.meta.env.VITE_API_URL || 'https://backparty.haxan.com.br'
).replace(/\/$/, '');
const API_BASE = `${API_ORIGIN}/api/v1`;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** true quando o erro é de rede (sem internet / servidor fora / CORS). */
export const isNetworkError = (err: unknown) => err instanceof TypeError;

let refreshing: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  const s = session.get();
  if (!s?.refreshToken) return false;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: s.refreshToken }),
        });
        if (res.status === 401) {
          session.set(null); // sessão inválida → volta para a tela de login
          return false;
        }
        if (!res.ok) return false;
        session.set((await res.json()) as Session);
        return true;
      } catch {
        return false;
      } finally {
        setTimeout(() => (refreshing = null), 0);
      }
    })();
  }
  return refreshing;
}

type FetchOpts = { method?: string; body?: unknown; auth?: boolean };

export async function apiFetch<T = any>(path: string, opts: FetchOpts = {}): Promise<T> {
  const doFetch = () => {
    const token = opts.auth === false ? null : session.get()?.accessToken;
    return fetch(`${API_BASE}${path}`, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers: {
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  };

  let res = await doFetch();
  if (res.status === 401 && opts.auth !== false && session.get() && (await refreshSession())) {
    res = await doFetch();
  }
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail || detail;
    } catch {}
    throw new ApiError(res.status, detail);
  }
  return res.json() as Promise<T>;
}

/** Garante um access token válido (usado pelo WebSocket do multiplayer). */
export async function getFreshAccessToken(): Promise<string | null> {
  const s = session.get();
  if (!s) return null;
  try {
    const [, payload] = s.accessToken.split('.');
    const b64 = payload.replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
    const { exp } = JSON.parse(atob(padded));
    if (exp * 1000 - Date.now() < 60_000) await refreshSession();
  } catch {
    await refreshSession();
  }
  return session.get()?.accessToken ?? null;
}

// ---------------- Tipos ----------------

export type ApiThemeResponse = {
  id: string;
  original_theme_id: string;
  game_id: string;
  name: string;
  description: string;
  color: string;
  text_color: string;
  button_color?: string | null;
  icon: string;
  image_url?: string | null;
  is_active: boolean;
  is_custom?: boolean;
};

export type GameId = 'classic' | 'impostor' | 'whoami' | 'whatdoyouknow' | 'translator' | 'supertrunfo' | 'playedwith';

export type CustomTheme = BaseTheme & {
  questions?: string[];
  personalities?: string[];
  scenarios?: ImpostorScenario[];
  attributes?: SuperTrunfoAttribute[];
  cards?: SuperTrunfoCard[];
};

export type CustomThemeInput = {
  name: string;
  description?: string;
  color?: string;
  textColor?: string;
  buttonColor?: string | null;
  icon?: string;
  imageUrl?: string | null;
  questions?: string[];
  personalities?: string[];
  scenarios?: ImpostorScenario[];
  attributes?: SuperTrunfoAttribute[];
  cards?: Omit<SuperTrunfoCard, 'id'>[];
};

export type SavedPlayer = { name: string; avatar: string | null };

export type TranslatorLanguage = { code: string; name: string; flag: string; locale: string };
export type TranslatorSettings = { obfuscateNames: boolean; doubleBounce: boolean; shiftPronouns: boolean; censorMatches: boolean };
export type TranslatorFidelity = { score: number; title: string; description: string; tone: 'emerald' | 'sky' | 'yellow' | 'orange' | 'red' };
export type TranslatorEvent =
  | { type: 'start'; steps: { from: string; to: string }[]; preparedText: string }
  | { type: 'step'; index: number; status: 'running'; input: string }
  | { type: 'step'; index: number; status: 'success'; output: string }
  | { type: 'error'; index: number; message: string }
  | { type: 'done'; finalText: string; displayText: string; fidelity: TranslatorFidelity };

export type MatchHistoryItem = {
  id: string;
  gameMode: GameId;
  roomCode: string | null;
  themeIds: string[];
  result: Record<string, unknown>;
  startedAt: number | null;
  endedAt: number;
  isHost: boolean;
  players: { name: string; userId: string | null; score: number | null; won: boolean | null }[];
};

export type Stats = {
  totals: { played: number; wins: number };
  byGame: { gameMode: GameId; played: number; wins: number; totalScore: number; lastPlayedAt: number }[];
};

export interface FriendUser {
  id: string;
  displayName: string;
  avatar: string | null;
  friendCode: string | null;
  createdAt?: number;
}

export interface FriendItem {
  friendshipId: string;
  friendshipSince: number;
  id: string;
  displayName: string;
  avatar: string | null;
  friendCode: string | null;
  createdAt: number;
}

export interface FriendRequestItem {
  requestId: string;
  createdAt: number;
  user: FriendUser;
}

export interface FriendsData {
  friends: FriendItem[];
  incoming: FriendRequestItem[];
  outgoing: FriendRequestItem[];
}

export interface GameInviteItem {
  id: string;
  roomCode: string;
  gameMode: string;
  createdAt: number;
  expiresAt: number;
  from: {
    id: string;
    displayName: string;
    avatar: string | null;
  };
}

export interface FriendProfileData {
  user: SessionUser & { friendCode?: string };
  friendshipStatus: 'self' | 'friends' | 'pending_sent' | 'pending_received' | 'none';
  stats: {
    totals: { played: number; wins: number };
    byGame: { gameMode: GameId; played: number; wins: number; totalScore: number; lastPlayedAt: number }[];
  };
  recentMatches: { id: string; gameMode: string; endedAt: number; won: boolean | null; score: number | null }[];
}

export function resolveImageUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `${API_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

const toTheme = (t: ApiThemeResponse & Partial<CustomTheme>): CustomTheme => ({
  id: t.original_theme_id || t.id,
  original_theme_id: t.original_theme_id,
  game_id: t.game_id,
  name: t.name,
  description: t.description || '',
  color: t.color,
  textColor: t.text_color,
  buttonColor: t.button_color || undefined,
  icon: getIconComponent(t.icon),
  imageUrl: t.image_url ?? t.imageUrl ?? null,
  ...(t.questions && { questions: t.questions }),
  ...(t.personalities && { personalities: t.personalities }),
  ...(t.scenarios && { scenarios: t.scenarios }),
  ...(t.attributes && { attributes: t.attributes }),
  ...(t.cards && { cards: t.cards }),
});

// ---------------- API ----------------

export const api = {
  // --- conteúdo (público; com login também retorna conteúdo de temas do usuário) ---
  async getGames() {
    return apiFetch('/games');
  },

  /** Temas OFICIAIS do jogo. Os temas do usuário vêm de api.themes.list(). */
  async getThemes(gameId: string): Promise<BaseTheme[]> {
    const data = await apiFetch<ApiThemeResponse[]>(`/games/${gameId}/themes`);
    return data.filter((t) => !t.is_custom).map(toTheme);
  },

  async getThemeContent(gameId: string, themeId: string): Promise<{
    questions?: string[];
    scenarios?: ImpostorScenario[];
    personalities?: string[];
    attributes?: SuperTrunfoAttribute[];
    cards?: SuperTrunfoCard[];
  }> {
    return apiFetch(`/games/${encodeURIComponent(gameId)}/themes/${encodeURIComponent(themeId)}/content`);
  },

  // --- autenticação ---
  auth: {
    guest: (displayName?: string) => apiFetch<Session>('/auth/guest', { body: { displayName } }),
    register: (email: string, password: string, displayName?: string) =>
      apiFetch<Session>('/auth/register', { body: { email, password, displayName } }),
    login: (email: string, password: string) => apiFetch<Session>('/auth/login', { body: { email, password } }),
    google: (idToken: string) => apiFetch<Session>('/auth/google', { body: { idToken } }),
    logout: (refreshToken: string) => apiFetch('/auth/logout', { body: { refreshToken }, auth: false }),
  },

  // --- perfil / configurações / jogadores ---
  me: {
    get: () => apiFetch<SessionUser>('/me'),
    update: (data: { displayName?: string; avatar?: string | null }) => apiFetch<SessionUser>('/me', { method: 'PATCH', body: data }),
    delete: () => apiFetch('/me', { method: 'DELETE' }),
    getSettings: () => apiFetch<{ audioMuted: boolean; prefs: Record<string, unknown> }>('/me/settings'),
    putSettings: (data: { audioMuted?: boolean; prefs?: Record<string, unknown> }) =>
      apiFetch('/me/settings', { method: 'PUT', body: data }),
    getPlayers: () => apiFetch<SavedPlayer[]>('/me/players'),
    savePlayers: (players: { name: string; avatar?: string | null }[]) => apiFetch('/me/players', { body: players }),
    deletePlayer: (name: string) => apiFetch(`/me/players/${encodeURIComponent(name)}`, { method: 'DELETE' }),
    matches: (limit = 20) => apiFetch<MatchHistoryItem[]>(`/me/matches?limit=${limit}`),
    stats: () => apiFetch<Stats>('/me/stats'),
  },

  // --- temas customizados ---
  themes: {
    async list(gameId: GameId): Promise<CustomTheme[]> {
      const data = await apiFetch<(ApiThemeResponse & Partial<CustomTheme>)[]>(`/me/themes?game=${gameId}`);
      return data.map(toTheme);
    },
    async create(gameId: GameId, input: CustomThemeInput): Promise<CustomTheme> {
      return toTheme(await apiFetch('/me/themes', { body: { gameId, ...input } }));
    },
    async update(id: string, gameId: GameId, input: CustomThemeInput): Promise<CustomTheme> {
      return toTheme(await apiFetch(`/me/themes/${encodeURIComponent(id)}`, { method: 'PUT', body: { gameId, ...input } }));
    },
    delete: (id: string) => apiFetch(`/me/themes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },

  // --- Telefone Sem Fio (tradução em cadeia no servidor) ---
  translator: {
    catalog: () =>
      apiFetch<{ languages: TranslatorLanguage[]; presets: { id: string; name: string; description: string; chain: string[] }[] }>(
        '/translator/catalog',
        { auth: false },
      ),
    randomChain: () => apiFetch<{ chain: string[] }>('/translator/random-chain', { auth: false }),
    /** Executa a cadeia; chama onEvent para cada evento de progresso (NDJSON). */
    async run(
      input: { text: string; chain: string[]; settings: TranslatorSettings },
      onEvent: (e: TranslatorEvent) => void,
      signal?: AbortSignal,
    ) {
      const doFetch = () => {
        const token = session.get()?.accessToken;
        return fetch(`${API_BASE}/translator/run`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify(input),
          signal,
        });
      };
      let res = await doFetch();
      if (res.status === 401 && session.get() && (await refreshSession())) res = await doFetch();
      if (!res.ok || !res.body) {
        let detail = res.statusText;
        try {
          detail = (await res.json()).detail || detail;
        } catch {}
        throw new ApiError(res.status, detail);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
      const emitLine = (raw: string) => {
        const line = raw.trim();
        if (!line) return;
        try {
          onEvent(JSON.parse(line));
        } catch {}
      };
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf('\n')) >= 0) {
          emitLine(buf.slice(0, nl));
          buf = buf.slice(nl + 1);
        }
      }
      if (buf.trim()) emitLine(buf);
    },
  },

  // --- IA (Gemini no servidor) ---
  generateWithAI: <T = any>(kind: GameId, prompt: string) =>
    apiFetch<{ result: T; remaining: number }>('/ai/generate', { body: { kind, prompt } }),

  // --- Imagens R2 ---
  images: {
    async upload(
      file: File,
      folder: 'avatars' | 'themes' | 'cards' | 'general' = 'avatars',
    ): Promise<{ key: string; url: string; size: number; uploaded: string }> {
      const form = new FormData();
      form.append('file', file);
      form.append('folder', folder);
      const doUpload = () => {
        const token = session.get()?.accessToken;
        return fetch(`${API_BASE}/images/upload`, {
          method: 'POST',
          headers: token ? { Authorization: `Bearer ${token}` } : {},
          body: form,
        });
      };
      let res = await doUpload();
      if (res.status === 401 && session.get() && (await refreshSession())) {
        res = await doUpload();
      }
      if (!res.ok) {
        let detail = res.statusText;
        try {
          detail = (await res.json()).detail || detail;
        } catch {}
        throw new ApiError(res.status, detail);
      }
      return res.json();
    },
  },

  // --- salas multiplayer ---
  rooms: {
    create: (body: { kind: 'online' } | { kind: 'local'; mode: GameId; players: string[] }) =>
      apiFetch<{ code: string }>('/rooms', { body }),
    get: (code: string) => apiFetch<{ code: string; kind: string; stage: string; players: number }>(`/rooms/${code}`),
    wsUrl(code: string, clientId: string) {
      const origin = API_ORIGIN || window.location.origin;
      return `${origin.replace(/^http/, 'ws')}/api/v1/rooms/${code}/ws?cid=${encodeURIComponent(clientId)}`;
    },
  },

  // --- amigos ---
  friends: {
    list: () => apiFetch<FriendsData>('/friends'),
    request: (query: string) =>
      apiFetch<{ ok: boolean; status: string; message: string; user: SessionUser }>('/friends/request', { body: { query } }),
    respond: (requestId: string, action: 'accept' | 'decline') =>
      apiFetch<{ ok: boolean; status: string }>('/friends/respond', { body: { requestId, action } }),
    remove: (friendId: string) => apiFetch<{ ok: boolean }>(`/friends/${encodeURIComponent(friendId)}`, { method: 'DELETE' }),
    getProfile: (id: string) => apiFetch<FriendProfileData>(`/friends/${encodeURIComponent(id)}/profile`),
  },

  // --- convites de jogo ---
  invites: {
    list: () => apiFetch<GameInviteItem[]>('/invites'),
    send: (friendId: string, roomCode: string, gameMode: string) =>
      apiFetch<{ ok: boolean; inviteId: string }>('/invites', { body: { friendId, roomCode, gameMode } }),
    respond: (inviteId: string, action: 'accept' | 'decline') =>
      apiFetch<{ ok: boolean; status: string; roomCode: string; gameMode: string }>(
        `/invites/${encodeURIComponent(inviteId)}/respond`,
        { body: { action } },
      ),
  },

  // --- futebol (Wikidata SPARQL em tempo real) ---
  football: {
    search: (q: string) => apiFetch<{ results: FootballSearchResult[] }>(`/football/search?q=${encodeURIComponent(q)}`),
    player: (qid: string) => apiFetch<FootballerDetails>(`/football/player/${encodeURIComponent(qid)}`),
    validatePair: (playerId: string, otherId: string) =>
      apiFetch<PairValidationResult>(
        `/football/validate-pair?playerId=${encodeURIComponent(playerId)}&otherId=${encodeURIComponent(otherId)}`,
      ),
  },
};

export interface FootballSearchResult {
  qid: string;
  name: string;
  description: string;
  imageUrl: string | null;
}

export interface RelatedPlayer {
  qid: string;
  name: string;
  clubName: string;
  imageUrl: string | null;
  sitelinks: number;
}

export interface FootballerDetails {
  qid: string;
  name: string;
  aliases: string[];
  description: string;
  imageUrl: string | null;
  clubs: { clubQid: string; clubName: string; startYear: number | null; endYear: number | null }[];
  teammates: RelatedPlayer[];
  nonTeammates: RelatedPlayer[];
}

export interface PairValidationResult {
  playedTogether: boolean;
  sharedClubs: { clubName: string; period: string }[];
}
