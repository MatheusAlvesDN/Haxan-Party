import { beforeAll, describe, expect, it, vi, afterEach } from 'vitest';
import { env, exports } from 'cloudflare:workers';

const DB = (env as unknown as { DB: D1Database }).DB;
const worker = (exports as unknown as { default: Fetcher }).default;
const BASE = 'http://localhost/api/v1';

async function api(path: string, opts: { method?: string; token?: string; body?: unknown } = {}) {
  const res = await worker.fetch(
    new Request(`${BASE}${path}`, {
      method: opts.method ?? (opts.body ? 'POST' : 'GET'),
      headers: {
        'Content-Type': 'application/json',
        ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    }),
  );
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: res.status, json };
}

const guest = async (name = 'Convidado') => (await api('/auth/guest', { body: { displayName: name } })).json;

beforeAll(async () => {
  await DB.batch([
    DB.prepare(`INSERT INTO games (id, name, icon) VALUES ('classic','ITO','Sparkles'), ('whoami','Quem sou eu','Star')`),
    DB.prepare(`INSERT INTO themes (id, original_theme_id, game_id, name) VALUES ('classic_anime','anime','classic','Anime')`),
    DB.prepare(`INSERT INTO questions (theme_id, content) VALUES ('classic_anime','Q1'),('classic_anime','Q2'),('classic_anime','Q3')`),
  ]);
});

afterEach(() => vi.restoreAllMocks());

describe('conteúdo', () => {
  it('lista jogos, temas e conteúdo com random_count', async () => {
    expect((await api('/games')).json.map((g: any) => g.id)).toContain('classic');
    const themes = (await api('/games/classic/themes')).json;
    expect(themes[0]).toMatchObject({ id: 'classic_anime', original_theme_id: 'anime', text_color: 'text-slate-900', is_custom: false });
    const content = (await api('/games/classic/themes/anime/content?random_count=2')).json;
    expect(content).toMatchObject({ game_id: 'classic', theme_id: 'anime' });
    expect(content.questions).toHaveLength(2);
    expect((await api('/games/classic/themes/nope/content')).status).toBe(404);
  });
});

