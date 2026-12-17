import { describe, expect, it } from 'vitest';
import { seededRng, type Actor, type ApplyResult, type Ctx, type GameEngine, type Seat } from '../src/games/engine';
import { classicEngine, type ClassicState } from '../src/games/classic';
import { impostorEngine, type ImpostorState } from '../src/games/impostor';
import { whoamiEngine, type WhoAmIState } from '../src/games/whoami';
import { whatDoYouKnowEngine, type WhatDoYouKnowState } from '../src/games/whatdoyouknow';
import { supertrunfoEngine, type SuperTrunfoState } from '../src/games/supertrunfo';

const seats: Seat[] = [
  { id: 'a', name: 'Ana' },
  { id: 'b', name: 'Beto' },
  { id: 'c', name: 'Caio' },
];
const host: Actor = { seatId: 'a', isHost: true, local: false };
const guest = (id: string): Actor => ({ seatId: id, isHost: false, local: false });
const local: Actor = { seatId: null, isHost: true, local: true };
const ctx = (seed = 1, now = 1_000_000): Ctx => ({ rng: seededRng(seed), now });

function ok<S>(r: ApplyResult<S>): S & {} {
  if ('error' in r) throw new Error('esperava sucesso, veio: ' + r.error);
  return r.state as S & {};
}
function err<S>(r: ApplyResult<S>): string {
  if (!('error' in r)) throw new Error('esperava erro');
  return r.error;
}
function run<S, A>(engine: GameEngine<S, A, unknown>, s: S, actor: Actor, ...actions: A[]): S {
  for (const a of actions) s = ok(engine.apply(s, a, actor, ctx()));
  return s;
}

