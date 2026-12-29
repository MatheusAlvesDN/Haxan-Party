import { useEffect, useRef, useState } from 'react';
import {
  Database,
  LogOut,
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Loader2,
  Gamepad2,
  GraduationCap,
  Image as ImageIcon,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  adminApi,
  clearAdminToken,
  getAdminToken,
  resolveAdminImageUrl,
  setOnUnauthorized,
  type AdminGame,
  type AdminTheme,
  type GameId,
} from './services/adminApi';
import { LoginScreen } from './components/LoginScreen';
import { ThemeModal } from './components/ThemeModal';
import { ItemsManager } from './components/ItemsManager';
import { MediaGalleryModal } from './components/MediaGalleryModal';
import { WhoAmIIfManager } from './components/WhoAmIIfManager';

const DEFAULT_GAMES: AdminGame[] = [
  { id: 'classic', name: 'ITO Clássico', description: null, icon: 'Sparkles', sort_order: 0, themes_count: 0 },
  { id: 'impostor', name: 'Impostor', description: null, icon: 'Ghost', sort_order: 1, themes_count: 0 },
  { id: 'whatdoyouknow', name: 'O Que Você Sabe?', description: null, icon: 'MessagesSquare', sort_order: 2, themes_count: 0 },
  { id: 'whoami', name: 'Quem Sou Eu?', description: null, icon: 'HelpCircle', sort_order: 3, themes_count: 0 },
  { id: 'translator', name: 'Telefone Sem Fio', description: null, icon: 'Languages', sort_order: 4, themes_count: 0 },
  { id: 'supertrunfo', name: 'Super Trunfo', description: null, icon: 'Layers', sort_order: 5, themes_count: 0 },
];

