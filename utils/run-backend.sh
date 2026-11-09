#!/usr/bin/env bash
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "🚀 Iniciando Haxan-Party-BackEnd..."
cd "$ROOT_DIR/Haxan-Party-BackEnd"
npm run dev

