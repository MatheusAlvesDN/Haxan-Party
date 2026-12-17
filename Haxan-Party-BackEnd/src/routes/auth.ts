import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, AuthUser, Env } from '../types';
import { body, fail, now } from '../lib/http';
import { enforceRateLimit } from '../lib/rateLimit';
import { hashPassword, verifyPassword } from '../auth/password';
import { consumeRefreshToken, issueRefreshToken, revokeRefreshToken, signAccessToken } from '../auth/tokens';
import { verifyGoogleIdToken } from '../auth/google';

export interface UserRow {
  id: string;
  email: string | null;
  password_hash: string | null;
  google_sub: string | null;
  display_name: string;
  avatar: string | null;
  friend_code?: string | null;
  is_guest: number;
  created_at: number;
}

export function generateFriendCode(id: string) {
  return id.replace(/-/g, '').slice(0, 8).toUpperCase();
}

export const userOut = (u: UserRow) => ({
  id: u.id,
  email: u.email,
  displayName: u.display_name,
  avatar: u.avatar,
  friendCode: u.friend_code || generateFriendCode(u.id),
  isGuest: !!u.is_guest,
  hasPassword: !!u.password_hash,
  hasGoogle: !!u.google_sub,
  createdAt: u.created_at,
});

export const publicUserOut = (u: UserRow) => ({
  id: u.id,
  displayName: u.display_name,
  avatar: u.avatar,
  friendCode: u.friend_code || generateFriendCode(u.id),
  isGuest: !!u.is_guest,
  createdAt: u.created_at,
});

export const getUser = (env: Env, id: string) => env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>();

async function session(env: Env, u: UserRow) {
  const authUser: AuthUser = { id: u.id, name: u.display_name, isGuest: !!u.is_guest };
  return {
    user: userOut(u),
    accessToken: await signAccessToken(env, authUser),
    refreshToken: await issueRefreshToken(env, u.id),
  };
}

/**
 * Move os dados de um convidado para uma conta existente (quando o convidado faz login
 * numa conta que já existia) e apaga o convidado.
 */
async function mergeGuestInto(env: Env, guestId: string, userId: string) {
  if (guestId === userId) return;
  const guest = await getUser(env, guestId);
  if (!guest?.is_guest) return;

  const { results: guestFriendships } = await env.DB.prepare(
    'SELECT user1_id, user2_id, status, requested_by, created_at, updated_at FROM friendships WHERE user1_id = ?1 OR user2_id = ?1',
  )
    .bind(guestId)
    .all<{ user1_id: string; user2_id: string; status: string; requested_by: string; created_at: number; updated_at: number }>();

  const friendshipInserts = guestFriendships.flatMap((f) => {
    const otherId = f.user1_id === guestId ? f.user2_id : f.user1_id;
    if (otherId === userId) return [];
    const [u1, u2] = userId < otherId ? [userId, otherId] : [otherId, userId];
    const requestedBy = f.requested_by === guestId ? userId : f.requested_by;
    return [
      env.DB.prepare(
        `INSERT INTO friendships (id, user1_id, user2_id, status, requested_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user1_id, user2_id) DO NOTHING`,
      ).bind(crypto.randomUUID(), u1, u2, f.status, requestedBy, f.created_at, f.updated_at),
    ];
  });

  await env.DB.batch([
    env.DB.prepare('UPDATE themes SET owner_id = ?1 WHERE owner_id = ?2').bind(userId, guestId),
    env.DB.prepare(
      `INSERT INTO saved_players (user_id, name, avatar, last_used_at)
       SELECT ?1, name, avatar, last_used_at FROM saved_players WHERE user_id = ?2
       ON CONFLICT(user_id, name) DO NOTHING`,
    ).bind(userId, guestId),
    env.DB.prepare('UPDATE matches SET host_user_id = ?1 WHERE host_user_id = ?2').bind(userId, guestId),
    env.DB.prepare('UPDATE OR IGNORE match_players SET user_id = ?1 WHERE user_id = ?2').bind(userId, guestId),
    ...friendshipInserts,
    env.DB.prepare('UPDATE OR IGNORE game_invites SET from_user_id = ?1 WHERE from_user_id = ?2').bind(userId, guestId),
    env.DB.prepare('UPDATE OR IGNORE game_invites SET to_user_id = ?1 WHERE to_user_id = ?2').bind(userId, guestId),
    env.DB.prepare('DELETE FROM users WHERE id = ?').bind(guestId),
  ]);
}

const nameSchema = z.string().trim().min(1).max(40);
const emailSchema = z.string().trim().toLowerCase().email().max(254);
const passwordSchema = z.string().min(8, 'A senha precisa ter pelo menos 8 caracteres').max(200);

export const auth = new Hono<AppEnv>();

