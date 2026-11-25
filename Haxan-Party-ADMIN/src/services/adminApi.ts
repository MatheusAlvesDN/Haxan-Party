export type GameId = 'classic' | 'impostor' | 'whoami' | 'whatdoyouknow' | 'translator' | 'supertrunfo';

export interface AdminGame {
  id: GameId;
  name: string;
  description: string | null;
  icon: string;
  sort_order: number;
  themes_count: number;
}

export interface AdminTheme {
  id: string;
  original_theme_id: string;
  game_id: GameId;
  name: string;
  description: string;
  color: string;
  text_color: string;
  button_color: string | null;
  icon: string;
  image_url?: string | null;
  is_active: boolean;
  sort_order?: number;
  items_count?: number;
}

export interface QuestionItem {
  id: number;
  content: string;
}

export interface PersonalityItem {
  id: number;
  name: string;
}

export interface ScenarioItem {
  id: number;
  honest: string;
  impostorVariations: string[];
}

export interface SuperTrunfoAttributeItem {
  id?: number;
  key: string;
  name: string;
  unit: string;
  higherWins: boolean;
  sortOrder?: number;
}

export interface SuperTrunfoCardItem {
  id: number;
  name: string;
  subtitle: string;
  imageUrl?: string | null;
  isSuperTrunfo: boolean;
  values: Record<string, number>;
}

export interface R2ImageItem {
  key: string;
  url: string;
  size: number;
  uploaded: string;
}

export type ThemeItem = QuestionItem | PersonalityItem | ScenarioItem | SuperTrunfoCardItem;

export interface ThemePayload {
  id?: string;
  gameId: GameId;
  name: string;
  description?: string;
  color?: string;
  textColor?: string;
  buttonColor?: string | null;
  icon?: string;
  imageUrl?: string | null;
  isActive?: boolean;
  sortOrder?: number;
}

const TOKEN_KEY = 'haxan_admin_token';
const BASE_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || '';

export function resolveAdminImageUrl(url?: string | null): string {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('data:')) {
    return url;
  }
  return `${BASE_URL}${url.startsWith('/') ? '' : '/'}${url}`;
}

export const getAdminToken = () => sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);

export const setAdminToken = (token: string, remember = true) => {
  if (remember) localStorage.setItem(TOKEN_KEY, token);
  else sessionStorage.setItem(TOKEN_KEY, token);
};

export const clearAdminToken = () => {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
};

let onUnauthorized: (() => void) | null = null;
export const setOnUnauthorized = (cb: () => void) => {
  onUnauthorized = cb;
};

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAdminToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${BASE_URL}/api/v1/admin${path}`, { ...init, headers });
  if (res.status === 401 && path !== '/login') {
    clearAdminToken();
    onUnauthorized?.();
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { detail?: string }).detail || `Erro ${res.status}`);
  }
  return data as T;
}

function getItemLabel(item: ThemeItem): string {
  if ('content' in item) return item.content ?? '';
  if ('name' in item) return item.name ?? '';
  if ('honest' in item) return item.honest ?? '';
  return '';
}

export function sortThemeItems<T extends ThemeItem>(items: T[]): T[] {
  return [...items].sort((a, b) =>
    getItemLabel(a).localeCompare(getItemLabel(b), 'pt-BR', {
      sensitivity: 'base',
      numeric: true,
    }),
  );
}

export const adminApi = {
  login: async (secret: string, remember = true) => {
    const { token } = await request<{ token: string }>('/login', {
      method: 'POST',
      body: JSON.stringify({ secret }),
    });
    setAdminToken(token, remember);
    return token;
  },
  verify: () => request<{ ok: boolean; role: string }>('/me'),
  getGames: () => request<AdminGame[]>('/games'),
  getThemes: (gameId: GameId) => request<AdminTheme[]>(`/games/${gameId}/themes`),
  createTheme: (payload: ThemePayload) =>
    request<AdminTheme>('/themes', { method: 'POST', body: JSON.stringify(payload) }),
  updateTheme: (themeId: string, payload: Omit<Partial<ThemePayload>, 'id' | 'gameId'>) =>
    request<AdminTheme>(`/themes/${encodeURIComponent(themeId)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteTheme: (themeId: string) =>
    request<{ ok: boolean }>(`/themes/${encodeURIComponent(themeId)}`, { method: 'DELETE' }),
  getItems: async (themeId: string) => {
    const res = await request<{ theme: AdminTheme; items: ThemeItem[]; attributes?: SuperTrunfoAttributeItem[] }>(
      `/themes/${encodeURIComponent(themeId)}/items`,
    );
    return { ...res, items: sortThemeItems(res.items) };
  },
  saveAttributes: (themeId: string, attributes: Omit<SuperTrunfoAttributeItem, 'id' | 'sortOrder'>[]) =>
    request<{ attributes: SuperTrunfoAttributeItem[] }>(
      `/themes/${encodeURIComponent(themeId)}/attributes`,
      {
        method: 'PUT',
        body: JSON.stringify({ attributes }),
      },
    ),
  addItems: async (themeId: string, items: unknown[]) => {
    const res = await request<{ items: ThemeItem[] }>(`/themes/${encodeURIComponent(themeId)}/items`, {
      method: 'POST',
      body: JSON.stringify({ items }),
    });
    return { ...res, items: sortThemeItems(res.items) };
  },
  updateItem: (themeId: string, itemId: number, payload: unknown) =>
    request<ThemeItem>(`/themes/${encodeURIComponent(themeId)}/items/${itemId}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteItem: (themeId: string, itemId: number) =>
    request<{ ok: boolean }>(`/themes/${encodeURIComponent(themeId)}/items/${itemId}`, {
      method: 'DELETE',
    }),
  uploadImage: async (file: File, folder: 'cards' | 'themes' | 'avatars' | 'general' = 'general') => {
    const token = getAdminToken();
    const form = new FormData();
    form.append('file', file);
    form.append('folder', folder);
    const res = await fetch(`${BASE_URL}/api/v1/admin/images/upload`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    if (res.status === 401) {
      clearAdminToken();
      onUnauthorized?.();
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error((data as { detail?: string }).detail || `Erro ${res.status}`);
    }
    return data as R2ImageItem;
  },
  listImages: (prefix?: string) =>
    request<{ items: R2ImageItem[] }>(
      `/images${prefix ? `?prefix=${encodeURIComponent(prefix)}` : ''}`,
    ),
  deleteImage: (key: string) =>
    request<{ ok: boolean }>(`/images?key=${encodeURIComponent(key)}`, {
      method: 'DELETE',
    }),
};

