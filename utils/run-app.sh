#!/usr/bin/env bash
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "🚀 Iniciando Haxan-Party-APP (Dev Server)..."
cd "$ROOT_DIR/Haxan-Party-APP"
npm run dev

