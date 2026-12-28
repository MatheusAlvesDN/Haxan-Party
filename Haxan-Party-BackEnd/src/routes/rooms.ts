import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { fail } from '../lib/http';
import { currentUser, requireAuth } from '../auth/middleware';
import { verifyAccessToken } from '../auth/tokens';
import { z } from 'zod';
import { MIN_PLAYERS } from '../games/protocol';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // sem I/O para evitar confusão
const normalizeCode = (code: string) => code.toUpperCase().trim();
// online: 4 letras; local: 'L' + 11 caracteres (não precisa ser digitável)
const validCode = (code: string) => /^[A-Z]{4}$/.test(code) || /^L[A-Z0-9]{11}$/.test(code);

function randomCode() {
  const r = crypto.getRandomValues(new Uint8Array(4));
  return [...r].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

export const rooms = new Hono<AppEnv>();

const createSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('online'), mode: z.enum(['classic', 'impostor', 'whoami', 'whatdoyouknow', 'supertrunfo', 'playedwith']).optional() }),
  z.object({
    kind: z.literal('local'),
    mode: z.enum(['classic', 'impostor', 'whoami', 'whatdoyouknow', 'supertrunfo', 'playedwith']),
    players: z.array(z.string().trim().min(1).max(40)).min(2).max(20),
  }),
]);

/**
 * Cria uma sala e retorna o código.
 * - online: lobby multiplayer (cada aparelho é um jogador)
 * - local: passa-o-celular — um aparelho controla todos os jogadores; a lógica roda no servidor do mesmo jeito
 */
rooms.post('/', requireAuth, async (c) => {
  const user = currentUser(c);
  let raw: unknown = {};
  const text = await c.req.text();
  if (text.trim()) {
    try {
      raw = JSON.parse(text);
    } catch {
      fail(400, 'JSON inválido');
    }
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    fail(400, 'JSON inválido');
  }
  const parsed = createSchema.safeParse({ kind: 'online', ...(raw as object) });
  if (!parsed.success) fail(400, parsed.error.issues[0]?.message ?? 'Dados inválidos');
  const args = parsed.data;
  if (args.kind === 'local') {
    const lower = args.players.map((p) => p.toLowerCase());
    if (new Set(lower).size !== lower.length) fail(400, 'Há jogadores com nomes repetidos');
    if (args.players.length < MIN_PLAYERS[args.mode]) fail(400, `São necessários pelo menos ${MIN_PLAYERS[args.mode]} jogadores`);
  }
  for (let i = 0; i < 10; i++) {
    const code = args.kind === 'local' ? `L${crypto.randomUUID().replace(/-/g, '').slice(0, 11).toUpperCase()}` : randomCode();
    const stub = c.env.ROOMS.get(c.env.ROOMS.idFromName(code));
    const created = await stub.init({
      code,
      kind: args.kind,
      createdBy: user.id,
      createdByName: user.name,
      mode: args.mode,
      players: args.kind === 'local' ? args.players : undefined,
    });
    if (created) return c.json({ code }, 201);
  }
  fail(500, 'Não foi possível criar a sala, tente novamente');
});

rooms.get('/:code', async (c) => {
  const code = normalizeCode(c.req.param('code'));
  if (!validCode(code)) fail(404, 'Sala não encontrada');
  const info = await c.env.ROOMS.get(c.env.ROOMS.idFromName(code)).info();
  if (!info) fail(404, 'Sala não encontrada');
  return c.json(info);
});

/**
 * WebSocket da sala. Navegadores enviam o access token via Sec-WebSocket-Protocol
 * (`haxan-v1, bearer.<token>`) para não expor o JWT na URL; mantém fallback em ?token= para compatibilidade.
 */
rooms.get('/:code/ws', async (c) => {
  if (c.req.header('Upgrade') !== 'websocket') fail(400, 'Esperado WebSocket');
  const code = normalizeCode(c.req.param('code'));
  if (!validCode(code)) fail(404, 'Sala não encontrada');

  const rawProto = c.req.header('Sec-WebSocket-Protocol') ?? '';
  const protocols = rawProto.split(',').map((p) => p.trim()).filter(Boolean);
  const bearerProto = protocols.find((p) => p.startsWith('bearer.'));
  const token = bearerProto ? bearerProto.slice('bearer.'.length) : (c.req.query('token') ?? '');

  const user = await verifyAccessToken(c.env, token);
  if (!user) fail(401, 'Não autenticado');

  const headers = new Headers(c.req.raw.headers);
  headers.set('X-User-Id', user.id);
  headers.set('X-User-Name', encodeURIComponent(user.name).slice(0, 200));
  headers.set('X-Client-Id', (c.req.query('cid') ?? '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64));
  if (protocols.includes('haxan-v1')) {
    headers.set('X-WS-Protocol', 'haxan-v1');
  }
  const stub = c.env.ROOMS.get(c.env.ROOMS.idFromName(code));
  return stub.fetch(new Request(c.req.raw.url, { headers }));
});
