import { useState, useEffect, useRef } from 'react';
import { X, RefreshCw, Check, Upload, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import {
  AVATAR_CATEGORIES,
  getAvatarUrl,
  getRandomAvatar,
  isCustomImageAvatar,
  parseAvatar,
} from '../../utils/avatarService';
import { api } from '../../services/api';
import { audioService } from '../../utils/audioService';
import { triggerVibration } from '../../utils/haptics';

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
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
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

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const uploaded = await api.images.upload(file, 'avatars');
      setSelectedAvatar(uploaded.url);
      audioService.playFlip();
      triggerVibration(40);
      toast.success('Foto enviada para o R2! Clique em Salvar Avatar.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Não foi possível enviar a foto.');
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = () => {
    onSave(selectedAvatar);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#221D35]/60 backdrop-blur-sm p-4 overflow-y-auto font-body">
      <div
        className="bg-[#FEFEFF] rounded-3xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col relative border-2 border-[#DDDAEB] animate-fade-in max-h-[90vh]"
        role="dialog"
        aria-modal="true"
      >
        {/* Topo: Prévia do Avatar Selecionado, Botão Aleatório e Fechar */}
        <div className="p-5 sm:p-6 border-b border-[#DDDAEB] bg-[#F6F5FF]/60 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden bg-white border-4 border-white shadow-md ring-2 ring-[#6B24E0]/30 shrink-0">
              <img
                src={getAvatarUrl(selectedAvatar)}
                alt="Prévia do Avatar"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="font-headline font-bold text-[#221D35] text-headline-sm truncate">
                  {playerName || 'Seu Avatar'}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-[#E9E4FF] text-[#6B24E0] font-label text-[11px] font-bold">
                  {isCustomImageAvatar(selectedAvatar) ? 'Foto R2' : currentCategoryObj.name}
                </span>
              </div>
              <p className="text-body-sm text-[#5F5B6E] font-medium mt-0.5">
                Escolha entre {AVATAR_CATEGORIES.reduce((acc, c) => acc + c.seeds.length, 0)} avatares ou envie sua própria foto
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleUploadPhoto}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploadingPhoto}
              onClick={() => fileInputRef.current?.click()}
              style={{ backgroundColor: '#F49900', color: '#221D35' }}
              className="font-label font-bold text-body-sm px-4 py-2.5 rounded-full flex items-center gap-1.5 transition-all active:scale-95 shadow-xs cursor-pointer disabled:opacity-50"
              title="Subir sua própria imagem para o R2"
            >
              {uploadingPhoto ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
              <span>Subir Foto</span>
            </button>

            <button
              type="button"
              onClick={handleRandomize}
              className="bg-[#E9E4FF] hover:bg-[#6B24E0] hover:text-white text-[#6B24E0] font-label font-bold text-body-sm px-4 py-2.5 rounded-full flex items-center gap-2 transition-all active:scale-95 shadow-xs cursor-pointer"
              title="Sortear avatar aleatório"
            >
              <RefreshCw size={15} />
              <span>Aleatório</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="w-10 h-10 rounded-full bg-[#FEFEFF] shadow-sm border border-[#DDDAEB] flex items-center justify-center text-[#5F5B6E] hover:text-[#221D35] hover:bg-[#EEEBFF] transition-colors cursor-pointer"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Todas as 8 Categorias de Avatares */}
        <div className="px-5 sm:px-6 pt-4 pb-3 border-b border-[#DDDAEB] bg-[#FEFEFF] shrink-0">
          <div className="flex flex-wrap gap-2">
            {AVATAR_CATEGORIES.map((cat) => {
              const isActive = activeCategory === cat.style;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    setActiveCategory(cat.style);
                    audioService.playFlip();
                  }}
                  style={
                    isActive
                      ? { backgroundColor: '#6B24E0', color: '#FFFFFF' }
                      : { backgroundColor: '#EEEBFF', color: '#221D35' }
                  }
                  className={`px-3.5 py-2 rounded-full text-body-sm font-label font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                    isActive
                      ? 'bg-[#6B24E0] text-white shadow-[0_2px_0_#431393]'
                      : 'bg-[#EEEBFF] text-[#221D35] hover:bg-[#DDDAEB]'
                  }`}
                >
                  <span>{cat.name}</span>
                  <span
                    className={`text-[11px] px-1.5 py-0.2 rounded-full font-bold ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-white/80 text-[#5F5B6E]'
                    }`}
                  >
                    {cat.seeds.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grade Expandida com TODOS os Avatares da Categoria Selecionada */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 bg-[#FEFEFF]">
          <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-7 gap-3">
            {currentCategoryObj.seeds.map((seed) => {
              const avatarKey = `${currentCategoryObj.style}:${seed}`;
              const isSelected = selectedAvatar === avatarKey;
              return (
                <button
                  key={seed}
                  type="button"
                  onClick={() => handleSelect(currentCategoryObj.style, seed)}
                  title={seed}
                  className={`relative aspect-square rounded-2xl overflow-hidden bg-[#EEEBFF]/50 border-2 transition-all p-1.5 active:scale-90 cursor-pointer flex items-center justify-center ${
                    isSelected
                      ? 'border-[#6B24E0] ring-4 ring-[#E9E4FF] bg-[#E9E4FF]/60 scale-105 shadow-sm'
                      : 'border-[#DDDAEB] hover:border-[#6B24E0]/50 hover:bg-[#EEEBFF]'
                  }`}
                >
                  <img
                    src={getAvatarUrl(avatarKey)}
                    alt={seed}
                    loading="lazy"
                    className="w-full h-full object-cover rounded-xl"
                  />
                  {isSelected && (
                    <span
                      style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                      className="absolute top-1 right-1 w-5 h-5 bg-[#6B24E0] text-white rounded-full flex items-center justify-center shadow-xs"
                    >
                      <Check size={12} strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rodapé com Ações */}
        <div className="p-4 sm:px-6 bg-[#F6F5FF] border-t border-[#DDDAEB] flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-3 rounded-full bg-[#FEFEFF] border border-[#DDDAEB] text-[#221D35] hover:bg-[#EEEBFF] font-label text-label-md font-bold transition-colors cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSave}
            style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
            className="px-8 py-3 rounded-full bg-[#6B24E0] hover:brightness-110 text-white font-label text-label-md font-bold uppercase tracking-wider shadow-[0_3px_0_#431393] transition-all active:translate-y-0.5 flex items-center gap-2 cursor-pointer"
          >
            <Check size={18} />
            <span>Salvar Avatar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
