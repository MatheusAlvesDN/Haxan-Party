import { useState, useEffect } from 'react';
import { ChevronLeft, ChevronDown, Check, Heart, Clock, Tag } from 'lucide-react';
import { api } from '../services/api';
import type { Theme } from '../types/game';
import { triggerVibration } from '../utils/haptics';
import { HaxanLogo } from '../components/common/HaxanLogo';

type Props = {
  onBack: () => void;
  onStart: (
    themes: Theme[],
    saboteurMode: boolean,
    config: {
      scale: number;
      timeLimit: number;
      lives: number;
    }
  ) => void;
};

export default function ThemeSelectionClassic({ onBack, onStart }: Props) {
  const [selectedIds, setSelectedIds] = useState<string[]>(['free', 'classic']);
  const [dbThemes, setDbThemes] = useState<Theme[]>([]);
  const [customThemes, setCustomThemes] = useState<Theme[]>([]);
  const [saboteurMode, setSaboteurMode] = useState(false);
  const [themeDropdownOpen, setThemeDropdownOpen] = useState(false);

  const [scale, setScale] = useState<50 | 100 | 1000 | 0>(50);
  const [timeLimit, setTimeLimit] = useState<0 | 2 | 5>(2);
  const [lives, setLives] = useState(3);

  useEffect(() => {
    // Carregar temas reais do banco de dados D1
    api.getThemes('classic').then((loaded) => {
      setDbThemes(loaded);
      if (loaded.length > 0 && selectedIds.length === 0) {
        setSelectedIds([loaded[0].id]);
      }
    }).catch(console.error);

    api.themes.list('classic').then(setCustomThemes).catch(console.error);
  }, []);

  const toggleTheme = (id: string) => {
    triggerVibration(50);
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev; // manter ao menos 1
        return prev.filter((tid) => tid !== id);
      }
      return [...prev, id];
    });
  };

  const allThemes = [...dbThemes, ...customThemes];
  const selectedThemes = allThemes.filter((t) => selectedIds.includes(t.id));

  const handleStartGame = () => {
    const finalThemes = selectedThemes.length > 0 ? selectedThemes : (allThemes.length > 0 ? [allThemes[0]] : []);
    onStart(finalThemes, saboteurMode, {
      scale: scale === 0 ? 100 : scale,
      timeLimit,
      lives,
    });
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

      {/* Lado Esquerdo (Página 10 do PDF) */}
      <div className="w-full lg:w-1/2 flex flex-col justify-between p-6 sm:p-10 lg:p-12 relative z-10 shrink-0">
        <div className="space-y-4">
          <div className="pt-2">
            <HaxanLogo size="lg" stacked={true} />
          </div>
          <div className="pt-2">
            <h1 className="text-3xl sm:text-5xl font-black text-[#1D4ED8] leading-tight">
              ITO <span className="text-[#F97316]">Clássico</span>
            </h1>
            <p className="text-slate-600 text-base sm:text-lg font-bold mt-2">
              Quanto mais perto, mais diversão.
            </p>
          </div>
        </div>

        <div className="my-auto py-6 flex items-center justify-center lg:justify-start">
          <img
            src="/assets/illustrations/hero-kids-table.png"
            alt="Configurar Jogo ITO"
            className="w-full max-w-md lg:max-w-lg object-contain drop-shadow-md rounded-2xl select-none pointer-events-none"
          />
        </div>

        <div className="hidden lg:block text-xs font-semibold text-slate-400">
          Häxan Party • Configurações da Partida
        </div>
      </div>

      {/* Lado Direito: Card Configurar Jogo (Página 10 do PDF) */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-4 sm:p-6 lg:p-10 lg:overflow-y-auto">
        <div className="w-full max-w-[460px] bg-white rounded-[2rem] shadow-[0_12px_45px_rgba(29,78,216,0.07)] border border-slate-100 p-6 sm:p-8 animate-fade-in space-y-6">
          <h2 className="text-2xl font-black text-[#1D4ED8]">
            Configurar Jogo
          </h2>

          {/* 1. Escala Numérica (Página 10) */}
          <div>
            <div className="flex items-center gap-2 mb-2.5">
              <div className="w-7 h-7 rounded-lg bg-orange-500 text-white flex items-center justify-center font-black text-xs">
                #
              </div>
              <label className="text-sm font-black text-slate-800">
                Escala Numérica
              </label>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {[
                { val: 50, label: '1 a 50' },
                { val: 100, label: '1 a 100' },
                { val: 1000, label: '1 a 1000' },
                { val: 0, label: 'Sem limite' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setScale(opt.val as 50 | 100 | 1000 | 0)}
                  className={`py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    scale === opt.val
                      ? 'bg-[#1D4ED8] text-white shadow-xs'
                      : 'bg-[#F0F4FA] text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 2. Tempo da Rodada (Página 10) */}
          <div>
            <div className="flex items-center gap-2 mb-2.5">
              <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center">
                <Clock size={16} />
              </div>
              <label className="text-sm font-black text-slate-800">
                Tempo da Rodada
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { val: 2, label: '2 minutos' },
                { val: 5, label: '5 minutos' },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => setTimeLimit(opt.val as 0 | 2 | 5)}
                  className={`py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    timeLimit === opt.val
                      ? 'bg-[#1D4ED8] text-white shadow-xs'
                      : 'bg-[#F0F4FA] text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Vidas da Equipe (Página 10) */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-rose-500 text-white flex items-center justify-center">
                  <Heart size={16} fill="white" />
                </div>
                <label className="text-sm font-black text-slate-800">
                  Vidas
                </label>
              </div>
              <span className="text-xs font-bold text-slate-500">{lives} {lives === 1 ? 'vida' : 'vidas'}</span>
            </div>

            {/* Seletores de Corações Conforme Página 10 do PDF */}
            <div className="flex items-center gap-2 py-1">
              {[1, 2, 3, 4, 5, 6].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setLives(num)}
                  className="p-1 cursor-pointer transition-transform hover:scale-110 active:scale-95"
                  title={`${num} vidas`}
                >
                  <Heart
                    size={28}
                    className={num <= lives ? 'text-[#F97316] fill-[#F97316]' : 'text-slate-200 fill-slate-100'}
                  />
                </button>
              ))}
            </div>
          </div>

          {/* 4. Modo Sabotador (Página 10) */}
          <div className="flex items-center justify-between py-2 border-t border-slate-100">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-purple-500 text-white flex items-center justify-center text-sm">
                😈
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-800">Modo Sabotador 🧕</h4>
                <p className="text-[11px] text-slate-400 font-medium">Um jogador secreto joga contra o grupo.</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                triggerVibration(20);
                setSaboteurMode(!saboteurMode);
              }}
              className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer ${
                saboteurMode ? 'bg-[#1D4ED8]' : 'bg-slate-200'
              }`}
            >
              <div
                className={`w-5 h-5 bg-white rounded-full shadow-md transition-transform ${
                  saboteurMode ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* 5. Temas (Página 10) */}
          <div className="pt-2 border-t border-slate-100">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-blue-500 text-white flex items-center justify-center">
                <Tag size={16} />
              </div>
              <label className="text-sm font-black text-slate-800">
                Temas
              </label>
              <span className="text-[11px] font-bold text-slate-400 ml-auto">
                {selectedIds.length} selecionado{selectedIds.length !== 1 && 's'}
              </span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setThemeDropdownOpen(!themeDropdownOpen)}
                className="w-full bg-[#F0F4FA] border border-slate-200/80 rounded-2xl px-4 py-3 flex items-center justify-between text-sm font-bold text-slate-700 hover:border-[#1D4ED8] transition-all cursor-pointer"
              >
                <span>
                  {selectedThemes.length === 1
                    ? selectedThemes[0].name
                    : selectedThemes.length > 1
                    ? `${selectedThemes[0].name} +${selectedThemes.length - 1}`
                    : 'Selecionar tema'}
                </span>
                <ChevronDown size={18} className="text-slate-400" />
              </button>

              {themeDropdownOpen && (
                <div className="absolute top-full left-0 w-full mt-2 bg-white rounded-2xl shadow-xl border border-slate-100 p-2 z-30 max-h-56 overflow-y-auto space-y-1">
                  {allThemes.map((theme) => {
                    const isSelected = selectedIds.includes(theme.id);
                    return (
                      <div
                        key={theme.id}
                        onClick={() => toggleTheme(theme.id)}
                        className={`px-3 py-2.5 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#EBF2FA] text-[#1D4ED8]' : 'text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <p className="truncate">{theme.name}</p>
                          {theme.description && (
                            <p className="text-[10px] text-slate-400 font-normal truncate">{theme.description}</p>
                          )}
                        </div>
                        {isSelected && <Check size={16} className="text-[#1D4ED8] shrink-0" />}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Botão Iniciar Jogo (Página 10) */}
          <div className="pt-3">
            <button
              type="button"
              onClick={handleStartGame}
              className="w-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-black text-base py-4 rounded-2xl shadow-[0_4px_16px_rgba(29,78,216,0.35)] transition-all active:scale-[0.98] cursor-pointer text-center"
            >
              Iniciar Jogo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
