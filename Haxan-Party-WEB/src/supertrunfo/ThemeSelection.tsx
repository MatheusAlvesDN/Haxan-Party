import { useState, useEffect, useRef } from 'react';
import {
  ChevronLeft,
  Plus,
  Trash2,
  Layers,
  X,
  ArrowRight,
  Check,
  Sparkles,
  Loader2,
  Star,
  Upload,
} from 'lucide-react';
import { api, resolveImageUrl } from '../services/api';
import type { SuperTrunfoTheme } from '../types/game';
import type { SuperTrunfoAttribute, SuperTrunfoCard } from '../game/protocol';
import { generateSuperTrunfoTheme } from '../utils/geminiService';
import { triggerVibration } from '../utils/haptics';
import { toast } from 'sonner';

type Props = {
  onBack: () => void;
  onStart: (themes: SuperTrunfoTheme[]) => void;
};

type DraftCard = Omit<SuperTrunfoCard, 'id'>;

function slugKey(name: string, index: number): string {
  const s = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return s || `attr_${index + 1}`;
}

export default function ThemeSelectionSuperTrunfo({ onBack, onStart }: Props) {
  const [selectedId, setSelectedId] = useState<string>('');
  const [dbThemes, setDbThemes] = useState<SuperTrunfoTheme[]>([]);
  const [customThemes, setCustomThemes] = useState<SuperTrunfoTheme[]>([]);
  const [showModal, setShowModal] = useState(false);

  // IA generator
  const [aiPrompt, setAiPrompt] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);

  // Form states
  const [themeName, setThemeName] = useState('');
  const [themeDescription, setThemeDescription] = useState('');
  const [themeImageUrl, setThemeImageUrl] = useState('');
  const [uploadingThemeImg, setUploadingThemeImg] = useState(false);
  const themeImgInputRef = useRef<HTMLInputElement>(null);

  const [attributes, setAttributes] = useState<SuperTrunfoAttribute[]>([
    { key: 'forca', name: 'Força', unit: 'pts', higherWins: true },
    { key: 'velocidade', name: 'Velocidade', unit: 'pts', higherWins: true },
    { key: 'inteligencia', name: 'Inteligência', unit: 'pts', higherWins: true },
    { key: 'raridade', name: 'Raridade', unit: 'pts', higherWins: true },
  ]);
  const [cards, setCards] = useState<DraftCard[]>([]);

  // Novo input de carta no modal
  const [newCardName, setNewCardName] = useState('');
  const [newCardSubtitle, setNewCardSubtitle] = useState('');
  const [newCardImageUrl, setNewCardImageUrl] = useState('');
  const [uploadingCardImg, setUploadingCardImg] = useState(false);
  const cardImgInputRef = useRef<HTMLInputElement>(null);
  const [newCardIsST, setNewCardIsST] = useState(false);
  const [newCardValues, setNewCardValues] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState('');
  const [savingTheme, setSavingTheme] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getThemes('supertrunfo')
      .then(async (loaded) => {
        if (!active) return;
        const enriched = await Promise.all(
          loaded.map(async (t) => {
            try {
              const content = await api.getThemeContent('supertrunfo', t.id);
              return { ...t, attributes: content.attributes, cards: content.cards };
            } catch {
              return t;
            }
          }),
        );
        if (!active) return;
        setDbThemes(enriched);
        if (enriched.length > 0) {
          setSelectedId((prev) => prev || enriched[0].id);
        }
      })
      .catch(console.error);

    api.themes
      .list('supertrunfo')
      .then((list) => {
        if (!active) return;
        setCustomThemes(list.map((t) => ({ ...t, icon: Layers })));
      })
      .catch((err) => console.error('Erro ao carregar temas customizados:', err));

    return () => {
      active = false;
    };
  }, []);

  const selectSingleTheme = (id: string) => {
    triggerVibration(40);
    setSelectedId(id);
  };

  const handleDeleteTheme = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    triggerVibration([50, 50]);
    const filtered = customThemes.filter((t) => t.id !== id);
    setCustomThemes(filtered);
    api.themes.delete(id).catch(() => toast.error('Não foi possível excluir o tema.'));
    if (selectedId === id) {
      const next = dbThemes[0]?.id || filtered[0]?.id || '';
      setSelectedId(next);
    }
  };

  const handleGenerateWithAI = async () => {
    if (!aiPrompt.trim()) {
      toast.error('Digite uma ideia de tema para gerar com IA.');
      return;
    }
    setGeneratingAi(true);
    setErrorMsg('');
    try {
      const res = await generateSuperTrunfoTheme(aiPrompt.trim());
      if (res?.name) setThemeName(String(res.name).slice(0, 32));
      if (res?.description) setThemeDescription(String(res.description).slice(0, 100));
      if (Array.isArray(res?.attributes) && res.attributes.length > 0) {
        setAttributes(
          res.attributes.slice(0, 6).map((a: any, idx: number) => ({
            key: String(a.key || slugKey(a.name || '', idx)),
            name: String(a.name || `Atributo ${idx + 1}`),
            unit: String(a.unit || ''),
            higherWins: a.higherWins !== false,
          })),
        );
      }
      if (Array.isArray(res?.cards) && res.cards.length > 0) {
        setCards(
          res.cards.map((c: any) => ({
            name: String(c.name || 'Carta'),
            subtitle: String(c.subtitle || ''),
            isSuperTrunfo: Boolean(c.isSuperTrunfo),
            values: typeof c.values === 'object' && c.values ? c.values : {},
          })),
        );
      }
      toast.success('Baralho gerado com IA! Revise e salve abaixo.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao gerar com IA.');
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleUploadThemeImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingThemeImg(true);
    try {
      const res = await api.images.upload(file, 'themes');
      setThemeImageUrl(res.url);
      toast.success('Capa do tema enviada para o R2!');
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao enviar imagem do tema.');
    } finally {
      setUploadingThemeImg(false);
      if (themeImgInputRef.current) themeImgInputRef.current.value = '';
    }
  };

  const handleUploadCardImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCardImg(true);
    try {
      const res = await api.images.upload(file, 'cards');
      setNewCardImageUrl(res.url);
      toast.success('Imagem da carta enviada para o R2!');
    } catch (err: any) {
      toast.error(err?.message || 'Erro ao enviar imagem da carta.');
    } finally {
      setUploadingCardImg(false);
      if (cardImgInputRef.current) cardImgInputRef.current.value = '';
    }
  };

  const handleAddDraftCard = () => {
    if (!newCardName.trim()) {
      toast.error('Digite o nome da carta.');
      return;
    }
    const cleanAttrs = attributes.filter((a) => a.name.trim().length > 0);
    if (cleanAttrs.length === 0) {
      toast.error('Defina pelo menos 1 atributo.');
      return;
    }
    const values: Record<string, number> = {};
    for (const a of cleanAttrs) {
      const n = Number(newCardValues[a.key] ?? 0);
      values[a.key] = Number.isFinite(n) ? n : 0;
    }
    setCards((prev) => [
      ...prev,
      {
        name: newCardName.trim(),
        subtitle: newCardSubtitle.trim(),
        imageUrl: newCardImageUrl.trim() || null,
        isSuperTrunfo: newCardIsST,
        values,
      },
    ]);
    setNewCardName('');
    setNewCardSubtitle('');
    setNewCardImageUrl('');
    setNewCardIsST(false);
    setNewCardValues({});
  };

  const handleCreateTheme = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!themeName.trim()) {
      setErrorMsg('O nome do tema é obrigatório.');
      return;
    }
    const validAttrs = attributes
      .map((a, idx) => ({
        key: a.key.trim() || slugKey(a.name, idx),
        name: a.name.trim(),
        unit: a.unit.trim(),
        higherWins: a.higherWins,
      }))
      .filter((a) => a.name.length > 0);

    if (validAttrs.length < 1) {
      setErrorMsg('Defina pelo menos 1 atributo para o tema.');
      return;
    }
    if (cards.length < 4) {
      setErrorMsg('Adicione pelo menos 4 cartas ao baralho (ou gere com IA).');
      return;
    }

    setSavingTheme(true);
    try {
      const created = await api.themes.create('supertrunfo', {
        name: themeName.trim(),
        description: themeDescription.trim() || 'Baralho personalizado de Super Trunfo.',
        color: 'bg-amber-100',
        textColor: 'text-amber-900',
        buttonColor: 'bg-amber-600',
        icon: 'Layers',
        imageUrl: themeImageUrl.trim() || null,
        attributes: validAttrs,
        cards,
      });
      const newTheme: SuperTrunfoTheme = {
        ...created,
        icon: Layers,
        attributes: created.attributes ?? validAttrs,
        cards: created.cards,
      };
      setCustomThemes((prev) => [...prev, newTheme]);
      setSelectedId(newTheme.id);
      setThemeName('');
      setThemeDescription('');
      setThemeImageUrl('');
      setCards([]);
      setAiPrompt('');
      setShowModal(false);
      triggerVibration(100);
      toast.success('Tema de Super Trunfo criado!');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível salvar o tema.');
    } finally {
      setSavingTheme(false);
    }
  };

  const allThemes = [...dbThemes, ...customThemes];
  const selectedTheme = allThemes.find((t) => t.id === selectedId) ?? null;

  return (
    <div className="flex-1 flex flex-col bg-[#F6F5FF] relative h-full overflow-hidden text-[#221D35] font-body">
      {/* Header Fixo */}
      <div className="px-6 py-4 flex items-center justify-between bg-[#FEFEFF]/95 border-b border-[#DDDAEB] backdrop-blur-xl sticky top-0 z-20 pt-safe shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label="Voltar"
            className="w-10 h-10 flex items-center justify-center rounded-full bg-[#EEEBFF] border border-[#DDDAEB] text-[#221D35] hover:text-[#6B24E0] transition-colors cursor-pointer"
          >
            <ChevronLeft size={22} />
          </button>
          <div>
            <h1 className="font-headline font-bold text-lg text-[#221D35] leading-tight">
              Super Trunfo — Escolha 1 Tema
            </h1>
            <p className="text-xs text-[#5F5B6E] font-medium">
              Cada partida utiliza o baralho e os atributos exclusivos de um único tema
            </p>
          </div>
        </div>

        <span
          style={{
            backgroundColor: selectedTheme ? '#6B24E0' : '#EEEBFF',
            color: selectedTheme ? '#FFFFFF' : '#5F5B6E',
          }}
          className="px-3.5 py-1 rounded-full font-label text-xs font-bold shadow-xs"
        >
          {selectedTheme ? '1 tema selecionado' : 'Selecione 1 tema'}
        </span>
      </div>

      {/* Lista de Temas */}
      <div
        className="flex-1 overflow-y-auto p-6 space-y-4 max-w-2xl mx-auto w-full"
        style={{ paddingBottom: 'max(8rem, calc(7rem + env(safe-area-inset-bottom, 0px)))' }}
      >
        {allThemes.map((theme) => {
          const isSelected = theme.id === selectedId;
          const Icon = typeof theme.icon === 'function' ? theme.icon : Layers;
          const isCustom =
            theme.id.startsWith('custom_') || theme.original_theme_id?.startsWith('custom_');
          const attrs = theme.attributes ?? [];
          const cardsCount = theme.cards?.length;

          return (
            <div
              key={theme.id}
              onClick={() => selectSingleTheme(theme.id)}
              className={`w-full group text-left relative overflow-hidden rounded-3xl p-5 transition-all duration-200 border-2 flex items-start gap-4 cursor-pointer bg-[#FEFEFF] ${
                isSelected
                  ? 'border-[#6B24E0] ring-4 ring-[#E9E4FF] shadow-md'
                  : 'border-[#DDDAEB] hover:border-[#6B24E0]/50 shadow-sm'
              }`}
            >
              {theme.imageUrl ? (
                <img
                  src={resolveImageUrl(theme.imageUrl)}
                  alt={theme.name}
                  className="w-14 h-14 rounded-2xl object-cover border border-[#DDDAEB] shrink-0"
                />
              ) : (
                <div
                  style={{
                    backgroundColor: isSelected ? '#6B24E0' : '#E9E4FF',
                    color: isSelected ? '#FFFFFF' : '#6B24E0',
                  }}
                  className="w-13 h-13 rounded-2xl flex items-center justify-center shrink-0 transition-colors p-3"
                >
                  <Icon size={26} />
                </div>
              )}

              <div className="flex-1 pr-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h3 className="font-headline font-bold text-base text-[#221D35] truncate">
                    {theme.name}
                  </h3>
                  {cardsCount !== undefined && (
                    <span className="bg-amber-100 text-amber-900 border border-amber-200 text-[11px] px-2.5 py-0.5 rounded-full font-bold shrink-0">
                      {cardsCount} cartas
                    </span>
                  )}
                  {isCustom && (
                    <span className="bg-[#E9E4FF] text-[#6B24E0] text-[10px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider shrink-0">
                      Personalizado
                    </span>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-[#5F5B6E] leading-relaxed font-medium">
                  {theme.description}
                </p>

                {attrs.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {attrs.map((attr) => (
                      <span
                        key={attr.key}
                        className="px-2.5 py-0.5 rounded-full bg-[#EEEBFF] border border-[#DDDAEB] text-[11px] font-bold text-[#221D35]"
                      >
                        {attr.name}
                        {attr.unit ? ` (${attr.unit})` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0 self-center">
                {isCustom && (
                  <button
                    onClick={(e) => handleDeleteTheme(theme.id, e)}
                    className="p-2 text-[#5F5B6E] hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-all cursor-pointer"
                    title="Excluir tema"
                  >
                    <Trash2 size={16} />
                  </button>
                )}

                <div
                  style={{
                    backgroundColor: isSelected ? '#6B24E0' : '#FFFFFF',
                    borderColor: isSelected ? '#6B24E0' : '#DDDAEB',
                  }}
                  className="w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all"
                >
                  {isSelected && <Check size={15} className="text-white stroke-[3px]" />}
                </div>
              </div>
            </div>
          );
        })}

        {/* Botão para Criar Tema */}
        <button
          onClick={() => {
            setShowModal(true);
            triggerVibration(50);
          }}
          className="w-full p-4 rounded-3xl border-2 border-dashed border-[#6B24E0]/40 hover:border-[#6B24E0] bg-[#E9E4FF]/40 hover:bg-[#E9E4FF] text-center text-[#6B24E0] font-bold transition-all flex items-center justify-center gap-2 text-sm shadow-xs mt-2 cursor-pointer"
        >
          <Plus size={18} />
          <span>Criar Baralho Temático Personalizado (Manual ou com IA)</span>
        </button>
      </div>

      {/* Rodapé Fixo */}
      <div
        className="fixed bottom-0 left-0 w-full bg-[#FEFEFF]/95 backdrop-blur-xl border-t border-[#DDDAEB] px-6 pt-3 z-40 shadow-[0_-4px_20px_rgba(0,0,0,0.04)] pb-safe-bottom"
        style={{ paddingBottom: 'max(1.25rem, calc(0.75rem + env(safe-area-inset-bottom, 0px)))' }}
      >
        <div className="max-w-2xl mx-auto w-full">
          <button
            onClick={() => selectedTheme && onStart([selectedTheme])}
            disabled={!selectedTheme}
            style={
              selectedTheme
                ? { backgroundColor: '#6B24E0', color: '#FFFFFF' }
                : { backgroundColor: '#DDDAEB', color: '#5F5B6E' }
            }
            className="w-full font-headline font-bold text-base py-4 rounded-full shadow-[0_3px_0_#431393] disabled:shadow-none transition-all active:translate-y-0.5 flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>
              {selectedTheme
                ? `Iniciar Partida com "${selectedTheme.name}"`
                : 'Selecione um Tema para Iniciar'}
            </span>
            <ArrowRight size={18} />
          </button>
        </div>
      </div>

      {/* Modal de Criação de Baralho Customizado */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col justify-end sm:justify-center p-4 animate-fade-in">
          <div className="bg-[#FEFEFF] border-2 border-[#DDDAEB] rounded-t-[32px] sm:rounded-[32px] p-6 max-w-xl w-full mx-auto shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowModal(false)}
              className="absolute top-4 right-4 p-2 bg-[#EEEBFF] rounded-full hover:bg-[#DDDAEB] text-[#221D35] z-10 cursor-pointer"
            >
              <X size={20} />
            </button>

            <div className="mb-4">
              <h3 className="font-headline text-xl font-bold text-[#221D35]">
                Novo Baralho de Super Trunfo
              </h3>
              <p className="text-[#5F5B6E] text-xs mt-0.5 font-medium">
                Defina os atributos do seu tema e crie as cartas (ou gere tudo automaticamente com IA).
              </p>
            </div>

            {/* Gerador com IA */}
            <div className="p-4 rounded-2xl bg-[#E9E4FF]/60 border border-[#6B24E0]/20 mb-5 space-y-2.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-[#6B24E0]">
                ✨ Gerar Baralho Completo com Inteligência Artificial
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="Ex: Cavaleiros do Zodíaco, Seleções da Copa, Pokémons Lendários..."
                  className="flex-1 bg-white border border-[#DDDAEB] px-3.5 py-2 rounded-xl text-sm text-[#221D35] placeholder:text-[#5F5B6E]/60 outline-none focus:border-[#6B24E0]"
                />
                <button
                  type="button"
                  onClick={handleGenerateWithAI}
                  disabled={generatingAi}
                  style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                  className="px-4 py-2 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-[0_2px_0_#431393] disabled:opacity-50 cursor-pointer shrink-0"
                >
                  {generatingAi ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Sparkles size={15} />
                  )}
                  <span>Gerar</span>
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs font-bold mb-4 text-center">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleCreateTheme} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#5F5B6E] mb-1">
                    Nome do Tema
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Heróis dos Animes"
                    value={themeName}
                    onChange={(e) => setThemeName(e.target.value.slice(0, 32))}
                    className="w-full bg-[#EEEBFF]/60 border border-[#DDDAEB] px-3 py-2 rounded-xl text-sm font-semibold text-[#221D35] outline-none focus:bg-white focus:border-[#6B24E0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#5F5B6E] mb-1">
                    Descrição
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Os guerreiros mais fortes"
                    value={themeDescription}
                    onChange={(e) => setThemeDescription(e.target.value.slice(0, 80))}
                    className="w-full bg-[#EEEBFF]/60 border border-[#DDDAEB] px-3 py-2 rounded-xl text-sm font-medium text-[#221D35] outline-none focus:bg-white focus:border-[#6B24E0]"
                  />
                </div>
              </div>

              {/* Capa do Tema no R2 */}
              <div className="flex items-center justify-between gap-3 bg-[#EEEBFF]/50 border border-[#DDDAEB] rounded-xl p-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  {themeImageUrl && (
                    <img
                      src={resolveImageUrl(themeImageUrl)}
                      alt="Capa"
                      className="w-10 h-10 rounded-lg object-cover border border-[#DDDAEB] shrink-0"
                    />
                  )}
                  <span className="text-xs font-bold text-[#221D35] truncate">
                    {themeImageUrl ? 'Capa do tema enviada ao R2' : 'Capa do Tema (opcional)'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    ref={themeImgInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleUploadThemeImage}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingThemeImg}
                    onClick={() => themeImgInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-white border border-[#6B24E0] text-[#6B24E0] font-bold text-xs flex items-center gap-1 cursor-pointer"
                  >
                    {uploadingThemeImg ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Upload size={13} />
                    )}
                    Subir Capa
                  </button>
                  {themeImageUrl && (
                    <button
                      type="button"
                      onClick={() => setThemeImageUrl('')}
                      className="p-1 text-rose-600"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>

              {/* Atributos */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#5F5B6E] mb-1.5">
                  Atributos do Tema (Categorias de disputa)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {attributes.map((attr, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-1.5 bg-[#EEEBFF]/50 border border-[#DDDAEB] rounded-xl p-2"
                    >
                      <input
                        type="text"
                        value={attr.name}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAttributes((prev) =>
                            prev.map((a, i) =>
                              i === idx ? { ...a, name: val, key: slugKey(val, idx) } : a,
                            ),
                          );
                        }}
                        placeholder={`Atributo ${idx + 1}`}
                        className="flex-1 min-w-0 bg-white border border-[#DDDAEB] rounded-lg px-2.5 py-1 text-xs font-bold text-[#221D35] outline-none"
                      />
                      <input
                        type="text"
                        value={attr.unit}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAttributes((prev) =>
                            prev.map((a, i) => (i === idx ? { ...a, unit: val } : a)),
                          );
                        }}
                        placeholder="unid."
                        className="w-16 bg-white border border-[#DDDAEB] rounded-lg px-2 py-1 text-xs text-[#5F5B6E] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setAttributes((prev) =>
                            prev.map((a, i) =>
                              i === idx ? { ...a, higherWins: !a.higherWins } : a,
                            ),
                          )
                        }
                        title={attr.higherWins ? 'Maior vence' : 'Menor vence'}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer ${
                          attr.higherWins
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {attr.higherWins ? '↑ Maior' : '↓ Menor'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Adicionar Carta */}
              <div className="p-3.5 rounded-2xl bg-[#EEEBFF]/50 border border-[#DDDAEB] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#221D35]">
                    Adicionar Carta ao Baralho ({cards.length} cartas)
                  </span>
                  <button
                    type="button"
                    onClick={() => setNewCardIsST((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold cursor-pointer ${
                      newCardIsST
                        ? 'bg-[#F49900] text-[#221D35]'
                        : 'bg-white border border-[#DDDAEB] text-[#5F5B6E]'
                    }`}
                  >
                    <Star size={12} className={newCardIsST ? 'fill-[#221D35]' : ''} />
                    Super Trunfo
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newCardName}
                    onChange={(e) => setNewCardName(e.target.value)}
                    placeholder="Nome da Carta"
                    className="bg-white border border-[#DDDAEB] rounded-xl px-3 py-1.5 text-xs font-bold text-[#221D35] outline-none"
                  />
                  <input
                    type="text"
                    value={newCardSubtitle}
                    onChange={(e) => setNewCardSubtitle(e.target.value)}
                    placeholder="Subtítulo / Categoria (opcional)"
                    className="bg-white border border-[#DDDAEB] rounded-xl px-3 py-1.5 text-xs text-[#221D35] outline-none"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={cardImgInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleUploadCardImage}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingCardImg}
                      onClick={() => cardImgInputRef.current?.click()}
                      className="flex-1 bg-white border border-[#DDDAEB] hover:border-[#6B24E0] rounded-xl px-2.5 py-1.5 text-xs font-bold text-[#6B24E0] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {uploadingCardImg ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Upload size={13} />
                      )}
                      {newCardImageUrl ? 'Imagem OK' : 'Foto da Carta'}
                    </button>
                    {newCardImageUrl && (
                      <button
                        type="button"
                        onClick={() => setNewCardImageUrl('')}
                        className="p-1 text-rose-500"
                      >
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {attributes.map((attr) => (
                    <div key={attr.key}>
                      <label className="block text-[10px] font-bold text-[#5F5B6E] truncate mb-0.5">
                        {attr.name || attr.key}
                      </label>
                      <input
                        type="number"
                        step="any"
                        value={newCardValues[attr.key] ?? ''}
                        onChange={(e) =>
                          setNewCardValues((prev) => ({ ...prev, [attr.key]: e.target.value }))
                        }
                        placeholder="0"
                        className="w-full bg-white border border-[#DDDAEB] rounded-lg px-2 py-1 text-xs font-bold text-[#221D35] outline-none"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAddDraftCard}
                  className="w-full py-2 rounded-xl bg-white border border-[#6B24E0] text-[#6B24E0] hover:bg-[#E9E4FF] font-bold text-xs flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus size={14} /> Incluir Carta na Lista
                </button>

                {cards.length > 0 && (
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pt-1">
                    {cards.map((c, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between bg-white rounded-xl px-3 py-1.5 border border-[#DDDAEB] text-xs"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="font-bold text-[#221D35] truncate">{c.name}</span>
                          {c.isSuperTrunfo && (
                            <span className="px-1.5 py-0.5 rounded bg-[#F49900] text-[#221D35] text-[10px] font-black">
                              ★ ST
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setCards((prev) => prev.filter((_, idx) => idx !== i))}
                          className="text-rose-500 hover:text-rose-700 p-1 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-3 bg-[#EEEBFF] hover:bg-[#DDDAEB] text-[#221D35] font-bold rounded-full text-xs cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingTheme}
                  style={{ backgroundColor: '#6B24E0', color: '#FFFFFF' }}
                  className="flex-1 py-3 font-bold rounded-full text-xs shadow-[0_2px_0_#431393] disabled:opacity-50 cursor-pointer"
                >
                  {savingTheme ? 'Salvando...' : 'Salvar Baralho'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