describe('auth + temas customizados', () => {
  it('convidado cria tema, outro usuário não enxerga, upgrade mantém os dados', async () => {
    const g = await guest('Ana');
    expect(g.user.isGuest).toBe(true);

    const created = await api('/me/themes', {
      token: g.accessToken,
      body: { gameId: 'whoami', name: 'Meu tema', personalities: ['A', 'B', "C'D"] },
    });
    expect(created.status).toBe(201);
    expect(created.json.personalities).toEqual(['A', 'B', "C'D"]);
    const themeId = created.json.id;

    const visible = (await api('/games/whoami/themes', { token: g.accessToken })).json;
    expect(visible.map((t: any) => t.id)).toContain(themeId);

    const other = await guest('Bia');
    expect((await api('/games/whoami/themes', { token: other.accessToken })).json).toHaveLength(0);
    expect((await api(`/games/whoami/themes/${themeId}/content`, { token: other.accessToken })).status).toBe(404);
    expect((await api(`/me/themes/${themeId}`, { method: 'DELETE', token: other.accessToken })).status).toBe(404);

    // upgrade (register autenticado como convidado)
    const reg = await api('/auth/register', { token: g.accessToken, body: { email: 'Ana@Test.com', password: 'senha1234' } });
    expect(reg.status).toBe(201);
    expect(reg.json.user).toMatchObject({ id: g.user.id, email: 'ana@test.com', isGuest: false, displayName: 'Ana' });
    expect((await api('/me/themes', { token: reg.json.accessToken })).json).toHaveLength(1);

    // update
    const upd = await api(`/me/themes/${themeId}`, {
      method: 'PUT',
      token: reg.json.accessToken,
      body: { gameId: 'whoami', name: 'Renomeado', personalities: ['X'] },
    });
    expect(upd.json).toMatchObject({ name: 'Renomeado', personalities: ['X'] });
  });

  it('login: senha errada, refresh rotaciona, convidado é mesclado na conta', async () => {
    await api('/auth/register', { body: { email: 'caio@test.com', password: 'senha1234', displayName: 'Caio' } });
    expect((await api('/auth/register', { body: { email: 'caio@test.com', password: 'senha1234' } })).status).toBe(409);
    expect((await api('/auth/login', { body: { email: 'caio@test.com', password: 'errada123' } })).status).toBe(401);
    expect((await api('/auth/register', { body: { email: 'x@test.com', password: '123' } })).status).toBe(400);

    const g = await guest();
    await api('/me/themes', { token: g.accessToken, body: { gameId: 'classic', name: 'Do convidado', questions: ['q'] } });
    await api('/me/players', { token: g.accessToken, body: [{ name: 'Zé', avatar: 'bot:1' }] });

    const login = await api('/auth/login', { token: g.accessToken, body: { email: 'CAIO@test.com', password: 'senha1234' } });
    expect(login.status).toBe(200);
    expect(login.json.user.displayName).toBe('Caio');
    expect((await api('/me/themes', { token: login.json.accessToken })).json.map((t: any) => t.name)).toEqual(['Do convidado']);
    expect((await api('/me/players', { token: login.json.accessToken })).json).toEqual([{ name: 'Zé', avatar: 'bot:1' }]);

    const r1 = await api('/auth/refresh', { body: { refreshToken: login.json.refreshToken } });
    expect(r1.status).toBe(200);
    expect((await api('/auth/refresh', { body: { refreshToken: login.json.refreshToken } })).status).toBe(401);
    await api('/auth/logout', { body: { refreshToken: r1.json.refreshToken } });
    expect((await api('/auth/refresh', { body: { refreshToken: r1.json.refreshToken } })).status).toBe(401);
  });

  it('rotas protegidas exigem token', async () => {
    expect((await api('/me')).status).toBe(401);
    expect((await api('/me', { token: 'lixo' })).status).toBe(401);
  });
});

describe('perfil, jogadores e configurações', () => {
  it('atualiza perfil, jogadores e settings', async () => {
    const g = await guest();
    expect((await api('/me', { method: 'PATCH', token: g.accessToken, body: { displayName: 'Novo', avatar: 'a:b' } })).json).toMatchObject({
      displayName: 'Novo',
      avatar: 'a:b',
    });
    await api('/me/players', { token: g.accessToken, body: [{ name: 'P1' }, { name: 'P2', avatar: 'x:y' }] });
    await api('/me/players', { token: g.accessToken, body: { name: 'P1', avatar: 'z:z' } });
    await api('/me/players/P2', { method: 'DELETE', token: g.accessToken });
    expect((await api('/me/players', { token: g.accessToken })).json).toEqual([{ name: 'P1', avatar: 'z:z' }]);

    await api('/me/settings', { method: 'PUT', token: g.accessToken, body: { audioMuted: true, prefs: { lang: 'pt' } } });
    expect((await api('/me/settings', { token: g.accessToken })).json).toEqual({ audioMuted: true, prefs: { lang: 'pt' } });
  });
});

describe('IA', () => {
  it('gera tema via Gemini e respeita o limite diário do convidado', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
      new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"name":"T","questions":["a"]}' }] } }] })),
    );
    const g = await guest();
    const ok = await api('/ai/generate', { token: g.accessToken, body: { kind: 'classic', prompt: 'piratas' } });
    expect(ok.status).toBe(200);
    expect(ok.json.result).toEqual({ name: 'T', questions: ['a'] });
    expect(spy.mock.calls[0][0]).toContain('generativelanguage.googleapis.com');
    expect((await api('/ai/generate', { token: g.accessToken, body: { kind: 'classic', prompt: 'piratas' } })).status).toBe(429);
  });
});

