import { Hono } from 'hono';
import { createMiddleware } from 'hono/factory';
import { z } from 'zod';
import type { AppEnv, Env } from '../types';
import { GAME_IDS } from '../types';
import { body, fail, now, parseJson } from '../lib/http';
import { enforceRateLimit } from '../lib/rateLimit';
import { signAdminToken, verifyAdminToken } from '../auth/tokens';
import { timingSafeEqual } from '../auth/password';
import { themeOut, type ThemeRow } from './content';
import { ensureSuperTrunfoSchema } from '../lib/supertrunfoInit';
import { ALLOWED_FOLDERS, uploadToR2 } from './images';

const loginSchema = z.object({
  secret: z.string().min(1),
});

const createThemeSchema = z.object({
  id: z.string().trim().min(1).max(80).regex(/^[a-z0-9_-]+$/i, 'Use apenas letras, números, _ ou -').optional(),
  gameId: z.enum(GAME_IDS),
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(200).optional(),
  color: z.string().max(100).optional(),
  textColor: z.string().max(100).optional(),
  buttonColor: z.string().max(200).nullable().optional(),
  icon: z.string().max(50).optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(0).max(10000).optional(),
});

const updateThemeSchema = createThemeSchema.omit({ id: true, gameId: true }).partial();

const questionItemSchema = z.object({ content: z.string().trim().min(1).max(500) });
const personalityItemSchema = z.object({ name: z.string().trim().min(1).max(200) });
const scenarioItemSchema = z.object({
  honest: z.string().trim().min(1).max(200),
  impostorVariations: z.array(z.string().trim().min(1).max(200)).min(1).max(20),
});
const stAttributeItemSchema = z.object({
  key: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(60),
  unit: z.string().trim().max(20).optional().default(''),
  higherWins: z.boolean().optional().default(true),
});
const stCardItemSchema = z.object({
  name: z.string().trim().min(1).max(100),
  subtitle: z.string().trim().max(120).optional().default(''),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  isSuperTrunfo: z.boolean().optional().default(false),
  values: z.record(z.string(), z.number()),
});

const batchQuestionsSchema = z.object({ items: z.array(questionItemSchema).min(1).max(500) });
const batchPersonalitiesSchema = z.object({ items: z.array(personalityItemSchema).min(1).max(500) });
const batchScenariosSchema = z.object({ items: z.array(scenarioItemSchema).min(1).max(200) });
const batchStCardsSchema = z.object({ items: z.array(stCardItemSchema).min(1).max(200) });
const saveStAttributesSchema = z.object({ attributes: z.array(stAttributeItemSchema).min(1).max(10) });

const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header('Authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token || !(await verifyAdminToken(c.env, token))) {
    fail(401, 'Acesso administrativo não autorizado');
  }
  await next();
});

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40) || 'tema';
}

async function officialTheme(env: Env, themeId: string): Promise<ThemeRow> {
  const row = await env.DB.prepare('SELECT * FROM themes WHERE id = ? AND owner_id IS NULL')
    .bind(themeId)
    .first<ThemeRow>();
  if (!row) fail(404, 'Tema oficial não encontrado');
  return row;
}

function contentTable(gameId: string): 'questions' | 'impostor_scenarios' | 'whoami_personalities' | 'supertrunfo_cards' {
  if (gameId === 'impostor') return 'impostor_scenarios';
  if (gameId === 'whoami') return 'whoami_personalities';
  if (gameId === 'supertrunfo') return 'supertrunfo_cards';
  return 'questions';
}

async function listSuperTrunfoAttributes(env: Env, themeId: string) {
  const { results } = await env.DB.prepare(
    'SELECT id, key, name, unit, higher_wins, sort_order FROM supertrunfo_attributes WHERE theme_id = ? ORDER BY sort_order, id',
  )
    .bind(themeId)
    .all<{ id: number; key: string; name: string; unit: string; higher_wins: number; sort_order: number }>();
  return results.map((a) => ({
    id: a.id,
    key: a.key,
    name: a.name,
    unit: a.unit ?? '',
    higherWins: !!a.higher_wins,
    sortOrder: a.sort_order,
  }));
}