/** Cria um usuário convidado — permite jogar e salvar dados sem cadastro. */
auth.post('/guest', async (c) => {
  enforceRateLimit(c, 'auth:guest', 15, 3600);
  const { displayName, avatar } = await body(
    c,
    z.object({ displayName: nameSchema.optional(), avatar: z.string().max(200).optional() }),
  );
  const id = crypto.randomUUID();
  const friendCode = generateFriendCode(id);
  const user = await c.env.DB.prepare(
    'INSERT INTO users (id, display_name, avatar, friend_code, is_guest) VALUES (?, ?, ?, ?, 1) RETURNING *',
  )
    .bind(id, displayName ?? 'Convidado', avatar ?? null, friendCode)
    .first<UserRow>();
  return c.json(await session(c.env, user!), 201);
});

/** Cadastro com email+senha. Se a requisição vier autenticada como convidado, converte o convidado (mantém os dados). */
auth.post('/register', async (c) => {
  enforceRateLimit(c, 'auth:register', 10, 3600);
  const data = await body(c, z.object({ email: emailSchema, password: passwordSchema, displayName: nameSchema.optional() }));
  const exists = await c.env.DB.prepare('SELECT 1 FROM users WHERE email = ?').bind(data.email).first();
  if (exists) fail(409, 'Este email já está cadastrado');

  const hash = await hashPassword(data.password);
  const current = c.get('user');
  let user: UserRow | null = null;
  if (current?.isGuest) {
    user = await c.env.DB.prepare(
      `UPDATE users SET email = ?, password_hash = ?, display_name = COALESCE(?, display_name), is_guest = 0, updated_at = ?
       WHERE id = ? AND is_guest = 1 RETURNING *`,
    )
      .bind(data.email, hash, data.displayName ?? null, now(), current.id)
      .first<UserRow>();
  }
  if (!user) {
    const id = crypto.randomUUID();
    const friendCode = generateFriendCode(id);
    user = await c.env.DB.prepare(
      'INSERT INTO users (id, email, password_hash, display_name, friend_code, is_guest) VALUES (?, ?, ?, ?, ?, 0) RETURNING *',
    )
      .bind(id, data.email, hash, data.displayName ?? data.email.split('@')[0], friendCode)
      .first<UserRow>();
  }
  return c.json(await session(c.env, user!), 201);
});

auth.post('/login', async (c) => {
  enforceRateLimit(c, 'auth:login', 15, 900);
  const data = await body(c, z.object({ email: emailSchema, password: z.string().max(200) }));
  const user = await c.env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(data.email).first<UserRow>();
  if (!user?.password_hash || !(await verifyPassword(data.password, user.password_hash))) {
    fail(401, 'Email ou senha incorretos');
  }
  const current = c.get('user');
  if (current?.isGuest) await mergeGuestInto(c.env, current.id, user.id);
  return c.json(await session(c.env, user));
});

/** Login/cadastro com Google (ID token do Google Identity Services ou do plugin nativo). */
auth.post('/google', async (c) => {
  const { idToken } = await body(c, z.object({ idToken: z.string().min(10) }));
  const g = await verifyGoogleIdToken(c.env, idToken);
  if (!g) fail(401, 'Token do Google inválido');
  const email = g.email && g.emailVerified ? g.email.toLowerCase() : null;
  const current = c.get('user');

  // 1) já vinculado ao Google
  let user = await c.env.DB.prepare('SELECT * FROM users WHERE google_sub = ?').bind(g.sub).first<UserRow>();
  // 2) conta com o mesmo email verificado → vincula
  if (!user && email) {
    user = await c.env.DB.prepare('UPDATE users SET google_sub = ?, updated_at = ? WHERE email = ? RETURNING *')
      .bind(g.sub, now(), email)
      .first<UserRow>();
  }
  if (user) {
    if (current?.isGuest) await mergeGuestInto(c.env, current.id, user.id);
    return c.json(await session(c.env, user));
  }
  // 3) conta nova — converte o convidado atual, se houver
  if (current?.isGuest) {
    user = await c.env.DB.prepare(
      `UPDATE users SET google_sub = ?, email = ?, display_name = COALESCE(?, display_name), is_guest = 0, updated_at = ?
       WHERE id = ? AND is_guest = 1 RETURNING *`,
    )
      .bind(g.sub, email, g.name, now(), current.id)
      .first<UserRow>();
  }
  if (!user) {
    const id = crypto.randomUUID();
    const friendCode = generateFriendCode(id);
    user = await c.env.DB.prepare(
      'INSERT INTO users (id, email, google_sub, display_name, friend_code, is_guest) VALUES (?, ?, ?, ?, ?, 0) RETURNING *',
    )
      .bind(id, email, g.sub, g.name ?? email?.split('@')[0] ?? 'Jogador', friendCode)
      .first<UserRow>();
  }
  return c.json(await session(c.env, user!), 201);
});

auth.post('/refresh', async (c) => {
  const { refreshToken } = await body(c, z.object({ refreshToken: z.string().min(10) }));
  const userId = await consumeRefreshToken(c.env, refreshToken);
  const user = userId ? await getUser(c.env, userId) : null;
  if (!user) fail(401, 'Sessão expirada');
  return c.json(await session(c.env, user));
});

auth.post('/logout', async (c) => {
  const { refreshToken } = await body(c, z.object({ refreshToken: z.string() }));
  await revokeRefreshToken(c.env, refreshToken);
  return c.json({ ok: true });
});
