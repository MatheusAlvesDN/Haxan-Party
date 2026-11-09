#!/usr/bin/env bash

# Diretório raiz do projeto
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==================================================="
echo "🚀 Iniciando todos os serviços do Häxan Party"
echo "==================================================="
echo "  - BackEnd: http://localhost:8787"
echo "  - Web:     http://localhost:5173"
echo "  - App:     http://localhost:5174 (ou porta subsequente)"
echo "Pressione Ctrl+C para encerrar todos os processos."
echo "==================================================="

# Função para matar todos os processos filhos ao sair
cleanup() {
    echo ""
    echo "🛑 Encerrando todos os serviços..."
    kill 0
}
trap cleanup SIGINT SIGTERM EXIT

# 1. BackEnd
cd "$ROOT_DIR/Haxan-Party-BackEnd"
npm run dev &

# 2. Web
cd "$ROOT_DIR/Haxan-Party-WEB"
npm run dev &

# 3. Mobile App (Vite Dev Server)
cd "$ROOT_DIR/Haxan-Party-APP"
npm run dev &

# Aguarda os processos
wait

