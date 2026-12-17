import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Check,
  X,
  Loader2,
  ListPlus,
  Star,
  Sliders,
  Save,
  ArrowUp,
  ArrowDown,
  Upload,
  Image as ImageIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  adminApi,
  resolveAdminImageUrl,
  sortThemeItems,
  type AdminTheme,
  type PersonalityItem,
  type QuestionItem,
  type ScenarioItem,
  type SuperTrunfoAttributeItem,
  type SuperTrunfoCardItem,
  type ThemeItem,
} from '../services/adminApi';
import { MediaGalleryModal } from './MediaGalleryModal';

interface ItemsManagerProps {
  theme: AdminTheme;
  onCountChange: (themeId: string, count: number) => void;
}

function slugAttrKey(name: string, index: number): string {
  const s = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return s || `attr_${index + 1}`;
}

export function ItemsManager({ theme, onCountChange }: ItemsManagerProps) {
  const [items, setItems] = useState<ThemeItem[]>([]);
  const [attributes, setAttributes] = useState<SuperTrunfoAttributeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [batchMode, setBatchMode] = useState(false);

  // Inputs para adicionar (questions / whoami)
  const [singleText, setSingleText] = useState('');
  const [batchText, setBatchText] = useState('');

  // Inputs para adicionar (impostor)
  const [honestText, setHonestText] = useState('');
  const [variationsText, setVariationsText] = useState('');

  // Inputs para Super Trunfo (atributos e nova carta)
  const [savingAttrs, setSavingAttrs] = useState(false);
  const [cardName, setCardName] = useState('');
  const [cardSubtitle, setCardSubtitle] = useState('');
  const [cardImageUrl, setCardImageUrl] = useState('');
  const [cardIsSuperTrunfo, setCardIsSuperTrunfo] = useState(false);
  const [cardValues, setCardValues] = useState<Record<string, string>>({});
  const [uploadingCardImg, setUploadingCardImg] = useState(false);
  const newCardFileRef = useRef<HTMLInputElement>(null);

  const [submitting, setSubmitting] = useState(false);

  // Edição inline
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [editVariations, setEditVariations] = useState('');
  const [editCardSubtitle, setEditCardSubtitle] = useState('');
  const [editCardImageUrl, setEditCardImageUrl] = useState('');
  const [editCardIsST, setEditCardIsST] = useState(false);
  const [editCardValues, setEditCardValues] = useState<Record<string, string>>({});
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploadingEditImg, setUploadingEditImg] = useState(false);
  const editCardFileRef = useRef<HTMLInputElement>(null);

  // Modal de seleção do R2
  const [galleryTarget, setGalleryTarget] = useState<'new' | 'edit' | null>(null);

  const isImpostor = theme.game_id === 'impostor';
  const isWhoami = theme.game_id === 'whoami';
  const isSuperTrunfo = theme.game_id === 'supertrunfo';

  const tableLabel = isImpostor
    ? 'impostor_scenarios'
    : isWhoami
      ? 'whoami_personalities'
      : isSuperTrunfo
        ? 'supertrunfo_cards'
        : 'questions';

  useEffect(() => {
    let active = true;
    setLoading(true);
    setEditingId(null);
    setSearch('');
    adminApi
      .getItems(theme.id)
      .then((res) => {
        if (!active) return;
        setItems(res.items);
        if (res.attributes) {
          setAttributes(res.attributes);
        } else if (theme.game_id === 'supertrunfo') {
          setAttributes([
            { key: 'attr_1', name: 'Atributo 1', unit: 'pts', higherWins: true },
            { key: 'attr_2', name: 'Atributo 2', unit: 'pts', higherWins: true },
            { key: 'attr_3', name: 'Atributo 3', unit: 'pts', higherWins: true },
            { key: 'attr_4', name: 'Atributo 4', unit: 'pts', higherWins: true },
          ]);
        }
        onCountChange(theme.id, res.items.length);
      })
      .catch((err) => {
        if (active) toast.error(err instanceof Error ? err.message : 'Erro ao carregar itens');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [theme.id, theme.game_id]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter((item) => {
      if (isImpostor) {
        const s = item as ScenarioItem;
        return (
          (s.honest ?? '').toLowerCase().includes(q) ||
          (s.impostorVariations ?? []).some((v) => v.toLowerCase().includes(q))
        );
      }
      if (isSuperTrunfo) {
        const c = item as SuperTrunfoCardItem;
        return (
          (c.name ?? '').toLowerCase().includes(q) ||
          (c.subtitle ?? '').toLowerCase().includes(q)
        );
      }
      if (isWhoami) {
        return ((item as PersonalityItem).name ?? '').toLowerCase().includes(q);
      }
      return ((item as QuestionItem).content ?? '').toLowerCase().includes(q);
    });
  }, [items, search, isImpostor, isWhoami, isSuperTrunfo]);

  const handleUploadNewCardImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCardImg(true);
    try {
      const uploaded = await adminApi.uploadImage(file, 'cards');
      setCardImageUrl(uploaded.url);
      toast.success('Imagem da carta enviada para o R2!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao enviar imagem');
    } finally {
      setUploadingCardImg(false);
      if (newCardFileRef.current) newCardFileRef.current.value = '';
    }
  };

  const handleUploadEditCardImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingEditImg(true);
    try {
      const uploaded = await adminApi.uploadImage(file, 'cards');
      setEditCardImageUrl(uploaded.url);
      toast.success('Imagem da carta enviada para o R2!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao enviar imagem');
    } finally {
      setUploadingEditImg(false);
      if (editCardFileRef.current) editCardFileRef.current.value = '';
    }
  };

  const handleSaveAttributes = async () => {
    const cleaned = attributes
      .map((a, idx) => ({
        key: a.key.trim() || slugAttrKey(a.name, idx),
        name: a.name.trim(),
        unit: a.unit.trim(),
        higherWins: a.higherWins,
      }))
      .filter((a) => a.name.length > 0);

    if (cleaned.length === 0) {
      toast.error('Defina pelo menos 1 atributo para o tema');
      return;
    }
    if (new Set(cleaned.map((a) => a.key)).size !== cleaned.length) {
      toast.error('Há atributos com chaves duplicadas. Use nomes distintos.');
      return;
    }

    setSavingAttrs(true);
    try {
      const res = await adminApi.saveAttributes(theme.id, cleaned);
      setAttributes(res.attributes);
      toast.success('Atributos do tema salvos com sucesso');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar atributos');
    } finally {
      setSavingAttrs(false);
    }
  };

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    let payloadItems: unknown[] = [];

    if (isSuperTrunfo) {
      const name = cardName.trim();
      if (!name) {
        toast.error('Informe o nome da carta');
        return;
      }
      if (attributes.length === 0) {
        toast.error('Salve os atributos do tema antes de cadastrar cartas');
        return;
      }
      const values: Record<string, number> = {};
      for (const attr of attributes) {
        const num = Number(cardValues[attr.key] ?? 0);
        values[attr.key] = Number.isFinite(num) ? num : 0;
      }
      payloadItems = [
        {
          name,
          subtitle: cardSubtitle.trim(),
          imageUrl: cardImageUrl.trim() || null,
          isSuperTrunfo: cardIsSuperTrunfo,
          values,
        },
      ];
    } else if (isImpostor) {
      const honest = honestText.trim();
      const variations = variationsText
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (!honest || variations.length === 0) {
        toast.error('Informe a palavra dos honestos e ao menos 1 variação do impostor');
        return;
      }
      payloadItems = [{ honest, impostorVariations: variations }];
    } else if (batchMode) {
      const lines = batchText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) return;
      payloadItems = lines.map((line) => (isWhoami ? { name: line } : { content: line }));
    } else {
      const val = singleText.trim();
      if (!val) return;
      payloadItems = [isWhoami ? { name: val } : { content: val }];
    }

    setSubmitting(true);
    try {
      const res = await adminApi.addItems(theme.id, payloadItems);
      setItems(res.items);
      onCountChange(theme.id, res.items.length);
      setSingleText('');
      setBatchText('');
      setHonestText('');
      setVariationsText('');
      setCardName('');
      setCardSubtitle('');
      setCardImageUrl('');
      setCardIsSuperTrunfo(false);
      setCardValues({});
      toast.success(
        payloadItems.length > 1
          ? `${payloadItems.length} opções adicionadas`
          : isSuperTrunfo
            ? 'Carta adicionada'
            : 'Opção adicionada',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao adicionar');
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (item: ThemeItem) => {
    setEditingId(item.id);
    if (isSuperTrunfo) {
      const c = item as SuperTrunfoCardItem;
      setEditText(c.name ?? '');
      setEditCardSubtitle(c.subtitle ?? '');
      setEditCardImageUrl(c.imageUrl ?? '');
      setEditCardIsST(!!c.isSuperTrunfo);
      const map: Record<string, string> = {};
      for (const attr of attributes) {
        map[attr.key] = String(c.values?.[attr.key] ?? 0);
      }
      setEditCardValues(map);
    } else if (isImpostor) {
      const s = item as ScenarioItem;
      setEditText(s.honest ?? '');
      setEditVariations((s.impostorVariations ?? []).join(', '));
    } else if (isWhoami) {
      setEditText((item as PersonalityItem).name);
    } else {
      setEditText((item as QuestionItem).content);
    }
  };

  const saveEdit = async (itemId: number) => {
    let payload: unknown;
    if (isSuperTrunfo) {
      if (!editText.trim()) {
        toast.error('Informe o nome da carta');
        return;
      }
      const values: Record<string, number> = {};
      for (const attr of attributes) {
        const num = Number(editCardValues[attr.key] ?? 0);
        values[attr.key] = Number.isFinite(num) ? num : 0;
      }
      payload = {
        name: editText.trim(),
        subtitle: editCardSubtitle.trim(),
        imageUrl: editCardImageUrl.trim() || null,
        isSuperTrunfo: editCardIsST,
        values,
      };
    } else if (isImpostor) {
      const variations = editVariations
        .split(/[\n,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (!editText.trim() || variations.length === 0) {
        toast.error('Preencha honesto e variações');
        return;
      }
      payload = { honest: editText.trim(), impostorVariations: variations };
    } else {
      if (!editText.trim()) return;
      payload = isWhoami ? { name: editText.trim() } : { content: editText.trim() };
    }

    setSavingEdit(true);
    try {
      const updated = await adminApi.updateItem(theme.id, itemId, payload);
      setItems((prev) => sortThemeItems(prev.map((it) => (it.id === itemId ? updated : it))));
      setEditingId(null);
      toast.success(isSuperTrunfo ? 'Carta atualizada' : 'Opção atualizada');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao atualizar');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (itemId: number) => {
    if (!window.confirm(isSuperTrunfo ? 'Excluir esta carta?' : 'Excluir esta opção?')) return;
    try {
      await adminApi.deleteItem(theme.id, itemId);
      if (editingId === itemId) setEditingId(null);
      const next = items.filter((it) => it.id !== itemId);
      setItems(next);
      onCountChange(theme.id, next.length);
      toast.success(isSuperTrunfo ? 'Carta excluída' : 'Opção excluída');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao excluir');
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header do Tema */}
      <div className="border-b border-slate-800 p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {theme.image_url && (
            <img
              src={resolveAdminImageUrl(theme.image_url)}
              alt={theme.name}
              className="h-11 w-16 rounded-xl object-cover border border-slate-700 bg-slate-950"
            />
          )}
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-bold text-white">{theme.name}</h2>
              <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-mono text-slate-300">
                {tableLabel}
              </span>
              {!theme.is_active && (
                <span className="rounded-md bg-amber-500/20 text-amber-300 px-2 py-0.5 text-xs font-medium">
                  Inativo
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              ID: <span className="font-mono text-slate-300">{theme.id}</span> • {items.length}{' '}
              {isSuperTrunfo ? 'cartas' : 'opções'}
            </p>
          </div>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isSuperTrunfo ? 'Filtrar cartas...' : 'Filtrar opções...'}
            className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-1.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Editor de Atributos do Super Trunfo */}
      {isSuperTrunfo && (
        <div className="border-b border-slate-800 bg-slate-900/80 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sliders className="h-4 w-4 text-amber-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Categorias / Atributos do Tema ({attributes.length})
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setAttributes((prev) => {
                    let n = prev.length + 1;
                    while (prev.some((a) => a.key === `attr_${n}`)) n++;
                    return [
                      ...prev,
                      {
                        key: `attr_${n}`,
                        name: '',
                        unit: '',
                        higherWins: true,
                      },
                    ];
                  })
                }
                disabled={attributes.length >= 8}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1 text-xs font-medium text-slate-200 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
                Novo Atributo
              </button>
              <button
                type="button"
                onClick={handleSaveAttributes}
                disabled={savingAttrs}
                className="flex items-center gap-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
              >
                {savingAttrs ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                Salvar Atributos
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5">
            {attributes.map((attr, idx) => (
              <div
                key={idx}
                className="rounded-xl border border-slate-800 bg-slate-950/90 p-2.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-[11px] font-mono text-slate-500">
                    #{idx + 1} ({attr.key})
                  </span>
                  <button
                    type="button"
                    onClick={() => setAttributes((prev) => prev.filter((_, i) => i !== idx))}
                    disabled={attributes.length <= 1}
                    title="Remover atributo"
                    className="p-1 rounded text-slate-500 hover:text-rose-400 disabled:opacity-30"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    value={attr.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAttributes((prev) =>
                        prev.map((a, i) =>
                          i === idx
                            ? {
                                ...a,
                                name: val,
                                key: a.id ? a.key : slugAttrKey(val, idx),
                              }
                            : a,
                        ),
                      );
                    }}
                    placeholder="Nome (ex: Força)"
                    className="col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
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
                    placeholder="Unid. (km/h)"
                    className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setAttributes((prev) =>
                      prev.map((a, i) => (i === idx ? { ...a, higherWins: !a.higherWins } : a)),
                    )
                  }
                  className={`w-full flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
                    attr.higherWins
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                  }`}
                >
                  {attr.higherWins ? (
                    <>
                      <ArrowUp className="h-3 w-3" /> Maior valor vence
                    </>
                  ) : (
                    <>
                      <ArrowDown className="h-3 w-3" /> Menor valor vence
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Formulário de Inclusão */}
      <form onSubmit={handleAdd} className="border-b border-slate-800 bg-slate-900/50 p-4 space-y-3">
        {isSuperTrunfo ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
              <div className="md:col-span-3">
                <label className="block text-xs text-slate-400 mb-1">Nome da Carta</label>
                <input
                  type="text"
                  value={cardName}
                  onChange={(e) => setCardName(e.target.value)}
                  placeholder="Ex: Bugatti Chiron"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs text-slate-400 mb-1">Subtítulo / Categoria</label>
                <input
                  type="text"
                  value={cardSubtitle}
                  onChange={(e) => setCardSubtitle(e.target.value)}
                  placeholder="Ex: França • W16"
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs text-slate-400 mb-1">Imagem da Carta (R2)</label>
                <div className="flex items-center gap-1.5">
                  <input
                    ref={newCardFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                    onChange={handleUploadNewCardImage}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploadingCardImg}
                    onClick={() => newCardFileRef.current?.click()}
                    className="flex items-center gap-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-2.5 py-2 text-xs font-semibold text-white shrink-0"
                    title="Subir imagem no R2"
                  >
                    {uploadingCardImg ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    Subir
                  </button>
                  <button
                    type="button"
                    onClick={() => setGalleryTarget('new')}
                    className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-2 text-xs font-medium text-slate-200 shrink-0"
                    title="Escolher da Galeria R2"
                  >
                    <ImageIcon className="h-3.5 w-3.5" />
                    Galeria
                  </button>
                  {cardImageUrl && (
                    <div className="relative h-9 w-9 rounded-lg overflow-hidden border border-slate-700 shrink-0">
                      <img
                        src={resolveAdminImageUrl(cardImageUrl)}
                        alt="Preview"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setCardImageUrl('')}
                        className="absolute inset-0 bg-black/60 opacity-0 hover:opacity-100 flex items-center justify-center text-rose-400"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="md:col-span-1">
                <button
                  type="button"
                  onClick={() => setCardIsSuperTrunfo((v) => !v)}
                  title="Marcar como Carta Super Trunfo"
                  className={`w-full flex items-center justify-center gap-1 rounded-xl border py-2 px-2 text-xs font-bold transition ${
                    cardIsSuperTrunfo
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-slate-700 bg-slate-950 text-slate-400 hover:text-white'
                  }`}
                >
                  <Star
                    className={`h-3.5 w-3.5 ${
                      cardIsSuperTrunfo ? 'fill-amber-400 text-amber-400' : ''
                    }`}
                  />
                  ST
                </button>
              </div>
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-2 px-3 text-sm font-semibold text-white"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Incluir Carta
                </button>
              </div>
            </div>

            {attributes.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {attributes.map((attr) => (
                  <div key={attr.key}>
                    <label className="block text-[11px] text-slate-400 mb-1 truncate">
                      {attr.name || attr.key} {attr.unit ? `(${attr.unit})` : ''}
                    </label>
                    <input
                      type="number"
                      step="any"
                      value={cardValues[attr.key] ?? ''}
                      onChange={(e) =>
                        setCardValues((prev) => ({ ...prev, [attr.key]: e.target.value }))
                      }
                      placeholder="0"
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : isImpostor ? (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
            <div className="md:col-span-4">
              <label className="block text-xs text-slate-400 mb-1">Palavra (Honestos)</label>
              <input
                type="text"
                value={honestText}
                onChange={(e) => setHonestText(e.target.value)}
                placeholder="Ex: Praia"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="md:col-span-6">
              <label className="block text-xs text-slate-400 mb-1">
                Variações do Impostor (separadas por vírgula)
              </label>
              <input
                type="text"
                value={variationsText}
                onChange={(e) => setVariationsText(e.target.value)}
                placeholder="Ex: Piscina, Parque aquático, Ilha"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="md:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-2 px-3 text-sm font-semibold text-white"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Incluir
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-slate-400">
                {batchMode
                  ? `Adicionar em lote (uma ${isWhoami ? 'personalidade' : 'opção'} por linha)`
                  : `Nova ${isWhoami ? 'personalidade' : 'opção / pergunta'}`}
              </label>
              <button
                type="button"
                onClick={() => setBatchMode((v) => !v)}
                className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
              >
                <ListPlus className="h-3.5 w-3.5" />
                {batchMode ? 'Modo único' : 'Adicionar em lote'}
              </button>
            </div>

            {batchMode ? (
              <div className="flex flex-col gap-2">
                <textarea
                  rows={4}
                  value={batchText}
                  onChange={(e) => setBatchText(e.target.value)}
                  placeholder="Cole várias linhas aqui..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting || !batchText.trim()}
                    className="flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-2 px-4 text-sm font-semibold text-white"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Plus className="h-4 w-4" />
                    )}
                    Incluir Lote
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={singleText}
                  onChange={(e) => setSingleText(e.target.value)}
                  placeholder={
                    isWhoami ? 'Ex: Albert Einstein' : 'Ex: Coisas que dão medo no escuro'
                  }
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting || !singleText.trim()}
                  className="flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-2 px-4 text-sm font-semibold text-white"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  Incluir
                </button>
              </div>
            )}
          </div>
        )}
      </form>

      {/* Lista de Opções */}
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-slate-400 gap-2">
            <Loader2 className="h-5 w-5 animate-spin" />
            Carregando opções...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-16 text-slate-500 text-sm">
            {items.length === 0
              ? 'Nenhuma opção cadastrada neste tema ainda.'
              : 'Nenhum resultado encontrado para o filtro.'}
          </div>
        ) : (
          filteredItems.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <div
                key={item.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 hover:border-slate-700 transition"
              >
                <div className="flex-1 min-w-0">
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={editText}
                        onChange={(e) => setEditText(e.target.value)}
                        className="w-full rounded-lg border border-blue-500 bg-slate-900 px-3 py-1.5 text-sm text-white focus:outline-none"
                      />
                      {isImpostor && (
                        <input
                          type="text"
                          value={editVariations}
                          onChange={(e) => setEditVariations(e.target.value)}
                          placeholder="Variações separadas por vírgula"
                          className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
                        />
                      )}
                      {isSuperTrunfo && (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <input
                              type="text"
                              value={editCardSubtitle}
                              onChange={(e) => setEditCardSubtitle(e.target.value)}
                              placeholder="Subtítulo"
                              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 focus:outline-none"
                            />
                            <input
                              ref={editCardFileRef}
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
                              onChange={handleUploadEditCardImage}
                              className="hidden"
                            />
                            <button
                              type="button"
                              disabled={uploadingEditImg}
                              onClick={() => editCardFileRef.current?.click()}
                              className="flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1.5 text-xs font-semibold text-white"
                            >
                              {uploadingEditImg ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Upload className="h-3.5 w-3.5" />
                              )}
                              Subir R2
                            </button>
                            <button
                              type="button"
                              onClick={() => setGalleryTarget('edit')}
                              className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 text-xs text-slate-200"
                            >
                              <ImageIcon className="h-3.5 w-3.5" />
                              Galeria R2
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditCardIsST((v) => !v)}
                              className={`flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-bold ${
                                editCardIsST
                                  ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                                  : 'border-slate-700 bg-slate-900 text-slate-400'
                              }`}
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${
                                  editCardIsST ? 'fill-amber-400 text-amber-400' : ''
                                }`}
                              />
                              Super Trunfo
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            {editCardImageUrl && (
                              <img
                                src={resolveAdminImageUrl(editCardImageUrl)}
                                alt="Preview"
                                className="h-10 w-14 rounded-lg object-cover border border-slate-700 shrink-0"
                              />
                            )}
                            <input
                              type="text"
                              value={editCardImageUrl}
                              onChange={(e) => setEditCardImageUrl(e.target.value)}
                              placeholder="URL da imagem da carta (/api/v1/images/...)"
                              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-200 focus:outline-none"
                            />
                            {editCardImageUrl && (
                              <button
                                type="button"
                                onClick={() => setEditCardImageUrl('')}
                                className="text-xs text-rose-400 hover:underline"
                              >
                                Remover imagem
                              </button>
                            )}
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {attributes.map((attr) => (
                              <div key={attr.key}>
                                <label className="block text-[10px] text-slate-400 mb-0.5 truncate">
                                  {attr.name} {attr.unit ? `(${attr.unit})` : ''}
                                </label>
                                <input
                                  type="number"
                                  step="any"
                                  value={editCardValues[attr.key] ?? '0'}
                                  onChange={(e) =>
                                    setEditCardValues((prev) => ({
                                      ...prev,
                                      [attr.key]: e.target.value,
                                    }))
                                  }
                                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white focus:outline-none"
                                />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ) : isSuperTrunfo ? (
                    <div className="flex items-start gap-3">
                      {(item as SuperTrunfoCardItem).imageUrl ? (
                        <img
                          src={resolveAdminImageUrl((item as SuperTrunfoCardItem).imageUrl)}
                          alt={(item as SuperTrunfoCardItem).name}
                          className="h-14 w-20 rounded-xl object-cover border border-slate-700 bg-slate-900 shrink-0"
                        />
                      ) : (
                        <div className="h-14 w-20 rounded-xl border border-dashed border-slate-800 bg-slate-900/50 flex items-center justify-center text-slate-600 shrink-0">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-white">
                            {(item as SuperTrunfoCardItem).name}
                          </span>
                          {(item as SuperTrunfoCardItem).subtitle && (
                            <span className="text-xs text-slate-400">
                              • {(item as SuperTrunfoCardItem).subtitle}
                            </span>
                          )}
                          {(item as SuperTrunfoCardItem).isSuperTrunfo && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                              SUPER TRUNFO
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {attributes.map((attr) => (
                            <span
                              key={attr.key}
                              className="rounded-md bg-slate-800/90 border border-slate-700/70 px-2 py-0.5 text-xs text-slate-300"
                            >
                              <strong className="text-slate-400 font-medium">{attr.name}:</strong>{' '}
                              <span className="text-white font-semibold">
                                {(item as SuperTrunfoCardItem).values?.[attr.key] ?? 0}
                              </span>
                              {attr.unit ? ` ${attr.unit}` : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : isImpostor ? (
                    <div>
                      <div className="text-sm font-semibold text-white">
                        {(item as ScenarioItem).honest ?? ''}
                      </div>
                      <div className="flex flex-wrap gap-1.5 mt-1.5">
                        {((item as ScenarioItem).impostorVariations ?? []).map((v, idx) => (
                          <span
                            key={idx}
                            className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-300"
                          >
                            {v}
                          </span>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-slate-200 break-words">
                      {isWhoami ? (item as PersonalityItem).name : (item as QuestionItem).content}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[11px] font-mono text-slate-600 mr-1">#{item.id}</span>
                  {isEditing ? (
                    <>
                      <button
                        onClick={() => saveEdit(item.id)}
                        disabled={savingEdit}
                        title="Salvar"
                        className="p-1.5 rounded-lg text-emerald-400 hover:bg-emerald-500/10"
                      >
                        {savingEdit ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Check className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        title="Cancelar"
                        className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-800"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        onClick={() => startEdit(item)}
                        title="Editar"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        title="Excluir"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {galleryTarget && (
        <MediaGalleryModal
          defaultFolder="cards"
          onClose={() => setGalleryTarget(null)}
          onSelectImage={(url) => {
            if (galleryTarget === 'new') setCardImageUrl(url);
            else setEditCardImageUrl(url);
          }}
        />
      )}
    </div>
  );
}