async function listThemeItems(env: Env, theme: ThemeRow) {
  switch (theme.game_id) {
    case 'impostor': {
      const { results } = await env.DB.prepare(
        'SELECT id, honest, impostor_variations FROM impostor_scenarios WHERE theme_id = ? ORDER BY id DESC',
      )
        .bind(theme.id)
        .all<{ id: number; honest: string; impostor_variations: string }>();
      return results.map((r) => ({
        id: r.id,
        honest: r.honest,
        impostorVariations: parseJson<string[]>(r.impostor_variations, []),
      }));
    }
    case 'whoami': {
      const { results } = await env.DB.prepare(
        'SELECT id, name FROM whoami_personalities WHERE theme_id = ? ORDER BY id DESC',
      )
        .bind(theme.id)
        .all<{ id: number; name: string }>();
      return results;
    }
    case 'supertrunfo': {
      const { results } = await env.DB.prepare(
        'SELECT id, name, subtitle, image_url, is_super_trunfo, values_json FROM supertrunfo_cards WHERE theme_id = ? ORDER BY id DESC',
      )
        .bind(theme.id)
        .all<{ id: number; name: string; subtitle: string; image_url?: string | null; is_super_trunfo: number; values_json: string }>();
      return results.map((r) => ({
        id: r.id,
        name: r.name,
        subtitle: r.subtitle ?? '',
        imageUrl: r.image_url ?? null,
        isSuperTrunfo: !!r.is_super_trunfo,
        values: parseJson<Record<string, number>>(r.values_json, {}),
      }));
    }
    default: {
      const { results } = await env.DB.prepare(
        'SELECT id, content FROM questions WHERE theme_id = ? ORDER BY id DESC',
      )
        .bind(theme.id)
        .all<{ id: number; content: string }>();
      return results;
    }
  }
}

export const admin = new Hono<AppEnv>();

/** Autentica o administrador com ADMIN_SECRET e emite um JWT admin. */
admin.post('/login', async (c) => {
  enforceRateLimit(c, 'admin:login', 10, 900);
  const { secret } = await body(c, loginSchema);
  if (!c.env.ADMIN_SECRET) {
    fail(500, 'ADMIN_SECRET não configurado no servidor');
  }
  if (!(await timingSafeEqual(secret, c.env.ADMIN_SECRET))) {
    fail(401, 'Senha administrativa inválida');
  }
  return c.json({ token: await signAdminToken(c.env) });
});

admin.use('*', requireAdmin);

admin.get('/me', (c) => c.json({ ok: true, role: 'admin' }));

/** Lista os jogos com total de temas oficiais. */
admin.get('/games', async (c) => {
  await ensureSuperTrunfoSchema(c.env);
  const { results } = await c.env.DB.prepare(
    `SELECT g.id, g.name, g.description, g.icon, g.sort_order,
            COUNT(t.id) AS themes_count
     FROM games g
     LEFT JOIN themes t ON t.game_id = g.id AND t.owner_id IS NULL
     GROUP BY g.id
     ORDER BY g.sort_order`,
  ).all();
  return c.json(results);
});

/** Lista todos os temas oficiais de um jogo (inclusive inativos) com contagem de itens. */
admin.get('/games/:gameId/themes', async (c) => {
  const gameId = c.req.param('gameId');
  if (!(GAME_IDS as readonly string[]).includes(gameId)) {
    fail(400, 'Jogo inválido');
  }
  if (gameId === 'supertrunfo') {
    await ensureSuperTrunfoSchema(c.env);
  }
  const table = contentTable(gameId);
  const { results } = await c.env.DB.prepare(
    `SELECT t.*, (SELECT COUNT(*) FROM ${table} i WHERE i.theme_id = t.id) AS items_count
     FROM themes t
     WHERE t.game_id = ?1 AND t.owner_id IS NULL
     ORDER BY t.sort_order, t.created_at`,
  )
    .bind(gameId)
    .all<ThemeRow & { items_count: number; sort_order: number }>();

  return c.json(
    results.map((r) => ({
      ...themeOut(r),
      sort_order: r.sort_order,
      items_count: r.items_count,
    })),
  );
});

