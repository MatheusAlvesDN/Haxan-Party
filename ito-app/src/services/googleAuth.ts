// Login com Google — versão APP (Capacitor, login nativo do Android via @capgo/capacitor-social-login).
// O ito-web tem uma versão própria deste arquivo (Google Identity Services);
// ambas expõem a mesma interface: isGoogleAuthAvailable(), renderGoogleButton(), signInWithGoogle().
import { Capacitor } from '@capacitor/core';
import { SocialLogin } from '@capgo/capacitor-social-login';

// Client ID do tipo "Web application" — no Android é usado como serverClientId,
// então o ID token emitido tem esse client ID como audience (o backend valida isso).
const WEB_CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

let initialized: Promise<void> | null = null;
function init() {
  if (!initialized) {
    initialized = SocialLogin.initialize({ google: { webClientId: WEB_CLIENT_ID, mode: 'online' } }).catch((err) => {
      initialized = null;
      throw err;
    });
  }
  return initialized;
}

export const isGoogleAuthAvailable = () => !!WEB_CLIENT_ID && Capacitor.isNativePlatform();

/** No app o login é por botão próprio + fluxo nativo; mantido só pela interface comum. */
export async function renderGoogleButton(_el: HTMLElement, _onIdToken: (idToken: string) => void) {}

/** Abre o seletor de contas nativo do Android e retorna o ID token (ou null se cancelado). */
export async function signInWithGoogle(): Promise<string | null> {
  await init();
  const res = await SocialLogin.login({ provider: 'google', options: { scopes: ['email', 'profile'] } });
  const result = res.result as { idToken?: string | null };
  return result.idToken ?? null;
}

export const usesRenderedGoogleButton = false;
