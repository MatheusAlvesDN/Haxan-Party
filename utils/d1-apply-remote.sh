#!/usr/bin/env bash
set -e

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/Haxan-Party-BackEnd"

DB_NAME="${1:-ito-db}"

echo "==================================================="
echo "☁️  Executando Migração Completa D1 (REMOTO / Cloudflare)"
echo "   Banco de dados: $DB_NAME"
echo "   Arquivo: d1_full.sql"
echo "==================================================="

cd "$BACKEND_DIR"

if [ ! -f "d1_full.sql" ]; then
    echo "❌ Arquivo d1_full.sql não encontrado em $BACKEND_DIR!"
    exit 1
fi

npx wrangler d1 execute "$DB_NAME" --remote --file=d1_full.sql

echo ""
echo "✅ Migração D1 (REMOTO) concluída com sucesso no banco '$DB_NAME'!"

