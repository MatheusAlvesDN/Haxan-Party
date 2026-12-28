import type { RoomDO } from './rooms/RoomDO';

export interface Env {
  DB: D1Database;
  IMAGES: R2Bucket;
  ROOMS: DurableObjectNamespace<RoomDO>;
  JWT_SECRET: string;
  ADMIN_SECRET?: string;
  GEMINI_API_KEY?: string;
  GOOGLE_CLIENT_IDS?: string;
  ALLOWED_ORIGINS?: string;
  AI_DAILY_LIMIT_USER?: string;
  AI_DAILY_LIMIT_GUEST?: string;
  TRANSLATOR_MAX_CALLS?: string;
  TRANSLATOR_DAILY_LIMIT?: string;
}

export interface AuthUser {
  id: string;
  isGuest: boolean;
  name: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: { user: AuthUser | null };
};

export const GAME_IDS = ['classic', 'impostor', 'whoami', 'whatdoyouknow', 'translator', 'supertrunfo', 'playedwith'] as const;
export type GameId = (typeof GAME_IDS)[number];
