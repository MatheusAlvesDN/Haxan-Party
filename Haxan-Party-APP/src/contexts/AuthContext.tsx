// Estado de autenticação da aplicação.
// Arquivo compartilhado entre ito-web e ito-app — mantenha os dois iguais.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, isNetworkError } from '../services/api';
import { session, type Session, type SessionUser } from '../services/session';
import { cloudSync } from '../services/cloudSync';

type AuthState = {
  user: SessionUser | null;
  ready: boolean;
  continueAsGuest: (displayName?: string) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName?: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

async function afterLogin() {
  // não bloqueia a UI: sincroniza em segundo plano
  try {
    await cloudSync.migrateLegacyLocalData();
  } catch (err) {
    console.warn('Falha ao migrar dados locais', err);
  }
  try {
    await cloudSync.pullAll();
  } catch (err) {
    console.warn('Falha ao sincronizar dados da conta', err);
  }
  window.dispatchEvent(new CustomEvent('ito-cloud-synced'));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(() => session.get()?.user ?? null);
  const [ready, setReady] = useState(false);

  useEffect(() => session.subscribe((s) => setUser(s?.user ?? null)), []);

  // Na abertura: valida a sessão salva (se o servidor estiver fora, segue com os dados em cache).
  useEffect(() => {
    (async () => {
      if (session.get()) {
        try {
          session.updateUser(await api.me.get());
          void afterLogin();
        } catch (err) {
          if (!isNetworkError(err) && (err as { status?: number }).status === 401) session.set(null);
        }
      }
      setReady(true);
    })();
  }, []);

  const start = useCallback(async (p: Promise<Session>) => {
    const s = await p;
    session.set(s);
    void afterLogin();
  }, []);

  const value: AuthState = {
    user,
    ready,
    continueAsGuest: (displayName) => start(api.auth.guest(displayName)),
    login: (email, password) => start(api.auth.login(email, password)),
    register: (email, password, displayName) => start(api.auth.register(email, password, displayName)),
    loginWithGoogle: (idToken) => start(api.auth.google(idToken)),
    logout: async () => {
      const s = session.get();
      if (s) {
        try {
          await api.auth.logout(s.refreshToken);
        } catch {}
      }
      session.set(null);
      for (const k of ['ito_saved_players', 'ito_player_avatars', 'ito_player_name', 'ito_player_avatar', 'ito_user_avatar']) {
        try {
          localStorage.removeItem(k);
        } catch {}
      }
      try {
        sessionStorage.removeItem('ito_last_room');
      } catch {}
    },
    refreshUser: async () => {
      session.updateUser(await api.me.get());
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return ctx;
}
