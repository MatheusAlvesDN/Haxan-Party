// Sessão do usuário (tokens + dados básicos), persistida em localStorage.
// Arquivo compartilhado entre ito-web e ito-app — mantenha os dois iguais.

export type SessionUser = {
  id: string;
  email: string | null;
  displayName: string;
  avatar: string | null;
  friendCode?: string;
  isGuest: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
  createdAt: number;
};

export type Session = {
  accessToken: string;
  refreshToken: string;
  user: SessionUser;
};

const KEY = 'ito_session_v1';
type Listener = (s: Session | null) => void;
const listeners = new Set<Listener>();

let current: Session | null = (() => {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
})();

export const session = {
  get(): Session | null {
    return current;
  },
  set(s: Session | null) {
    current = s;
    try {
      if (s) localStorage.setItem(KEY, JSON.stringify(s));
      else localStorage.removeItem(KEY);
    } catch {}
    listeners.forEach((l) => l(s));
  },
  updateUser(user: SessionUser) {
    if (current) session.set({ ...current, user });
  },
  subscribe(l: Listener) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
};
