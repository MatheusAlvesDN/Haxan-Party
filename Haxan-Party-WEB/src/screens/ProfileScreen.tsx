import { useEffect, useState } from 'react';
import { ChevronLeft, LogOut, Trophy, Gamepad2, Pencil, Check, ShieldAlert, Loader2, Trash2, Users, ChevronRight, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { api, type MatchHistoryItem, type Stats } from '../services/api';
import { cloudSync } from '../services/cloudSync';
import { getAvatarUrl, getPlayerAvatar } from '../utils/avatarService';
import { AvatarPickerModal } from '../components/common/AvatarPickerModal';
import { FriendsModal } from '../components/friends/FriendsModal';
import { AuthScreen } from './AuthScreen';
import { HaxanLogo } from '../components/common/HaxanLogo';

const MODE_LABEL: Record<string, string> = {
  classic: 'ITO Clássico',
  impostor: 'Impostor',
  whoami: 'Quem Sou Eu?',
  whatdoyouknow: 'O Que Você Sabe?',
  translator: 'Telefone Sem Fio',
};

export function ProfileScreen({ onBack }: { onBack: () => void }) {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [matches, setMatches] = useState<MatchHistoryItem[] | null>(null);
  const [editingName, setEditingName] = useState(false);
  const [name, setName] = useState(user?.displayName ?? '');
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [friendsOpen, setFriendsOpen] = useState(false);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!user) return;
    Promise.all([api.me.stats(), api.me.matches(15)])
      .then(([s, m]) => {
        setStats(s);
        setMatches(m);
      })
      .catch(() => setLoadError(true));
  }, [user?.id]);

  if (showUpgrade) return <AuthScreen onClose={() => setShowUpgrade(false)} />;

  if (!user) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#F0F4FA] p-8 text-center gap-4">
        <p className="text-slate-500 font-medium">Você não está conectado.</p>
        <button onClick={logout} className="bg-[#1D4ED8] text-white font-bold px-6 py-3 rounded-2xl">
          Entrar ou criar conta
        </button>
        <button onClick={onBack} className="text-slate-500 font-bold text-sm">
          Voltar
        </button>
      </div>
    );
  }

  const avatar = user.avatar || getPlayerAvatar(user.displayName);

  const saveName = async () => {
    const v = name.trim();
    setEditingName(false);
    if (!v || v === user.displayName) return;
    try {
      await cloudSync.updateProfile({ displayName: v });
      localStorage.setItem('ito_player_name', v);
      toast.success('Nome atualizado!');
    } catch {
      toast.error('Não foi possível salvar o nome.');
      setName(user.displayName);
    }
  };

  const saveAvatar = async (newAvatar: string) => {
    try {
      await cloudSync.updateProfile({ avatar: newAvatar });
      localStorage.setItem('ito_player_avatar', newAvatar);
      localStorage.setItem('ito_user_avatar', newAvatar);
    } catch {
      toast.error('Não foi possível salvar o avatar.');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Excluir sua conta e todo o seu histórico? Esta ação não pode ser desfeita.')) return;
    try {
      await api.me.delete();
      await logout();
      toast.success('Conta excluída.');
    } catch {
      toast.error('Não foi possível excluir a conta.');
    }
  };

  return (
    <div className="flex-1 flex flex-col lg:flex-row bg-[#F0F4FA] h-full w-full overflow-y-auto lg:overflow-hidden text-slate-800 font-sans">
      {/* Botão Voltar Mobile */}
      <div className="lg:hidden px-6 py-4 flex items-center gap-3 bg-white/80 border-b border-slate-200/50 backdrop-blur-xl pt-safe shrink-0">
        <button
          onClick={onBack}
          aria-label="Voltar"
          className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:text-[#1D4ED8]"
        >
          <ChevronLeft size={22} />
        </button>
        <h1 className="font-bold text-lg">Perfil</h1>
      </div>

      {/* Coluna 1 (Esquerda): Sidebar e Ilustração 3D do Garoto (Página 2) */}
      <div className="hidden lg:flex flex-col justify-between w-80 bg-white border-r border-slate-200/80 p-8 shrink-0 z-20">
        <div className="space-y-6">
          <HaxanLogo size="md" />

          <nav className="space-y-1.5 pt-4">
            <button
              onClick={onBack}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm text-slate-600 hover:bg-slate-50 transition-all cursor-pointer"
            >
              <Gamepad2 size={20} />
              Início
            </button>

            <button
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm bg-[#EBF2FA] text-[#1D4ED8] transition-all cursor-pointer"
            >
              <Users size={20} />
              Perfil
            </button>

            <button
              onClick={() => setFriendsOpen(true)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm text-slate-600 hover:bg-slate-50 transition-all cursor-pointer"
            >
              <Users size={20} />
              Meus Amigos
            </button>

            <button
              onClick={onBack}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm text-slate-600 hover:bg-slate-50 transition-all cursor-pointer"
            >
              <Gamepad2 size={20} />
              Jogar
            </button>
          </nav>
        </div>

        <div className="pt-4 flex justify-center">
          <img
            src="/assets/illustrations/boy-laptop.png"
            alt="Jogador no notebook"
            className="w-56 object-contain drop-shadow-md select-none pointer-events-none"
          />
        </div>
      </div>

      {/* Coluna 2 (Centro): Card Principal do Perfil */}
      <div className="flex-1 p-4 sm:p-6 lg:p-8 flex justify-center lg:overflow-y-auto">
        <div className="w-full max-w-md space-y-6">
          {/* Card Central */}
          <div className="bg-white rounded-[2rem] shadow-[0_10px_35px_rgba(29,78,216,0.06)] border border-slate-100 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-black text-slate-800">Perfil</h2>
              <button
                onClick={() => setEditingName(true)}
                className="bg-[#EBF2FA] hover:bg-[#DEE8F5] text-[#1D4ED8] font-bold text-xs px-3.5 py-1.5 rounded-full flex items-center gap-1.5 transition-all"
              >
                <Pencil size={12} /> Editar
              </button>
            </div>

            {/* Avatar em Círculo com Badge */}
            <div className="flex flex-col items-center mb-6">
              <div className="relative mb-3">
                <div className="w-24 h-24 rounded-full overflow-hidden bg-slate-50 border-4 border-white shadow-md">
                  <img src={getAvatarUrl(avatar)} alt="Avatar" className="w-full h-full object-cover" />
                </div>
                <button
                  onClick={() => setAvatarOpen(true)}
                  className="absolute bottom-0 right-0 w-8 h-8 bg-[#1D4ED8] text-white rounded-full flex items-center justify-center border-2 border-white shadow-xs cursor-pointer hover:bg-blue-700 transition-colors"
                  title="Trocar avatar"
                >
                  <Pencil size={14} />
                </button>
              </div>

              {editingName ? (
                <div className="flex gap-2 w-full max-w-xs justify-center">
                  <input
                    autoFocus
                    value={name}
                    maxLength={40}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && saveName()}
                    className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 text-base font-bold text-center outline-none focus:border-[#1D4ED8]"
                  />
                  <button onClick={saveName} className="w-8 h-8 bg-[#1D4ED8] text-white rounded-xl flex items-center justify-center shrink-0">
                    <Check size={16} />
                  </button>
                </div>
              ) : (
                <h3 className="text-xl font-black text-slate-800">{user.displayName}</h3>
              )}

              {/* Código de amigo */}
              {user.friendCode && (
                <div className="mt-2 bg-[#F0F4FA] rounded-2xl px-4 py-2 flex items-center gap-3">
                  <span className="text-xs text-slate-500 font-semibold">Código de amigo</span>
                  <span className="font-black text-[#1D4ED8] text-sm font-mono">{user.friendCode}</span>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(user.friendCode || '');
                      toast.success('Código de amigo copiado!');
                    }}
                    className="text-slate-400 hover:text-[#1D4ED8] p-1"
                    title="Copiar código"
                  >
                    <Copy size={14} />
                  </button>
                </div>
              )}
            </div>

            {/* Estatísticas Reais */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              <div className="bg-[#F0F4FA] rounded-2xl p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-[#1D4ED8] flex items-center justify-center shrink-0">
                  <Gamepad2 size={20} />
                </div>
                <div>
                  <span className="text-2xl font-black text-slate-800">{stats?.totals.played ?? '0'}</span>
                  <p className="text-xs text-slate-500 font-bold">Partidas</p>
                </div>
              </div>

              <div className="bg-[#F0F4FA] rounded-2xl p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-100 text-[#F97316] flex items-center justify-center shrink-0">
                  <Trophy size={20} />
                </div>
                <div>
                  <span className="text-2xl font-black text-slate-800">{stats?.totals.wins ?? '0'}</span>
                  <p className="text-xs text-slate-500 font-bold">Vitórias</p>
                </div>
              </div>
            </div>

            {/* Histórico Recente Real */}
            <div>
              <div className="flex justify-between items-center mb-3">
                <h4 className="font-bold text-slate-800 text-sm">Histórico recente</h4>
                <span className="text-xs text-[#1D4ED8] font-bold cursor-pointer">Ver tudo</span>
              </div>

              {loadError && <p className="text-xs text-slate-400">Não foi possível carregar o histórico.</p>}
              {!matches && !loadError && (
                <div className="flex justify-center py-4 text-slate-400">
                  <Loader2 className="animate-spin" size={20} />
                </div>
              )}
              {matches?.length === 0 && <p className="text-xs text-slate-400 py-2">Nenhuma partida registrada ainda.</p>}

              <div className="space-y-2">
                {matches?.slice(0, 5).map((m) => {
                  const me = m.players.find((p) => p.userId === user.id);
                  const playerNames = m.players.map((p) => p.name).join(', ');
                  return (
                    <div key={m.id} className="bg-[#F8FAFD] rounded-xl p-3 flex items-center justify-between border border-slate-100">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Users size={16} className="text-slate-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-700 truncate">Com {playerNames}</p>
                          <p className="text-[10px] text-slate-400">{MODE_LABEL[m.gameMode] ?? m.gameMode}</p>
                        </div>
                      </div>

                      {me?.won != null && (
                        <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${me.won ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-orange-700'}`}>
                          {me.won ? 'Vitória' : 'Derrota'}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Coluna 3 (Direita): Ações de Conta e Amigos (Página 2 do PDF) */}
      <div className="w-full lg:w-80 p-4 sm:p-6 lg:p-8 space-y-4 shrink-0 lg:overflow-y-auto">
        {/* Card Meus Amigos */}
        <button
          onClick={() => setFriendsOpen(true)}
          className="w-full bg-white rounded-3xl p-5 shadow-sm border border-slate-100 flex items-center justify-between hover:border-[#1D4ED8]/30 transition-all text-left cursor-pointer active:scale-98"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
              <Users size={22} />
            </div>
            <div>
              <h4 className="font-bold text-slate-800 text-base leading-tight">Meus Amigos</h4>
              <p className="text-xs text-slate-400 font-medium">Ver amigos e pedidos.</p>
            </div>
          </div>
          <ChevronRight size={18} className="text-slate-300" />
        </button>

        {/* Card Conta de Convidado (Se for convidado) */}
        {user.isGuest && (
          <div className="bg-[#FFF8ED] rounded-3xl p-5 border border-amber-200/80 shadow-sm space-y-3">
            <div className="flex items-center gap-3 text-amber-700 font-bold text-sm">
              <ShieldAlert size={20} />
              <span>Conta de convidado</span>
            </div>
            <p className="text-xs text-amber-800 leading-relaxed font-medium">
              Você ainda está jogando como convidado. Crie uma conta para salvar seu progresso, adicionar amigos e jogar em mais dispositivos.
            </p>
            <button
              onClick={() => setShowUpgrade(true)}
              className="w-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-xs py-3 rounded-2xl shadow-sm transition-all active:scale-95"
            >
              Criar conta
            </button>
          </div>
        )}

        {/* Sair da Conta */}
        <button
          onClick={logout}
          className="w-full bg-white rounded-3xl p-4 shadow-sm border border-slate-100 flex items-center justify-between hover:bg-slate-50 text-slate-700 font-bold text-sm transition-all cursor-pointer active:scale-98"
        >
          <div className="flex items-center gap-3">
            <LogOut size={18} className="text-slate-400" />
            <span>Sair da conta</span>
          </div>
          <ChevronRight size={18} className="text-slate-300" />
        </button>

        {/* Excluir Conta */}
        {!user.isGuest && (
          <button
            onClick={handleDelete}
            className="w-full bg-[#FFF1F2] rounded-3xl p-4 border border-rose-100 flex items-center justify-between text-rose-600 font-bold text-sm transition-all hover:bg-rose-100/50 cursor-pointer active:scale-98"
          >
            <div className="flex items-center gap-3">
              <Trash2 size={18} />
              <span>Excluir conta</span>
            </div>
            <ChevronRight size={18} className="text-rose-300" />
          </button>
        )}
      </div>

      <AvatarPickerModal isOpen={avatarOpen} onClose={() => setAvatarOpen(false)} currentAvatar={avatar} playerName={user.displayName} onSave={saveAvatar} />
      <FriendsModal isOpen={friendsOpen} onClose={() => setFriendsOpen(false)} />
    </div>
  );
}
