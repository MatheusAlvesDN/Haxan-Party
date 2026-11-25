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
  'image/svg+xml': 'svg',
};
const ALLOWED_FOLDERS = new Set(['avatars', 'themes', 'cards', 'general']);

export async function uploadToR2(
  env: Env,
  file: File,
  rawFolder?: string | null,
): Promise<{ key: string; url: string; size: number; uploaded: string }> {
  if (!env.IMAGES) {
    fail(500, 'Bucket R2 IMAGES não configurado no servidor');
  }
  const ext = ALLOWED_MIME[file.type];
  if (!ext) {
    fail(400, 'Formato de imagem não suportado. Use JPG, PNG, WEBP, GIF ou SVG.');
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    fail(400, 'A imagem deve ter no máximo 5 MB.');
  }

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
  const buffer = await file.arrayBuffer();

  await env.IMAGES.put(key, buffer, {
    httpMetadata: {
      contentType: file.type,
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

export const images = new Hono<AppEnv>();

/** Upload de imagem autenticado para usuários (avatares, temas e cartas customizadas). */
images.post('/upload', requireAuth, async (c) => {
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
  headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  headers.set('ETag', obj.httpEtag);

  return new Response(obj.body, { headers });
});
