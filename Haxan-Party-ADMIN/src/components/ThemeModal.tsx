import { useState, type FormEvent } from 'react';
import { X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { adminApi, type AdminTheme, type GameId } from '../services/adminApi';

interface ThemeModalProps {
  gameId: GameId;
  theme: AdminTheme | null;
  onClose: () => void;
  onSaved: (theme: AdminTheme) => void;
}

const COLOR_PRESETS = [
  { label: 'Azul', color: 'bg-blue-500', textColor: 'text-white' },
  { label: 'Laranja', color: 'bg-orange-500', textColor: 'text-white' },
  { label: 'Roxo', color: 'bg-purple-600', textColor: 'text-white' },
  { label: 'Verde', color: 'bg-emerald-500', textColor: 'text-white' },
  { label: 'Vermelho', color: 'bg-rose-600', textColor: 'text-white' },
  { label: 'Amarelo', color: 'bg-amber-400', textColor: 'text-slate-900' },
  { label: 'Slate', color: 'bg-slate-200', textColor: 'text-slate-900' },
];

export function ThemeModal({ gameId, theme, onClose, onSaved }: ThemeModalProps) {
  const isEdit = Boolean(theme);
  const [name, setName] = useState(theme?.name ?? '');
  const [description, setDescription] = useState(theme?.description ?? '');
  const [customId, setCustomId] = useState('');
  const [color, setColor] = useState(theme?.color ?? 'bg-blue-500');
  const [textColor, setTextColor] = useState(theme?.text_color ?? 'text-white');
  const [icon, setIcon] = useState(theme?.icon ?? 'Star');
  const [sortOrder, setSortOrder] = useState(theme?.sort_order ?? 0);
  const [isActive, setIsActive] = useState(theme?.is_active ?? true);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const saved = isEdit && theme
        ? await adminApi.updateTheme(theme.id, {
            name: name.trim(),
            description: description.trim(),
            color,
            textColor,
            icon: icon.trim() || 'Star',
            sortOrder,
            isActive,
          })
        : await adminApi.createTheme({
            id: customId.trim() || undefined,
            gameId,
            name: name.trim(),
            description: description.trim(),
            color,
            textColor,
            icon: icon.trim() || 'Star',
            sortOrder,
            isActive,
          });
      toast.success(isEdit ? 'Tema atualizado' : 'Tema criado');
      onSaved(saved);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar tema');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-white">
            {isEdit ? `Editar Tema (${theme?.name})` : 'Novo Tema Oficial'}
          </h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {!isEdit && (
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Slug / ID opcional (vazio = gerar automaticamente)
              </label>
              <input
                type="text"
                value={customId}
                onChange={(e) => setCustomId(e.target.value)}
                placeholder="ex: filmes_90"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Nome *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nome do tema"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Descrição</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Breve descrição do tema"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">Cor do Card</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {COLOR_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setColor(p.color);
                    setTextColor(p.textColor);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition ${p.color} ${p.textColor} ${
                    color === p.color ? 'ring-2 ring-white border-white' : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="Classe bg-..."
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
              />
              <input
                type="text"
                value={textColor}
                onChange={(e) => setTextColor(e.target.value)}
                placeholder="Classe text-..."
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Ícone (Lucide)</label>
              <input
                type="text"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                placeholder="Star, Film, Music..."
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Ordem</label>
              <input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-slate-700 bg-slate-950 text-blue-600"
            />
            Tema ativo (visível para os jogadores)
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEdit ? 'Salvar Alterações' : 'Criar Tema'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

