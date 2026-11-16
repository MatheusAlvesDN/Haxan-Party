import { createMiddleware } from 'hono/factory';
import type { AppEnv, AuthUser } from '../types';
import { verifyAccessToken } from './tokens';
import { fail } from '../lib/http';

/** Lê o Bearer token (se houver) e popula c.var.user. Nunca bloqueia. */
export const optionalAuth = createMiddleware<AppEnv>(async (c, next) => {
  const header = c.req.header('Authorization');
  const token = header?.startsWith('Bearer ') ? header.slice(7) : null;
  c.set('user', token ? await verifyAccessToken(c.env, token) : null);
  await next();
});

/** Exige usuário autenticado (convidado ou conta). */
export const requireAuth = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.get('user')) fail(401, 'Não autenticado');
  await next();
});

export function currentUser(c: { get(key: 'user'): AuthUser | null }): AuthUser {
  const u = c.get('user');
  if (!u) fail(401, 'Não autenticado');
  return u;
}
