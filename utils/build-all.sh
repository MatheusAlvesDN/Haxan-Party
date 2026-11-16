#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "==================================================="
echo "🏗️  Compilando todos os projetos (Build)"
echo "==================================================="

echo ""
echo "👉 [1/4] Compilando Haxan-Party-BackEnd (Typecheck)..."
cd "$ROOT_DIR/Haxan-Party-BackEnd"
npm run typecheck

echo ""
echo "👉 [2/4] Compilando Haxan-Party-WEB..."
cd "$ROOT_DIR/Haxan-Party-WEB"
npm run build

echo ""
echo "👉 [3/4] Compilando Haxan-Party-ADMIN..."
cd "$ROOT_DIR/Haxan-Party-ADMIN"
npm run build

echo ""
echo "👉 [4/4] Compilando Haxan-Party-APP..."
cd "$ROOT_DIR/Haxan-Party-APP"
npm run build

echo ""
echo "✅ Build de todos os projetos finalizado com sucesso!"

