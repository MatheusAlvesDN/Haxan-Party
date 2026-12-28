// Joguei Com — o host escolhe um futebolista via Wikidata e libera 4 pistas ("Joguei com X, não joguei com Y");
// os demais jogadores enviam palpites por texto na sala.
import type {
  PlayedWithAction,
  PlayedWithClue,
  PlayedWithPhase,
  PlayedWithPlayerStatus,
  PlayedWithView,
} from './protocol';
import {
  applyTimer,
  canControl,
  deny,
  isTimerAction,
  newTimer,
  startedTimer,
  timerView,
  type GameEngine,
  type Timer,
} from './engine';

const CLUE_TIMER_SECONDS = 60;
const MAX_CLUES = 4;

interface PlayerRoundState {
  guessed: boolean;
  guessedAtClue: number | null;
  pointsEarned: number;
  guessedClueIndices: number[];
  lastGuess: string | null;
}

export interface PlayedWithState {
  phase: PlayedWithPhase;
  round: number;
  hostSeatId: string;
  seatIds: string[];
  scores: Record<string, number>;
  answer: string;
  aliases: string[];
  imageUrl: string | null;
  description: string | null;
  clubsSummary: string[];
  clues: PlayedWithClue[];
  clueIndex: number;
  roundPlayers: Record<string, PlayerRoundState>;
  timer: Timer;
}

function normalizeText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let cur = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      const next = Math.min(prev[j] + 1, cur + 1, prev[j - 1] + cost);
      prev[j - 1] = cur;
      cur = next;
    }
    prev[b.length] = cur;
  }
  return prev[b.length];
}

function buildAcceptedTargets(answer: string, aliases: string[]): string[] {
  const set = new Set<string>();
  const add = (s: string) => {
    const n = normalizeText(s);
    if (n.length >= 2) set.add(n);
  };
  add(answer);
  for (const al of aliases) add(al);

  // Permite acertar pelo último sobrenome se tiver >= 5 letras (ex.: "Pogba", "Dybala", "Neymar")
  const parts = normalizeText(answer).split(' ').filter(Boolean);
  if (parts.length >= 2) {
    const last = parts[parts.length - 1];
    if (last.length >= 5) set.add(last);
    const firstLast = `${parts[0]} ${last}`;
    set.add(firstLast);
  }
  return [...set];
}

function isGuessCorrect(guessRaw: string, answer: string, aliases: string[]): boolean {
  const guess = normalizeText(guessRaw);
  if (guess.length < 2) return false;
  const targets = buildAcceptedTargets(answer, aliases);
  for (const target of targets) {
    if (guess === target) return true;
    const maxDist = target.length >= 9 ? 2 : target.length >= 5 ? 1 : 0;
    if (maxDist > 0 && levenshtein(guess, target) <= maxDist) return true;
  }
  return false;
}

function emptyRoundPlayers(seatIds: string[], hostSeatId: string): Record<string, PlayerRoundState> {
  const out: Record<string, PlayerRoundState> = {};
  for (const id of seatIds) {
    if (id === hostSeatId) continue;
    out[id] = {
      guessed: false,
      guessedAtClue: null,
      pointsEarned: 0,
      guessedClueIndices: [],
      lastGuess: null,
    };
  }
  return out;
}

function buildMatchReport(s: PlayedWithState) {
  const guessers = s.seatIds.filter((id) => id !== s.hostSeatId);
  const topScore = guessers.reduce((max, id) => Math.max(max, s.scores[id] ?? 0), 0);
  return {
    result: { rounds: s.round, topScore },
    players: s.seatIds.map((seatId) => ({
      seatId,
      score: s.scores[seatId] ?? 0,
      won: seatId !== s.hostSeatId && topScore > 0 && (s.scores[seatId] ?? 0) === topScore,
    })),
  };
}

