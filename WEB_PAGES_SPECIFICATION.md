# Especificação Completa de Interface, Fluxos e Interações — Haxan Party WEB

Este documento descreve **100% das telas, abas, modais, estados visuais, componentes globais e elementos interativos** da aplicação `Haxan-Party-WEB` no seu estado atual. O objetivo é servir como **manual de referência completo para a criação de um novo Design System / Redesign UI-UX**, garantindo que nenhuma funcionalidade, regra de negócio ou ponto de interação seja perdido.

---

## Sumário
1. [Visão Geral da Arquitetura de Navegação e Estado Visual Atual](#1-visão-geral-da-arquitetura-de-navegação-e-estado-visual-atual)
2. [Componentes Globais e Persistentes](#2-componentes-globais-e-persistentes)
   - 2.1. Barra de Navegação Superior (`AppHeader`)
   - 2.2. Rodapé Global (`AppFooter`)
   - 2.3. Barra de Navegação Inferior Mobile (`BottomNav`)
   - 2.4. Banner Flutuante de Convites de Partida (`GameInvitesBanner`)
   - 2.5. Botão Flutuante de Mudo Global e Barra de Reconexão WebSocket
   - 2.6. Sistema de Reações em Tempo Real (`ReactionsOverlay` & `ReactionsTray`)
3. [Modais Globais](#3-modais-globais)
   - 3.1. Modal de Seleção e Upload de Avatar (`AvatarPickerModal`)
   - 3.2. Modal de Amigos, Pedidos e Convites (`FriendsModal`)
4. [Tela de Autenticação (`AuthScreen`)](#4-tela-de-autenticação-authscreen)
5. [Hub Principal (`HomeScreen`) — 6 Seções / Abas](#5-hub-principal-homescreen--6-seções--abas)
   - 5.1. Aba 1: Início (`inicio`)
   - 5.2. Aba 2: Galeria de Jogos (`jogos`)
   - 5.3. Aba 3: Chat da Party & Lobby Rápido (`chat`)
   - 5.4. Aba 4: Amigos & Parties (`amigos`)
   - 5.5. Aba 5: Perfil do Jogador (`perfil` / `ProfileScreen`)
   - 5.6. Aba 6: Preferências e Configurações (`configuracoes`)
6. [Fluxo de Criação e Entrada em Partida (Lobby & Setup)](#6-fluxo-de-criação-e-entrada-em-partida-lobby--setup)
   - 6.1. Seleção de Modo de Conexão (`ConnectionSelectionScreen`)
   - 6.2. Cadastro de Jogadores Locais — Pass & Play (`PlayerRegistrationScreen`)
   - 6.3. Configuração e Entrada em Sala Online (`LobbySetupScreen`)
   - 6.4. Sala de Espera Multiplayer (`MultiplayerLobbyScreen`)
   - 6.5. Tela de Espera de Sincronização (`SyncWaitingScreen`)
7. [Jogo 1: ITO Clássico (`classic`)](#7-jogo-1-ito-clássico-classic)
   - 7.1. Tela de Configuração e Seleção de Temas (`ito/ThemeSelection`)
   - 7.2. Tela de Jogo (`ito/GameScreen`) — 6 Fases
8. [Jogo 2: O Impostor (`impostor`)](#8-jogo-2-o-impostor-impostor)
   - 8.1. Tela de Seleção e Criação de Temas com IA (`impostor/ThemeSelection`)
   - 8.2. Tela de Jogo (`impostor/GameScreen`) — 3 Fases
9. [Jogo 3: Quem Sou Eu? (`whoami`)](#9-jogo-3-quem-sou-eu-whoami)
   - 9.1. Tela de Seleção de Categorias e Modo Assalto (`whoami/ThemeSelection`)
   - 9.2. Tela de Jogo (`whoami/GameScreen`) — 5 Fases
10. [Jogo 4: O Que Você Sabe? (`whatdoyouknow`)](#10-jogo-4-o-que-você-sabe-whatdoyouknow)
    - 10.1. Tela de Seleção e Criação de Pacotes (`whatdoyouknow/ThemeSelection`)
    - 10.2. Tela de Jogo (`whatdoyouknow/GameScreen`) — 3 Etapas
11. [Jogo 5: Super Trunfo (`supertrunfo`)](#11-jogo-5-super-trunfo-supertrunfo)
    - 11.1. Tela de Seleção de Tema Único e Criador de Baralho (`supertrunfo/ThemeSelection`)
    - 11.2. Tela de Jogo (`supertrunfo/GameScreen`) — 4 Fases
12. [Jogo 6 / Experimento: Telefone Sem Fio — Lab de Tradução em Cadeia (`translator`)](#12-jogo-6--experimento-telefone-sem-fio--lab-de-tradução-em-cadeia-translator)

---

## 1. Visão Geral da Arquitetura de Navegação e Estado Visual Atual

### 1.1. Roteamento Baseado em Estado ([src/App.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/App.tsx))
A aplicação é uma SPA (Single Page Application) controlada por dois níveis de estado:
1. **Fora de uma sala (`screen`)**:
   - Se o usuário **não está autenticado** (`!user`), exibe obrigatoriamente `AuthScreen`.
   - Se está autenticado:
     - `'home'` → Renderiza `HomeScreen` (que possui internamente 6 sub-abas: `inicio`, `jogos`, `amigos`, `chat`, `perfil`, `configuracoes`).
     - `'profile'` → Renderiza `ProfileScreen` dedicado.
     - `'connection-selection'` → Escolha entre **1 Aparelho (Local)** ou **Vários Aparelhos (Online)**.
     - `'register'` → Cadastro de nomes dos jogadores para partida local (`PlayerRegistrationScreen`).
     - `'lobby-setup'` → Criação de sala online ou digitação de código de 4 letras (`LobbySetupScreen`).
     - `'translator'` → Tela independente do laboratório **Telefone Sem Fio** (`TranslatorScreen`).
     - `'room'` → Usuário conectado a uma sala via WebSocket (`RoomDO` no Cloudflare Workers).
2. **Dentro de uma sala (`room.stage`)**:
   - `'lobby'` → Sala de espera multiplayer (`MultiplayerLobbyScreen`).
   - `'setup'` → O líder (`room.canControl === true`) vê a tela `ThemeSelection` do jogo ativo; os demais jogadores veem `SyncWaitingScreen`.
   - `'playing'` → Renderiza o `GameScreen` correspondente ao `room.gameMode` (`classic`, `impostor`, `whoami`, `whatdoyouknow`, `supertrunfo`).
3. **Deep Linking via URL**:
   - Se a URL contiver `?room=ABCD&mode=impostor`, o app já abre diretamente em `lobby-setup` ou reconecta à sala salva em `sessionStorage` (`ito_last_room`).

### 1.2. Estado Visual / Paletas Atuais (Híbrido de 3 Gerações de UI)
Atualmente o sistema apresenta **três estilos visuais coexistindo** (motivo importante para unificação no novo design):
1. **Design System "Playful Violet Ledger" (Novo — aplicado no Hub, Auth, Lobby e Super Trunfo)**:
   - Fundo principal lavanda claro (`#F6F5FF`), superfícies brancas (`#FEFEFF`), superfícies secundárias lavanda (`#EEEBFF`), bordas marcadas de 2px (`#DDDAEB`).
   - Cor primária Roxo Elétrico (`#6B24E0`) com sombra sólida 3D (`shadow-[0_3px_0_#431393]`), cor secundária Âmbar/Ouro (`#F49900`), texto escuro (`#221D35`) e texto secundário (`#5F5B6E`).
   - Tipografia: `Fredoka` (títulos/headlines), `Plus Jakarta Sans` (corpo e labels), `JetBrains Mono` (códigos de sala e IDs), ícones Google Material Symbols Outlined + Lucide Icons.
2. **Estilo "Azul Royal / Split-Screen PDF" (aplicado em `PlayerRegistrationScreen` e `ito/ThemeSelection`)**:
   - Fundo azul-acinzentado claro (`#F0F4FA`), títulos e botões em Azul Royal (`#1D4ED8`) com detalhes em Laranja (`#F97316`), layout dividido em 2 colunas (ilustração `hero-kids-table.png` à esquerda e card branco arredondado `rounded-[2rem]` à direita).
3. **Estilo "Clean Slate Cards" + "Dark Slate Lab" (aplicado nos GameScreens de ITO, Impostor, Quem Sou Eu, O Que Você Sabe e no Tradutor)**:
   - Os jogos internos usam fundo `#F5F7FB`, cards brancos com bordas `border-slate-200/80` e uma cor de destaque por jogo:
     - **ITO Clássico**: Amarelo (`yellow-400`/`yellow-500`) e Azul (`party-blue`).
     - **O Impostor**: Roxo (`purple-600`) e Âmbar (`amber-400` para honestos).
     - **Quem Sou Eu?**: Verde Esmeralda (`emerald-600`) no modo normal e Laranja (`orange-500`) no Modo Assalto.
     - **O Que Você Sabe?**: Rosa/Rubi (`rose-500`/`rose-600`) no jogo e Esmeralda na seleção de temas.
   - Já o **Telefone Sem Fio (`TranslatorScreen`)** possui um visual híbrido com cabeçalho claro (`#F5F7FB`) e cards internos escuros (`bg-slate-900/30`, `bg-slate-950/60`) que geram baixo contraste em fundo claro.

---

## 2. Componentes Globais e Persistentes

### 2.1. Barra de Navegação Superior (`AppHeader` — [src/components/common/AppHeader.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/components/common/AppHeader.tsx))
Exibida no topo do `HomeScreen` e `ProfileScreen` (`sticky top-0 z-30`).
- **Descrição Gráfica**: Barra horizontal branca translúcida (`bg-[#FEFEFF]/95 backdrop-blur-md`) com borda inferior `#DDDAEB`, altura `h-18`, largura máxima centralizada de `1280px`.
- **Elementos Interativos**:
  1. **Logo Haxan Party (Esquerda)**: Ícone quadrado roxo (`#6B24E0`) com sombra 3D `#431393` e ícone `sports_esports` + texto `"Haxan Party"`. **Clique**: navega para a aba `inicio`.
  2. **Menu de Navegação Desktop (`hidden md:flex`)**: 5 botões em formato pílula (`rounded-full`):
     - `Início` (`inicio`)
     - `Jogos` (`jogos`)
     - `Amigos` (`amigos`) — exibe bolinha vermelha (`#BE423F`) quando `hasFriendRequests === true`.
     - `Chat` (`chat`) — exibe bolinha vermelha quando há convites ou pedidos pendentes.
     - `Perfil` (`perfil`)
     - *Estado Ativo*: fundo roxo `#6B24E0` e texto branco. *Estado Inativo*: texto `#221D35` com hover `#EEEBFF`.
  3. **Pílula de Código de Amigo / Partidas (`hidden sm:flex`)**: Fundo âmbar claro (`bg-amber-50 border-amber-200 text-amber-900`) exibindo `#FRIENDCODE` (se conta registrada) ou `X Partidas` (se convidado). **Clique**: navega para `perfil`.
  4. **Botão de Avatar do Usuário**: Círculo `w-10 h-10` com a imagem do avatar atual. **Clique**: abre o `AvatarPickerModal`.
  5. **Botão de Configurações**: Círculo `w-10 h-10` com ícone de engrenagem (`settings`). Fica roxo quando `activeSection === 'configuracoes'`. **Clique**: navega para `configuracoes`.
  6. **Botão CTA Contextual (`hidden sm:inline-flex`)**: Botão pílula roxo com sombra 3D cujo rótulo, ícone e ação mudam conforme a aba ativa:
     - Em `inicio`: `"Criar Partida"` → vai para `jogos`.
     - Em `jogos`: `"Criar Sala Custom"` → vai para `chat`.
     - Em `amigos`: `"Adicionar Amigo"` → foca/abre adição de amigos.
     - Em `chat`: `"Convidar Amigo"` → vai para `amigos`.
     - Em `perfil`: `"Editar Perfil"` (estilo secundário branco) → vai para `configuracoes`.
     - Em `configuracoes`: `"Meu Perfil"` → vai para `perfil`.

### 2.2. Rodapé Global (`AppFooter` — [src/components/common/AppHeader.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/components/common/AppHeader.tsx))
- **Descrição Gráfica**: Faixa branca com borda superior `#DDDAEB`.
- **Elementos**:
  1. Indicador de status com bolinha verde (`#217B44`): `"Servidor Brasil SA-1: Online · Pronto para jogar"` (ou `"Conectado na Sala #XXXX"`).
  2. **Link de Download APK**: Link roxo `"Baixar APK Android"` (`href="/haxan-party.apk" download="HaxanParty.apk"`) com ícone `android`.
  3. Texto de copyright `"Haxan Party © 2026 — Jogos rápidos e casuais com os amigos"`.

### 2.3. Barra de Navegação Inferior Mobile (`BottomNav` — [src/components/common/BottomNav.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/components/common/BottomNav.tsx))
- **Descrição Gráfica**: Visível apenas em telas pequenas (`md:hidden`), flutuante na base da tela (`fixed bottom-0`) em formato de cápsula arredondada (`rounded-full`) com fundo branco translúcido e borda `#DDDAEB`.
- **Elementos Interativos**: 5 botões com ícone Material Symbols + texto (`11px`):
  - `Início` (`home`), `Jogos` (`sports_esports`), `Amigos` (`group`), `Chat` (`forum` + badge de notificação), `Perfil` (`person`).

### 2.4. Banner Flutuante de Convites de Partida (`GameInvitesBanner` — [src/components/friends/GameInvitesBanner.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/components/friends/GameInvitesBanner.tsx))
- **Funcionamento**: Faz polling a cada 8 segundos em `GET /api/v1/invites` quando o usuário está logado e fora de uma sala (`!inGameOrRoom`). Toca efeito sonoro (`audioService.playFlip()`) quando chega um novo convite.
- **Descrição Gráfica**: Card escuro translúcido (`bg-inverse/95 text-white backdrop-blur-md rounded-2xl`) fixo no topo central da tela (`fixed top-4 z-50 max-w-md`). Exibe avatar de quem convidou, nome do amigo, badge âmbar `"SALA #XXXX"` e nome do modo de jogo.
- **Elementos Interativos**:
  1. **Botão `"Jogar"`** (amarelo `#F49900` com ícone `Check`): Aceita o convite (`POST /invites/:id/respond` com `action: 'accept'`) e entra imediatamente na sala multiplayer do amigo.
  2. **Botão `"Recusar"`** (ícone `X`): Recusa o convite (`action: 'decline'`) e remove o banner.

### 2.5. Botão Flutuante de Mudo Global e Barra de Reconexão ([src/App.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/App.tsx))
- **Botão de Som Flutuante**: Nas telas de transição fora de jogo (`connection-selection`, `lobby-setup`, `register`, `translator`), exibe um botão circular branco no canto superior direito (`top-4 right-4 z-50`) com ícone `Volume2` / `VolumeX` para silenciar/ativar o áudio.
- **Faixa de Reconexão**: Quando `status === 'reconnecting'` dentro de uma sala, exibe uma barra fixa no topo (`bg-amber-500 text-white`) com ícone `WifiOff` e texto `"Reconectando à sala..."`.

### 2.6. Sistema de Reações em Tempo Real (`ReactionsOverlay` & `ReactionsTray` — [src/components/ReactionsOverlay.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/components/ReactionsOverlay.tsx))
Presente nas partidas online.
- **`ReactionsTray` (Bandeja de Emojis)**: Pílula flutuante na parte inferior da tela (`bottom-28`) com 8 botões de emoji: `👍`, `🤔`, `🕵️`, `😂`, `😮`, `🎉`, `🔥`, `🤫`. **Clique**: envia a reação via WebSocket (`gameClient.react(emoji)`).
- **`ReactionsOverlay` (Animação Flutuante)**: Quando qualquer jogador da sala envia uma reação, o emoji sobe flutuando (`animate-reaction`) em posição horizontal aleatória (`10%` a `90%` da largura) acompanhado de uma etiqueta preta com o nome do jogador, desaparecendo após 3 segundos.

---

## 3. Modais Globais

### 3.1. Modal de Seleção e Upload de Avatar (`AvatarPickerModal` — [src/components/common/AvatarPickerModal.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/components/common/AvatarPickerModal.tsx))
- **Descrição Gráfica**: Modal centralizado (`max-w-2xl max-h-[90vh]`) com fundo branco `#FEFEFF`, borda `#DDDAEB` e cantos `rounded-3xl`, dividido em 4 faixas horizontais:
  1. **Cabeçalho com Prévia**: Círculo grande (`w-20 h-20`) mostrando o avatar selecionado em tempo real, nome do jogador, badge da categoria atual (ou `"Foto R2"` se for imagem própria) e contador total (`370 avatares em 8 estilos`).
  2. **Barra de Categorias**: 8 pílulas horizontais com nome do estilo e contagem:
     - `Pessoas` (50), `Aventureiros` (50), `Robôs` (50), `Expressões` (50), `Estilosos` (50), `Pixel Art` (40), `Ilustrados` (40), `Sorrisos` (40).
  3. **Grade de Avatares Rolável**: Grid responsivo (`grid-cols-4 sm:grid-cols-6 md:grid-cols-7`) com cards quadrados (`aspect-square rounded-2xl`). O avatar selecionado ganha borda roxa `#6B24E0`, anel `#E9E4FF` e selo de check no canto.
  4. **Rodapé de Ação**: Botões `"Cancelar"` e `"Salvar Avatar"`.
- **Elementos Interativos**:
  - **Botão `"Subir Foto"`** (âmbar `#F49900` com ícone `Upload`): Abre seletor de arquivo (`JPG, PNG, WEBP, GIF`), faz upload para o bucket Cloudflare R2 (`POST /api/v1/images/upload`, pasta `avatars`) e aplica a foto personalizada.
  - **Botão `"Aleatório"`** (lilás `#E9E4FF` com ícone `RefreshCw`): Sorteia qualquer um dos 370 avatares e muda automaticamente para a aba correspondente.
  - **Botões das 8 Categorias**: Filtram a grade de avatares.
  - **Cards de Avatar na Grade**: Selecionam o avatar com feedback sonoro e vibração.
  - **Botão `"Salvar Avatar"`**: Persiste no perfil/sala e fecha o modal.
  - **Botão `"Cancelar"` / `"X"`**: Fecha sem salvar.

### 3.2. Modal de Amigos, Pedidos e Convites (`FriendsModal` — [src/components/friends/FriendsModal.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/components/friends/FriendsModal.tsx))
- **Descrição Gráfica**: Modal amplo (`max-w-4xl`) dividido em 2 colunas no desktop:
  - *Coluna Esquerda (`hidden lg:flex`)*: Painel decorativo com gradiente lavanda, `HaxanLogo`, título `"Amigos tornam o jogo ainda melhor!"` e ilustração `hero-kids-table.png`.
  - *Coluna Direita*: Painel funcional branco com 3 abas (`Amigos`, `Pedidos` com badge vermelho de contagem, `Adicionar`) + caixa destacando `"SEU CÓDIGO DE AMIGO #XXXXXX"`.
- **Elementos Interativos**:
  1. **Botão Copiar Meu Código**: Copia `#FRIENDCODE` para a área de transferência.
  2. **Aba `"Amigos"`**:
     - Lista cada amigo com avatar, nome e `#friendCode`.
     - **Botão `"Convidar"`**: Se o usuário já está em uma sala (`currentRoomCode`), envia o convite para aquela sala; se está fora de sala, cria automaticamente uma nova sala online e já envia o convite para o amigo (`onStartRoomWithFriend`).
     - **Menu `"⋮"` (`MoreVertical`) → `"Remover amigo"`**: Pede confirmação e exclui a amizade (`DELETE /api/v1/friends/:id`).
  3. **Aba `"Pedidos"`**:
     - Lista solicitações de amizade recebidas pendentes.
     - **Botão Verde (`CheckCircle2`)**: Aceita pedido (`POST /friends/respond`).
     - **Botão Cinza/Vermelho (`XCircle`)**: Recusa pedido.
  4. **Aba `"Adicionar"`**:
     - **Input de Busca**: Aceita código de amigo (ex: `HX3K7P`), e-mail ou nome de exibição.
     - **Botão `"Enviar Pedido de Amizade"`**: Dispara `POST /api/v1/friends/request`.

---

## 4. Tela de Autenticação (`AuthScreen` — [src/screens/AuthScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/screens/AuthScreen.tsx))

Exibida quando não há sessão ativa ou quando um usuário Convidado clica em `"Criar Conta Agora"` no perfil (neste caso recebe a prop `onClose`).
- **Descrição Gráfica**: Layout split-screen em 2 colunas (`lg:flex-row`) sobre fundo `#F6F5FF`:
  - **Coluna Esquerda**: `HaxanLogo` tamanho XL, badge `"Servidor Brasil SA-1 · Online"` com ponto verde, headline `"Boas risadas aproximam pessoas."`, subtítulo explicativo, ilustração central `hero-kids-table.png` e rodapé de copyright.
  - **Coluna Direita**: Card branco centralizado (`max-w-[440px] rounded-3xl border-2 border-[#DDDAEB] p-8`).
- **Elementos Interativos**:
  1. **Botão Voltar (`ChevronLeft`)**: Aparece no canto superior esquerdo apenas quando aberto como modal de upgrade de conta convidado (`onClose`).
  2. **Abas `"Entrar"` e `"Criar conta"`**: Alternam o modo do formulário.
  3. **Input `"Seu Nome ou Apelido"`**: Visível apenas na aba `"Criar conta"` (pré-preenchido com o nome atual caso o usuário seja um convidado fazendo upgrade).
  4. **Input `"E-mail"`**: Campo `type="email"` obrigatório.
  5. **Input `"Senha"` + Botão Mostrar/Ocultar (`Eye` / `EyeOff`)**: Alterna visibilidade da senha.
  6. **Botão Principal `"Entrar na Party"` / `"Criar Conta"`**: Submete o formulário (`login` ou `register`).
  7. **Botão `"Continuar com Google"`**: Renderiza o botão oficial do Google Identity Services ou botão customizado OAuth (quando `GOOGLE_CLIENT_IDS` está configurado).
  8. **Botão `"Jogar como Convidado"`**: Cria sessão instantânea de convidado (`POST /api/v1/auth/guest`) sem exigir senha.

---

## 5. Hub Principal (`HomeScreen` — [src/screens/HomeScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/screens/HomeScreen.tsx))

O `HomeScreen` contém o `AppHeader` no topo, o `AppFooter` na base, a `BottomNav` no mobile, e renderiza **6 seções completas** conforme o `activeSection` selecionado:

### 5.1. Aba 1: Início (`activeSection === 'inicio'`)
1. **Banner Hero da Party (Topo)**:
   - Card com gradiente roxo (`linear-gradient(90deg, #6B24E0, #7B33F0, #5914D1)`), ícone de grupo, badge de status (`"Party com X jogadores conectados"` ou `"Servidor Brasil SA-1 conectado"`), saudação `"Olá, {userName}! Prontos para a jogatina rápida?"`, pilha de avatares dos amigos + badge `"AI"`, e botão branco **`"Abrir Lobby"`** (leva para a aba `chat`).
2. **Seção `"Jogos da Party"` (Grid de 6 Cards de Jogos)**:
   - Cabeçalho com título e link **`"Ver Galeria Completa →"`** (leva para a aba `jogos`).
   - Grid de 3 colunas (`lg:grid-cols-3`) exibindo os **6 jogos** no componente `GameCard`:
     1. **ITO Clássico** (`/assets/covers/classic.svg`, badge `"Mais Popular"`, `2 a 8 jogadores`, `15 min`).
     2. **O Impostor** (`/assets/covers/impostor.svg`, badge `"Quente"`, `3 a 10 jogadores`, `10 min`).
     3. **Quem Sou Eu?** (`/assets/covers/whoami.svg`, badge `"Destaque"`, `2 a 12 jogadores`, `12 min`).
     4. **O Que Você Sabe?** (`/assets/covers/whatdoyouknow.svg`, badge `"Épico"`, `3 a 8 jogadores`, `15 min`).
     5. **Telefone Sem Fio** (`/assets/covers/translator.svg`, badge `"Novo"`, `1 a 8 jogadores`, `5 min`).
     6. **Super Trunfo** (`/assets/covers/supertrunfo.svg`, badge `"Novo"`, `2 a 8 jogadores`, `10 min`).
   - **Interação em cada `GameCard`**: Clicar no card inteiro ou no botão roxo **`"▶ Jogar Agora"`** seleciona o modo de jogo e avança para `ConnectionSelectionScreen` (ou `TranslatorScreen` no caso do Telefone Sem Fio).
3. **Seção `"Salas & Partidas Rápidas"`**:
   - **Card `"Tem um Código de Sala?"`**: Contém um **Input de 4 letras** (`EX: ABCD`, fonte mono em caixa alta) e o botão **`"Entrar na Sala"`** que conecta diretamente via WebSocket à sala informada.
   - **Cards de Convites Recebidos** (se houver convites ativos em `invites`): Card com borda dourada `#F49900` mostrando `"Convite de {amigo} — Sala #{código}"` e botão **`"Aceitar Convite"`**.
   - **3 Linhas de Atalho Rápido**: Cards horizontais para ITO Clássico, O Impostor e Quem Sou Eu com botão **`"Criar / Jogar"`**.

### 5.2. Aba 2: Galeria de Jogos (`activeSection === 'jogos'`)
- **Cabeçalho**: Título `"Galeria de Jogos"`, **Input de Busca (`"Procurar jogo..."`)** que filtra por nome, descrição ou tag em tempo real, e badge `"⚡ Modo Party Ativo: Local & Online"`.
- **Barra de Filtros por Categoria (4 Chips Interativos)**:
  - `Todos os Jogos` (`all`)
  - `Cooperativo & Sintonia` (`cooperativo`)
  - `Dedução & Blefe` (`deducao`)
  - `Trivia & Humor` (`trivia`)
- **Grade de Cards**: Exibe os `GameCard` filtrados com capa SVG, avaliação (`4.7` a `4.9 ★`), lotação, duração e botão **`"Jogar Agora"`**.

### 5.3. Aba 3: Chat da Party & Lobby Rápido (`activeSection === 'chat'`)
- **Barra de Contexto Superior**:
  - Título `"Chat da Party & Lobby Rápido"`.
  - **Botão de Som (`"Áudio X%"` / `"Som Desativado"`)**: Alterna mudo global.
  - **Botão `"Criar Sala Multiplayer"`**: Inicia criação de sala.
- **Carrossel `"Party Conectada"`**:
  - Lista horizontal de avatares grandes (`w-20 h-20`) com borda gradiente:
    1. **Card do Usuário Atual (Líder 👑)**: Clique abre `AvatarPickerModal`.
    2. **Cards dos Amigos**: Clique cria sala online e envia convite direto para aquele amigo.
    3. **Card `"Haxan AI"`**: Clique abre o laboratório Telefone Sem Fio.
    4. **Botão Tracejado `"Vaga Livre (+1 slot)"`**: Clique navega para a aba `amigos`.
- **Janela de Chat (`Canal de Texto: #lobby-party`)**:
  - **Cabeçalho do Chat**: Inclui formulário rápido com **Input `"Código 4 letras"`** + botão **`"Entrar na Sala"`**.
  - **Lista de Mensagens**: Exibe convites de sala recebidos (com botão **`"Entrar Agora"`** dentro do balão), mensagens da `Haxan AI` (que detecta automaticamente quando o usuário digita um código de 4 letras no chat) e mensagens enviadas pelo próprio usuário.
  - **Barra de Envio de Mensagem**:
    - **Botão de Emoji (`mood`)**: Insere `🎉` no campo de texto.
    - **Input de Texto**: `"Digite sua mensagem no chat da party..."`.
    - **Botão `"Enviar"`**: Publica a mensagem no feed.

### 5.4. Aba 4: Amigos & Parties (`activeSection === 'amigos'`)
- **Cabeçalho**:
  - Título `"Amigos & Parties"`.
  - **Botão `"Meu Código: #XXXXXX"`**: Copia o código de amigo do usuário.
  - **Input de Busca (`"Procurar amigo por nome ou código..."`)**: Filtra a lista de amigos abaixo.
- **Seção `"Party Recentes"`**:
  - Botão **`"Histórico"`** (leva para a aba `perfil`).
  - Grid de 3 cards com as últimas partidas jogadas em grupo, mostrando modo de jogo, participantes, data e badge `"Vitória"` / `"Partida Concluída"`.
- **Chips de Filtro de Amigos**:
  - `Todos (N)`, `Pedidos de Amizade (N)`, `Adicionar Amigo`.
- **Card `"Adicionar Amigo por Código ou E-mail"`**:
  - **Input de texto** + botão **`"Enviar Pedido"`** (`POST /api/v1/friends/request`).
- **Seção `"Pedidos de Amizade Recebidos"`** (visível quando há pedidos ou quando o filtro `requests` está ativo):
  - Lista cada solicitação com avatar e nome, botão **`"Aceitar"`** e botão **`"Recusar"`**.
- **Seção `"Seus Amigos"`**:
  - Lista completa dos amigos confirmados com avatar, indicador online, código, data de amizade, botão **`"Convidar"`** (cria sala e envia convite) e botão circular **`person_remove`** (desfaz amizade após confirmação).

### 5.5. Aba 5: Perfil do Jogador (`activeSection === 'perfil'` / [src/screens/ProfileScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/screens/ProfileScreen.tsx))
1. **Header de Detalhes do Jogador**:
   - **Avatar Grande (`w-28 h-28 rounded-3xl`)** com borda gradiente e badge `"GUEST"` ou `"VIP"`. **Clique**: abre `AvatarPickerModal`.
   - **Nome do Jogador / Edição Inline**: Exibe o nome e badge `"Conta Convidado"` ou `"Líder da Party"`. Ao clicar em **`"Editar Nome"`**, transforma o título em um **Input de texto** com botão de confirmação (`Check`) que salva via `PATCH /api/v1/me`.
   - **Código de Amigo + Botão `"Copiar"`**.
   - **Bloco de Resumo Triplo**: Contadores de `Partidas`, `Vitórias (%)` e `Troféus` + botão **`"Editar Nome"`**.
2. **Banner de Upgrade para Convidado** (visível apenas se `user.isGuest === true`):
   - Card âmbar explicando as vantagens de criar conta e botão **`"Criar Conta Agora"`** (abre `AuthScreen` em modo registro/conversão de conta).
3. **4 Blocos de Estatísticas (`Stat Tiles`)**:
   - `Taxa de Vitória` (com meta de 70%), `Total de Partidas` (quantos modos experimentou), `Vitórias Totais` (próxima insígnia), `Pontuação Acumulada` (XP Party e divisão: `Iniciante`, `Ouro`, `Mestre I`).
4. **Duas Colunas Centrais**:
   - **Coluna 1 — `"Desempenho por Modo"`**: Lista cada jogo que o usuário já jogou com ranking numérico, total de partidas, vitórias, data da última partida e troféus (`X 🏆`), além de botão **`"Jogar →"`**.
   - **Coluna 2 — `"Histórico de Partidas Recentes"`**: Lista rolável das últimas partidas com nome do modo, nomes dos participantes, data e badge `"Vitória"`, `"Derrota"` ou `"Concluída"`.
5. **Duas Colunas Inferiores**:
   - **Coluna 1 — `"Linha do Tempo de Atividades"`**: Timeline vertical com as 3 atividades mais recentes do jogador.
   - **Coluna 2 — `"Estatísticas de Conta"`**: Tabela chave-valor (Servidor Principal, Código de Amigo, Tipo de Conta, Status) e 3 botões de ação no rodapé:
     - **`"Meus Amigos"`** (abre `FriendsModal`).
     - **`"Sair da Conta"`** (faz logout).
     - **`"Excluir Conta"`** (visível para contas registradas; pede confirmação e chama `DELETE /api/v1/me`).

### 5.6. Aba 6: Preferências e Configurações (`activeSection === 'configuracoes'`)
1. **Card de Cabeçalho do Usuário**: Nome do jogador, servidor `"Brasil SA-1 · Conexão Estável"` e botão **`"Editar Perfil"`** (leva para a aba `perfil`).
2. **Grupo `"Áudio & Jogo"`**:
   - **Switch 1 — `"Efeitos Sonoros das Partidas"`**: Liga/desliga sons do jogo (`audioService.toggleMute()`) e sincroniza com a nuvem.
   - **Switch 2 — `"Vibração & Feedback Tátil"`**: Liga/desliga vibração mobile (`ito_haptics`).
   - **Switch 3 — `"Crossplay"`**: Liga/desliga flag de crossplay Web/Android (`ito_crossplay`).
   - **Slider (`input type="range"`) — `"Volume Geral do Jogo"`**: Controle deslizante de `0%` a `100%` (`ito_volume_level`). Se arrastado para `0%`, silencia automaticamente; se aumentado acima de `0%`, reativa o som.
3. **Barra de Ações Inferior**:
   - Exibe badge com `#friendCode`, botão vermelho **`"Sair da Conta"`** (logout) e botão roxo **`"Convidar Amigo"`** (leva para a aba `amigos`).

---

## 6. Fluxo de Criação e Entrada em Partida (Lobby & Setup)

### 6.1. Seleção de Modo de Conexão (`ConnectionSelectionScreen` — [src/components/lobby/ConnectionSelectionScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/components/lobby/ConnectionSelectionScreen.tsx))
Exibida após o usuário escolher qualquer um dos 5 jogos multiplayer (`classic`, `impostor`, `whoami`, `whatdoyouknow`, `supertrunfo`).
- **Descrição Gráfica**: Tela limpa sobre fundo `#F6F5FF` com botão circular **Voltar (`ChevronLeft`)** no canto superior esquerdo, `HaxanLogo` centralizado, título `"Como querem jogar?"` e 2 grandes cards verticais lado a lado (`md:grid-cols-2`):
  1. **Card 1 — `"1 Aparelho"` (`Passa e Joga / Pass & Play`)**:
     - Ilustração `/assets/illustrations/phone-single.png`, badge `"Presencial / Local"` e botão circular roxo com seta `ArrowRight`.
     - **Clique**: navega para `PlayerRegistrationScreen` (`screen = 'register'`).
  2. **Card 2 — `"Vários Aparelhos"` (`Sala Online · Brasil SA-1`)**:
     - Ilustração `/assets/illustrations/phones-wifi.png`, badge âmbar `"Multiplayer Online"` e botão circular roxo com seta `ArrowRight`.
     - **Clique**: navega para `LobbySetupScreen` (`screen = 'lobby-setup'`).

### 6.2. Cadastro de Jogadores Locais — Pass & Play (`PlayerRegistrationScreen` — [src/components/common/PlayerRegistrationScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/components/common/PlayerRegistrationScreen.tsx))
- **Descrição Gráfica**: Layout de 2 colunas sobre fundo `#F0F4FA`:
  - *Esquerda*: `HaxanLogo`, título dinâmico em azul `#1D4ED8` (ex: `"Jogadores (Clássico)"`, `"Jogadores (Super Trunfo)"`), subtítulo `"Adicione os jogadores da partida Pass & Play."` e ilustração `hero-kids-table.png`.
  - *Direita*: Card branco `rounded-[2rem]` com formulário e lista de participantes.
- **Elementos Interativos**:
  1. **Botão Voltar (`ChevronLeft`)**: Retorna para `ConnectionSelectionScreen`.
  2. **Input `"Digite um nome"` + Botão `"Adicionar"`** (ou tecla `Enter`): Adiciona um jogador à lista da partida local (impede nomes duplicados).
  3. **Pílulas de `"Sugestões"`** (histórico de jogadores salvos na conta/localStorage): Botões em formato pílula com os nomes de amigos que já jogaram antes. **Clique**: adiciona ou remove rapidamente o jogador da partida atual (fica azul `#1D4ED8` quando selecionado).
  4. **Lista `"Participantes da partida"`**:
     - Exibe cada jogador adicionado com seu avatar e nome, além do contador `"X jogadores"`.
     - **Botão `"X"` em cada linha**: Remove o jogador da lista.
  5. **Botão `"Avançar para Temas →"`**: Habilitado somente quando `localPlayers.length >= minPlayers` (2 jogadores para ITO, Quem Sou Eu e Super Trunfo; 3 jogadores para Impostor e O Que Você Sabe). Cria a sala local no servidor (`POST /api/v1/rooms` com `kind: 'local'`) e avança para a seleção de temas do jogo.

### 6.3. Configuração e Entrada em Sala Online (`LobbySetupScreen` — [src/components/lobby/LobbySetupScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/components/lobby/LobbySetupScreen.tsx))
- **Descrição Gráfica**: Layout split-screen sobre fundo `#F6F5FF`:
  - *Esquerda*: `HaxanLogo`, headline `"Mais amigos. Mais boas risadas."` e ilustração `hero-kids-table.png`.
  - *Direita*: Card branco `max-w-[440px] rounded-3xl border-2 border-[#DDDAEB]`.
- **Elementos Interativos**:
  1. **Botão Voltar (`ChevronLeft`)**: Retorna para `ConnectionSelectionScreen`.
  2. **Avatar com Botão de Lápis (`Pencil`)**: Abre o `AvatarPickerModal` para trocar o avatar antes de entrar na sala.
  3. **Input `"Seu apelido"`**: Permite editar o nome com que o jogador aparecerá na sala.
  4. **Card-Botão Roxo Grande `"＋ Criar Nova Sala"`**: Cria uma nova sala online no servidor (`POST /api/v1/rooms` com `kind: 'online'`), define o modo de jogo atual e entra no lobby como Líder.
  5. **4 Caixas de Dígito para Código da Sala (`Entrar em Sala Existente`)**:
     - 4 inputs quadrados (`aspect-square font-mono text-3xl`) que avançam o foco automaticamente ao digitar cada letra e voltam com `Backspace`.
  6. **Botão Âmbar `"Entrar na Sala"`**: Habilitado quando os 4 dígitos estão preenchidos. Conecta via WebSocket à sala existente.

### 6.4. Sala de Espera Multiplayer (`MultiplayerLobbyScreen` — [src/components/lobby/MultiplayerLobbyScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/components/lobby/MultiplayerLobbyScreen.tsx))
Exibida para todos os jogadores conectados enquanto `room.stage === 'lobby'`.
- **Descrição Gráfica**: Layout split-screen sobre fundo `#F6F5FF`:
  - *Esquerda*: `HaxanLogo`, badge `"Party Conectada (X/8)"` com ponto verde pulsante, headline e ilustração `hero-kids-table.png`.
  - *Direita*: Card branco `max-w-[440px] rounded-3xl border-2 border-[#DDDAEB]`.
- **Elementos Interativos**:
  1. **Botão Voltar (`ChevronLeft`)**: Sai da sala (`gameClient.leave()`) e retorna para `LobbySetupScreen`.
  2. **Caixa `"Código da sala"`**: Exibe o código de 4 letras em fonte gigante (`text-5xl font-black font-mono text-[#6B24E0]`) + **Botão Copiar (`Copy` / `Check`)**.
  3. **Botão `"Convidar Amigos"`**: Abre o `FriendsModal` já vinculado ao `roomCode` atual para enviar convites com 1 clique.
  4. **Botão `"QR Code"`**: Abre um **Modal de QR Code** contendo a imagem do QR Code gerada para `?room=XXXX&mode=YYYY`, permitindo que amigos entrem apontando a câmera do celular.
  5. **Dropdown `"Escolher jogo"`**:
     - Se o usuário é o **Líder (`isHost`)**: clicar abre um menu suspenso permitindo trocar o jogo da sala em tempo real entre:
       - `ITO Clássico (Min: 2)`
       - `O Impostor (Min: 3)`
       - `Quem Sou Eu? (Min: 2)`
       - `O Que Você Sabe? (Min: 3)`
       - `Super Trunfo (Min: 2)`
     - Se não é o líder: exibe o jogo escolhido em modo somente leitura.
  6. **Lista `"Participantes (X/8)"`**:
     - Exibe todos os jogadores conectados em tempo real com avatar, nome (marca `(Você)` no próprio jogador) e badge dourada **`"👑 Líder"`** no anfitrião.
     - **Clique na própria linha**: Abre o `AvatarPickerModal` e atualiza o avatar ao vivo na sala (`UPDATE_AVATAR`).
  7. **Botão Principal `"Avançar para Temas →"`** (visível para o Líder):
     - Habilitado quando o número de jogadores conectados atinge o mínimo do jogo escolhido. Envia `{ type: 'OPEN_SETUP' }`.
     - Para os demais jogadores, exibe o texto `"Aguardando o líder iniciar a partida..."`.

### 6.5. Tela de Espera de Sincronização (`SyncWaitingScreen` — [src/components/common/SyncWaitingScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/components/common/SyncWaitingScreen.tsx))
- Exibida para os jogadores que **não são o líder** enquanto `room.stage === 'setup'`.
- Mostra um ícone `RefreshCw` girando dentro de um card branco com o título `"Sincronizando Temas..."` e a mensagem `"O líder da sala está configurando os temas do jogo. Prepare-se!"`.

---

## 7. Jogo 1: ITO Clássico (`classic`)

### 7.1. Tela de Configuração e Seleção de Temas ([src/ito/ThemeSelection.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/ito/ThemeSelection.tsx))
- **Descrição Gráfica**: Layout de 2 colunas em `#F0F4FA` (ilustração à esquerda; card `"Configurar Jogo"` à direita).
- **Elementos Interativos**:
  1. **Botão Voltar (`ChevronLeft`)**: Volta ao cadastro de jogadores (modo local) ou ao lobby (modo online).
  2. **Seletor `"Escala Numérica"`** (4 botões em grade): `1 a 50`, `1 a 100`, `1 a 1000`, `Sem limite`.
  3. **Seletor `"Tempo da Rodada"`** (2 botões): `2 minutos`, `5 minutos`.
  4. **Seletor `"Vidas"`** (6 ícones de coração interativos `Heart`): Permite escolher de `1` a `6` vidas para a equipe. Corações ativos ficam preenchidos em laranja `#F97316`.
  5. **Toggle Switch `"Modo Sabotador 😈"`**: Liga/desliga a presença de um sabotador secreto infiltrado no grupo.
  6. **Dropdown Multi-seleção `"Temas"`**: Abre lista rolável com todos os temas oficiais (`Livre`, `Clássico`, `Anime`, `Cotidiano`, `Cine & Pop`) e customizados, permitindo marcar múltiplos temas simultaneamente (mantendo ao menos 1).
  7. **Botão `"Iniciar Jogo"`**: Envia `START_GAME` com os temas e configurações escolhidas.

### 7.2. Tela de Jogo ([src/ito/GameScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/ito/GameScreen.tsx))
- **Cabeçalho Persistente**: Botão Sair (`ChevronLeft`), indicador `"RODADA X"` + nome do tema, botão de Mudo (`Volume2`/`VolumeX`) e pílula com os corações de vidas restantes da equipe.
- **Fase 1: `init` (Sorteio de Números)**:
  - Ícone central de dados (`Dices`) em card amarelo e texto `"Cada participante receberá uma carta secreta numerada de 1 a {scale}"`.
  - **Botão `"SORTEAR CARTAS"`** (apenas líder; demais veem caixa `"Aguardando líder sortear cartas..."`).
- **Transição Visual (`showRolling`)**: Spinner amarelo por 2,5 segundos com texto `"Embaralhando Cartas..."`.
- **Fase 2: `numbers` (Visualização das Cartas Secretas)**:
  - *No Modo Online*:
    - Exibe avatar do jogador, carta vertical `aspect-[3/4.2]` trancada com cadeado (`Lock`) e texto `"Toque para ver"`.
    - **Toque na Carta**: Vira a carta revelando o número secreto gigante (`text-8xl text-yellow-500`) e, se `saboteurMode` estiver ativo, uma badge `"😈 SABOTADOR"` ou `"😇 GRUPO"`. Inclui botão **`"Esconder"`**.
    - Exibe contador `"X de Y Visualizaram"` e, para o líder, o botão **`"INICIAR ORDENAÇÃO"`**.
  - *No Modo Local (Passa o Celular)*:
    - Exibe `"Vez de {Jogador} — Passe para {Jogador}!"`.
    - **Toque na Carta**: Envia `PASS_REVEAL`, mostra o número secreto e exibe o botão amarelo **`"PRÓXIMO JOGADOR"`** (ou **`"IR PARA O JOGO"`** no último jogador).
- **Fase 3: `ordering` (Discussão de Dicas e Ordenação Drag-and-Drop)**:
  - **Card `"Situação Proposta"`**: Exibe a pergunta/tema sorteado da rodada (ex: `"O quão perigoso é este animal?"`).
  - **Cronômetro Interativo**: Pílula com contagem regressiva (`MM:SS`) que pisca em vermelho nos últimos 10s. O líder pode clicar nele para **Pausar / Retomar** (`TIMER_PAUSE` / `TIMER_START`).
  - **Lista Arrastável de Jogadores (`@dnd-kit/sortable`)**:
    - Entre os rótulos `"Menor (1)"` e `"Maior (100)"`, exibe um card para cada jogador com alça de arrastar (`GripVertical`), avatar, nome e caixa `"?"`.
    - **Interação (Líder)**: Arrasta e solta os cards para ordenar do menor para o maior número conforme as dicas faladas pelo grupo (`REORDER`). A atualização é otimista e sincronizada em tempo real com todos os aparelhos.
  - **Botão de Rodapé `"✓ REVELAR ORDEM"`** (apenas líder): Envia `CHECK_ORDER`.
- **Fase 4: `result` (Conferência da Ordem)**:
  - Se `view.isVictory === true`, dispara animação de **Confetti** na tela inteira.
  - **Linha do Tempo dos Números**: Gráfico horizontal graduado de `1` a `scale` mostrando onde o número de cada jogador caiu proporcionalmente.
  - **Lista de Jogadores Revelada**: Cada linha fica **verde (`bg-emerald-50`)** se estava na ordem crescente correta ou **vermelha (`bg-red-50`)** se quebrou a sequência (`view.misplaced`), revelando o número real de cada um.
  - **Rodapé**:
    - Se `view.gameOver === true` (acabaram as vidas): exibe card `"💀 Fim de Jogo (Sem Vidas) — Rodada X Alcançada!"` com mensagem de avaliação da sintonia do grupo, botão **`"RECOMEÇAR PARTIDA"`** e botão **`"Encerrar partida"`**.
    - Se ainda há vidas: exibe banner `"SUCESSO!"` ou `"FALHA!"` + botão **`"PRÓXIMA RODADA"`**.
- **Fase 5: `saboteur-voting` (Votação do Sabotador — quando a rodada falha no Modo Sabotador)**:
  - Ícone `😈`, título `"Quem é o Sabotador?"` e lista de botões com todos os jogadores da sala.
  - **Interação**: Cada jogador clica no seu suspeito (`CAST_VOTE`). Exibe tag `"✓ votou"` ao lado de quem já votou.
  - **Botão `"Revelar Votos do Grupo"`** (online, líder) ou **`"Confirmar Suspeito"`** (local): Envia `REVEAL_SABOTEUR`.
- **Fase 6: `saboteur-reveal` (Desfecho do Sabotador)**:
  - Anuncia `"O GRUPO VENCEU!"` ou `"O SABOTADOR VENCEU!"`, mostra quem era o Sabotador real, quem foi o mais acusado e a contagem de votos recebidos por cada jogador.
  - Botões **`"PRÓXIMA RODADA"`** (ou **`"RECOMEÇAR PARTIDA"`**) e **`"Voltar ao Início"`**.

---

## 8. Jogo 2: O Impostor (`impostor`)

### 8.1. Tela de Seleção e Criação de Temas com IA ([src/impostor/ThemeSelection.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/impostor/ThemeSelection.tsx))
- **Cabeçalho**: Botão Voltar, título `"Temas do Impostor"` e `TagChip` com `"X selecionado(s)"`.
- **Lista Central de Temas**:
  - Cards brancos com ícone roxo (`Ghost`, `Lightbulb`, `Star`), título, descrição e círculo de check roxo. Permite selecionar múltiplos temas.
  - Temas customizados possuem badge `"Custom"` e **Botão Lixeira (`Trash2`)** para exclusão.
- **Botão Tracejado `"+ Criar Tema Personalizado ou com IA"`**: Abre o modal de criação.
- **Modal `"Novo Tema (Impostor)"`**:
  - **Aba `"✍️ Manual"`**:
    - Inputs `"Nome do Tema"` e `"Descrição"`.
    - Sub-bloco `"Adicionar Palavras (X prontas)"`: Input `"Palavra dos Honestos"` + Textarea `"Palavras do Impostor (uma por linha)"` + botão **`"+ Adicionar Par de Palavras"`**.
    - Botões **`"Cancelar"`** e **`"Salvar Tema"`**.
  - **Aba `"✨ Gerar com IA"`**:
    - Textarea `"Sobre o que é o tema?"` + botão **`"Gerar Tema"`** (chama Gemini no backend, preenche os cenários automaticamente e alterna para a aba manual para revisão).
- **Rodapé Fixo**: Botão roxo **`"Iniciar Partida →"`**.

### 8.2. Tela de Jogo ([src/impostor/GameScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/impostor/GameScreen.tsx))
- **Cabeçalho Persistente**: Botão Sair (`ChevronLeft`), botão Mudo (`Volume2`/`VolumeX`), botão Encerrar Partida (`Flag`, para o líder) e indicador da etapa à direita.
- **Fase 1: `distribution` (Distribuição Secreta de Papéis)**:
  - Exibe avatar e nome do jogador (no modo local: `"Passe o celular para {Nome}"` com contador `"X de Y"`; no modo online: `"Seu Apelido: {Nome}"` com contador `"X de Y Viram"`).
  - **Carta Secreta (`aspect-[3/4.2]`)**:
    - *Fechada*: Ícone `EyeOff` pulsante e `"Toque para ver"`.
    - *Aberta (Honesto)*: Borda âmbar, badge `"Seu Papel"`, a palavra secreta do grupo honesto e explicação `"Você faz parte do grupo honesto. Descubra quem tem uma pergunta diferente."`.
    - *Aberta (Impostor)*: Borda roxa, badge `"👻 Seu Papel"`, a palavra ligeiramente diferente do impostor e aviso `"Você é o Impostor! Finja que sabe do que eles estão falando e misture-se."`.
    - **Botão `"Esconder Papel"`**: Oculta a carta novamente.
  - **Rodapé**: No modo local, botão **`"PRÓXIMO JOGADOR →"`** (ou **`"INICIAR DISCUSSÃO"`** no último); no modo online, botão **`"INICIAR DISCUSSÃO"`** para o líder.
- **Fase 2: `discussion` (Debate com Cronômetro)**:
  - **Card de Cronômetro**: Exibe `"Tempo de Debate"` e contagem regressiva grande (`MM:SS`). Nos últimos 10s toca batimento cardíaco (`playHeartbeat`) e pisca em vermelho.
  - **Controles de Tempo (Líder)**: Botões **`"Pausar / Retomar"`**, **`"+30s"`** e **`"Resetar"`**.
  - Ilustração central animada (`MessageCircle`) e card com instruções do debate.
  - **Rodapé**: Botão roxo **`"REVELAR IMPOSTOR"`** (para o líder).
- **Fase 3: `reveal` (Revelação e Chute de Redenção)**:
  - Exibe o avatar em destaque e o nome de quem era **O Impostor Infiltrado**.
  - **Sub-etapa A (`view.redemption === 'pending'`) — Card `"🎯 Chute de Redenção"`**:
    - Explica que o Impostor tem 1 chance de adivinhar a palavra exata do Grupo Honesto para roubar a vitória.
    - Para o líder, exibe 2 botões de decisão:
      1. **`"👑 Acertou o Chute!"`** (`RESOLVE` com `'impostor_won'`).
      2. **`"🛡️ Errou! Grupo Venceu"`** (`RESOLVE` com `'group_won'`).
  - **Sub-etapa B (Após resolver)**:
    - Exibe banner do vencedor (`"👑 O IMPOSTOR ACERTOU E ROUBOU A VITÓRIA!"` ou `"🛡️ O GRUPO HONESTO VENCEU A RODADA!"`).
    - Revela lado a lado os dois cards: **`"Tema do Grupo"`** (borda âmbar) e **`"Tema do Impostor"`** (borda roxa).
  - **Rodapé**: Botão **`"JOGAR NOVAMENTE"`** (`PLAY_AGAIN`) e botão **`"Sair para o Menu"`**.

---

## 9. Jogo 3: Quem Sou Eu? (`whoami`)

### 9.1. Tela de Seleção de Categorias e Modo Assalto ([src/whoami/ThemeSelection.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/whoami/ThemeSelection.tsx))
- **Cabeçalho**: Botão Voltar, título `"Quem Sou Eu?"` e `TagChip` laranja com `"X selecionado(s)"`.
- **Card Especial `"⚔️ Modo Assalto"` (Switch no topo da lista)**:
  - Card interativo com toggle switch laranja.
  - Quando ativado (`assaultMode: true`), muda as regras da partida: cada jogador escolhe secretamente o personagem de outro jogador entre 4 opções sorteadas, com limite de 21 perguntas e pontuação ótima na **11ª pergunta** (`+0 pontos de penalidade`).
- **Lista de Categorias**:
  - 10 temas oficiais (`Personagens Históricos`, `Cultura Pop`, `Mundo da Música`, `Filmes, Séries & TV`, `Desenhos & Animações`, `Super-Heróis`, `Universo dos Games`, `Lendas do Esporte`, `Brasil, TV & Memes`, `Mitologia & Folclore`) + temas customizados, mostrando badge com a quantidade de personalidades em cada tema.
- **Botão `"+ Criar Categoria Personalizada ou com IA"`**:
  - Abre modal com abas **`"✍️ Manual"`** (nome, descrição e textarea de personagens, mín. 5) e **`"✨ Gerar com IA"`** (gera de 15 a 25 personalidades via Gemini).
- **Rodapé Fixo**: Botão laranja **`"Iniciar Partida →"`**.

### 9.2. Tela de Jogo ([src/whoami/GameScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/whoami/GameScreen.tsx))
Possui 5 fases distintas:
1. **Fase `choosing` (Exclusiva do Modo Assalto — Escolha do Personagem do Alvo)**:
   - *Modo Local*: Passa o celular para o jogador da vez → botão **`"👁️ Ver 4 Opções"`** → mostra quem é o alvo (`"Escolhendo para {Alvo}"`) e **4 botões com nomes de personagens**. Clicar em um personagem define a carta secreta do alvo (`CHOOSE_PERSONALITY`).
   - *Modo Online*: Cada jogador vê simultaneamente em sua tela para quem está escolhendo e os **4 botões de opção**. Após escolher, vê uma lista em tempo real com o status de todos os jogadores (`"✓ Pronto"` vs `"Escolhendo..."`).
2. **Fase `reveal` (Modo Local Normal — Passa o Celular na Testa)**:
   - Mostra `"Vez de {Jogador}"` com alerta vermelho `"Não olhe para a tela! Coloque o celular na testa e aguarde as pistas."` e botão **`"Revelar Personagem"`** (para os amigos verem).
   - Quando revelado: card verde grande mostrando `"{Jogador} é: {Personalidade}"`, botão **`"Trocar Personagem (Reroll)"`** (caso o grupo ache o personagem difícil demais) e botão **`"Continuar →"`**.
3. **Fase `playing` (Painel de Dicas, Cronômetro e Marcação de Acertos)**:
   - **2 Cards Superiores de Controle**:
     - *Card 1 (Rodada/Pergunta)*: Mostra `"Partida X • Rodada Y"` (ou `"Pergunta Y/21"` no Modo Assalto) + botão **`"+ Próxima"`** (`NEXT_ROUND`, para o líder avançar a contagem de rodadas).
     - *Card 2 (Cronômetro)*: Mostra tempo restante (`formatTime(timeLeft)`) + botões do líder **`"Iniciar / Pausar"`**, **`"+30s"`** e **`"Resetar"`**.
   - **Lista de Jogadores**:
     - Cada jogador tem um card com avatar, nome e o personagem dele:
       - *No Modo Online*: O jogador vê o personagem de **todos os outros amigos**, mas no seu próprio card aparece `"❓ Oculto para você! Coloque na testa"` + botão **`"Olhar"`** (`PEEK_OWN`, caso queira desistir/espiar).
       - *No Modo Local*: Os personagens começam ocultos (`"❓ Oculto (toque para ver)"`) com botão **`"Revelar / Ocultar"`** individual para que quem está com o celular na mão consulte sem mostrar ao jogador da vez.
     - **Botão `"Acertou"` (`TOGGLE_GUESS`)**: Marca que o jogador adivinhou quem ele era na rodada atual.
     - **Ajuste Fino de Rodadas (`-` / `+`)**: Quando um jogador está marcado como `"Acertou na Xª rodada"`, o líder vê botões `-` e `+` (`ADJUST_ROUNDS`) para corrigir em qual rodada ele acertou.
   - **Rodapé**: Botão escuro **`"ENCERRAR PARTIDA →"`** (`END_MATCH`).
4. **Fase `ended` (Resultado da Partida Atual)**:
   - Exibe pódio da partida ordenado por quem acertou em menos rodadas (ou menor pontuação no Modo Assalto, detalhando a penalidade do alvo em relação à 11ª pergunta).
   - Mostra barra de resumo do torneio (`"Placar Geral: X partidas disputadas"`).
   - **Botões de Rodapé (Líder)**: **`"Jogar Próxima Partida"`** (`NEXT_MATCH`), **`"Encerrar Jogo & Ver Placar Geral"`** (`SHOW_OVERALL`) e **`"Voltar ao Início"`**.
5. **Fase `overall_ended` (Placar Geral Final do Torneio)**:
   - Destaca o card dourado do **`"👑 Grande Campeão"`** com avatar, total de pontos/rodadas e taxa de acertos.
   - Lista o ranking acumulado de todos os jogadores com medalhas (`🥇`, `🥈`, `🥉`), média por partida e histórico de pílulas (`P1: 4r`, `P2: 2r`).
   - **Botões de Rodapé**: **`"Iniciar Novo Torneio"`** (`RESET`), **`"Encerrar Jogo"`** e **`"Voltar ao Início"`**.

---

## 10. Jogo 4: O Que Você Sabe? (`whatdoyouknow`)

### 10.1. Tela de Seleção e Criação de Pacotes ([src/whatdoyouknow/ThemeSelection.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/whatdoyouknow/ThemeSelection.tsx))
- **Cabeçalho**: Botão Voltar, título `"O Que Você Sabe?"` e `TagChip` verde com `"X selecionado(s)"`.
- **Lista de Pacotes**: 5 temas oficiais (`Pessoal & Curiosidades`, `E se...?`, `Amizade & Convivência`, `Trabalho & Dinheiro`, `Polêmicas & Romance`) + pacotes customizados. Multi-seleção com check verde.
- **Botão `"+ Criar Pacote de Perguntas Personalizado"`**: Abre modal com campos `"Nome do Pacote"`, `"Descrição"` e textarea `"Perguntas (uma por linha, mín. 3)"`.
- **Rodapé Fixo**: Botão esmeralda **`"Iniciar Partida →"`**.

### 10.2. Tela de Jogo ([src/whatdoyouknow/GameScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/whatdoyouknow/GameScreen.tsx))
Dividida em 3 componentes de etapa (cor de destaque Rosa/Rubi `rose-600`):
1. **Etapa 1: `question` ([QuestionStep.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/whatdoyouknow/components/QuestionStep.tsx))**:
   - **Cabeçalho**: Botão Sair, botão Mudo, indicador `"Rodada X"`, pílula de cronômetro (`60s`), botão Encerrar (`Flag`) e **barra de progresso linear** animada logo abaixo do header.
   - **Centro**: Avatar e nome em destaque do **`"Jogador da Vez"`** + card branco com ícone `HelpCircle` exibindo a pergunta pessoal sorteada (ex: `"Qual é o meu maior medo irracional?"`) e instrução para os demais adivinharem a resposta de `{Jogador}`.
   - **Rodapé (Líder)**: 3 botões circulares de controle do timer (**Pausar/Continuar**, **+30s**, **Reiniciar**) + botão principal **`"AVALIAÇÃO DE PONTOS"`** (`GO_TO_SCORING`).
2. **Etapa 2: `scoring` ([ScoringStep.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/whatdoyouknow/components/ScoringStep.tsx))**:
   - Título `"Quem Acertou?"` e subtítulo `"Marque todos os jogadores que acertaram a resposta de {Jogador da Vez}"`.
   - **Lista de Palpiteiros**: Cards clicáveis para todos os outros jogadores. Ao clicar (`TOGGLE_WINNER`), o card fica rosa com check marcado. (Regra: cada amigo marcado ganha +1 ponto, e o Jogador da Vez ganha +1 ponto para cada amigo que acertou).
   - **Rodapé (Líder)**: Botão **`"CONFIRMAR PONTOS"`** (`CONFIRM_SCORES`).
3. **Etapa 3: `leaderboard` ([LeaderboardStep.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/whatdoyouknow/components/LeaderboardStep.tsx))**:
   - Ícone de troféu, título `"Ranking"` e lista ordenada de todos os jogadores com suas pontuações acumuladas (`X pts`), destacando o 1º colocado em dourado.
   - **Rodapé (Líder)**: Botão **`"PRÓXIMA RODADA ▶"`** (`NEXT_ROUND`).

---

## 11. Jogo 5: Super Trunfo (`supertrunfo`)

### 11.1. Tela de Seleção de Tema Único e Criador de Baralho ([src/supertrunfo/ThemeSelection.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/supertrunfo/ThemeSelection.tsx))
- **Regra de Seleção Única**: Diferente dos outros jogos, cada partida de Super Trunfo permite selecionar **exatamente 1 tema**, pois cada tema possui suas próprias categorias/atributos e baralho de cartas.
- **Cabeçalho**: Botão Voltar, título `"Super Trunfo — Escolha 1 Tema"` e badge `"1 tema selecionado"`.
- **Cards de Tema**:
  - Exibem a capa do tema (`theme.imageUrl` vinda do R2 ou ícone), título, badge âmbar com a quantidade de cartas (`16 cartas`), descrição e **pílulas com todos os atributos daquele tema e suas unidades** (ex: `Velocidade Máxima (km/h)`, `Potência (cv)`, `0 a 100 km/h (s)`, `Peso (kg)`).
- **Botão `"+ Criar Baralho Temático Personalizado (Manual ou com IA)"`**:
  - Abre modal completo onde o usuário pode:
    1. **Gerar Baralho Completo com IA**: Digitar qualquer tema (ex: `"Cavaleiros do Zodíaco"`) e clicar em **`"✨ Gerar"`** para criar automaticamente os 4 atributos e 12 a 16 cartas balanceadas (com 1 carta Super Trunfo).
    2. **Personalizar Nome, Descrição e Subir Capa do Tema para o R2 (`"Subir Capa"`)**.
    3. **Editar os Atributos do Tema**: Nome do atributo, unidade e botão **`"↑ Maior"` / `"↓ Menor"`** (define se vence o maior ou o menor valor).
    4. **Adicionar Cartas ao Baralho**: Nome da carta, subtítulo, botão **`"★ Super Trunfo"`**, botão **`"Foto da Carta"`** (faz upload da ilustração da carta para o R2) e inputs numéricos para cada atributo do tema.
- **Rodapé Fixo**: Botão roxo **`"Iniciar Partida com '{Nome do Tema}' →"`**.

### 11.2. Tela de Jogo ([src/supertrunfo/GameScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/supertrunfo/GameScreen.tsx))
- **Barra Superior**: Botão Sair (`ChevronLeft`), nome do tema, badge `"Rodada #X"`, badge dourada **`"+X no Monte"`** (quando houve empate anterior), indicador `"Vez de {Jogador}"`, botão **`"Encerrar"`** (`END_MATCH`, para o líder) e botão de Mudo.
- **Barra de Placar de Cartas (Sub-header horizontal)**:
  - Exibe uma pílula para cada jogador com avatar, nome e **quantidade atual de cartas (`X 🃏`)**. O jogador da vez fica destacado em roxo `#6B24E0`; jogadores que chegaram a `0` cartas aparecem riscados/eliminados.
- **Fase 1: `pass` (Somente Modo Local 1 Aparelho)**:
  - Card centralizado com avatar do jogador da vez, título `"Vez de {Jogador}"` e botão **`"👁️ Sou {Jogador}, Ver Minha Carta"`** (`PASS_REVEAL`) para evitar que o oponente veja a carta durante a troca de mãos.
- **Fase 2: `choosing` (Visualização da Carta do Topo e Escolha de Atributo)**:
  - **Componente Visual de Carta Super Trunfo**:
    - Cabeçalho roxo (ou **dourado especial** se a carta for `★ SUPER TRUNFO`), título da carta, subtítulo e miniatura do dono da carta.
    - **Ilustração da Carta**: Se a carta possuir `imageUrl` no bucket R2, exibe a imagem em destaque (`h-44 object-cover`).
    - Se for uma carta `★ SUPER TRUNFO`, exibe aviso dourado informando que ela vence qualquer carta da rodada automaticamente ao escolher qualquer atributo.
    - **Lista de Botões de Atributos**: Exibe cada categoria do tema com ícone `↑` (maior vence) ou `↓` (menor vence), nome do atributo, valor numérico em destaque e unidade.
    - **Interação**: O jogador da vez clica em qualquer atributo para iniciar o confronto da rodada (`CHOOSE_ATTRIBUTE`).
- **Fase 3: `reveal` (Confronto e Comparação das Cartas da Rodada)**:
  - **Banner de Resultado da Rodada**:
    - Mostra qual atributo foi disputado, se houve **`"★ Vitória por SUPER TRUNFO!"`**, e anuncia `"{Vencedor} venceu a rodada!"` (ou `"Empate! X cartas acumuladas no monte!"`).
    - Inclui o botão **`"Próxima Rodada →"`** (`NEXT_TURN`).
  - **Grid Comparativo de Cartas (`lg:grid-cols-3`)**:
    - Exibe lado a lado as cartas jogadas por cada participante na rodada, destacando em roxo o atributo que foi comparado e colocando um selo verde **`"👑 Vencedor da Rodada"`** sobre a carta vencedora.
- **Fase 4: `finished` (Pódio Final do Super Trunfo)**:
  - Card de vitória com troféu dourado, avatar do campeão, nome do vencedor e ranking final ordenado pelo número de cartas conquistadas.
  - Botões **`"Jogar Novamente"`** (`RESTART`) e **`"Trocar Tema"`** (`onEndGame`).

---

## 12. Jogo 6 / Experimento: Telefone Sem Fio — Lab de Tradução em Cadeia (`translator` — [src/translator/TranslatorScreen.tsx](file:///home/eletro/VSCode/Haxan-Party/Haxan-Party-WEB/src/translator/TranslatorScreen.tsx))

Modo experimental/solo/grupo acessado diretamente pelo card **"Telefone Sem Fio"** no Hub.
- **Cabeçalho**: Botão Voltar (`ArrowLeft`), título `"Lab de Tradução em Cadeia — O experimento do 'Telefone Sem Fio' linguístico"` e badge `"🟢 Tradução no Servidor"`.
- **Banner Introdutório**: Explica como o texto original em inglês passa por múltiplos idiomas intermediários até voltar ao português.
- **Coluna Esquerda (Configuração de Entrada e Caos)**:
  1. **Card `"🇺🇸 Texto em Inglês (Input)"`**:
     - **Textarea** com limite de `5000` caracteres e contador ao vivo.
     - **4 Botões de Exemplos Rápidos**: `"Poesia Clássica"`, `"Sávio"`, `"Joseilson"`, `"Ficção Científica"` (preenchem o textarea com 1 clique).
  2. **Card `"⚙️ Modo Caos e Dificuldade"` (4 Checkboxes Interativos)**:
     - `Ofuscar Nomes Próprios` (`obfuscateNames`): Substitui nomes próprios por termos genéricos.
     - `Modo Ricochete (Double-Bounce)` (`doubleBounce`): Traduz ida e volta por Chinês/Árabe entre cada etapa.
     - `Alterar Pronomes (Ponto de Vista)` (`shiftPronouns`): Troca pessoas gramaticais.
     - `Modo Censura (X, Y, Z)` (`censorMatches`): Substitui palavras que sobreviveram idênticas ao original por `[X]`, `[Y]`.
  3. **Card `"Presets de Cadeias"`**:
     - Lista de botões com cadeias pré-configuradas vindas de `GET /api/v1/translator/catalog` mostrando as bandeiras da sequência (`EN → ... → PT`).
- **Coluna Direita (Construtor da Cadeia e Execução em Streaming)**:
  1. **Card `"Fluxo da Cadeia Linguística"`**:
     - **3 Botões de Topo**: **`"Cadeia Aleatória 🎲"`** (busca sequência aleatória no servidor), **`"Embaralhar 🔀"`** (embaralha idiomas atuais) e **`"Limpar"`** (remove intermediários).
     - **Nó Inicial Fixo**: `Ini — 🇺🇸 Inglês (en)`.
     - **Lista Dinâmica de Nós Intermediários (`#1`, `#2`, `#3`...)**:
       - Cada linha possui: **Select Dropdown** para trocar o idioma (com bandeira e código), botão **Mover para Cima (`↑`)**, botão **Mover para Baixo (`↓`)**, botão **Inserir Idioma Abaixo (`+`)** e botão **Remover Idioma (`Trash2`)**.
     - **Nó Final Fixo**: `Fim — 🇧🇷 Português (pt)`.
     - **Botão Principal `"▶ Iniciar Tradução em Cadeia"`** (ou botão vermelho **`"⏹ Cancelar Tradução (Passo X/Y)"`** enquanto está traduzindo via stream NDJSON).
  2. **Card `"✨ Resultado da Tradução"`** (aparece assim que a tradução inicia):
     - **Badge de Fidelidade Semântica**: Exibe a porcentagem (`0%` a `100%`) calculada pelo servidor + card colorido com título e diagnóstico do nível de distorção do texto.
     - **Caixa `"🇧🇷 Tradução Final (Português)"`**: Exibe o texto final distorcido com botão **Ouvir via Text-to-Speech (`Volume2` / `VolumeX`)** e botão **Copiar Texto (`Copy` / `Check`)**.
     - **Lista `"Histórico de Passos da Cadeia"`**: Exibe cada etapa (`Passo #1: 🇺🇸 EN → 🇩🇪 DE`, etc.) com badge de status em tempo real (`Aguardando`, `Traduzindo...`, `Sucesso`, `Falha`), texto de entrada, texto de saída e botões individuais de **Text-to-Speech (`Volume2`)** para ouvir a pronúncia nativa em cada idioma intermediário.
