#!/usr/bin/env bash

# Diretório raiz do projeto
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==================================================="
echo "🚀 Iniciando todos os serviços do Häxan Party"
echo "==================================================="
echo "  - BackEnd: http://localhost:9999 (Cloudflare D1 Remoto)"
echo "  - Web:     http://localhost:9998"
echo "  - Admin:   http://localhost:9997"
echo "  - App:     http://localhost:5174 (ou porta subsequente)"
echo "Pressione Ctrl+C para encerrar todos os processos."
echo "==================================================="

# Autenticação Cloudflare D1 Remoto (Workers + D1)
export CLOUDFLARE_API_TOKEN="cfut_VFipLxSo2qhhv7SIr9dgezGo29ZDZ1a1FTvVr9kP82313fad"
export CLOUDFLARE_ACCOUNT_ID="35c1a2a02bb0619469f5c89ffe75bc51"

# 1. Verificação de dependências
for dir in "Haxan-Party-BackEnd" "Haxan-Party-WEB" "Haxan-Party-ADMIN" "Haxan-Party-APP"; do
    if [ ! -d "$ROOT_DIR/$dir/node_modules" ]; then
        echo "📦 Instalando dependências de $dir..."
        (cd "$ROOT_DIR/$dir" && npm install)
    fi
done

# 2. Inicialização dos serviços
cd "$ROOT_DIR/Haxan-Party-BackEnd"
npm run dev &
BACKEND_PID=$!

cd "$ROOT_DIR/Haxan-Party-WEB"
npm run dev &
WEB_PID=$!

cd "$ROOT_DIR/Haxan-Party-ADMIN"
npm run dev &
ADMIN_PID=$!

cd "$ROOT_DIR/Haxan-Party-APP"
npm run dev &
APP_PID=$!

# Função segura para encerramento (sem recursão)
cleanup() {
    trap - SIGINT SIGTERM EXIT
    echo ""
    echo "🛑 Encerrando todos os serviços..."
    if [ -n "$BACKEND_PID" ]; then kill "$BACKEND_PID" 2>/dev/null; fi
    if [ -n "$WEB_PID" ]; then kill "$WEB_PID" 2>/dev/null; fi
    if [ -n "$ADMIN_PID" ]; then kill "$ADMIN_PID" 2>/dev/null; fi
    if [ -n "$APP_PID" ]; then kill "$APP_PID" 2>/dev/null; fi
    exit 0
}

trap cleanup SIGINT SIGTERM

# Aguarda os processos
wait "$BACKEND_PID" "$WEB_PID" "$ADMIN_PID" "$APP_PID" 2>/dev/null || true
