import { HTTPException } from 'hono/http-exception';
import type { ZodType } from 'zod';
import type { Context } from 'hono';

export function fail(status: 400 | 401 | 403 | 404 | 409 | 429 | 500 | 502, message: string): never {
  throw new HTTPException(status, { message });
}

/** Lê e valida o corpo JSON com um schema zod; responde 400 com a primeira mensagem de erro. */
export async function body<T>(c: Context, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    fail(400, 'JSON inválido');
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    fail(400, `${issue.path.join('.') || 'body'}: ${issue.message}`);
  }
  return parsed.data;
}

export const now = () => Math.floor(Date.now() / 1000);

export function parseJson<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

/** Embaralha (Fisher-Yates com crypto) e retorna até n itens. */
export function sample<T>(arr: T[], n?: number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const r = new Uint32Array(1);
    crypto.getRandomValues(r);
    const j = r[0] % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return n && n > 0 ? a.slice(0, n) : a;
}
