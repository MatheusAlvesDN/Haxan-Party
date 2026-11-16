import { useState } from 'react';
import { ChevronLeft, Copy, Crown, ArrowRight, QrCode, UserPlus, Check, ChevronDown } from 'lucide-react';
import { toast } from 'sonner';
import type { GameMode } from '../../game/protocol';
import { AvatarPickerModal } from '../common/AvatarPickerModal';
import { FriendsModal } from '../friends/FriendsModal';
import { getAvatarUrl } from '../../utils/avatarService';
import { HaxanLogo } from '../common/HaxanLogo';

type ConnectedPlayer = { id: string; name: string; avatar?: string };

const AVAILABLE_MODES: {
  id: GameMode;
  title: string;
  minPlayers: number;
}[] = [
  { id: 'classic', title: 'ITO Clássico', minPlayers: 2 },
  { id: 'impostor', title: 'O Impostor', minPlayers: 3 },
  { id: 'whoami', title: 'Quem Sou Eu?', minPlayers: 2 },
  { id: 'whatdoyouknow', title: 'O Que Você Sabe?', minPlayers: 3 },
];

export const MultiplayerLobbyScreen = ({
  onBack,
  roomCode,
  isHost,
  connectedPlayers,
  playerId,
  onUpdateAvatar,
  onStartGame,
  gameMode,
  onSelectGameMode,
}: {
  onBack: () => void;
  roomCode: string;
  isHost: boolean;
  connectedPlayers: ConnectedPlayer[];
  playerId?: string;
  onUpdateAvatar?: (avatar: string) => void;
  onStartGame: () => void;
  gameMode: GameMode;
  onSelectGameMode?: (mode: GameMode) => void;
}) => {
  const [copied, setCopied] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [showFriendsModal, setShowFriendsModal] = useState(false);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const myPlayer = connectedPlayers.find((p) => p.id === playerId) || (isHost ? connectedPlayers[0] : null);
  const myAvatar = myPlayer?.avatar || (myPlayer ? `avataaars:${myPlayer.name}` : '');

  const selectedModeConfig = AVAILABLE_MODES.find(m => m.id === gameMode) || AVAILABLE_MODES[0];
  const minRequired = selectedModeConfig.minPlayers;
  const canStart = connectedPlayers.length >= minRequired;

  const copyToClipboard = () => {
    navigator.clipboard.writeText(roomCode);
    setCopied(true);
    toast.success('Código copiado!');
    setTimeout(() => setCopied(false), 2000);
  };

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(
    `${window.location.origin}${window.location.pathname}?room=${roomCode}&mode=${gameMode}`
  )}`;

  return (
    <div className="flex-1 flex flex-col lg:flex-row w-full h-full min-h-screen bg-[#F0F4FA] overflow-y-auto lg:overflow-hidden relative text-slate-800 font-sans">
      {/* Botão de Voltar */}
      <button
        onClick={onBack}
        aria-label="Voltar"
        className="absolute top-4 left-4 z-40 w-11 h-11 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-200 text-slate-700 hover:text-[#1D4ED8] transition-colors"
      >
        <ChevronLeft size={24} />
      </button>

      {/* Lado Esquerdo (Página 9 do PDF) */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10 lg:p-12 relative z-10 shrink-0">
        <div className="space-y-4">
          <div className="pt-2">
            <HaxanLogo size="lg" stacked={true} />
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#1D4ED8] max-w-sm leading-tight">
            Mais amigos. Mais risadas.<br />Sempre um bom jogo.
          </h2>
        </div>

        <div className="my-auto py-6 flex items-center justify-center lg:justify-start">
          <img
            src="/assets/illustrations/hero-kids-table.png"
            alt="Amigos na Sala Multiplayer"
            className="w-full max-w-md lg:max-w-lg object-contain drop-shadow-md rounded-2xl select-none pointer-events-none"
          />
        </div>

        <div className="hidden lg:block text-xs font-semibold text-slate-400">
          Häxan Party • Sala de Espera
        </div>
      </div>

      {/* Lado Direito: Card da Sala Multiplayer (Página 9 do PDF) */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-10 lg:overflow-y-auto">
        <div className="w-full max-w-[440px] bg-white rounded-[2rem] shadow-[0_12px_45px_rgba(29,78,216,0.07)] border border-slate-100 p-6 sm:p-8 animate-fade-in space-y-5">
          {/* Código da Sala em Destaque */}
          <div>
            <span className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Código da sala
            </span>
            <div className="bg-[#EBF2FA] rounded-2xl p-4 flex items-center justify-between">
              <span className="text-4xl sm:text-5xl font-black text-[#1D4ED8] tracking-widest font-mono">
                {roomCode}
              </span>
              <button
                onClick={copyToClipboard}
                className="w-12 h-12 bg-white rounded-xl shadow-xs border border-blue-100 flex items-center justify-center text-[#1D4ED8] hover:bg-blue-50 transition-all active:scale-95"
                title="Copiar código"
              >
                {copied ? <Check size={20} className="text-emerald-600" /> : <Copy size={20} />}
              </button>
            </div>
          </div>

          {/* Botões: Convidar Amigos | QR Code */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setShowFriendsModal(true)}
              className="bg-[#F0F4FA] hover:bg-[#E2EAF5] text-slate-700 font-bold text-xs py-3 rounded-2xl flex items-center justify-center gap-2 border border-slate-200/80 transition-all active:scale-95 cursor-pointer"
            >
              <UserPlus size={16} className="text-[#1D4ED8]" />
              Convidar Amigos
            </button>
            <button
              onClick={() => setShowQrModal(true)}
              className="bg-[#F0F4FA] hover:bg-[#E2EAF5] text-slate-700 font-bold text-xs py-3 rounded-2xl flex items-center justify-center gap-2 border border-slate-200/80 transition-all active:scale-95 cursor-pointer"
            >
              <QrCode size={16} className="text-[#1D4ED8]" />
              QR Code
            </button>
          </div>

          {/* Escolher Jogo (Dropdown) */}
          <div className="relative">
            <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1.5 ml-0.5">
              Escolher jogo
            </label>
            <button
              type="button"
              disabled={!isHost}
              onClick={() => isHost && setDropdownOpen(!dropdownOpen)}
              className={`w-full bg-[#F0F4FA] border border-slate-200/80 rounded-2xl px-4 py-3 flex items-center justify-between text-sm font-bold text-slate-800 ${
                isHost ? 'cursor-pointer hover:border-[#1D4ED8]' : 'cursor-default opacity-90'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-[#1D4ED8] text-white flex items-center justify-center font-black text-xs">
                  H
                </div>
                <span>{selectedModeConfig.title}</span>
              </div>
              {isHost && <ChevronDown size={18} className="text-slate-400" />}
            </button>

            {dropdownOpen && (
              <div className="absolute top-full left-0 w-full mt-2 bg-white rounded-2xl shadow-xl border border-slate-100 p-2 z-30 space-y-1">
                {AVAILABLE_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    onClick={() => {
                      onSelectGameMode?.(mode.id);
                      setDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl font-bold text-xs flex items-center justify-between ${
                      gameMode === mode.id ? 'bg-[#EBF2FA] text-[#1D4ED8]' : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <span>{mode.title}</span>
                    <span className="text-[10px] text-slate-400 font-semibold">Min: {mode.minPlayers}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Participantes Conectados em Tempo Real */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Participantes ({connectedPlayers.length}/8)
              </span>
              {!canStart && (
                <span className="text-[11px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
                  Mínimo: {minRequired} jogadores
                </span>
              )}
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {connectedPlayers.map((player, index) => {
                const isPlayerHost = index === 0;
                return (
                  <div
                    key={player.id}
                    className="bg-[#F8FAFD] rounded-2xl p-3 flex items-center justify-between border border-slate-100"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-100 border border-white shadow-xs shrink-0">
                        <img
                          src={getAvatarUrl(player.avatar || player.name)}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="font-bold text-sm text-slate-800 truncate max-w-[160px]">
                        {player.name}
                      </span>
                    </div>

                    {isPlayerHost && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200/80 px-2.5 py-1 rounded-full">
                        <Crown size={12} className="text-amber-500" />
                        Líder
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Status e Ação */}
          <div className="pt-2">
            {!isHost ? (
              <p className="text-center text-xs font-bold text-slate-400 py-3">
                Aguardando o líder iniciar a partida...
              </p>
            ) : (
              <button
                type="button"
                onClick={onStartGame}
                disabled={!canStart}
                className="w-full bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-400 text-white font-black text-sm uppercase tracking-wide py-4 rounded-2xl shadow-[0_4px_14px_rgba(29,78,216,0.3)] disabled:shadow-none transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
              >
                Avançar para Temas <ArrowRight size={18} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal QR Code */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-3xl p-6 text-center max-w-xs w-full shadow-2xl space-y-4">
            <h3 className="font-bold text-slate-800 text-base">QR Code da Sala</h3>
            <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex justify-center">
              <img src={qrImageUrl} alt="QR Code" className="w-48 h-48 rounded-xl" />
            </div>
            <p className="text-xs text-slate-500 font-medium">
              Peça para seus amigos apontarem a câmera do celular para este código.
            </p>
            <button
              onClick={() => setShowQrModal(false)}
              className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold py-2.5 rounded-xl text-xs"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      <FriendsModal
        isOpen={showFriendsModal}
        onClose={() => setShowFriendsModal(false)}
        currentRoomCode={roomCode}
        currentGameMode={gameMode}
      />

      <AvatarPickerModal
        isOpen={isAvatarModalOpen}
        onClose={() => setIsAvatarModalOpen(false)}
        currentAvatar={myAvatar}
        playerName={myPlayer?.name}
        onSave={(newAvatar) => onUpdateAvatar?.(newAvatar)}
      />
    </div>
  );
};
