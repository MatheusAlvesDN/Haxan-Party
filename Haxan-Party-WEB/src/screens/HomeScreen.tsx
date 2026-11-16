import { useState, useEffect } from 'react';
import { Search, ChevronRight, Smartphone, Download, Gamepad2, Users, Trophy, DoorOpen } from 'lucide-react';
import { AppHeader } from '../components/common/AppHeader';
import { BottomNav } from '../components/common/BottomNav';
import { AvatarPickerModal } from '../components/common/AvatarPickerModal';
import { HaxanLogo } from '../components/common/HaxanLogo';
import { getPlayerAvatar, savePlayerAvatar } from '../utils/avatarService';
import { useAuth } from '../contexts/AuthContext';
import { cloudSync } from '../services/cloudSync';
import { api, type GameInviteItem } from '../services/api';

interface Props {
  onSelectClassic: () => void;
  onSelectImpostor: () => void;
  onSelectWhoAmI: () => void;
  onSelectWhatDoYouKnow: () => void;
  onSelectTranslator?: () => void;
  onOpenProfile?: () => void;
  onOpenFriends?: () => void;
  onOpenConnection?: () => void;
}

export function HomeScreen({
  onSelectClassic,
  onSelectImpostor,
  onSelectWhoAmI,
  onSelectWhatDoYouKnow,
  onSelectTranslator,
  onOpenProfile,
  onOpenFriends,
}: Props) {
  const { user } = useAuth();
  const userName = user?.displayName || 'Jogador';
  const [activeTab, setActiveTab] = useState<'play' | 'rooms' | 'challenges' | 'profile'>('play');
  const [searchQuery, setSearchQuery] = useState('');
  const [userAvatar, setUserAvatar] = useState(() => {
    return user?.avatar || localStorage.getItem('ito_user_avatar') || localStorage.getItem('ito_player_avatar') || getPlayerAvatar(user?.displayName || 'Jogador');
  });
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [invites, setInvites] = useState<GameInviteItem[]>([]);

  // Carregar dados reais (convites de amigos)
  useEffect(() => {
    if (user && !user.isGuest) {
      api.invites.list().then(setInvites).catch(() => {});
    }
  }, [user?.id]);

  const handleSaveAvatar = (newAvatar: string) => {
    setUserAvatar(newAvatar);
    localStorage.setItem('ito_user_avatar', newAvatar);
    localStorage.setItem('ito_player_avatar', newAvatar);
    savePlayerAvatar(userName, newAvatar);
    cloudSync.updateProfile({ avatar: newAvatar }).catch(() => {});
  };

  const gameItems = [
    {
      id: 'classic',
      name: 'ITO Clássico',
      description: 'Descubra o pensamento do grupo em um jogo de conexões e criatividade.',
      players: '3-8 jogadores',
      duration: '20-30 minutos',
      difficulty: 'Fácil',
      color: 'bg-blue-50 text-[#1D4ED8]',
      badgeColor: 'bg-blue-100 text-[#1D4ED8]',
      action: onSelectClassic,
    },
    {
      id: 'whoami',
      name: 'Quem Sou Eu?',
      description: 'Adivinhe qual personagem ou personalidade você é através de pistas.',
      players: '2-12 jogadores',
      duration: '15-25 minutos',
      difficulty: 'Fácil',
      color: 'bg-amber-50 text-amber-600',
      badgeColor: 'bg-amber-100 text-amber-800',
      action: onSelectWhoAmI,
    },
    {
      id: 'impostor',
      name: 'O Impostor',
      description: 'Dedução social e blefe. Encontre quem recebeu a palavra secreta diferente.',
      players: '3-10 jogadores',
      duration: '10-20 minutos',
      difficulty: 'Médio',
      color: 'bg-purple-50 text-purple-600',
      badgeColor: 'bg-purple-100 text-purple-800',
      action: onSelectImpostor,
    },
    {
      id: 'whatdoyouknow',
      name: 'O Que Você Sabe?',
      description: 'Descubra afinidades, opiniões e segredos hilários entre os amigos.',
      players: '3-8 jogadores',
      duration: '15-20 minutos',
      difficulty: 'Fácil',
      color: 'bg-emerald-50 text-emerald-600',
      badgeColor: 'bg-emerald-100 text-emerald-800',
      action: onSelectWhatDoYouKnow,
    },
    {
      id: 'translator',
      name: 'Telefone Sem Fio',
      description: 'Cadeia de traduções globais hilárias geradas em múltiplos idiomas.',
      players: '2-8 jogadores',
      duration: '10-15 minutos',
      difficulty: 'Fácil',
      color: 'bg-indigo-50 text-indigo-600',
      badgeColor: 'bg-indigo-100 text-indigo-800',
      action: onSelectTranslator || onSelectClassic,
    },
  ];

  const filteredGames = gameItems.filter(g =>
    g.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    g.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex-1 flex w-full h-full bg-[#F0F4FA] overflow-hidden text-slate-800 font-sans">
      {/* Sidebar Lateral para Desktop (Página 5 do PDF) */}
      <aside className="hidden lg:flex flex-col justify-between w-64 bg-white border-r border-slate-200/80 p-6 shrink-0 z-20">
        <div className="space-y-8">
          <div className="px-2">
            <HaxanLogo size="md" />
          </div>

          <nav className="space-y-1.5">
            <button
              onClick={() => setActiveTab('play')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm transition-all ${
                activeTab === 'play'
                  ? 'bg-[#EBF2FA] text-[#1D4ED8]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Gamepad2 size={20} />
              Início
            </button>

            <button
              onClick={onSelectClassic}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all cursor-pointer"
            >
              <Gamepad2 size={20} />
              Jogar
            </button>

            {onOpenFriends && (
              <button
                onClick={onOpenFriends}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all cursor-pointer"
              >
                <Users size={20} />
                Meus Amigos
              </button>
            )}

            <button
              onClick={() => setActiveTab('challenges')}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm transition-all ${
                activeTab === 'challenges'
                  ? 'bg-[#EBF2FA] text-[#1D4ED8]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
            >
              <Trophy size={20} />
              Desafios
            </button>

            {onOpenProfile && (
              <button
                onClick={onOpenProfile}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl font-bold text-sm text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all cursor-pointer"
              >
                <Users size={20} />
                Perfil
              </button>
            )}
          </nav>
        </div>

        {/* Badge inferior na barra lateral */}
        <div className="bg-[#EBF2FA] rounded-2xl p-3.5 text-center">
          <p className="text-[11px] font-black text-[#1D4ED8] uppercase tracking-wider leading-relaxed">
            JOGAR<br />CONECTAR<br />RIR<br />SEMPRE
          </p>
        </div>
      </aside>

      {/* Conteúdo Principal */}
      <main className="flex-1 flex flex-col h-full overflow-y-auto relative pb-28 lg:pb-12">
        <AppHeader
          userName={userName}
          userAvatar={userAvatar}
          onAvatarClick={() => setIsAvatarModalOpen(true)}
          onFriendsClick={onOpenFriends}
          hasFriendRequests={invites.length > 0}
        />

        {/* Barra de Busca (Página 5) */}
        <div className="px-6 mb-6">
          <div className="bg-white rounded-full flex items-center px-4 py-3.5 shadow-sm border border-slate-200/80 max-w-xl">
            <Search className="w-5 h-5 text-slate-400 shrink-0" />
            <input
              type="text"
              placeholder="Procurar um jogo ou tema..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none outline-none flex-1 ml-3 text-sm font-semibold text-slate-700 placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Hero Card de Boas-Vindas com Ilustração 3D */}
        <div className="px-6 mb-8">
          <div className="bg-gradient-to-r from-[#1D4ED8] to-[#2563EB] rounded-[2rem] p-6 sm:p-8 text-white relative overflow-hidden shadow-[0_12px_35px_rgba(29,78,216,0.18)] flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="relative z-10 max-w-md">
              <span className="text-blue-200 font-semibold text-sm">Olá,</span>
              <h2 className="text-2xl sm:text-3xl font-black mb-2 leading-tight">
                Que bom te ver por aqui!
              </h2>
              <p className="text-blue-100 text-sm font-medium leading-relaxed mb-6">
                Mais jogos, mais risadas, mais pessoas incríveis.
              </p>
              <button
                onClick={onSelectClassic}
                className="bg-[#F97316] hover:bg-orange-600 text-white font-black text-sm uppercase tracking-wide px-6 py-3.5 rounded-full inline-flex items-center gap-2 shadow-[0_4px_14px_0_rgba(249,115,22,0.4)] transition-all active:scale-95 cursor-pointer"
              >
                Jogar Agora <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="relative z-10 shrink-0 w-full md:w-auto flex justify-center">
              <img
                src="/assets/illustrations/hero-kids-table.png"
                alt="Amigos jogando"
                className="w-64 sm:w-80 object-contain drop-shadow-lg select-none pointer-events-none"
              />
            </div>
          </div>
        </div>

        {/* Card Destaque: Jogo da Semana (ITO Clássico) */}
        <div className="px-6 mb-8">
          <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="flex-1">
              <div className="inline-block bg-orange-500 text-white px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider mb-3">
                Jogo da semana
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-800 mb-2">
                ITO Clássico
              </h3>
              <p className="text-slate-500 text-sm font-medium leading-relaxed mb-4 max-w-xl">
                Descubra o pensamento do grupo em um jogo de conexões e criatividade. Ordene suas cartas cooperativamente através de pistas subjetivas sem revelar o número!
              </p>
              <div className="flex flex-wrap gap-2 mb-4">
                <span className="bg-slate-100 text-slate-700 px-3 py-1 rounded-full text-xs font-bold">
                  👥 3-8 jogadores
                </span>
                <span className="bg-slate-100 text-slate-700 px-3 py-1 rounded-full text-xs font-bold">
                  ⏱️ 20-30 minutos
                </span>
                <span className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-xs font-bold">
                  ⭐ Fácil dificuldade
                </span>
              </div>
            </div>

            <button
              onClick={onSelectClassic}
              className="w-full md:w-auto bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-black text-sm uppercase tracking-wide px-8 py-4 rounded-2xl shadow-[0_4px_14px_rgba(29,78,216,0.3)] transition-all active:scale-95 shrink-0 cursor-pointer"
            >
              Jogar Agora
            </button>
          </div>
        </div>

        {/* Seção Outros Jogos */}
        <div className="px-6 mb-8">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-black text-slate-800">Outros jogos</h3>
            <span className="text-xs font-bold text-slate-400">
              {filteredGames.length} disponíveis
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {filteredGames.map((game) => (
              <div
                key={game.id}
                onClick={game.action}
                className="bg-white rounded-3xl p-5 shadow-sm border border-slate-100 hover:border-[#1D4ED8]/30 transition-all cursor-pointer flex flex-col justify-between group active:scale-[0.98]"
              >
                <div>
                  <div className="flex justify-between items-start mb-3">
                    <div className={`w-12 h-12 rounded-2xl ${game.color} flex items-center justify-center font-black text-sm`}>
                      H
                    </div>
                    <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full ${game.badgeColor}`}>
                      {game.difficulty}
                    </span>
                  </div>
                  <h4 className="font-black text-slate-800 text-base group-hover:text-[#1D4ED8] transition-colors mb-1">
                    {game.name}
                  </h4>
                  <p className="text-slate-500 text-xs font-medium line-clamp-2 mb-4 leading-relaxed">
                    {game.description}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs text-slate-400 font-bold">
                  <span>{game.players}</span>
                  <ChevronRight size={16} className="text-slate-300 group-hover:text-[#1D4ED8] transition-colors" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Seção Salas para se Juntar (Sem nenhum dado mockado) */}
        <div className="px-6 mb-8">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-black text-slate-800">Entrar em uma Sala</h3>
          </div>

          {/* Convites de amigos em tempo real (se houver) */}
          {invites.length > 0 ? (
            <div className="space-y-3 mb-4">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Convites Recebidos</h4>
              {invites.map((inv) => (
                <div key={inv.id} className="bg-white rounded-2xl p-4 border border-blue-100 shadow-sm flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-800 text-sm">Convite de {inv.from.displayName}</p>
                    <p className="text-xs text-slate-500">Sala: <strong className="font-mono text-[#1D4ED8]">{inv.roomCode}</strong> ({inv.gameMode})</p>
                  </div>
                  <button
                    onClick={() => onSelectClassic()}
                    className="bg-[#1D4ED8] text-white text-xs font-bold px-4 py-2 rounded-xl"
                  >
                    Aceitar
                  </button>
                </div>
              ))}
            </div>
          ) : null}

          {/* Card Rápido para Entrar em Sala Existente */}
          <div className="bg-white rounded-[2rem] p-6 shadow-sm border border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-[#1D4ED8] flex items-center justify-center shrink-0">
                <DoorOpen size={24} />
              </div>
              <div>
                <h4 className="font-bold text-slate-800 text-base">Tem o código de uma sala?</h4>
                <p className="text-slate-500 text-xs font-medium">Digite o código de 4 letras para entrar direto na partida com seus amigos.</p>
              </div>
            </div>

            <button
              onClick={onSelectClassic}
              className="bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold text-xs px-6 py-3 rounded-xl transition-all active:scale-95 whitespace-nowrap"
            >
              Entrar em Sala
            </button>
          </div>
        </div>

        {/* Banner Android APK */}
        <div className="px-6 mb-8">
          <div className="bg-gradient-to-r from-emerald-600 to-teal-700 rounded-[2rem] p-5 text-white flex items-center justify-between shadow-sm overflow-hidden relative">
            <div className="relative z-10 flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center shrink-0 backdrop-blur-sm border border-white/20">
                <Smartphone className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-base leading-tight">App para Android</h3>
                <p className="text-emerald-100 text-xs mt-0.5 font-medium">Baixe o APK e jogue direto no celular.</p>
              </div>
            </div>
            <a
              href="/haxan-party.apk"
              download="HaxanParty.apk"
              className="relative z-10 bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-black px-4 py-2.5 rounded-full whitespace-nowrap shadow-sm active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} strokeWidth={2.5} />
              Baixar APK
            </a>
          </div>
        </div>
      </main>

      <BottomNav
        activeTab={activeTab}
        onChange={(tab) => {
          if (tab === 'profile' && onOpenProfile) onOpenProfile();
          else setActiveTab(tab);
        }}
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
