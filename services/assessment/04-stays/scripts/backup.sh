#!/usr/bin/env bash
# Stays assessment — database + local uploads backup.
#
# DB backup modes (first match wins):
#   USE_DOCKER=1     — pg_dump via docker exec + docker cp
#   USE_DOCKER=0     — pg_dump on host (requires client tools)
#   (unset)          — auto: host pg_dump if available, else docker
#
# Usage (from services/assessment/04-stays):
#   bash scripts/backup.sh
#   USE_DOCKER=1 bash scripts/backup.sh
#   BACKUP_DIR=/var/backups/stays bash scripts/backup.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVICE_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$SERVICE_ROOT"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

if [[ -z "${STAYS_DATABASE_URL:-}" ]]; then
  echo "ERROR: STAYS_DATABASE_URL is required (set in .env — see .env.example)" >&2
  exit 1
fi

STAYS_SANDBOX_PG_CONTAINER="${STAYS_SANDBOX_PG_CONTAINER:-integrated-systems-pg-sandbox}"

# Parse postgresql://user:pass@host:port/dbname (sandbox URLs are plain ASCII)
parse_database_url() {
  local url="${STAYS_DATABASE_URL#postgresql://}"
  local userpass="${url%%@*}"
  local hostpart="${url#*@}"
  PGUSER="${userpass%%:*}"
  PGPASSWORD="${userpass#*:}"
  PGDATABASE="${hostpart#*/}"
  PGDATABASE="${PGDATABASE%%\?*}"
  if [[ -z "$PGUSER" || -z "$PGDATABASE" ]]; then
    echo "ERROR: could not parse STAYS_DATABASE_URL" >&2
    exit 1
  fi
}

parse_database_url

resolve_backup_mode() {
  case "${USE_DOCKER:-}" in
    1 | true | TRUE | yes | YES) echo docker; return ;;
    0 | false | FALSE | no | NO) echo host; return ;;
  esac
  if command -v pg_dump >/dev/null 2>&1; then
    echo host
  else
    echo docker
  fi
}

container_running() {
  docker inspect -f '{{.State.Running}}' "$STAYS_SANDBOX_PG_CONTAINER" 2>/dev/null | grep -q true
}

backup_db_host() {
  local out_file="$1"
  if ! command -v pg_dump >/dev/null 2>&1; then
    echo "ERROR: pg_dump not found on host. Set USE_DOCKER=1 or install PostgreSQL client tools." >&2
    exit 1
  fi
  echo "[backup] database (host pg_dump) -> $out_file"
  pg_dump "$STAYS_DATABASE_URL" \
    --format=custom \
    --no-owner \
    --no-acl \
    --file="$out_file"
}

backup_db_docker() {
  local out_file="$1"
  local stamp="$2"
  local remote="/tmp/stays-db-${stamp}.dump"

  if ! command -v docker >/dev/null 2>&1; then
    echo "ERROR: docker not found. Install Docker or PostgreSQL client tools (USE_DOCKER=0)." >&2
    exit 1
  fi
  if ! container_running; then
    echo "ERROR: container '$STAYS_SANDBOX_PG_CONTAINER' is not running." >&2
    echo "       Start sandbox: npm run sandbox:up (from repo root)" >&2
    exit 1
  fi

  echo "[backup] database (docker exec $STAYS_SANDBOX_PG_CONTAINER) -> $out_file"
  docker exec -e PGPASSWORD="$PGPASSWORD" "$STAYS_SANDBOX_PG_CONTAINER" \
    pg_dump -U "$PGUSER" \
    --format=custom \
    --no-owner \
    --no-acl \
    --file="$remote" \
    "$PGDATABASE"

  docker cp "${STAYS_SANDBOX_PG_CONTAINER}:${remote}" "$out_file"
  docker exec "$STAYS_SANDBOX_PG_CONTAINER" rm -f "$remote"
}

BACKUP_MODE="$(resolve_backup_mode)"
STAMP="$(date +%Y-%m-%dT%H%M%S)"
BACKUP_DIR="${BACKUP_DIR:-$SERVICE_ROOT/backups}"
mkdir -p "$BACKUP_DIR"

DB_FILE="$BACKUP_DIR/stays-db-${STAMP}.dump"
UPLOADS_FILE="$BACKUP_DIR/stays-uploads-${STAMP}.tar.gz"
MANIFEST="$BACKUP_DIR/stays-backup-${STAMP}.manifest.txt"

if [[ "$BACKUP_MODE" == docker ]]; then
  backup_db_docker "$DB_FILE" "$STAMP"
else
  backup_db_host "$DB_FILE"
fi

echo "[backup] uploads -> $UPLOADS_FILE"
if [[ -d uploads ]]; then
  tar -czf "$UPLOADS_FILE" -C "$SERVICE_ROOT" uploads
else
  echo "[backup] uploads/ missing — creating empty archive"
  mkdir -p uploads
  tar -czf "$UPLOADS_FILE" -C "$SERVICE_ROOT" uploads
fi

{
  echo "stays-backup manifest"
  echo "created_at=$STAMP"
  echo "service_root=$SERVICE_ROOT"
  echo "backup_mode=$BACKUP_MODE"
  echo "pg_container=${STAYS_SANDBOX_PG_CONTAINER}"
  echo "database=$PGDATABASE (schema stays, from STAYS_DATABASE_URL)"
  echo "db_file=$(basename "$DB_FILE")"
  echo "uploads_file=$(basename "$UPLOADS_FILE")"
  if command -v wc >/dev/null 2>&1; then
    echo "db_bytes=$(wc -c < "$DB_FILE" | tr -d ' ')"
    echo "uploads_bytes=$(wc -c < "$UPLOADS_FILE" | tr -d ' ')"
  fi
} >"$MANIFEST"

echo "[backup] done"
echo "  $DB_FILE"
echo "  $UPLOADS_FILE"
echo "  $MANIFEST"
