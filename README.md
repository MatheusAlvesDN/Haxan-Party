# Häxan Party 🎉

Sistema completo para jogos sociais / party games em grupo (*Ito*, *Impostor*, *Quem Sou Eu?*, *O Que Você Sabe?*, *Tradutor Maluco* e mais).

## 📁 Estrutura do Repositório

O projeto é estruturado em módulos independentes dentro do repositório:

- **[`Haxan-Party-APP`](./Haxan-Party-APP)**: Aplicativo mobile Android & iOS desenvolvido com **Capacitor**, **React** e **TypeScript**, otimizado para celulares com feedback háptico e animações táteis.
- **[`Haxan-Party-WEB`](./Haxan-Party-WEB)**: Aplicação web desenvolvida com **Vite**, **React** e **Tailwind CSS**, permitindo jogar diretamente pelo navegador com suporte a salas e QR code.
- **[`Haxan-Party-ADMIN`](./Haxan-Party-ADMIN)**: Painel administrativo em **Vite**, **React** e **Tailwind CSS** para gerenciar jogos, temas, cartas de Super Trunfo e galeria de imagens R2.
- **[`Haxan-Party-BackEnd`](./Haxan-Party-BackEnd)**: Backend serverless em **Cloudflare Workers** com **D1 Database**, R2 Storage, Durable Objects para multiplayer em tempo real, Google OAuth e sincronização em nuvem.
- **[`utils`](./utils)**: Coleção de scripts utilitários (`.sh` e `.bat`) para orquestrar instalação, execução concorrente e compilação dos módulos.

## 🚀 Como Iniciar

Você pode iniciar os serviços individualmente ou usar os utilitários da pasta `utils/`.

### 1. Utilizando a pasta `utils/`
```bash
# Instalar dependências em todos os projetos:
./utils/install-all.sh      # ou utils\install-all.bat no Windows

# Executar todos os serviços juntos em desenvolvimento:
./utils/run-all.sh          # ou utils\run-all.bat no Windows
```

### 2. Manualmente por módulo

#### Backend (`Haxan-Party-BackEnd`)
```bash
cd Haxan-Party-BackEnd
npm install
npm run dev
```

#### Frontend Web (`Haxan-Party-WEB`)
```bash
cd Haxan-Party-WEB
npm install
npm run dev
```

#### Painel Admin (`Haxan-Party-ADMIN`)
```bash
cd Haxan-Party-ADMIN
npm install
npm run dev
```

#### Aplicativo Mobile (`Haxan-Party-APP`)
```bash
cd Haxan-Party-APP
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
