// Quem Sou Eu — cada jogador recebe uma personalidade que todos veem, menos ele mesmo.
import type {
  WhoAmIAction,
  WhoAmIConfig,
  WhoAmIMatchResult,
  WhoAmIOverall,
  WhoAmIPhase,
  WhoAmIView,
} from './protocol';
import {
  applyTimer, canControl, deny, isTimerAction, newTimer, passView, pick, shuffle, timerView,
  type Ctx, type GameEngine, type Pass, type Rng, type Timer,
} from './engine';

const TIMER_SECONDS = 120;
const ASSAULT_MAX_ROUNDS = 21;
const ASSAULT_TARGET_ROUND = 11;
const ASSAULT_OPTIONS_COUNT = 4;

interface PlayerData {
  seatId: string;
  personality: string;
  guessed: boolean;
  roundsToGuess: number | null;
}

interface AssaultChoiceState {
  targetSeatId: string;
  options: string[];
  chosen: string | null;
}

export interface WhoAmIState {
  phase: WhoAmIPhase;
  assaultMode: boolean;
  local: boolean;
  seatIds: string[];
  assaultOrder: string[];
  pool: string[];
  players: PlayerData[];
  choices: Record<string, AssaultChoiceState>;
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

function assignAssaultChoices(
  rng: Rng,
  pool: string[],
  order: string[],
  matchNumber: number,
): Record<string, AssaultChoiceState> {
  let deck = shuffle(rng, pool);
  let cursor = 0;

  const drawDistinct = (count: number): string[] => {
    const picked: string[] = [];
    const seen = new Set<string>();
    while (picked.length < count) {
      if (cursor >= deck.length) {
        deck = shuffle(rng, pool);
        cursor = 0;
      }
      const candidate = deck[cursor++];
      if (!seen.has(candidate)) {
        seen.add(candidate);
        picked.push(candidate);
      }
    }
    return picked;
  };

  const shift = ((matchNumber - 1) % Math.max(1, order.length - 1)) + 1;
  const choices: Record<string, AssaultChoiceState> = {};
  for (let i = 0; i < order.length; i++) {
    const chooserId = order[i];
    const targetSeatId = order[(i + shift) % order.length];
    choices[chooserId] = {
      targetSeatId,
      options: drawDistinct(Math.min(ASSAULT_OPTIONS_COUNT, pool.length)),
      chosen: null,
    };
  }
  return choices;
}

function newMatch(s: WhoAmIState, { rng }: Ctx, matchNumber: number): WhoAmIState {
  if (s.assaultMode) {
    return {
      ...s,
      phase: 'choosing',
      players: s.seatIds.map((seatId) => ({ seatId, personality: '', guessed: false, roundsToGuess: null })),
      choices: assignAssaultChoices(rng, s.pool, s.assaultOrder, matchNumber),
      currentRound: 1,
      matchNumber,
      pass: { index: 0, revealed: false },
      peeked: [],
      timer: newTimer(TIMER_SECONDS),
    };
  }
  return {
    ...s,
    phase: s.local ? 'reveal' : 'playing',
    players: assign(rng, s.pool, s.seatIds),
    choices: {},
    currentRound: 1,
    matchNumber,
    pass: { index: 0, revealed: false },
    peeked: [],
    timer: newTimer(TIMER_SECONDS),
  };
}

export function computeOverall(
  history: WhoAmIState['history'],
  seatIds: string[],
  assaultMode = false,
): WhoAmIOverall[] {
  const stats = new Map<string, WhoAmIOverall>();
  const get = (seatId: string) => {
    if (!stats.has(seatId)) {
      stats.set(seatId, {
        seatId,
        totalRounds: 0,
        matchesGuessed: 0,
        totalMatches: history.length,
        totalScore: assaultMode ? 0 : undefined,
        history: [],
      });
    }
    return stats.get(seatId)!;
  };
  seatIds.forEach(get);
  for (const m of history) {
    for (const r of m.results) {
      const st = get(r.seatId);
      st.totalRounds += r.roundsToGuess;
      if (assaultMode) {
        st.totalScore = (st.totalScore ?? 0) + (r.score ?? r.roundsToGuess);
      }
      if (r.guessed) st.matchesGuessed += 1;
      st.history.push({
        matchNumber: m.matchNumber,
        rounds: r.roundsToGuess,
        guessed: r.guessed,
        personality: r.personality,
        score: r.score,
      });
    }
  }
  if (assaultMode) {
    return [...stats.values()].sort(
      (a, b) =>
        (a.totalScore ?? a.totalRounds) - (b.totalScore ?? b.totalRounds) ||
        b.matchesGuessed - a.matchesGuessed ||
        a.totalRounds - b.totalRounds,
    );
  }
  return [...stats.values()].sort((a, b) => b.matchesGuessed - a.matchesGuessed || a.totalRounds - b.totalRounds);
}

export const whoamiEngine: GameEngine<WhoAmIState, WhoAmIAction, WhoAmIView, Partial<WhoAmIConfig>> = {
  mode: 'whoami',
  minPlayers: 2,

  init({ seats, config, content, local }, ctx) {
    const assaultMode = Boolean(config?.assaultMode);
    const pool = [...new Set(content.flatMap((t) => t.personalities ?? []).map((p) => p.trim()).filter(Boolean))];
    if (pool.length === 0) throw new Error('Os temas escolhidos não têm personalidades.');
    if (assaultMode && pool.length < ASSAULT_OPTIONS_COUNT) {
      throw new Error('Os temas escolhidos precisam de pelo menos 4 personalidades para o Modo Assalto.');
    }
    const seatIds = seats.map((s) => s.id);
    const base: WhoAmIState = {
      phase: 'playing',
      assaultMode,
      local,
      seatIds,
      assaultOrder: assaultMode ? shuffle(ctx.rng, seatIds) : [],
      pool,
      players: [],
      choices: {},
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
        if (!actor.local || (s.phase !== 'reveal' && s.phase !== 'choosing')) return deny('Agora não.');
        return { state: { ...s, pass: { ...s.pass, revealed: true } } };
      }
      case 'PASS_NEXT': {
        if (!actor.local || s.phase !== 'reveal') return deny('Agora não.');
        if (s.pass.index >= s.seatIds.length - 1) return { state: { ...s, phase: 'playing', pass: { ...s.pass, revealed: false } } };
        return { state: { ...s, pass: { index: s.pass.index + 1, revealed: false } } };
      }
      case 'CHOOSE_PERSONALITY': {
        if (!s.assaultMode || s.phase !== 'choosing') return deny('Agora não.');
        let chooserSeatId: string | null = null;
        if (actor.local) {
          if (!s.pass.revealed) return deny('Revele as opções primeiro.');
          chooserSeatId = s.seatIds[s.pass.index] ?? null;
        } else {
          chooserSeatId = actor.seatId;
        }
        if (!chooserSeatId) return deny('Jogador inválido.');
        const choice = s.choices[chooserSeatId];
        if (!choice) return deny('Escolha não encontrada.');
        if (!choice.options.includes(a.personality)) return deny('Personagem inválido.');
        const targetIdx = idxOf(choice.targetSeatId);
        if (targetIdx < 0) return deny('Alvo inválido.');

        const nextChoices: Record<string, AssaultChoiceState> = {
          ...s.choices,
          [chooserSeatId]: { ...choice, chosen: a.personality },
        };
        const nextPlayers = updatePlayer(targetIdx, { personality: a.personality });

        if (s.local) {
          if (s.pass.index >= s.seatIds.length - 1) {
            return {
              state: {
                ...s,
                phase: 'playing',
                choices: nextChoices,
                players: nextPlayers,
                pass: { index: 0, revealed: false },
              },
            };
          }
          return {
            state: {
              ...s,
              choices: nextChoices,
              players: nextPlayers,
              pass: { index: s.pass.index + 1, revealed: false },
            },
          };
        }

        const allChosen = Object.values(nextChoices).every((c) => c.chosen !== null);
        return {
          state: {
            ...s,
            phase: allChosen ? 'playing' : 'choosing',
            choices: nextChoices,
            players: nextPlayers,
          },
        };
      }
      case 'REROLL': {
        if (s.assaultMode) return deny('Troca de personagem não disponível no Modo Assalto.');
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
        if (!s.local && a.seatId === actor.seatId) return deny('Você não pode marcar o próprio palpite.');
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
        const maxR = s.assaultMode ? ASSAULT_MAX_ROUNDS : Number.MAX_SAFE_INTEGER;
        const nextRound = Math.min(maxR, Math.max(1, (s.players[i].roundsToGuess ?? s.currentRound) + delta));
        return { state: { ...s, players: updatePlayer(i, { roundsToGuess: nextRound }) } };
      }
      case 'NEXT_ROUND': {
        if (!control) return deny('Só o líder avança.');
        if (s.phase !== 'playing') return deny('Agora não.');
        if (s.assaultMode && s.currentRound >= ASSAULT_MAX_ROUNDS) {
          return deny(`Limite máximo de ${ASSAULT_MAX_ROUNDS} perguntas atingido.`);
        }
        return { state: { ...s, currentRound: s.currentRound + 1 } };
      }
      case 'END_MATCH': {
        if (!control) return deny('Só o líder encerra.');
        if (s.phase !== 'playing') return deny('Agora não.');
        const baseResults: WhoAmIMatchResult[] = s.players.map((p) => ({
          seatId: p.seatId,
          personality: p.personality,
          guessed: p.guessed,
          roundsToGuess: p.guessed
            ? (p.roundsToGuess ?? s.currentRound)
            : (s.assaultMode ? ASSAULT_MAX_ROUNDS : s.currentRound),
        }));

        let results = baseResults;
        if (s.assaultMode) {
          const roundsBySeat = new Map(baseResults.map((r) => [r.seatId, r.roundsToGuess]));
          const chooserByTarget = new Map<string, string>();
          for (const [chooserId, ch] of Object.entries(s.choices)) {
            chooserByTarget.set(ch.targetSeatId, chooserId);
          }
          results = baseResults.map((r) => {
            const targetSeatId = s.choices[r.seatId]?.targetSeatId;
            const chosenBySeatId = chooserByTarget.get(r.seatId);
            const targetRoundsToGuess = targetSeatId ? roundsBySeat.get(targetSeatId) : undefined;
            const targetPenalty =
              targetRoundsToGuess !== undefined ? Math.abs(targetRoundsToGuess - ASSAULT_TARGET_ROUND) : 0;
            return {
              ...r,
              chosenBySeatId,
              targetSeatId,
              targetRoundsToGuess,
              targetPenalty,
              score: r.roundsToGuess + targetPenalty,
            };
          });
        }

        const history = [...s.history.filter((m) => m.matchNumber !== s.matchNumber), { matchNumber: s.matchNumber, results }];
        return { state: { ...s, phase: 'ended', history, timer: { ...s.timer, endsAt: null } } };
      }
      case 'NEXT_MATCH': {
        if (!control) return deny('Só o líder avança.');
        if (s.phase !== 'ended') return deny('Agora não.');
        if (s.assaultMode && s.matchNumber >= s.seatIds.length - 1) {
          return deny('Todas as partidas do Modo Assalto já foram disputadas.');
        }
        return { state: newMatch(s, ctx, s.matchNumber + 1) };
      }
      case 'SHOW_OVERALL': {
        if (!control) return deny('Só o líder mostra o placar.');
        if (s.phase !== 'ended') return deny('Agora não.');
        const overall = computeOverall(s.history, s.seatIds, s.assaultMode);
        const best = overall[0];
        return {
          state: { ...s, phase: 'overall_ended' },
          report: {
            result: { matches: s.history.length, assaultMode: s.assaultMode },
            players: overall.map((o) => ({
              seatId: o.seatId,
              score: s.assaultMode ? (o.totalScore ?? o.totalRounds) : o.matchesGuessed,
              won: s.assaultMode
                ? !!best &&
                  (o.totalScore ?? o.totalRounds) === (best.totalScore ?? best.totalRounds) &&
                  o.matchesGuessed === best.matchesGuessed &&
                  o.totalRounds === best.totalRounds
                : !!best && best.matchesGuessed > 0 && o.matchesGuessed === best.matchesGuessed && o.totalRounds === best.totalRounds,
            })),
          },
        };
      }
      case 'RESET': {
        if (!control) return deny('Só o líder recomeça.');
        return {
          state: newMatch(
            { ...s, history: [], assaultOrder: s.assaultMode ? shuffle(ctx.rng, s.seatIds) : [] },
            ctx,
            1,
          ),
        };
      }
      default:
        return deny('Ação desconhecida.');
    }
  },

