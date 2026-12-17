import type { Env } from '../types';

export interface GameModeStats {
  gameMode: string;
  played: number;
  wins: number;
  totalScore: number;
  lastPlayedAt: number;
}

export async function getUserGameStats(env: Env, userId: string): Promise<{
  totals: { played: number; wins: number };
  byGame: GameModeStats[];
}> {
  const { results } = await env.DB.prepare(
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
    .bind(userId)
    .all<GameModeStats>();

  const totals = results.reduce(
    (a, r) => ({ played: a.played + r.played, wins: a.wins + r.wins }),
    { played: 0, wins: 0 },
  );
  return { totals, byGame: results };
}
