// ============================================================================
// PROTOCOLO DE JOGO — contrato entre o servidor (ito-backend) e os clientes.
// FONTE DA VERDADE: ito-backend/src/games/protocol.ts
// É copiado para ito-web/src/game/protocol.ts e ito-app/src/game/protocol.ts
// com `npm run sync-protocol` no ito-backend. NÃO edite as cópias.
// Somente tipos e constantes simples (sem dependências).
// ============================================================================

export type GameMode = 'classic' | 'impostor' | 'whoami' | 'whatdoyouknow' | 'supertrunfo' | 'playedwith';
export type RoomKind = 'local' | 'online';
export type RoomStage = 'lobby' | 'setup' | 'playing';

/** Cronômetro sincronizado pelo servidor. O cliente só exibe a contagem. */
export interface TimerView {
  durationMs: number;
  /** epoch ms em que termina; null = parado/pausado */
  endsAt: number | null;
  /** tempo restante quando pausado */
  remainingMs: number;
}

export type TimerAction =
  | { type: 'TIMER_START' }
  | { type: 'TIMER_PAUSE' }
  | { type: 'TIMER_ADD'; seconds: number }
  | { type: 'TIMER_RESET' };

/** Estado de "passa o celular" do modo local. */
export interface PassView {
  index: number;
  seatId: string;
  revealed: boolean;
  total: number;
}

// ---------------------------------------------------------------- ITO (classic)
export interface ClassicConfig {
  scale: 50 | 100 | 1000;
  lives: number; // 1..5
  saboteurMode: boolean;
  timeLimit: 0 | 2 | 5; // minutos para ordenar (0 = sem tempo)
}

export type ClassicPhase = 'init' | 'numbers' | 'ordering' | 'result' | 'saboteur-voting' | 'saboteur-reveal';

export interface ClassicView {
  phase: ClassicPhase;
  round: number;
  lives: number;
  maxLives: number;
  scale: number;
  saboteurMode: boolean;
  gameOver: boolean;
  question: string;
  questionColor: string;
  freeMode: boolean;
  /** ordem proposta (seatIds) */
  order: string[];
  /** quem já viu a própria carta (online) */
  viewed: string[];
  /** online: meu número / papel */
  myNumber: number | null;
  myRole: 'saboteur' | 'group' | null;
  /** local: carta do jogador da vez (number só quando revelada) */
  pass: (PassView & { number: number | null; isSaboteur: boolean | null }) | null;
  /** todos os números — só depois de conferir a ordem */
  numbers: Record<string, number> | null;
  isVictory: boolean | null;
  /** depois de conferir: assentos que quebraram a ordem crescente (para destacar) */
  misplaced: string[];
  /** votação do sabotador */
  votedSeatIds: string[];
  myVote: string | null;
  voteCounts: Record<string, number> | null; // só na revelação
  mostVoted: string | null;
  saboteurId: string | null; // só na revelação
  groupWon: boolean | null;
  timer: TimerView;
}

export type ClassicAction =
  | { type: 'DEAL' }
  | { type: 'REVEAL_OWN' }
  | { type: 'PASS_REVEAL' }
  | { type: 'PASS_NEXT' }
  | { type: 'START_ORDERING' }
  | { type: 'REORDER'; order: string[] }
  | { type: 'CHECK_ORDER' }
  | { type: 'CAST_VOTE'; target: string }
  | { type: 'REVEAL_SABOTEUR' }
  | { type: 'NEXT_ROUND' }
  | { type: 'RESTART' }
  | TimerAction;

// ---------------------------------------------------------------- Impostor
export type ImpostorStep = 'distribution' | 'discussion' | 'reveal';
export type ImpostorOutcome = 'impostor_won' | 'group_won';

export interface ImpostorView {
  step: ImpostorStep;
  round: number;
  viewed: string[];
  /** online: minha pergunta (até a revelação) */
  myPrompt: string | null;
  amImpostor: boolean | null;
  /** local: carta do jogador da vez (prompt só quando revelada) */
  pass: (PassView & { prompt: string | null; isImpostor: boolean | null }) | null;
  /** revelação */
  impostorId: string | null;
  redemption: 'pending' | ImpostorOutcome;
  honestPrompt: string | null; // só após resolver
  impostorPrompt: string | null; // só após resolver
  timer: TimerView;
}

export type ImpostorAction =
  | { type: 'REVEAL_OWN' }
  | { type: 'PASS_REVEAL' }
  | { type: 'PASS_NEXT' }
  | { type: 'START_DISCUSSION' }
  | { type: 'REVEAL' }
  | { type: 'RESOLVE'; outcome: ImpostorOutcome }
  | { type: 'PLAY_AGAIN' }
  | TimerAction;

// ---------------------------------------------------------------- Quem Sou Eu
export type WhoAmIPhase = 'choosing' | 'reveal' | 'playing' | 'ended' | 'overall_ended';

