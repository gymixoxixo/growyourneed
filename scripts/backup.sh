#!/usr/bin/env bash
# EduFlow Pro - Database Backup Script
# Usage: ./scripts/backup.sh [sqlite|pg]

set -euo pipefail

TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="./backups"
mkdir -p "$BACKUP_DIR"

DB_CLIENT="${DB_CLIENT:-sqlite3}"

if [ "${1:-$DB_CLIENT}" = "pg" ]; then
  if [ -z "${PG_CONNECTION_STRING:-}" ]; then
    echo "Error: PG_CONNECTION_STRING is not set" >&2
    exit 1
  fi
  BACKUP_FILE="$BACKUP_DIR/eduflow_pg_$TIMESTAMP.sql.gz"
  pg_dump "$PG_CONNECTION_STRING" | gzip > "$BACKUP_FILE"
  echo "PostgreSQL backup saved to $BACKUP_FILE"
else
  SQLITE_DB="./school.db"
  if [ ! -f "$SQLITE_DB" ]; then
    echo "Error: SQLite database not found at $SQLITE_DB" >&2
    exit 1
  fi
  BACKUP_FILE="$BACKUP_DIR/eduflow_sqlite_$TIMESTAMP.db"
  # Use SQLite backup API via the .backup command for WAL-safe copy
  sqlite3 "$SQLITE_DB" ".backup '$BACKUP_FILE'"
  echo "SQLite backup saved to $BACKUP_FILE"
fi

# Prune backups older than 30 days
find "$BACKUP_DIR" -name "eduflow_*" -mtime +30 -delete 2>/dev/null || true
echo "Old backups pruned (>30 days)."