  view(s, viewer, now) {
    const me = viewer.seatId;
    const ended = s.phase === 'ended' || s.phase === 'overall_ended';
    const passSeat = s.seatIds[s.pass.index];

    const chooserByTarget = new Map<string, string>();
    if (s.assaultMode) {
      for (const [chooserId, ch] of Object.entries(s.choices)) {
        chooserByTarget.set(ch.targetSeatId, chooserId);
      }
    }

    const myChoice = !viewer.local && s.assaultMode && s.phase === 'choosing' && me ? s.choices[me] : undefined;

    let pass: WhoAmIView['pass'] = null;
    if (viewer.local && s.phase === 'reveal') {
      pass = {
        ...passView(s.pass, s.seatIds),
        personality: s.pass.revealed ? (s.players.find((p) => p.seatId === passSeat)?.personality ?? null) : null,
      };
    } else if (viewer.local && s.assaultMode && s.phase === 'choosing') {
      const ch = passSeat ? s.choices[passSeat] : undefined;
      pass = {
        ...passView(s.pass, s.seatIds),
        personality: null,
        targetSeatId: ch?.targetSeatId ?? null,
        options: s.pass.revealed ? (ch?.options ?? []) : undefined,
      };
    }

    return {
      phase: s.phase,
      assaultMode: s.assaultMode,
      maxRounds: s.assaultMode ? ASSAULT_MAX_ROUNDS : null,
      totalMatches: s.assaultMode ? Math.max(1, s.seatIds.length - 1) : null,
      currentRound: s.currentRound,
      matchNumber: s.matchNumber,
      players: s.players.map((p) => {
        let visible: boolean;
        if (s.phase === 'choosing') {
          visible = false;
        } else if (viewer.local) {
          visible = s.phase !== 'reveal';
        } else {
          visible = p.seatId !== me || p.guessed || ended || s.peeked.includes(p.seatId);
        }
        return {
          seatId: p.seatId,
          personality: visible ? (p.personality || null) : null,
          guessed: p.guessed,
          roundsToGuess: p.roundsToGuess,
          ...(s.assaultMode
            ? {
                chosenBySeatId: chooserByTarget.get(p.seatId),
                targetSeatId: s.choices[p.seatId]?.targetSeatId,
                hasChosen: s.choices[p.seatId]?.chosen !== null,
              }
            : {}),
        };
      }),
      pass,
      assaultChoice: myChoice
        ? {
            targetSeatId: myChoice.targetSeatId,
            options: myChoice.options,
            chosen: myChoice.chosen,
          }
        : null,
      history: s.history,
      overall: computeOverall(s.history, s.seatIds, s.assaultMode),
      timer: timerView(s.timer, now),
    };
  },
};