export interface WhoAmIConfig {
  assaultMode?: boolean;
}

export interface WhoAmIPlayerView {
  seatId: string;
  /** null = oculto para quem está vendo (a própria personalidade) */
  personality: string | null;
  guessed: boolean;
  roundsToGuess: number | null;
  /** Modo Assalto: quem escolheu este personagem */
  chosenBySeatId?: string;
  /** Modo Assalto: para quem este jogador escolheu */
  targetSeatId?: string;
  /** Modo Assalto: se este jogador já escolheu na fase choosing */
  hasChosen?: boolean;
}

export interface WhoAmIMatchResult {
  seatId: string;
  personality: string;
  guessed: boolean;
  roundsToGuess: number;
  chosenBySeatId?: string;
  targetSeatId?: string;
  targetRoundsToGuess?: number;
  targetPenalty?: number;
  score?: number;
}

export interface WhoAmIOverall {
  seatId: string;
  totalRounds: number;
  matchesGuessed: number;
  totalMatches: number;
  totalScore?: number;
  history: { matchNumber: number; rounds: number; guessed: boolean; personality: string; score?: number }[];
}

export interface WhoAmIAssaultChoice {
  targetSeatId: string;
  options: string[];
  chosen: string | null;
}

export interface WhoAmIView {
  phase: WhoAmIPhase;
  assaultMode: boolean;
  maxRounds: number | null;
  totalMatches: number | null;
  currentRound: number;
  matchNumber: number;
  players: WhoAmIPlayerView[];
  /** local, fase reveal ou choosing: jogador da vez */
  pass: (PassView & { personality: string | null; targetSeatId?: string | null; options?: string[] }) | null;
  /** online, fase choosing: opções do jogador atual para escolher o personagem do alvo */
  assaultChoice: WhoAmIAssaultChoice | null;
  history: { matchNumber: number; results: WhoAmIMatchResult[] }[];
  /** ranking geral (ordenado) — calculado no servidor */
  overall: WhoAmIOverall[];
  timer: TimerView;
}

export type WhoAmIAction =
  | { type: 'PASS_REVEAL' }
  | { type: 'PASS_NEXT' }
  | { type: 'CHOOSE_PERSONALITY'; personality: string }
  | { type: 'REROLL'; seatId: string }
  | { type: 'PEEK_OWN' }
  | { type: 'TOGGLE_GUESS'; seatId: string }
  | { type: 'ADJUST_ROUNDS'; seatId: string; delta: 1 | -1 }
  | { type: 'NEXT_ROUND' }
  | { type: 'END_MATCH' }
  | { type: 'NEXT_MATCH' }
  | { type: 'SHOW_OVERALL' }
  | { type: 'RESET' }
  | TimerAction;

// ---------------------------------------------------------------- O Que Você Sabe
export type WhatDoYouKnowStep = 'question' | 'scoring' | 'leaderboard';

export interface WhatDoYouKnowView {
  step: WhatDoYouKnowStep;
  round: number;
  targetSeatId: string;
  question: string;
  scores: Record<string, number>;
  winners: string[];
  timer: TimerView;
}

export type WhatDoYouKnowAction =
  | { type: 'GO_TO_SCORING' }
  | { type: 'TOGGLE_WINNER'; seatId: string }
  | { type: 'CONFIRM_SCORES' }
  | { type: 'NEXT_ROUND' }
  | TimerAction;

// ---------------------------------------------------------------- Super Trunfo
export interface SuperTrunfoAttribute {
  key: string;
  name: string;
  unit: string;
  higherWins: boolean;
}

export interface SuperTrunfoCard {
  id: string;
  name: string;
  subtitle: string;
  imageUrl?: string | null;
  isSuperTrunfo: boolean;
  values: Record<string, number>;
}

export type SuperTrunfoPhase = 'pass' | 'choosing' | 'reveal' | 'finished';

export interface SuperTrunfoPlayerView {
  seatId: string;
  cardCount: number;
  eliminated: boolean;
}

export interface SuperTrunfoPlayedCard {
  seatId: string;
  card: SuperTrunfoCard;
}

export interface SuperTrunfoView {
  phase: SuperTrunfoPhase;
  round: number;
  themeName: string;
  themeColor: string;
  attributes: SuperTrunfoAttribute[];
  turnSeatId: string;
  potCount: number;
  players: SuperTrunfoPlayerView[];
  /** Carta do topo do jogador que está visualizando (ou do jogador da vez no modo local após revelar) */
  myTopCard: SuperTrunfoCard | null;
  /** Atributo escolhido na rodada atual (na fase reveal) */
  chosenAttributeKey: string | null;
  /** Cartas jogadas na rodada atual (visíveis apenas na fase reveal / finished) */
  playedCards: SuperTrunfoPlayedCard[] | null;
  /** Vencedor da rodada atual (null se houve empate ou antes do reveal) */
  roundWinnerSeatId: string | null;
  /** Se a rodada atual terminou em empate */
  isTie: boolean;
  /** Se a vitória da rodada foi por carta Super Trunfo */
  wonBySuperTrunfo: boolean;
  /** Vencedor final da partida */
  matchWinnerSeatId: string | null;
  timer: TimerView;
}