describe('salas (Durable Object, lógica no servidor)', () => {
  function collector(ws: WebSocket) {
    const msgs: any[] = [];
    let wake: (() => void) | null = null;
    ws.addEventListener('message', (e) => {
      msgs.push(JSON.parse(e.data as string));
      wake?.();
    });
    async function waitFor(pred: (m: any) => boolean, ms = 3000): Promise<any> {
      const t0 = Date.now();
      for (;;) {
        const i = msgs.findIndex(pred);
        if (i >= 0) return msgs.splice(0, i + 1).pop();
        if (Date.now() - t0 > ms) throw new Error('timeout; últimas: ' + JSON.stringify(msgs.slice(-3)).slice(0, 400));
        await new Promise<void>((r) => {
          wake = r;
          setTimeout(r, 50);
        });
      }
    }
    return {
      msgs,
      waitFor,
      state: (pred: (room: any) => boolean = () => true) =>
        waitFor((m) => m.type === 'STATE' && pred(m.room)).then((m) => m.room),
    };
  }

  async function connect(code: string, token: string, cid: string, name: string) {
    const res = await worker.fetch(
      new Request(`${BASE}/rooms/${code}/ws?token=${token}&cid=${cid}`, { headers: { Upgrade: 'websocket' } }),
    );
    expect(res.status).toBe(101);
    const ws = res.webSocket!;
    ws.accept();
    const c = collector(ws);
    ws.send(JSON.stringify({ type: 'JOIN', playerName: name }));
    let seq = 0;
    const act = (action: any) => ws.send(JSON.stringify({ type: 'ACTION', seq: ++seq, action }));
    const game = (action: any) => act({ type: 'GAME', action });
    return { ws, c, act, game };
  }

  it('online: lobby → setup → partida com visão por jogador, permissões e histórico', async () => {
    const host = await guest('Host');
    const p2 = await guest('Dois');
    const { json, status } = await api('/rooms', { token: host.accessToken, body: {} });
    expect(status).toBe(201);
    const code = json.code;
    expect(code).toMatch(/^[A-Z]{4}$/);

    const h = await connect(code, host.accessToken, 'tab1', 'Host');
    const hs = await h.c.state();
    expect(hs).toMatchObject({ stage: 'lobby', canControl: true });
    const c2 = await connect(code, p2.accessToken, 'tab2', 'Dois');
    const cs = await c2.c.state((r) => r.seats.length === 2);
    expect(cs.canControl).toBe(false);

    // não-host não pode conduzir
    c2.act({ type: 'OPEN_SETUP' });
    expect((await c2.c.waitFor((m) => m.type === 'REJECTED')).reason).toMatch(/líder/);

    h.act({ type: 'SET_MODE', mode: 'classic' });
    h.act({ type: 'OPEN_SETUP' });
    await c2.c.state((r) => r.stage === 'setup');
    h.act({ type: 'START_GAME', themeIds: ['anime'], config: { scale: 100, lives: 2 } });
    const started = await c2.c.state((r) => r.stage === 'playing');
    expect(started.game.mode).toBe('classic');
    expect(started.themeNames).toEqual(['Anime']);

    h.game({ type: 'DEAL' });
    const hv = (await h.c.state((r) => r.game?.state.phase === 'numbers')).game.state;
    const cv = (await c2.c.state((r) => r.game?.state.phase === 'numbers')).game.state;
    expect(hv.myNumber).toBeGreaterThan(0);
    expect(cv.myNumber).toBeGreaterThan(0);
    expect(cv.numbers).toBeNull();
    expect(JSON.stringify(cv)).not.toContain(`"myNumber":${hv.myNumber},`);

    c2.game({ type: 'START_ORDERING' });
    expect((await c2.c.waitFor((m) => m.type === 'REJECTED')).reason).toMatch(/líder/);
    h.game({ type: 'START_ORDERING' });
    const ord = (await c2.c.state((r) => r.game?.state.phase === 'ordering')).game.state;
    expect(['Q1', 'Q2', 'Q3']).toContain(ord.question);
    h.game({ type: 'CHECK_ORDER' });
    const res = (await c2.c.state((r) => r.game?.state.phase === 'result')).game.state;
    expect(Object.keys(res.numbers)).toHaveLength(2);

    // partida gravada automaticamente para os dois jogadores
    const stats = (await api('/me/stats', { token: p2.accessToken })).json;
    expect(stats.totals.played).toBe(1);
    expect((await api('/me/matches', { token: host.accessToken })).json[0]).toMatchObject({ gameMode: 'classic', roomCode: code });

    c2.ws.send(JSON.stringify({ type: 'REACTION', reactionType: '🔥' }));
    expect(await h.c.waitFor((m) => m.type === 'REACTION')).toMatchObject({ playerName: 'Dois', reactionType: '🔥' });

    // fim da partida → lobby; host sai → Dois vira host
    h.act({ type: 'END_GAME' });
    await c2.c.state((r) => r.stage === 'lobby');
    h.ws.send(JSON.stringify({ type: 'LEAVE' }));
    const after = await c2.c.state((r) => r.seats.length === 1);
    expect(after.canControl).toBe(true);
  });

  it('local: um aparelho controla todos, passa-o-celular no servidor', async () => {
    const owner = await guest('Ana');
    const intruder = await guest('X');
    const bad = await api('/rooms', { token: owner.accessToken, body: { kind: 'local', mode: 'impostor', players: ['Ana', 'Beto'] } });
    expect(bad.status).toBe(400);
    const { json } = await api('/rooms', {
      token: owner.accessToken,
      body: { kind: 'local', mode: 'classic', players: ['Ana', 'Beto', 'Caio'] },
    });
    const code = json.code;
    const denied = await worker.fetch(
      new Request(`${BASE}/rooms/${code}/ws?token=${intruder.accessToken}&cid=z`, { headers: { Upgrade: 'websocket' } }),
    );
    expect(denied.status).toBe(403);

    const d = await connect(code, owner.accessToken, 'dev', 'Ana');
    const s0 = await d.c.state();
    expect(s0).toMatchObject({ kind: 'local', stage: 'setup', canControl: true, mySeatId: null });
    expect(s0.seats.map((x: any) => x.name)).toEqual(['Ana', 'Beto', 'Caio']);

    d.act({ type: 'START_GAME', themeIds: ['free'] });
    await d.c.state((r) => r.stage === 'playing');
    d.game({ type: 'DEAL' });
    let g = (await d.c.state((r) => r.game?.state.phase === 'numbers')).game.state;
    expect(g.pass).toMatchObject({ index: 0, revealed: false, number: null });
    expect(g.myNumber).toBeNull();
    for (let i = 0; i < 3; i++) {
      d.game({ type: 'PASS_REVEAL' });
      g = (await d.c.state((r) => r.game?.state.pass?.revealed === true)).game.state;
      expect(g.pass.number).toBeGreaterThan(0);
      d.game({ type: 'PASS_NEXT' });
    }
    g = (await d.c.state((r) => r.game?.state.phase === 'ordering')).game.state;
    expect(g.freeMode).toBe(true);
    d.game({ type: 'CHECK_ORDER' });
    await d.c.state((r) => r.game?.state.phase === 'result');
    // a dona (Ana) está entre os jogadores → partida no histórico dela
    expect((await api('/me/stats', { token: owner.accessToken })).json.totals.played).toBe(1);
  });

  it('rejeita sala inexistente e token inválido', async () => {
    const g = await guest();
    expect((await api('/rooms/ZZZZ')).status).toBe(404);
    const bad = await worker.fetch(new Request(`${BASE}/rooms/ABCD/ws?token=x`, { headers: { Upgrade: 'websocket' } }));
    expect(bad.status).toBe(401);
    const missing = await worker.fetch(
      new Request(`${BASE}/rooms/QQQQ/ws?token=${g.accessToken}`, { headers: { Upgrade: 'websocket' } }),
    );
    expect(missing.status).toBe(404);
  });
});

