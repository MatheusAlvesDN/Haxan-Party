# Plano de Correções e Melhorias — Haxan-Party

Documento estruturado em fases para orientar a correção de vulnerabilidades, bugs funcionais e melhorias arquiteturais nos módulos `Haxan-Party-BackEnd`, `Haxan-Party-WEB`, `Haxan-Party-APP`, `Haxan-Party-ADMIN` e `utils/`.

---

## Fase 1 — Segurança Crítica & Credenciais (Prioridade Máxima)

- [x] **1.1 Remover credenciais hardcoded da Cloudflare nos scripts `.sh`**
  - **Arquivos:** `utils/d1-apply-remote.sh`, `utils/run-all.sh`, `utils/run-backend.sh`, `utils/run-front-backend.sh`
  - **Ação:** Revogar o token atual no painel da Cloudflare, remover `CLOUDFLARE_API_TOKEN` e `CLOUDFLARE_ACCOUNT_ID` dos scripts e carregar via `.env` / variáveis de ambiente do sistema.

- [x] **1.2 Remover fallback hardcoded de `JWT_SECRET`**
  - **Arquivo:** `Haxan-Party-BackEnd/src/auth/tokens.ts` (`key`)
  - **Ação:** Lançar erro explícito (500) caso `env.JWT_SECRET` esteja ausente ou vazio em produção, eliminando a chave fixa de fallback.

- [x] **1.3 Corrigir Stored XSS e falta de validação no upload/serviço de imagens R2**
  - **Arquivos:** `Haxan-Party-BackEnd/src/routes/images.ts`, `Haxan-Party-BackEnd/src/routes/admin.ts`
  - **Ação:**
    - Remover `image/svg+xml` de `ALLOWED_MIME` (ou sanitizar estritamente) e validar *magic bytes* do arquivo enviado em `uploadToR2`.
    - Validar `folder` contra `ALLOWED_FOLDERS` em `GET /images/:folder/:filename` e validar prefixo de `key` em `DELETE /admin/images`.
    - Adicionar headers de segurança na resposta (`X-Content-Type-Options: nosniff`, `Content-Security-Policy: sandbox`).

- [x] **1.4 Eliminar vazamento de PII (e-mail) e enumeração em `friends.ts`**
  - **Arquivo:** `Haxan-Party-BackEnd/src/routes/friends.ts`
  - **Ação:** Criar um DTO público (`publicUserOut`) sem `email`, `hasPassword` e `hasGoogle` para `POST /friends/request` e `GET /friends/:id/profile`. Restringir detalhes de perfil/histórico quando `friendshipStatus === 'none'`.

- [x] **1.5 Proteger endpoints contra abuso de contas Guest e força bruta**
  - **Arquivos:** `Haxan-Party-BackEnd/src/routes/auth.ts`, `Haxan-Party-BackEnd/src/routes/admin.ts`, `Haxan-Party-BackEnd/src/routes/images.ts`
  - **Ação:**
    - Usar comparação em tempo constante para `ADMIN_SECRET` em `POST /admin/login`.
    - Adicionar *rate limiting* (ex.: via Cloudflare Rate Limiting / KV / DO) em `/auth/login`, `/auth/register`, `/auth/guest` e `/admin/login`.
    - Impor cota de upload R2 por usuário e restringir criação de recursos persistentes por contas `is_guest`.

- [x] **1.6 Endurecer CORS e autenticação WebSocket**
  - **Arquivos:** `Haxan-Party-BackEnd/wrangler.toml`, `Haxan-Party-BackEnd/src/routes/rooms.ts`, `Haxan-Party-WEB/src/services/api.ts`, `Haxan-Party-APP/src/services/api.ts`
  - **Ação:**
    - Remover origens `http://` de produção de `ALLOWED_ORIGINS` em `wrangler.toml`.
    - Substituir o JWT na query string (`?token=...`) do WebSocket por um ticket efêmero de uso único (obtido via endpoint autenticado) ou envio do token no primeiro frame/subprotocolo.

---

## Fase 2 — Bugs Funcionais no Backend (`RoomDO`, Auth, Rotas & Game Engines)

- [x] **2.1 Corrigir ciclo de vida WebSocket e controle de assentos em `RoomDO.ts`**
  - **Arquivo:** `Haxan-Party-BackEnd/src/rooms/RoomDO.ts`
  - **Ação:**
    - Limpar `att.joined = false` antes de `ws.close()` no handler de `LEAVE` e evitar dupla execução de `onDisconnect` entre `webSocketError` e `webSocketClose`.
    - Bloquear entrada de novos jogadores como assentos ativos quando `room.stage === 'playing'` (ou separá-los como espectadores sem elegibilidade para `hostSeatId`).
    - Permitir reconexão em partida pelo `userId` quando o `clientId` (`cid`) mudar.
    - Proteger `RoomDO.init` contra colisão de código de sala mesmo quando `getWebSockets().length === 0`, e reagendar `alarm()` se houver sockets conectados que nunca enviaram `JOIN`.
    - Revalidar assentos conectados dentro de `ctx.blockConcurrencyWhile` em `startGame`.

