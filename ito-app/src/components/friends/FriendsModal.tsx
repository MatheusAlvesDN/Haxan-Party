import { useEffect, useState } from 'react';
import {
  X,
  Users,
  UserPlus,
  Copy,
  Check,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Trash2,
  User,
  Swords,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, type FriendItem, type FriendsData } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { getAvatarUrl } from '../../utils/avatarService';
import { FriendProfileModal } from './FriendProfileModal';

interface FriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentRoomCode?: string;
  currentGameMode?: string;
  onInviteSuccess?: () => void;
  onStartRoomWithFriend?: (friendId: string, friendName: string) => void;
}

export function FriendsModal({
  isOpen,
  onClose,
  currentRoomCode,
  currentGameMode,
  onInviteSuccess,
  onStartRoomWithFriend,
}: FriendsModalProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<'friends' | 'requests' | 'add'>('friends');
  const [data, setData] = useState<FriendsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);
  const [viewingProfileId, setViewingProfileId] = useState<string | null>(null);
  const [invitingFriendId, setInvitingFriendId] = useState<string | null>(null);

  const loadFriends = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.friends.list();
      setData(res);
    } catch (err) {
      toast.error('Erro ao carregar lista de amigos.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && user) {
      loadFriends();
    }
  }, [isOpen, user?.id]);

  if (!isOpen) return null;

  const copyMyCode = () => {
    if (!user?.friendCode) return;
    navigator.clipboard.writeText(`#${user.friendCode}`);
    setCopied(true);
    toast.success('Seu código de amigo foi copiado!');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendRequest = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    setSendingRequest(true);
    try {
      const res = await api.friends.request(q);
      toast.success(res.message);
      setSearchQuery('');
      setTab('requests');
      loadFriends();
    } catch (err) {
      toast.error((err as Error).message || 'Não foi possível enviar a solicitação.');
    } finally {
      setSendingRequest(false);
    }
  };

  const handleRespond = async (requestId: string, action: 'accept' | 'decline') => {
    try {
      await api.friends.respond(requestId, action);
      toast.success(action === 'accept' ? 'Pedido de amizade aceito!' : 'Pedido recusado.');
      loadFriends();
    } catch (err) {
      toast.error('Erro ao responder solicitação.');
    }
  };

  const handleRemoveFriend = async (friendId: string, name: string) => {
    if (!window.confirm(`Remover ${name} dos seus amigos?`)) return;
    try {
      await api.friends.remove(friendId);
      toast.success(`${name} foi removido.`);
      loadFriends();
    } catch (err) {
      toast.error('Erro ao remover amigo.');
    }
  };

  const handleInvite = async (friend: FriendItem) => {
    if (currentRoomCode && currentGameMode) {
      setInvitingFriendId(friend.id);
      try {
        await api.invites.send(friend.id, currentRoomCode, currentGameMode);
        toast.success(`Convite enviado para ${friend.displayName}!`);
        onInviteSuccess?.();
      } catch (err) {
        toast.error((err as Error).message || 'Erro ao enviar convite.');
      } finally {
        setInvitingFriendId(null);
      }
    } else if (onStartRoomWithFriend) {
      onClose();
      onStartRoomWithFriend(friend.id, friend.displayName);
    }
  };

  const pendingCount = (data?.incoming.length || 0);

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-[#F5F7FB] w-full max-w-md rounded-3xl overflow-hidden shadow-2xl border border-white/60 flex flex-col max-h-[85vh] animate-in fade-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="bg-white px-6 py-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-full bg-party-blue/10 text-party-blue flex items-center justify-center">
                <Users size={18} />
              </div>
              <h3 className="font-bold text-slate-800 text-lg">Amigos</h3>
            </div>
            <button
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors"
            >
              <X size={18} />
            </button>
          </div>

          {/* Card com o próprio Friend Code */}
          {user?.friendCode && (
            <div className="px-6 pt-4 pb-1">
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-100 rounded-2xl p-3 flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                    Seu Código de Amigo
                  </span>
                  <span className="text-sm font-black text-party-blue tracking-wide">
                    #{user.friendCode}
                  </span>
                </div>
                <button
                  onClick={copyMyCode}
                  className="flex items-center gap-1.5 text-xs font-bold bg-white text-slate-700 hover:text-party-blue px-3 py-1.5 rounded-xl shadow-xs border border-slate-200/60 transition-colors"
                >
                  {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                  <span>{copied ? 'Copiado!' : 'Copiar'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Abas */}
          <div className="px-6 pt-3 pb-2">
            <div className="bg-white/80 p-1 rounded-2xl flex items-center border border-slate-200/60 shadow-xs">
              <button
                onClick={() => setTab('friends')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                  tab === 'friends'
                    ? 'bg-party-blue text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span>Amigos</span>
                {data && <span className="opacity-80">({data.friends.length})</span>}
              </button>

              <button
                onClick={() => setTab('requests')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all relative flex items-center justify-center gap-1.5 ${
                  tab === 'requests'
                    ? 'bg-party-blue text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span>Pedidos</span>
                {pendingCount > 0 && (
                  <span className="w-4 h-4 bg-red-500 text-white rounded-full text-[9px] font-bold flex items-center justify-center">
                    {pendingCount}
                  </span>
                )}
              </button>

              <button
                onClick={() => setTab('add')}
                className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 ${
                  tab === 'add'
                    ? 'bg-party-blue text-white shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <UserPlus size={14} />
                <span>Adicionar</span>
              </button>
            </div>
          </div>

          {/* Conteúdo das Abas */}
          <div className="flex-1 overflow-y-auto px-6 py-3 space-y-3">
            {loading && !data ? (
              <div className="flex flex-col items-center justify-center p-8 text-slate-400 gap-2">
                <Loader2 className="animate-spin text-party-blue" size={24} />
                <span className="text-xs font-medium">Carregando...</span>
              </div>
            ) : null}

            {/* ABA 1: AMIGOS */}
            {tab === 'friends' && data && (
              <>
                {data.friends.length === 0 ? (
                  <div className="text-center py-10 px-4">
                    <div className="w-16 h-16 rounded-full bg-blue-50 text-party-blue mx-auto flex items-center justify-center mb-3">
                      <Users size={28} />
                    </div>
                    <p className="font-bold text-slate-700 text-sm">Você ainda não tem amigos adicionados</p>
                    <p className="text-xs text-slate-400 mt-1 max-w-[240px] mx-auto">
                      Compartilhe seu código com seus amigos ou adicione pelo código deles!
                    </p>
                    <button
                      onClick={() => setTab('add')}
                      className="mt-4 bg-party-blue text-white text-xs font-bold px-4 py-2 rounded-xl shadow-sm hover:bg-blue-600 transition-colors"
                    >
                      Adicionar um amigo
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {data.friends.map((friend) => (
                      <div
                        key={friend.id}
                        className="bg-white rounded-2xl p-3 shadow-xs border border-slate-100 flex items-center justify-between gap-2"
                      >
                        <div
                          className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                          onClick={() => setViewingProfileId(friend.id)}
                        >
                          <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-50 border border-slate-100 shrink-0">
                            <img
                              src={getAvatarUrl(friend.avatar || friend.displayName)}
                              alt={friend.displayName}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <span className="font-bold text-slate-800 text-sm block truncate">
                              {friend.displayName}
                            </span>
                            {friend.friendCode && (
                              <span className="text-[11px] text-slate-400 font-semibold">
                                #{friend.friendCode}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {/* Botão Convidar para Sala */}
                          <button
                            disabled={invitingFriendId === friend.id}
                            onClick={() => handleInvite(friend)}
                            className="bg-party-blue/10 hover:bg-party-blue text-party-blue hover:text-white p-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1 active:scale-95 disabled:opacity-50"
                            title={currentRoomCode ? 'Convidar para esta sala' : 'Convidar para jogar'}
                          >
                            <Swords size={15} />
                            <span className="hidden sm:inline">
                              {currentRoomCode ? 'Convidar' : 'Jogar'}
                            </span>
                          </button>

                          {/* Ver perfil */}
                          <button
                            onClick={() => setViewingProfileId(friend.id)}
                            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
                            title="Ver Perfil"
                          >
                            <User size={16} />
                          </button>

                          {/* Remover */}
                          <button
                            onClick={() => handleRemoveFriend(friend.id, friend.displayName)}
                            className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-colors"
                            title="Remover Amigo"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {/* ABA 2: PEDIDOS */}
            {tab === 'requests' && data && (
              <div className="space-y-4">
                {/* Pedidos Recebidos */}
                <div>
                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                    Recebidos ({data.incoming.length})
                  </h4>
                  {data.incoming.length === 0 ? (
                    <p className="text-xs text-slate-400 italic py-2">Nenhum pedido pendente.</p>
                  ) : (
                    <div className="space-y-2">
                      {data.incoming.map((req) => (
                        <div
                          key={req.requestId}
                          className="bg-white rounded-2xl p-3 shadow-xs border border-slate-100 flex items-center justify-between gap-2"
                        >
                          <div
                            className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                            onClick={() => setViewingProfileId(req.user.id)}
                          >
                            <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-50 border border-slate-100 shrink-0">
                              <img
                                src={getAvatarUrl(req.user.avatar || req.user.displayName)}
                                alt={req.user.displayName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-slate-800 text-sm block truncate">
                                {req.user.displayName}
                              </span>
                              {req.user.friendCode && (
                                <span className="text-[11px] text-slate-400 font-semibold">
                                  #{req.user.friendCode}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => handleRespond(req.requestId, 'accept')}
                              className="bg-emerald-500 hover:bg-emerald-600 text-white p-2 rounded-xl transition-colors flex items-center gap-1 text-xs font-bold shadow-xs active:scale-95"
                              title="Aceitar Pedido"
                            >
                              <CheckCircle2 size={16} />
                              <span className="hidden sm:inline">Aceitar</span>
                            </button>
                            <button
                              onClick={() => handleRespond(req.requestId, 'decline')}
                              className="text-slate-400 hover:text-rose-500 hover:bg-rose-50 p-2 rounded-xl transition-colors"
                              title="Recusar Pedido"
                            >
                              <XCircle size={18} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Pedidos Enviados */}
                {data.outgoing.length > 0 && (
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                      Enviados por você ({data.outgoing.length})
                    </h4>
                    <div className="space-y-2">
                      {data.outgoing.map((req) => (
                        <div
                          key={req.requestId}
                          className="bg-white/60 rounded-2xl p-3 border border-slate-100 flex items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full overflow-hidden bg-slate-50 shrink-0">
                              <img
                                src={getAvatarUrl(req.user.avatar || req.user.displayName)}
                                alt={req.user.displayName}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <span className="font-semibold text-slate-700 text-xs">
                              {req.user.displayName}
                            </span>
                          </div>
                          <span className="text-[11px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Clock size={12} /> Aguardando
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ABA 3: ADICIONAR */}
            {tab === 'add' && (
              <div className="space-y-4 pt-1">
                <form onSubmit={handleSendRequest} className="space-y-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-600">
                      Código de Amigo, E-mail ou Nome:
                    </label>
                    <div className="relative">
                      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Ex: #A1B2C3D4 ou usuario@email.com"
                        className="w-full bg-white pl-10 pr-4 py-3 rounded-2xl border border-slate-200 text-sm font-semibold text-slate-800 placeholder:text-slate-400 outline-none focus:border-party-blue focus:ring-2 focus:ring-party-blue/20 transition-all"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={sendingRequest || !searchQuery.trim()}
                    className="w-full bg-party-blue hover:bg-blue-600 text-white font-bold py-3 px-4 rounded-2xl shadow-soft transition-all flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50"
                  >
                    {sendingRequest ? (
                      <Loader2 className="animate-spin" size={18} />
                    ) : (
                      <UserPlus size={18} />
                    )}
                    <span>{sendingRequest ? 'Enviando...' : 'Enviar Pedido de Amizade'}</span>
                  </button>
                </form>

                <div className="bg-slate-100/70 rounded-2xl p-4 text-xs text-slate-500 leading-relaxed space-y-2">
                  <p className="font-bold text-slate-700">💡 Como funciona o código de amigo?</p>
                  <p>
                    Cada jogador possui uma tag única de 8 caracteres iniciada por #. Basta pedir o código ao seu amigo para adicioná-lo instantaneamente!
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Modal de Detalhes do Perfil do Amigo */}
      {viewingProfileId && (
        <FriendProfileModal
          userId={viewingProfileId}
          onClose={() => setViewingProfileId(null)}
          onInviteToGame={
            currentRoomCode && currentGameMode
              ? (fid, fname) => {
                  setViewingProfileId(null);
                  handleInvite({ id: fid, displayName: fname } as any);
                }
              : onStartRoomWithFriend
          }
          onFriendshipChanged={loadFriends}
        />
      )}
    </>
  );
}

