import { Hono } from 'hono';
import type { AppEnv, Env } from '../types';
import { fail } from '../lib/http';
import { requireAuth } from '../auth/middleware';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
export const ALLOWED_FOLDERS = new Set(['avatars', 'themes', 'cards', 'general', 'whoami-if']);

function detectImageMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x47 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x38
  ) {
    return 'image/gif';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export async function uploadToR2(
  env: Env,
  file: File,
  rawFolder?: string | null,
): Promise<{ key: string; url: string; size: number; uploaded: string }> {
  if (!env.IMAGES) {
    fail(500, 'Bucket R2 IMAGES não configurado no servidor');
  }
  if (!ALLOWED_MIME[file.type]) {
    fail(400, 'Formato de imagem não suportado. Use JPG, PNG, WEBP ou GIF.');
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    fail(400, 'A imagem deve ter no máximo 5 MB.');
  }

  const buffer = await file.arrayBuffer();
  const detectedMime = detectImageMime(new Uint8Array(buffer));
  if (!detectedMime || !ALLOWED_MIME[detectedMime]) {
    fail(400, 'Arquivo inválido: conteúdo não corresponde a uma imagem JPG, PNG, WEBP ou GIF.');
  }
  const ext = ALLOWED_MIME[detectedMime];

  const folder = rawFolder && ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : 'general';
  const safeName = (file.name || 'image')
    .replace(/\.[^.]+$/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32) || 'img';

  const key = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}-${safeName}.${ext}`;

  await env.IMAGES.put(key, buffer, {
    httpMetadata: {
      contentType: detectedMime,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  return {
    key,
    url: `/api/v1/images/${key}`,
    size: file.size,
    uploaded: new Date().toISOString(),
  };
}

const R2_URL_PREFIX = '/api/v1/images/';

export async function deleteR2ByUrls(env: Env, urls: (string | null | undefined)[]): Promise<void> {
  if (!env.IMAGES) return;
  const keys = new Set<string>();
  for (const url of urls) {
    if (!url || !url.startsWith(R2_URL_PREFIX)) continue;
    const key = url.slice(R2_URL_PREFIX.length);
    const [folder, ...rest] = key.split('/');
    if (ALLOWED_FOLDERS.has(folder) && rest.length === 1 && rest[0] && !rest[0].includes('..')) {
      keys.add(key);
    }
  }
  if (keys.size === 0) return;
  await Promise.allSettled([...keys].map((k) => env.IMAGES!.delete(k)));
}

export const images = new Hono<AppEnv>();

/** Upload de imagem autenticado para usuários (avatares, temas e cartas customizadas). */
images.post('/upload', requireAuth, async (c) => {
  if (c.get('user').isGuest) {
    fail(403, 'Crie uma conta para enviar imagens');
  }
  const form = await c.req.formData().catch(() => null);
  if (!form) fail(400, 'Envie um formulário multipart/form-data');

  const file = form.get('file');
  const folder = form.get('folder');
  if (!(file instanceof File)) {
    fail(400, 'Arquivo de imagem ausente (campo "file")');
  }

  const uploaded = await uploadToR2(c.env, file, typeof folder === 'string' ? folder : 'avatars');
  return c.json(uploaded, 201);
});

/** Entrega pública da imagem armazenada no R2 com cache longo. */
images.get('/:folder/:filename', async (c) => {
  if (!c.env.IMAGES) fail(500, 'Bucket R2 não configurado');
  const folder = c.req.param('folder');
  const filename = c.req.param('filename');
  if (!ALLOWED_FOLDERS.has(folder) || !filename || filename.includes('..') || filename.includes('/')) {
    return c.json({ detail: 'Imagem não encontrada' }, 404);
  }
  const key = `${folder}/${filename}`;

  const obj = await c.env.IMAGES.get(key);
  if (!obj) {
    return c.json({ detail: 'Imagem não encontrada' }, 404);
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  if (!headers.get('Content-Type')) {
    headers.set('Content-Type', 'application/octet-stream');
  }
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Content-Security-Policy', "default-src 'none'; sandbox");
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', obj.httpEtag);

  return new Response(obj.body, { headers });
});
