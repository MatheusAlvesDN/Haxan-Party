import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, Env } from '../types';
import { body, fail, parseJson } from '../lib/http';
import { currentUser, requireAuth } from '../auth/middleware';
import { getUser, userOut, type UserRow } from './auth';

export const friends = new Hono<AppEnv>();
friends.use('*', requireAuth);

interface FriendshipRow {
  id: string;
  user1_id: string;
  user2_id: string;
  status: 'pending' | 'accepted';
  requested_by: string;
  created_at: number;
  updated_at: number;
}

/** Retorna os IDs ordenados (user1_id < user2_id) para garantir unicidade da relação */
function pair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

/** GET /friends — Lista de amigos aceitos e solicitações pendentes */
friends.get('/', async (c) => {
  const uid = currentUser(c).id;

  // 1. Amigos confirmados
  const { results: friendsList } = await c.env.DB.prepare(
    `SELECT f.id AS friendship_id, f.created_at AS friendship_since,
            u.id, u.display_name, u.avatar, u.friend_code, u.created_at
     FROM friendships f
     JOIN users u ON u.id = CASE WHEN f.user1_id = ?1 THEN f.user2_id ELSE f.user1_id END
     WHERE (f.user1_id = ?1 OR f.user2_id = ?1) AND f.status = 'accepted'
     ORDER BY u.display_name COLLATE NOCASE`,
  )
    .bind(uid)
    .all<{
      friendship_id: string;
      friendship_since: number;
      id: string;
      display_name: string;
      avatar: string | null;
      friend_code: string | null;
      created_at: number;
    }>();

  // 2. Solicitações recebidas (pendentes)
  const { results: incoming } = await c.env.DB.prepare(
    `SELECT f.id, f.created_at,
            u.id AS user_id, u.display_name, u.avatar, u.friend_code
     FROM friendships f
     JOIN users u ON u.id = f.requested_by
     WHERE (f.user1_id = ?1 OR f.user2_id = ?1) AND f.status = 'pending' AND f.requested_by != ?1
     ORDER BY f.created_at DESC`,
  )
    .bind(uid)
    .all<{
      id: string;
      created_at: number;
      user_id: string;
      display_name: string;
      avatar: string | null;
      friend_code: string | null;
    }>();

  // 3. Solicitações enviadas (pendentes)
  const { results: outgoing } = await c.env.DB.prepare(
    `SELECT f.id, f.created_at,
            u.id AS user_id, u.display_name, u.avatar, u.friend_code
     FROM friendships f
     JOIN users u ON u.id = CASE WHEN f.user1_id = ?1 THEN f.user2_id ELSE f.user1_id END
     WHERE f.requested_by = ?1 AND f.status = 'pending'
     ORDER BY f.created_at DESC`,
  )
    .bind(uid)
    .all<{
      id: string;
      created_at: number;
      user_id: string;
      display_name: string;
      avatar: string | null;
      friend_code: string | null;
    }>();

  return c.json({
    friends: friendsList.map((f) => ({
      friendshipId: f.friendship_id,
      friendshipSince: f.friendship_since,
      id: f.id,
      displayName: f.display_name,
      avatar: f.avatar,
      friendCode: f.friend_code,
      createdAt: f.created_at,
    })),
    incoming: incoming.map((i) => ({
      requestId: i.id,
      createdAt: i.created_at,
      user: {
        id: i.user_id,
        displayName: i.display_name,
        avatar: i.avatar,
        friendCode: i.friend_code,
      },
    })),
    outgoing: outgoing.map((o) => ({
      requestId: o.id,
      createdAt: o.created_at,
      user: {
        id: o.user_id,
        displayName: o.display_name,
        avatar: o.avatar,
        friendCode: o.friend_code,
      },
    })),
  });
});

