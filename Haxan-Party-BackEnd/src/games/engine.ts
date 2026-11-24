// Infraestrutura comum dos motores de jogo (puros e determinísticos com RNG injetado).
import type { GameMode, PassView, SuperTrunfoAttribute, SuperTrunfoCard, TimerAction, TimerView } from './protocol';

// ---------------------------------------------------------------- tipos base
export interface Seat {
  id: string;
  name: string;
  avatar?: string;
  userId?: string | null;
}

/** Quem está agindo. local = dono da sala local (controla todos os jogadores). */
export interface Actor {
  seatId: string | null;
  isHost: boolean;
  local: boolean;
}

/** Quem está olhando (para filtrar informações secretas). */
export interface Viewer {
  seatId: string | null;
  local: boolean;
}

export interface ThemeContent {
  id: string;
  name: string;
  color: string;
  questions?: string[];
  scenarios?: { honest: string; impostorVariations: string[] }[];
  personalities?: string[];
  attributes?: SuperTrunfoAttribute[];
  cards?: SuperTrunfoCard[];
}

export interface MatchReport {
  result: Record<string, unknown>;
  players: { seatId: string; score?: number | null; won?: boolean | null }[];
}

export interface Ctx {
  rng: Rng;
  now: number;
}

export type ApplyResult<S> = { state: S; report?: MatchReport } | { error: string };

export interface GameEngine<S, A, V, C = unknown> {
  mode: GameMode;
  minPlayers: number;
  /** valida/normaliza a config e o conteúdo; lança Error com mensagem amigável */
  init(args: { seats: Seat[]; config: C | undefined; content: ThemeContent[]; local: boolean }, ctx: Ctx): S;
  apply(state: S, action: A, actor: Actor, ctx: Ctx): ApplyResult<S>;
  view(state: S, viewer: Viewer, now: number): V;
}

export const deny = (error: string) => ({ error });
export const canControl = (a: Actor) => a.local || a.isHost;

// ---------------------------------------------------------------- RNG
export interface Rng {
  /** inteiro em [0, n) */
  int(n: number): number;
}

export const cryptoRng: Rng = {
  int(n) {
    if (n <= 1) return 0;
    // rejeição para evitar viés de módulo
    const limit = Math.floor(0x100000000 / n) * n;
    const buf = new Uint32Array(1);
    do crypto.getRandomValues(buf);
    while (buf[0] >= limit);
    return buf[0] % n;
  },
};

/** RNG determinístico (mulberry32) para testes. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  return {
    int(n) {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      return Math.floor(r * n);
    },
  };
}

export function shuffle<T>(rng: Rng, arr: readonly T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const pick = <T>(rng: Rng, arr: readonly T[]): T => arr[rng.int(arr.length)];

/**
 * Sorteia um índice de `size` evitando os já usados; quando todos foram usados, recomeça.
 * Retorna [índice, novaListaDeUsados].
 */
export function pickUnused(rng: Rng, size: number, used: number[]): [number, number[]] {
  const usedSet = new Set(used.filter((i) => i < size));
  let free = [...Array(size).keys()].filter((i) => !usedSet.has(i));
  let base = [...usedSet];
  if (free.length === 0) {
    free = [...Array(size).keys()];
    base = [];
  }
  const idx = pick(rng, free);
  return [idx, [...base, idx]];
}

// ---------------------------------------------------------------- Timer
export interface Timer {
  durationMs: number;
  endsAt: number | null;
  remainingMs: number;
}

export const newTimer = (seconds: number): Timer => ({ durationMs: seconds * 1000, endsAt: null, remainingMs: seconds * 1000 });
export const startedTimer = (seconds: number, now: number): Timer => ({ durationMs: seconds * 1000, endsAt: now + seconds * 1000, remainingMs: seconds * 1000 });

export function applyTimer(t: Timer, a: TimerAction, now: number): Timer {
  switch (a.type) {
    case 'TIMER_START':
      return t.endsAt ? t : { ...t, endsAt: now + t.remainingMs };
    case 'TIMER_PAUSE':
      return t.endsAt ? { ...t, endsAt: null, remainingMs: Math.max(0, t.endsAt - now) } : t;
    case 'TIMER_ADD': {
      const ms = Math.max(-600, Math.min(600, Math.round(a.seconds))) * 1000;
      return t.endsAt ? { ...t, endsAt: Math.max(now, t.endsAt + ms) } : { ...t, remainingMs: Math.max(0, t.remainingMs + ms) };
    }
    case 'TIMER_RESET':
      return { ...t, endsAt: null, remainingMs: t.durationMs };
  }
}

export const isTimerAction = (a: { type: string }): a is TimerAction => a.type.startsWith('TIMER_');

export function timerView(t: Timer, now: number): TimerView {
  // um timer vencido aparece como parado em 0
  if (t.endsAt !== null && t.endsAt <= now) return { durationMs: t.durationMs, endsAt: null, remainingMs: 0 };
  return { ...t };
}

// ---------------------------------------------------------------- Passa-o-celular (modo local)
export interface Pass {
  index: number;
  revealed: boolean;
}

export const passView = (p: Pass, seatIds: string[]): PassView => ({
  index: p.index,
  seatId: seatIds[p.index],
  revealed: p.revealed,
  total: seatIds.length,
});
