#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/Haxan-Party-BackEnd"

DB_NAME="${1:-haxan-party}"
SQL_FILE="${2:-d1_seed.sql}"

export CLOUDFLARE_API_TOKEN="cfut_VFipLxSo2qhhv7SIr9dgezGo29ZDZ1a1FTvVr9kP82313fad"
export CLOUDFLARE_ACCOUNT_ID="35c1a2a02bb0619469f5c89ffe75bc51"

echo "==================================================="
echo "☁️  Executando SQL no Cloudflare D1 (REMOTO)"
echo "   Banco de dados: $DB_NAME"
echo "   Arquivo: $SQL_FILE"
echo "==================================================="

cd "$BACKEND_DIR"

if [ ! -f "$SQL_FILE" ]; then
    echo "❌ Arquivo $SQL_FILE não encontrado em $BACKEND_DIR!"
    exit 1
fi

npx wrangler d1 execute "$DB_NAME" --remote --file="$SQL_FILE"

echo ""
echo "✅ Execução D1 (REMOTO) concluída com sucesso no banco '$DB_NAME'!"
