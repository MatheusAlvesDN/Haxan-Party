#!/usr/bin/env bash
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
export CLOUDFLARE_API_TOKEN="cfut_VFipLxSo2qhhv7SIr9dgezGo29ZDZ1a1FTvVr9kP82313fad"
export CLOUDFLARE_ACCOUNT_ID="35c1a2a02bb0619469f5c89ffe75bc51"
echo "🚀 Iniciando Haxan-Party-BackEnd (Cloudflare D1 Remoto)..."
cd "$ROOT_DIR/Haxan-Party-BackEnd"
npm run dev
