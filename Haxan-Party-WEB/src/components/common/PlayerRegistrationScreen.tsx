import { useState, useEffect } from 'react';
import { ChevronLeft, X, ArrowRight } from 'lucide-react';
import { AvatarPickerModal } from './AvatarPickerModal';
import {
  getAvatarUrl,
  getPlayerAvatar,
  savePlayerAvatar,
  getSavedAvatars,
} from '../../utils/avatarService';
import { cloudSync } from '../../services/cloudSync';
import { HaxanLogo } from './HaxanLogo';

export type AccentColor = 'yellow' | 'purple' | 'emerald' | 'rose';

interface Props {
  title?: string;
  onBack: () => void;
  onNext: (players: string[]) => void;
  accentColor?: AccentColor;
  minPlayers?: number;
  storageKey?: string;
}

export function PlayerRegistrationScreen({
  title = 'Quem vai jogar hoje?',
  onBack,
  onNext,
  minPlayers = 2,
  storageKey = 'ito_saved_players',
}: Props) {
  const [inputValue, setInputValue] = useState('');
  const [localPlayers, setLocalPlayers] = useState<string[]>([]);
  const [savedHistory, setSavedHistory] = useState<string[]>([]);
  const [playerAvatars, setPlayerAvatars] = useState<Record<string, string>>(() => getSavedAvatars());
  const [avatarModalTarget, setAvatarModalTarget] = useState<{ name: string; avatar: string } | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        setSavedHistory(JSON.parse(saved));
      } catch {}
    }
    setPlayerAvatars(getSavedAvatars());
    const onSynced = () => {
      try {
        setSavedHistory(JSON.parse(localStorage.getItem(storageKey) || '[]'));
      } catch {}
      setPlayerAvatars(getSavedAvatars());
    };
    window.addEventListener('ito-cloud-synced', onSynced);
    return () => window.removeEventListener('ito-cloud-synced', onSynced);
  }, [storageKey]);

  const addPlayer = () => {
    const v = inputValue.trim();
    if (!v) return;
    if (localPlayers.includes(v)) return;
    setLocalPlayers((prev) => [...prev, v]);
    setInputValue('');
  };

  const removePlayer = (index: number) => {
    setLocalPlayers((prev) => prev.filter((_, i) => i !== index));
  };

  const togglePlayerFromHistory = (player: string) => {
    if (localPlayers.includes(player)) {
      setLocalPlayers((prev) => prev.filter((p) => p !== player));
    } else {
      setLocalPlayers((prev) => [...prev, player]);
    }
  };

  const handleSaveAvatar = (newAvatar: string) => {
    if (avatarModalTarget) {
      const playerName = avatarModalTarget.name;
      savePlayerAvatar(playerName, newAvatar);
      cloudSync.savePlayerAvatar(playerName, newAvatar);
      setPlayerAvatars((prev) => ({ ...prev, [playerName]: newAvatar }));
    }
  };

  const handleNext = () => {
    const newHistory = Array.from(new Set([...savedHistory, ...localPlayers]));
    localStorage.setItem(storageKey, JSON.stringify(newHistory));
    cloudSync.savePlayers(localPlayers);
    onNext(localPlayers);
  };

  const canAdvance = localPlayers.length >= minPlayers;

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

      {/* Lado Esquerdo (Página 8 do PDF) */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10 lg:p-12 relative z-10 shrink-0">
        <div className="space-y-4">
          <div className="pt-2">
            <HaxanLogo size="lg" stacked={true} />
          </div>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#1D4ED8] max-w-md leading-tight">
            {title}
          </h2>
          <p className="text-slate-600 text-sm font-semibold max-w-sm">
            Adicione os jogadores da partida Pass & Play.
          </p>
        </div>

        <div className="my-auto py-6 flex items-center justify-center lg:justify-start">
          <img
            src="/assets/illustrations/hero-kids-table.png"
            alt="Jogadores Passa e Joga"
            className="w-full max-w-md lg:max-w-lg object-contain drop-shadow-md rounded-2xl select-none pointer-events-none"
          />
        </div>

        <div className="hidden lg:block text-xs font-semibold text-slate-400">
          Häxan Party • Pass & Play
        </div>
      </div>

      {/* Lado Direito: Card de Adição de Jogadores (Página 8 do PDF) */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-10 lg:overflow-y-auto">
        <div className="w-full max-w-[440px] bg-white rounded-[2rem] shadow-[0_12px_45px_rgba(29,78,216,0.07)] border border-slate-100 p-6 sm:p-8 animate-fade-in space-y-6">
          {/* Adicionar Jogadores */}
          <div>
            <h3 className="text-base font-black text-slate-800 mb-3">
              Adicionar jogadores
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Digite um nome"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addPlayer()}
                className="flex-1 bg-[#F0F4FA] border border-slate-200/80 rounded-2xl px-4 py-3 text-sm font-bold text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#1D4ED8] focus:bg-white transition-all"
              />
              <button
                type="button"
                onClick={addPlayer}
                disabled={!inputValue.trim()}
                className="bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-400 text-white font-bold text-xs px-5 py-3 rounded-2xl shadow-xs transition-all active:scale-95 cursor-pointer"
              >
                Adicionar
              </button>
            </div>
          </div>

          {/* Sugestões do Histórico Real */}
          {savedHistory.length > 0 && (
            <div>
              <span className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2 ml-0.5">
                Sugestões
              </span>
              <div className="flex flex-wrap gap-2 max-h-28 overflow-y-auto pr-1">
                {savedHistory.map((player) => {
                  const isSelected = localPlayers.includes(player);
                  return (
                    <button
                      key={player}
                      type="button"
                      onClick={() => togglePlayerFromHistory(player)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-[#1D4ED8] text-white shadow-xs'
                          : 'bg-[#F0F4FA] text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {player}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Participantes da Partida */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <h4 className="text-sm font-black text-slate-800">
                Participantes da partida
              </h4>
              <span className="text-xs font-bold text-slate-400">
                {localPlayers.length} {localPlayers.length === 1 ? 'jogador' : 'jogadores'}
              </span>
            </div>

            {localPlayers.length === 0 ? (
              <div className="bg-[#F8FAFD] rounded-2xl p-6 text-center border border-dashed border-slate-200 text-slate-400 text-xs font-semibold">
                Nenhum jogador adicionado ainda. Adicione pelo menos {minPlayers} jogadores para iniciar.
              </div>
            ) : (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {localPlayers.map((player, idx) => {
                  const avatar = playerAvatars[player] || getPlayerAvatar(player);
                  return (
                    <div
                      key={idx}
                      className="bg-[#F8FAFD] rounded-2xl p-3 flex items-center justify-between border border-slate-100"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full overflow-hidden bg-slate-100 border border-white shadow-xs">
                          <img
                            src={getAvatarUrl(avatar)}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <span className="font-bold text-sm text-slate-800">{player}</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => removePlayer(idx)}
                        className="p-1.5 text-slate-400 hover:text-rose-500 rounded-lg transition-colors cursor-pointer"
                        title="Remover"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Botão Avançar para Temas */}
          <div className="pt-2">
            <button
              type="button"
              onClick={handleNext}
              disabled={!canAdvance}
              className="w-full bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-slate-200 disabled:text-slate-400 text-white font-black text-sm uppercase tracking-wide py-4 rounded-2xl shadow-[0_4px_14px_rgba(29,78,216,0.3)] disabled:shadow-none transition-all active:scale-[0.98] flex items-center justify-center gap-2 cursor-pointer"
            >
              Avançar para Temas <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>

      {avatarModalTarget && (
        <AvatarPickerModal
          isOpen={true}
          onClose={() => setAvatarModalTarget(null)}
          currentAvatar={avatarModalTarget.avatar}
          playerName={avatarModalTarget.name}
          onSave={handleSaveAvatar}
        />
      )}
    </div>
  );
}
