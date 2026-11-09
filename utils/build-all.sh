#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==================================================="
echo "🏗️  Compilando todos os projetos (Build)"
echo "==================================================="

echo ""
echo "👉 [1/3] Compilando Haxan-Party-BackEnd (Typecheck)..."
cd "$ROOT_DIR/Haxan-Party-BackEnd"
npm run typecheck

echo ""
echo "👉 [2/3] Compilando Haxan-Party-WEB..."
cd "$ROOT_DIR/Haxan-Party-WEB"
npm run build

echo ""
echo "👉 [3/3] Compilando Haxan-Party-APP..."
cd "$ROOT_DIR/Haxan-Party-APP"
npm run build

echo ""
echo "✅ Build de todos os projetos finalizado com sucesso!"

