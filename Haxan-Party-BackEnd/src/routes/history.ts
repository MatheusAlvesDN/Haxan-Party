import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, Env } from '../types';
import { GAME_IDS } from '../types';
import { parseJson } from '../lib/http';
import { getUserGameStats } from '../lib/stats';
import { currentUser, requireAuth } from '../auth/middleware';

export const matchSchema = z.object({
  gameMode: z.enum(GAME_IDS),
  roomCode: z.string().max(8).nullable().optional(),
  themeIds: z.array(z.string().max(80)).max(50).default([]),
  config: z.record(z.string(), z.unknown()).default({}),
  result: z.record(z.string(), z.unknown()).default({}),
  startedAt: z.number().int().positive().nullable().optional(), // unix seconds
  players: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(40),
        userId: z.string().max(64).nullable().optional(),
        isMe: z.boolean().optional(), // partida local: marca qual jogador é o dono da conta
        score: z.number().int().nullable().optional(),
        won: z.boolean().nullable().optional(),
      }),
    )
    .min(1)
    .max(50),
});
export type MatchInput = z.infer<typeof matchSchema>;

/** Grava uma partida (usado pela rota REST e pelo RoomDO). */
export async function saveMatch(env: Env, hostUserId: string | null, m: MatchInput): Promise<string> {
  const id = crypto.randomUUID();
  const config = JSON.stringify(m.config);
  const result = JSON.stringify(m.result);
  if (config.length + result.length > 50_000) throw new Error('Partida muito grande');
  const seen = new Set<string>();
  const players = m.players.filter((p) => !seen.has(p.name) && seen.add(p.name));
  await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO matches (id, game_mode, host_user_id, room_code, theme_ids, config, result, started_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(id, m.gameMode, hostUserId, m.roomCode ?? null, JSON.stringify(m.themeIds), config, result, m.startedAt ?? null),
    env.DB.prepare(
      `INSERT INTO match_players (match_id, user_id, player_name, score, won)
       SELECT ?1, (SELECT id FROM users WHERE id = json_extract(value, '$.userId')),
              json_extract(value, '$.name'), json_extract(value, '$.score'), json_extract(value, '$.won')
       FROM json_each(?2)`,
    ).bind(
      id,
      JSON.stringify(
        players.map((p) => ({
          name: p.name,
          userId: p.isMe ? hostUserId : (p.userId ?? null),
          score: p.score ?? null,
          won: p.won == null ? null : p.won ? 1 : 0,
        })),
      ),
    ),
  ]);
  return id;
}

export const history = new Hono<AppEnv>();

/** GET /me/matches?limit=&before= — partidas que o usuário hospedou ou participou. */
history.get('/me/matches', requireAuth, async (c) => {
  const uid = currentUser(c).id;
  const limit = Math.max(1, Math.min(Number(c.req.query('limit')) || 20, 100));
  const before = Number(c.req.query('before')) || 2 ** 31;
  const { results } = await c.env.DB.prepare(
    `SELECT m.*, (SELECT json_group_array(json_object('name', p.player_name, 'userId', p.user_id, 'score', p.score, 'won', p.won))
                  FROM match_players p WHERE p.match_id = m.id) AS players
     FROM matches m
     WHERE (m.host_user_id = ?1 OR EXISTS (SELECT 1 FROM match_players p WHERE p.match_id = m.id AND p.user_id = ?1))
       AND m.ended_at < ?2
     ORDER BY m.ended_at DESC LIMIT ?3`,
  )
    .bind(uid, before, limit)
    .all<Record<string, string | number | null>>();
  return c.json(
    results.map((m) => ({
      id: m.id,
      gameMode: m.game_mode,
      roomCode: m.room_code,
      themeIds: parseJson(m.theme_ids as string, []),
      config: parseJson(m.config as string, {}),
      result: parseJson(m.result as string, {}),
      startedAt: m.started_at,
      endedAt: m.ended_at,
      isHost: m.host_user_id === uid,
      players: parseJson<{ won: number | null }[]>(m.players as string, []).map((p) => ({
        ...p,
        won: p.won == null ? null : !!p.won,
      })),
    })),
  );
});

/** GET /me/stats — agregados por modo de jogo. */
history.get('/me/stats', requireAuth, async (c) => {
  return c.json(await getUserGameStats(c.env, currentUser(c).id));
});
