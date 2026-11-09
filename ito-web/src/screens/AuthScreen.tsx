// Tela de entrada: login, cadastro, Google ou convidado.
// Também é usada (com onClose) para um convidado criar/vincular uma conta sem perder os dados.
// Arquivo compartilhado entre ito-web e ito-app — mantenha os dois iguais.
import { useEffect, useRef, useState } from 'react';
import { Sparkles, Mail, Lock, User, ChevronLeft, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { isNetworkError } from '../services/api';
import { isGoogleAuthAvailable, renderGoogleButton, signInWithGoogle, usesRenderedGoogleButton } from '../services/googleAuth';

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
        setError('Não foi possível conectar ao servidor. Verifique sua internet.');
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
    if (tab === 'login') run('form', () => login(email.trim(), password), 'Bem-vindo de volta!');
    else run('form', () => register(email.trim(), password, displayName.trim() || undefined), 'Conta criada!');
  };

  const handleNativeGoogle = () =>
    run('google', async () => {
      const idToken = await signInWithGoogle();
      if (!idToken) throw new Error('Login com Google cancelado.');
      await loginWithGoogle(idToken);
    }, 'Conectado com Google!');

  const inputCls =
    'w-full bg-slate-50 border border-slate-200 rounded-2xl pl-11 pr-4 py-3.5 text-sm font-medium text-slate-700 placeholder:text-slate-400 outline-none focus:border-party-blue focus:bg-white transition-colors';

  return (
    <div className="flex-1 flex flex-col bg-[#F5F7FB] h-full overflow-y-auto text-slate-800 font-sans">
      <div className="w-full max-w-md mx-auto px-6 pt-safe pb-10 flex flex-col flex-1">
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Voltar"
            className="mt-4 w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:text-party-blue"
          >
            <ChevronLeft size={22} />
          </button>
        )}

        <div className="mt-10 mb-8 text-center">
          <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-[#3B82F6] to-[#2563EB] text-white flex items-center justify-center shadow-soft mb-4">
            <Sparkles size={30} />
          </div>
          <h1 className="text-2xl font-black text-slate-800">{onClose ? 'Salve seu progresso' : 'Party Games'}</h1>
          <p className="text-sm text-slate-500 font-medium mt-1">
            {onClose
              ? 'Crie uma conta para guardar seus temas, jogadores e histórico em qualquer dispositivo.'
              : 'Entre para salvar seus temas, jogadores e histórico.'}
          </p>
        </div>

        <div className="bg-white rounded-3xl shadow-card border border-slate-100 p-5">
          <div className="grid grid-cols-2 gap-1 bg-slate-100 rounded-full p-1 mb-5">
            {(['login', 'register'] as const).map((t) => (
              <button
                key={t}
                onClick={() => {
                  setTab(t);
                  setError('');
                }}
                className={`py-2 rounded-full text-sm font-bold transition-colors ${tab === t ? 'bg-white text-party-blue shadow-sm' : 'text-slate-500'}`}
              >
                {t === 'login' ? 'Entrar' : 'Criar conta'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {tab === 'register' && (
              <div className="relative">
                <User size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input className={inputCls} placeholder="Seu nome" value={displayName} maxLength={40} onChange={(e) => setDisplayName(e.target.value)} />
              </div>
            )}
            <div className="relative">
              <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className={inputCls}
                type="email"
                autoComplete="email"
                placeholder="Email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="relative">
              <Lock size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className={inputCls}
                type="password"
                autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                placeholder={tab === 'login' ? 'Senha' : 'Senha (mín. 8 caracteres)'}
                required
                minLength={tab === 'register' ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {error && <p className="text-sm text-rose-500 font-medium px-1">{error}</p>}

            <button
              type="submit"
              disabled={!!busy}
              className="w-full bg-party-blue hover:bg-blue-600 disabled:opacity-60 text-white font-black py-3.5 rounded-2xl shadow-soft transition-colors flex items-center justify-center gap-2"
            >
              {busy === 'form' && <Loader2 size={18} className="animate-spin" />}
              {tab === 'login' ? 'Entrar' : 'Criar conta'}
            </button>
          </form>

          {isGoogleAuthAvailable() && (
            <>
              <div className="flex items-center gap-3 my-5 text-xs font-bold text-slate-400 uppercase tracking-wider">
                <div className="flex-1 h-px bg-slate-200" />
                ou
                <div className="flex-1 h-px bg-slate-200" />
              </div>
              {usesRenderedGoogleButton ? (
                <div ref={googleRef} className="flex justify-center min-h-[44px]" />
              ) : (
                <button
                  onClick={handleNativeGoogle}
                  disabled={!!busy}
                  className="w-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold py-3.5 rounded-2xl transition-colors flex items-center justify-center gap-2"
                >
                  {busy === 'google' ? <Loader2 size={18} className="animate-spin" /> : <span className="font-black text-lg leading-none">G</span>}
                  Continuar com Google
                </button>
              )}
            </>
          )}
        </div>

        {!onClose && (
          <div className="mt-6 space-y-3">
            <button
              onClick={() => run('guest', () => continueAsGuest())}
              disabled={!!busy}
              className="w-full bg-white border border-slate-200 hover:border-party-blue text-slate-700 font-bold py-3.5 rounded-2xl transition-colors flex items-center justify-center gap-2"
            >
              {busy === 'guest' && <Loader2 size={18} className="animate-spin" />}
              Jogar como convidado
            </button>
            <p className="text-xs text-center text-slate-400 font-medium px-4">
              Como convidado seus dados ficam salvos neste dispositivo e você pode criar uma conta depois sem perdê-los.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
