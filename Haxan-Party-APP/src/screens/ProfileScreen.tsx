// Perfil: nome/avatar, estatísticas, histórico de partidas e gestão da conta.
// Arquivo compartilhado entre ito-web e ito-app — mantenha os dois iguais.
import { useEffect, useState } from 'react';
import { ChevronLeft, LogOut, Trophy, Gamepad2, Pencil, Check, ShieldAlert, Loader2, UserPlus, Trash2, Users, ChevronRight, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../contexts/AuthContext';
import { api, type MatchHistoryItem, type Stats } from '../services/api';
import { cloudSync } from '../services/cloudSync';
import { getAvatarUrl, getPlayerAvatar } from '../utils/avatarService';
import { AvatarPickerModal } from '../components/common/AvatarPickerModal';
import { FriendsModal } from '../components/friends/FriendsModal';
import { AuthScreen } from './AuthScreen';

const MODE_LABEL: Record<string, string> = {
  classic: 'ITO Clássico',
  impostor: 'Impostor',
  whoami: 'Quem Sou Eu?',
  whatdoyouknow: 'O Que Você Sabe?',
  translator: 'Telefone Sem Fio',
  playedwith: 'Joguei Com',
};

const formatDate = (unix: number) =>
  new Date(unix * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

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
      <div className="flex-1 flex flex-col items-center justify-center bg-[#F5F7FB] p-8 text-center gap-4">
        <p className="text-slate-500 font-medium">Você não está conectado.</p>
        <button onClick={logout} className="bg-party-blue text-white font-bold px-6 py-3 rounded-2xl">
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
    if (!window.confirm('Excluir sua conta e todos os seus temas, jogadores e histórico? Esta ação não pode ser desfeita.')) return;
    try {
      await api.me.delete();
      await logout();
      toast.success('Conta excluída.');
    } catch {
      toast.error('Não foi possível excluir a conta.');
    }
  };

  return (
    <div className="flex-1 flex flex-col bg-[#F5F7FB] h-full overflow-hidden text-slate-800 font-sans">
      <div className="px-6 py-4 flex items-center gap-3 bg-[#F5F7FB]/90 border-b border-slate-200/50 backdrop-blur-xl pt-safe shrink-0">
        <button
          onClick={onBack}
          aria-label="Voltar"
          className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-100 text-slate-600 hover:text-party-blue"
        >
          <ChevronLeft size={22} />
        </button>
        <h1 className="font-bold text-lg">Perfil</h1>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-5 max-w-md mx-auto w-full" style={{ paddingBottom: 'max(3rem, env(safe-area-inset-bottom, 0px))' }}>
        {/* Cabeçalho do perfil */}
        <div className="bg-white rounded-3xl shadow-card border border-slate-100 p-5 flex items-center gap-4">
          <button onClick={() => setAvatarOpen(true)} className="relative w-16 h-16 rounded-full overflow-hidden bg-slate-50 border border-slate-100 shrink-0" aria-label="Trocar avatar">
            <img src={getAvatarUrl(avatar)} alt="Avatar" className="w-full h-full object-cover" />
            <span className="absolute bottom-0 right-0 w-5 h-5 bg-party-blue text-white rounded-full flex items-center justify-center border-2 border-white">
              <Pencil size={10} />
            </span>
          </button>
          <div className="flex-1 min-w-0">
            {editingName ? (
              <div className="flex gap-2">
                <input
                  autoFocus
                  value={name}
                  maxLength={40}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && saveName()}
                  className="flex-1 min-w-0 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm font-bold outline-none focus:border-party-blue"
                />
                <button onClick={saveName} className="w-9 h-9 bg-party-blue text-white rounded-xl flex items-center justify-center" aria-label="Salvar nome">
                  <Check size={16} />
                </button>
              </div>
            ) : (
              <button onClick={() => setEditingName(true)} className="flex items-center gap-2 group max-w-full">
                <span className="font-black text-lg truncate">{user.displayName}</span>
                <Pencil size={14} className="text-slate-400 group-hover:text-party-blue shrink-0" />
              </button>
            )}
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs text-slate-500 font-medium truncate">
                {user.isGuest ? 'Convidado' : user.email || 'Conta Google'}
              </span>
              {user.friendCode && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`#${user.friendCode}`);
                    toast.success('Código copiado!');
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-party-blue bg-blue-50 hover:bg-blue-100 px-2 py-0.5 rounded-md transition-colors"
                  title="Copiar código de amigo"
                >
                  #{user.friendCode}
                  <Copy size={11} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Botão de Amigos */}
        <button
          onClick={() => setFriendsOpen(true)}
          className="w-full bg-white rounded-3xl shadow-card border border-slate-100 p-4 flex items-center justify-between hover:border-party-blue/40 active:scale-[0.99] transition-all"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-party-blue/10 text-party-blue flex items-center justify-center">
              <Users size={22} />
            </div>
            <div className="text-left">
              <h3 className="font-bold text-slate-800 text-sm">Meus Amigos</h3>
              <p className="text-xs text-slate-400 font-medium">Ver amigos, pedidos e convites</p>
            </div>
          </div>
          <ChevronRight size={18} className="text-slate-400" />
        </button>

        {user.isGuest && (
          <div className="bg-amber-50 border border-amber-200 rounded-3xl p-4 flex gap-3">
            <ShieldAlert className="text-amber-500 shrink-0" size={22} />
            <div className="flex-1">
              <p className="text-sm font-bold text-amber-800">Você está como convidado</p>
              <p className="text-xs text-amber-700 mt-0.5">Crie uma conta para não perder seus temas e histórico se trocar de dispositivo.</p>
              <button onClick={() => setShowUpgrade(true)} className="mt-3 bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold px-4 py-2 rounded-xl flex items-center gap-2">
                <UserPlus size={16} /> Criar conta
              </button>
            </div>
          </div>
        )}

        {/* Estatísticas */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-white rounded-3xl shadow-card border border-slate-100 p-4">
            <Gamepad2 className="text-party-blue mb-2" size={20} />
            <p className="text-2xl font-black">{stats?.totals.played ?? '–'}</p>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Partidas</p>
          </div>
          <div className="bg-white rounded-3xl shadow-card border border-slate-100 p-4">
            <Trophy className="text-amber-500 mb-2" size={20} />
            <p className="text-2xl font-black">{stats?.totals.wins ?? '–'}</p>
            <p className="text-xs text-slate-500 font-bold uppercase tracking-wider">Vitórias</p>
          </div>
        </div>

        {stats && stats.byGame.length > 0 && (
          <div className="bg-white rounded-3xl shadow-card border border-slate-100 p-4 space-y-2">
            {stats.byGame.map((g) => (
              <div key={g.gameMode} className="flex items-center justify-between text-sm">
                <span className="font-bold text-slate-700">{MODE_LABEL[g.gameMode] ?? g.gameMode}</span>
                <span className="text-slate-500 font-medium">
                  {g.played} {g.played === 1 ? 'partida' : 'partidas'} · {g.wins} {g.wins === 1 ? 'vitória' : 'vitórias'}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Histórico */}
        <div>
          <h2 className="font-bold text-slate-800 mb-3 px-1">Últimas partidas</h2>
          {loadError && <p className="text-sm text-slate-500 px-1">Não foi possível carregar o histórico.</p>}
          {!matches && !loadError && (
            <div className="flex justify-center py-6 text-slate-400">
              <Loader2 className="animate-spin" />
            </div>
          )}
          {matches?.length === 0 && <p className="text-sm text-slate-500 px-1">Nenhuma partida ainda. Bora jogar!</p>}
          <div className="space-y-2">
            {matches?.map((m) => {
              const me = m.players.find((p) => p.userId === user.id);
              return (
                <div key={m.id} className="bg-white rounded-2xl border border-slate-100 shadow-sm p-3.5 flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-sm">{MODE_LABEL[m.gameMode] ?? m.gameMode}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {formatDate(m.endedAt)} · {m.players.map((p) => p.name).join(', ')}
                    </p>
                  </div>
                  {me?.won != null && (
                    <span className={`text-xs font-black px-2.5 py-1 rounded-full ${me.won ? 'bg-emerald-50 text-emerald-600' : 'bg-slate-100 text-slate-500'}`}>
                      {me.won ? 'Vitória' : 'Derrota'}
                    </span>
                  )}
                  {m.roomCode && <span className="text-[10px] font-bold text-party-blue bg-blue-50 px-2 py-1 rounded-full">Online</span>}
                </div>
              );
            })}
          </div>
        </div>

        {/* Conta */}
        <div className="pt-2 space-y-2">
          <button onClick={logout} className="w-full bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold py-3 rounded-2xl flex items-center justify-center gap-2">
            <LogOut size={18} /> {user.isGuest ? 'Sair (os dados do convidado serão perdidos)' : 'Sair'}
          </button>
          {!user.isGuest && (
            <button onClick={handleDelete} className="w-full text-rose-500 hover:text-rose-600 font-bold py-2 text-sm flex items-center justify-center gap-2">
              <Trash2 size={16} /> Excluir conta
            </button>
          )}
        </div>
      </div>

      <AvatarPickerModal isOpen={avatarOpen} onClose={() => setAvatarOpen(false)} currentAvatar={avatar} playerName={user.displayName} onSave={saveAvatar} />
      <FriendsModal isOpen={friendsOpen} onClose={() => setFriendsOpen(false)} />
    </div>
  );
}
