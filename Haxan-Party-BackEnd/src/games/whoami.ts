// Quem Sou Eu — cada jogador recebe uma personalidade que todos veem, menos ele mesmo.
import type { WhoAmIAction, WhoAmIMatchResult, WhoAmIOverall, WhoAmIPhase, WhoAmIView } from './protocol';
import {
  applyTimer, canControl, deny, isTimerAction, newTimer, passView, pick, shuffle, timerView,
  type Ctx, type GameEngine, type Pass, type Rng, type Timer,
} from './engine';

const TIMER_SECONDS = 120;

interface PlayerData {
  seatId: string;
  personality: string;
  guessed: boolean;
  roundsToGuess: number | null;
}

export interface WhoAmIState {
  phase: WhoAmIPhase;
  local: boolean;
  seatIds: string[];
  pool: string[];
  players: PlayerData[];
  currentRound: number;
  matchNumber: number;
  history: { matchNumber: number; results: WhoAmIMatchResult[] }[];
  pass: Pass;
  peeked: string[];
  timer: Timer;
}

function assign(rng: Rng, pool: string[], seatIds: string[]): PlayerData[] {
  const shuffled = shuffle(rng, pool);
  let selected: string[] = [];
  while (selected.length < seatIds.length && shuffled.length) selected = selected.concat(shuffled);
  return seatIds.map((seatId, i) => ({ seatId, personality: selected[i], guessed: false, roundsToGuess: null }));
}

function newMatch(s: WhoAmIState, { rng }: Ctx, matchNumber: number): WhoAmIState {
  return {
    ...s,
    phase: s.local ? 'reveal' : 'playing',
    players: assign(rng, s.pool, s.seatIds),
    currentRound: 1,
    matchNumber,
    pass: { index: 0, revealed: false },
    peeked: [],
    timer: newTimer(TIMER_SECONDS),
  };
}

export function computeOverall(history: WhoAmIState['history'], seatIds: string[]): WhoAmIOverall[] {
  const stats = new Map<string, WhoAmIOverall>();
  const get = (seatId: string) => {
    if (!stats.has(seatId)) stats.set(seatId, { seatId, totalRounds: 0, matchesGuessed: 0, totalMatches: history.length, history: [] });
    return stats.get(seatId)!;
  };
  seatIds.forEach(get);
  for (const m of history) {
    for (const r of m.results) {
      const st = get(r.seatId);
      st.totalRounds += r.roundsToGuess;
      if (r.guessed) st.matchesGuessed += 1;
      st.history.push({ matchNumber: m.matchNumber, rounds: r.roundsToGuess, guessed: r.guessed, personality: r.personality });
    }
  }
  return [...stats.values()].sort((a, b) => b.matchesGuessed - a.matchesGuessed || a.totalRounds - b.totalRounds);
}