/** Cria um novo tema oficial. */
admin.post('/themes', async (c) => {
  await ensureSuperTrunfoSchema(c.env);
  const t = await body(c, createThemeSchema);
  const slug = slugify(t.name);
  const origId = t.id || `${slug}_${crypto.randomUUID().slice(0, 6)}`;
  const id = t.id?.startsWith(`${t.gameId}_`) ? t.id : `${t.gameId}_${origId}`;

  const existing = await c.env.DB.prepare('SELECT id FROM themes WHERE id = ?').bind(id).first();
  if (existing) fail(409, `Já existe um tema com o id '${id}'`);

  await c.env.DB.prepare(
    `INSERT INTO themes (id, original_theme_id, game_id, owner_id, name, description, color, text_color, button_color, icon, image_url, is_active, sort_order)
     VALUES (?1, ?2, ?3, NULL, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12)`,
  )
    .bind(
      id,
      origId,
      t.gameId,
      t.name,
      t.description ?? '',
      t.color ?? 'bg-slate-200',
      t.textColor ?? 'text-slate-900',
      t.buttonColor ?? null,
      t.icon ?? 'Star',
      t.imageUrl ?? null,
      t.isActive === false ? 0 : 1,
      t.sortOrder ?? 0,
    )
    .run();

  const created = await officialTheme(c.env, id);
  return c.json({ ...themeOut(created), items_count: 0 }, 201);
});

/** Atualiza um tema oficial. */
admin.put('/themes/:themeId', async (c) => {
  await ensureSuperTrunfoSchema(c.env);
  const existing = await officialTheme(c.env, c.req.param('themeId'));
  const t = await body(c, updateThemeSchema);

  await c.env.DB.prepare(
    `UPDATE themes
     SET name = ?1, description = ?2, color = ?3, text_color = ?4, button_color = ?5,
         icon = ?6, image_url = ?7, is_active = ?8, sort_order = ?9, updated_at = ?10
     WHERE id = ?11 AND owner_id IS NULL`,
  )
    .bind(
      t.name ?? existing.name,
      t.description === undefined ? existing.description : t.description,
      t.color ?? existing.color,
      t.textColor ?? existing.text_color,
      t.buttonColor === undefined ? existing.button_color : t.buttonColor,
      t.icon ?? existing.icon,
      t.imageUrl === undefined ? (existing.image_url ?? null) : t.imageUrl,
      t.isActive === undefined ? existing.is_active : t.isActive ? 1 : 0,
      t.sortOrder ?? (existing as ThemeRow & { sort_order?: number }).sort_order ?? 0,
      now(),
      existing.id,
    )
    .run();

  const updated = await officialTheme(c.env, existing.id);
  return c.json(themeOut(updated));
});

/** Exclui um tema oficial (e seus itens via CASCADE). */
admin.delete('/themes/:themeId', async (c) => {
  const existing = await officialTheme(c.env, c.req.param('themeId'));
  await c.env.DB.prepare('DELETE FROM themes WHERE id = ? AND owner_id IS NULL').bind(existing.id).run();
  return c.json({ ok: true });
});

/** Lista os itens/opções de um tema oficial. */
admin.get('/themes/:themeId/items', async (c) => {
  const theme = await officialTheme(c.env, c.req.param('themeId'));
  const items = await listThemeItems(c.env, theme);
  const attributes = theme.game_id === 'supertrunfo' ? await listSuperTrunfoAttributes(c.env, theme.id) : undefined;
  return c.json({ theme: themeOut(theme), items, ...(attributes && { attributes }) });
});

