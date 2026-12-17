import type {
  SuperTrunfoAction,
  SuperTrunfoAttribute,
  SuperTrunfoCard,
  SuperTrunfoPhase,
  SuperTrunfoPlayedCard,
  SuperTrunfoView,
} from './protocol';
import {
  applyTimer,
  canControl,
  deny,
  isTimerAction,
  newTimer,
  shuffle,
  timerView,
  type Ctx,
  type GameEngine,
  type MatchReport,
  type Timer,
} from './engine';

const TURN_SECONDS = 45;

export interface SuperTrunfoState {
  phase: SuperTrunfoPhase;
  local: boolean;
  seatIds: string[];
  round: number;
  themeName: string;
  themeColor: string;
  attributes: SuperTrunfoAttribute[];
  allCards: SuperTrunfoCard[];
  decks: Record<string, SuperTrunfoCard[]>;
  pot: SuperTrunfoCard[];
  turnSeatId: string;
  chosenAttributeKey: string | null;
  playedCards: SuperTrunfoPlayedCard[] | null;
  roundWinnerSeatId: string | null;
  isTie: boolean;
  wonBySuperTrunfo: boolean;
  matchWinnerSeatId: string | null;
  timer: Timer;
}

function dealState(
  base: {
    local: boolean;
    seatIds: string[];
    themeName: string;
    themeColor: string;
    attributes: SuperTrunfoAttribute[];
    allCards: SuperTrunfoCard[];
  },
  ctx: Ctx,
): SuperTrunfoState {
  const { local, seatIds, themeName, themeColor, attributes, allCards } = base;
  const shuffled = shuffle(ctx.rng, allCards);
  const perPlayer = Math.floor(shuffled.length / seatIds.length);
  const decks: Record<string, SuperTrunfoCard[]> = {};
  for (let i = 0; i < seatIds.length; i++) {
    decks[seatIds[i]] = shuffled.slice(i * perPlayer, (i + 1) * perPlayer);
  }
  const turnSeatId = seatIds[ctx.rng.int(seatIds.length)];
  return {
    phase: local ? 'pass' : 'choosing',
    local,
    seatIds,
    round: 1,
    themeName,
    themeColor,
    attributes,
    allCards,
    decks,
    pot: [],
    turnSeatId,
    chosenAttributeKey: null,
    playedCards: null,
    roundWinnerSeatId: null,
    isTie: false,
    wonBySuperTrunfo: false,
    matchWinnerSeatId: null,
    timer: newTimer(TURN_SECONDS),
  };
}

function activeSeatsWithCards(s: SuperTrunfoState): string[] {
  return s.seatIds.filter((id) => (s.decks[id]?.length ?? 0) > 0);
}

function nextActiveSeat(s: SuperTrunfoState, fromSeatId: string): string {
  const active = activeSeatsWithCards(s);
  if (active.length === 0) return fromSeatId;
  if (active.includes(fromSeatId)) return fromSeatId;
  const idx = s.seatIds.indexOf(fromSeatId);
  for (let offset = 1; offset <= s.seatIds.length; offset++) {
    const candidate = s.seatIds[(idx + offset) % s.seatIds.length];
    if (active.includes(candidate)) return candidate;
  }
  return active[0];
}

function buildReport(s: SuperTrunfoState, winnerSeatId: string | null): MatchReport {
  return {
    result: {
      rounds: s.round,
      winnerSeatId,
      themeName: s.themeName,
    },
    players: s.seatIds.map((seatId) => ({
      seatId,
      score: s.decks[seatId]?.length ?? 0,
      won: winnerSeatId !== null && seatId === winnerSeatId,
    })),
  };
}

