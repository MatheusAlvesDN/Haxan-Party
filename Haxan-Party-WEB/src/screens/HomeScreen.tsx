import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { AppHeader, AppFooter, type NavSection } from '../components/common/AppHeader';
import { BottomNav } from '../components/common/BottomNav';
import { AvatarPickerModal } from '../components/common/AvatarPickerModal';
import { getAvatarUrl, getPlayerAvatar, savePlayerAvatar } from '../utils/avatarService';
import { useAuth } from '../contexts/AuthContext';
import { cloudSync } from '../services/cloudSync';
import { audioService } from '../utils/audioService';
import {
  api,
  type FriendsData,
  type GameInviteItem,
  type MatchHistoryItem,
  type Stats,
} from '../services/api';
import { ProfileScreen } from './ProfileScreen';

interface Props {
  onSelectClassic: () => void;
  onSelectImpostor: () => void;
  onSelectWhoAmI: () => void;
  onSelectWhatDoYouKnow: () => void;
  onSelectSuperTrunfo?: () => void;
  onSelectPlayedWith?: () => void;
  onSelectTranslator?: () => void;
  onOpenProfile?: () => void;
  onOpenFriends?: () => void;
  onOpenConnection?: () => void;
  onJoinRoomCode?: (code: string, mode?: string) => void;
  onStartRoomWithFriend?: (friendId: string, friendName: string) => void;
  initialSection?: NavSection;
}

export interface GameCatalogItem {
  id: 'classic' | 'whoami' | 'impostor' | 'whatdoyouknow' | 'translator' | 'supertrunfo' | 'playedwith';
  name: string;
  shortTag: string;
  category: 'cooperativo' | 'deducao' | 'trivia';
  badgeLabel: string;
  badgeBg: string;
  badgeText: string;
  badgeIcon?: string;
  rating: string;
  description: string;
  players: string;
  duration: string;
  rewardLabel: string;
  icon: string;
  coverImage: string;
  action: () => void;
}

interface ChatMessage {
  id: string;
  sender: string;
  avatar?: string;
  role?: string;
  time: string;
  text: string;
  isMe?: boolean;
  isAi?: boolean;
}

const MODE_LABEL: Record<string, string> = {
  classic: 'ITO Clássico',
  impostor: 'O Impostor',
  whoami: 'Quem Sou Eu?',
  whatdoyouknow: 'O Que Você Sabe?',
  translator: 'Telefone Sem Fio',
  supertrunfo: 'Super Trunfo',
  playedwith: 'Joguei Com',
};

