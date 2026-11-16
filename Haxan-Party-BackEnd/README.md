# ito-backend

Backend único do **ito-web** e do **ito-app** (Party Games): Cloudflare Worker (Hono) + **D1** + **Durable Objects**.

**Toda a lógica dos jogos roda aqui.** Os frontends só exibem a visão que o servidor envia e mandam as
intenções do usuário (ações). Isso vale para o modo online e também para o modo local (passa-o-celular).

```
Frontend: tela = f(visão)  ──ACTION {type,…}──▶  RoomDO: valida quem/quando → motor do jogo (puro)
                           ◀──STATE {visão}────  visão filtrada por jogador (segredos nunca saem)
```

- `src/games/` — motores puros e testáveis: `classic` (ITO), `impostor`, `whoami`, `whatdoyouknow`.
  Sorteios (crypto), regras, pontuação, cronômetros e o que cada jogador pode ver ficam aqui.
- `src/games/protocol.ts` — **contrato** com os frontends (ações e visões). Depois de alterar, rode
  `npm run sync-protocol` para copiar para `ito-web` e `ito-app`.
- `src/rooms/RoomDO.ts` — sessão de jogo (sala online ou local); grava partidas no histórico automaticamente.
- `src/translator/` — Telefone Sem Fio (cadeia de traduções, filtros e fidelidade) com streaming NDJSON.

- **Conteúdo dos jogos**: jogos, temas, perguntas, cenários do Impostor e personalidades do Quem Sou Eu
- **Contas**: convidado, email+senha (PBKDF2) e Google (ID token), com JWT de acesso de 15 min e refresh token rotativo de 30 dias
- **Dados do usuário**: perfil/avatar, configurações, jogadores salvos, temas customizados, histórico e estatísticas
- **IA**: geração de temas com Gemini no servidor (cota diária por usuário)
- **Salas**: WebSocket em Durable Objects (`RoomDO`) — online (cada aparelho é um jogador; se o líder sair outro é promovido) ou local (um aparelho controla todos).

## Desenvolvimento

```bash
npm install
cp .dev.vars.example .dev.vars     # JWT_SECRET e GEMINI_API_KEY
npm run db:migrate:local
npm run db:seed:local              # conteúdo oficial (scripts/seed_data.json)
npm run dev                        # http://localhost:8787
npm test                           # testes (Vitest dentro do runtime dos Workers)
```

O ito-web em dev (`npm run dev`) faz proxy de `/api` (HTTP e WebSocket) para `localhost:8787`.

### Atualizar o conteúdo oficial

A fonte do conteúdo oficial é `scripts/seed_data.json` (temas, perguntas, cenários, personalidades).
Edite o arquivo e rode:

```bash
npm run db:seed:local              # ou db:seed:remote
```

O seed apaga e recria **somente** o conteúdo oficial (`owner_id IS NULL`). Os temas dos usuários são preservados.

## Deploy

```bash
npx wrangler d1 create ito-db                  # copie o database_id para o wrangler.toml
npm run db:migrate:remote
npm run db:seed:remote
npx wrangler secret put JWT_SECRET             # string aleatória longa
npx wrangler secret put GEMINI_API_KEY
npm run deploy
```

Ajuste no `wrangler.toml` → `[vars]`:

- `ALLOWED_ORIGINS`: origens do site, mais `https://localhost` e `capacitor://localhost` para o app
- `GOOGLE_CLIENT_IDS`: Client ID OAuth **Web** (o mesmo usado em `VITE_GOOGLE_CLIENT_ID` nos dois frontends)

Frontends:

- **ito-web**: publique no Cloudflare Pages e roteie `seu-dominio/api/*` para este Worker. Assim tudo fica na mesma origem e não há CORS. Outra opção é definir `VITE_API_URL`.
- **ito-app**: `VITE_API_URL=https://ito-backend.<conta>.workers.dev` no `.env` (ou nas Variables do GitHub Actions).
- **Google no Android**: crie também um Client ID do tipo *Android* com o SHA-1 do keystore. O app usa o Client ID *Web* como `serverClientId`.

## API (`/api/v1`)

| Rota | Auth | Descrição |
|---|---|---|
| `GET /games`, `/games/:id`, `/games/:id/themes`, `/games/:id/themes/:themeId/content?random_count=N` | opcional | Conteúdo. Com login, também inclui os temas do usuário. |
| `POST /auth/guest`, `/auth/register`, `/auth/login`, `/auth/google`, `/auth/refresh`, `/auth/logout` | – | Com um token de convidado no header: `register`/`google` convertem o convidado e `login` mescla os dados dele na conta. |
| `GET/PATCH/DELETE /me`, `GET/PUT /me/settings`, `GET/POST /me/players`, `DELETE /me/players/:name` | sim | Perfil, configurações e jogadores salvos |
| `GET/POST /me/themes`, `GET/PUT/DELETE /me/themes/:id` | sim | Temas customizados (com conteúdo) |
| `GET /me/matches`, `GET /me/stats` | sim | Histórico e estatísticas (as partidas são gravadas pelo servidor) |
| `POST /ai/generate` `{kind, prompt}` | sim | Gera um tema com Gemini |
| `POST /rooms` `{kind:'online'}` ou `{kind:'local', mode, players}`, `GET /rooms/:code`, `GET /rooms/:code/ws?token=&cid=` | sim / – / token | Salas |
| `GET /translator/catalog`, `GET /translator/random-chain`, `POST /translator/run` | – / – / sim | Telefone Sem Fio (resposta em NDJSON) |

Mensagens do WebSocket (tipos em `src/games/protocol.ts`):

- **Cliente → servidor**: `JOIN`, `ACTION {seq, action}`, `REACTION`, `UPDATE_AVATAR`, `LEAVE`, `PING`
  - ações de sala: `SET_MODE`, `OPEN_SETUP`, `BACK_TO_LOBBY`, `START_GAME {themeIds, config}`, `END_GAME`
  - ações de jogo: `{type:'GAME', action}` (ex.: `DEAL`, `REORDER`, `CHECK_ORDER`, `RESOLVE`, `TOGGLE_GUESS`...)
- **Servidor → cliente**: `STATE {room}` (visão personalizada), `REJECTED {seq, reason}`, `REACTION`, `ERROR`, `PONG`