export const supertrunfoEngine: GameEngine<SuperTrunfoState, SuperTrunfoAction, SuperTrunfoView> = {
  mode: 'supertrunfo',
  minPlayers: 2,

  init({ seats, content, local }, ctx) {
    if (content.length !== 1) {
      throw new Error('O Super Trunfo exige exatamente 1 tema por partida.');
    }
    const theme = content[0];
    const attributes = theme.attributes ?? [];
    const cards = theme.cards ?? [];
    if (attributes.length === 0) {
      throw new Error('O tema selecionado não possui atributos cadastrados.');
    }
    if (cards.length < seats.length) {
      throw new Error(`O tema possui apenas ${cards.length} cartas (mínimo de ${seats.length} para esta sala).`);
    }
    const seatIds = seats.map((s) => s.id);
    return dealState(
      {
        local,
        seatIds,
        themeName: theme.name,
        themeColor: theme.color || 'bg-amber-100',
        attributes,
        allCards: cards,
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

    switch (a.type) {
      case 'PASS_REVEAL': {
        if (s.phase !== 'pass') return deny('Agora não.');
        if (!s.local && actor.seatId !== s.turnSeatId && !control) {
          return deny('Aguarde o jogador da vez.');
        }
        return { state: { ...s, phase: 'choosing' } };
      }

      case 'CHOOSE_ATTRIBUTE': {
        if (s.phase !== 'choosing') return deny('Agora não é momento de escolher atributo.');
        if (!s.local && actor.seatId !== s.turnSeatId) {
          return deny('Apenas o jogador da vez pode escolher o atributo.');
        }
        const attr = s.attributes.find((at) => at.key === a.attributeKey);
        if (!attr) return deny('Atributo inválido.');

        const activeIds = activeSeatsWithCards(s);
        if (activeIds.length < 2) return deny('Partida já encerrada.');

        const playedCards: SuperTrunfoPlayedCard[] = [];
        const newDecks: Record<string, SuperTrunfoCard[]> = {};
        for (const id of s.seatIds) {
          const deck = s.decks[id] ?? [];
          if (deck.length > 0) {
            playedCards.push({ seatId: id, card: deck[0] });
            newDecks[id] = deck.slice(1);
          } else {
            newDecks[id] = [];
          }
        }

        // Verifica se alguma carta jogada é Super Trunfo
        const stHolders = playedCards.filter((p) => p.card.isSuperTrunfo);
        let roundWinnerSeatId: string | null = null;
        let isTie = false;
        let wonBySuperTrunfo = false;

        if (stHolders.length === 1) {
          roundWinnerSeatId = stHolders[0].seatId;
          wonBySuperTrunfo = true;
        } else {
          // Compara pelo valor do atributo escolhido
          const pool = stHolders.length > 1 ? stHolders : playedCards;
          let bestVal: number | null = null;
          let winners: string[] = [];

          for (const item of pool) {
            const rawVal = item.card.values[attr.key];
            const val = typeof rawVal === 'number' && !Number.isNaN(rawVal) ? rawVal : 0;
            if (bestVal === null) {
              bestVal = val;
              winners = [item.seatId];
            } else if (val === bestVal) {
              winners.push(item.seatId);
            } else if (attr.higherWins ? val > bestVal : val < bestVal) {
              bestVal = val;
              winners = [item.seatId];
            }
          }

          if (winners.length === 1) {
            roundWinnerSeatId = winners[0];
          } else {
            isTie = true;
          }
        }

        const roundSpoils = shuffle(ctx.rng, [
          ...playedCards.map((p) => p.card),
          ...s.pot,
        ]);

        let nextPot: SuperTrunfoCard[] = [];
        if (roundWinnerSeatId) {
          newDecks[roundWinnerSeatId] = [...(newDecks[roundWinnerSeatId] ?? []), ...roundSpoils];
        } else {
          nextPot = roundSpoils;
        }

        return {
          state: {
            ...s,
            phase: 'reveal',
            decks: newDecks,
            pot: nextPot,
            chosenAttributeKey: attr.key,
            playedCards,
            roundWinnerSeatId,
            isTie,
            wonBySuperTrunfo,
            timer: newTimer(s.timer.durationSec),
          },
        };
      }

      case 'NEXT_TURN': {
        if (s.phase !== 'reveal') return deny('Agora não.');
        if (!control && actor.seatId !== s.turnSeatId && actor.seatId !== s.roundWinnerSeatId) {
          return deny('Apenas o vencedor da rodada ou o líder pode avançar.');
        }

        const active = activeSeatsWithCards(s);
        if (active.length <= 1) {
          // Fim de partida: 1 sobrevivente (ou null se todos empataram na última carta)
          const matchWinnerSeatId: string | null = active[0] ?? s.roundWinnerSeatId ?? null;
          const finishedState: SuperTrunfoState = {
            ...s,
            phase: 'finished',
            matchWinnerSeatId,
            timer: newTimer(s.timer.durationSec),
          };
          return {
            state: finishedState,
            report: buildReport(finishedState, matchWinnerSeatId),
          };
        }

        const desiredTurn = s.roundWinnerSeatId ?? s.turnSeatId;
        const nextTurnSeatId = nextActiveSeat(s, desiredTurn);

        return {
          state: {
            ...s,
            phase: s.local ? 'pass' : 'choosing',
            round: s.round + 1,
            turnSeatId: nextTurnSeatId,
            chosenAttributeKey: null,
            playedCards: null,
            roundWinnerSeatId: null,
            isTie: false,
            wonBySuperTrunfo: false,
            timer: newTimer(s.timer.durationSec),
          },
        };
      }

      case 'END_MATCH': {
        if (!control) return deny('Só o líder pode encerrar a partida.');
        if (s.phase === 'finished') return deny('A partida já terminou.');
        // Vence quem tiver mais cartas no momento
        let bestCount = -1;
        let topSeats: string[] = [];
        for (const id of s.seatIds) {
          const count = s.decks[id]?.length ?? 0;
          if (count > bestCount) {
            bestCount = count;
            topSeats = [id];
          } else if (count === bestCount) {
            topSeats.push(id);
          }
        }
        const matchWinnerSeatId = topSeats.length === 1 ? topSeats[0] : null;
        const finishedState: SuperTrunfoState = {
          ...s,
          phase: 'finished',
          matchWinnerSeatId,
          timer: newTimer(s.timer.durationSec),
        };
        return {
          state: finishedState,
          report: buildReport(finishedState, matchWinnerSeatId),
        };
      }

      case 'RESTART': {
        if (!control) return deny('Só o líder pode reiniciar.');
        return {
          state: dealState(
            {
              local: s.local,
              seatIds: s.seatIds,
              themeName: s.themeName,
              themeColor: s.themeColor,
              attributes: s.attributes,
              allCards: s.allCards,
            },
            ctx,
          ),
        };
      }

      default:
        return deny('Ação desconhecida.');
    }
  },

  view(s, viewer, now) {
    const players = s.seatIds.map((seatId) => {
      const cardCount = s.decks[seatId]?.length ?? 0;
      return {
        seatId,
        cardCount,
        eliminated: cardCount === 0,
      };
    });

    let myTopCard: SuperTrunfoCard | null = null;
    if (s.phase === 'choosing') {
      if (s.local) {
        myTopCard = s.decks[s.turnSeatId]?.[0] ?? null;
      } else if (viewer.seatId) {
        myTopCard = s.decks[viewer.seatId]?.[0] ?? null;
      }
    } else if (s.phase === 'reveal' && s.playedCards) {
      const targetSeat = s.local ? s.turnSeatId : viewer.seatId;
      if (targetSeat) {
        myTopCard = s.playedCards.find((p) => p.seatId === targetSeat)?.card ?? null;
      }
    }

    return {
      phase: s.phase,
      round: s.round,
      themeName: s.themeName,
      themeColor: s.themeColor,
      attributes: s.attributes,
      turnSeatId: s.turnSeatId,
      potCount: s.pot.length,
      players,
      myTopCard,
      chosenAttributeKey: s.chosenAttributeKey,
      playedCards: s.phase === 'reveal' || s.phase === 'finished' ? s.playedCards : null,
      roundWinnerSeatId: s.roundWinnerSeatId,
      isTie: s.isTie,
      wonBySuperTrunfo: s.wonBySuperTrunfo,
      matchWinnerSeatId: s.matchWinnerSeatId,
      timer: timerView(s.timer, now),
    };
  },
};
