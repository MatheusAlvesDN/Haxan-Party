import { Hono } from 'hono';
import { createMiddleware } from 'hono/factory';
import { z } from 'zod';
import type { AppEnv, Env } from '../types';
import { body, fail, now } from '../lib/http';
import { verifyAdminToken } from '../auth/tokens';
import { uploadToR2 } from './images';

type PhotoCategory = 'if' | 'current';

interface PersonRow {
  id: string;
  name: string;
  nickname: string;
  course: string;
  grad_year: number | null;
  description: string;
  studied_at_if: number;
  is_active: number;
  created_at: number;
  updated_at: number;
}

interface PhotoRow {
  id: string;
  person_id: string;
  category: PhotoCategory;
  photo_key: string;
  photo_url: string;
  sort_order: number;
  created_at: number;
}

interface ScoreRow {
  id: string;
  player_name: string;
  score: number;
  correct_count: number;
  total_rounds: number;
  created_at: number;
}

let schemaEnsured = false;

async function ensureWhoAmIIfSchema(env: Env): Promise<void> {
  if (schemaEnsured) return;
  await env.DB.batch([
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS whoami_if_people (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        nickname TEXT NOT NULL DEFAULT '',
        course TEXT NOT NULL DEFAULT '',
        grad_year INTEGER,
        description TEXT NOT NULL DEFAULT '',
        studied_at_if INTEGER NOT NULL DEFAULT 1,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL DEFAULT (unixepoch()),
        updated_at INTEGER NOT NULL DEFAULT (unixepoch())
      )`,
    ),
    env.DB.prepare(
      `CREATE INDEX IF NOT EXISTS idx_whoami_if_people_active ON whoami_if_people(is_active, created_at DESC)`,
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS whoami_if_photos (
        id TEXT PRIMARY KEY,
        person_id TEXT NOT NULL REFERENCES whoami_if_people(id) ON DELETE CASCADE,
        category TEXT NOT NULL CHECK (category IN ('if', 'current')),
        photo_key TEXT NOT NULL,
        photo_url TEXT NOT NULL,
        sort_order INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL DEFAULT (unixepoch())
      )`,
    ),
    env.DB.prepare(
      `CREATE INDEX IF NOT EXISTS idx_whoami_if_photos_person ON whoami_if_photos(person_id, category, sort_order)`,
    ),
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS whoami_if_scores (
        id TEXT PRIMARY KEY,
        player_name TEXT NOT NULL,
        score INTEGER NOT NULL DEFAULT 0,
        correct_count INTEGER NOT NULL DEFAULT 0,
        total_rounds INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL DEFAULT (unixepoch())
      )`,
    ),
    env.DB.prepare(
      `CREATE INDEX IF NOT EXISTS idx_whoami_if_scores_rank ON whoami_if_scores(score DESC, created_at ASC)`,
    ),
  ]);
  const cols = await env.DB.prepare(`PRAGMA table_info(whoami_if_people)`).all<{ name: string }>();
  if (!cols.results.some((c) => c.name === 'studied_at_if')) {
    await env.DB.prepare(
      `ALTER TABLE whoami_if_people ADD COLUMN studied_at_if INTEGER NOT NULL DEFAULT 1`,
    ).run();
  }
  if (!cols.results.some((c) => c.name === 'description')) {
    await env.DB.prepare(
      `ALTER TABLE whoami_if_people ADD COLUMN description TEXT NOT NULL DEFAULT ''`,
    ).run();
  }
  if (cols.results.some((c) => c.name === 'campus')) {
    await env.DB.prepare(`ALTER TABLE whoami_if_people DROP COLUMN campus`).run();
  }
  schemaEnsured = true;
}

const requireAdmin = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header('Authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token || !(await verifyAdminToken(c.env, token))) {
    fail(401, 'Acesso administrativo não autorizado');
  }
  await next();
});

const photoInputSchema = z.object({
  key: z.string().trim().min(1).max(300),
  url: z.string().trim().min(1).max(500),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

const personJsonSchema = z.object({
  name: z.string().trim().min(1).max(120),
  nickname: z.string().trim().max(80).optional().default(''),
  course: z.string().trim().max(100).optional().default(''),
  gradYear: z.number().int().min(1900).max(2100).nullable().optional(),
  description: z.string().trim().max(500).optional().default(''),
  studiedAtIf: z.boolean().optional().default(true),
  isActive: z.boolean().optional().default(true),
  ifPhotos: z.array(photoInputSchema).max(20).optional().default([]),
  currentPhotos: z.array(photoInputSchema).max(20).optional().default([]),
});

const personUpdateSchema = personJsonSchema
  .omit({ ifPhotos: true, currentPhotos: true })
  .partial();

const addPhotosJsonSchema = z.object({
  category: z.enum(['if', 'current']),
  photos: z.array(photoInputSchema).min(1).max(20),
});

const scoreSchema = z.object({
  playerName: z.string().trim().min(1).max(40),
  score: z.number().int().min(0).max(1_000_000),
  correctCount: z.number().int().min(0).max(10_000).optional().default(0),
  totalRounds: z.number().int().min(0).max(10_000).optional().default(0),
});

function photoOut(p: PhotoRow) {
  return {
    id: p.id,
    category: p.category,
    key: p.photo_key,
    url: p.photo_url,
    sortOrder: p.sort_order,
    createdAt: p.created_at,
  };
}

function personOut(p: PersonRow, photos: PhotoRow[]) {
  const ifPhotos = photos.filter((ph) => ph.category === 'if').map(photoOut);
  const currentPhotos = photos.filter((ph) => ph.category === 'current').map(photoOut);
  return {
    id: p.id,
    name: p.name,
    nickname: p.nickname ?? '',
    course: p.course ?? '',
    gradYear: p.grad_year ?? null,
    description: p.description ?? '',
    studiedAtIf: !!p.studied_at_if,
    isActive: !!p.is_active,
    ifPhotos,
    currentPhotos,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  };
}

async function loadPeopleWithPhotos(env: Env, people: PersonRow[]) {
  if (people.length === 0) return [];
  const ids = people.map((p) => p.id);
  const placeholders = ids.map((_, idx) => `?${idx + 1}`).join(', ');
  const { results: photos } = await env.DB.prepare(
    `SELECT * FROM whoami_if_photos
     WHERE person_id IN (${placeholders})
     ORDER BY sort_order ASC, created_at ASC`,
  )
    .bind(...ids)
    .all<PhotoRow>();

  const byPerson = new Map<string, PhotoRow[]>();
  for (const ph of photos) {
    const list = byPerson.get(ph.person_id) ?? [];
    list.push(ph);
    byPerson.set(ph.person_id, list);
  }
  return people.map((p) => personOut(p, byPerson.get(p.id) ?? []));
}

async function getPersonOrFail(env: Env, id: string, onlyActive = false): Promise<PersonRow> {
  const row = await env.DB.prepare(
    `SELECT * FROM whoami_if_people WHERE id = ?1 ${onlyActive ? 'AND is_active = 1' : ''}`,
  )
    .bind(id)
    .first<PersonRow>();
  if (!row) fail(404, 'Pessoa não encontrada');
  return row;
}

function parseBoolField(val: unknown, fallback = true): boolean {
  if (typeof val !== 'string') return fallback;
  const v = val.trim().toLowerCase();
  if (v === 'false' || v === '0' || v === 'no') return false;
  if (v === 'true' || v === '1' || v === 'yes') return true;
  return fallback;
}

function parseOptionalInt(val: unknown): number | null {
  if (typeof val !== 'string' || !val.trim()) return null;
  const n = Number(val.trim());
  if (!Number.isInteger(n) || n < 1900 || n > 2100) {
    fail(400, 'Ano inválido (use entre 1900 e 2100)');
  }
  return n;
}

function extractFiles(form: FormData, keys: string[]): File[] {
  const files: File[] = [];
  for (const k of keys) {
    for (const entry of form.getAll(k)) {
      if (entry instanceof File && entry.size > 0) {
        files.push(entry);
      }
    }
  }
  return files;
}

export const whoamiIf = new Hono<AppEnv>();

// -----------------------------------------------------------------------------
// ROTAS PÚBLICAS (Página própria do whoami-IF)
// -----------------------------------------------------------------------------

/** Lista pessoas ativas com suas fotos ('ifPhotos' e 'currentPhotos'). */
whoamiIf.get('/people', async (c) => {
  await ensureWhoAmIIfSchema(c.env);
  const course = c.req.query('course')?.trim() || null;
  const yearRaw = c.req.query('year')?.trim();
  const year = yearRaw ? Number(yearRaw) : null;
  const studiedRaw = c.req.query('studiedAtIf')?.trim().toLowerCase();
  const studiedFilter =
    studiedRaw === 'true' || studiedRaw === '1'
      ? 1
      : studiedRaw === 'false' || studiedRaw === '0'
        ? 0
        : null;
  const limit = Math.min(Math.max(Number(c.req.query('limit')) || 200, 1), 500);

  const { results } = await c.env.DB.prepare(
    `SELECT * FROM whoami_if_people
     WHERE is_active = 1
       AND (?1 IS NULL OR LOWER(course) = LOWER(?1))
       AND (?2 IS NULL OR grad_year = ?2)
       AND (?3 IS NULL OR studied_at_if = ?3)
     ORDER BY created_at DESC
     LIMIT ?4`,
  )
    .bind(course, Number.isInteger(year) ? year : null, studiedFilter, limit)
    .all<PersonRow>();

  return c.json({ people: await loadPeopleWithPhotos(c.env, results) });
});

/** Retorna os detalhes e fotos de uma pessoa ativa específica. */
whoamiIf.get('/people/:id', async (c) => {
  await ensureWhoAmIIfSchema(c.env);
  const person = await getPersonOrFail(c.env, c.req.param('id'), true);
  const [enriched] = await loadPeopleWithPhotos(c.env, [person]);
  return c.json(enriched);
});

/** Lista opções únicas de curso e ano para filtros na página do jogo. */
whoamiIf.get('/filters', async (c) => {
  await ensureWhoAmIIfSchema(c.env);
  const [courses, years] = await Promise.all([
    c.env.DB.prepare(
      `SELECT DISTINCT course FROM whoami_if_people WHERE is_active = 1 AND course != '' ORDER BY course COLLATE NOCASE`,
    ).all<{ course: string }>(),
    c.env.DB.prepare(
      `SELECT DISTINCT grad_year FROM whoami_if_people WHERE is_active = 1 AND grad_year IS NOT NULL ORDER BY grad_year DESC`,
    ).all<{ grad_year: number }>(),
  ]);

  return c.json({
    courses: courses.results.map((r) => r.course),
    years: years.results.map((r) => r.grad_year),
  });
});

/** Ranking público (Top 50). */
whoamiIf.get('/scores', async (c) => {
  await ensureWhoAmIIfSchema(c.env);
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM whoami_if_scores ORDER BY score DESC, created_at ASC LIMIT 50`,
  ).all<ScoreRow>();

  return c.json({
    scores: results.map((s) => ({
      id: s.id,
      playerName: s.player_name,
      score: s.score,
      correctCount: s.correct_count,
      totalRounds: s.total_rounds,
      createdAt: s.created_at,
    })),
  });
});

