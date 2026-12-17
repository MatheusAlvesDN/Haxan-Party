import { SignJWT, jwtVerify } from 'jose';
import type { AuthUser, Env } from '../types';
import { now } from '../lib/http';
import { randomToken, sha256Hex } from './password';

const ACCESS_TTL = 15 * 60; // 15 min
const REFRESH_TTL = 30 * 24 * 3600; // 30 dias

const key = (env: Env) => {
  const secret = env.JWT_SECRET?.trim();
  if (!secret) throw new Error('JWT_SECRET não configurado');
  return new TextEncoder().encode(secret);
};

export async function signAccessToken(env: Env, user: AuthUser): Promise<string> {
  return new SignJWT({ name: user.name, guest: user.isGuest })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(`${ACCESS_TTL}s`)
    .setIssuer('ito-backend')
    .sign(key(env));
}

export async function verifyAccessToken(env: Env, token: string): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, key(env), { issuer: 'ito-backend', algorithms: ['HS256'] });
    if (!payload.sub) return null;
    return { id: payload.sub, name: String(payload.name ?? ''), isGuest: Boolean(payload.guest) };
  } catch {
    return null;
  }
}

export async function issueRefreshToken(env: Env, userId: string): Promise<string> {
  const token = randomToken();
  await env.DB.prepare('INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)')
    .bind(crypto.randomUUID(), userId, await sha256Hex(token), now() + REFRESH_TTL)
    .run();
  return token;
}

/** Valida e ROTACIONA o refresh token (o antigo é revogado). Retorna o user_id. */
export async function consumeRefreshToken(env: Env, token: string): Promise<string | null> {
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare(
    'UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ? AND revoked = 0 AND expires_at > ? RETURNING user_id',
  )
    .bind(hash, now())
    .first<{ user_id: string }>();
  return row?.user_id ?? null;
}

export async function revokeRefreshToken(env: Env, token: string): Promise<void> {
  await env.DB.prepare('UPDATE refresh_tokens SET revoked = 1 WHERE token_hash = ?').bind(await sha256Hex(token)).run();
}

const ADMIN_TTL = 12 * 3600; // 12 horas

export async function signAdminToken(env: Env): Promise<string> {
  return new SignJWT({ role: 'admin' })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject('admin')
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_TTL}s`)
    .setIssuer('ito-backend')
    .sign(key(env));
}

export async function verifyAdminToken(env: Env, token: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, key(env), { issuer: 'ito-backend', algorithms: ['HS256'] });
    return payload.sub === 'admin' && payload.role === 'admin';
  } catch {
    return false;
  }
}