/** Salva/substitui os atributos de um tema oficial de Super Trunfo. */
admin.put('/themes/:themeId/attributes', async (c) => {
  const theme = await officialTheme(c.env, c.req.param('themeId'));
  if (theme.game_id !== 'supertrunfo') fail(400, 'Este tema não é de Super Trunfo');
  const { attributes } = await body(c, saveStAttributesSchema);

  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM supertrunfo_attributes WHERE theme_id = ?').bind(theme.id),
    c.env.DB.prepare(
      `INSERT INTO supertrunfo_attributes (theme_id, key, name, unit, higher_wins, sort_order)
       SELECT ?1, json_extract(value, '$.key'), json_extract(value, '$.name'),
              COALESCE(json_extract(value, '$.unit'), ''),
              CASE WHEN json_extract(value, '$.higherWins') = 0 THEN 0 ELSE 1 END,
              CAST(key AS INTEGER)
       FROM json_each(?2) ORDER BY key`,
    ).bind(theme.id, JSON.stringify(attributes)),
  ]);

  return c.json({ attributes: await listSuperTrunfoAttributes(c.env, theme.id) });
});

/** Adiciona 1 ou vários itens em lote a um tema oficial. */
admin.post('/themes/:themeId/items', async (c) => {
  const theme = await officialTheme(c.env, c.req.param('themeId'));

  if (theme.game_id === 'impostor') {
    const { items } = await body(c, batchScenariosSchema);
    await c.env.DB.prepare(
      `INSERT INTO impostor_scenarios (theme_id, honest, impostor_variations)
       SELECT ?1, json_extract(value, '$.honest'), json_extract(value, '$.impostorVariations')
       FROM json_each(?2) ORDER BY key`,
    )
      .bind(theme.id, JSON.stringify(items))
      .run();
  } else if (theme.game_id === 'whoami') {
    const { items } = await body(c, batchPersonalitiesSchema);
    await c.env.DB.prepare(
      `INSERT INTO whoami_personalities (theme_id, name)
       SELECT ?1, json_extract(value, '$.name')
       FROM json_each(?2) ORDER BY key`,
    )
      .bind(theme.id, JSON.stringify(items))
      .run();
  } else if (theme.game_id === 'supertrunfo') {
    const { items } = await body(c, batchStCardsSchema);
    await c.env.DB.prepare(
      `INSERT INTO supertrunfo_cards (theme_id, name, subtitle, image_url, is_super_trunfo, values_json)
       SELECT ?1, json_extract(value, '$.name'), COALESCE(json_extract(value, '$.subtitle'), ''),
              json_extract(value, '$.imageUrl'),
              CASE WHEN json_extract(value, '$.isSuperTrunfo') = 1 THEN 1 ELSE 0 END,
              COALESCE(json_extract(value, '$.values'), '{}')
       FROM json_each(?2) ORDER BY key`,
    )
      .bind(theme.id, JSON.stringify(items))
      .run();
  } else {
    const { items } = await body(c, batchQuestionsSchema);
    await c.env.DB.prepare(
      `INSERT INTO questions (theme_id, content)
       SELECT ?1, json_extract(value, '$.content')
       FROM json_each(?2) ORDER BY key`,
    )
      .bind(theme.id, JSON.stringify(items))
      .run();
  }

  return c.json({ items: await listThemeItems(c.env, theme) }, 201);
});