/** POST /friends/request — Envia pedido de amizade buscando por código, email ou nome */
friends.post('/request', async (c) => {
  const uid = currentUser(c).id;
  const { query } = await body(c, z.object({ query: z.string().trim().min(1).max(100) }));
  const clean = query.trim().replace(/^#/, '');

  const target = await c.env.DB.prepare(
    `SELECT * FROM users
     WHERE id != ?1 AND (
       UPPER(friend_code) = UPPER(?2) OR
       LOWER(email) = LOWER(?2) OR
       LOWER(display_name) = LOWER(?2)
     )
     LIMIT 1`,
  )
    .bind(uid, clean)
    .first<UserRow>();

  if (!target) {
    fail(404, 'Nenhum usuário encontrado com esse código, email ou nome.');
  }

  const [u1, u2] = pair(uid, target.id);
  const existing = await c.env.DB.prepare(
    'SELECT * FROM friendships WHERE user1_id = ?1 AND user2_id = ?2',
  )
    .bind(u1, u2)
    .first<FriendshipRow>();

  if (existing) {
    if (existing.status === 'accepted') {
      fail(400, 'Vocês já são amigos.');
    }
    if (existing.requested_by === uid) {
      fail(400, 'Você já enviou uma solicitação de amizade para este usuário.');
    }
    // O outro usuário já tinha enviado solicitação para nós: aceita automaticamente!
    await c.env.DB.prepare(
      'UPDATE friendships SET status = "accepted", updated_at = unixepoch() WHERE id = ?',
    )
      .bind(existing.id)
      .run();

    return c.json({
      ok: true,
      status: 'accepted',
      message: `${target.display_name} já havia lhe enviado um pedido! Vocês agora são amigos.`,
      user: userOut(target),
    });
  }

  const id = crypto.randomUUID();
  await c.env.DB.prepare(
    `INSERT INTO friendships (id, user1_id, user2_id, status, requested_by, created_at, updated_at)
     VALUES (?, ?, ?, 'pending', ?, unixepoch(), unixepoch())`,
  )
    .bind(id, u1, u2, uid)
    .run();

  return c.json(
    {
      ok: true,
      status: 'pending',
      message: `Solicitação de amizade enviada para ${target.display_name}!`,
      user: userOut(target),
    },
    201,
  );
});

/** POST /friends/respond — Aceita ou recusa solicitação de amizade */
friends.post('/respond', async (c) => {
  const uid = currentUser(c).id;
  const { requestId, action } = await body(
    c,
    z.object({
      requestId: z.string().min(1),
      action: z.enum(['accept', 'decline']),
    }),
  );

  const req = await c.env.DB.prepare('SELECT * FROM friendships WHERE id = ?')
    .bind(requestId)
    .first<FriendshipRow>();

  if (!req || req.status !== 'pending') {
    fail(404, 'Solicitação não encontrada ou já respondida.');
  }

  // Apenas quem recebeu a solicitação pode aceitar ou recusar
  if ((req.user1_id !== uid && req.user2_id !== uid) || req.requested_by === uid) {
    fail(403, 'Você não tem permissão para responder a esta solicitação.');
  }

  if (action === 'accept') {
    await c.env.DB.prepare(
      'UPDATE friendships SET status = "accepted", updated_at = unixepoch() WHERE id = ?',
    )
      .bind(requestId)
      .run();
    return c.json({ ok: true, status: 'accepted' });
  } else {
    await c.env.DB.prepare('DELETE FROM friendships WHERE id = ?').bind(requestId).run();
    return c.json({ ok: true, status: 'declined' });
  }
});

/** DELETE /friends/:friendId — Desfaz amizade ou cancela solicitação */
friends.delete('/:friendId', async (c) => {
  const uid = currentUser(c).id;
  const friendId = c.req.param('friendId');
  const [u1, u2] = pair(uid, friendId);

  await c.env.DB.prepare('DELETE FROM friendships WHERE user1_id = ?1 AND user2_id = ?2')
    .bind(u1, u2)
    .run();

  return c.json({ ok: true });
});

/** GET /friends/:id/profile — Perfil público e estatísticas do amigo */
friends.get('/:id/profile', async (c) => {
  const myId = currentUser(c).id;
  const targetId = c.req.param('id');

  // Pode buscar por UUID ou por friend_code
  let target = await getUser(c.env, targetId);
  if (!target) {
    target = await c.env.DB.prepare(
      'SELECT * FROM users WHERE UPPER(friend_code) = UPPER(?)',
    )
      .bind(targetId)
      .first<UserRow>();
  }

  if (!target) {
    fail(404, 'Usuário não encontrado');
  }

  let friendshipStatus: 'self' | 'friends' | 'pending_sent' | 'pending_received' | 'none' = 'none';
  if (myId === target.id) {
    friendshipStatus = 'self';
  } else {
    const [u1, u2] = pair(myId, target.id);
    const rel = await c.env.DB.prepare(
      'SELECT * FROM friendships WHERE user1_id = ?1 AND user2_id = ?2',
    )
      .bind(u1, u2)
      .first<FriendshipRow>();

    if (rel) {
      if (rel.status === 'accepted') {
        friendshipStatus = 'friends';
      } else if (rel.requested_by === myId) {
        friendshipStatus = 'pending_sent';
      } else {
        friendshipStatus = 'pending_received';
      }
    }
  }

  // Estatísticas de jogo do usuário
  const { results: byGame } = await c.env.DB.prepare(
    `SELECT m.game_mode AS gameMode,
            count(DISTINCT m.id) AS played,
            count(DISTINCT CASE WHEN p.won = 1 THEN m.id END) AS wins,
            COALESCE(sum(p.score), 0) AS totalScore,
            max(m.ended_at) AS lastPlayedAt
     FROM matches m
     LEFT JOIN match_players p ON p.match_id = m.id AND p.user_id = ?1
     WHERE m.host_user_id = ?1 OR p.user_id IS NOT NULL
     GROUP BY m.game_mode`,
  )
    .bind(target.id)
    .all<{ gameMode: string; played: number; wins: number; totalScore: number; lastPlayedAt: number }>();

  const totals = byGame.reduce(
    (a, r) => ({ played: a.played + r.played, wins: a.wins + r.wins }),
    { played: 0, wins: 0 },
  );

  // Últimas partidas do usuário
  const { results: recentMatchesRaw } = await c.env.DB.prepare(
    `SELECT m.id, m.game_mode AS gameMode, m.ended_at AS endedAt, p.won, p.score
     FROM matches m
     LEFT JOIN match_players p ON p.match_id = m.id AND p.user_id = ?1
     WHERE m.host_user_id = ?1 OR p.user_id IS NOT NULL
     ORDER BY m.ended_at DESC LIMIT 5`,
  )
    .bind(target.id)
    .all<{ id: string; gameMode: string; endedAt: number; won: number | null; score: number | null }>();

  return c.json({
    user: userOut(target),
    friendshipStatus,
    stats: { totals, byGame },
    recentMatches: recentMatchesRaw.map((m) => ({
      id: m.id,
      gameMode: m.gameMode,
      endedAt: m.endedAt,
      won: m.won == null ? null : !!m.won,
      score: m.score,
    })),
  });
});

