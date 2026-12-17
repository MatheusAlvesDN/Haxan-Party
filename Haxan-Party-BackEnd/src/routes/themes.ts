// Temas customizados do usuário (substitui ito_custom_*, whoami_custom_themes, etc. do localStorage).
import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, Env } from '../types';
import { body, fail, now } from '../lib/http';
import { currentUser, requireAuth } from '../auth/middleware';
import { loadThemeContent, themeOut, type ThemeRow } from './content';
import { deleteR2ByUrls } from './images';

const MAX_THEMES_PER_USER = 200;

const scenarioSchema = z.object({
  honest: z.string().trim().min(1).max(200),
  impostorVariations: z.array(z.string().trim().min(1).max(200)).min(1).max(20),
});

const stAttributeSchema = z.object({
  key: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(60),
  unit: z.string().trim().max(20).optional().default(''),
  higherWins: z.boolean().optional().default(true),
});

const stCardSchema = z.object({
  name: z.string().trim().min(1).max(100),
  subtitle: z.string().trim().max(120).optional().default(''),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  isSuperTrunfo: z.boolean().optional().default(false),
  values: z.record(z.string(), z.number()),
});

const themeSchema = z.object({
  gameId: z.enum(['classic', 'impostor', 'whoami', 'whatdoyouknow', 'translator', 'supertrunfo']),
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(200).optional(),
  color: z.string().max(100).optional(),
  textColor: z.string().max(100).optional(),
  buttonColor: z.string().max(200).nullable().optional(),
  icon: z.string().max(50).optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  questions: z.array(z.string().trim().min(1).max(500)).max(500).optional(),
  scenarios: z.array(scenarioSchema).max(200).optional(),
  personalities: z.array(z.string().trim().min(1).max(200)).max(1000).optional(),
  attributes: z.array(stAttributeSchema).max(10).optional(),
  cards: z.array(stCardSchema).max(200).optional(),
});
type ThemeInput = z.infer<typeof themeSchema>;

/** Statements que substituem o conteúdo de um tema conforme o tipo de jogo. */
function contentStatements(env: Env, themeId: string, t: ThemeInput): D1PreparedStatement[] {
  const db = env.DB;
  const stmts: D1PreparedStatement[] = [
    db.prepare('DELETE FROM questions WHERE theme_id = ?').bind(themeId),
    db.prepare('DELETE FROM impostor_scenarios WHERE theme_id = ?').bind(themeId),
    db.prepare('DELETE FROM whoami_personalities WHERE theme_id = ?').bind(themeId),
    db.prepare('DELETE FROM supertrunfo_attributes WHERE theme_id = ?').bind(themeId),
    db.prepare('DELETE FROM supertrunfo_cards WHERE theme_id = ?').bind(themeId),
  ];
  // Um statement por tipo (json_each), para não estourar o limite de queries por invocação do D1.
  if (t.questions?.length)
    stmts.push(
      db
        .prepare('INSERT INTO questions (theme_id, content) SELECT ?1, value FROM json_each(?2) ORDER BY key')
        .bind(themeId, JSON.stringify(t.questions)),
    );
  if (t.scenarios?.length)
    stmts.push(
      db
        .prepare(
          `INSERT INTO impostor_scenarios (theme_id, honest, impostor_variations)
           SELECT ?1, json_extract(value, '$.honest'), json_extract(value, '$.impostorVariations') FROM json_each(?2) ORDER BY key`,
        )
        .bind(themeId, JSON.stringify(t.scenarios)),
    );
  if (t.personalities?.length)
    stmts.push(
      db
        .prepare('INSERT INTO whoami_personalities (theme_id, name) SELECT ?1, value FROM json_each(?2) ORDER BY key')
        .bind(themeId, JSON.stringify(t.personalities)),
    );
  if (t.attributes?.length)
    stmts.push(
      db
        .prepare(
          `INSERT INTO supertrunfo_attributes (theme_id, key, name, unit, higher_wins, sort_order)
           SELECT ?1, json_extract(value, '$.key'), json_extract(value, '$.name'),
                  COALESCE(json_extract(value, '$.unit'), ''),
                  CASE WHEN json_extract(value, '$.higherWins') = 0 THEN 0 ELSE 1 END,
                  CAST(key AS INTEGER)
           FROM json_each(?2) ORDER BY key`,
        )
        .bind(themeId, JSON.stringify(t.attributes)),
    );
  if (t.cards?.length)
    stmts.push(
      db
        .prepare(
          `INSERT INTO supertrunfo_cards (theme_id, name, subtitle, image_url, is_super_trunfo, values_json)
           SELECT ?1, json_extract(value, '$.name'), COALESCE(json_extract(value, '$.subtitle'), ''),
                  json_extract(value, '$.imageUrl'),
                  CASE WHEN json_extract(value, '$.isSuperTrunfo') = 1 THEN 1 ELSE 0 END,
                  COALESCE(json_extract(value, '$.values'), '{}')
           FROM json_each(?2) ORDER BY key`,
        )
        .bind(themeId, JSON.stringify(t.cards)),
    );
  return stmts;
}

