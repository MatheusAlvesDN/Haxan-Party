import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { HTTPException } from 'hono/http-exception';
import type { AppEnv } from './types';
import { optionalAuth } from './auth/middleware';
import { content } from './routes/content';
import { auth } from './routes/auth';
import { me } from './routes/me';
import { themes } from './routes/themes';
import { history } from './routes/history';
import { ai } from './routes/ai';
import { rooms } from './routes/rooms';
import { translator } from './routes/translator';
import { friends } from './routes/friends';
import { invites } from './routes/invites';
import { admin } from './routes/admin';
import { images } from './routes/images';
import { football } from './routes/football';
import { whoamiIf } from './routes/whoamiIf';

export { RoomDO } from './rooms/RoomDO';

const app = new Hono<AppEnv>();

app.use(
  '/api/*',
  cors({
    origin: (origin, c) => {
      const allowed = (c.env.ALLOWED_ORIGINS || '').split(',').map((s: string) => s.trim());
      return allowed.includes(origin) || allowed.includes('*') ? origin : null;
    },
    allowHeaders: ['Content-Type', 'Authorization'],
    allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    maxAge: 86400,
  }),
);
app.use('/api/*', optionalAuth);

app.get('/api/health', (c) => c.json({ status: 'ok' }));

const v1 = new Hono<AppEnv>();
v1.route('/', content); // /games...
v1.route('/auth', auth);
v1.route('/me/themes', themes);
v1.route('/me', me);
v1.route('/', history); // /matches, /me/matches, /me/stats
v1.route('/ai', ai);
v1.route('/rooms', rooms);
v1.route('/translator', translator);
v1.route('/friends', friends);
v1.route('/invites', invites);
v1.route('/admin', admin);
v1.route('/images', images);
v1.route('/football', football);
v1.route('/whoami-if', whoamiIf);
app.route('/api/v1', v1);

app.notFound((c) => c.json({ detail: 'Não encontrado' }, 404));
app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ detail: err.message }, err.status);
  console.error(err);
  return c.json({ detail: 'Erro interno' }, 500);
});

export default app;