export function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(true);

  const [games, setGames] = useState<AdminGame[]>(DEFAULT_GAMES);
  const [selectedGameId, setSelectedGameId] = useState<GameId>('classic');
  const [isWhoAmIIfSelected, setIsWhoAmIIfSelected] = useState(false);
  const [themes, setThemes] = useState<AdminTheme[]>([]);
  const [loadingThemes, setLoadingThemes] = useState(false);
  const [selectedTheme, setSelectedTheme] = useState<AdminTheme | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTheme, setEditingTheme] = useState<AdminTheme | null>(null);
  const [mediaGalleryOpen, setMediaGalleryOpen] = useState(false);
  const themesReqId = useRef(0);
  const [deletingThemeId, setDeletingThemeId] = useState<string | null>(null);

  useEffect(() => {
    setOnUnauthorized(() => {
      setAuthenticated(false);
    });

    const token = getAdminToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }
    adminApi
      .verify()
      .then(() => setAuthenticated(true))
      .catch(() => clearAdminToken())
      .finally(() => setCheckingAuth(false));
  }, []);

  useEffect(() => {
    if (!authenticated) return;
    adminApi
      .getGames()
      .then((list) => {
        const merged = [...list];
        for (const def of DEFAULT_GAMES) {
          if (!merged.some((g) => g.id === def.id)) {
            merged.push(def);
          }
        }
        setGames(merged);
        if (merged.length > 0 && !merged.some((g) => g.id === selectedGameId)) {
          setSelectedGameId(merged[0].id);
        }
      })
      .catch((err) => toast.error(err instanceof Error ? err.message : 'Erro ao carregar jogos'));
  }, [authenticated]);

  const loadThemes = async (gameId: GameId, preserveId?: string) => {
    const reqId = ++themesReqId.current;
    setLoadingThemes(true);
    if (!preserveId) setSelectedTheme(null);
    try {
      const list = await adminApi.getThemes(gameId);
      if (reqId !== themesReqId.current) return;
      setThemes(list);
      const nextSelected =
        (preserveId ? list.find((t) => t.id === preserveId) : null) ?? list[0] ?? null;
      setSelectedTheme(nextSelected);
    } catch (err) {
      if (reqId !== themesReqId.current) return;
      toast.error(err instanceof Error ? err.message : 'Erro ao carregar temas');
    } finally {
      if (reqId === themesReqId.current) setLoadingThemes(false);
    }
  };

  useEffect(() => {
    if (!authenticated || isWhoAmIIfSelected) return;
    loadThemes(selectedGameId);
  }, [authenticated, selectedGameId, isWhoAmIIfSelected]);

  const handleToggleActive = async (theme: AdminTheme) => {
    try {
      const updated = await adminApi.updateTheme(theme.id, { isActive: !theme.is_active });
      setThemes((prev) =>
        prev.map((t) => (t.id === theme.id ? { ...t, is_active: updated.is_active } : t)),
      );
      if (selectedTheme?.id === theme.id) {
        setSelectedTheme((prev) => (prev ? { ...prev, is_active: updated.is_active } : null));
      }
      toast.success(updated.is_active ? 'Tema ativado' : 'Tema desativado');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao alterar status');
    }
  };

  const handleDeleteTheme = async (theme: AdminTheme) => {
    if (deletingThemeId === theme.id) return;
    if (
      !window.confirm(
        `Excluir o tema "${theme.name}" e TODAS as suas ${theme.items_count ?? 0} opções? Esta ação não pode ser desfeita.`,
      )
    ) {
      return;
    }
    setDeletingThemeId(theme.id);
    try {
      await adminApi.deleteTheme(theme.id);
      toast.success('Tema excluído');
      await loadThemes(selectedGameId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao excluir tema');
    } finally {
      setDeletingThemeId(null);
    }
  };

  const handleLogout = () => {
    clearAdminToken();
    setAuthenticated(false);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-400 gap-2">
        <Loader2 className="h-5 w-5 animate-spin" />
        Verificando sessão...
      </div>
    );
  }

  if (!authenticated) {
    return <LoginScreen onSuccess={() => setAuthenticated(true)} />;
  }

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col bg-slate-950 text-slate-100">
      {/* Top Bar */}
      <header className="border-b border-slate-800 bg-slate-900/80 px-5 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold text-white leading-tight">Haxan Party Admin</h1>
            <p className="text-xs text-slate-400">Gerenciador de banco de dados dos jogos</p>
          </div>
        </div>

        {/* Seletor de Jogos */}
        <nav className="flex flex-wrap items-center gap-1.5">
          {games.map((g) => {
            const active = !isWhoAmIIfSelected && g.id === selectedGameId;
            return (
              <button
                key={g.id}
                onClick={() => {
                  setIsWhoAmIIfSelected(false);
                  setSelectedGameId(g.id);
                }}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow'
                    : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Gamepad2 className="h-3.5 w-3.5" />
                {g.name}
              </button>
            );
          })}
          <button
            onClick={() => setIsWhoAmIIfSelected(true)}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              isWhoAmIIfSelected
                ? 'bg-emerald-600 text-white shadow'
                : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <GraduationCap className="h-3.5 w-3.5" />
            IF?
          </button>
        </nav>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setMediaGalleryOpen(true)}
            className="flex items-center gap-1.5 rounded-xl bg-amber-500/15 border border-amber-500/30 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/25"
          >
            <ImageIcon className="h-3.5 w-3.5" />
            Galeria R2
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 rounded-xl border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sair
          </button>
        </div>
      </header>

      {/* Conteúdo Principal */}
      {isWhoAmIIfSelected ? (
        <WhoAmIIfManager />
      ) : (
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 lg:overflow-hidden">
        {/* Coluna Esquerda: Temas */}
        <aside className="lg:col-span-4 xl:col-span-3 border-b lg:border-b-0 lg:border-r border-slate-800 bg-slate-900/30 flex flex-col min-h-0 lg:overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-white">Temas Oficiais</h2>
              <p className="text-xs text-slate-400">{themes.length} temas neste jogo</p>
            </div>
            <button
              onClick={() => {
                setEditingTheme(null);
                setModalOpen(true);
              }}
              className="flex items-center gap-1 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Novo Tema
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2 max-h-[40vh] lg:max-h-none">
            {loadingThemes ? (
              <div className="flex items-center justify-center py-10 text-slate-400 text-sm gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Carregando temas...
              </div>
            ) : themes.length === 0 ? (
              <p className="text-center py-10 text-xs text-slate-500">
                Nenhum tema oficial encontrado.
              </p>
            ) : (
              themes.map((t) => {
                const isSelected = selectedTheme?.id === t.id;
                return (
                  <div
                    key={t.id}
                    onClick={() => setSelectedTheme(t)}
                    className={`group cursor-pointer rounded-xl border p-3 transition ${
                      isSelected
                        ? 'border-blue-500 bg-blue-950/30'
                        : 'border-slate-800 bg-slate-900/60 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {t.image_url && (
                          <img
                            src={resolveAdminImageUrl(t.image_url)}
                            alt={t.name}
                            className="h-9 w-12 rounded-lg object-cover border border-slate-700 bg-slate-950 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-white truncate">
                              {t.name}
                            </span>
                            {!t.is_active && (
                              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                                Inativo
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {t.items_count ?? 0} {t.game_id === 'supertrunfo' ? 'cartas' : 'opções'}
                          </p>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => handleToggleActive(t)}
                          title={t.is_active ? 'Desativar' : 'Ativar'}
                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                        >
                          {t.is_active ? (
                            <Eye className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <EyeOff className="h-3.5 w-3.5 text-amber-400" />
                          )}
                        </button>
                        <button
                          onClick={() => {
                            setEditingTheme(t);
                            setModalOpen(true);
                          }}
                          title="Editar tema"
                          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteTheme(t)}
                          title="Excluir tema"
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

        {/* Coluna Direita: Opções do Tema */}
        <main className="lg:col-span-8 xl:col-span-9 flex flex-col min-h-[60vh] lg:min-h-0 lg:overflow-hidden">
          {selectedTheme ? (
            <ItemsManager
              key={selectedTheme.id}
              theme={selectedTheme}
              onCountChange={(themeId, count) => {
                setThemes((prev) =>
                  prev.map((t) => (t.id === themeId ? { ...t, items_count: count } : t)),
                );
              }}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
              Selecione ou crie um tema para gerenciar suas opções.
            </div>
          )}
        </main>
      </div>
      )}

      {modalOpen && (
        <ThemeModal
          gameId={selectedGameId}
          theme={editingTheme}
          onClose={() => setModalOpen(false)}
          onSaved={async (saved) => {
            setModalOpen(false);
            await loadThemes(selectedGameId, saved.id);
          }}
        />
      )}

      {mediaGalleryOpen && (
        <MediaGalleryModal onClose={() => setMediaGalleryOpen(false)} />
      )}
    </div>
  );
}

export default App;