describe('sistema de amigos e convites', () => {
  it('fluxo completo: adicionar amigo, aceitar, ver perfil e convidar para jogo', async () => {
    const u1 = await guest('Alice');
    const u2 = await guest('Bob');

    // 1. Alice busca Bob pelo friendCode e envia solicitação
    const reqRes = await api('/friends/request', {
      token: u1.accessToken,
      body: { query: u2.user.friendCode },
    });
    expect(reqRes.status).toBe(201);
    expect(reqRes.json.status).toBe('pending');

    // 2. Bob lista amigos e vê a solicitação pendente
    const bFriends = await api('/friends', { token: u2.accessToken });
    expect(bFriends.json.friends).toHaveLength(0);
    expect(bFriends.json.incoming).toHaveLength(1);
    expect(bFriends.json.incoming[0].user.displayName).toBe('Alice');
    const requestId = bFriends.json.incoming[0].requestId;

    // 3. Bob aceita a solicitação
    const acceptRes = await api('/friends/respond', {
      token: u2.accessToken,
      body: { requestId, action: 'accept' },
    });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.json.status).toBe('accepted');

    // 4. Ambos agora são amigos
    const aFriendsNow = await api('/friends', { token: u1.accessToken });
    expect(aFriendsNow.json.friends).toHaveLength(1);
    expect(aFriendsNow.json.friends[0].displayName).toBe('Bob');

    // 5. Alice visualiza o perfil de Bob
    const bobProfile = await api(`/friends/${u2.user.id}/profile`, { token: u1.accessToken });
    expect(bobProfile.status).toBe(200);
    expect(bobProfile.json.user.displayName).toBe('Bob');
    expect(bobProfile.json.friendshipStatus).toBe('friends');
    expect(bobProfile.json.stats.totals).toBeDefined();

    // 6. Alice cria uma sala e convida Bob
    const roomRes = await api('/rooms', { token: u1.accessToken, body: { kind: 'online', mode: 'classic' } });
    const code = roomRes.json.code;

    const inviteRes = await api('/invites', {
      token: u1.accessToken,
      body: { friendId: u2.user.id, roomCode: code, gameMode: 'classic' },
    });
    expect(inviteRes.status).toBe(201);
    const inviteId = inviteRes.json.inviteId;

    // 7. Bob lista convites e aceita
    const bInvites = await api('/invites', { token: u2.accessToken });
    expect(bInvites.json).toHaveLength(1);
    expect(bInvites.json[0].roomCode).toBe(code);
    expect(bInvites.json[0].from.displayName).toBe('Alice');

    const respondInvite = await api(`/invites/${inviteId}/respond`, {
      token: u2.accessToken,
      body: { action: 'accept' },
    });
    expect(respondInvite.status).toBe(200);
    expect(respondInvite.json.roomCode).toBe(code);

    // 8. Tentar convidar terceiro usuário que não é amigo resulta em 403
    const stranger = await guest('Estranho');
    const badInvite = await api('/invites', {
      token: u1.accessToken,
      body: { friendId: stranger.user.id, roomCode: code, gameMode: 'classic' },
    });
    expect(badInvite.status).toBe(403);

    // 9. Alice desfaz a amizade com Bob
    const deleteFriend = await api(`/friends/${u2.user.id}`, { token: u1.accessToken, method: 'DELETE' });
    expect(deleteFriend.status).toBe(200);

    const aFriendsAfter = await api('/friends', { token: u1.accessToken });
    expect(aFriendsAfter.json.friends).toHaveLength(0);
  });
});
