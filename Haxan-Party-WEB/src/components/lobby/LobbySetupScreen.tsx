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
    <div className="flex-1 flex flex-col lg:flex-row w-full h-full min-h-screen bg-[#F0F4FA] overflow-y-auto lg:overflow-hidden relative text-slate-800 font-sans">
      {/* Botão de Voltar */}
      <button
        onClick={onBack}
        aria-label="Voltar"
        className="absolute top-4 left-4 z-40 w-11 h-11 flex items-center justify-center rounded-full bg-white shadow-sm border border-slate-200 text-slate-700 hover:text-[#1D4ED8] transition-colors"
      >
        <ChevronLeft size={24} />
      </button>

      {/* Lado Esquerdo (Página 7 do PDF) */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10 lg:p-12 relative z-10 shrink-0">
        <div className="space-y-4">
          <div className="pt-2">
            <HaxanLogo size="lg" stacked={true} />
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#1D4ED8] max-w-sm leading-tight">
            Mais amigos.<br />Mais boas risadas.
          </h2>
        </div>

        <div className="my-auto py-6 flex items-center justify-center lg:justify-start">
          <img
            src="/assets/illustrations/hero-kids-table.png"
            alt="Amigos no Häxan Party"
            className="w-full max-w-md lg:max-w-lg object-contain drop-shadow-md rounded-2xl select-none pointer-events-none"
          />
        </div>

        <div className="hidden lg:block text-xs font-semibold text-slate-400">
          Häxan Party • Multiplayer Sem Fio
        </div>
      </div>

      {/* Lado Direito: Card de Configuração e Entrada em Sala */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-10 lg:overflow-y-auto">
        <div className="w-full max-w-[440px] bg-white rounded-[2rem] shadow-[0_12px_45px_rgba(29,78,216,0.07)] border border-slate-100 p-6 sm:p-8 animate-fade-in space-y-6">
          {/* Perfil: Avatar + Apelido (Página 7) */}
          <div className="flex items-center gap-4 pb-4 border-b border-slate-100">
            <div className="relative">
              <div className="w-16 h-16 rounded-full overflow-hidden bg-slate-50 border-2 border-white shadow-sm ring-2 ring-[#1D4ED8]/20 shrink-0">
                <img
                  src={getAvatarUrl(effectiveAvatar)}
                  alt="Seu Avatar"
                  className="w-full h-full object-cover"
                />
              </div>
              <button
                type="button"
                onClick={() => setIsAvatarModalOpen(true)}
                className="absolute bottom-0 right-0 w-6 h-6 bg-[#1D4ED8] text-white rounded-full flex items-center justify-center border-2 border-white shadow-xs cursor-pointer hover:bg-blue-700"
                title="Trocar avatar"
              >
                <Pencil size={11} strokeWidth={2.5} />
              </button>
            </div>

            <div className="flex-1">
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-1 ml-0.5">
                Seu apelido
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Digite seu nome"
                className="w-full bg-[#F0F4FA] border border-slate-200/80 rounded-2xl px-4 py-2.5 text-base font-black text-slate-800 outline-none focus:border-[#1D4ED8] focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Card Azul: Criar Nova Sala (Página 7) */}
          <button
            type="button"
            onClick={() => handleConnect('', 'create')}
            disabled={isConnecting}
            className="w-full bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-300 text-white rounded-3xl p-5 shadow-[0_6px_20px_rgba(29,78,216,0.25)] flex items-center justify-between text-left transition-all active:scale-[0.98] group cursor-pointer"
          >
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center text-white shrink-0 group-hover:scale-110 transition-transform">
                <Plus size={28} strokeWidth={3} />
              </div>
              <div>
                <h3 className="text-lg font-black leading-tight">Criar Nova Sala</h3>
                <p className="text-blue-100 text-xs mt-0.5 font-medium">Reúna seus amigos e comece a jogar!</p>
              </div>
            </div>
            <ChevronRight size={22} className="text-blue-200 group-hover:translate-x-1 transition-transform" />
          </button>

          {/* Seção: Entrar em Sala Existente (Página 7) */}
          <div className="pt-2">
            <h3 className="text-base font-black text-slate-800 mb-4">
              Entrar em Sala Existente
            </h3>

            {/* 4 Caixas Individuais de Dígito conforme o Design do PDF */}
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
                  className="aspect-square text-center font-mono text-2xl sm:text-3xl font-black bg-[#F0F4FA] border-2 border-slate-200 rounded-2xl text-slate-800 uppercase focus:border-[#1D4ED8] focus:bg-white focus:ring-4 focus:ring-blue-100 outline-none transition-all"
                  placeholder="•"
                />
              ))}
            </div>

            {/* Botão Entrar na Sala */}
            <button
              type="button"
              onClick={handleJoin}
              disabled={isConnecting || digits.join('').length !== 4}
              className="w-full bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-400 text-white font-black text-sm uppercase tracking-wide py-4 rounded-2xl shadow-[0_4px_14px_rgba(29,78,216,0.3)] disabled:shadow-none transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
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
