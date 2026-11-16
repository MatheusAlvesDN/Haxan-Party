import { useEffect, useState } from 'react';
import { X, Trophy, Gamepad2, Copy, Check, UserPlus, Swords, Clock, Loader2, UserCheck } from 'lucide-react';
import { toast } from 'sonner';
import { api, type FriendProfileData } from '../../services/api';
import { getAvatarUrl } from '../../utils/avatarService';

interface FriendProfileModalProps {
  userId: string | null;
  onClose: () => void;
  onInviteToGame?: (friendId: string, friendName: string) => void;
  onFriendshipChanged?: () => void;
}

const MODE_NAMES: Record<string, string> = {
  classic: 'ITO Clássico',
  impostor: 'Impostor',
  whoami: 'Quem Sou Eu?',
  whatdoyouknow: 'O Que Você Sabe?',
  translator: 'Telefone Sem Fio',
};

const formatDate = (unix: number) =>
  new Date(unix * 1000).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });

export function FriendProfileModal({
  userId,
  onClose,
  onInviteToGame,
  onFriendshipChanged,
}: FriendProfileModalProps) {
  const [data, setData] = useState<FriendProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (!userId) return;
    setLoading(true);
    api.friends
      .getProfile(userId)
      .then(setData)
      .catch((err) => {
        toast.error((err as Error).message || 'Não foi possível carregar o perfil.');
        onClose();
      })
      .finally(() => setLoading(false));
  }, [userId, onClose]);

  if (!userId) return null;

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(`#${code}`);
    setCopied(true);
    toast.success('Código copiado!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAddFriend = async (code: string) => {
    setActionLoading(true);
    try {
      const res = await api.friends.request(code);
      toast.success(res.message);
      setData((prev) => (prev ? { ...prev, friendshipStatus: res.status as any } : null));
      onFriendshipChanged?.();
    } catch (err) {
      toast.error((err as Error).message || 'Erro ao enviar pedido.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-[#F5F7FB] w-full max-w-md rounded-3xl overflow-hidden shadow-2xl border border-white/60 flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Cabeçalho */}
        <div className="flex items-center justify-between px-6 py-4 bg-white/80 border-b border-slate-100">
          <h3 className="font-bold text-slate-800 text-lg">Perfil do Jogador</h3>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {loading || !data ? (
          <div className="flex-1 flex flex-col items-center justify-center p-12 text-slate-400 gap-3">
            <Loader2 className="animate-spin text-party-blue" size={32} />
            <p className="text-sm font-medium">Carregando perfil...</p>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Bloco de Informações Básicas */}
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex flex-col items-center text-center relative">
              <div className="w-20 h-20 rounded-full overflow-hidden bg-slate-50 shadow-md border-2 border-party-blue/20 mb-3">
                <img
                  src={getAvatarUrl(data.user.avatar || data.user.displayName)}
                  alt={data.user.displayName}
                  className="w-full h-full object-cover"
                />
              </div>

              <h2 className="text-xl font-black text-slate-800">{data.user.displayName}</h2>

              {data.user.friendCode && (
                <button
                  onClick={() => copyCode(data.user.friendCode!)}
                  className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-slate-500 bg-slate-100 hover:bg-slate-200 px-3 py-1 rounded-full transition-colors"
                  title="Copiar código de amigo"
                >
                  <span>#{data.user.friendCode}</span>
                  {copied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                </button>
              )}

              {/* Status de Amizade */}
              <div className="mt-4 flex items-center gap-2">
                {data.friendshipStatus === 'friends' && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                    <UserCheck size={14} /> Amigos
                  </span>
                )}
                {data.friendshipStatus === 'pending_sent' && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1 rounded-full">
                    <Clock size={14} /> Pedido Enviado
                  </span>
                )}
                {data.friendshipStatus === 'pending_received' && (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 px-3 py-1 rounded-full">
                    <UserPlus size={14} /> Pedido Recebido
                  </span>
                )}
                {data.friendshipStatus === 'none' && (
                  <button
                    disabled={actionLoading}
                    onClick={() => handleAddFriend(data.user.friendCode || data.user.id)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-white bg-party-blue hover:bg-blue-600 px-4 py-1.5 rounded-full shadow-sm transition-all active:scale-95 disabled:opacity-50"
                  >
                    <UserPlus size={14} /> Adicionar como Amigo
                  </button>
                )}
              </div>
            </div>

            {/* Ação rápida: Convidar para Jogo */}
            {data.friendshipStatus === 'friends' && onInviteToGame && (
              <button
                onClick={() => {
                  onClose();
                  onInviteToGame(data.user.id, data.user.displayName);
                }}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-bold py-3.5 px-4 rounded-2xl flex items-center justify-center gap-2 shadow-soft hover:brightness-110 active:scale-[0.98] transition-all"
              >
                <Swords size={18} />
                <span>Convidar para Jogar</span>
              </button>
            )}

            {/* Estatísticas Gerais */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-white rounded-2xl p-3.5 text-center shadow-sm border border-slate-100">
                <span className="text-2xl font-black text-slate-800">{data.stats.totals.played}</span>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">Partidas</p>
              </div>
              <div className="bg-white rounded-2xl p-3.5 text-center shadow-sm border border-slate-100">
                <span className="text-2xl font-black text-emerald-600">{data.stats.totals.wins}</span>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">Vitórias</p>
              </div>
              <div className="bg-white rounded-2xl p-3.5 text-center shadow-sm border border-slate-100">
                <span className="text-2xl font-black text-party-blue">
                  {data.stats.totals.played > 0
                    ? `${Math.round((data.stats.totals.wins / data.stats.totals.played) * 100)}%`
                    : '—'}
                </span>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mt-0.5">Taxa Vitória</p>
              </div>
            </div>

            {/* Desempenho por Jogo */}
            {data.stats.byGame.length > 0 && (
              <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Gamepad2 size={14} /> Jogos Mais Jogados
                </h4>
                <div className="space-y-2">
                  {data.stats.byGame.map((g) => (
                    <div key={g.gameMode} className="flex items-center justify-between text-sm py-1 border-b border-slate-50 last:border-0">
                      <span className="font-semibold text-slate-700">{MODE_NAMES[g.gameMode] || g.gameMode}</span>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-slate-500">{g.played} {g.played === 1 ? 'partida' : 'partidas'}</span>
                        <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                          {g.wins} {g.wins === 1 ? 'vitória' : 'vitórias'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Partidas Recentes */}
            {data.recentMatches.length > 0 && (
              <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Trophy size={14} /> Partidas Recentes
                </h4>
                <div className="space-y-2">
                  {data.recentMatches.map((m) => (
                    <div key={m.id} className="flex items-center justify-between py-1.5 text-xs border-b border-slate-50 last:border-0">
                      <div>
                        <span className="font-bold text-slate-800">{MODE_NAMES[m.gameMode] || m.gameMode}</span>
                        <span className="text-slate-400 ml-2">{formatDate(m.endedAt)}</span>
                      </div>
                      <div>
                        {m.won === true && (
                          <span className="font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">Vitória</span>
                        )}
                        {m.won === false && (
                          <span className="font-bold text-rose-500 bg-rose-50 px-2 py-0.5 rounded-full">Derrota</span>
                        )}
                        {m.won == null && (
                          <span className="font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">Concluída</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