export type SuperTrunfoAction =
  | { type: 'PASS_REVEAL' }
  | { type: 'CHOOSE_ATTRIBUTE'; attributeKey: string }
  | { type: 'NEXT_TURN' }
  | { type: 'END_MATCH' }
  | { type: 'RESTART' }
  | TimerAction;

// ---------------------------------------------------------------- Sala
export type GameView =
  | { mode: 'classic'; state: ClassicView }
  | { mode: 'impostor'; state: ImpostorView }
  | { mode: 'whoami'; state: WhoAmIView }
  | { mode: 'whatdoyouknow'; state: WhatDoYouKnowView }
  | { mode: 'supertrunfo'; state: SuperTrunfoView }
  | { mode: 'playedwith'; state: PlayedWithView };

export type GameAction =
  | ClassicAction
  | ImpostorAction
  | WhoAmIAction
  | WhatDoYouKnowAction
  | SuperTrunfoAction
  | PlayedWithAction;

export interface SeatView {
  id: string;
  name: string;
  avatar?: string;
  connected: boolean;
}

export interface RoomView {
  code: string;
  kind: RoomKind;
  stage: RoomStage;
  gameMode: GameMode;
  seats: SeatView[];
  hostSeatId: string | null;
  /** meu assento (online); null no modo local (o aparelho controla todos) */
  mySeatId: string | null;
  /** posso conduzir o jogo (host online ou dono da sala local) */
  canControl: boolean;
  /** temas/config escolhidos no setup (para exibição) */
  themeNames: string[];
  game: GameView | null;
  version: number;
}

export type GameConfig = Partial<ClassicConfig>;

export type RoomAction =
  | { type: 'SET_MODE'; mode: GameMode }
  | { type: 'OPEN_SETUP' }
  | { type: 'BACK_TO_LOBBY' }
  | { type: 'START_GAME'; themeIds: string[]; config?: GameConfig }
  | { type: 'END_GAME' }
  | { type: 'GAME'; action: GameAction };

/** Mensagens cliente → servidor */
export type ClientMessage =
  | { type: 'JOIN'; playerName: string; avatar?: string }
  | { type: 'ACTION'; seq: number; action: RoomAction }
  | { type: 'REACTION'; reactionType: string }
  | { type: 'UPDATE_AVATAR'; avatar: string }
  | { type: 'LEAVE' }
  | { type: 'PING' };

/** Mensagens servidor → cliente */
export type ServerMessage =
  | { type: 'STATE'; room: RoomView }
  | { type: 'REJECTED'; seq: number; reason: string }
  | { type: 'REACTION'; seatId: string; playerName: string; reactionType: string }
  | { type: 'ERROR'; message: string }
  | { type: 'PONG' };

export const MIN_PLAYERS: Record<GameMode, number> = {
  classic: 2,
  impostor: 3,
  whoami: 2,
  whatdoyouknow: 3,
  supertrunfo: 2,
  playedwith: 2,
};

// ---------------------------------------------------------------- Joguei Com
export type PlayedWithPhase = 'selecting' | 'clue' | 'round_result' | 'ended';

export interface PlayedWithClue {
  playedWith: string;
  playedWithImage?: string | null;
  notPlayedWith: string;
  notPlayedWithImage?: string | null;
}

export interface PlayedWithPlayerStatus {
  seatId: string;
  score: number;
  guessed: boolean;
  guessedAtClue: number | null;
  pointsEarned: number;
  guessedCurrentClue: boolean;
  lastGuess: string | null;
}

export interface PlayedWithView {
  phase: PlayedWithPhase;
  round: number;
  hostSeatId: string;
  clueIndex: number;
  currentPoints: number;
  clues: PlayedWithClue[];
  answer: string | null;
  answerImageUrl: string | null;
  answerDescription: string | null;
  clubsSummary: string[];
  players: PlayedWithPlayerStatus[];
  timer: TimerView;
}

export type PlayedWithAction =
  | {
      type: 'START_ROUND';
      answer: string;
      aliases: string[];
      imageUrl?: string | null;
      description?: string | null;
      clubsSummary?: string[];
      clues: PlayedWithClue[];
    }
  | { type: 'SUBMIT_GUESS'; text: string }
  | { type: 'NEXT_CLUE' }
  | { type: 'REVEAL_ROUND' }
  | { type: 'NEXT_ROUND' }
  | { type: 'END_GAME' }
  | TimerAction;
