import { useEffect, useRef, useState } from 'react';
import {
  X,
  Upload,
  Trash2,
  Copy,
  Check,
  Loader2,
  Image as ImageIcon,
  FolderOpen,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  adminApi,
  resolveAdminImageUrl,
  type R2ImageItem,
} from '../services/adminApi';

interface MediaGalleryModalProps {
  onClose: () => void;
  onSelectImage?: (url: string) => void;
  defaultFolder?: 'all' | 'cards' | 'themes' | 'avatars' | 'general';
}

const FOLDERS: { id: 'all' | 'cards' | 'themes' | 'avatars' | 'general'; label: string }[] = [
  { id: 'all', label: 'Todas as Pastas' },
  { id: 'cards', label: 'Cartas (Super Trunfo)' },
  { id: 'themes', label: 'Capas de Temas' },
  { id: 'avatars', label: 'Avatares' },
  { id: 'general', label: 'Geral' },
];

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function MediaGalleryModal({
  onClose,
  onSelectImage,
  defaultFolder = 'all',
}: MediaGalleryModalProps) {
  const [folder, setFolder] = useState<'all' | 'cards' | 'themes' | 'avatars' | 'general'>(defaultFolder);
  const [uploadTargetFolder, setUploadTargetFolder] = useState<'cards' | 'themes' | 'avatars' | 'general'>(
    defaultFolder === 'all' ? 'general' : defaultFolder,
  );
  const [items, setItems] = useState<R2ImageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const loadReqId = useRef(0);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const loadImages = async (selectedFolder = folder) => {
    const reqId = ++loadReqId.current;
    setLoading(true);
    try {
      const prefix = selectedFolder === 'all' ? undefined : `${selectedFolder}/`;
      const res = await adminApi.listImages(prefix);
      if (reqId !== loadReqId.current) return;
      setItems(res.items);
    } catch (err) {
      if (reqId !== loadReqId.current) return;
      toast.error(err instanceof Error ? err.message : 'Erro ao listar imagens do R2');
    } finally {
      if (reqId === loadReqId.current) setLoading(false);
    }
  };

  useEffect(() => {
    loadImages(folder);
  }, [folder]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    let successCount = 0;
    try {
      for (const file of Array.from(files)) {
        const uploaded = await adminApi.uploadImage(file, uploadTargetFolder);
        setItems((prev) => [uploaded, ...prev]);
        successCount++;
      }
      toast.success(
        successCount > 1
          ? `${successCount} imagens enviadas para o R2!`
          : 'Imagem enviada para o R2!',
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao enviar imagem');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCopy = async (item: R2ImageItem) => {
    const fullUrl = resolveAdminImageUrl(item.url);
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopiedKey(item.key);
      toast.success('URL da imagem copiada!');
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      toast.error('Não foi possível copiar a URL');
    }
  };

  const handleDelete = async (item: R2ImageItem) => {
    if (!window.confirm(`Excluir a imagem "${item.key}" do bucket R2?`)) return;
    try {
      await adminApi.deleteImage(item.key);
      setItems((prev) => prev.filter((i) => i.key !== item.key));
      toast.success('Imagem removida do bucket R2');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Erro ao excluir imagem');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="border-b border-slate-800 px-6 py-4 flex flex-wrap items-center justify-between gap-3 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <ImageIcon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">
                Bucket R2 — haxan-party-images
              </h2>
              <p className="text-xs text-slate-400">
                Gerencie todas as imagens de cartas, temas e avatares armazenadas no Cloudflare R2
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => loadImages(folder)}
              className="p-2 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white"
              title="Atualizar lista"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Barra de Filtro + Upload */}
        <div className="border-b border-slate-800 p-4 bg-slate-900/80 flex flex-wrap items-center justify-between gap-3">
          {/* Filtro de Pastas */}
          <div className="flex flex-wrap items-center gap-1.5">
            {FOLDERS.map((f) => {
              const active = folder === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    setFolder(f.id);
                    if (f.id !== 'all') setUploadTargetFolder(f.id);
                  }}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  {f.label}
                </button>
              );
            })}
          </div>

          {/* Controle de Upload */}
          <div className="flex items-center gap-2">
            <select
              value={uploadTargetFolder}
              onChange={(e) =>
                setUploadTargetFolder(
                  e.target.value as 'cards' | 'themes' | 'avatars' | 'general',
                )
              }
              className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-200 focus:border-blue-500 focus:outline-none"
            >
              <option value="cards">Pasta: cards/</option>
              <option value="themes">Pasta: themes/</option>
              <option value="avatars">Pasta: avatars/</option>
              <option value="general">Pasta: general/</option>
            </select>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 px-3.5 py-1.5 text-xs font-semibold text-white"
            >
              {uploading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              Subir Imagem no R2
            </button>
          </div>
        </div>

        {/* Grade de Imagens */}
        <div className="flex-1 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-slate-400 gap-2 text-sm">
              <Loader2 className="h-5 w-5 animate-spin" />
              Carregando objetos do bucket R2...
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-20 space-y-2">
              <ImageIcon className="h-10 w-10 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-400 font-medium">
                Nenhuma imagem encontrada nesta pasta do bucket.
              </p>
              <p className="text-xs text-slate-500">
                Clique em &quot;Subir Imagem no R2&quot; acima para enviar arquivos JPG, PNG, WEBP, GIF ou SVG.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
              {items.map((item) => {
                const imgSrc = resolveAdminImageUrl(item.url);
                return (
                  <div
                    key={item.key}
                    className="group rounded-xl border border-slate-800 bg-slate-950/80 overflow-hidden flex flex-col justify-between hover:border-slate-700 transition"
                  >
                    <div className="relative aspect-square bg-slate-900 flex items-center justify-center overflow-hidden">
                      <img
                        src={imgSrc}
                        alt={item.key}
                        loading="lazy"
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                      />
                    </div>

                    <div className="p-2.5 space-y-2">
                      <div>
                        <p
                          className="text-xs font-mono text-slate-200 truncate"
                          title={item.key}
                        >
                          {item.key}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatSize(item.size)} •{' '}
                          {new Date(item.uploaded).toLocaleDateString('pt-BR')}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {onSelectImage && (
                          <button
                            type="button"
                            onClick={() => {
                              onSelectImage(item.url);
                              onClose();
                            }}
                            className="flex-1 rounded-lg bg-blue-600 hover:bg-blue-500 py-1 px-2 text-xs font-semibold text-white"
                          >
                            Usar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(item)}
                          title="Copiar URL"
                          className="flex-1 flex items-center justify-center gap-1 rounded-lg border border-slate-700 bg-slate-900 hover:bg-slate-800 py-1 px-2 text-xs text-slate-300"
                        >
                          {copiedKey === item.key ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          {!onSelectImage && <span>URL</span>}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          title="Excluir do R2"
                          className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