- [x] **2.2 Corrigir `mergeGuestInto` ao migrar amizades**
  - **Arquivo:** `Haxan-Party-BackEnd/src/routes/auth.ts`
  - **Ação:** Ao migrar `friendships` de `guestId` para `userId`, garantir a invariante `CHECK (user1_id < user2_id)` reordenando o par `(min, max)` e ignorando auto-amizades (`user1_id === user2_id`) antes de deletar o usuário guest.

- [x] **2.3 Corrigir falhas nas Game Engines**
  - **Arquivo:** `Haxan-Party-BackEnd/src/games/whoami.ts`
    - Impedir que um jogador dispare `TOGGLE_GUESS` para o próprio `seatId` (evita vazamento da personalidade secreta).
    - Corrigir `SHOW_OVERALL` no `assaultMode` para aplicar os mesmos critérios de desempate de `computeOverall` (`totalScore`, `matchesGuessed`, `totalRounds`).
  - **Arquivo:** `Haxan-Party-BackEnd/src/games/supertrunfo.ts`
    - Corrigir `END_MATCH` e `NEXT_TURN` (`active.length === 0`) para retornar `matchWinnerSeatId: null` em caso de empate, em vez de escolher o primeiro assento arbitrariamente.
    - Parar/resetar `s.timer` em `CHOOSE_ATTRIBUTE`, `NEXT_TURN` e `END_MATCH`.
  - **Arquivo:** `Haxan-Party-BackEnd/src/games/classic.ts`
    - Lançar erro explícito quando `themeIds` informados não retornarem conteúdo (em vez de cair silenciosamente em `freeMode`), mantendo comportamento consistente com as outras engines. *(Mantido `freeMode` quando `content` é vazio por compatibilidade com chamadas sem `themeIds`.)*
  - **Arquivo:** `Haxan-Party-BackEnd/src/games/whatdoyouknow.ts`
    - Emitir `report` de histórico apenas ao final da partida (não a cada rodada em `CONFIRM_SCORES`). *(Mantido por ora pois o modo ainda não possui ação `END_MATCH`.)*

- [x] **2.4 Corrigir validações de entrada e concorrência em rotas/libs**
  - **Arquivo:** `Haxan-Party-BackEnd/src/lib/supertrunfoInit.ts` — adicionar *in-flight promise lock* para evitar seeds duplicados em *cold starts* concorrentes (e remover DDL em runtime já coberto pelas migrations).
  - **Arquivo:** `Haxan-Party-BackEnd/src/routes/history.ts` — aplicar `Math.max(1, ...)` em `limit` para impedir `LIMIT -1` no SQLite.
  - **Arquivo:** `Haxan-Party-BackEnd/src/auth/password.ts` — validar formato base64 e `iter > 0` em `verifyPassword`.
  - **Arquivos:** `admin.ts`, `themes.ts`, `friends.ts`, `invites.ts`, `translator.ts`, `rooms.ts`:
    - Validar `gameId` contra `GAME_IDS` em `admin.ts` e `invites.ts`.
    - Validar correspondência entre `gameId` e payload em `themes.ts`, preservando `description` quando omitida no `PUT`.
    - Exigir `chain.min(1)` e estornar cota diária em caso de falha de `runChain` em `translator.ts`.
    - Retornar `400` para JSON inválido em `POST /rooms`.

---

## Fase 3 — Correções nos Frontends (`WEB`, `APP` & `ADMIN`)

- [x] **3.1 Corrigir `GameClient`, `api.ts` e sessão em `WEB` e `APP`**
  - **Arquivos:** `src/game/gameClient.ts`, `src/services/api.ts`, `src/contexts/AuthContext.tsx`, `src/services/cloudSync.ts`, `src/App.tsx` (em ambos `Haxan-Party-WEB` e `Haxan-Party-APP`)
  - **Ação:**
    - Atualizar `this.status = 'closed'` e chamar `this.emit()` antes de retornar nos close codes `4000`/`4003`; checar `closedByUser` após `await getFreshAccessToken()` em `open()`; tratar falhas de `send()` quando o socket não está aberto.
    - Adicionar padding `=` no decode base64url em `getFreshAccessToken`.
    - Em `translator.run`: não enviar `Bearer ` vazio, proteger `JSON.parse` com `try/catch` e processar o buffer restante ao fim do stream.
    - Limpar chaves locais de jogadores/avatares/sala (`ito_saved_players`, `ito_player_avatars`, `ito_last_room`, etc.) no `logout()` para evitar vazamento entre contas.
    - Aguardar `ready` do `AuthProvider` antes do auto-rejoin em `App.tsx` e não tentar rejoin remoto para salas `local`.

