import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv } from '../types';
import { GAME_IDS } from '../types';
import { body, fail } from '../lib/http';
import { currentUser, requireAuth } from '../auth/middleware';

export const invites = new Hono<AppEnv>();
invites.use('*', requireAuth);

interface InviteRow {
  id: string;
  from_user_id: string;
  to_user_id: string;
  room_code: string;
  game_mode: string;
  status: string;
  created_at: number;
  expires_at: number;
}

/** GET /invites — Lista convites de jogo pendentes recebidos pelo usuário */
invites.get('/', async (c) => {
  const uid = currentUser(c).id;

  const { results } = await c.env.DB.prepare(
    `SELECT i.id, i.room_code AS roomCode, i.game_mode AS gameMode,
            i.created_at AS createdAt, i.expires_at AS expiresAt,
            u.id AS fromUserId, u.display_name AS fromUserName, u.avatar AS fromUserAvatar
     FROM game_invites i
     JOIN users u ON u.id = i.from_user_id
     WHERE i.to_user_id = ?1 AND i.status = 'pending' AND i.expires_at > unixepoch()
     ORDER BY i.created_at DESC LIMIT 20`,
  )
    .bind(uid)
    .all<{
      id: string;
      roomCode: string;
      gameMode: string;
      createdAt: number;
      expiresAt: number;
      fromUserId: string;
      fromUserName: string;
      fromUserAvatar: string | null;
    }>();

  return c.json(
    results.map((r) => ({
      id: r.id,
      roomCode: r.roomCode,
      gameMode: r.gameMode,
      createdAt: r.createdAt,
      expiresAt: r.expiresAt,
      from: {
        id: r.fromUserId,
        displayName: r.fromUserName,
        avatar: r.fromUserAvatar,
      },
    })),
  );
});

/** POST /invites — Envia convite de jogo para um amigo */
invites.post('/', async (c) => {
  const uid = currentUser(c).id;
  const { friendId, roomCode, gameMode } = await body(
    c,
    z.object({
      friendId: z.string().min(1),
      roomCode: z.string().trim().min(3).max(12),
      gameMode: z.enum(GAME_IDS),
    }),
  );

  if (friendId === uid) {
    fail(400, 'Você não pode enviar convite para você mesmo');
  }

  // Verifica se são amigos confirmados
  const u1 = uid < friendId ? uid : friendId;
  const u2 = uid < friendId ? friendId : uid;

  const friendship = await c.env.DB.prepare(
    'SELECT 1 FROM friendships WHERE user1_id = ?1 AND user2_id = ?2 AND status = "accepted"',
  )
    .bind(u1, u2)
    .first();

  if (!friendship) {
    fail(403, 'Você só pode convidar usuários que estejam na sua lista de amigos.');
  }

  // Evita spam: se já enviou um convite pendente para a mesma sala nos últimos 3 minutos
  const recent = await c.env.DB.prepare(
    `SELECT id FROM game_invites
     WHERE from_user_id = ?1 AND to_user_id = ?2 AND room_code = ?3
       AND status = 'pending' AND created_at > unixepoch() - 180`,
  )
    .bind(uid, friendId, roomCode.toUpperCase())
    .first();

  if (recent) {
    fail(429, 'Você já enviou um convite desta sala para este amigo recentemente.');
  }

  const id = crypto.randomUUID();
  const expiresAt = Math.floor(Date.now() / 1000) + 600; // 10 minutos de validade

  await c.env.DB.prepare(
    `INSERT INTO game_invites (id, from_user_id, to_user_id, room_code, game_mode, status, created_at, expires_at)
     VALUES (?, ?, ?, ?, ?, 'pending', unixepoch(), ?)`,
  )
    .bind(id, uid, friendId, roomCode.toUpperCase(), gameMode, expiresAt)
    .run();

  return c.json({ ok: true, inviteId: id }, 201);
});

/** POST /invites/:id/respond — Aceita ou recusa um convite de jogo */
invites.post('/:id/respond', async (c) => {
  const uid = currentUser(c).id;
  const id = c.req.param('id');
  const { action } = await body(c, z.object({ action: z.enum(['accept', 'decline']) }));

  const invite = await c.env.DB.prepare('SELECT * FROM game_invites WHERE id = ?')
    .bind(id)
    .first<InviteRow>();

  if (!invite || invite.to_user_id !== uid) {
    fail(404, 'Convite não encontrado.');
  }

  if (invite.status !== 'pending' || invite.expires_at < Math.floor(Date.now() / 1000)) {
    fail(400, 'Este convite já expirou ou foi respondido.');
  }

  const newStatus = action === 'accept' ? 'accepted' : 'declined';
  await c.env.DB.prepare('UPDATE game_invites SET status = ? WHERE id = ?')
    .bind(newStatus, id)
    .run();

  return c.json({
    ok: true,
    status: newStatus,
    roomCode: invite.room_code,
    gameMode: invite.game_mode,
  });
});