/** Edita um item específico de um tema oficial. */
admin.put('/themes/:themeId/items/:itemId', async (c) => {
  const theme = await officialTheme(c.env, c.req.param('themeId'));
  const itemId = Number(c.req.param('itemId'));
  if (!Number.isInteger(itemId) || itemId <= 0) fail(400, 'ID de item inválido');

  if (theme.game_id === 'impostor') {
    const data = await body(c, scenarioItemSchema);
    const res = await c.env.DB.prepare(
      'UPDATE impostor_scenarios SET honest = ?1, impostor_variations = ?2 WHERE id = ?3 AND theme_id = ?4',
    )
      .bind(data.honest, JSON.stringify(data.impostorVariations), itemId, theme.id)
      .run();
    if (!res.meta.changes) fail(404, 'Cenário não encontrado');
    return c.json({ id: itemId, honest: data.honest, impostorVariations: data.impostorVariations });
  }

  if (theme.game_id === 'whoami') {
    const data = await body(c, personalityItemSchema);
    const res = await c.env.DB.prepare('UPDATE whoami_personalities SET name = ?1 WHERE id = ?2 AND theme_id = ?3')
      .bind(data.name, itemId, theme.id)
      .run();
    if (!res.meta.changes) fail(404, 'Personalidade não encontrada');
    return c.json({ id: itemId, name: data.name });
  }

  if (theme.game_id === 'supertrunfo') {
    const data = await body(c, stCardItemSchema);
    const res = await c.env.DB.prepare(
      'UPDATE supertrunfo_cards SET name = ?1, subtitle = ?2, image_url = ?3, is_super_trunfo = ?4, values_json = ?5 WHERE id = ?6 AND theme_id = ?7',
    )
      .bind(
        data.name,
        data.subtitle ?? '',
        data.imageUrl ?? null,
        data.isSuperTrunfo ? 1 : 0,
        JSON.stringify(data.values ?? {}),
        itemId,
        theme.id,
      )
      .run();
    if (!res.meta.changes) fail(404, 'Carta não encontrada');
    return c.json({
      id: itemId,
      name: data.name,
      subtitle: data.subtitle ?? '',
      imageUrl: data.imageUrl ?? null,
      isSuperTrunfo: !!data.isSuperTrunfo,
      values: data.values ?? {},
    });
  }

  const data = await body(c, questionItemSchema);
  const res = await c.env.DB.prepare('UPDATE questions SET content = ?1 WHERE id = ?2 AND theme_id = ?3')
    .bind(data.content, itemId, theme.id)
    .run();
  if (!res.meta.changes) fail(404, 'Pergunta não encontrada');
  return c.json({ id: itemId, content: data.content });
});

/** Exclui um item específico de um tema oficial. */
admin.delete('/themes/:themeId/items/:itemId', async (c) => {
  const theme = await officialTheme(c.env, c.req.param('themeId'));
  const itemId = Number(c.req.param('itemId'));
  if (!Number.isInteger(itemId) || itemId <= 0) fail(400, 'ID de item inválido');

  const table = contentTable(theme.game_id);
  const res = await c.env.DB.prepare(`DELETE FROM ${table} WHERE id = ?1 AND theme_id = ?2`)
    .bind(itemId, theme.id)
    .run();
  if (!res.meta.changes) fail(404, 'Item não encontrado');
  return c.json({ ok: true });
});

/** Upload de imagem pelo Painel Admin para o bucket R2 (haxan-party-images). */
admin.post('/images/upload', async (c) => {
  const form = await c.req.formData().catch(() => null);
  if (!form) fail(400, 'Envie um formulário multipart/form-data');

  const file = form.get('file');
  const folder = form.get('folder');
  if (!(file instanceof File)) {
    fail(400, 'Arquivo de imagem ausente (campo "file")');
  }

  const uploaded = await uploadToR2(c.env, file, typeof folder === 'string' ? folder : 'general');
  return c.json(uploaded, 201);
});

/** Lista imagens armazenadas no bucket R2. */
admin.get('/images', async (c) => {
  if (!c.env.IMAGES) fail(500, 'Bucket R2 IMAGES não configurado');
  const prefix = c.req.query('prefix') || undefined;
  const listed = await c.env.IMAGES.list({ prefix, limit: 300 });
  const items = listed.objects
    .map((obj) => ({
      key: obj.key,
      url: `/api/v1/images/${obj.key}`,
      size: obj.size,
      uploaded: obj.uploaded.toISOString(),
    }))
    .sort((a, b) => b.uploaded.localeCompare(a.uploaded));
  return c.json({ items });
});

/** Exclui uma imagem do bucket R2 pela key. */
admin.delete('/images', async (c) => {
  if (!c.env.IMAGES) fail(500, 'Bucket R2 IMAGES não configurado');
  const key = c.req.query('key');
  if (!key) fail(400, 'Informe a key da imagem');
  const [folder, ...rest] = key.split('/');
  if (!ALLOWED_FOLDERS.has(folder) || rest.length !== 1 || !rest[0] || rest[0].includes('..')) {
    fail(400, 'Key de imagem inválida');
  }
  await c.env.IMAGES.delete(key);
  return c.json({ ok: true });
});

