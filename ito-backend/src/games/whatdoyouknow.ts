// O Que Você Sabe? — um jogador responde sobre si; quem acertar o palpite pontua.
import type { WhatDoYouKnowAction, WhatDoYouKnowStep, WhatDoYouKnowView } from './protocol';
import {
  applyTimer, canControl, deny, isTimerAction, pickUnused, startedTimer, timerView,
  type Ctx, type GameEngine, type Timer,
} from './engine';

const QUESTION_SECONDS = 60;

export interface WhatDoYouKnowState {
  step: WhatDoYouKnowStep;
  seatIds: string[];
  round: number;
  questions: string[];
  usedQuestions: number[];
  /** alvos ainda não sorteados nesta volta */
  remainingTargets: string[];
  targetSeatId: string;
  question: string;
  scores: Record<string, number>;
  winners: string[];
  timer: Timer;
}

function newRound(s: WhatDoYouKnowState, { rng, now }: Ctx): WhatDoYouKnowState {
  let remaining = s.remainingTargets.filter((id) => s.seatIds.includes(id));
  if (remaining.length === 0) remaining = [...s.seatIds];
  const targetSeatId = remaining[rng.int(remaining.length)];
  const [qi, usedQuestions] = pickUnused(rng, s.questions.length, s.usedQuestions);
  return {
    ...s,
    step: 'question',
    targetSeatId,
    remainingTargets: remaining.filter((id) => id !== targetSeatId),
    question: s.questions[qi],
    usedQuestions,
    winners: [],
    timer: startedTimer(QUESTION_SECONDS, now),
  };
}

export const whatDoYouKnowEngine: GameEngine<WhatDoYouKnowState, WhatDoYouKnowAction, WhatDoYouKnowView> = {
  mode: 'whatdoyouknow',
  minPlayers: 3,

  init({ seats, content }, ctx) {
    const questions = [...new Set(content.flatMap((t) => t.questions ?? []))];
    if (questions.length === 0) throw new Error('Os temas escolhidos não têm perguntas.');
    const seatIds = seats.map((s) => s.id);
    return newRound(
      {
        step: 'question',
        seatIds,
        round: 1,
        questions,
        usedQuestions: [],
        remainingTargets: [...seatIds],
        targetSeatId: '',
        question: '',
        scores: Object.fromEntries(seatIds.map((id) => [id, 0])),
        winners: [],
        timer: startedTimer(QUESTION_SECONDS, ctx.now),
      },
      ctx,
    );
  },

  apply(s, a, actor, ctx) {
    const control = canControl(actor);
    if (isTimerAction(a)) {
      if (!control) return deny('Só o líder controla o tempo.');
      return { state: { ...s, timer: applyTimer(s.timer, a, ctx.now) } };
    }
    if (!control) return deny('Só o líder conduz esta etapa.');

    switch (a.type) {
      case 'GO_TO_SCORING':
        if (s.step !== 'question') return deny('Agora não.');
        return { state: { ...s, step: 'scoring', winners: [], timer: { ...s.timer, endsAt: null } } };

      case 'TOGGLE_WINNER': {
        if (s.step !== 'scoring') return deny('Agora não.');
        if (!s.seatIds.includes(a.seatId) || a.seatId === s.targetSeatId) return deny('Jogador inválido.');
        const winners = s.winners.includes(a.seatId) ? s.winners.filter((id) => id !== a.seatId) : [...s.winners, a.seatId];
        return { state: { ...s, winners } };
      }

      case 'CONFIRM_SCORES': {
        if (s.step !== 'scoring') return deny('Agora não.');
        const scores = { ...s.scores };
        // quem respondeu ganha 1 ponto por acerto; cada um que acertou ganha 1
        scores[s.targetSeatId] = (scores[s.targetSeatId] ?? 0) + s.winners.length;
        for (const w of s.winners) scores[w] = (scores[w] ?? 0) + 1;
        return {
          state: { ...s, step: 'leaderboard', scores },
          report: {
            result: { round: s.round, correctCount: s.winners.length },
            players: s.seatIds.map((seatId) => {
              const gained = seatId === s.targetSeatId ? s.winners.length : s.winners.includes(seatId) ? 1 : 0;
              return { seatId, score: gained, won: gained > 0 };
            }),
          },
        };
      }

      case 'NEXT_ROUND':
        if (s.step !== 'leaderboard') return deny('Agora não.');
        return { state: newRound({ ...s, round: s.round + 1 }, ctx) };

      default:
        return deny('Ação desconhecida.');
    }
  },

  view(s, _viewer, now) {
    return {
      step: s.step,
      round: s.round,
      targetSeatId: s.targetSeatId,
      question: s.question,
      scores: s.scores,
      winners: s.winners,
      timer: timerView(s.timer, now),
    };
  },
};