/** Registra pontuação pública no ranking por apelido. */
whoamiIf.post('/scores', async (c) => {
  await ensureWhoAmIIfSchema(c.env);
  const data = await body(c, scoreSchema);
  const id = crypto.randomUUID();
  const ts = now();

  await c.env.DB.prepare(
    `INSERT INTO whoami_if_scores (id, player_name, score, correct_count, total_rounds, created_at)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6)`,
  )
    .bind(id, data.playerName, data.score, data.correctCount, data.totalRounds, ts)
    .run();

  return c.json(
    {
      id,
      playerName: data.playerName,
      score: data.score,
      correctCount: data.correctCount,
      totalRounds: data.totalRounds,
      createdAt: ts,
    },
    201,
  );
});

// -----------------------------------------------------------------------------
// ROTAS ADMINISTRATIVAS (Protegidas por ADMIN_SECRET)
// -----------------------------------------------------------------------------

/** Lista todas as pessoas (ativas e inativas) com suas fotos. */
whoamiIf.get('/admin/people', requireAdmin, async (c) => {
  await ensureWhoAmIIfSchema(c.env);
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM whoami_if_people ORDER BY created_at DESC`,
  ).all<PersonRow>();
  return c.json({ people: await loadPeopleWithPhotos(c.env, results) });
});

/** Cadastra uma nova pessoa (aceita multipart/form-data com múltiplas fotos ou JSON). */
whoamiIf.post('/admin/people', requireAdmin, async (c) => {
  await ensureWhoAmIIfSchema(c.env);
  const contentType = c.req.header('Content-Type') ?? '';
  const personId = crypto.randomUUID();
  const ts = now();

  let name = '';
  let nickname = '';
  let course = '';
  let gradYear: number | null = null;
  let description = '';
  let studiedAtIf = true;
  let isActive = true;
  const photosToInsert: {
    id: string;
    category: PhotoCategory;
    key: string;
    url: string;
    sortOrder: number;
  }[] = [];

  if (contentType.includes('multipart/form-data')) {
    const form = await c.req.formData().catch(() => null);
    if (!form) fail(400, 'Formulário multipart/form-data inválido');

    name = String(form.get('name') ?? '').trim();
    if (!name) fail(400, 'O nome da pessoa é obrigatório');
    nickname = String(form.get('nickname') ?? '').trim().slice(0, 80);
    course = String(form.get('course') ?? '').trim().slice(0, 100);
    gradYear = parseOptionalInt(form.get('gradYear'));
    description = String(form.get('description') ?? '').trim().slice(0, 500);
    studiedAtIf = parseBoolField(form.get('studiedAtIf'), true);
    isActive = parseBoolField(form.get('isActive'), true);

    const ifFiles = extractFiles(form, ['ifPhotos', 'ifPhoto', 'if']);
    const currentFiles = extractFiles(form, ['currentPhotos', 'currentPhoto', 'current']);

    for (let i = 0; i < ifFiles.length; i++) {
      const up = await uploadToR2(c.env, ifFiles[i], 'whoami-if');
      photosToInsert.push({
        id: crypto.randomUUID(),
        category: 'if',
        key: up.key,
        url: up.url,
        sortOrder: i,
      });
    }
    for (let i = 0; i < currentFiles.length; i++) {
      const up = await uploadToR2(c.env, currentFiles[i], 'whoami-if');
      photosToInsert.push({
        id: crypto.randomUUID(),
        category: 'current',
        key: up.key,
        url: up.url,
        sortOrder: i,
      });
    }
  } else {
    const data = await body(c, personJsonSchema);
    name = data.name;
    nickname = data.nickname;
    course = data.course;
    gradYear = data.gradYear ?? null;
    description = data.description;
    studiedAtIf = data.studiedAtIf;
    isActive = data.isActive;

    data.ifPhotos.forEach((ph, idx) => {
      photosToInsert.push({
        id: crypto.randomUUID(),
        category: 'if',
        key: ph.key,
        url: ph.url,
        sortOrder: ph.sortOrder ?? idx,
      });
    });
    data.currentPhotos.forEach((ph, idx) => {
      photosToInsert.push({
        id: crypto.randomUUID(),
        category: 'current',
        key: ph.key,
        url: ph.url,
        sortOrder: ph.sortOrder ?? idx,
      });
    });
  }

  const stmts: D1PreparedStatement[] = [
    c.env.DB.prepare(
      `INSERT INTO whoami_if_people (id, name, nickname, course, grad_year, description, studied_at_if, is_active, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?9)`,
    ).bind(
      personId,
      name,
      nickname,
      course,
      gradYear,
      description,
      studiedAtIf ? 1 : 0,
      isActive ? 1 : 0,
      ts,
    ),
  ];

  for (const ph of photosToInsert) {
    stmts.push(
      c.env.DB.prepare(
        `INSERT INTO whoami_if_photos (id, person_id, category, photo_key, photo_url, sort_order, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
      ).bind(ph.id, personId, ph.category, ph.key, ph.url, ph.sortOrder, ts),
    );
  }

  await c.env.DB.batch(stmts);
  const created = await getPersonOrFail(c.env, personId);
  const [enriched] = await loadPeopleWithPhotos(c.env, [created]);
  return c.json(enriched, 201);
});

