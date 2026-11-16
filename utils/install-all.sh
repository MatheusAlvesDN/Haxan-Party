#!/usr/bin/env bash
set -e

# Diretório raiz do projeto
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==================================================="
echo "📦 Instalando dependências de todos os módulos"
echo "==================================================="

echo ""
echo "👉 [1/4] Haxan-Party-BackEnd..."
cd "$ROOT_DIR/Haxan-Party-BackEnd"
npm install

echo ""
echo "👉 [2/4] Haxan-Party-WEB..."
cd "$ROOT_DIR/Haxan-Party-WEB"
npm install

echo ""
echo "👉 [3/4] Haxan-Party-ADMIN..."
cd "$ROOT_DIR/Haxan-Party-ADMIN"
npm install

echo ""
echo "👉 [4/4] Haxan-Party-APP..."
cd "$ROOT_DIR/Haxan-Party-APP"
npm install

echo ""
echo "✅ Todas as dependências foram instaladas com sucesso!"

