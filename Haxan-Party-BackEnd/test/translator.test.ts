import { afterEach, describe, expect, it, vi } from 'vitest';
import { exports } from 'cloudflare:workers';
import { censorIdenticalWords, countCalls, obfuscateProperNouns, runChain, shiftPronouns, type TranslatorEvent } from '../src/translator/logic';

const worker = (exports as unknown as { default: Fetcher }).default;
const BASE = 'http://localhost/api/v1';

afterEach(() => vi.restoreAllMocks());

describe('tradutor — lógica', () => {
  it('filtros de texto', () => {
    expect(shiftPronouns('I am happy, you are sad')).toBe('they are happy, he is sad');
    expect(obfuscateProperNouns('Rocky met John at home.')).toBe('a fighter met someone at home.');
    expect(censorIdenticalWords('Hello world friends', 'Olá world amigos friends')).toBe('Olá [X] amigos [Y]');
    expect(countCalls(3, false)).toBe(4);
    expect(countCalls(3, true)).toBe(6);
  });

  it('cadeia com ricochete e eventos de progresso', async () => {
    const calls: string[] = [];
    const fake = async (text: string, from: string, to: string) => {
      calls.push(`${from}>${to}`);
      return `${text}|${to}`;
    };
    const events: TranslatorEvent[] = [];
    await runChain(
      { text: 'oi', chain: ['de', 'fr'], settings: { obfuscateNames: false, doubleBounce: true, shiftPronouns: false, censorMatches: false } },
      (e) => void events.push(e),
      undefined,
      fake,
    );
    // en>de, (de>ar, ar>fr) ricochete no passo intermediário, fr>pt
    expect(calls).toEqual(['en>de', 'de>ar', 'ar>fr', 'fr>pt']);
    expect(events[0]).toMatchObject({ type: 'start', steps: [{ from: 'en', to: 'de' }, { from: 'de', to: 'fr' }, { from: 'fr', to: 'pt' }] });
    const done = events.at(-1);
    expect(done).toMatchObject({ type: 'done', finalText: 'oi|de|ar|fr|pt' });
  });

  it('para no primeiro erro', async () => {
    const events: TranslatorEvent[] = [];
    await runChain(
      { text: 'oi', chain: ['de'], settings: { obfuscateNames: false, doubleBounce: false, shiftPronouns: false, censorMatches: false } },
      (e) => void events.push(e),
      undefined,
      async () => {
        throw new Error('falhou');
      },
    );
    expect(events.at(-1)).toMatchObject({ type: 'error', index: 0, message: 'falhou' });
  });
});

describe('tradutor — rota', () => {
  it('catálogo público e execução em NDJSON (com login)', async () => {
    const cat = (await (await worker.fetch(`${BASE}/translator/catalog`)).json()) as { languages: unknown[]; presets: unknown[] };
    expect(cat.languages.length).toBeGreaterThan(50);

    const guest = (await (
      await worker.fetch(new Request(`${BASE}/auth/guest`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' }))
    ).json()) as { accessToken: string };

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = new URL(String(input instanceof Request ? input.url : input));
      return new Response(JSON.stringify([[[`${url.searchParams.get('q')}-${url.searchParams.get('tl')}`]]]));
    });
    const res = await worker.fetch(
      new Request(`${BASE}/translator/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${guest.accessToken}` },
        body: JSON.stringify({ text: 'hello', chain: ['de'] }),
      }),
    );
    expect(res.headers.get('Content-Type')).toContain('ndjson');
    const lines = (await res.text()).trim().split('\n').map((l) => JSON.parse(l));
    expect(lines[0].type).toBe('start');
    expect(lines.at(-1)).toMatchObject({ type: 'done', finalText: 'hello-de-pt' });

    const bad = await worker.fetch(
      new Request(`${BASE}/translator/run`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${guest.accessToken}` },
        body: JSON.stringify({ text: 'x', chain: ['xx'] }),
      }),
    );
    expect(bad.status).toBe(400);
  });
});