/** Atualiza os dados cadastrais de uma pessoa. */
whoamiIf.put('/admin/people/:id', requireAdmin, async (c) => {
  await ensureWhoAmIIfSchema(c.env);
  const existing = await getPersonOrFail(c.env, c.req.param('id'));
  const data = await body(c, personUpdateSchema);

  await c.env.DB.prepare(
    `UPDATE whoami_if_people
     SET name = ?1, nickname = ?2, course = ?3, grad_year = ?4, description = ?5, studied_at_if = ?6, is_active = ?7, updated_at = ?8
     WHERE id = ?9`,
  )
    .bind(
      data.name ?? existing.name,
      data.nickname ?? existing.nickname,
      data.course ?? existing.course,
      data.gradYear === undefined ? existing.grad_year : data.gradYear,
      data.description ?? existing.description,
      data.studiedAtIf === undefined ? existing.studied_at_if : data.studiedAtIf ? 1 : 0,
      data.isActive === undefined ? existing.is_active : data.isActive ? 1 : 0,
      now(),
      existing.id,
    )
    .run();

  const updated = await getPersonOrFail(c.env, existing.id);
  const [enriched] = await loadPeopleWithPhotos(c.env, [updated]);
  return c.json(enriched);
});

/** Exclui uma pessoa e todas as suas fotos do R2. */
whoamiIf.delete('/admin/people/:id', requireAdmin, async (c) => {
  await ensureWhoAmIIfSchema(c.env);
  const existing = await getPersonOrFail(c.env, c.req.param('id'));

  const { results: photos } = await c.env.DB.prepare(
    `SELECT photo_key FROM whoami_if_photos WHERE person_id = ?`,
  )
    .bind(existing.id)
    .all<{ photo_key: string }>();

  await c.env.DB.prepare(`DELETE FROM whoami_if_people WHERE id = ?`).bind(existing.id).run();

  if (c.env.IMAGES && photos.length > 0) {
    await Promise.allSettled(photos.map((ph) => c.env.IMAGES.delete(ph.photo_key)));
  }

  return c.json({ ok: true });
});

