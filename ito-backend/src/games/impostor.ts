// Impostor — todos recebem a mesma pergunta, menos um (o impostor), que recebe uma parecida.
import type { ImpostorAction, ImpostorOutcome, ImpostorStep, ImpostorView } from './protocol';
import {
  applyTimer, canControl, deny, isTimerAction, newTimer, passView, pick, pickUnused, startedTimer, timerView,
  type Ctx, type GameEngine, type Pass, type Timer,
} from './engine';

const DISCUSSION_SECONDS = 120;

interface Scenario {
  honest: string;
  impostorVariations: string[];
}

export interface ImpostorState {
  step: ImpostorStep;
  seatIds: string[];
  round: number;
  scenarios: Scenario[];
  usedScenarios: number[];
  impostorId: string;
  honestPrompt: string;
  impostorPrompt: string;
  viewed: string[];
  pass: Pass;
  redemption: 'pending' | ImpostorOutcome;
  timer: Timer;
}

function newRound(s: Omit<ImpostorState, 'impostorId' | 'honestPrompt' | 'impostorPrompt'> & Partial<ImpostorState>, { rng }: Ctx): ImpostorState {
  const [idx, usedScenarios] = pickUnused(rng, s.scenarios.length, s.usedScenarios);
  const scenario = s.scenarios[idx];
  return {
    ...s,
    step: 'distribution',
    usedScenarios,
    impostorId: s.seatIds[rng.int(s.seatIds.length)],
    honestPrompt: scenario.honest,
    impostorPrompt: pick(rng, scenario.impostorVariations),
    viewed: [],
    pass: { index: 0, revealed: false },
    redemption: 'pending',
    timer: newTimer(DISCUSSION_SECONDS),
  };
}

export const impostorEngine: GameEngine<ImpostorState, ImpostorAction, ImpostorView> = {
  mode: 'impostor',
  minPlayers: 3,

  init({ seats, content }, ctx) {
    const scenarios = content
      .flatMap((t) => t.scenarios ?? [])
      .filter((sc) => sc.honest && sc.impostorVariations?.length > 0);
    if (scenarios.length === 0) throw new Error('Os temas escolhidos não têm cenários.');
    return newRound(
      {
        step: 'distribution',
        seatIds: seats.map((s) => s.id),
        round: 1,
        scenarios,
        usedScenarios: [],
        viewed: [],
        pass: { index: 0, revealed: false },
        redemption: 'pending',
        timer: newTimer(DISCUSSION_SECONDS),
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
    const toDiscussion = (st: ImpostorState): ImpostorState => ({
      ...st,
      step: 'discussion',
      timer: startedTimer(DISCUSSION_SECONDS, ctx.now),
    });

    switch (a.type) {
      case 'REVEAL_OWN': {
        if (s.step !== 'distribution' || !actor.seatId || !s.seatIds.includes(actor.seatId)) return deny('Agora não.');
        if (s.viewed.includes(actor.seatId)) return { state: s };
        return { state: { ...s, viewed: [...s.viewed, actor.seatId] } };
      }
      case 'PASS_REVEAL': {
        if (!actor.local || s.step !== 'distribution') return deny('Agora não.');
        return { state: { ...s, pass: { ...s.pass, revealed: true } } };
      }
      case 'PASS_NEXT': {
        if (!actor.local || s.step !== 'distribution') return deny('Agora não.');
        if (!s.pass.revealed) return deny('Veja a carta antes de passar.');
        const viewed = [...new Set([...s.viewed, s.seatIds[s.pass.index]])];
        if (s.pass.index >= s.seatIds.length - 1) return { state: toDiscussion({ ...s, viewed, pass: { ...s.pass, revealed: false } }) };
        return { state: { ...s, viewed, pass: { index: s.pass.index + 1, revealed: false } } };
      }
      case 'START_DISCUSSION': {
        if (!control) return deny('Só o líder avança.');
        if (s.step !== 'distribution') return deny('Agora não.');
        return { state: toDiscussion(s) };
      }
      case 'REVEAL': {
        if (!control) return deny('Só o líder revela.');
        if (s.step !== 'discussion') return deny('Agora não.');
        return { state: { ...s, step: 'reveal', timer: { ...s.timer, endsAt: null } } };
      }
      case 'RESOLVE': {
        if (!control) return deny('Só o líder decide.');
        if (s.step !== 'reveal') return deny('Agora não.');
        if (s.redemption !== 'pending') return deny('Rodada já resolvida.');
        if (a.outcome !== 'impostor_won' && a.outcome !== 'group_won') return deny('Resultado inválido.');
        const impostorWon = a.outcome === 'impostor_won';
        return {
          state: { ...s, redemption: a.outcome },
          report: {
            result: { winner: impostorWon ? 'impostor' : 'group', round: s.round },
            players: s.seatIds.map((seatId) => ({ seatId, won: impostorWon ? seatId === s.impostorId : seatId !== s.impostorId })),
          },
        };
      }
      case 'PLAY_AGAIN': {
        if (!control) return deny('Só o líder inicia outra rodada.');
        if (s.step !== 'reveal') return deny('Agora não.');
        return { state: newRound({ ...s, round: s.round + 1 }, ctx) };
      }
      default:
        return deny('Ação desconhecida.');
    }
  },

  view(s, viewer, now) {
    const me = viewer.seatId && s.seatIds.includes(viewer.seatId) ? viewer.seatId : null;
    const hidden = s.step !== 'reveal';
    const resolved = s.redemption !== 'pending';
    const passSeat = s.seatIds[s.pass.index];
    const promptFor = (seat: string) => (seat === s.impostorId ? s.impostorPrompt : s.honestPrompt);
    return {
      step: s.step,
      round: s.round,
      viewed: s.viewed,
      myPrompt: me && hidden ? promptFor(me) : null,
      amImpostor: me && hidden ? me === s.impostorId : null,
      pass:
        viewer.local && s.step === 'distribution'
          ? {
              ...passView(s.pass, s.seatIds),
              prompt: s.pass.revealed ? promptFor(passSeat) : null,
              isImpostor: s.pass.revealed ? passSeat === s.impostorId : null,
            }
          : null,
      impostorId: hidden ? null : s.impostorId,
      redemption: s.redemption,
      honestPrompt: resolved ? s.honestPrompt : null,
      impostorPrompt: resolved ? s.impostorPrompt : null,
      timer: timerView(s.timer, now),
    };
  },
};
