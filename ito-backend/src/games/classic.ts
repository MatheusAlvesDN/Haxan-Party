// ITO clássico — cooperativo: ordenar as cartas (1..escala) usando pistas sobre um tema.
import type { ClassicAction, ClassicConfig, ClassicPhase, ClassicView } from './protocol';
import {
  applyTimer, canControl, deny, isTimerAction, newTimer, passView, pickUnused, shuffle, startedTimer, timerView,
  type GameEngine, type Pass, type Seat, type Timer,
} from './engine';

interface Question {
  text: string;
  color: string;
}

export interface ClassicState {
  phase: ClassicPhase;
  local: boolean;
  seatIds: string[];
  config: ClassicConfig;
  round: number;
  lives: number;
  questions: Question[];
  usedQuestions: number[];
  freeMode: boolean;
  question: string;
  questionColor: string;
  numbers: Record<string, number>;
  viewed: string[];
  pass: Pass;
  order: string[];
  isVictory: boolean | null;
  saboteurId: string | null;
  /** online: votante → alvo. local: { group: alvo } */
  votes: Record<string, string>;
  mostVoted: string | null;
  groupWon: boolean | null;
  timer: Timer;
}

const FREE_QUESTION = 'MODO LIVRE: Inventem um desafio!';

function normalizeConfig(c: Partial<ClassicConfig> | undefined): ClassicConfig {
  const scale = c?.scale === 50 || c?.scale === 1000 ? c.scale : 100;
  const lives = Math.min(5, Math.max(1, Math.round(Number(c?.lives) || 3)));
  const timeLimit = c?.timeLimit === 2 || c?.timeLimit === 5 ? c.timeLimit : 0;
  return { scale, lives, saboteurMode: !!c?.saboteurMode, timeLimit };
}

function freshRound(s: ClassicState): ClassicState {
  return {
    ...s,
    phase: 'init',
    question: '',
    questionColor: '',
    numbers: {},
    viewed: [],
    pass: { index: 0, revealed: false },
    order: [...s.seatIds],
    isVictory: null,
    saboteurId: null,
    votes: {},
    mostVoted: null,
    groupWon: null,
    timer: newTimer(s.config.timeLimit * 60),
  };
}

