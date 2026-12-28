import { Hono } from 'hono';
import type { AppEnv } from '../types';
import { requireAuth } from '../auth/middleware';
import { fail } from '../lib/http';
import {
  getFootballerDetails,
  searchFootballers,
  validateFootballerPair,
} from '../services/wikidataFootball';

export const football = new Hono<AppEnv>();

football.get('/search', requireAuth, async (c) => {
  const q = (c.req.query('q') ?? '').trim();
  if (q.length < 2) return c.json({ results: [] });
  try {
    const results = await searchFootballers(q);
    return c.json({ results });
  } catch (err) {
    fail(502, err instanceof Error ? err.message : 'Erro ao consultar Wikidata.');
  }
});

football.get('/player/:qid', requireAuth, async (c) => {
  const qid = c.req.param('qid').trim().toUpperCase();
  if (!/^Q\d+$/.test(qid)) fail(400, 'ID de jogador inválido.');
  try {
    const player = await getFootballerDetails(qid);
    return c.json(player);
  } catch (err) {
    fail(502, err instanceof Error ? err.message : 'Erro ao carregar dados do jogador.');
  }
});

football.get('/validate-pair', requireAuth, async (c) => {
  const playerId = (c.req.query('playerId') ?? '').trim().toUpperCase();
  const otherId = (c.req.query('otherId') ?? '').trim().toUpperCase();
  if (!/^Q\d+$/.test(playerId) || !/^Q\d+$/.test(otherId)) {
    fail(400, 'IDs inválidos.');
  }
  try {
    const result = await validateFootballerPair(playerId, otherId);
    return c.json(result);
  } catch (err) {
    fail(502, err instanceof Error ? err.message : 'Erro ao validar par no Wikidata.');
  }
});