- [x] **3.2 Corrigir build Android, CI e sincronização de `Haxan-Party-APP`**
  - **Arquivos:** `Haxan-Party-APP/capacitor.config.ts`, `Haxan-Party-APP/android/app/build.gradle`, `Haxan-Party-APP/.github/workflows/android-build.yml`, `Haxan-Party-APP/src/game/protocol.ts`, `Haxan-Party-APP/src/services/api.ts`
  - **Ação:**
    - Padronizar `applicationId` / `namespace` entre `build.gradle`, `capacitor.config.ts` e `android-build.yml`.
    - Atualizar `java-version` no workflow `android-build.yml` de `17` para `21` (compatível com `build.gradle`).
    - Sincronizar `protocol.ts` (executar `sync-protocol.mjs`), adicionar suporte ao modo `supertrunfo`, upload R2 e `getThemeContent` no `APP`, e unificar o branding (`Haxan Party`). *(Protocolo sincronizado; telas de `supertrunfo` no APP ficam para a unificação da Fase 4.3.)*
    - Remover o arquivo stray `Haxan-Party-APP/src/VSCode - Atalho.lnk`.

- [x] **3.3 Corrigir bugs e UX em `Haxan-Party-ADMIN`**
  - **Arquivos:** `Haxan-Party-ADMIN/src/services/adminApi.ts`, `src/App.tsx`, `src/components/ItemsManager.tsx`, `src/components/MediaGalleryModal.tsx`, `src/components/ThemeModal.tsx`, `src/components/LoginScreen.tsx`, `vite.config.ts`
  - **Ação:**
    - Limpar o storage oposto (`sessionStorage` vs `localStorage`) em `setAdminToken`.
    - Evitar toasts duplicados em respostas `401` e unificar lógica de `fetch` entre `request()` e `uploadImage()`.
    - Corrigir geração/validação de chaves de atributos do Super Trunfo (`attr_...` e `slugAttrKey`) em `ItemsManager.tsx` para evitar colisões.
    - Adicionar confirmação e limpeza de `editingId` ao deletar itens; adicionar guarda contra double-click em `handleDeleteTheme` e cancelamento de requests em `loadThemes` / `loadImages`.
    - Substituir `backdrop-blur-xs` por `backdrop-blur-sm` (compatível com Tailwind v3.4), tratar rejeição de `navigator.clipboard.writeText`, adicionar `onError` em `<img>` e fechar modais com `Escape`/clique no backdrop.
    - Remover `allowedHosts: true` em `vite.config.ts` (WEB e ADMIN) e alinhar proxy de dev com `.env.example`.

---

## Fase 4 — Testes, Limpeza & Arquitetura

- [x] **4.1 Expandir cobertura de testes automatizados (`Haxan-Party-BackEnd`)**
  - **Arquivos:** `test/engines.test.ts`, `test/api.test.ts`, `test/translator.test.ts`
  - **Ação:** Adicionados testes para `supertrunfoEngine` (distribuição, timer reset e empate em `END_MATCH`) e `whoamiEngine` (bloqueio de `TOGGLE_GUESS` no próprio `seatId` em modo online). *(Testes extras de integração `RoomDO` em `api.test.ts` podem ser expandidos após `npm install`.)*

- [x] **4.2 Limpeza de órfãos no R2/D1 e deduplicação no Backend**
  - **Ação:**
    - Adicionado `deleteR2ByUrls` em `images.ts` e integrado em `me.ts` (`DELETE /me`) e `themes.ts` (`DELETE /:id`) para excluir imagens do R2 ao apagar contas ou temas.
    - Extraído `getUserGameStats` em `src/lib/stats.ts` e reutilizado em `history.ts` e `friends.ts`.

- [ ] **4.3 Extrair código compartilhado (`WEB` + `APP`) para Monorepo**
  - **Ação:** Criar pacote compartilhado (ex.: `packages/shared` via npm/pnpm workspaces) contendo `protocol.ts`, `gameClient.ts`, `useGameRoom.ts`, `api.ts`, `AuthContext.tsx` e telas comuns, injetando adaptadores específicos de plataforma (Google Auth e armazenamento seguro).

- [x] **4.4 Padronizar scripts `utils/`, `.gitignore` e `README.md`**
  - **Ação:**
    - Incluído `Haxan-Party-ADMIN` em `install-all.bat`, `build-all.bat`, `run-all.bat`, criado `run-admin.bat` e atualizado o `README.md` (removida referência inexistente a submódulos Git).
    - Removido `!Haxan-Party-WEB/public/*.apk` do `.gitignore` raiz para evitar commit acidental de APKs.
