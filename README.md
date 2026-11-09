# Häxan Party 🎉

Sistema completo para jogos sociais / party games em grupo (*Ito*, *Impostor*, *Quem Sou Eu?*, *O Que Você Sabe?*, *Tradutor Maluco* e mais).

## 📁 Estrutura do Repositório

O projeto é organizado como um monorepo contendo os seguintes módulos:

- **[`ito-app`](./ito-app)**: Aplicativo mobile Android & iOS desenvolvido com **Capacitor**, **React** e **TypeScript**, otimizado para celulares com feedback háptico e animações táteis.
- **[`ito-web`](./ito-web)**: Aplicação web desenvolvida com **Vite**, **React** e **Tailwind CSS**, permitindo jogar diretamente pelo navegador com suporte a salas e QR code.
- **[`ito-backend`](./ito-backend)**: Backend serverless em **Cloudflare Workers** com **D1 Database**, WebSockets para multiplayer em tempo real, autenticação Google OAuth e sincronização em nuvem.

## 🚀 Como Iniciar

### 1. Backend (`ito-backend`)
```bash
cd ito-backend
npm install
npm run dev
```

### 2. Frontend Web (`ito-web`)
```bash
cd ito-web
npm install
npm run dev
```

### 3. Aplicativo Mobile (`ito-app`)
```bash
cd ito-app
npm install
npm run dev
# Para rodar no Android:
npm run cap:open:android
```

## 🎮 Jogos Inclusos

1. **Ito**: Jogo cooperativo de números secretos e pistas temáticas.
2. **Impostor**: Descubra quem não conhece a palavra secreta entre os jogadores.
3. **Quem Sou Eu?**: Adivinhe a personalidade/personagem através de perguntas de sim ou não.
4. **O Que Você Sabe?**: Quiz e ranking de conhecimento dinâmico gerado com IA e temas variados.
5. **Tradutor Maluco**: Interpretações cômicas e traduções em grupo.

---
Licenciado para uso pessoal / sob os termos definidos pelo autor.

