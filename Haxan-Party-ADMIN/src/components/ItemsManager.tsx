import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Plus,
  Search,
  Trash2,
  Pencil,
  Check,
  X,
  Loader2,
  ListPlus,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  adminApi,
  type AdminTheme,
  type PersonalityItem,
  type QuestionItem,
  type ScenarioItem,
  type ThemeItem,
} from '../services/adminApi';

interface ItemsManagerProps {
  theme: AdminTheme;
  onCountChange: (themeId: string, count: number) => void;
}

export function ItemsManager({ theme, onCountChange }: ItemsManagerProps) {
  const [items, setItems] = useState<ThemeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [batchMode, setBatchMode] = useState(false);

  // Inputs para adicionar (questions / whoami)
  const [singleText, setSingleText] = useState('');
  const [batchText, setBatchText] = useState('');

  // Inputs para adicionar (impostor)
  const [honestText, setHonestText] = useState('');
  const [variationsText, setVariationsText] = useState('');

  const [submitting, setSubmitting] = useState(false);

  // Edição inline
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [editVariations, setEditVariations] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const isImpostor = theme.game_id === 'impostor';
  const isWhoami = theme.game_id === 'whoami';

  const tableLabel = isImpostor
    ? 'impostor_scenarios'
    : isWhoami
      ? 'whoami_personalities'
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
  }, [theme.id]);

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
      if (isWhoami) {
        return ((item as PersonalityItem).name ?? '').toLowerCase().includes(q);
      }
      return ((item as QuestionItem).content ?? '').toLowerCase().includes(q);
    });
  }, [items, search, isImpostor, isWhoami]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    let payloadItems: unknown[] = [];

    if (isImpostor) {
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
      toast.success(
        payloadItems.length > 1
          ? `${payloadItems.length} opções adicionadas`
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
    if (isImpostor) {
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
    if (isImpostor) {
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
      setItems((prev) => prev.map((it) => (it.id === itemId ? updated : it)));
      setEditingId(null);
      toast.success('Opção atualizada');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao atualizar');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (itemId: number) => {
    try {
      await adminApi.deleteItem(theme.id, itemId);
      const next = items.filter((it) => it.id !== itemId);
      setItems(next);
      onCountChange(theme.id, next.length);
      toast.success('Opção excluída');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao excluir');
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header do Tema */}
      <div className="border-b border-slate-800 p-5 flex flex-wrap items-center justify-between gap-3">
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
            ID: <span className="font-mono text-slate-300">{theme.id}</span> • {items.length} opções
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filtrar opções..."
            className="w-full rounded-xl border border-slate-700 bg-slate-950 pl-9 pr-3 py-1.5 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Formulário de Inclusão */}
      <form onSubmit={handleAdd} className="border-b border-slate-800 bg-slate-900/50 p-4 space-y-3">
        {isImpostor ? (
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
                {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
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
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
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
                  placeholder={isWhoami ? 'Ex: Albert Einstein' : 'Ex: Coisas que dão medo no escuro'}
                  className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={submitting || !singleText.trim()}
                  className="flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 py-2 px-4 text-sm font-semibold text-white"
                >
                  {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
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
                        {savingEdit ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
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
    </div>
  );
}

