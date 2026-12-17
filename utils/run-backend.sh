#!/usr/bin/env bash
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ -f "$ROOT_DIR/Haxan-Party-BackEnd/.env" ]; then
    set -a
    # shellcheck disable=SC1091
    source "$ROOT_DIR/Haxan-Party-BackEnd/.env"
    set +a
fi
echo "🚀 Iniciando Haxan-Party-BackEnd (Cloudflare D1 Remoto)..."
cd "$ROOT_DIR/Haxan-Party-BackEnd"
npm run dev
