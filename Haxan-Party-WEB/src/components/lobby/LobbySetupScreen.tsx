import { useState, useRef } from 'react';
import { ChevronLeft, Plus, Pencil, Loader2, ChevronRight } from 'lucide-react';
import type { GameMode } from '../../game/protocol';
import { AvatarPickerModal } from '../common/AvatarPickerModal';
import { getAvatarUrl, getPlayerAvatar } from '../../utils/avatarService';
import { HaxanLogo } from '../common/HaxanLogo';

export const LobbySetupScreen = ({
  onBack,
  playerName,
  setPlayerName,
  playerAvatar,
  setPlayerAvatar,
  isConnecting,
  handleConnect,
}: {
  onBack: () => void;
  playerName: string;
  setPlayerName: (val: string) => void;
  playerAvatar?: string;
  setPlayerAvatar?: (val: string) => void;
  isConnecting: boolean;
  handleConnect: (customIp: string, actionType: 'create' | 'join', joinCode?: string) => void;
  gameMode?: GameMode;
}) => {
  const [digits, setDigits] = useState(['', '', '', '']);
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState(false);
  const inputRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  const effectiveAvatar = playerAvatar || getPlayerAvatar(playerName || 'Jogador');

  const handleDigitChange = (index: number, val: string) => {
    const char = val.slice(-1).toUpperCase();
    const newDigits = [...digits];
    newDigits[index] = char;
    setDigits(newDigits);

    if (char && index < 3) {
      inputRefs[index + 1].current?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs[index - 1].current?.focus();
    }
  };

  const handleJoin = () => {
    const fullCode = digits.join('').toUpperCase();
    if (fullCode.length === 4) {
      handleConnect('', 'join', fullCode);
    }
  };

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
          <h2 className="font-headline text-headline-lg sm:text-display-lg font-extrabold text-ink max-w-sm leading-tight">
            Mais amigos.<br />Mais boas risadas.
          </h2>
          <p className="text-body-md text-ink-2 max-w-sm">
            Crie uma nova sala multiplayer no servidor Brasil SA-1 ou digite o código de 4 letras para entrar.
          </p>
        </div>

        <div className="my-auto py-6 flex items-center justify-center lg:justify-start">
          <img
            src="/assets/illustrations/hero-kids-table.png"
            alt="Amigos no Haxan Party"
            className="w-full max-w-md lg:max-w-lg object-contain drop-shadow-md rounded-2xl select-none pointer-events-none"
          />
        </div>

        <div className="hidden lg:block text-body-sm font-semibold text-ink-2">
          Haxan Party · Multiplayer Online · Brasil SA-1
        </div>
      </div>

      {/* Lado Direito: Card de Configuração e Entrada em Sala */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-10 lg:overflow-y-auto">
        <div className="w-full max-w-[440px] bg-light-surface rounded-3xl shadow-sm border-2 border-line p-6 sm:p-8 animate-fade-in space-y-6">
          {/* Perfil: Avatar + Apelido */}
          <div className="flex items-center gap-4 pb-4 border-b border-line">
            <div className="relative">
              <div className="w-16 h-16 rounded-full overflow-hidden bg-white border-2 border-line shadow-sm ring-2 ring-primary-soft shrink-0">
                <img
                  src={getAvatarUrl(effectiveAvatar)}
                  alt="Seu Avatar"
                  className="w-full h-full object-cover"
                />
              </div>
              <button
                type="button"
                onClick={() => setIsAvatarModalOpen(true)}
                className="absolute bottom-0 right-0 w-6 h-6 bg-light-primary text-white rounded-full flex items-center justify-center border-2 border-white shadow-xs cursor-pointer hover:brightness-110"
                title="Trocar avatar"
              >
                <Pencil size={11} strokeWidth={2.5} />
              </button>
            </div>

            <div className="flex-1">
              <label className="block text-body-sm font-bold text-ink-2 uppercase tracking-wider mb-1 ml-0.5">
                Seu apelido
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Digite seu nome"
                className="w-full bg-light-surface-2/60 border-2 border-line rounded-2xl px-4 py-2.5 text-title-md font-bold text-ink outline-none focus:border-light-primary focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Card Roxo: Criar Nova Sala */}
          <button
            type="button"
            onClick={() => handleConnect('', 'create')}
            disabled={isConnecting}
            className="w-full bg-light-primary hover:brightness-110 disabled:opacity-50 text-white rounded-3xl p-5 shadow-[0_3px_0_#431393] flex items-center justify-between text-left transition-all active:translate-y-0.5 group cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center text-white shrink-0 group-hover:scale-110 transition-transform">
                <Plus size={28} strokeWidth={3} />
              </div>
              <div>
                <h3 className="font-headline text-headline-sm font-bold leading-tight">
                  Criar Nova Sala
                </h3>
                <p className="text-white/85 text-body-sm mt-0.5">
                  Reúna seus amigos e comece a jogar!
                </p>
              </div>
            </div>
            <ChevronRight
              size={22}
              className="text-white/80 group-hover:translate-x-1 transition-transform"
            />
          </button>

          {/* Seção: Entrar em Sala Existente */}
          <div className="pt-2">
            <h3 className="font-headline text-title-md font-bold text-ink mb-4">
              Entrar em Sala Existente
            </h3>

            {/* 4 Caixas Individuais de Dígito */}
            <div className="grid grid-cols-4 gap-3 mb-5">
              {digits.map((digit, idx) => (
                <input
                  key={idx}
                  ref={inputRefs[idx]}
                  type="text"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleDigitChange(idx, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(idx, e)}
                  className="aspect-square text-center font-mono text-2xl sm:text-3xl font-black bg-light-surface-2/60 border-2 border-line rounded-2xl text-ink uppercase focus:border-light-primary focus:bg-white focus:ring-4 focus:ring-primary-soft outline-none transition-all"
                  placeholder="•"
                />
              ))}
            </div>

            {/* Botão Entrar na Sala */}
            <button
              type="button"
              onClick={handleJoin}
              disabled={isConnecting || digits.join('').length !== 4}
              className="w-full bg-secondary hover:brightness-105 disabled:bg-light-surface-2 disabled:text-ink-2 text-ink font-label text-label-md font-bold uppercase tracking-wide py-4 rounded-full shadow-[0_3px_0_#B87200] disabled:shadow-none transition-all active:translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isConnecting ? (
                <Loader2 className="animate-spin" size={20} />
              ) : (
                'Entrar na Sala'
              )}
            </button>
          </div>
        </div>
      </div>

      <AvatarPickerModal
        isOpen={isAvatarModalOpen}
        onClose={() => setIsAvatarModalOpen(false)}
        currentAvatar={effectiveAvatar}
        playerName={playerName}
        onSave={(newAvatar) => setPlayerAvatar?.(newAvatar)}
      />
    </div>
  );
};
