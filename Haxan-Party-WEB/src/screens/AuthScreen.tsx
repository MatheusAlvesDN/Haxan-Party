import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Loader2, ChevronLeft } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { isNetworkError } from '../services/api';
import {
  isGoogleAuthAvailable,
  renderGoogleButton,
  signInWithGoogle,
  usesRenderedGoogleButton,
} from '../services/googleAuth';
import { HaxanLogo } from '../components/common/HaxanLogo';

interface Props {
  onClose?: () => void;
}

export function AuthScreen({ onClose }: Props) {
  const { continueAsGuest, login, register, loginWithGoogle, user } = useAuth();
  const [tab, setTab] = useState<'login' | 'register'>(onClose ? 'register' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState(user?.isGuest ? user.displayName : '');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState<null | 'form' | 'guest' | 'google'>(null);
  const [error, setError] = useState('');
  const googleRef = useRef<HTMLDivElement>(null);

  const run = async (
    kind: 'form' | 'guest' | 'google',
    fn: () => Promise<void>,
    successMsg?: string
  ) => {
    setError('');
    setBusy(kind);
    try {
      await fn();
      if (successMsg) toast.success(successMsg);
      onClose?.();
    } catch (err) {
      if (isNetworkError(err)) {
        setError('Não foi possível conectar ao servidor. Verifique sua conexão.');
      } else {
        setError((err as Error).message || 'Algo deu errado.');
      }
    } finally {
      setBusy(null);
    }
  };

  useEffect(() => {
    if (!usesRenderedGoogleButton || !isGoogleAuthAvailable() || !googleRef.current) return;
    renderGoogleButton(googleRef.current, (idToken) =>
      run('google', () => loginWithGoogle(idToken), 'Conectado com Google!')
    ).catch(() => { });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'login') {
      run('form', () => login(email.trim(), password), 'Bem-vindo de volta!');
    } else {
      run(
        'form',
        () => register(email.trim(), password, displayName.trim() || undefined),
        'Conta criada com sucesso!'
      );
    }
  };

  const handleNativeGoogle = () =>
    run(
      'google',
      async () => {
        const idToken = await signInWithGoogle();
        if (!idToken) throw new Error('Login com Google cancelado.');
        await loginWithGoogle(idToken);
      },
      'Conectado com Google!'
    );

  return (
    <div className="flex-1 flex flex-col lg:flex-row w-full h-full min-h-screen bg-light-background overflow-y-auto lg:overflow-hidden relative text-ink font-body">
      {onClose && (
        <button
          onClick={onClose}
          aria-label="Voltar"
          className="absolute top-4 left-4 z-40 w-11 h-11 flex items-center justify-center rounded-full bg-light-surface shadow-sm border border-line text-ink hover:text-light-primary transition-colors cursor-pointer"
        >
          <ChevronLeft size={24} />
        </button>
      )}

      {/* Coluna da Esquerda: Logo, Slogan e Ilustração */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10 lg:p-12 relative z-10 shrink-0">
        <div className="space-y-4">
          <div className="pt-2">
            <HaxanLogo size="xl" />
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-soft text-light-primary font-label text-body-sm font-bold">
            <span className="w-2 h-2 rounded-full bg-success"></span>
            Servidor Brasil SA-1 · Online
          </div>
          <h2 className="font-headline text-headline-lg sm:text-display-lg font-extrabold text-ink max-w-md leading-tight">
            Boas risadas aproximam pessoas.
          </h2>
          <p className="text-body-md text-ink-2 max-w-md">
            Jogos rápidos e casuais de 5 a 15 minutos para jogar com sua party no celular ou no navegador.
          </p>
        </div>

        <div className="my-auto py-6 flex items-center justify-center lg:justify-start">
          <img
            src="/assets/illustrations/hero-kids-table.png"
            alt="Amigos jogando Haxan Party"
            className="w-full max-w-md lg:max-w-lg object-contain drop-shadow-md rounded-2xl select-none pointer-events-none"
          />
        </div>

        <div className="hidden lg:block text-body-sm font-semibold text-ink-2">
          Haxan Party © 2026 — Jogos rápidos e casuais com os amigos
        </div>
      </div>

      {/* Coluna da Direita: Card de Autenticação */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-10 lg:overflow-y-auto">
        <div className="w-full max-w-[440px] bg-light-surface rounded-3xl shadow-sm border-2 border-line p-6 sm:p-8 animate-fade-in">
          {/* Abas: Entrar | Criar conta */}
          <div className="flex border-b border-line mb-6">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`flex-1 pb-3 font-headline text-title-lg font-bold transition-all relative cursor-pointer ${tab === 'login' ? 'text-light-primary' : 'text-ink-2 hover:text-ink'
                }`}
            >
              Entrar
              {tab === 'login' && (
                <span className="absolute bottom-0 left-0 w-full h-[3px] bg-light-primary rounded-t-full" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
              }}
              className={`flex-1 pb-3 font-headline text-title-lg font-bold transition-all relative cursor-pointer ${tab === 'register' ? 'text-light-primary' : 'text-ink-2 hover:text-ink'
                }`}
            >
              Criar conta
              {tab === 'register' && (
                <span className="absolute bottom-0 left-0 w-full h-[3px] bg-light-primary rounded-t-full" />
              )}
            </button>
          </div>

          {error && (
            <div className="mb-4 bg-rose-50 border border-rose-200 text-danger text-body-sm font-semibold rounded-2xl p-3">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'register' && (
              <div>
                <label className="block text-body-sm font-bold text-ink-2 uppercase tracking-wider mb-1.5 ml-1">
                  Seu Nome ou Apelido
                </label>
                <input
                  type="text"
                  required
                  placeholder="Como quer ser chamado?"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-light-surface-2/60 border-2 border-line rounded-2xl px-4 py-3 text-body-md font-semibold text-ink placeholder:text-ink-2/60 outline-none focus:border-light-primary focus:bg-white transition-all"
                />
              </div>
            )}

            <div>
              <label className="block text-body-sm font-bold text-ink-2 uppercase tracking-wider mb-1.5 ml-1">
                E-mail
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-light-surface-2/60 border-2 border-line rounded-2xl px-4 py-3 text-body-md font-semibold text-ink placeholder:text-ink-2/60 outline-none focus:border-light-primary focus:bg-white transition-all"
              />
            </div>

            <div>
              <label className="block text-body-sm font-bold text-ink-2 uppercase tracking-wider mb-1.5 ml-1">
                Senha
              </label>
              <div className="relative flex items-center">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full bg-light-surface-2/60 border-2 border-line rounded-2xl pl-4 pr-11 py-3 text-body-md font-semibold text-ink placeholder:text-ink-2/60 outline-none focus:border-light-primary focus:bg-white transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Ver senha'}
                  className="absolute right-3.5 text-ink-2 hover:text-ink p-1 cursor-pointer"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy !== null}
              className="w-full bg-light-primary hover:brightness-110 disabled:opacity-50 text-white font-label text-label-md font-bold uppercase tracking-wide py-3.5 rounded-full shadow-[0_3px_0_#431393] active:translate-y-0.5 transition-all flex items-center justify-center gap-2 mt-2 cursor-pointer"
            >
              {busy === 'form' ? (
                <Loader2 className="animate-spin" size={20} />
              ) : tab === 'login' ? (
                'Entrar na Party'
              ) : (
                'Criar Conta'
              )}
            </button>
          </form>

          {/* Divisor "ou" */}
          <div className="my-5 flex items-center gap-3">
            <div className="flex-1 h-[1px] bg-line"></div>
            <span className="text-body-sm font-bold text-ink-2 uppercase tracking-wider">ou</span>
            <div className="flex-1 h-[1px] bg-line"></div>
          </div>

          <div className="space-y-3">
            {/* Google Sign-In */}
            {usesRenderedGoogleButton && isGoogleAuthAvailable() ? (
              <div className="w-full flex justify-center">
                <div ref={googleRef} className="w-full min-h-[44px] flex justify-center" />
              </div>
            ) : isGoogleAuthAvailable() ? (
              <button
                type="button"
                onClick={handleNativeGoogle}
                disabled={busy !== null}
                className="w-full bg-light-surface hover:bg-light-surface-2 border-2 border-line text-ink font-label font-bold text-label-md py-3 rounded-full shadow-xs transition-all flex items-center justify-center gap-2.5 cursor-pointer"
              >
                {busy === 'google' ? (
                  <Loader2 className="animate-spin text-ink-2" size={18} />
                ) : (
                  <>
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path
                        fill="#4285F4"
                        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                      />
                    </svg>
                    <span>Continuar com Google</span>
                  </>
                )}
              </button>
            ) : null}

            {/* Jogar como convidado */}
            {!onClose && (
              <button
                type="button"
                onClick={() => run('guest', continueAsGuest, 'Bem-vindo ao Haxan Party!')}
                disabled={busy !== null}
                className="w-full bg-primary-soft hover:bg-light-primary hover:text-white text-light-primary font-label font-bold text-label-md py-3 rounded-full transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {busy === 'guest' ? (
                  <Loader2 className="animate-spin" size={18} />
                ) : (
                  'Jogar como Convidado'
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
