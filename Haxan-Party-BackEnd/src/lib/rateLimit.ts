import type { Context } from 'hono';
import { fail } from './http';

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

/**
 * Rate limiter em memória por isolate do Worker.
 * Ignora requisições sem IP de origem (ex.: testes locais/Miniflare).
 */
export function enforceRateLimit(
  c: Context,
  scope: string,
  maxRequests: number,
  windowSeconds: number,
): void {
  const ip =
    c.req.header('cf-connecting-ip') ||
    c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
  if (!ip) return;

  const nowMs = Date.now();
  const key = `${scope}:${ip}`;
  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= nowMs) {
    if (buckets.size > 5000) {
      for (const [k, v] of buckets) {
        if (v.resetAt <= nowMs) buckets.delete(k);
      }
    }
    buckets.set(key, { count: 1, resetAt: nowMs + windowSeconds * 1000 });
    return;
  }

  existing.count += 1;
  if (existing.count > maxRequests) {
    fail(429, 'Muitas tentativas. Tente novamente em alguns minutos.');
  }
}
