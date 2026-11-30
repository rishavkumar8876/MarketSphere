#!/usr/bin/env bash
set -euo pipefail

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="${BACKUP_DIR:-./backups}"
mkdir -p "$BACKUP_DIR"

PGHOST="${POSTGRES_HOST:-localhost}"
PGPORT="${POSTGRES_PORT:-5432}"
PGUSER="${POSTGRES_USER:-marketsphere}"
PGDATABASE="${POSTGRES_DB:-marketsphere}"

OUT_FILE="${BACKUP_DIR}/marketsphere_${TIMESTAMP}.sql.gz"
pg_dump -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$PGDATABASE" | gzip > "$OUT_FILE"
echo "Backup written to $OUT_FILE"