export const classicEngine: GameEngine<ClassicState, ClassicAction, ClassicView, Partial<ClassicConfig>> = {
  mode: 'classic',
  minPlayers: 2,

  init({ seats, config, content, local }) {
    const cfg = normalizeConfig(config);
    if (seats.length > cfg.scale) throw new Error('Jogadores demais para essa escala.');
    const freeMode = content.length === 0 || content.some((t) => t.id === 'free');
    const questions = content.flatMap((t) => (t.questions ?? []).map((text) => ({ text, color: t.color })));
    if (!freeMode && questions.length === 0) throw new Error('Os temas escolhidos não têm perguntas.');
    const base: ClassicState = {
      phase: 'init',
      local,
      seatIds: seats.map((s: Seat) => s.id),
      config: cfg,
      round: 1,
      lives: cfg.lives,
      questions,
      usedQuestions: [],
      freeMode,
      question: '',
      questionColor: '',
      numbers: {},
      viewed: [],
      pass: { index: 0, revealed: false },
      order: [],
      isVictory: null,
      saboteurId: null,
      votes: {},
      mostVoted: null,
      groupWon: null,
      timer: newTimer(cfg.timeLimit * 60),
    };
    return freshRound(base);
  },

  apply(s, a, actor, { rng, now }) {
    const control = canControl(actor);
    if (isTimerAction(a)) {
      if (!control) return deny('Só o líder controla o tempo.');
      return { state: { ...s, timer: applyTimer(s.timer, a, now) } };
    }

    const startOrdering = (st: ClassicState): ClassicState => {
      let question = FREE_QUESTION;
      let questionColor = 'bg-slate-200';
      let usedQuestions = st.usedQuestions;
      if (!st.freeMode) {
        const [idx, used] = pickUnused(rng, st.questions.length, st.usedQuestions);
        question = st.questions[idx].text;
        questionColor = st.questions[idx].color;
        usedQuestions = used;
      }
      const timer = st.config.timeLimit ? startedTimer(st.config.timeLimit * 60, now) : st.timer;
      return { ...st, phase: 'ordering', question, questionColor, usedQuestions, timer };
    };

    switch (a.type) {
      case 'DEAL': {
        if (!control) return deny('Só o líder distribui as cartas.');
        if (s.phase !== 'init') return deny('As cartas já foram distribuídas.');
        // números únicos em 1..escala
        const pool = shuffle(rng, [...Array(s.config.scale).keys()].map((i) => i + 1));
        const numbers: Record<string, number> = {};
        s.seatIds.forEach((id, i) => (numbers[id] = pool[i]));
        const saboteurId = s.config.saboteurMode ? s.seatIds[rng.int(s.seatIds.length)] : null;
        return { state: { ...s, phase: 'numbers', numbers, saboteurId, viewed: [], pass: { index: 0, revealed: false } } };
      }

      case 'REVEAL_OWN': {
        if (s.phase !== 'numbers' || !actor.seatId || !s.seatIds.includes(actor.seatId)) return deny('Agora não.');
        if (s.viewed.includes(actor.seatId)) return { state: s };
        return { state: { ...s, viewed: [...s.viewed, actor.seatId] } };
      }

      case 'PASS_REVEAL': {
        if (!actor.local || s.phase !== 'numbers') return deny('Agora não.');
        return { state: { ...s, pass: { ...s.pass, revealed: true } } };
      }

      case 'PASS_NEXT': {
        if (!actor.local || s.phase !== 'numbers') return deny('Agora não.');
        if (!s.pass.revealed) return deny('Veja a carta antes de passar.');
        const viewed = [...new Set([...s.viewed, s.seatIds[s.pass.index]])];
        if (s.pass.index >= s.seatIds.length - 1) {
          return { state: startOrdering({ ...s, viewed, pass: { index: s.pass.index, revealed: false } }) };
        }
        return { state: { ...s, viewed, pass: { index: s.pass.index + 1, revealed: false } } };
      }

      case 'START_ORDERING': {
        if (!control) return deny('Só o líder avança.');
        if (s.phase !== 'numbers') return deny('Agora não.');
        return { state: startOrdering(s) };
      }

      case 'REORDER': {
        if (!control) return deny('Só o líder organiza a ordem.');
        if (s.phase !== 'ordering') return deny('Agora não.');
        const ok =
          Array.isArray(a.order) &&
          a.order.length === s.seatIds.length &&
          new Set(a.order).size === a.order.length &&
          a.order.every((id) => s.seatIds.includes(id));
        if (!ok) return deny('Ordem inválida.');
        return { state: { ...s, order: [...a.order] } };
      }

      case 'CHECK_ORDER': {
        if (!control) return deny('Só o líder confere a ordem.');
        if (s.phase !== 'ordering') return deny('Agora não.');
        let correct = true;
        for (let i = 0; i < s.order.length - 1; i++) {
          if (s.numbers[s.order[i]] > s.numbers[s.order[i + 1]]) {
            correct = false;
            break;
          }
        }
        const lives = correct ? s.lives : Math.max(0, s.lives - 1);
        const timer = { ...s.timer, endsAt: null, remainingMs: 0 };
        const report = {
          result: { correct, livesLeft: lives, round: s.round, saboteurMode: s.config.saboteurMode },
          players: s.seatIds.map((seatId) => ({ seatId, won: correct })),
        };
        if (s.config.saboteurMode && !correct) {
          return { state: { ...s, lives, timer, isVictory: false, phase: 'saboteur-voting', votes: {} }, report };
        }
        return { state: { ...s, lives, timer, isVictory: correct, phase: 'result' }, report };
      }

      case 'CAST_VOTE': {
        if (s.phase !== 'saboteur-voting') return deny('Agora não.');
        if (!s.seatIds.includes(a.target)) return deny('Jogador inválido.');
        if (actor.local) return { state: { ...s, votes: { group: a.target } } };
        if (!actor.seatId || !s.seatIds.includes(actor.seatId)) return deny('Você não está nesta partida.');
        if (a.target === actor.seatId) return deny('Não dá para votar em si mesmo.');
        if (s.votes[actor.seatId]) return deny('Você já votou.');
        return { state: { ...s, votes: { ...s.votes, [actor.seatId]: a.target } } };
      }

      case 'REVEAL_SABOTEUR': {
        if (!control) return deny('Só o líder revela.');
        if (s.phase !== 'saboteur-voting') return deny('Agora não.');
        const counts = tally(s.votes);
        if (Object.keys(counts).length === 0) return deny('Ninguém votou ainda.');
        const max = Math.max(...Object.values(counts));
        const top = Object.keys(counts).filter((k) => counts[k] === max);
        // empate = o grupo não chegou a um consenso → sabotador escapa
        const mostVoted = top.length === 1 ? top[0] : null;
        return { state: { ...s, phase: 'saboteur-reveal', mostVoted, groupWon: mostVoted !== null && mostVoted === s.saboteurId } };
      }

      case 'NEXT_ROUND': {
        if (!control) return deny('Só o líder avança.');
        if (s.phase !== 'result' && s.phase !== 'saboteur-reveal') return deny('Agora não.');
        if (s.lives <= 0) return deny('Sem vidas — recomece a partida.');
        return { state: freshRound({ ...s, round: s.round + 1 }) };
      }

      case 'RESTART': {
        if (!control) return deny('Só o líder recomeça.');
        return { state: freshRound({ ...s, round: 1, lives: s.config.lives, usedQuestions: [] }) };
      }

      default:
        return deny('Ação desconhecida.');
    }
  },

  view(s, viewer, now) {
    const revealedNumbers = s.phase === 'result' || s.phase === 'saboteur-voting' || s.phase === 'saboteur-reveal';
    const me = viewer.seatId && s.seatIds.includes(viewer.seatId) ? viewer.seatId : null;
    const inDeal = s.phase !== 'init';
    const passSeat = s.seatIds[s.pass.index];
    return {
      phase: s.phase,
      round: s.round,
      lives: s.lives,
      maxLives: s.config.lives,
      scale: s.config.scale,
      saboteurMode: s.config.saboteurMode,
      gameOver: s.lives <= 0 && (s.phase === 'result' || s.phase === 'saboteur-reveal'),
      question: s.question,
      questionColor: s.questionColor,
      freeMode: s.freeMode,
      order: s.order,
      viewed: s.viewed,
      myNumber: me && inDeal ? (s.numbers[me] ?? null) : null,
      myRole: me && inDeal && s.config.saboteurMode ? (s.saboteurId === me ? 'saboteur' : 'group') : null,
      pass:
        viewer.local && s.phase === 'numbers'
          ? {
              ...passView(s.pass, s.seatIds),
              number: s.pass.revealed ? (s.numbers[passSeat] ?? null) : null,
              isSaboteur: s.pass.revealed && s.config.saboteurMode ? s.saboteurId === passSeat : null,
            }
          : null,
      numbers: revealedNumbers ? s.numbers : null,
      isVictory: s.isVictory,
      misplaced: revealedNumbers ? s.order.filter((id, i) => i > 0 && s.numbers[id] < s.numbers[s.order[i - 1]]) : [],
      votedSeatIds: Object.keys(s.votes).filter((k) => k !== 'group'),
      myVote: viewer.local ? (s.votes.group ?? null) : me ? (s.votes[me] ?? null) : null,
      voteCounts: s.phase === 'saboteur-reveal' ? tally(s.votes) : null,
      mostVoted: s.phase === 'saboteur-reveal' ? s.mostVoted : null,
      saboteurId: s.phase === 'saboteur-reveal' ? s.saboteurId : null,
      groupWon: s.phase === 'saboteur-reveal' ? s.groupWon : null,
      timer: timerView(s.timer, now),
    };
  },
};

function tally(votes: Record<string, string>) {
  const counts: Record<string, number> = {};
  for (const target of Object.values(votes)) counts[target] = (counts[target] ?? 0) + 1;
  return counts;
}