function GameCard({ game }: { game: GameCatalogItem }) {
  return (
    <article
      onClick={game.action}
      className="bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] overflow-hidden shadow-sm hover:shadow-md hover:border-[#6B24E0]/50 transition-all flex flex-col group cursor-pointer"
    >
      {/* Imagem de Capa do Jogo */}
      <div className="relative w-full h-48 bg-[#EEEBFF] overflow-hidden">
        <img
          src={game.coverImage}
          alt={game.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 select-none"
        />

        {/* Pill de Status / Categoria (Topo Esquerdo) */}
        <div className="absolute top-3 left-3">
          <span
            style={{ backgroundColor: game.badgeBg, color: game.badgeText }}
            className="px-3 py-1 rounded-full font-label text-body-sm font-bold shadow-sm flex items-center gap-1"
          >
            {game.badgeIcon && (
              <span className="material-symbols-outlined text-[16px]">{game.badgeIcon}</span>
            )}
            <span>{game.badgeLabel}</span>
          </span>
        </div>

        {/* Pill de Avaliação (Topo Direito) */}
        <div className="absolute top-3 right-3 bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-full flex items-center gap-1 text-[#221D35] font-bold text-body-sm shadow-sm">
          <span className="material-symbols-outlined text-[16px] text-amber-500">star</span>
          <span>{game.rating}</span>
        </div>
      </div>

      {/* Corpo do Card */}
      <div className="p-5 flex-1 flex flex-col justify-between bg-[#FEFEFF]">
        <div>
          <h3 className="font-headline text-headline-sm text-[#221D35] font-bold">{game.name}</h3>
          <p className="text-body-sm text-[#5F5B6E] mt-1">{game.description}</p>
        </div>

        <div className="mt-4 pt-4 border-t border-[#DDDAEB]">
          <div className="flex items-center justify-between text-body-sm mb-3">
            <span className="text-[#5F5B6E] flex items-center gap-1 font-medium">
              <span className="material-symbols-outlined text-[16px]">group</span>
              <span>{game.players}</span>
            </span>
            <span className="font-bold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
              {game.duration}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              game.action();
            }}
            style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-full bg-[#6B24E0] text-white font-label text-label-md font-bold shadow-[0_3px_0_#431393] hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">play_arrow</span>
            <span>Jogar Agora</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export function HomeScreen({
  onSelectClassic,
  onSelectImpostor,
  onSelectWhoAmI,
  onSelectWhatDoYouKnow,
  onSelectSuperTrunfo,
  onSelectTranslator,
  onJoinRoomCode,
  onStartRoomWithFriend,
  initialSection = 'inicio',
}: Props) {
  const { user, logout } = useAuth();
  const userName = user?.displayName || 'Jogador';
  const [activeSection, setActiveSection] = useState<NavSection>(initialSection);
  const [gameFilter, setGameFilter] = useState<'all' | 'cooperativo' | 'deducao' | 'trivia'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [roomCodeInput, setRoomCodeInput] = useState('');

  const [userAvatar, setUserAvatar] = useState(() => {
    return (
      user?.avatar ||
      localStorage.getItem('ito_user_avatar') ||
      localStorage.getItem('ito_player_avatar') ||
      getPlayerAvatar(user?.displayName || 'Jogador')
    );
  });
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);

  // Dados reais do backend
  const [invites, setInvites] = useState<GameInviteItem[]>([]);
  const [friendsData, setFriendsData] = useState<FriendsData | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentMatches, setRecentMatches] = useState<MatchHistoryItem[]>([]);
  const [friendsFilter, setFriendsFilter] = useState<'all' | 'requests' | 'add'>('all');
  const [friendSearch, setFriendSearch] = useState('');
  const [addFriendInput, setAddFriendInput] = useState('');
  const [sendingFriendReq, setSendingFriendReq] = useState(false);

  // Estado do Chat / Lobby
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'ai-welcome',
      sender: 'Haxan AI',
      role: 'Assistente',
      time: 'Agora',
      text: '🎮 Lobby da Party ativo no servidor Brasil SA-1! Escolha um jogo ou convide seus amigos para criar uma sala.',
      isAi: true,
    },
  ]);

  // Estado das Configurações
  const [isMuted, setIsMuted] = useState(() => audioService.isMuted());
  const [volume, setVolume] = useState<number>(() => {
    const saved = localStorage.getItem('ito_volume_level');
    return saved ? Number(saved) : 85;
  });
  const [crossplayEnabled, setCrossplayEnabled] = useState<boolean>(() => {
    return localStorage.getItem('ito_crossplay') !== 'false';
  });
  const [hapticsEnabled, setHapticsEnabled] = useState<boolean>(() => {
    return localStorage.getItem('ito_haptics') !== 'false';
  });

  const loadBackendData = () => {
    if (!user) return;
    api.me.stats().then(setStats).catch(() => { });
    api.me.matches(10).then(setRecentMatches).catch(() => { });
    if (!user.isGuest) {
      api.invites.list().then(setInvites).catch(() => { });
      api.friends.list().then(setFriendsData).catch(() => { });
    }
  };

  useEffect(() => {
    loadBackendData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const handleSaveAvatar = (newAvatar: string) => {
    setUserAvatar(newAvatar);
    localStorage.setItem('ito_user_avatar', newAvatar);
    localStorage.setItem('ito_player_avatar', newAvatar);
    savePlayerAvatar(userName, newAvatar);
    cloudSync.updateProfile({ avatar: newAvatar }).catch(() => { });
  };

  const gameItems: GameCatalogItem[] = [
    {
      id: 'classic',
      name: 'ITO Clássico',
      shortTag: 'Sintonia & Cooperativo',
      category: 'cooperativo',
      badgeLabel: 'Destaque',
      badgeBg: '#E9E4FF',
      badgeText: '#6B24E0',
      rating: '4.9',
      description: 'Descubra o pensamento do grupo e ordene os números secretos de 1 a 100.',
      players: '2 a 8 jogadores',
      duration: '15 min por partida',
      rewardLabel: 'Modo Cooperativo',
      icon: 'style',
      coverImage: '/assets/covers/classic.svg',
      action: onSelectClassic,
    },
    {
      id: 'impostor',
      name: 'O Impostor',
      shortTag: 'Dedução Social & Blefe',
      category: 'deducao',
      badgeLabel: 'Destaque',
      badgeBg: '#E9E4FF',
      badgeText: '#6B24E0',
      rating: '4.9',
      description: 'Encontre quem recebeu a palavra secreta diferente antes do tempo acabar.',
      players: '3 a 10 jogadores',
      duration: '10 min por partida',
      rewardLabel: 'Dedução & Blefe',
      icon: 'theater_comedy',
      coverImage: '/assets/covers/impostor.svg',
      action: onSelectImpostor,
    },
    {
      id: 'whoami',
      name: 'Quem Sou Eu?',
      shortTag: 'Adivinhação & Pistas',
      category: 'trivia',
      badgeLabel: 'Mais Popular',
      badgeBg: '#F49900',
      badgeText: '#221D35',
      rating: '5.0',
      description: 'Adivinhe qual personalidade ou personagem está na sua carta com pistas.',
      players: '2 a 12 jogadores',
      duration: '12 min por rodada',
      rewardLabel: 'Rápido & Casual',
      icon: 'psychology_alt',
      coverImage: '/assets/covers/whoami.svg',
      action: onSelectWhoAmI,
    },
    {
      id: 'whatdoyouknow',
      name: 'O Que Você Sabe?',
      shortTag: 'Perguntas & Sintonia',
      category: 'trivia',
      badgeLabel: 'Duplas',
      badgeBg: '#6B24E0',
      badgeText: '#FFFFFF',
      rating: '4.8',
      description: 'Descubra afinidades, opiniões e segredos hilários entre os seus amigos.',
      players: '3 a 8 jogadores',
      duration: '15 min por partida',
      rewardLabel: 'Quiz da Turma',
      icon: 'quiz',
      coverImage: '/assets/covers/whatdoyouknow.svg',
      action: onSelectWhatDoYouKnow,
    },
    {
      id: 'translator',
      name: 'Telefone Sem Fio',
      shortTag: 'Traduções Malucas IA',
      category: 'trivia',
      badgeLabel: 'Novo',
      badgeBg: '#0E7490',
      badgeText: '#FFFFFF',
      rating: '4.7',
      description: 'Frases traduzidas em cadeia por múltiplos idiomas com resultados hilários.',
      players: '1 a 8 jogadores',
      duration: '5 min por rodada',
      rewardLabel: 'Modo IA Global',
      icon: 'translate',
      coverImage: '/assets/covers/translator.svg',
      action: onSelectTranslator || onSelectClassic,
    },
    {
      id: 'supertrunfo',
      name: 'Super Trunfo',
      shortTag: 'Duelo de Cartas & Atributos',
      category: 'trivia',
      badgeLabel: 'Novo',
      badgeBg: '#F49900',
      badgeText: '#221D35',
      badgeIcon: 'auto_awesome',
      rating: '4.9',
      description: 'Escolha 1 tema com atributos próprios, compare suas cartas e conquiste o baralho inteiro!',
      players: '2 a 8 jogadores',
      duration: '10 min por partida',
      rewardLabel: 'Duelo de Cartas',
      icon: 'style',
      coverImage: '/assets/covers/supertrunfo.svg',
      action: onSelectSuperTrunfo || onSelectClassic,
    },
    {
      id: 'playedwith',
      name: 'Joguei Com',
      shortTag: 'Futebol & Dedução via Wikidata',
      category: 'trivia',
      badgeLabel: 'Novo',
      badgeBg: '#059669',
      badgeText: '#FFFFFF',
      badgeIcon: 'sports_soccer',
      rating: '5.0',
      description: 'O host escolhe um futebolista e dá 4 pistas ("Joguei com X, não joguei com Y"). Quem descobrir primeiro pontua mais!',
      players: '2+ jogadores',
      duration: '10 min por partida',
      rewardLabel: 'Wikidata Ao Vivo',
      icon: 'sports_soccer',
      coverImage: '/assets/covers/whoami.svg',
      action: onSelectPlayedWith || onSelectClassic,
    },
  ];

  const filteredGames = gameItems.filter((g) => {
    const matchesCat = gameFilter === 'all' || g.category === gameFilter;
    const matchesSearch =
      !searchQuery.trim() ||
      g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.shortTag.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const friendsList = friendsData?.friends ?? [];
  const pendingIncoming = friendsData?.incoming ?? [];

  const handleQuickJoinRoom = (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = roomCodeInput.trim().toUpperCase();
    if (clean.length === 4 && onJoinRoomCode) {
      onJoinRoomCode(clean);
      setRoomCodeInput('');
    } else {
      onSelectClassic();
    }
  };

  const handleSendFriendRequest = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const q = addFriendInput.trim();
    if (!q) return;
    setSendingFriendReq(true);
    try {
      const res = await api.friends.request(q);
      toast.success(res.message);
      setAddFriendInput('');
      loadBackendData();
    } catch (err) {
      toast.error((err as Error).message || 'Não foi possível enviar o pedido.');
    } finally {
      setSendingFriendReq(false);
    }
  };

  const handleRespondFriend = async (requestId: string, action: 'accept' | 'decline') => {
    try {
      await api.friends.respond(requestId, action);
      toast.success(action === 'accept' ? 'Amigo adicionado!' : 'Pedido recusado.');
      loadBackendData();
    } catch (err) {
      toast.error((err as Error).message || 'Erro ao responder pedido.');
    }
  };

  const handleRemoveFriend = async (friendId: string) => {
    if (!window.confirm('Remover este amigo da sua lista?')) return;
    try {
      await api.friends.remove(friendId);
      toast.success('Amigo removido.');
      loadBackendData();
    } catch (err) {
      toast.error((err as Error).message || 'Erro ao remover amigo.');
    }
  };

  const handleSendChatMessage = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    const now = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const myMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender: `Você (${userName})`,
      avatar: userAvatar,
      time: `Hoje às ${now}`,
      text: txt,
      isMe: true,
    };
    setChatMessages((prev) => [...prev, myMsg]);
    setChatInput('');

    if (/^[A-Za-z]{4}$/.test(txt) && onJoinRoomCode) {
      setTimeout(() => {
        setChatMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            sender: 'Haxan AI',
            role: 'Assistente',
            time: 'Agora',
            text: `🚀 Código de sala #${txt.toUpperCase()} detectado! Use o botão "Entrar na Sala" acima para conectar direto.`,
            isAi: true,
          },
        ]);
      }, 400);
    }
  };

  const handleToggleSound = () => {
    const nextMuted = audioService.toggleMute();
    setIsMuted(nextMuted);
    cloudSync.saveAudioMuted(nextMuted);
  };

  const handleVolumeChange = (val: number) => {
    setVolume(val);
    localStorage.setItem('ito_volume_level', String(val));
    if (val === 0 && !isMuted) {
      audioService.setMuted(true);
      setIsMuted(true);
    } else if (val > 0 && isMuted) {
      audioService.setMuted(false);
      setIsMuted(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col w-full h-full bg-[#F6F5FF] text-[#221D35] font-body overflow-y-auto antialiased pb-24 md:pb-0">
      {/* Top Nav Bar */}
      <AppHeader
        activeSection={activeSection}
        onNavigate={setActiveSection}
        userName={userName}
        userAvatar={userAvatar}
        friendCode={user?.friendCode}
        matchesCount={stats?.totals.played}
        hasNotification={invites.length > 0}
        hasFriendRequests={pendingIncoming.length > 0}
        onAvatarClick={() => setIsAvatarModalOpen(true)}
        onFriendsClick={() => setActiveSection('amigos')}
      />

      {/* ==================== 1. INÍCIO ==================== */}
      {activeSection === 'inicio' && (
        <main className="max-w-[1280px] mx-auto w-full px-4 sm:px-6 py-8 flex-1 flex flex-col gap-10">
          {/* Hero / Active Party Banner */}
          <div
            style={{
              background: 'linear-gradient(90deg, #6B24E0 0%, #7B33F0 50%, #5914D1 100%)',
              color: '#FFFFFF',
            }}
            className="rounded-3xl p-6 text-white shadow-md flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden"
          >
            <div className="absolute -right-10 -bottom-10 w-64 h-64 bg-white/10 rounded-full blur-2xl pointer-events-none"></div>
            <div className="relative z-10 flex items-center gap-5">
              <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center border border-white/30 text-white shadow-inner shrink-0">
                <span className="material-symbols-outlined text-[36px]">group</span>
              </div>
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-black/25 text-white font-label text-body-sm font-semibold mb-1 backdrop-blur-sm">
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  <span>
                    {friendsList.length > 0
                      ? `Party com ${friendsList.length + 1} jogadores conectados`
                      : 'Servidor Brasil SA-1 conectado'}
                  </span>
                </div>
                <h1 className="font-headline text-headline-md font-bold tracking-tight text-white">
                  Olá, {userName}! Prontos para a jogatina rápida?
                </h1>
                <p className="text-white/90 text-body-sm mt-0.5">
                  Acompanhe convites ativos, amigos online e escolha um jogo abaixo para iniciar a diversão com sua party.
                </p>
              </div>
            </div>

            <div className="relative z-10 flex items-center justify-between md:justify-end gap-3">
              <div className="flex -space-x-2">
                <img
                  src={getAvatarUrl(userAvatar)}
                  alt={userName}
                  className="w-10 h-10 rounded-full border-2 border-white object-cover bg-white shadow-sm"
                />
                {friendsList.slice(0, 2).map((f) => (
                  <img
                    key={f.id}
                    src={getAvatarUrl(f.avatar || f.displayName)}
                    alt={f.displayName}
                    className="w-10 h-10 rounded-full border-2 border-white object-cover bg-white shadow-sm"
                  />
                ))}
                <div
                  style={{ backgroundColor: '#F49900', color: '#221D35' }}
                  className="w-10 h-10 rounded-full border-2 border-white bg-[#F49900] text-[#221D35] font-bold font-label flex items-center justify-center text-body-sm shadow-sm"
                >
                  AI
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('chat')}
                style={{ backgroundColor: '#FFFFFF', color: '#6B24E0' }}
                className="px-5 py-2.5 rounded-full bg-white text-[#6B24E0] font-label text-label-md font-bold hover:bg-[#EEEBFF] transition-all shadow-sm cursor-pointer"
              >
                Abrir Lobby
              </button>
            </div>
          </div>

          {/* 1. Cards de Jogos (Cada jogo em seu Card com Imagem de Capa) */}
          <section>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="font-headline text-headline-md text-[#221D35]">Jogos da Party</h2>
                <p className="text-body-sm text-[#5F5B6E]">
                  Escolha um jogo abaixo para iniciar uma partida rápida local ou multiplayer online
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('jogos')}
                className="inline-flex items-center gap-1 text-[#6B24E0] font-label text-label-md font-bold hover:underline cursor-pointer"
              >
                <span>Ver Galeria Completa</span>
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {gameItems.map((game) => (
                <GameCard key={game.id} game={game} />
              ))}
            </div>
          </section>

          {/* 2. List: Partidas Ativas & Salas */}
          <section>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#E9E4FF] text-[#6B24E0] flex items-center justify-center">
                  <span className="material-symbols-outlined text-[22px]">play_circle</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-headline text-headline-md text-[#221D35]">
                      Salas &amp; Partidas Rápidas
                    </h2>
                    <span
                      style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                      className="inline-flex items-center justify-center min-w-[24px] h-[24px] px-2 rounded-full bg-[#6B24E0] text-white font-label text-body-sm font-bold"
                    >
                      {invites.length + 3}
                    </span>
                  </div>
                  <p className="text-body-sm text-[#5F5B6E]">
                    Entre com código de 4 letras, aceite convites ou inicie uma sala no servidor Brasil SA-1
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('jogos')}
                className="inline-flex items-center gap-1 text-[#6B24E0] font-label text-label-md font-bold hover:underline cursor-pointer"
              >
                Ver todas
                <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {/* Barra rápida para entrar em sala com código de 4 letras */}
              <article className="bg-[#FEFEFF] rounded-2xl border-2 border-[#DDDAEB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-xl bg-[#E9E4FF] text-[#6B24E0] flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[26px]">meeting_room</span>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="font-headline text-headline-sm text-[#221D35] font-bold">
                        Tem um Código de Sala?
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E9E4FF] text-[#6B24E0] text-body-sm font-bold">
                        Multiplayer Online
                      </span>
                    </div>
                    <p className="text-body-sm text-[#5F5B6E] mt-0.5">
                      Digite o código de 4 letras compartilhado pelo líder da party para entrar imediatamente
                    </p>
                  </div>
                </div>

                <form onSubmit={handleQuickJoinRoom} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={4}
                    value={roomCodeInput}
                    onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                    placeholder="EX: ABCD"
                    className="w-32 px-4 py-2 rounded-full bg-[#EEEBFF] border border-[#DDDAEB] font-mono text-title-md font-bold text-[#221D35] uppercase tracking-widest text-center focus:border-[#6B24E0] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="submit"
                    style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#6B24E0] text-white font-label text-label-md font-bold shadow-[0_2px_0_#431393] hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">login</span>
                    <span>Entrar na Sala</span>
                  </button>
                </form>
              </article>

              {/* Convites de amigos recebidos em tempo real */}
              {invites.map((inv) => (
                <article
                  key={inv.id}
                  className="bg-[#FEFEFF] rounded-2xl border-2 border-[#F49900] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[26px]">
                        notifications_active
                      </span>
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="font-headline text-headline-sm text-[#221D35] font-bold">
                          Convite de {inv.from.displayName} — Sala #{inv.roomCode}
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#217B44] text-body-sm font-bold flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#217B44]"></span> Aguardando você
                        </span>
                      </div>
                      <p className="text-body-sm text-[#5F5B6E] mt-0.5">
                        Modo: {MODE_LABEL[inv.gameMode] ?? inv.gameMode} · Servidor Brasil SA-1
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        onJoinRoomCode ? onJoinRoomCode(inv.roomCode, inv.gameMode) : onSelectClassic()
                      }
                      style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#6B24E0] text-white font-label text-label-md font-bold shadow-[0_2px_0_#431393] hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[18px]">login</span>
                      <span>Aceitar Convite</span>
                    </button>
                  </div>
                </article>
              ))}

              {/* Linhas de atalho rápido */}
              {gameItems.slice(0, 3).map((game, idx) => {
                const iconBoxStyles = [
                  'bg-orange-100 text-amber-800',
                  'bg-cyan-100 text-cyan-800',
                  'bg-purple-100 text-[#6B24E0]',
                ];
                return (
                  <article
                    key={game.id}
                    onClick={game.action}
                    className="bg-[#FEFEFF] rounded-2xl border border-[#DDDAEB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#6B24E0]/40 hover:shadow-sm transition-all group cursor-pointer"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`w-12 h-12 rounded-xl ${iconBoxStyles[idx % iconBoxStyles.length]
                          } flex items-center justify-center group-hover:scale-105 transition-transform shrink-0`}
                      >
                        <span className="material-symbols-outlined text-[26px]">play_arrow</span>
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="font-headline text-headline-sm text-[#221D35] font-bold">
                            {game.name} — Brasil SA-1
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#217B44] text-body-sm font-bold flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#217B44]"></span> Disponível
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#EEEBFF] text-[#5F5B6E] text-body-sm font-semibold">
                            {game.players}
                          </span>
                        </div>
                        <p className="text-body-sm text-[#5F5B6E] mt-0.5">
                          {game.shortTag} · {game.duration} · Passa e Joga ou Multiplayer Wi-Fi
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 self-end sm:self-center shrink-0">
                      <span className="text-body-sm font-bold text-amber-800 bg-amber-100/70 px-3 py-1 rounded-full border border-amber-200">
                        {game.rewardLabel}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          game.action();
                        }}
                        style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#6B24E0] text-white font-label text-label-md font-bold shadow-[0_2px_0_#431393] hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">login</span>
                        <span>Criar / Jogar</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </main>
      )}

      {/* ==================== 2. JOGOS ==================== */}
      {activeSection === 'jogos' && (
        <main className="max-w-[1280px] mx-auto w-full px-4 sm:px-6 py-8 flex-1 flex flex-col gap-8">
          {/* Page Title & Header Info */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-headline text-headline-lg text-[#221D35] font-bold tracking-tight">
                Galeria de Jogos
              </h1>
              <p className="text-body-md text-[#5F5B6E] mt-1">
                Navegue e inicie partidas rápidas e casuais para jogar online com seus amigos.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5F5B6E] text-[20px]">
                  search
                </span>
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Procurar jogo..."
                  className="pl-10 pr-4 py-2 rounded-full bg-[#FEFEFF] border border-[#DDDAEB] text-body-sm text-[#221D35] placeholder:text-[#5F5B6E]/60 focus:border-[#6B24E0] focus:outline-none focus:ring-2 focus:ring-[#E9E4FF] w-56 transition-all"
                />
              </div>
              <div className="flex items-center gap-2 px-4 py-2 bg-[#E9E4FF] rounded-2xl border border-[#6B24E0]/20 text-[#6B24E0] text-body-sm font-semibold">
                <span className="material-symbols-outlined text-[20px]">bolt</span>
                <span>Modo Party Ativo: Local &amp; Online</span>
              </div>
            </div>
          </div>

          {/* 1. Filter Chips */}
          <section className="flex flex-wrap items-center gap-3">
            {[
              { id: 'all', label: 'Todos os Jogos', icon: 'grid_view' },
              { id: 'cooperativo', label: 'Cooperativo & Sintonia', icon: 'handshake' },
              { id: 'deducao', label: 'Dedução & Blefe', icon: 'flash_on' },
              { id: 'trivia', label: 'Trivia & Humor', icon: 'mood' },
            ].map((chip) => {
              const active = gameFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setGameFilter(chip.id as typeof gameFilter)}
                  style={
                    active
                      ? { backgroundColor: '#6B24E0', color: '#FFFFFF' }
                      : { backgroundColor: '#FEFEFF', color: '#221D35' }
                  }
                  className={`px-5 py-2.5 rounded-full font-label text-label-md font-bold flex items-center gap-2 transition-colors cursor-pointer ${active
                    ? 'bg-[#6B24E0] text-white shadow-[0_2px_0_#431393]'
                    : 'bg-[#FEFEFF] border border-[#DDDAEB] text-[#221D35] hover:bg-[#EEEBFF]'
                    }`}
                >
                  <span className="material-symbols-outlined text-[18px]">{chip.icon}</span>
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </section>

          {/* 2. Card Grid (three across; each game in its own card with coverImage) */}
          <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredGames.map((game) => (
              <GameCard key={game.id} game={game} />
            ))}
          </section>
        </main>
      )}

      {/* ==================== 3. CHAT / LOBBY ==================== */}
      {activeSection === 'chat' && (
        <main className="max-w-[1280px] mx-auto w-full px-4 sm:px-6 py-8 flex-1 flex flex-col gap-6">
          {/* Top Chat Context Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#FEFEFF] rounded-2xl border border-[#DDDAEB] p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#E9E4FF] text-[#6B24E0] flex items-center justify-center">
                <span className="material-symbols-outlined text-[24px]">forum</span>
              </div>
              <div>
                <h1 className="font-headline text-headline-sm text-[#221D35] font-bold">
                  Chat da Party &amp; Lobby Rápido
                </h1>
                <p className="text-body-sm text-[#5F5B6E]">
                  Prepare sua sala multiplayer, veja amigos conectados e interaja com a assistente da party.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleSound}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#EEEBFF] text-[#221D35] text-body-sm font-semibold hover:bg-[#DDDAEB] transition-colors cursor-pointer"
              >
                <span
                  className={`material-symbols-outlined text-[18px] ${isMuted ? 'text-[#BE423F]' : 'text-[#217B44]'
                    }`}
                >
                  {isMuted ? 'volume_off' : 'volume_up'}
                </span>
                {isMuted ? 'Som Desativado' : `Áudio ${volume}%`}
              </button>
              <button
                type="button"
                onClick={onSelectClassic}
                style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#6B24E0] text-white text-body-sm font-bold shadow-[0_2px_0_#431393] hover:brightness-110 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">add_circle</span>
                <span>Criar Sala Multiplayer</span>
              </button>
            </div>
          </div>

          {/* 1. Carousel: Party Conectada */}
          <section className="bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="font-label text-body-md font-bold text-[#221D35] uppercase tracking-wider">
                  Party Conectada ({friendsList.length + 1} membros)
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('amigos')}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#E9E4FF] text-[#6B24E0] hover:bg-[#6B24E0] hover:text-white transition-colors font-label text-body-sm font-bold cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">group_add</span>
                <span>Convidar</span>
              </button>
            </div>

            <div className="flex items-center justify-start gap-8 overflow-x-auto pb-2">
              {/* Item 1: Usuário Atual · Líder da Party */}
              <div
                onClick={() => setIsAvatarModalOpen(true)}
                className="flex flex-col items-center text-center group cursor-pointer shrink-0"
              >
                <div
                  style={{ background: 'linear-gradient(45deg, #6B24E0, #F49900)' }}
                  className="relative w-20 h-20 rounded-full p-1 shadow-md group-hover:scale-105 transition-transform"
                >
                  <img
                    src={getAvatarUrl(userAvatar)}
                    alt={userName}
                    className="w-full h-full rounded-full object-cover bg-white"
                  />
                  <span
                    className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-[#217B44] border-2 border-white"
                    title="Online"
                  ></span>
                  <span
                    style={{ backgroundColor: '#F49900', color: '#221D35' }}
                    className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-[#F49900] text-[#221D35] font-extrabold text-[11px] flex items-center justify-center border-2 border-white shadow-sm"
                    title="Líder"
                  >
                    👑
                  </span>
                </div>
                <div className="mt-2">
                  <h3 className="font-title text-body-md text-[#221D35] font-bold">{userName}</h3>
                  <p className="text-body-sm text-[#6B24E0] font-semibold">Líder da Party</p>
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-emerald-100 text-[#217B44] text-[11px] font-bold">
                    Online
                  </span>
                </div>
              </div>

              {/* Amigos da lista */}
              {friendsList.slice(0, 4).map((friend) => (
                <div
                  key={friend.id}
                  onClick={() =>
                    onStartRoomWithFriend
                      ? onStartRoomWithFriend(friend.id, friend.displayName)
                      : setActiveSection('amigos')
                  }
                  className="flex flex-col items-center text-center group cursor-pointer shrink-0"
                >
                  <div
                    style={{ background: 'linear-gradient(45deg, #00A3DD, #6B24E0)' }}
                    className="relative w-20 h-20 rounded-full p-1 shadow-md group-hover:scale-105 transition-transform"
                  >
                    <img
                      src={getAvatarUrl(friend.avatar || friend.displayName)}
                      alt={friend.displayName}
                      className="w-full h-full rounded-full object-cover bg-white"
                    />
                    <span
                      className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-[#217B44] border-2 border-white"
                      title="Disponível"
                    ></span>
                  </div>
                  <div className="mt-2">
                    <h3 className="font-title text-body-md text-[#221D35] font-bold">
                      {friend.displayName}
                    </h3>
                    <p className="text-body-sm text-[#5F5B6E] font-medium">
                      {friend.friendCode ? `#${friend.friendCode}` : 'Amigo'}
                    </p>
                    <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[#E9E4FF] text-[#6B24E0] text-[11px] font-bold">
                      Convidar
                    </span>
                  </div>
                </div>
              ))}

              {/* Haxan AI · Assistente da Party */}
              <div
                onClick={onSelectTranslator || onSelectClassic}
                className="flex flex-col items-center text-center group cursor-pointer shrink-0"
              >
                <div className="relative w-20 h-20 rounded-full p-1 bg-gradient-to-tr from-purple-500 to-indigo-600 shadow-md group-hover:scale-105 transition-transform">
                  <div className="w-full h-full rounded-full bg-[#E9E4FF] flex items-center justify-center text-[#6B24E0] font-headline font-extrabold text-headline-md">
                    AI
                  </div>
                  <span
                    className="absolute bottom-1 right-1 w-4 h-4 rounded-full bg-[#6B24E0] border-2 border-white"
                    title="Assistente IA"
                  ></span>
                </div>
                <div className="mt-2">
                  <h3 className="font-title text-body-md text-[#221D35] font-bold">Haxan AI</h3>
                  <p className="text-body-sm text-[#5F5B6E] font-medium">Assistente da Party</p>
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[#E9E4FF] text-[#6B24E0] text-[11px] font-bold">
                    Bot
                  </span>
                </div>
              </div>

              {/* Slot Vago para convite direto */}
              <button
                type="button"
                onClick={() => setActiveSection('amigos')}
                className="flex flex-col items-center text-center group cursor-pointer transition-opacity shrink-0"
              >
                <div className="w-20 h-20 rounded-full border-2 border-dashed border-[#DDDAEB] flex items-center justify-center bg-[#EEEBFF] group-hover:border-[#6B24E0] text-[#5F5B6E] group-hover:text-[#6B24E0] transition-colors">
                  <span className="material-symbols-outlined text-[32px]">add</span>
                </div>
                <div className="mt-2">
                  <h3 className="font-title text-body-md text-[#221D35] font-semibold">
                    Vaga Livre
                  </h3>
                  <p className="text-body-sm text-[#5F5B6E]">Convidar amigo</p>
                  <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[#EEEBFF] text-[#5F5B6E] text-[11px] font-medium">
                    +1 slot
                  </span>
                </div>
              </button>
            </div>
          </section>

          {/* 2. Chat Thread */}
          <section className="bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] shadow-sm flex flex-col flex-1 min-h-[420px] overflow-hidden">
            {/* Chat Header */}
            <div className="px-6 py-4 border-b border-[#DDDAEB] bg-[#EEEBFF]/40 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#6B24E0] text-[20px]">
                  chat_bubble
                </span>
                <span className="font-title text-title-md text-[#221D35] font-bold">
                  Canal de Texto: #lobby-party
                </span>
              </div>
              <form onSubmit={handleQuickJoinRoom} className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={4}
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder="Código 4 letras"
                  className="px-3 py-1 rounded-full bg-white border border-[#DDDAEB] text-body-sm font-mono font-bold text-[#221D35] uppercase w-36 focus:border-[#6B24E0] focus:outline-none"
                />
                <button
                  type="submit"
                  style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                  className="px-3.5 py-1 rounded-full bg-[#6B24E0] text-white font-label text-body-sm font-bold shadow-[0_2px_0_#431393] cursor-pointer"
                >
                  Entrar na Sala
                </button>
              </form>
            </div>

            {/* Messages Body */}
            <div className="flex-1 p-6 flex flex-col gap-5 overflow-y-auto bg-[#FEFEFF]">
              {invites.map((inv) => (
                <div key={inv.id} className="flex items-start gap-3 max-w-xl">
                  <img
                    src={getAvatarUrl(inv.from.avatar || inv.from.displayName)}
                    alt={inv.from.displayName}
                    className="w-10 h-10 rounded-full object-cover border border-[#DDDAEB] shadow-sm bg-white"
                  />
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-title text-body-sm font-bold text-[#221D35]">
                        {inv.from.displayName}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-purple-100 text-[#6B24E0] text-[10px] font-bold">
                        Convite de Sala
                      </span>
                    </div>
                    <div className="bg-[#EEEBFF] rounded-2xl rounded-tl-sm px-4 py-3 text-body-md text-[#221D35] border border-[#DDDAEB] shadow-sm inline-flex flex-col gap-2">
                      <span>
                        Bora jogar <strong>{MODE_LABEL[inv.gameMode] ?? inv.gameMode}</strong> na sala{' '}
                        <strong className="font-mono text-[#6B24E0]">#{inv.roomCode}</strong>!
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          onJoinRoomCode
                            ? onJoinRoomCode(inv.roomCode, inv.gameMode)
                            : onSelectClassic()
                        }
                        style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                        className="self-start px-4 py-1.5 rounded-full bg-[#6B24E0] text-white font-label text-body-sm font-bold shadow-[0_2px_0_#431393] cursor-pointer"
                      >
                        Entrar Agora
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {chatMessages.map((msg) =>
                msg.isMe ? (
                  <div
                    key={msg.id}
                    className="flex items-start justify-end gap-3 self-end max-w-xl"
                  >
                    <div className="flex flex-col items-end">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[11px] text-[#5F5B6E]">{msg.time}</span>
                        <span className="font-title text-body-sm font-bold text-[#6B24E0]">
                          {msg.sender}
                        </span>
                      </div>
                      <div
                        style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                        className="bg-[#6B24E0] text-white rounded-2xl rounded-tr-sm px-4 py-3 text-body-md inline-block shadow-[0_2px_0_#431393]"
                      >
                        {msg.text}
                      </div>
                    </div>
                    <img
                      src={getAvatarUrl(msg.avatar || userAvatar)}
                      alt={userName}
                      className="w-10 h-10 rounded-full object-cover border border-[#6B24E0] shadow-sm bg-white"
                    />
                  </div>
                ) : (
                  <div key={msg.id} className="flex items-start gap-3 max-w-xl">
                    <div className="w-10 h-10 rounded-full bg-[#E9E4FF] border border-purple-300 shadow-sm flex items-center justify-center font-headline font-bold text-[#6B24E0] shrink-0">
                      AI
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-title text-body-sm font-bold text-[#6B24E0]">
                          {msg.sender}
                        </span>
                        {msg.role && (
                          <span className="px-2 py-0.5 rounded-full bg-[#E9E4FF] text-[#6B24E0] text-[10px] font-bold">
                            {msg.role}
                          </span>
                        )}
                        <span className="text-[11px] text-[#5F5B6E]">{msg.time}</span>
                      </div>
                      <div className="bg-[#E9E4FF]/60 rounded-2xl rounded-tl-sm px-4 py-3 text-body-md text-[#221D35] border border-[#6B24E0]/20 shadow-sm inline-block">
                        {msg.text}
                      </div>
                    </div>
                  </div>
                )
              )}
            </div>

            {/* Chat Input Area */}
            <div className="p-4 border-t border-[#DDDAEB] bg-[#FEFEFF]">
              <form onSubmit={handleSendChatMessage} className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => setChatInput((prev) => `${prev} 🎉`)}
                  className="absolute left-3 text-[#5F5B6E] hover:text-[#221D35] transition-colors p-1 cursor-pointer"
                  title="Adicionar reação"
                >
                  <span className="material-symbols-outlined text-[22px]">mood</span>
                </button>

                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Digite sua mensagem no chat da party..."
                  className="w-full pl-12 pr-28 py-3.5 rounded-full bg-[#EEEBFF]/60 border-2 border-[#DDDAEB] text-body-md text-[#221D35] placeholder:text-[#5F5B6E]/60 focus:border-[#6B24E0] focus:bg-white focus:outline-none transition-all"
                />

                <div className="absolute right-2 flex items-center gap-1">
                  <button
                    type="submit"
                    style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                    className="px-4 py-2 rounded-full bg-[#6B24E0] text-white font-label text-body-sm font-bold flex items-center gap-1 shadow-[0_2px_0_#431393] hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer"
                  >
                    <span>Enviar</span>
                    <span className="material-symbols-outlined text-[18px]">send</span>
                  </button>
                </div>
              </form>
            </div>
          </section>
        </main>
      )}

      {/* ==================== 4. AMIGOS ==================== */}
      {activeSection === 'amigos' && (
        <main className="max-w-[1280px] mx-auto w-full px-4 sm:px-6 py-8 flex-1 flex flex-col gap-8">
          {/* Page Header */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="font-headline text-headline-lg text-[#221D35] font-bold tracking-tight">
                Amigos &amp; Parties
              </h1>
              <p className="text-body-md text-[#5F5B6E] mt-1">
                Veja seus {friendsList.length} amigos conectados e envie convites diretos para entrar na sua party.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {user?.friendCode && (
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(user.friendCode || '');
                    toast.success('Seu código de amigo foi copiado!');
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#E9E4FF] text-[#6B24E0] font-label text-body-sm font-bold border border-[#6B24E0]/20 hover:bg-[#6B24E0] hover:text-white transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">content_copy</span>
                  <span>Meu Código: #{user.friendCode}</span>
                </button>
              )}
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5F5B6E] text-[20px]">
                  search
                </span>
                <input
                  type="search"
                  value={friendSearch}
                  onChange={(e) => setFriendSearch(e.target.value)}
                  placeholder="Procurar amigo por nome ou código..."
                  className="pl-10 pr-4 py-2 rounded-full bg-[#FEFEFF] border border-[#DDDAEB] text-body-sm text-[#221D35] placeholder:text-[#5F5B6E]/60 focus:border-[#6B24E0] focus:outline-none w-64 transition-all"
                />
              </div>
            </div>
          </div>

          {/* 1. Party Recentes */}
          <section className="bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] p-6 shadow-sm">
            <div className="flex items-center justify-between mb-5">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[#F49900] text-[22px]">
                  history
                </span>
                <span className="font-label text-body-md font-bold text-[#221D35] uppercase tracking-wider">
                  Party Recentes
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveSection('perfil')}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-[#EEEBFF] text-[#221D35] hover:bg-[#DDDAEB] transition-colors font-label text-body-sm font-bold cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">history</span>
                <span>Histórico</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {recentMatches.length > 0 ? (
                recentMatches.slice(0, 3).map((m, idx) => {
                  const me = m.players.find((p) => p.userId === user?.id);
                  const styles = [
                    {
                      ring: 'from-amber-400 to-amber-600',
                      bg: 'bg-amber-100 text-amber-700',
                      emoji: '🏆',
                      tag: 'MVP',
                      tagStyle: 'bg-[#F49900] text-[#221D35]',
                    },
                    {
                      ring: 'from-indigo-500 to-purple-600',
                      bg: 'bg-purple-100 text-[#6B24E0]',
                      emoji: '⚡',
                      tag: 'Intenso',
                      tagStyle: 'bg-purple-200 text-[#6B24E0]',
                    },
                    {
                      ring: 'from-rose-400 to-rose-600',
                      bg: 'bg-rose-100 text-rose-700',
                      emoji: '⚔️',
                      tag: 'Party',
                      tagStyle: 'bg-rose-200 text-rose-900',
                    },
                  ][idx % 3];
                  return (
                    <div
                      key={m.id}
                      className="bg-[#EEEBFF]/60 rounded-2xl border border-[#DDDAEB] p-4 flex items-center gap-4 hover:border-[#6B24E0]/40 transition-colors"
                    >
                      <div
                        className={`relative w-16 h-16 rounded-full p-1 bg-gradient-to-tr ${styles.ring} shadow-sm shrink-0 flex items-center justify-center`}
                      >
                        <div
                          className={`w-full h-full rounded-full ${styles.bg} flex items-center justify-center font-headline font-bold text-headline-sm`}
                        >
                          {styles.emoji}
                        </div>
                        <span
                          className={`absolute -bottom-1 right-0 px-1.5 py-0.5 rounded-full ${styles.tagStyle} font-bold text-[10px]`}
                        >
                          {styles.tag}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-title text-title-md text-[#221D35] font-bold truncate">
                          {MODE_LABEL[m.gameMode] ?? m.gameMode}
                        </h3>
                        <p className="text-body-sm text-[#5F5B6E] truncate">
                          {m.players.length} jogadores · {m.players.map((p) => p.name).join(', ')}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${me?.won
                              ? 'bg-emerald-100 text-[#217B44]'
                              : 'bg-blue-100 text-blue-700'
                              }`}
                          >
                            {me?.won ? 'Vitória' : 'Partida Concluída'}
                          </span>
                          <span className="text-[11px] text-[#5F5B6E] font-medium">
                            {new Date(m.endedAt).toLocaleDateString('pt-BR')}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="md:col-span-3 bg-[#EEEBFF]/40 rounded-2xl border border-[#DDDAEB] p-6 text-center text-body-sm text-[#5F5B6E]">
                  Suas partidas recentes em grupo aparecerão aqui assim que você jogar com seus amigos!
                </div>
              )}
            </div>
          </section>

          {/* 2. Filter Chips */}
          <section className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setFriendsFilter('all')}
              style={
                friendsFilter === 'all'
                  ? { backgroundColor: '#6B24E0', color: '#FFFFFF' }
                  : { backgroundColor: '#FEFEFF', color: '#221D35' }
              }
              className={`px-5 py-2 rounded-full font-label text-label-md font-bold flex items-center gap-2 transition-colors cursor-pointer ${friendsFilter === 'all'
                ? 'bg-[#6B24E0] text-white shadow-[0_2px_0_#431393]'
                : 'bg-[#FEFEFF] border border-[#DDDAEB] text-[#221D35] hover:bg-[#EEEBFF]'
                }`}
            >
              <span className="material-symbols-outlined text-[18px]">group</span>
              <span>Todos</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[12px] font-bold ${friendsFilter === 'all'
                  ? 'bg-white/20 text-white'
                  : 'bg-[#E9E4FF] text-[#6B24E0]'
                  }`}
              >
                {friendsList.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFriendsFilter('requests')}
              style={
                friendsFilter === 'requests'
                  ? { backgroundColor: '#6B24E0', color: '#FFFFFF' }
                  : { backgroundColor: '#FEFEFF', color: '#221D35' }
              }
              className={`px-5 py-2 rounded-full font-label text-label-md font-bold flex items-center gap-2 transition-colors cursor-pointer ${friendsFilter === 'requests'
                ? 'bg-[#6B24E0] text-white shadow-[0_2px_0_#431393]'
                : 'bg-[#FEFEFF] border border-[#DDDAEB] text-[#221D35] hover:bg-[#EEEBFF]'
                }`}
            >
              <span className="material-symbols-outlined text-[18px]">mail</span>
              <span>Pedidos de Amizade</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[12px] font-bold ${friendsFilter === 'requests'
                  ? 'bg-white/20 text-white'
                  : 'bg-amber-100 text-amber-900'
                  }`}
              >
                {pendingIncoming.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFriendsFilter('add')}
              style={
                friendsFilter === 'add'
                  ? { backgroundColor: '#6B24E0', color: '#FFFFFF' }
                  : { backgroundColor: '#FEFEFF', color: '#221D35' }
              }
              className={`px-5 py-2 rounded-full font-label text-label-md font-bold flex items-center gap-2 transition-colors cursor-pointer ${friendsFilter === 'add'
                ? 'bg-[#6B24E0] text-white shadow-[0_2px_0_#431393]'
                : 'bg-[#FEFEFF] border border-[#DDDAEB] text-[#221D35] hover:bg-[#EEEBFF]'
                }`}
            >
              <span className="material-symbols-outlined text-[18px] text-amber-500">
                person_add
              </span>
              <span>Adicionar Amigo</span>
            </button>
          </section>

          {/* Barra de Adicionar Novo Amigo */}
          <section className="bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] p-6 shadow-sm">
            <form
              onSubmit={handleSendFriendRequest}
              className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#E9E4FF] text-[#6B24E0] flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[22px]">person_add</span>
                </div>
                <div>
                  <h3 className="font-headline text-headline-sm text-[#221D35] font-bold">
                    Adicionar Amigo por Código ou E-mail
                  </h3>
                  <p className="text-body-sm text-[#5F5B6E]">
                    Envie um pedido instantâneo digitando o código de amigo (ex: HX3K7P) ou e-mail.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={addFriendInput}
                  onChange={(e) => setAddFriendInput(e.target.value)}
                  placeholder="Código ou e-mail do amigo..."
                  className="px-4 py-2.5 rounded-full bg-[#EEEBFF] border border-[#DDDAEB] text-body-sm text-[#221D35] placeholder:text-[#5F5B6E]/60 focus:border-[#6B24E0] focus:bg-white focus:outline-none w-full sm:w-64"
                />
                <button
                  type="submit"
                  disabled={sendingFriendReq || !addFriendInput.trim()}
                  style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                  className="px-5 py-2.5 rounded-full bg-[#6B24E0] text-white font-label text-label-md font-bold shadow-[0_2px_0_#431393] hover:brightness-110 disabled:opacity-50 transition-all shrink-0 cursor-pointer"
                >
                  {sendingFriendReq ? 'Enviando...' : 'Enviar Pedido'}
                </button>
              </div>
            </form>
          </section>

          {/* Pedidos Pendentes */}
          {(pendingIncoming.length > 0 || friendsFilter === 'requests') && (
            <section className="bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] p-6 shadow-sm flex flex-col gap-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#DDDAEB]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[24px]">
                      mark_email_unread
                    </span>
                  </div>
                  <div>
                    <h2 className="font-headline text-headline-md text-[#221D35]">
                      Pedidos de Amizade Recebidos ({pendingIncoming.length})
                    </h2>
                    <p className="text-body-sm text-[#5F5B6E]">
                      Aceite para jogar e convidar diretamente para suas salas
                    </p>
                  </div>
                </div>
              </div>

              {pendingIncoming.length === 0 ? (
                <p className="text-body-sm text-[#5F5B6E] py-4 text-center">
                  Nenhum pedido de amizade pendente no momento.
                </p>
              ) : (
                <div className="flex flex-col gap-3">
                  {pendingIncoming.map((req) => (
                    <article
                      key={req.requestId}
                      className="bg-[#EEEBFF]/40 rounded-2xl border border-[#DDDAEB] p-4 flex items-center justify-between"
                    >
                      <div className="flex items-center gap-4">
                        <img
                          src={getAvatarUrl(req.user.avatar || req.user.displayName)}
                          alt={req.user.displayName}
                          className="w-14 h-14 rounded-full object-cover border-2 border-white shadow-sm bg-white"
                        />
                        <div>
                          <h3 className="font-title text-title-md text-[#221D35] font-bold">
                            {req.user.displayName}
                          </h3>
                          <p className="text-body-sm text-[#5F5B6E] mt-0.5">
                            Quer entrar para sua lista de amigos · Brasil SA-1
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleRespondFriend(req.requestId, 'accept')}
                          style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                          className="px-4 py-2 rounded-full bg-[#6B24E0] text-white font-label text-label-md font-bold shadow-[0_2px_0_#431393] cursor-pointer"
                        >
                          Aceitar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRespondFriend(req.requestId, 'decline')}
                          className="px-4 py-2 rounded-full bg-[#FEFEFF] border border-[#DDDAEB] text-[#5F5B6E] hover:text-[#BE423F] font-label text-label-md font-bold cursor-pointer"
                        >
                          Recusar
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 3. List: Amigos Online */}
          <section className="bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] p-6 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#DDDAEB]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-[#217B44] flex items-center justify-center">
                  <span className="material-symbols-outlined text-[24px]">group</span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-headline text-headline-md text-[#221D35]">Seus Amigos</h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#217B44] font-label text-body-sm font-bold">
                      {friendsList.length}
                    </span>
                  </div>
                  <p className="text-body-sm text-[#5F5B6E]">
                    Envie convites instantâneos de party para qualquer amigo da sua lista
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {friendsList
                .filter(
                  (f) =>
                    !friendSearch.trim() ||
                    f.displayName.toLowerCase().includes(friendSearch.toLowerCase()) ||
                    (f.friendCode || '').toLowerCase().includes(friendSearch.toLowerCase())
                )
                .map((friend) => (
                  <article
                    key={friend.id}
                    className="bg-[#EEEBFF]/40 rounded-2xl border border-[#DDDAEB] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#EEEBFF] transition-all"
                  >
                    <div className="flex items-center gap-4">
                      <div className="relative w-14 h-14 rounded-full overflow-hidden border-2 border-white shadow-sm shrink-0 bg-white">
                        <img
                          src={getAvatarUrl(friend.avatar || friend.displayName)}
                          alt={friend.displayName}
                          className="w-full h-full object-cover"
                        />
                        <span
                          className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-[#217B44] rounded-full border-2 border-white"
                          title="Disponível"
                        ></span>
                      </div>
                      <div>
                        <div className="flex items-center gap-2.5">
                          <h3 className="font-title text-title-md text-[#221D35] font-bold">
                            {friend.displayName}
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-[#217B44] font-label text-body-sm font-bold">
                            No lobby
                          </span>
                          <span className="text-amber-500 material-symbols-outlined text-[18px]">
                            star
                          </span>
                        </div>
                        <p className="text-body-sm text-[#5F5B6E] mt-1">
                          {friend.friendCode ? `Código #${friend.friendCode} · ` : ''}
                          Amigo desde {new Date(friend.friendshipSince).toLocaleDateString('pt-BR')} · Brasil SA-1
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 self-end sm:self-center">
                      <button
                        type="button"
                        onClick={() =>
                          onStartRoomWithFriend
                            ? onStartRoomWithFriend(friend.id, friend.displayName)
                            : onSelectClassic()
                        }
                        style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                        className="px-5 py-2 rounded-full bg-[#6B24E0] text-white hover:brightness-110 transition-all font-label text-label-md font-bold shadow-[0_2px_0_#431393] cursor-pointer"
                      >
                        Convidar
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveFriend(friend.id)}
                        title="Remover amigo"
                        className="w-9 h-9 rounded-full bg-[#FEFEFF] border border-[#DDDAEB] text-[#5F5B6E] hover:text-[#BE423F] flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[18px]">person_remove</span>
                      </button>
                    </div>
                  </article>
                ))}

              {friendsList.length === 0 && (
                <div className="py-10 text-center text-[#5F5B6E] text-body-sm">
                  Você ainda não adicionou amigos. Use o campo acima ou compartilhe seu código{' '}
                  {user?.friendCode ? <strong>#{user.friendCode}</strong> : ''} com a turma!
                </div>
              )}
            </div>
          </section>
        </main>
      )}

      {/* ==================== 5. PERFIL ==================== */}
      {activeSection === 'perfil' && (
        <ProfileScreen
          embedded
          onBack={() => setActiveSection('inicio')}
          onNavigate={setActiveSection}
        />
      )}

      {/* ==================== 6. CONFIGURAÇÕES ==================== */}
      {activeSection === 'configuracoes' && (
        <main className="max-w-[860px] mx-auto w-full px-4 sm:px-6 py-8 flex-1 flex flex-col gap-8">
          {/* Page Title Header */}
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-[#221D35] font-bold tracking-tight">
              Preferências e Configurações
            </h1>
            <p className="text-body-md text-[#5F5B6E]">
              Ajuste preferências de áudio, controles, notificações e gerencie as opções da sua conta.
            </p>
          </div>

          {/* 1. Detail Header */}
          <section className="bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-headline text-headline-md text-[#221D35] font-bold">
                {userName}
              </h2>
              <div className="flex items-center gap-2 mt-1 text-body-sm text-[#5F5B6E]">
                <span className="material-symbols-outlined text-[18px] text-[#6B24E0]">dns</span>
                <span className="font-semibold text-[#221D35]">Brasil SA-1</span>
                <span>·</span>
                <span>Conexão Estável</span>
              </div>
            </div>
            <div>
              <button
                type="button"
                onClick={() => setActiveSection('perfil')}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#EEEBFF] border border-[#DDDAEB] text-[#221D35] font-label text-label-md font-bold hover:bg-[#DDDAEB] transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">edit</span>
                <span>Editar Perfil</span>
              </button>
            </div>
          </section>

          {/* 2. Settings Group (Áudio) */}
          <section className="bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] p-6 shadow-sm flex flex-col gap-6">
            <div className="flex items-center gap-3 pb-3 border-b border-[#DDDAEB]">
              <div className="w-10 h-10 rounded-xl bg-purple-100 text-[#6B24E0] flex items-center justify-center">
                <span className="material-symbols-outlined text-[24px]">volume_up</span>
              </div>
              <div>
                <h2 className="font-headline text-headline-sm text-[#221D35] font-bold">
                  Áudio &amp; Jogo
                </h2>
                <p className="text-body-sm text-[#5F5B6E]">
                  Efeitos sonoros das partidas, feedback tátil e sincronização entre plataformas
                </p>
              </div>
            </div>

            <div className="flex flex-col divide-y divide-[#DDDAEB]">
              {/* Entry 1: Efeitos Sonoros */}
              <div className="py-4 flex items-center justify-between px-2">
                <div className="max-w-md">
                  <h3 className="font-title text-title-md text-[#221D35] font-bold flex items-center gap-2">
                    <span>Efeitos Sonoros das Partidas</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${!isMuted
                        ? 'bg-emerald-100 text-[#217B44]'
                        : 'bg-rose-100 text-[#BE423F]'
                        }`}
                    >
                      {!isMuted ? 'Ativado' : 'Silenciado'}
                    </span>
                  </h3>
                  <p className="text-body-sm text-[#5F5B6E] mt-0.5">
                    Reproduz sons de cronômetro, revelação de cartas e alertas de rodada
                  </p>
                </div>
                <div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!isMuted}
                      onChange={handleToggleSound}
                      className="sr-only peer"
                    />
                    <div className="w-14 h-8 bg-[#DDDAEB] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-[#6B24E0]"></div>
                  </label>
                </div>
              </div>

              {/* Entry 2: Feedback Tátil / Vibração */}
              <div className="py-4 flex items-center justify-between px-2">
                <div className="max-w-md">
                  <h3 className="font-title text-title-md text-[#221D35] font-bold flex items-center gap-2">
                    <span>Vibração &amp; Feedback Tátil</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#E9E4FF] text-[#6B24E0] text-[11px] font-bold">
                      Mobile
                    </span>
                  </h3>
                  <p className="text-body-sm text-[#5F5B6E] mt-0.5">
                    Responde com vibração suave ao virar cartas e votar nos jogos
                  </p>
                </div>
                <div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hapticsEnabled}
                      onChange={(e) => {
                        setHapticsEnabled(e.target.checked);
                        localStorage.setItem('ito_haptics', String(e.target.checked));
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-14 h-8 bg-[#DDDAEB] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-[#6B24E0]"></div>
                  </label>
                </div>
              </div>

              {/* Entry 3: Crossplay */}
              <div className="py-4 flex items-center justify-between px-2">
                <div className="max-w-md">
                  <h3 className="font-title text-title-md text-[#221D35] font-bold">Crossplay</h3>
                  <p className="text-body-sm text-[#5F5B6E] mt-0.5">
                    Permite convidar e jogar com amigos entre o navegador Web e o aplicativo Android
                  </p>
                </div>
                <div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={crossplayEnabled}
                      onChange={(e) => {
                        setCrossplayEnabled(e.target.checked);
                        localStorage.setItem('ito_crossplay', String(e.target.checked));
                      }}
                      className="sr-only peer"
                    />
                    <div className="w-14 h-8 bg-[#DDDAEB] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[4px] after:left-[4px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-6 after:w-6 after:transition-all peer-checked:bg-[#6B24E0]"></div>
                  </label>
                </div>
              </div>
            </div>

            {/* 3. Slider (Volume Geral do Jogo) */}
            <div className="pt-4 border-t border-[#DDDAEB]">
              <div className="flex items-center justify-between mb-2">
                <label
                  htmlFor="volume-range"
                  className="font-title text-title-md text-[#221D35] font-bold"
                >
                  Volume Geral do Jogo
                </label>
                <span className="font-headline text-headline-sm font-bold text-[#6B24E0] bg-[#E9E4FF] px-3 py-0.5 rounded-full">
                  {isMuted ? '0%' : `${volume}%`}
                </span>
              </div>
              <div className="relative flex items-center">
                <input
                  id="volume-range"
                  type="range"
                  min="0"
                  max="100"
                  value={isMuted ? 0 : volume}
                  onChange={(e) => handleVolumeChange(Number(e.target.value))}
                  className="w-full h-3 bg-[#DDDAEB] rounded-lg appearance-none cursor-pointer accent-light-primary"
                />
              </div>
              <div className="flex items-center justify-between text-body-sm text-[#5F5B6E] mt-2 font-medium">
                <span>0%</span>
                <span>100%</span>
              </div>
            </div>
          </section>

          {/* 4. Action Bar */}
          <section className="bg-[#FEFEFF] rounded-3xl border-2 border-[#DDDAEB] p-5 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 font-label text-body-sm font-bold">
                <span className="material-symbols-outlined text-[18px]">tag</span>
                <span>{user?.friendCode ? `#${user.friendCode}` : userName}</span>
              </div>
              <div className="w-8 h-8 rounded-full bg-[#EEEBFF] text-[#221D35] flex items-center justify-center">
                <span className="material-symbols-outlined text-[20px]">settings</span>
              </div>
            </div>

            <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
              <button
                type="button"
                onClick={logout}
                className="px-5 py-2.5 rounded-full bg-rose-50 text-[#BE423F] hover:bg-rose-100 transition-colors font-label text-label-md font-bold border border-rose-200 flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">logout</span>
                <span>Sair da Conta</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveSection('amigos')}
                style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#6B24E0] text-white font-label text-label-md font-bold shadow-[0_3px_0_#431393] hover:brightness-110 active:translate-y-0.5 transition-all cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">person_add</span>
                <span>Convidar Amigo</span>
              </button>
            </div>
          </section>
        </main>
      )}

      {/* Footer */}
      <AppFooter />

      {/* Mobile Bottom Nav */}
      <BottomNav
        activeTab={activeSection}
        onChange={setActiveSection}
        hasNotification={invites.length > 0 || pendingIncoming.length > 0}
      />

      <AvatarPickerModal
        isOpen={isAvatarModalOpen}
        onClose={() => setIsAvatarModalOpen(false)}
        currentAvatar={userAvatar}
        playerName={userName}
        onSave={handleSaveAvatar}
      />
    </div>
  );
}