export const whoamiEngine: GameEngine<WhoAmIState, WhoAmIAction, WhoAmIView> = {
  mode: 'whoami',
  minPlayers: 2,

  init({ seats, content, local }, ctx) {
    const pool = [...new Set(content.flatMap((t) => t.personalities ?? []).map((p) => p.trim()).filter(Boolean))];
    if (pool.length === 0) throw new Error('Os temas escolhidos não têm personalidades.');
    const base: WhoAmIState = {
      phase: 'playing',
      local,
      seatIds: seats.map((s) => s.id),
      pool,
      players: [],
      currentRound: 1,
      matchNumber: 1,
      history: [],
      pass: { index: 0, revealed: false },
      peeked: [],
      timer: newTimer(TIMER_SECONDS),
    };
    return newMatch(base, ctx, 1);
  },

  apply(s, a, actor, ctx) {
    const control = canControl(actor);
    if (isTimerAction(a)) {
      if (!control) return deny('Só o líder controla o tempo.');
      return { state: { ...s, timer: applyTimer(s.timer, a, ctx.now) } };
    }
    const idxOf = (seatId: string) => s.players.findIndex((p) => p.seatId === seatId);
    const updatePlayer = (i: number, patch: Partial<PlayerData>) =>
      s.players.map((p, j) => (j === i ? { ...p, ...patch } : p));

    switch (a.type) {
      case 'PASS_REVEAL': {
        if (!actor.local || s.phase !== 'reveal') return deny('Agora não.');
        return { state: { ...s, pass: { ...s.pass, revealed: true } } };
      }
      case 'PASS_NEXT': {
        if (!actor.local || s.phase !== 'reveal') return deny('Agora não.');
        if (s.pass.index >= s.seatIds.length - 1) return { state: { ...s, phase: 'playing', pass: { ...s.pass, revealed: false } } };
        return { state: { ...s, pass: { index: s.pass.index + 1, revealed: false } } };
      }
      case 'REROLL': {
        if (!control) return deny('Só o líder pode sortear de novo.');
        if (s.phase !== 'reveal' && s.phase !== 'playing') return deny('Agora não.');
        const i = idxOf(a.seatId);
        if (i < 0) return deny('Jogador inválido.');
        const current = s.players[i].personality;
        const usedByOthers = new Set(s.players.filter((_, j) => j !== i).map((p) => p.personality));
        let candidates = s.pool.filter((p) => !usedByOthers.has(p) && p !== current);
        if (!candidates.length) candidates = s.pool.filter((p) => p !== current);
        if (!candidates.length) candidates = s.pool;
        return { state: { ...s, players: updatePlayer(i, { personality: pick(ctx.rng, candidates), guessed: false, roundsToGuess: null }) } };
      }
      case 'PEEK_OWN': {
        if (s.phase !== 'playing' || !actor.seatId || idxOf(actor.seatId) < 0) return deny('Agora não.');
        if (s.peeked.includes(actor.seatId)) return { state: s };
        return { state: { ...s, peeked: [...s.peeked, actor.seatId] } };
      }
      case 'TOGGLE_GUESS': {
        if (s.phase !== 'playing') return deny('Agora não.');
        const isPlayer = actor.seatId !== null && s.seatIds.includes(actor.seatId);
        if (!control && !isPlayer) return deny('Você não está nesta partida.');
        const i = idxOf(a.seatId);
        if (i < 0) return deny('Jogador inválido.');
        const p = s.players[i];
        const guessed = !p.guessed;
        return { state: { ...s, players: updatePlayer(i, { guessed, roundsToGuess: guessed ? (p.roundsToGuess ?? s.currentRound) : null }) } };
      }
      case 'ADJUST_ROUNDS': {
        if (!control) return deny('Só o líder ajusta.');
        if (s.phase !== 'playing') return deny('Agora não.');
        const i = idxOf(a.seatId);
        if (i < 0 || !s.players[i].guessed) return deny('Jogador inválido.');
        const delta = a.delta === -1 ? -1 : 1;
        return { state: { ...s, players: updatePlayer(i, { roundsToGuess: Math.max(1, (s.players[i].roundsToGuess ?? s.currentRound) + delta) }) } };
      }
      case 'NEXT_ROUND': {
        if (!control) return deny('Só o líder avança.');
        if (s.phase !== 'playing') return deny('Agora não.');
        return { state: { ...s, currentRound: s.currentRound + 1 } };
      }
      case 'END_MATCH': {
        if (!control) return deny('Só o líder encerra.');
        if (s.phase !== 'playing') return deny('Agora não.');
        const results: WhoAmIMatchResult[] = s.players.map((p) => ({
          seatId: p.seatId,
          personality: p.personality,
          guessed: p.guessed,
          roundsToGuess: p.guessed ? (p.roundsToGuess ?? s.currentRound) : s.currentRound,
        }));
        const history = [...s.history.filter((m) => m.matchNumber !== s.matchNumber), { matchNumber: s.matchNumber, results }];
        return { state: { ...s, phase: 'ended', history, timer: { ...s.timer, endsAt: null } } };
      }
      case 'NEXT_MATCH': {
        if (!control) return deny('Só o líder avança.');
        if (s.phase !== 'ended') return deny('Agora não.');
        return { state: newMatch(s, ctx, s.matchNumber + 1) };
      }
      case 'SHOW_OVERALL': {
        if (!control) return deny('Só o líder mostra o placar.');
        if (s.phase !== 'ended') return deny('Agora não.');
        const overall = computeOverall(s.history, s.seatIds);
        const best = overall[0];
        return {
          state: { ...s, phase: 'overall_ended' },
          report: {
            result: { matches: s.history.length },
            players: overall.map((o) => ({
              seatId: o.seatId,
              score: o.matchesGuessed,
              won: !!best && best.matchesGuessed > 0 && o.matchesGuessed === best.matchesGuessed && o.totalRounds === best.totalRounds,
            })),
          },
        };
      }
      case 'RESET': {
        if (!control) return deny('Só o líder recomeça.');
        return { state: newMatch({ ...s, history: [] }, ctx, 1) };
      }
      default:
        return deny('Ação desconhecida.');
    }
  },

  view(s, viewer, now) {
    const me = viewer.seatId;
    const ended = s.phase === 'ended' || s.phase === 'overall_ended';
    const passSeat = s.seatIds[s.pass.index];
    return {
      phase: s.phase,
      currentRound: s.currentRound,
      matchNumber: s.matchNumber,
      players: s.players.map((p) => {
        let visible: boolean;
        if (viewer.local) visible = s.phase !== 'reveal';
        else visible = p.seatId !== me || p.guessed || ended || s.peeked.includes(p.seatId);
        return { seatId: p.seatId, personality: visible ? p.personality : null, guessed: p.guessed, roundsToGuess: p.roundsToGuess };
      }),
      pass:
        viewer.local && s.phase === 'reveal'
          ? {
              ...passView(s.pass, s.seatIds),
              personality: s.pass.revealed ? (s.players.find((p) => p.seatId === passSeat)?.personality ?? null) : null,
            }
          : null,
      history: s.history,
      overall: computeOverall(s.history, s.seatIds),
      timer: timerView(s.timer, now),
    };
  },
};
