import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { body, fail, now, parseJson } from '../lib/http';
import { currentUser, requireAuth } from '../auth/middleware';
import { getUser, userOut, type UserRow } from './auth';
import { deleteR2ByUrls } from './images';

export const me = new Hono<AppEnv>();
me.use('*', requireAuth);

// ---------- Perfil ----------
me.get('/', async (c) => {
  const user = await getUser(c.env, currentUser(c).id);
  if (!user) fail(401, 'Usuário não existe mais');
  return c.json(userOut(user));
});

me.patch('/', async (c) => {
  const data = await body(
    c,
    z.object({ displayName: z.string().trim().min(1).max(40).optional(), avatar: z.string().max(200).nullable().optional() }),
  );
  const u = currentUser(c);
  const user = await c.env.DB.prepare(
    `UPDATE users SET display_name = COALESCE(?1, display_name),
       avatar = CASE WHEN ?2 THEN ?3 ELSE avatar END, updated_at = ?4
     WHERE id = ?5 RETURNING *`,
  )
    .bind(data.displayName ?? null, data.avatar !== undefined ? 1 : 0, data.avatar ?? null, now(), u.id)
    .first<UserRow>();
  return c.json(userOut(user!));
});

/** Exclui a conta e todos os dados (temas, jogadores, configurações). */
me.delete('/', async (c) => {
  const uid = currentUser(c).id;
  const [user, themesRes, cardsRes] = await Promise.all([
    getUser(c.env, uid),
    c.env.DB.prepare('SELECT image_url FROM themes WHERE owner_id = ? AND image_url IS NOT NULL').bind(uid).all<{ image_url: string }>(),
    c.env.DB.prepare(
      'SELECT c.image_url FROM supertrunfo_cards c JOIN themes t ON t.id = c.theme_id WHERE t.owner_id = ? AND c.image_url IS NOT NULL',
    )
      .bind(uid)
      .all<{ image_url: string }>()
      .catch(() => ({ results: [] as { image_url: string }[] })),
  ]);
  await c.env.DB.prepare('DELETE FROM users WHERE id = ?').bind(uid).run();
  await deleteR2ByUrls(c.env, [
    user?.avatar,
    ...themesRes.results.map((r) => r.image_url),
    ...cardsRes.results.map((r) => r.image_url),
  ]);
  return c.json({ ok: true });
});

// ---------- Configurações ----------
me.get('/settings', async (c) => {
  const row = await c.env.DB.prepare('SELECT audio_muted, prefs FROM user_settings WHERE user_id = ?')
    .bind(currentUser(c).id)
    .first<{ audio_muted: number; prefs: string }>();
  return c.json({ audioMuted: !!row?.audio_muted, prefs: parseJson(row?.prefs, {}) });
});

me.put('/settings', async (c) => {
  const data = await body(c, z.object({ audioMuted: z.boolean().optional(), prefs: z.record(z.string(), z.unknown()).optional() }));
  const prefs = data.prefs ? JSON.stringify(data.prefs) : null;
  if (prefs && prefs.length > 10_000) fail(400, 'prefs muito grande');
  await c.env.DB.prepare(
    `INSERT INTO user_settings (user_id, audio_muted, prefs, updated_at) VALUES (?1, COALESCE(?2, 0), COALESCE(?3, '{}'), ?4)
     ON CONFLICT(user_id) DO UPDATE SET audio_muted = COALESCE(?2, audio_muted), prefs = COALESCE(?3, prefs), updated_at = ?4`,
  )
    .bind(currentUser(c).id, data.audioMuted === undefined ? null : data.audioMuted ? 1 : 0, prefs, now())
    .run();
  return c.json({ ok: true });
});

// ---------- Jogadores salvos (substitui ito_saved_players + ito_player_avatars) ----------
const playerSchema = z.object({ name: z.string().trim().min(1).max(40), avatar: z.string().max(200).nullable().optional() });

me.get('/players', async (c) => {
  const { results } = await c.env.DB.prepare(
    'SELECT name, avatar FROM saved_players WHERE user_id = ? ORDER BY last_used_at DESC, name',
  )
    .bind(currentUser(c).id)
    .all<{ name: string; avatar: string | null }>();
  return c.json(results);
});

/** Upsert de um ou mais jogadores (não apaga os demais). */
me.post('/players', async (c) => {
  const list = await body(c, z.union([playerSchema, z.array(playerSchema).max(200)]));
  const players = Array.isArray(list) ? list : [list];
  const uid = currentUser(c).id;
  const t = now();
  if (players.length) {
    await c.env.DB.prepare(
      `INSERT INTO saved_players (user_id, name, avatar, last_used_at)
       SELECT ?1, json_extract(value, '$.name'), json_extract(value, '$.avatar'), ?3 FROM json_each(?2) WHERE true
       ON CONFLICT(user_id, name) DO UPDATE SET avatar = COALESCE(excluded.avatar, avatar), last_used_at = excluded.last_used_at`,
    )
      .bind(uid, JSON.stringify(players), t)
      .run();
  }
  return c.json({ ok: true });
});

me.delete('/players/:name', async (c) => {
  await c.env.DB.prepare('DELETE FROM saved_players WHERE user_id = ? AND name = ?')
    .bind(currentUser(c).id, c.req.param('name'))
    .run();
  return c.json({ ok: true });
});
