import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { body, fail } from '../lib/http';
import { currentUser, requireAuth } from '../auth/middleware';
import { countCalls, isLanguage, LANGUAGES, PRESETS, randomChain, runChain, type TranslatorEvent } from '../translator/logic';

export const translator = new Hono<AppEnv>();

/** Idiomas e cadeias prontas (para montar a UI). */
translator.get('/catalog', (c) => c.json({ languages: LANGUAGES, presets: PRESETS }));

translator.get('/random-chain', (c) => c.json({ chain: randomChain() }));

/**
 * Executa a cadeia de traduções. Resposta em NDJSON (um evento JSON por linha) para o cliente
 * mostrar o progresso de cada etapa. Cancelar = abortar a requisição.
 */
translator.post('/run', requireAuth, async (c) => {
  const input = await body(
    c,
    z.object({
      text: z.string().trim().min(1, 'Digite um texto').max(5000),
      chain: z.array(z.string()).min(1, 'Selecione pelo menos 1 idioma').max(100),
      settings: z
        .object({
          obfuscateNames: z.boolean().default(false),
          doubleBounce: z.boolean().default(false),
          shiftPronouns: z.boolean().default(false),
          censorMatches: z.boolean().default(false),
        })
        .default({ obfuscateNames: false, doubleBounce: false, shiftPronouns: false, censorMatches: false }),
    }),
  );
  if (!input.chain.every(isLanguage)) fail(400, 'Idioma inválido na cadeia');
  const maxCalls = Number(c.env.TRANSLATOR_MAX_CALLS) || 120;
  if (countCalls(input.chain.length, input.settings.doubleBounce) > maxCalls) {
    fail(400, `Cadeia longa demais (máximo de ${maxCalls} traduções por execução).`);
  }

  // cota diária por usuário (reaproveita a tabela ai_usage com outro "dia")
  const user = currentUser(c);
  const limit = Number(c.env.TRANSLATOR_DAILY_LIMIT) || 50;
  const day = `translator:${new Date().toISOString().slice(0, 10)}`;
  const used = await c.env.DB.prepare(
    `INSERT INTO ai_usage (user_id, day, count) VALUES (?1, ?2, 1)
     ON CONFLICT(user_id, day) DO UPDATE SET count = count + 1 WHERE count < ?3 RETURNING count`,
  )
    .bind(user.id, day, limit)
    .first<{ count: number }>();
  if (!used) fail(429, 'Limite diário de traduções atingido.');

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const enc = new TextEncoder();
  const signal = c.req.raw.signal;
  const emit = async (e: TranslatorEvent) => {
    try {
      await writer.write(enc.encode(JSON.stringify(e) + '\n'));
    } catch {}
  };
  c.executionCtx.waitUntil(
    runChain(input, emit, signal).finally(() => writer.close().catch(() => {})),
  );
  return new Response(readable, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' } });
});
