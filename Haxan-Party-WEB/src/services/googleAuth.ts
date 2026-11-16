// Login com Google — versão WEB (Google Identity Services).
// O ito-app tem uma versão própria deste arquivo usando o plugin nativo do Capacitor;
// ambas expõem a mesma interface: isGoogleAuthAvailable() e renderGoogleButton()/signInWithGoogle().

const CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const GIS_SRC = 'https://accounts.google.com/gsi/client';

declare global {
  interface Window {
    google?: any;
  }
}

let loader: Promise<void> | null = null;
function loadGis(): Promise<void> {
  if (window.google?.accounts?.id) return Promise.resolve();
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = GIS_SRC;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        loader = null;
        reject(new Error('Falha ao carregar o login do Google'));
      };
      document.head.appendChild(s);
    });
  }
  return loader;
}

export const isGoogleAuthAvailable = () => !!CLIENT_ID;

/** Web: renderiza o botão oficial do Google no elemento e chama onIdToken ao concluir. */
export async function renderGoogleButton(el: HTMLElement, onIdToken: (idToken: string) => void) {
  if (!CLIENT_ID) return;
  await loadGis();
  window.google.accounts.id.initialize({
    client_id: CLIENT_ID,
    callback: (resp: { credential?: string }) => resp.credential && onIdToken(resp.credential),
    ux_mode: 'popup',
  });
  window.google.accounts.id.renderButton(el, {
    theme: 'outline',
    size: 'large',
    shape: 'pill',
    text: 'continue_with',
    width: Math.min(el.clientWidth || 320, 400),
    locale: 'pt-BR',
  });
}

/** Na web o fluxo é pelo botão renderizado; este método existe para manter a interface igual ao app. */
export async function signInWithGoogle(): Promise<string | null> {
  return null;
}

export const usesRenderedGoogleButton = true;
