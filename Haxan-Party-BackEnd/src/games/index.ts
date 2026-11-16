import type { GameMode } from './protocol';
import type { GameEngine } from './engine';
import { classicEngine } from './classic';
import { impostorEngine } from './impostor';
import { whoamiEngine } from './whoami';
import { whatDoYouKnowEngine } from './whatdoyouknow';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ENGINES: Record<GameMode, GameEngine<any, any, any, any>> = {
  classic: classicEngine,
  impostor: impostorEngine,
  whoami: whoamiEngine,
  whatdoyouknow: whatDoYouKnowEngine,
};

export const isGameMode = (m: unknown): m is GameMode => typeof m === 'string' && m in ENGINES;
