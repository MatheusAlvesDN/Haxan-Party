// Carrega do D1 o conteúdo dos temas escolhidos (oficiais + customizados do dono da sala).
import type { Env } from '../types';
import type { GameMode } from './protocol';
import type { ThemeContent } from './engine';
import { findTheme, loadThemeContent } from '../routes/content';

export async function loadGameContent(
  env: Env,
  mode: GameMode,
  themeIds: string[],
  ownerUserId: string | null,
): Promise<ThemeContent[]> {
  const unique = [...new Set(themeIds)].slice(0, 30);
  const result: ThemeContent[] = [];
  for (const id of unique) {
    // 'free' do ITO não tem conteúdo: o motor trata como modo livre
    if (mode === 'classic' && id === 'free') {
      result.push({ id: 'free', name: 'Livre', color: 'bg-slate-200' });
      continue;
    }
    const theme = await findTheme(env, mode, id, ownerUserId);
    if (!theme) continue;
    const content = await loadThemeContent(env, theme);
    result.push({ id: theme.original_theme_id, name: theme.name, color: theme.color, ...content });
  }
  return result;
}