export const playedWithEngine: GameEngine<PlayedWithState, PlayedWithAction, PlayedWithView> = {
  mode: 'playedwith',
  minPlayers: 2,

  init({ seats }, ctx) {
    const seatIds = seats.map((s) => s.id);
    const hostSeatId = seatIds[0];
    return {
      phase: 'selecting',
      round: 1,
      hostSeatId,
      seatIds,
      scores: Object.fromEntries(seatIds.map((id) => [id, 0])),
      answer: '',
      aliases: [],
      imageUrl: null,
      description: null,
      clubsSummary: [],
      clues: [],
      clueIndex: 0,
      roundPlayers: emptyRoundPlayers(seatIds, hostSeatId),
      timer: newTimer(CLUE_TIMER_SECONDS),
    };
  },

  apply(s, a, actor, ctx) {
    const isHost = canControl(actor) || actor.seatId === s.hostSeatId;

    if (isTimerAction(a)) {
      if (!isHost) return deny('Só o host controla o cronômetro.');
      return { state: { ...s, timer: applyTimer(s.timer, a, ctx.now) } };
    }

    switch (a.type) {
      case 'START_ROUND': {
        if (!isHost) return deny('Só o host escolhe o jogador e as pistas.');
        if (s.phase !== 'selecting') return deny('A rodada já começou.');
        const answer = a.answer.trim();
        if (!answer) return deny('Informe o jogador misterioso.');
        const clues = (a.clues ?? [])
          .map((c) => ({
            playedWith: c.playedWith.trim(),
            playedWithImage: c.playedWithImage ?? null,
            notPlayedWith: c.notPlayedWith.trim(),
            notPlayedWithImage: c.notPlayedWithImage ?? null,
          }))
          .filter((c) => c.playedWith && c.notPlayedWith)
          .slice(0, MAX_CLUES);
        if (clues.length === 0) return deny('Adicione pelo menos 1 pista válida.');

        const hostSeatId = actor.seatId ?? s.hostSeatId;
        return {
          state: {
            ...s,
            phase: 'clue',
            hostSeatId,
            answer,
            aliases: a.aliases ?? [],
            imageUrl: a.imageUrl ?? null,
            description: a.description ?? null,
            clubsSummary: a.clubsSummary ?? [],
            clues,
            clueIndex: 0,
            roundPlayers: emptyRoundPlayers(s.seatIds, hostSeatId),
            timer: startedTimer(CLUE_TIMER_SECONDS, ctx.now),
          },
        };
      }

      case 'SUBMIT_GUESS': {
        if (s.phase !== 'clue') return deny('Não estamos na fase de palpites.');
        const seatId = actor.seatId;
        if (!seatId || !s.seatIds.includes(seatId)) return deny('Jogador não encontrado na sala.');
        if (seatId === s.hostSeatId) return deny('O host não envia palpites.');

        const rp = s.roundPlayers[seatId];
        if (!rp) return deny('Jogador inválido.');
        if (rp.guessed) return deny('Você já acertou nesta rodada.');
        if (rp.guessedClueIndices.includes(s.clueIndex)) {
          return deny('Você já enviou seu palpite nesta pista. Aguarde a próxima.');
        }

        const text = a.text.trim().slice(0, 80);
        if (!text) return deny('Digite um palpite.');

        const correct = isGuessCorrect(text, s.answer, s.aliases);
        const points = correct ? Math.max(1, MAX_CLUES - s.clueIndex) : 0;

        const nextRoundPlayers: Record<string, PlayerRoundState> = {
          ...s.roundPlayers,
          [seatId]: {
            guessed: correct,
            guessedAtClue: correct ? s.clueIndex : null,
            pointsEarned: points,
            guessedClueIndices: [...rp.guessedClueIndices, s.clueIndex],
            lastGuess: text,
          },
        };

        const scores = correct
          ? { ...s.scores, [seatId]: (s.scores[seatId] ?? 0) + points }
          : s.scores;

        // Se todos os jogadores já acertaram, encerra a rodada automaticamente
        const allGuessed = Object.values(nextRoundPlayers).every((p) => p.guessed);
        if (allGuessed) {
          return {
            state: {
              ...s,
              phase: 'round_result',
              scores,
              roundPlayers: nextRoundPlayers,
              timer: { ...s.timer, endsAt: null },
            },
          };
        }

        return {
          state: {
            ...s,
            scores,
            roundPlayers: nextRoundPlayers,
          },
        };
      }

      case 'NEXT_CLUE': {
        if (!isHost) return deny('Só o host libera a próxima pista.');
        if (s.phase !== 'clue') return deny('Agora não.');
        if (s.clueIndex + 1 >= s.clues.length) {
          return {
            state: {
              ...s,
              phase: 'round_result',
              timer: { ...s.timer, endsAt: null },
            },
          };
        }
        return {
          state: {
            ...s,
            clueIndex: s.clueIndex + 1,
            timer: startedTimer(CLUE_TIMER_SECONDS, ctx.now),
          },
        };
      }

      case 'REVEAL_ROUND': {
        if (!isHost) return deny('Só o host revela a resposta.');
        if (s.phase !== 'clue') return deny('Agora não.');
        return {
          state: {
            ...s,
            phase: 'round_result',
            timer: { ...s.timer, endsAt: null },
          },
        };
      }

      case 'NEXT_ROUND': {
        if (!isHost) return deny('Só o host avança para a próxima rodada.');
        if (s.phase !== 'round_result') return deny('Agora não.');
        return {
          state: {
            ...s,
            phase: 'selecting',
            round: s.round + 1,
            answer: '',
            aliases: [],
            imageUrl: null,
            description: null,
            clubsSummary: [],
            clues: [],
            clueIndex: 0,
            roundPlayers: emptyRoundPlayers(s.seatIds, s.hostSeatId),
            timer: newTimer(CLUE_TIMER_SECONDS),
          },
        };
      }

      case 'END_GAME': {
        if (!isHost) return deny('Só o host encerra o jogo.');
        if (s.phase === 'ended') return deny('O jogo já terminou.');
        const next: PlayedWithState = {
          ...s,
          phase: 'ended',
          timer: { ...s.timer, endsAt: null },
        };
        return {
          state: next,
          report: buildMatchReport(next),
        };
      }

      default:
        return deny('Ação desconhecida.');
    }
  },

  view(s, viewer, now): PlayedWithView {
    const isHost = viewer.local || viewer.seatId === s.hostSeatId;
    const revealed = s.phase === 'round_result' || s.phase === 'ended';

    const players: PlayedWithPlayerStatus[] = s.seatIds
      .filter((id) => id !== s.hostSeatId)
      .map((seatId) => {
        const rp = s.roundPlayers[seatId] ?? {
          guessed: false,
          guessedAtClue: null,
          pointsEarned: 0,
          guessedClueIndices: [],
          lastGuess: null,
        };
        const isSelf = viewer.seatId === seatId;
        return {
          seatId,
          score: s.scores[seatId] ?? 0,
          guessed: rp.guessed,
          guessedAtClue: rp.guessedAtClue,
          pointsEarned: rp.pointsEarned,
          guessedCurrentClue: rp.guessedClueIndices.includes(s.clueIndex),
          lastGuess: isHost || isSelf || revealed ? rp.lastGuess : null,
        };
      });

    return {
      phase: s.phase,
      round: s.round,
      hostSeatId: s.hostSeatId,
      clueIndex: s.clueIndex,
      currentPoints: Math.max(1, MAX_CLUES - s.clueIndex),
      clues: isHost || revealed ? s.clues : s.clues.slice(0, s.clueIndex + 1),
      answer: isHost || revealed ? s.answer || null : null,
      answerImageUrl: isHost || revealed ? s.imageUrl : null,
      answerDescription: isHost || revealed ? s.description : null,
      clubsSummary: isHost || revealed ? s.clubsSummary : [],
      players,
      timer: timerView(s.timer, now),
    };
  },
};