// ---------------------------------------------------------------- ITO
describe('ITO clássico', () => {
  const content = [{ id: 'anime', name: 'Anime', color: 'bg-pink', questions: ['q1', 'q2'] }];
  const init = (config = {}, isLocal = false) =>
    classicEngine.init({ seats, config, content, local: isLocal }, ctx()) as ClassicState;

  it('distribui números únicos dentro da escala e esconde os dos outros', () => {
    let s = init({ scale: 50 });
    s = ok(classicEngine.apply(s, { type: 'DEAL' }, host, ctx()));
    const nums = Object.values(s.numbers);
    expect(new Set(nums).size).toBe(3);
    expect(nums.every((n) => n >= 1 && n <= 50)).toBe(true);

    const viewB = classicEngine.view(s, { seatId: 'b', local: false }, 0);
    expect(viewB.myNumber).toBe(s.numbers.b);
    expect(viewB.numbers).toBeNull();
    const json = JSON.stringify(viewB);
    expect(json).not.toContain(`"a":${s.numbers.a}`);
    expect(json).not.toContain(String(s.numbers.c) + ',');
  });

  it('só o host avança; ordem correta vence e erro custa vida (config.lives)', () => {
    let s = init({ lives: 2 });
    expect(err(classicEngine.apply(s, { type: 'DEAL' }, guest('b'), ctx()))).toMatch(/líder/);
    s = run(classicEngine, s, host, { type: 'DEAL' }, { type: 'START_ORDERING' });
    expect(['q1', 'q2']).toContain(s.question);

    const asc = [...s.seatIds].sort((x, y) => s.numbers[x] - s.numbers[y]);
    expect(err(classicEngine.apply(s, { type: 'REORDER', order: ['a', 'a', 'b'] }, host, ctx()))).toMatch(/inválida/);
    let r = classicEngine.apply(ok(classicEngine.apply(s, { type: 'REORDER', order: asc }, host, ctx())), { type: 'CHECK_ORDER' }, host, ctx());
    expect('report' in r && r.report?.players.every((p) => p.won)).toBe(true);
    let st = ok(r);
    expect(st.isVictory).toBe(true);
    expect(st.lives).toBe(2);
    expect(classicEngine.view(st, { seatId: 'b', local: false }, 0).numbers).toEqual(st.numbers);

    // rodada errada até acabar as vidas
    for (let i = 0; i < 2; i++) {
      st = run(classicEngine, st, host, { type: 'NEXT_ROUND' }, { type: 'DEAL' }, { type: 'START_ORDERING' });
      const desc = [...st.seatIds].sort((x, y) => st.numbers[y] - st.numbers[x]);
      st = run(classicEngine, st, host, { type: 'REORDER', order: desc }, { type: 'CHECK_ORDER' });
    }
    expect(st.lives).toBe(0);
    expect(classicEngine.view(st, { seatId: 'a', local: false }, 0).gameOver).toBe(true);
    expect(err(classicEngine.apply(st, { type: 'NEXT_ROUND' }, host, ctx()))).toMatch(/vidas/);
    st = run(classicEngine, st, host, { type: 'RESTART' });
    expect(st.lives).toBe(2);
    expect(st.round).toBe(1);
  });

  it('não repete perguntas até esgotar', () => {
    let s = init();
    const seen: string[] = [];
    for (let i = 0; i < 2; i++) {
      s = run(classicEngine, s, host, { type: 'DEAL' }, { type: 'START_ORDERING' });
      seen.push(s.question);
      s = run(classicEngine, s, host, { type: 'RESTART' });
    }
    expect(new Set(seen).size).toBe(1); // RESTART zera as usadas
    s = init();
    const seq: string[] = [];
    for (let i = 0; i < 2; i++) {
      s = run(classicEngine, s, host, { type: 'DEAL' }, { type: 'START_ORDERING' });
      seq.push(s.question);
      const asc = [...s.seatIds].sort((x, y) => s.numbers[x] - s.numbers[y]);
      s = run(classicEngine, s, host, { type: 'REORDER', order: asc }, { type: 'CHECK_ORDER' }, { type: 'NEXT_ROUND' });
    }
    expect(new Set(seq).size).toBe(2);
  });

  it('modo sabotador: votação, sem voto em si mesmo, revelação', () => {
    let s = init({ saboteurMode: true });
    s = run(classicEngine, s, host, { type: 'DEAL' }, { type: 'START_ORDERING' });
    expect(s.saboteurId).toBeTruthy();
    const sab = s.saboteurId!;
    const viewSab = classicEngine.view(s, { seatId: sab, local: false }, 0);
    expect(viewSab.myRole).toBe('saboteur');
    const other = s.seatIds.find((x) => x !== sab)!;
    expect(classicEngine.view(s, { seatId: other, local: false }, 0).saboteurId).toBeNull();

    const desc = [...s.seatIds].sort((x, y) => s.numbers[y] - s.numbers[x]);
    s = run(classicEngine, s, host, { type: 'REORDER', order: desc }, { type: 'CHECK_ORDER' });
    expect(s.phase).toBe('saboteur-voting');
    expect(err(classicEngine.apply(s, { type: 'CAST_VOTE', target: 'b' }, guest('b'), ctx()))).toMatch(/si mesmo/);
    for (const v of s.seatIds) {
      const target = v === sab ? s.seatIds.find((x) => x !== sab)! : sab;
      s = ok(classicEngine.apply(s, { type: 'CAST_VOTE', target }, guest(v), ctx()));
    }
    s = run(classicEngine, s, host, { type: 'REVEAL_SABOTEUR' });
    expect(s.phase).toBe('saboteur-reveal');
    expect(s.groupWon).toBe(true);
    expect(classicEngine.view(s, { seatId: 'b', local: false }, 0).saboteurId).toBe(sab);
  });

  it('modo local: passa o celular e só mostra a carta da vez quando revelada', () => {
    let s = init({}, true);
    s = run(classicEngine, s, local, { type: 'DEAL' });
    let v = classicEngine.view(s, { seatId: null, local: true }, 0);
    expect(v.pass).toMatchObject({ index: 0, seatId: 'a', revealed: false, number: null });
    expect(err(classicEngine.apply(s, { type: 'PASS_NEXT' }, local, ctx()))).toMatch(/Veja/);
    s = run(classicEngine, s, local, { type: 'PASS_REVEAL' });
    v = classicEngine.view(s, { seatId: null, local: true }, 0);
    expect(v.pass?.number).toBe(s.numbers.a);
    expect(v.numbers).toBeNull();
    for (let i = 0; i < 3; i++) {
      if (!s.pass.revealed) s = run(classicEngine, s, local, { type: 'PASS_REVEAL' });
      s = run(classicEngine, s, local, { type: 'PASS_NEXT' });
    }
    expect(s.phase).toBe('ordering');
  });
});

