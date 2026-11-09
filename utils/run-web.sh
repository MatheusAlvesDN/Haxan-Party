#!/usr/bin/env bash
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
echo "🚀 Iniciando Haxan-Party-WEB..."
cd "$ROOT_DIR/Haxan-Party-WEB"
npm run dev

