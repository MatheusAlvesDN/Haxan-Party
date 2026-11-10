#!/usr/bin/env bash

# Diretório raiz do projeto
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==================================================="
echo "🚀 Iniciando FrontEnd e BackEnd do Häxan Party"
echo "==================================================="
echo "  - BackEnd: http://localhost:9999 (Cloudflare D1 Remoto)"
echo "  - Web:     http://localhost:9998"
echo "Pressione Ctrl+C para encerrar ambos os processos."
echo "==================================================="

# Autenticação Cloudflare D1 Remoto (Workers + D1)
export CLOUDFLARE_API_TOKEN="cfut_VFipLxSo2qhhv7SIr9dgezGo29ZDZ1a1FTvVr9kP82313fad"
export CLOUDFLARE_ACCOUNT_ID="35c1a2a02bb0619469f5c89ffe75bc51"

# 1. Verificação de dependências
if [ ! -d "$ROOT_DIR/Haxan-Party-BackEnd/node_modules" ]; then
    echo "📦 Instalando dependências do BackEnd..."
    (cd "$ROOT_DIR/Haxan-Party-BackEnd" && npm install)
fi

if [ ! -d "$ROOT_DIR/Haxan-Party-WEB/node_modules" ]; then
    echo "📦 Instalando dependências do FrontEnd..."
    (cd "$ROOT_DIR/Haxan-Party-WEB" && npm install)
fi

# 2. Inicialização dos serviços
cd "$ROOT_DIR/Haxan-Party-BackEnd"
npm run dev &
BACKEND_PID=$!

cd "$ROOT_DIR/Haxan-Party-WEB"
npm run dev &
FRONTEND_PID=$!

# Função segura para encerramento (sem recursão)
cleanup() {
    trap - SIGINT SIGTERM EXIT
    echo ""
    echo "🛑 Encerrando os serviços..."
    if [ -n "$BACKEND_PID" ]; then kill "$BACKEND_PID" 2>/dev/null; fi
    if [ -n "$FRONTEND_PID" ]; then kill "$FRONTEND_PID" 2>/dev/null; fi
    exit 0
}

trap cleanup SIGINT SIGTERM

# Aguarda os processos
wait "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
