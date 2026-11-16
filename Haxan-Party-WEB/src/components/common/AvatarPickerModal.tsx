import { useState, useEffect } from 'react';
import { X, RefreshCw } from 'lucide-react';
import {
  AVATAR_CATEGORIES,
  getAvatarUrl,
  getRandomAvatar,
  parseAvatar,
} from '../../utils/avatarService';
import { audioService } from '../../utils/audioService';
import { triggerVibration } from '../../utils/haptics';
import { HaxanLogo } from '../common/HaxanLogo';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  currentAvatar: string;
  playerName?: string;
  onSave: (newAvatarId: string) => void;
}

export function AvatarPickerModal({
  isOpen,
  onClose,
  currentAvatar,
  playerName,
  onSave,
}: Props) {
  const [selectedAvatar, setSelectedAvatar] = useState(currentAvatar || 'avataaars:default');
  const [activeCategory, setActiveCategory] = useState(() => {
    const parsed = parseAvatar(currentAvatar);
    return AVATAR_CATEGORIES.some((c) => c.style === parsed.style) ? parsed.style : 'avataaars';
  });

  useEffect(() => {
    if (isOpen) {
      setSelectedAvatar(currentAvatar || 'avataaars:default');
      const parsed = parseAvatar(currentAvatar);
      if (AVATAR_CATEGORIES.some((c) => c.style === parsed.style)) {
        setActiveCategory(parsed.style);
      }
    }
  }, [isOpen, currentAvatar]);

  if (!isOpen) return null;

  const currentCategoryObj =
    AVATAR_CATEGORIES.find((c) => c.style === activeCategory) || AVATAR_CATEGORIES[0];

  const handleSelect = (style: string, seed: string) => {
    const avatarKey = `${style}:${seed}`;
    setSelectedAvatar(avatarKey);
    audioService.playFlip();
    triggerVibration(20);
  };

  const handleRandomize = () => {
    const random = getRandomAvatar();
    setSelectedAvatar(random);
    const parsed = parseAvatar(random);
    setActiveCategory(parsed.style);
    audioService.playFlip();
    triggerVibration([20, 30, 20]);
  };

  const handleSave = () => {
    onSave(selectedAvatar);
    onClose();
  };

  // Mapeamento amigável das categorias conforme o PDF
  const categoryLabels: Record<string, string> = {
    avataaars: 'Humanos',
    bottts: 'Robôs',
    micah: 'Minimalistas',
    personas: 'Estilizados',
    lorelei: 'Monstros',
    thumbs: 'Divertidos',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-[#F0F4FA] rounded-[2.5rem] shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col lg:flex-row relative border border-slate-200/80 animate-fade-in max-h-[92vh]">
        {/* Botão Fechar */}
        <button
          onClick={onClose}
          aria-label="Fechar"
          className="absolute top-4 right-4 z-40 w-10 h-10 rounded-full bg-white shadow-sm border border-slate-200 flex items-center justify-center text-slate-500 hover:text-slate-800 transition-colors"
        >
          <X size={20} />
        </button>

        {/* Lado Esquerdo (Página 4 do PDF) */}
        <div className="hidden lg:flex flex-col justify-between w-1/2 p-10 shrink-0">
          <div className="space-y-4">
            <HaxanLogo size="lg" stacked={true} />
            <h2 className="text-3xl font-black text-[#1D4ED8] leading-tight">
              Escolha seu avatar e entre na diversão!
            </h2>
          </div>

          <div className="my-auto py-4 flex justify-center">
            <img
              src="/assets/illustrations/hero-kids-table.png"
              alt="Häxan Party Avatares"
              className="w-80 object-contain drop-shadow-md select-none pointer-events-none"
            />
          </div>

          <div className="text-xs font-semibold text-slate-400">
            Häxan Party • Personalização
          </div>
        </div>

        {/* Lado Direito: Card Branco de Seleção */}
        <div className="w-full lg:w-1/2 p-6 sm:p-8 bg-white overflow-y-auto flex flex-col justify-between gap-6">
          <div>
            {/* Topo: Prévia do Avatar Selecionado e Botão Aleatório (Página 4) */}
            <div className="flex items-center justify-between pb-5 border-b border-slate-100">
              <div className="flex items-center gap-4">
                <div className="w-20 h-20 rounded-full overflow-hidden bg-slate-50 border-4 border-white shadow-md ring-2 ring-[#1D4ED8]/20 shrink-0">
                  <img
                    src={getAvatarUrl(selectedAvatar)}
                    alt="Prévia"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h3 className="font-black text-slate-800 text-lg leading-tight">
                    {playerName || 'Seu Avatar'}
                  </h3>
                  <span className="text-xs text-slate-400 font-semibold">Avatar Ativo</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRandomize}
                className="bg-[#EBF2FA] hover:bg-[#DEE8F5] text-[#1D4ED8] font-bold text-xs px-4 py-2.5 rounded-full flex items-center gap-2 transition-all active:scale-95 shadow-xs cursor-pointer"
              >
                <RefreshCw size={15} />
                Aleatório
              </button>
            </div>

            {/* Pílulas de Categoria (Página 4) */}
            <div className="flex flex-wrap gap-2 my-5">
              {AVATAR_CATEGORIES.slice(0, 4).map((cat) => {
                const isActive = activeCategory === cat.style;
                const label = categoryLabels[cat.style] || cat.name;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.style)}
                    className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer ${
                      isActive
                        ? 'bg-[#1D4ED8] text-white shadow-sm'
                        : 'bg-[#F0F4FA] text-slate-600 hover:bg-slate-200/70'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Grade 2x5 dos Avatares da Categoria */}
            <div className="grid grid-cols-5 gap-3 max-h-56 overflow-y-auto p-1">
              {currentCategoryObj.seeds.slice(0, 10).map((seed) => {
                const avatarKey = `${currentCategoryObj.style}:${seed}`;
                const isSelected = selectedAvatar === avatarKey;
                return (
                  <button
                    key={seed}
                    type="button"
                    onClick={() => handleSelect(currentCategoryObj.style, seed)}
                    className={`aspect-square rounded-2xl overflow-hidden bg-slate-50 border-2 transition-all p-1 active:scale-90 cursor-pointer ${
                      isSelected
                        ? 'border-[#1D4ED8] ring-4 ring-blue-100 scale-105 shadow-sm'
                        : 'border-slate-200/80 hover:border-slate-300'
                    }`}
                  >
                    <img
                      src={getAvatarUrl(avatarKey)}
                      alt=""
                      className="w-full h-full object-cover rounded-xl"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Botão Inferior Salvar Avatar (Página 4) */}
          <button
            type="button"
            onClick={handleSave}
            className="w-full bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-black text-sm uppercase tracking-wider py-4 rounded-2xl shadow-[0_4px_14px_rgba(29,78,216,0.35)] transition-all active:scale-[0.98] cursor-pointer mt-2"
          >
            Salvar Avatar
          </button>
        </div>
      </div>
    </div>
  );
}
