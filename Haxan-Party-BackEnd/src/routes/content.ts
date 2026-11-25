// Conteúdo público dos jogos — mesmo contrato que o FastAPI do ito-web (`src/services/api.ts`).
import { Hono } from 'hono';
import type { AppEnv, Env } from '../types';
import type { SuperTrunfoAttribute, SuperTrunfoCard } from '../games/protocol';
import { fail, parseJson, sample } from '../lib/http';
import { ensureSuperTrunfoSchema } from '../lib/supertrunfoInit';

export interface ThemeRow {
  id: string;
  original_theme_id: string;
  game_id: string;
  owner_id: string | null;
  name: string;
  description: string | null;
  color: string;
  text_color: string;
  button_color: string | null;
  icon: string;
  image_url?: string | null;
  is_active: number;
}

export const themeOut = (t: ThemeRow) => ({
  id: t.id,
  original_theme_id: t.original_theme_id,
  game_id: t.game_id,
  name: t.name,
  description: t.description ?? '',
  color: t.color,
  text_color: t.text_color,
  button_color: t.button_color,
  icon: t.icon,
  image_url: t.image_url ?? null,
  is_active: !!t.is_active,
  is_custom: t.owner_id !== null,
});

/** Busca um tema visível para o usuário (oficial ou dele), por id global ou original_theme_id. */
export async function findTheme(env: Env, gameId: string, themeId: string, userId: string | null) {
  return env.DB.prepare(
    `SELECT * FROM themes
     WHERE game_id = ?1 AND (id = ?2 OR original_theme_id = ?2)
       AND (owner_id IS NULL OR owner_id = ?3)
     ORDER BY (id = ?2) DESC LIMIT 1`,
  )
    .bind(gameId, themeId, userId)
    .first<ThemeRow>();
}

export interface ThemeContent {
  questions?: string[];
  scenarios?: { honest: string; impostorVariations: string[] }[];
  personalities?: string[];
  attributes?: SuperTrunfoAttribute[];
  cards?: SuperTrunfoCard[];
}

export async function loadThemeContent(env: Env, theme: ThemeRow): Promise<ThemeContent> {
  switch (theme.game_id) {
    case 'classic':
    case 'whatdoyouknow':
    case 'translator': {
      const { results } = await env.DB.prepare('SELECT content FROM questions WHERE theme_id = ? ORDER BY id')
        .bind(theme.id)
        .all<{ content: string }>();
      return { questions: results.map((r) => r.content) };
    }
    case 'impostor': {
      const { results } = await env.DB.prepare(
        'SELECT honest, impostor_variations FROM impostor_scenarios WHERE theme_id = ? ORDER BY id',
      )
        .bind(theme.id)
        .all<{ honest: string; impostor_variations: string }>();
      return {
        scenarios: results.map((r) => ({ honest: r.honest, impostorVariations: parseJson<string[]>(r.impostor_variations, []) })),
      };
    }
    case 'whoami': {
      const { results } = await env.DB.prepare('SELECT name FROM whoami_personalities WHERE theme_id = ? ORDER BY id')
        .bind(theme.id)
        .all<{ name: string }>();
      return { personalities: results.map((r) => r.name) };
    }
    case 'supertrunfo': {
      const [attrRes, cardRes] = await Promise.all([
        env.DB.prepare(
          'SELECT key, name, unit, higher_wins FROM supertrunfo_attributes WHERE theme_id = ? ORDER BY sort_order, id',
        )
          .bind(theme.id)
          .all<{ key: string; name: string; unit: string; higher_wins: number }>(),
        env.DB.prepare(
          'SELECT id, name, subtitle, image_url, is_super_trunfo, values_json FROM supertrunfo_cards WHERE theme_id = ? ORDER BY id',
        )
          .bind(theme.id)
          .all<{ id: number; name: string; subtitle: string; image_url?: string | null; is_super_trunfo: number; values_json: string }>(),
      ]);
      return {
        attributes: attrRes.results.map((a) => ({
          key: a.key,
          name: a.name,
          unit: a.unit ?? '',
          higherWins: !!a.higher_wins,
        })),
        cards: cardRes.results.map((c) => ({
          id: String(c.id),
          name: c.name,
          subtitle: c.subtitle ?? '',
          imageUrl: c.image_url ?? null,
          isSuperTrunfo: !!c.is_super_trunfo,
          values: parseJson<Record<string, number>>(c.values_json, {}),
        })),
      };
    }
    default:
      return {};
  }
}

export const content = new Hono<AppEnv>();

content.get('/games', async (c) => {
  await ensureSuperTrunfoSchema(c.env);
  const { results } = await c.env.DB.prepare('SELECT id, name, description, icon FROM games ORDER BY sort_order').all();
  return c.json(results);
});

content.get('/games/:gameId', async (c) => {
  if (c.req.param('gameId') === 'supertrunfo') {
    await ensureSuperTrunfoSchema(c.env);
  }
  const game = await c.env.DB.prepare('SELECT id, name, description, icon FROM games WHERE id = ?')
    .bind(c.req.param('gameId'))
    .first();
  if (!game) fail(404, 'Jogo não encontrado');
  return c.json(game);
});

/** Temas oficiais + temas customizados do usuário logado (se houver). */
content.get('/games/:gameId/themes', async (c) => {
  if (c.req.param('gameId') === 'supertrunfo') {
    await ensureSuperTrunfoSchema(c.env);
  }
  const user = c.get('user');
  const { results } = await c.env.DB.prepare(
    `SELECT * FROM themes
     WHERE game_id = ?1 AND is_active = 1 AND (owner_id IS NULL OR owner_id = ?2)
     ORDER BY owner_id IS NOT NULL, sort_order, created_at`,
  )
    .bind(c.req.param('gameId'), user?.id ?? null)
    .all<ThemeRow>();
  return c.json(results.map(themeOut));
});

content.get('/games/:gameId/themes/:themeId/content', async (c) => {
  const gameId = c.req.param('gameId');
  const themeId = c.req.param('themeId');
  const theme = await findTheme(c.env, gameId, themeId, c.get('user')?.id ?? null);
  if (!theme) fail(404, `Tema '${themeId}' não encontrado para o jogo '${gameId}'`);

  const n = Number(c.req.query('random_count')) || undefined;
  const data = await loadThemeContent(c.env, theme);
  return c.json({
    game_id: gameId,
    theme_id: theme.original_theme_id,
    ...(data.questions && { questions: n ? sample(data.questions, n) : data.questions }),
    ...(data.scenarios && { scenarios: n ? sample(data.scenarios, n) : data.scenarios }),
    ...(data.personalities && { personalities: n ? sample(data.personalities, n) : data.personalities }),
    ...(data.attributes && { attributes: data.attributes }),
    ...(data.cards && { cards: n ? sample(data.cards, n) : data.cards }),
  });
});