// ---------------------------------------------------------------- Impostor
describe('Impostor', () => {
  const content = [
    {
      id: 'geek',
      name: 'Geek',
      color: '',
      scenarios: [
        { honest: 'Teatro', impostorVariations: ['Cinema'] },
        { honest: 'Cachorro', impostorVariations: ['Lobo'] },
      ],
    },
  ];
  const init = () => impostorEngine.init({ seats, config: undefined, content, local: false }, ctx(7)) as ImpostorState;

  it('cada jogador vê só a própria pergunta; segredos só na revelação', () => {
    let s = init();
    const imp = s.impostorId;
    const honest = s.seatIds.find((x) => x !== imp)!;
    const vImp = impostorEngine.view(s, { seatId: imp, local: false }, 0);
    const vHon = impostorEngine.view(s, { seatId: honest, local: false }, 0);
    expect(vImp.amImpostor).toBe(true);
    expect(vImp.myPrompt).toBe(s.impostorPrompt);
    expect(vHon.myPrompt).toBe(s.honestPrompt);
    expect(JSON.stringify(vHon)).not.toContain(s.impostorPrompt);
    expect(JSON.stringify(vHon)).not.toContain(`"${imp}"`.replace(/"/g, '"impostorId":"'));
    expect(vHon.impostorId).toBeNull();

    s = run(impostorEngine, s, host, { type: 'START_DISCUSSION' }, { type: 'REVEAL' });
    let v = impostorEngine.view(s, { seatId: honest, local: false }, 0);
    expect(v.impostorId).toBe(imp);
    expect(v.honestPrompt).toBeNull();

    const r = impostorEngine.apply(s, { type: 'RESOLVE', outcome: 'group_won' }, host, ctx());
    expect('report' in r && r.report?.players.find((p) => p.seatId === imp)?.won).toBe(false);
    s = ok(r);
    expect(err(impostorEngine.apply(s, { type: 'RESOLVE', outcome: 'impostor_won' }, host, ctx()))).toMatch(/resolvida/);
    v = impostorEngine.view(s, { seatId: honest, local: false }, 0);
    expect(v.honestPrompt).toBe(s.honestPrompt);

    expect(err(impostorEngine.apply(s, { type: 'PLAY_AGAIN' }, guest('b'), ctx()))).toMatch(/líder/);
    s = run(impostorEngine, s, host, { type: 'PLAY_AGAIN' });
    expect(s.step).toBe('distribution');
    expect(s.round).toBe(2);
  });

  it('timer de discussão sincronizado', () => {
    let s = init();
    s = ok(impostorEngine.apply(s, { type: 'START_DISCUSSION' }, host, ctx(1, 1000)));
    expect(s.timer.endsAt).toBe(1000 + 120_000);
    s = ok(impostorEngine.apply(s, { type: 'TIMER_PAUSE' }, host, ctx(1, 31_000)));
    expect(s.timer).toMatchObject({ endsAt: null, remainingMs: 90_000 });
    s = ok(impostorEngine.apply(s, { type: 'TIMER_ADD', seconds: 30 }, host, ctx(1, 40_000)));
    expect(s.timer.remainingMs).toBe(120_000);
    expect(err(impostorEngine.apply(s, { type: 'TIMER_START' }, guest('c'), ctx()))).toMatch(/líder/);
  });
});

// ---------------------------------------------------------------- Quem Sou Eu
describe('Quem Sou Eu', () => {
  const content = [
    { id: 'h', name: 'H', color: '', personalities: ['Einstein', 'Newton', 'Curie', 'Tesla'] },
    { id: 'h2', name: 'H2', color: '', personalities: ['Einstein', 'Newton', 'Curie', 'Tesla'] },
  ];
  const init = (isLocal = false) => whoamiEngine.init({ seats, config: undefined, content, local: isLocal }, ctx(3)) as WhoAmIState;

  it('personalidades únicas e a própria fica oculta', () => {
    let s = init();
    expect(new Set(s.players.map((p) => p.personality)).size).toBe(3);
    const v = whoamiEngine.view(s, { seatId: 'b', local: false }, 0);
    const mine = s.players.find((p) => p.seatId === 'b')!.personality;
    expect(v.players.find((p) => p.seatId === 'b')!.personality).toBeNull();
    expect(JSON.stringify(v)).not.toContain(mine);
    expect(v.players.find((p) => p.seatId === 'a')!.personality).toBeTruthy();

    // jogador online não pode marcar o próprio palpite
    expect(err(whoamiEngine.apply(s, { type: 'TOGGLE_GUESS', seatId: 'b' }, guest('b'), ctx()))).toMatch(/próprio palpite/);

    // acertou → passa a ver
    s = ok(whoamiEngine.apply(s, { type: 'TOGGLE_GUESS', seatId: 'b' }, guest('c'), ctx()));
    expect(whoamiEngine.view(s, { seatId: 'b', local: false }, 0).players.find((p) => p.seatId === 'b')!.personality).toBe(mine);
  });

  it('partidas, placar geral e relatório', () => {
    let s = init();
    s = run(whoamiEngine, s, host, { type: 'TOGGLE_GUESS', seatId: 'a' }, { type: 'NEXT_ROUND' }, { type: 'TOGGLE_GUESS', seatId: 'b' }, { type: 'END_MATCH' });
    expect(s.history[0].results.find((r) => r.seatId === 'a')).toMatchObject({ guessed: true, roundsToGuess: 1 });
    expect(s.history[0].results.find((r) => r.seatId === 'c')).toMatchObject({ guessed: false, roundsToGuess: 2 });
    s = run(whoamiEngine, s, host, { type: 'NEXT_MATCH' });
    expect(s.matchNumber).toBe(2);
    s = run(whoamiEngine, s, host, { type: 'END_MATCH' });
    const r = whoamiEngine.apply(s, { type: 'SHOW_OVERALL' }, host, ctx());
    const report = 'report' in r ? r.report : undefined;
    expect(report?.players.find((p) => p.seatId === 'a')).toMatchObject({ won: true, score: 1 });
    expect(report?.players.find((p) => p.seatId === 'c')).toMatchObject({ won: false });
    s = ok(r);
    expect(whoamiEngine.view(s, { seatId: 'a', local: false }, 0).overall[0].seatId).toBe('a');
  });

  it('local: fase de revelação com passa-o-celular e sorteio novo', () => {
    let s = init(true);
    expect(s.phase).toBe('reveal');
    expect(whoamiEngine.view(s, { seatId: null, local: true }, 0).players.every((p) => p.personality === null)).toBe(true);
    const before = s.players[0].personality;
    s = run(whoamiEngine, s, local, { type: 'REROLL', seatId: 'a' }, { type: 'PASS_REVEAL' });
    expect(s.players[0].personality).not.toBe(before);
    expect(whoamiEngine.view(s, { seatId: null, local: true }, 0).pass?.personality).toBe(s.players[0].personality);
    s = run(whoamiEngine, s, local, { type: 'PASS_NEXT' }, { type: 'PASS_NEXT' }, { type: 'PASS_NEXT' });
    expect(s.phase).toBe('playing');
  });
});

// ---------------------------------------------------------------- O Que Você Sabe
describe('O Que Você Sabe', () => {
  const content = [{ id: 'p', name: 'P', color: '', questions: ['q1', 'q2', 'q3'] }];
  const init = () =>
    whatDoYouKnowEngine.init({ seats, config: undefined, content, local: false }, ctx(5)) as WhatDoYouKnowState;

  it('pontuação, alvos sem repetição e perguntas sem repetição', () => {
    let s = init();
    const targets = [s.targetSeatId];
    const questions = [s.question];
    expect(err(whatDoYouKnowEngine.apply(s, { type: 'GO_TO_SCORING' }, guest('b'), ctx()))).toMatch(/líder/);
    s = run(whatDoYouKnowEngine, s, host, { type: 'GO_TO_SCORING' });
    expect(err(whatDoYouKnowEngine.apply(s, { type: 'TOGGLE_WINNER', seatId: s.targetSeatId }, host, ctx()))).toMatch(/inválido/);
    const winner = s.seatIds.find((x) => x !== s.targetSeatId)!;
    s = run(whatDoYouKnowEngine, s, host, { type: 'TOGGLE_WINNER', seatId: winner }, { type: 'CONFIRM_SCORES' });
    expect(s.scores[winner]).toBe(1);
    expect(s.scores[targets[0]]).toBe(1);
    for (let i = 0; i < 2; i++) {
      s = run(whatDoYouKnowEngine, s, host, { type: 'NEXT_ROUND' });
      targets.push(s.targetSeatId);
      questions.push(s.question);
      s = run(whatDoYouKnowEngine, s, host, { type: 'GO_TO_SCORING' }, { type: 'CONFIRM_SCORES' });
    }
    expect(new Set(targets).size).toBe(3);
    expect(new Set(questions).size).toBe(3);
  });
});

// ---------------------------------------------------------------- Super Trunfo
describe('Super Trunfo', () => {
  const attributes = [
    { key: 'forca', name: 'Força', unit: '', higherWins: true },
    { key: 'peso', name: 'Peso', unit: 'kg', higherWins: false },
  ];
  const cards = [
    { id: 1, name: 'C1', subtitle: '', isSuperTrunfo: false, values: { forca: 90, peso: 100 } },
    { id: 2, name: 'C2', subtitle: '', isSuperTrunfo: false, values: { forca: 50, peso: 40 } },
    { id: 3, name: 'C3', subtitle: '', isSuperTrunfo: true, values: { forca: 70, peso: 60 } },
    { id: 4, name: 'C4', subtitle: '', isSuperTrunfo: false, values: { forca: 80, peso: 80 } },
  ];
  const stContent = [{ id: 'st', name: 'ST', color: '#000', attributes, cards }];
  const stSeats = seats.slice(0, 2);

  it('distribui cartas, resolve rodada, reseta timer e trata empate em END_MATCH', () => {
    let s = supertrunfoEngine.init({ seats: stSeats, config: undefined, content: stContent, local: false }, ctx(2)) as SuperTrunfoState;
    expect(s.decks.a.length).toBe(2);
    expect(s.decks.b.length).toBe(2);

    // Empate de cartas ao encerrar manualmente retorna null
    const endTie = supertrunfoEngine.apply(s, { type: 'END_MATCH' }, host, ctx());
    expect(ok(endTie).matchWinnerSeatId).toBeNull();

    // Inicia timer e escolhe atributo → timer deve ser resetado
    s = ok(supertrunfoEngine.apply(s, { type: 'TIMER_START' }, host, ctx(1, 10_000)));
    expect(s.timer.running).toBe(true);
    const turnActor = s.turnSeatId === 'a' ? host : guest('b');
    s = ok(supertrunfoEngine.apply(s, { type: 'CHOOSE_ATTRIBUTE', attributeKey: 'forca' }, turnActor, ctx()));
    expect(s.phase).toBe('reveal');
    expect(s.timer.running).toBe(false);
    s = ok(supertrunfoEngine.apply(s, { type: 'NEXT_TURN' }, host, ctx()));
    expect(['choosing', 'finished']).toContain(s.phase);
    expect(s.timer.running).toBe(false);
  });
});
