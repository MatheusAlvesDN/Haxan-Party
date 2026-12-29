import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Loader2,
  Trash2,
  Eye,
  EyeOff,
  Upload,
  GraduationCap,
  UserCheck,
  UserX,
  Save,
  Camera,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  resolveAdminImageUrl,
  whoamiIfApi,
  type WhoAmIIfPerson,
  type WhoAmIIfPhoto,
} from '../services/adminApi';

type StudiedFilter = 'all' | 'if' | 'non_if';

interface PersonFormState {
  name: string;
  nickname: string;
  course: string;
  gradYear: string;
  description: string;
  studiedAtIf: boolean;
  isActive: boolean;
}

const EMPTY_FORM: PersonFormState = {
  name: '',
  nickname: '',
  course: '',
  gradYear: '',
  description: '',
  studiedAtIf: true,
  isActive: true,
};

function toFormState(p: WhoAmIIfPerson): PersonFormState {
  return {
    name: p.name,
    nickname: p.nickname ?? '',
    course: p.course ?? '',
    gradYear: p.gradYear !== null && p.gradYear !== undefined ? String(p.gradYear) : '',
    description: p.description ?? '',
    studiedAtIf: p.studiedAtIf,
    isActive: p.isActive,
  };
}

export function WhoAmIIfManager() {
  const [people, setPeople] = useState<WhoAmIIfPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [studiedFilter, setStudiedFilter] = useState<StudiedFilter>('all');

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [form, setForm] = useState<PersonFormState>(EMPTY_FORM);

  const [pendingIfFiles, setPendingIfFiles] = useState<File[]>([]);
  const [pendingCurrentFiles, setPendingCurrentFiles] = useState<File[]>([]);

  const [saving, setSaving] = useState(false);
  const [uploadingCategory, setUploadingCategory] = useState<'if' | 'current' | null>(null);
  const [deletingPhotoId, setDeletingPhotoId] = useState<string | null>(null);
  const [deletingPersonId, setDeletingPersonId] = useState<string | null>(null);

  const selectedPerson = useMemo(
    () => people.find((p) => p.id === selectedId) ?? null,
    [people, selectedId],
  );

  const loadPeople = async (preserveId?: string | null) => {
    setLoading(true);
    try {
      const list = await whoamiIfApi.listPeople();
      setPeople(list);
      const nextId =
        (preserveId && list.some((p) => p.id === preserveId) ? preserveId : null) ??
        list[0]?.id ??
        null;
      setSelectedId(nextId);
      if (!nextId) {
        setIsCreating(true);
        setForm(EMPTY_FORM);
      } else {
        const found = list.find((p) => p.id === nextId);
        if (found) setForm(toFormState(found));
        setIsCreating(false);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao carregar pessoas');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPeople();
  }, []);

  const filteredPeople = useMemo(() => {
    const q = search.trim().toLowerCase();
    return people.filter((p) => {
      if (studiedFilter === 'if' && !p.studiedAtIf) return false;
      if (studiedFilter === 'non_if' && p.studiedAtIf) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.nickname.toLowerCase().includes(q) ||
        p.course.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [people, search, studiedFilter]);

  const startCreate = () => {
    setIsCreating(true);
    setSelectedId(null);
    setForm(EMPTY_FORM);
    setPendingIfFiles([]);
    setPendingCurrentFiles([]);
  };

  const selectPerson = (person: WhoAmIIfPerson) => {
    setIsCreating(false);
    setSelectedId(person.id);
    setForm(toFormState(person));
    setPendingIfFiles([]);
    setPendingCurrentFiles([]);
  };

  const parseGradYear = (): number | null => {
    const raw = form.gradYear.trim();
    if (!raw) return null;
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 1900 || n > 2100) {
      throw new Error('Ano inválido (use entre 1900 e 2100)');
    }
    return n;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = form.name.trim();
    if (!name) {
      toast.error('O nome é obrigatório');
      return;
    }

    let gradYear: number | null;
    try {
      gradYear = parseGradYear();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Ano inválido');
      return;
    }

    setSaving(true);
    try {
      if (isCreating) {
        const fd = new FormData();
        fd.append('name', name);
        fd.append('nickname', form.nickname.trim());
        fd.append('course', form.course.trim());
        if (gradYear !== null) fd.append('gradYear', String(gradYear));
        fd.append('description', form.description.trim());
        fd.append('studiedAtIf', String(form.studiedAtIf));
        fd.append('isActive', String(form.isActive));
        for (const f of pendingIfFiles) fd.append('ifPhotos', f);
        for (const f of pendingCurrentFiles) fd.append('currentPhotos', f);

        const created = await whoamiIfApi.createPerson(fd);
        setPeople((prev) => [created, ...prev]);
        setIsCreating(false);
        setSelectedId(created.id);
        setForm(toFormState(created));
        setPendingIfFiles([]);
        setPendingCurrentFiles([]);
        toast.success('Pessoa cadastrada!');
      } else if (selectedPerson) {
        const updated = await whoamiIfApi.updatePerson(selectedPerson.id, {
          name,
          nickname: form.nickname.trim(),
          course: form.course.trim(),
          gradYear,
          description: form.description.trim(),
          studiedAtIf: form.studiedAtIf,
          isActive: form.isActive,
        });
        setPeople((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
        setForm(toFormState(updated));
        toast.success('Alterações salvas!');
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao salvar pessoa');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (person: WhoAmIIfPerson) => {
    try {
      const updated = await whoamiIfApi.updatePerson(person.id, { isActive: !person.isActive });
      setPeople((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      if (selectedId === updated.id) setForm(toFormState(updated));
      toast.success(updated.isActive ? 'Cadastro ativado' : 'Cadastro desativado');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao alterar status');
    }
  };

  const handleDeletePerson = async (person: WhoAmIIfPerson) => {
    if (deletingPersonId === person.id) return;
    if (!window.confirm(`Excluir "${person.name}" e todas as suas fotos? Esta ação não pode ser desfeita.`)) {
      return;
    }
    setDeletingPersonId(person.id);
    try {
      await whoamiIfApi.deletePerson(person.id);
      const remaining = people.filter((p) => p.id !== person.id);
      setPeople(remaining);
      if (selectedId === person.id) {
        if (remaining[0]) {
          selectPerson(remaining[0]);
        } else {
          startCreate();
        }
      }
      toast.success('Pessoa excluída');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao excluir pessoa');
    } finally {
      setDeletingPersonId(null);
    }
  };

  const handleUploadPhotos = async (category: 'if' | 'current', files: FileList | null) => {
    if (!files || files.length === 0) return;
    const list = Array.from(files);

    if (isCreating) {
      if (category === 'if') setPendingIfFiles((prev) => [...prev, ...list]);
      else setPendingCurrentFiles((prev) => [...prev, ...list]);
      return;
    }

    if (!selectedPerson) return;
    setUploadingCategory(category);
    try {
      const { photos } = await whoamiIfApi.addPhotos(selectedPerson.id, category, list);
      setPeople((prev) =>
        prev.map((p) => {
          if (p.id !== selectedPerson.id) return p;
          return category === 'if'
            ? { ...p, ifPhotos: [...p.ifPhotos, ...photos] }
            : { ...p, currentPhotos: [...p.currentPhotos, ...photos] };
        }),
      );
      toast.success(`${photos.length} foto(s) adicionada(s)!`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao enviar fotos');
    } finally {
      setUploadingCategory(null);
    }
  };

  const handleDeletePhoto = async (photo: WhoAmIIfPhoto) => {
    if (!selectedPerson || deletingPhotoId === photo.id) return;
    setDeletingPhotoId(photo.id);
    try {
      await whoamiIfApi.deletePhoto(selectedPerson.id, photo.id);
      setPeople((prev) =>
        prev.map((p) => {
          if (p.id !== selectedPerson.id) return p;
          return {
            ...p,
            ifPhotos: p.ifPhotos.filter((ph) => ph.id !== photo.id),
            currentPhotos: p.currentPhotos.filter((ph) => ph.id !== photo.id),
          };
        }),
      );
      toast.success('Foto removida');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao remover foto');
    } finally {
      setDeletingPhotoId(null);
    }
  };

  const renderPhotoSection = (
    title: string,
    subtitle: string,
    category: 'if' | 'current',
    existingPhotos: WhoAmIIfPhoto[],
    pendingFiles: File[],
    onRemovePending: (idx: number) => void,
  ) => {
    const isUploading = uploadingCategory === category;
    return (
      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Camera className="h-4 w-4 text-blue-400" />
              {title}
            </h3>
            <p className="text-xs text-slate-400">{subtitle}</p>
          </div>
          <label className="cursor-pointer inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-semibold text-white transition">
            {isUploading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Upload className="h-3.5 w-3.5" />
            )}
            {isUploading ? 'Enviando...' : 'Adicionar fotos'}
            <input
              type="file"
              accept="image/*"
              multiple
              disabled={isUploading}
              className="hidden"
              onChange={(e) => {
                handleUploadPhotos(category, e.target.files);
                e.target.value = '';
              }}
            />
          </label>
        </div>

        {isCreating ? (
          pendingFiles.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-800 rounded-lg">
              Nenhuma foto selecionada ainda.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {pendingFiles.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="relative group rounded-lg border border-slate-700 bg-slate-950 p-2 flex flex-col gap-1"
                >
                  <span className="text-[11px] text-slate-300 truncate">{file.name}</span>
                  <span className="text-[10px] text-slate-500">
                    {(file.size / 1024).toFixed(0)} KB
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemovePending(idx)}
                    className="absolute top-1.5 right-1.5 rounded-full bg-rose-600/90 p-1 text-white hover:bg-rose-500"
                    title="Remover da fila"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )
        ) : existingPhotos.length === 0 ? (
          <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-800 rounded-lg">
            Nenhuma foto cadastrada nesta categoria.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {existingPhotos.map((ph) => (
              <div
                key={ph.id}
                className="relative group rounded-lg overflow-hidden border border-slate-800 bg-slate-950 aspect-square"
              >
                <img
                  src={resolveAdminImageUrl(ph.url)}
                  alt={title}
                  className="w-full h-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => handleDeletePhoto(ph)}
                  disabled={deletingPhotoId === ph.id}
                  title="Excluir foto"
                  className="absolute top-1.5 right-1.5 rounded-lg bg-slate-950/80 border border-slate-700 p-1.5 text-rose-400 hover:bg-rose-600 hover:text-white transition opacity-90 sm:opacity-0 sm:group-hover:opacity-100"
                >
                  {deletingPhotoId === ph.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 lg:overflow-hidden">
      {/* Coluna Esquerda: Pessoas */}
      <aside className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900/30 flex flex-col min-h-0 lg:overflow-hidden">
        <div className="p-4 border-b border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4 text-emerald-400" />
                IF? (whoami-IF)
              </h2>
              <p className="text-xs text-slate-400">{people.length} pessoas cadastradas</p>
            </div>
            <button
              onClick={startCreate}
              className="flex items-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Nova Pessoa
            </button>
          </div>

          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nome, curso ou descrição..."
              className="w-full rounded-xl border border-slate-800 bg-slate-950 pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'if', label: 'Do IF' },
                { id: 'non_if', label: 'Não IF' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => setStudiedFilter(opt.id)}
                className={`rounded-lg py-1 text-[11px] font-semibold transition ${
                  studiedFilter === opt.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-900 text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[40vh] lg:max-h-none">
          {loading ? (
            <div className="flex items-center justify-center py-10 text-slate-400 text-sm gap-2">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando pessoas...
            </div>
          ) : filteredPeople.length === 0 ? (
            <p className="text-center py-10 text-xs text-slate-500">
              Nenhuma pessoa encontrada.
            </p>
          ) : (
            filteredPeople.map((p) => {
              const isSelected = !isCreating && selectedId === p.id;
              const thumb = p.currentPhotos[0]?.url || p.ifPhotos[0]?.url;
              return (
                <div
                  key={p.id}
                  onClick={() => selectPerson(p)}
                  className={`group cursor-pointer rounded-xl border p-3 transition ${
                    isSelected
                      ? 'border-blue-500 bg-blue-950/30'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {thumb ? (
                        <img
                          src={resolveAdminImageUrl(thumb)}
                          alt={p.name}
                          className="h-10 w-10 rounded-lg object-cover border border-slate-700 bg-slate-950 shrink-0"
                        />
                      ) : (
                        <div className="h-10 w-10 rounded-lg border border-slate-800 bg-slate-950 flex items-center justify-center text-slate-600 shrink-0">
                          <Camera className="h-4 w-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-sm text-white truncate">
                            {p.name}
                          </span>
                          {!p.isActive && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                              Inativo
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                          <span
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              p.studiedAtIf
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {p.studiedAtIf ? (
                              <>
                                <UserCheck className="h-2.5 w-2.5" />
                                Estudou no IF
                              </>
                            ) : (
                              <>
                                <UserX className="h-2.5 w-2.5" />
                                Não estudou no IF
                              </>
                            )}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            IF: {p.ifPhotos.length} • Atuais: {p.currentPhotos.length}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        onClick={() => handleToggleActive(p)}
                        title={p.isActive ? 'Desativar' : 'Ativar'}
                        className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                      >
                        {p.isActive ? (
                          <Eye className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-amber-400" />
                        )}
                      </button>
                      <button
                        onClick={() => handleDeletePerson(p)}
                        title="Excluir pessoa"
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>

      {/* Coluna Direita: Formulário e Fotos */}
      <main className="lg:col-span-8 xl:col-span-9 overflow-y-auto p-5 space-y-5">
        {!isCreating && !selectedPerson ? (
          <div className="h-full flex items-center justify-center text-slate-500 text-sm">
            Selecione uma pessoa ou clique em "Nova Pessoa" para começar.
          </div>
        ) : (
          <form onSubmit={handleSave} className="max-w-4xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  {isCreating ? 'Cadastrar Nova Pessoa' : selectedPerson?.name}
                </h2>
                <p className="text-xs text-slate-400">
                  {isCreating
                    ? 'Preencha os dados e anexe as fotos do IF e/ou atuais.'
                    : `ID: ${selectedPerson?.id}`}
                </p>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-60 px-4 py-2 text-xs font-semibold text-white transition"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {isCreating ? 'Cadastrar Pessoa' : 'Salvar Alterações'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nome completo *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Ex: Maria Silva"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Apelido
                </label>
                <input
                  type="text"
                  value={form.nickname}
                  onChange={(e) => setForm((f) => ({ ...f, nickname: e.target.value }))}
                  placeholder="Ex: Mari"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Curso
                </label>
                <input
                  type="text"
                  value={form.course}
                  onChange={(e) => setForm((f) => ({ ...f, course: e.target.value }))}
                  placeholder="Ex: Informática / Engenharia"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Ano
                </label>
                <input
                  type="number"
                  min={1900}
                  max={2100}
                  value={form.gradYear}
                  onChange={(e) => setForm((f) => ({ ...f, gradYear: e.target.value }))}
                  placeholder="2020"
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Descrição
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="Ex: Participava da atlética, sempre estava na biblioteca..."
                  className="w-full rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-blue-500 focus:outline-none resize-y"
                />
              </div>

              <div className="sm:col-span-2 flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.studiedAtIf}
                    onChange={(e) => setForm((f) => ({ ...f, studiedAtIf: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-emerald-500 focus:ring-emerald-500"
                  />
                  <span className="text-sm font-medium text-slate-200">
                    Estudou no IF
                  </span>
                </label>

                <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                    className="h-4 w-4 rounded border-slate-700 bg-slate-950 text-blue-500 focus:ring-blue-500"
                  />
                  <span className="text-sm font-medium text-slate-200">
                    Cadastro ativo no jogo
                  </span>
                </label>
              </div>
            </div>

            {renderPhotoSection(
              'Fotos do IF',
              'Fotos antigas da época do IF (múltiplas imagens permitidas)',
              'if',
              selectedPerson?.ifPhotos ?? [],
              pendingIfFiles,
              (idx) => setPendingIfFiles((prev) => prev.filter((_, i) => i !== idx)),
            )}

            {renderPhotoSection(
              'Fotos Atuais',
              'Fotos recentes da pessoa (múltiplas imagens permitidas)',
              'current',
              selectedPerson?.currentPhotos ?? [],
              pendingCurrentFiles,
              (idx) => setPendingCurrentFiles((prev) => prev.filter((_, i) => i !== idx)),
            )}
          </form>
        )}
      </main>
    </div>
  );
}