/** Adiciona uma ou mais fotos em uma categoria ('if' ou 'current') para uma pessoa. */
whoamiIf.post('/admin/people/:id/photos', requireAdmin, async (c) => {
  await ensureWhoAmIIfSchema(c.env);
  const person = await getPersonOrFail(c.env, c.req.param('id'));
  const contentType = c.req.header('Content-Type') ?? '';
  const ts = now();

  const maxSortRow = await c.env.DB.prepare(
    `SELECT COALESCE(MAX(sort_order), -1) AS max_sort FROM whoami_if_photos WHERE person_id = ?`,
  )
    .bind(person.id)
    .first<{ max_sort: number }>();
  let nextSort = (maxSortRow?.max_sort ?? -1) + 1;

  const inserted: PhotoRow[] = [];

  if (contentType.includes('multipart/form-data')) {
    const form = await c.req.formData().catch(() => null);
    if (!form) fail(400, 'Formulário multipart/form-data inválido');

    const categoryRaw = String(form.get('category') ?? '').trim();
    if (categoryRaw !== 'if' && categoryRaw !== 'current') {
      fail(400, 'Categoria inválida. Use "if" ou "current".');
    }
    const category = categoryRaw as PhotoCategory;
    const files = extractFiles(form, ['photos', 'files', 'file', 'photo']);
    if (files.length === 0) {
      fail(400, 'Envie ao menos uma imagem (campo "photos" ou "file")');
    }

    const stmts: D1PreparedStatement[] = [];
    for (const file of files) {
      const up = await uploadToR2(c.env, file, 'whoami-if');
      const id = crypto.randomUUID();
      const sortOrder = nextSort++;
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO whoami_if_photos (id, person_id, category, photo_key, photo_url, sort_order, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
        ).bind(id, person.id, category, up.key, up.url, sortOrder, ts),
      );
      inserted.push({
        id,
        person_id: person.id,
        category,
        photo_key: up.key,
        photo_url: up.url,
        sort_order: sortOrder,
        created_at: ts,
      });
    }
    await c.env.DB.batch(stmts);
  } else {
    const data = await body(c, addPhotosJsonSchema);
    const stmts: D1PreparedStatement[] = [];
    for (const ph of data.photos) {
      const id = crypto.randomUUID();
      const sortOrder = ph.sortOrder ?? nextSort++;
      stmts.push(
        c.env.DB.prepare(
          `INSERT INTO whoami_if_photos (id, person_id, category, photo_key, photo_url, sort_order, created_at)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)`,
        ).bind(id, person.id, data.category, ph.key, ph.url, sortOrder, ts),
      );
      inserted.push({
        id,
        person_id: person.id,
        category: data.category,
        photo_key: ph.key,
        photo_url: ph.url,
        sort_order: sortOrder,
        created_at: ts,
      });
    }
    await c.env.DB.batch(stmts);
  }

  return c.json({ photos: inserted.map(photoOut) }, 201);
});

/** Remove uma foto específica do D1 e do bucket R2. */
whoamiIf.delete('/admin/people/:id/photos/:photoId', requireAdmin, async (c) => {
  await ensureWhoAmIIfSchema(c.env);
  const personId = c.req.param('id');
  const photoId = c.req.param('photoId');

  const photo = await c.env.DB.prepare(
    `SELECT * FROM whoami_if_photos WHERE id = ?1 AND person_id = ?2`,
  )
    .bind(photoId, personId)
    .first<PhotoRow>();

  if (!photo) fail(404, 'Foto não encontrada');

  await c.env.DB.prepare(`DELETE FROM whoami_if_photos WHERE id = ?1`).bind(photoId).run();
  if (c.env.IMAGES) {
    await c.env.IMAGES.delete(photo.photo_key).catch(() => {});
  }

  return c.json({ ok: true });
});
