// Sincroniza dados locais (cache em localStorage) com a conta no backend.
// localStorage continua sendo o cache rápido/offline; a nuvem é a fonte da verdade quando há login.
// Arquivo compartilhado entre ito-web e ito-app — mantenha os dois iguais.
import { api, type CustomThemeInput, type GameId } from './api';
import { session } from './session';

const PLAYERS_KEY = 'ito_saved_players';
const AVATARS_KEY = 'ito_player_avatars';

const readJson = <T,>(key: string, fallback: T): T => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};
const writeJson = (key: string, value: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

const loggedIn = () => !!session.get();
const quiet = (p: Promise<unknown>) => p.catch((err) => console.warn('[cloudSync]', err));

export const cloudSync = {
  /** Baixa jogadores salvos, avatares, configurações e perfil para o cache local. */
  async pullAll() {
    if (!loggedIn()) return;
    const [players, settings] = await Promise.all([api.me.getPlayers(), api.me.getSettings()]);

    const localNames = readJson<string[]>(PLAYERS_KEY, []);
    const names = Array.from(new Set([...players.map((p) => p.name), ...localNames]));
    writeJson(PLAYERS_KEY, names);

    const avatars = readJson<Record<string, string>>(AVATARS_KEY, {});
    for (const p of players) if (p.avatar) avatars[p.name] = p.avatar;
    writeJson(AVATARS_KEY, avatars);

    try {
      localStorage.setItem('ito_audio_muted', String(settings.audioMuted));
    } catch {}

    const user = session.get()?.user;
    if (user) {
      try {
        localStorage.setItem('ito_player_name', user.displayName);
        if (user.avatar) {
          localStorage.setItem('ito_player_avatar', user.avatar);
          localStorage.setItem('ito_user_avatar', user.avatar);
        }
      } catch {}
    }
  },

  /** Salva (upsert) jogadores na conta. */
  savePlayers(names: string[]) {
    if (!loggedIn() || names.length === 0) return;
    const avatars = readJson<Record<string, string>>(AVATARS_KEY, {});
    void quiet(api.me.savePlayers(names.map((name) => ({ name, avatar: avatars[name] ?? null }))));
  },

  savePlayerAvatar(name: string, avatar: string) {
    if (!loggedIn()) return;
    void quiet(api.me.savePlayers([{ name, avatar }]));
  },

  deletePlayer(name: string) {
    if (!loggedIn()) return;
    void quiet(api.me.deletePlayer(name));
  },

  saveAudioMuted(muted: boolean) {
    if (!loggedIn()) return;
    void quiet(api.me.putSettings({ audioMuted: muted }));
  },

  /** Atualiza nome/avatar do perfil (usado no lobby e na tela de perfil). */
  async updateProfile(data: { displayName?: string; avatar?: string | null }) {
    if (!loggedIn()) return;
    const user = await api.me.update(data);
    session.updateUser(user);
    return user;
  },

  /**
   * Migração única: envia para a conta os temas customizados e jogadores que estavam
   * só no localStorage (versões antigas do app) e limpa as chaves antigas.
   */
  async migrateLegacyLocalData() {
    const user = session.get()?.user;
    if (!user) return;
    const flag = `ito_migrated_v1_${user.id}`;
    if (localStorage.getItem(flag)) return;

    const uploads: { game: GameId; theme: CustomThemeInput }[] = [];
    const base = (t: any) => ({
      name: String(t.name || 'Tema').slice(0, 60),
      description: String(t.description || '').slice(0, 200),
      color: typeof t.color === 'string' ? t.color : undefined,
      textColor: typeof t.textColor === 'string' ? t.textColor : undefined,
    });

    for (const t of readJson<any[]>('whoami_custom_themes', [])) {
      const personalities = t.personalities ?? readJson<string[]>(`whoami_custom_personalities_${t.id}`, []);
      if (personalities.length) uploads.push({ game: 'whoami', theme: { ...base(t), icon: 'ScanFace', personalities } });
    }
    for (const t of readJson<any[]>('whatdoyouknow_custom_themes', [])) {
      if (t.questions?.length) uploads.push({ game: 'whatdoyouknow', theme: { ...base(t), icon: 'FileQuestion', questions: t.questions } });
    }
    for (const t of readJson<any[]>('ito_custom_impostor_themes', [])) {
      const scenarios = readJson<any[]>(`impostor_custom_scenarios_${t.id}`, []);
      if (scenarios.length) uploads.push({ game: 'impostor', theme: { ...base(t), icon: 'Ghost', scenarios } });
    }
    for (const t of readJson<any[]>('ito_custom_themes', [])) {
      const questions = readJson<string[]>(`ito_custom_questions_${t.id}`, []);
      if (questions.length) uploads.push({ game: 'classic', theme: { ...base(t), icon: 'Star', questions } });
    }

    for (const u of uploads) await api.themes.create(u.game, u.theme);

    const names = readJson<string[]>(PLAYERS_KEY, []);
    if (names.length) {
      const avatars = readJson<Record<string, string>>(AVATARS_KEY, {});
      await api.me.savePlayers(names.slice(0, 200).map((name) => ({ name, avatar: avatars[name] ?? null })));
    }

    // limpa chaves antigas de temas (os dados agora estão na conta)
    const legacyPrefixes = ['whoami_custom_personalities_', 'impostor_custom_scenarios_', 'ito_custom_questions_'];
    const legacyKeys = ['whoami_custom_themes', 'whatdoyouknow_custom_themes', 'ito_custom_impostor_themes', 'ito_custom_themes', 'ito_gemini_api_key'];
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const k = localStorage.key(i);
      if (k && (legacyKeys.includes(k) || legacyPrefixes.some((p) => k.startsWith(p)))) localStorage.removeItem(k);
    }
    localStorage.setItem(flag, '1');
  },
};
