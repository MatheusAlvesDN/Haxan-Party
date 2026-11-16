import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Loader2, ChevronLeft } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { isNetworkError } from '../services/api';
import { isGoogleAuthAvailable, renderGoogleButton, signInWithGoogle, usesRenderedGoogleButton } from '../services/googleAuth';
import { HaxanLogo } from '../components/common/HaxanLogo';

interface Props {
  /** Quando presente, a tela foi aberta a partir do perfil (convidado criando conta). */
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

  const run = async (kind: 'form' | 'guest' | 'google', fn: () => Promise<void>, successMsg?: string) => {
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
    renderGoogleButton(googleRef.current, (idToken) => run('google', () => loginWithGoogle(idToken), 'Conectado com Google!')).catch(
      () => {},
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'login') {
      run('form', () => login(email.trim(), password), 'Bem-vindo de volta!');
    } else {
      run('form', () => register(email.trim(), password, displayName.trim() || undefined), 'Conta criada com sucesso!');
    }
  };

  const handleNativeGoogle = () =>
    run('google', async () => {
      const idToken = await signInWithGoogle();
      if (!idToken) throw new Error('Login com Google cancelado.');
      await loginWithGoogle(idToken);
    }, 'Conectado com Google!');

  return (
    <div className="flex-1 flex flex-col lg:flex-row w-full h-full min-h-screen bg-[#F0F4FA] overflow-y-auto lg:overflow-hidden relative text-slate-800 font-sans">
      {onClose && (
        <button
          onClick={onClose}
          aria-label="Voltar"
          className="absolute top-4 left-4 z-40 w-11 h-11 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-200 text-slate-700 hover:text-[#1D4ED8] transition-colors"
        >
          <ChevronLeft size={24} />
        </button>
      )}

      {/* Coluna da Esquerda: Logo, Slogan e Ilustração Original */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10 lg:p-12 relative z-10 shrink-0">
        <div className="space-y-4">
          <div className="pt-2">
            <HaxanLogo size="xl" stacked={true} />
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#1D4ED8] max-w-sm leading-tight">
            Boas risadas aproximam pessoas.
          </h2>
        </div>

        <div className="my-auto py-6 flex items-center justify-center lg:justify-start">
          <img
            src="/assets/illustrations/hero-kids-table.png"
            alt="Amigos jogando Häxan Party"
            className="w-full max-w-md lg:max-w-lg object-contain drop-shadow-md rounded-2xl select-none pointer-events-none"
          />
        </div>

        <div className="hidden lg:block text-xs font-semibold text-slate-400">
          Häxan Party • Jogar • Conectar • Rir • Sempre
        </div>
      </div>

      {/* Coluna da Direita: Card de Autenticação */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-10 lg:overflow-y-auto">
        <div className="w-full max-w-[440px] bg-white rounded-[2rem] shadow-[0_12px_45px_rgba(29,78,216,0.07)] border border-slate-100 p-6 sm:p-8 animate-fade-in">
          {/* Abas: Entrar | Criar conta */}
          <div className="flex border-b border-slate-200/80 mb-6">
            <button
              type="button"
              onClick={() => { setTab('login'); setError(''); }}
              className={`flex-1 pb-3 text-base sm:text-lg font-black transition-all relative ${
                tab === 'login'
                  ? 'text-[#1D4ED8]'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              Entrar
              {tab === 'login' && (
                <span className="absolute bottom-0 left-0 w-full h-[3px] bg-[#1D4ED8] rounded-t-full" />
              )}
            </button>
            <button
              type="button"
              onClick={() => { setTab('register'); setError(''); }}
              className={`flex-1 pb-3 text-base sm:text-lg font-black transition-all relative ${
                tab === 'register'
                  ? 'text-[#1D4ED8]'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
            >
              Criar conta
              {tab === 'register' && (
                <span className="absolute bottom-0 left-0 w-full h-[3px] bg-[#1D4ED8] rounded-t-full" />
              )}
            </button>
          </div>

          {error && (
            <div className="mb-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm font-semibold rounded-xl p-3 animate-shake">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'register' && (
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 ml-1">
                  Seu Nome ou Apelido
                </label>
                <input
                  type="text"
                  required
                  placeholder="Como quer ser chamado?"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-[#EEF2F8] border border-slate-200/80 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#1D4ED8] focus:bg-white transition-all"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 ml-1">
                E-mail
              </label>
              <input
                type="email"
                required
                autoComplete="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#EEF2F8] border border-slate-200/80 rounded-2xl px-4 py-3 text-sm font-semibold text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#1D4ED8] focus:bg-white transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase tracking-wider mb-1.5 ml-1">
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
                  className="w-full bg-[#EEF2F8] border border-slate-200/80 rounded-2xl pl-4 pr-11 py-3 text-sm font-semibold text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#1D4ED8] focus:bg-white transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ocultar senha' : 'Ver senha'}
                  className="absolute right-3.5 text-slate-400 hover:text-slate-600 p-1"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy !== null}
              className="w-full bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-300 text-white font-black text-sm uppercase tracking-wide py-3.5 rounded-2xl shadow-[0_4px_14px_0_rgba(29,78,216,0.39)] transition-all active:scale-[0.98] flex items-center justify-center gap-2 mt-2 cursor-pointer"
            >
              {busy === 'form' ? (
                <Loader2 className="animate-spin" size={20} />
              ) : tab === 'login' ? (
                'Entrar'
              ) : (
                'Criar conta'
              )}
            </button>
          </form>

          {/* Divisor "ou" */}
          <div className="my-5 flex items-center gap-3">
            <div className="flex-1 h-[1px] bg-slate-200"></div>
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">ou</span>
            <div className="flex-1 h-[1px] bg-slate-200"></div>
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
                className="w-full bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-700 font-bold text-sm py-3 rounded-2xl shadow-xs transition-all active:scale-[0.98] flex items-center justify-center gap-2.5 cursor-pointer"
              >
                {busy === 'google' ? (
                  <Loader2 className="animate-spin text-slate-500" size={18} />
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
                onClick={() => run('guest', continueAsGuest, 'Bem-vindo ao Häxan Party!')}
                disabled={busy !== null}
                className="w-full bg-[#EBF2FA] hover:bg-[#DEE8F5] text-[#1D4ED8] font-bold text-sm py-3 rounded-2xl transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
              >
                {busy === 'guest' ? (
                  <Loader2 className="animate-spin text-[#1D4ED8]" size={18} />
                ) : (
                  'Jogar como convidado'
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