async function themeWithContent(env: Env, row: ThemeRow) {
  return { ...themeOut(row), ...(await loadThemeContent(env, row)) };
}

async function ownTheme(env: Env, userId: string, id: string) {
  const row = await env.DB.prepare('SELECT * FROM themes WHERE id = ? AND owner_id = ?').bind(id, userId).first<ThemeRow>();
  if (!row) fail(404, 'Tema não encontrado');
  return row;
}

export const themes = new Hono<AppEnv>();
themes.use('*', requireAuth);

/** Lista os temas do usuário (com conteúdo). ?game=<gameId> filtra por jogo. */
themes.get('/', async (c) => {
  const game = c.req.query('game');
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM themes WHERE owner_id = ?1 AND (?2 IS NULL OR game_id = ?2) ORDER BY created_at`,
  )
    .bind(currentUser(c).id, game ?? null)
    .all<ThemeRow>();
  return c.json(await Promise.all(results.map((r) => themeWithContent(c.env, r))));
});

themes.get('/:id', async (c) => c.json(await themeWithContent(c.env, await ownTheme(c.env, currentUser(c).id, c.req.param('id')))));

themes.post('/', async (c) => {
  const t = await body(c, themeSchema);
  const uid = currentUser(c).id;
  const count = await c.env.DB.prepare('SELECT count(*) AS n FROM themes WHERE owner_id = ?').bind(uid).first<{ n: number }>();
  if ((count?.n ?? 0) >= MAX_THEMES_PER_USER) fail(400, `Limite de ${MAX_THEMES_PER_USER} temas atingido`);

  const id = `custom_${crypto.randomUUID()}`;
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO themes (id, original_theme_id, game_id, owner_id, name, description, color, text_color, button_color, icon, image_url)
       VALUES (?1, ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`,
    ).bind(
      id,
      t.gameId,
      uid,
      t.name,
      t.description ?? '',
      t.color ?? 'bg-slate-200',
      t.textColor ?? 'text-slate-900',
      t.buttonColor ?? null,
      t.icon ?? 'Star',
      t.imageUrl ?? null,
    ),
    ...contentStatements(c.env, id, t),
  ]);
  return c.json(await themeWithContent(c.env, await ownTheme(c.env, uid, id)), 201);
});

themes.put('/:id', async (c) => {
  const t = await body(c, themeSchema);
  const uid = currentUser(c).id;
  const existing = await ownTheme(c.env, uid, c.req.param('id'));
  if (existing.game_id !== t.gameId) fail(400, 'Não é possível mudar o jogo de um tema');
  await c.env.DB.batch([
    c.env.DB.prepare(
      `UPDATE themes SET name = ?, description = ?, color = ?, text_color = ?, button_color = ?, icon = ?, image_url = ?, updated_at = ?
       WHERE id = ? AND owner_id = ?`,
    ).bind(
      t.name,
      t.description === undefined ? existing.description : t.description,
      t.color ?? existing.color,
      t.textColor ?? existing.text_color,
      t.buttonColor === undefined ? existing.button_color : t.buttonColor,
      t.icon ?? existing.icon,
      t.imageUrl === undefined ? (existing.image_url ?? null) : t.imageUrl,
      now(),
      existing.id,
      uid,
    ),
    ...contentStatements(c.env, existing.id, t),
  ]);
  return c.json(await themeWithContent(c.env, await ownTheme(c.env, uid, existing.id)));
});

themes.delete('/:id', async (c) => {
  const uid = currentUser(c).id;
  const existing = await ownTheme(c.env, uid, c.req.param('id'));
  const cardsRes =
    existing.game_id === 'supertrunfo'
      ? await c.env.DB.prepare('SELECT image_url FROM supertrunfo_cards WHERE theme_id = ? AND image_url IS NOT NULL')
          .bind(existing.id)
          .all<{ image_url: string }>()
          .catch(() => ({ results: [] as { image_url: string }[] }))
      : { results: [] as { image_url: string }[] };
  await c.env.DB.prepare('DELETE FROM themes WHERE id = ? AND owner_id = ?').bind(existing.id, uid).run();
  await deleteR2ByUrls(c.env, [existing.image_url, ...cardsRes.results.map((r) => r.image_url)]);
  return c.json({ ok: true });
});
