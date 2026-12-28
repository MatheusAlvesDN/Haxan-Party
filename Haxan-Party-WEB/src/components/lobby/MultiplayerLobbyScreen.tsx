import { useState } from 'react';
import {
  ChevronLeft,
  Copy,
  Crown,
  ArrowRight,
  QrCode,
  UserPlus,
  Check,
  ChevronDown,
} from 'lucide-react';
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
    { id: 'supertrunfo', title: 'Super Trunfo', minPlayers: 2 },
    { id: 'playedwith', title: 'Joguei Com', minPlayers: 2 },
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

  const myPlayer =
    connectedPlayers.find((p) => p.id === playerId) || (isHost ? connectedPlayers[0] : null);
  const myAvatar = myPlayer?.avatar || (myPlayer ? `avataaars:${myPlayer.name}` : '');

  const selectedModeConfig =
    AVAILABLE_MODES.find((m) => m.id === gameMode) || AVAILABLE_MODES[0];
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
    <div className="flex-1 flex flex-col lg:flex-row w-full h-full min-h-screen bg-light-background overflow-y-auto lg:overflow-hidden relative text-ink font-body">
      {/* Botão de Voltar */}
      <button
        onClick={onBack}
        aria-label="Voltar"
        className="absolute top-4 left-4 z-40 w-11 h-11 flex items-center justify-center rounded-full bg-light-surface shadow-sm border border-line text-ink hover:text-light-primary transition-colors cursor-pointer"
      >
        <ChevronLeft size={24} />
      </button>

      {/* Lado Esquerdo */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10 lg:p-12 relative z-10 shrink-0">
        <div className="space-y-4">
          <div className="pt-2">
            <HaxanLogo size="lg" />
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary-soft text-light-primary font-label text-body-sm font-bold">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            Party Conectada ({connectedPlayers.length}/8)
          </div>
          <h2 className="font-headline text-headline-lg sm:text-display-lg font-extrabold text-ink max-w-sm leading-tight">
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

        <div className="hidden lg:block text-body-sm font-semibold text-ink-2">
          Haxan Party · Sala de Espera #{roomCode} · Brasil SA-1
        </div>
      </div>

      {/* Lado Direito: Card da Sala Multiplayer */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-10 lg:overflow-y-auto">
        <div className="w-full max-w-[440px] bg-light-surface rounded-3xl shadow-sm border-2 border-line p-6 sm:p-8 animate-fade-in space-y-5">
          {/* Código da Sala em Destaque */}
          <div>
            <span className="block text-body-sm font-bold text-ink-2 uppercase tracking-wider mb-2">
              Código da sala
            </span>
            <div className="bg-light-surface-2/80 border border-line rounded-2xl p-4 flex items-center justify-between">
              <span className="text-4xl sm:text-5xl font-black text-light-primary tracking-widest font-mono">
                {roomCode}
              </span>
              <button
                onClick={copyToClipboard}
                className="w-12 h-12 bg-light-surface rounded-xl shadow-xs border border-line flex items-center justify-center text-light-primary hover:bg-primary-soft transition-all active:scale-95 cursor-pointer"
                title="Copiar código"
              >
                {copied ? <Check size={20} className="text-success" /> : <Copy size={20} />}
              </button>
            </div>
          </div>

          {/* Botões: Convidar Amigos | QR Code */}
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={() => setShowFriendsModal(true)}
              className="bg-primary-soft hover:bg-light-primary hover:text-white text-light-primary font-label font-bold text-body-sm py-3 rounded-full flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <UserPlus size={16} />
              Convidar Amigos
            </button>
            <button
              onClick={() => setShowQrModal(true)}
              className="bg-light-surface-2 hover:bg-line text-ink font-label font-bold text-body-sm py-3 rounded-full flex items-center justify-center gap-2 border border-line transition-all cursor-pointer"
            >
              <QrCode size={16} className="text-light-primary" />
              QR Code
            </button>
          </div>

          {/* Escolher Jogo (Dropdown) */}
          <div className="relative">
            <label className="block text-body-sm font-bold text-ink-2 uppercase tracking-wider mb-1.5 ml-0.5">
              Escolher jogo
            </label>
            <button
              type="button"
              disabled={!isHost}
              onClick={() => isHost && setDropdownOpen(!dropdownOpen)}
              className={`w-full bg-light-surface-2/60 border-2 border-line rounded-2xl px-4 py-3 flex items-center justify-between text-body-md font-bold text-ink ${isHost ? 'cursor-pointer hover:border-light-primary' : 'cursor-default opacity-90'
                }`}
            >
              <div className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-light-primary text-white flex items-center justify-center font-black text-xs shadow-[0_2px_0_#431393]">
                  <span className="material-symbols-outlined text-[16px]">sports_esports</span>
                </div>
                <span>{selectedModeConfig.title}</span>
              </div>
              {isHost && <ChevronDown size={18} className="text-ink-2" />}
            </button>

            {dropdownOpen && (
              <div className="absolute top-full left-0 w-full mt-2 bg-light-surface rounded-2xl shadow-xl border-2 border-line p-2 z-30 space-y-1">
                {AVAILABLE_MODES.map((mode) => (
                  <button
                    key={mode.id}
                    onClick={() => {
                      onSelectGameMode?.(mode.id);
                      setDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl font-bold text-body-sm flex items-center justify-between cursor-pointer ${gameMode === mode.id
                      ? 'bg-primary-soft text-light-primary'
                      : 'text-ink hover:bg-light-surface-2'
                      }`}
                  >
                    <span>{mode.title}</span>
                    <span className="text-[11px] text-ink-2 font-semibold">
                      Min: {mode.minPlayers}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Participantes Conectados em Tempo Real */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <span className="text-body-sm font-bold text-ink-2 uppercase tracking-wider">
                Participantes ({connectedPlayers.length}/8)
              </span>
              {!canStart && (
                <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                  Mínimo: {minRequired} jogadores
                </span>
              )}
            </div>

            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {connectedPlayers.map((player, index) => {
                const isPlayerHost = index === 0;
                const isMe = player.id === playerId;
                return (
                  <div
                    key={player.id}
                    onClick={() => isMe && setIsAvatarModalOpen(true)}
                    className={`bg-light-surface-2/40 rounded-2xl p-3 flex items-center justify-between border border-line ${isMe ? 'cursor-pointer hover:border-light-primary/40' : ''
                      }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full overflow-hidden bg-white border border-line shadow-xs shrink-0">
                        <img
                          src={getAvatarUrl(player.avatar || player.name)}
                          alt=""
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="font-bold text-body-md text-ink truncate max-w-[160px]">
                        {player.name} {isMe ? '(Você)' : ''}
                      </span>
                    </div>

                    {isPlayerHost && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-ink bg-secondary px-2.5 py-1 rounded-full shadow-xs">
                        <Crown size={12} />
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
              <p className="text-center text-body-sm font-bold text-ink-2 py-3">
                Aguardando o líder iniciar a partida...
              </p>
            ) : (
              <button
                type="button"
                onClick={onStartGame}
                disabled={!canStart}
                className="w-full bg-light-primary hover:brightness-110 disabled:bg-light-surface-2 disabled:text-ink-2 text-white font-label text-label-md font-bold uppercase tracking-wide py-4 rounded-full shadow-[0_3px_0_#431393] disabled:shadow-none transition-all active:translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer"
              >
                Avançar para Temas <ArrowRight size={18} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal QR Code */}
      {showQrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-light-surface rounded-3xl p-6 text-center max-w-xs w-full shadow-2xl border-2 border-line space-y-4">
            <h3 className="font-headline font-bold text-ink text-headline-sm">QR Code da Sala</h3>
            <div className="p-3 bg-light-surface-2 rounded-2xl border border-line flex justify-center">
              <img src={qrImageUrl} alt="QR Code" className="w-48 h-48 rounded-xl" />
            </div>
            <p className="text-body-sm text-ink-2 font-medium">
              Peça para seus amigos apontarem a câmera do celular para este código.
            </p>
            <button
              onClick={() => setShowQrModal(false)}
              className="w-full bg-light-primary text-white font-label font-bold py-2.5 rounded-full text-label-md shadow-[0_2px_0_#431393] cursor-pointer"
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
