import { useEffect, useState } from 'react';
import {
  X,
  Copy,
  Search,
  CheckCircle2,
  XCircle,
  MoreVertical,
  Loader2,
  UserPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import { api, type FriendsData } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import { getAvatarUrl } from '../../utils/avatarService';
import { HaxanLogo } from '../common/HaxanLogo';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [sendingRequest, setSendingRequest] = useState(false);
  const [actionMenuFriendId, setActionMenuFriendId] = useState<string | null>(null);

  const loadFriends = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const res = await api.friends.list();
      setData(res);
    } catch {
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
    navigator.clipboard.writeText(user.friendCode);
    toast.success('Seu código de amigo foi copiado!');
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
      toast.success(action === 'accept' ? 'Pedido aceito!' : 'Pedido recusado.');
      loadFriends();
    } catch (err) {
      toast.error((err as Error).message || 'Erro ao processar pedido.');
    }
  };

  const handleRemoveFriend = async (friendId: string) => {
    if (!window.confirm('Deseja realmente remover este amigo?')) return;
    try {
      await api.friends.remove(friendId);
      toast.success('Amigo removido.');
      setActionMenuFriendId(null);
      loadFriends();
    } catch (err) {
      toast.error((err as Error).message || 'Erro ao remover amigo.');
    }
  };

  const handleInviteToRoom = async (friendId: string) => {
    if (!currentRoomCode) {
      const friend = data?.friends.find(f => f.id === friendId);
      if (onStartRoomWithFriend && friend) {
        onStartRoomWithFriend(friendId, friend.displayName);
        onClose();
        return;
      }
      toast.error('Entre ou crie uma sala primeiro para convidar amigos.');
      return;
    }
    try {
      await api.invites.send(friendId, currentRoomCode, currentGameMode || 'classic');
      toast.success('Convite para a sala enviado com sucesso!');
      onInviteSuccess?.();
    } catch (err) {
      toast.error((err as Error).message || 'Não foi possível enviar o convite.');
    }
  };

  const friendsList = data?.friends || [];
  const pendingIncoming = data?.incoming || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-[#F0F4FA] rounded-[2.5rem] shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col lg:flex-row relative border border-slate-200/80 animate-fade-in max-h-[90vh]">
        {/* Botão Fechar */}
        <button
          onClick={onClose}
          aria-label="Fechar"
          className="absolute top-4 right-4 z-40 w-10 h-10 rounded-full bg-white shadow-sm border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors"
        >
          <X size={20} />
        </button>

        {/* Lado Esquerdo (Página 3 do PDF) */}
        <div className="hidden lg:flex flex-col justify-between w-1/2 p-10 shrink-0">
          <div className="space-y-4">
            <HaxanLogo size="lg" stacked={true} />
            <h2 className="text-3xl font-black text-[#1D4ED8] leading-tight">
              Amigos tornam o jogo ainda melhor!
            </h2>
          </div>

          <div className="my-auto py-4 flex justify-center">
            <img
              src="/assets/illustrations/hero-kids-table.png"
              alt="Amigos no Häxan Party"
              className="w-80 object-contain drop-shadow-md select-none pointer-events-none"
            />
          </div>

          <div className="text-xs font-semibold text-slate-400">
            Häxan Party • Meus Amigos
          </div>
        </div>

        {/* Lado Direito: Card Branco com Abas e Lista */}
        <div className="w-full lg:w-1/2 p-6 sm:p-8 bg-white overflow-y-auto flex flex-col justify-between">
          <div>
            {/* Abas */}
            <div className="flex border-b border-slate-100 mb-6 gap-2">
              <button
                type="button"
                onClick={() => setTab('friends')}
                className={`flex-1 pb-3 text-sm sm:text-base font-bold transition-all relative ${
                  tab === 'friends' ? 'text-[#1D4ED8]' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                Amigos
                {tab === 'friends' && (
                  <span className="absolute bottom-0 left-0 w-full h-[3px] bg-[#1D4ED8] rounded-t-full" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setTab('requests')}
                className={`flex-1 pb-3 text-sm sm:text-base font-bold transition-all relative ${
                  tab === 'requests' ? 'text-[#1D4ED8]' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                Pedidos
                {pendingIncoming.length > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] font-bold">
                    {pendingIncoming.length}
                  </span>
                )}
                {tab === 'requests' && (
                  <span className="absolute bottom-0 left-0 w-full h-[3px] bg-[#1D4ED8] rounded-t-full" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setTab('add')}
                className={`flex-1 pb-3 text-sm sm:text-base font-bold transition-all relative ${
                  tab === 'add' ? 'text-[#1D4ED8]' : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                Adicionar
                {tab === 'add' && (
                  <span className="absolute bottom-0 left-0 w-full h-[3px] bg-[#1D4ED8] rounded-t-full" />
                )}
              </button>
            </div>

            {/* Destaque do Código de Amigo (Página 3 do PDF) */}
            {user?.friendCode && (
              <div className="bg-[#F0F4FA] rounded-2xl p-4 mb-6 flex items-center justify-between gap-3">
                <div className="flex-1">
                  <span className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                    Seu código de amigo
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xl font-black text-[#1D4ED8] font-mono tracking-wider">
                      {user.friendCode}
                    </span>
                    <button
                      onClick={copyMyCode}
                      className="p-1.5 rounded-lg bg-white shadow-xs text-slate-500 hover:text-[#1D4ED8]"
                      title="Copiar código"
                    >
                      <Copy size={16} />
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-500 font-medium max-w-[140px] leading-tight text-right">
                  Compartilhe seu código e jogue com mais amigos!
                </p>
              </div>
            )}

            {/* Conteúdo da Aba Ativa */}
            {loading && !data ? (
              <div className="flex justify-center py-10 text-slate-400">
                <Loader2 className="animate-spin" size={24} />
              </div>
            ) : tab === 'friends' ? (
              <div>
                <div className="flex justify-between items-center mb-4">
                  <h3 className="text-base font-bold text-slate-800">Seus amigos</h3>
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#1D4ED8] bg-blue-50 px-2.5 py-1 rounded-full">
                    <span>{friendsList.length} amigos</span>
                  </div>
                </div>

                {friendsList.length === 0 ? (
                  <div className="text-center py-8 text-slate-400">
                    <p className="text-sm font-medium">Você ainda não adicionou nenhum amigo.</p>
                    <button
                      onClick={() => setTab('add')}
                      className="mt-3 text-xs font-bold text-[#1D4ED8] hover:underline"
                    >
                      Adicionar primeiro amigo
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                    {friendsList.map((friend) => (
                      <div
                        key={friend.id}
                        className="bg-white rounded-2xl p-3 border border-slate-100 shadow-xs flex items-center justify-between gap-3 relative"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative w-11 h-11 rounded-full overflow-hidden bg-slate-100 shrink-0">
                            <img
                              src={getAvatarUrl(friend.avatar || friend.displayName)}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-bold text-sm text-slate-800 truncate">
                              {friend.displayName}
                            </h4>
                            {friend.friendCode && (
                              <span className="text-[11px] font-mono font-semibold text-slate-400">
                                #{friend.friendCode}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleInviteToRoom(friend.id)}
                            className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-xs px-3.5 py-2 rounded-xl transition-all active:scale-95 shadow-xs whitespace-nowrap"
                          >
                            Convidar para Sala
                          </button>

                          <div className="relative">
                            <button
                              onClick={() => setActionMenuFriendId(actionMenuFriendId === friend.id ? null : friend.id)}
                              className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
                            >
                              <MoreVertical size={16} />
                            </button>

                            {actionMenuFriendId === friend.id && (
                              <div className="absolute right-0 top-8 bg-white border border-slate-100 shadow-lg rounded-xl p-1 z-30 min-w-[120px]">
                                <button
                                  onClick={() => handleRemoveFriend(friend.id)}
                                  className="w-full text-left px-3 py-1.5 text-xs text-rose-600 font-bold hover:bg-rose-50 rounded-lg"
                                >
                                  Remover amigo
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : tab === 'requests' ? (
              <div>
                <h3 className="text-base font-bold text-slate-800 mb-4">Pedidos de amizade</h3>
                {pendingIncoming.length === 0 ? (
                  <p className="text-center py-8 text-xs text-slate-400">Nenhum pedido pendente.</p>
                ) : (
                  <div className="space-y-3">
                    {pendingIncoming.map((req) => (
                      <div
                        key={req.requestId}
                        className="bg-[#F8FAFD] rounded-2xl p-3 border border-slate-100 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-100">
                            <img
                              src={getAvatarUrl(req.user.avatar || req.user.displayName)}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div>
                            <p className="text-xs font-bold text-slate-800">{req.user.displayName}</p>
                            <span className="text-[10px] text-slate-400">Quer ser seu amigo</span>
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <button
                            onClick={() => handleRespond(req.requestId, 'accept')}
                            className="p-1.5 bg-emerald-500 text-white rounded-lg hover:bg-emerald-600"
                            title="Aceitar"
                          >
                            <CheckCircle2 size={18} />
                          </button>
                          <button
                            onClick={() => handleRespond(req.requestId, 'decline')}
                            className="p-1.5 bg-slate-200 text-slate-600 rounded-lg hover:bg-slate-300"
                            title="Recusar"
                          >
                            <XCircle size={18} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <h3 className="text-base font-bold text-slate-800 mb-2">Adicionar novo amigo</h3>
                <p className="text-xs text-slate-500 mb-4">Digite o código de amigo ou e-mail cadastrado:</p>

                <form onSubmit={handleSendRequest} className="space-y-3">
                  <div className="relative">
                    <input
                      type="text"
                      placeholder="Ex: HX3K7P ou amigo@email.com"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-[#F0F4FA] border border-slate-200 rounded-2xl pl-10 pr-4 py-3 text-sm font-semibold outline-none focus:border-[#1D4ED8] focus:bg-white"
                    />
                    <Search className="absolute left-3.5 top-3.5 text-slate-400" size={18} />
                  </div>

                  <button
                    type="submit"
                    disabled={sendingRequest || !searchQuery.trim()}
                    className="w-full bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 text-white font-bold text-xs py-3.5 rounded-2xl transition-all flex items-center justify-center gap-2"
                  >
                    {sendingRequest ? <Loader2 className="animate-spin" size={16} /> : <UserPlus size={16} />}
                    Enviar Pedido de Amizade
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
