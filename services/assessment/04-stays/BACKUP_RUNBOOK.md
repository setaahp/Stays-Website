# Stays — Backup & Restore Runbook

Operational guide for backing up the **Stays assessment API** PostgreSQL database and the **local `uploads/`** media folder.

This service stores host/listing/wizard photos on **local disk** (`services/assessment/04-stays/uploads`), not on CDN/S3. Without regular backups, those files are lost when the VM is rebuilt, the folder is deleted, or you clone the repo on a new machine.

> **Scope today:** documented backup/restore for DB + local uploads. Moving media to CDN/object storage is a separate project and is **out of scope** for this runbook.

---

## Prerequisites

| Item | Notes |
|------|--------|
| `.env` | Copy from `.env.example` → `services/assessment/04-stays/.env` |
| `STAYS_DATABASE_URL` | Required — same variable used by `src/db.ts` (`getDatabaseUrl()`) |
| **Local sandbox** | Docker + `npm run sandbox:up` (repo root). No host `pg_dump` needed — script auto-uses `docker exec`. |
| **Production** | `pg_dump` / `pg_restore` / `psql` on host **or** set `USE_DOCKER=0` and use TCP URL |
| API stopped (restore only) | Stop the Stays API before restoring DB to avoid open connections |

### Docker sandbox backup (default on dev machines without pg_dump)

| Variable | Default | Purpose |
|----------|---------|---------|
| `STAYS_SANDBOX_PG_CONTAINER` | `integrated-systems-pg-sandbox` | Postgres container from `docker-compose.sandbox.yml` |
| `USE_DOCKER` | *(auto)* | `1` = force docker exec; `0` = force host client; unset = auto-detect |

Auto-detect: if `pg_dump` is **not** on `PATH`, `scripts/backup.sh` runs `pg_dump` inside the container, then `docker cp` the dump to `backups/` on the host.

### Connection string (from project config)

`src/db.ts` reads **`STAYS_DATABASE_URL`** only. Example from `.env.example`:

```env
STAYS_DATABASE_URL=postgresql://postgres:sandbox-dev@127.0.0.1:5433/stays_assessment
```

Parsed components:

| Field | Local sandbox (example) | Production |
|-------|-------------------------|------------|
| User | `postgres` | your DB role |
| Password | `sandbox-dev` | secret |
| Host | `127.0.0.1` | DB host |
| Port | `5433` (sandbox) / `5432` (local default) | DB port |
| Database | **`stays_assessment`** | your DB name |
| Schema | **`stays`** (inside that database) | same |

The app creates/uses database name from the URL path (`stays_assessment`). All application tables live in schema `stays` (see `database/schema.sql`).

---

## 1) Database backup (`pg_dump`)

### Automated (recommended)

```bash
cd services/assessment/04-stays
npm run backup
```

Uses **host `pg_dump`** when installed; otherwise **`docker exec`** on `STAYS_SANDBOX_PG_CONTAINER` (default `integrated-systems-pg-sandbox`).

Force docker:

```bash
USE_DOCKER=1 npm run backup
```

Force host (production with client tools):

```bash
USE_DOCKER=0 npm run backup
```

### One-shot manual backup — host client

From `services/assessment/04-stays` (requires `pg_dump` on PATH):

```bash
set -a && source .env && set +a

STAMP=$(date +%Y-%m-%dT%H%M%S)
mkdir -p backups

pg_dump "$STAYS_DATABASE_URL" \
  --format=custom \
  --no-owner \
  --no-acl \
  --file="backups/stays-db-${STAMP}.dump"
```

### One-shot manual backup — Docker sandbox

When host has no PostgreSQL client (typical Windows dev):

```bash
set -a && source .env && set +a
CONTAINER="${STAYS_SANDBOX_PG_CONTAINER:-integrated-systems-pg-sandbox}"
STAMP=$(date +%Y-%m-%dT%H%M%S)
REMOTE="/tmp/stays-db-${STAMP}.dump"

docker exec -e PGPASSWORD=sandbox-dev "$CONTAINER" \
  pg_dump -U postgres -Fc --no-owner --no-acl -f "$REMOTE" stays_assessment

docker cp "${CONTAINER}:${REMOTE}" "backups/stays-db-${STAMP}.dump"
docker exec "$CONTAINER" rm -f "$REMOTE"
```

*(Password/user/db come from your `.env` URL — example uses sandbox defaults.)*

**Why custom format (`-Fc`)?** Smaller files, parallel restore optional, and `pg_restore` can target a clean database without replaying `CREATE DATABASE`.

### Alternative: plain SQL (human-readable)

```bash
pg_dump "$STAYS_DATABASE_URL" \
  --no-owner \
  --no-acl \
  --file="backups/stays-db-${STAMP}.sql"
```

Restore plain SQL with `psql "$STAYS_DATABASE_URL" -f backups/stays-db-....sql` (see §4).

### Verify dump

```bash
# host
pg_restore --list backups/stays-db-YYYY-MM-DDTHHMMSS.dump | head

# or via docker
docker exec -i "${STAYS_SANDBOX_PG_CONTAINER:-integrated-systems-pg-sandbox}" \
  pg_restore --list < backups/stays-db-YYYY-MM-DDTHHMMSS.dump | head
```

---

## 2) Uploads backup (local disk)

**Path:** `services/assessment/04-stays/uploads/`  
(resolved in code as `MEDIA_UPLOAD_DIR` in `src/lib/mediaStore.ts`)

Media URLs in DB look like `/api/v1/stays/media/files/<key>`. Keys point to files under `uploads/`. **DB backup alone is not enough** — you must backup `uploads/` too.

### Recommended: `tar.gz` (simple, portable)

Same machine or copy to backup storage:

```bash
cd services/assessment/04-stays
STAMP=$(date +%Y-%m-%dT%H%M%S)
tar -czf "backups/stays-uploads-${STAMP}.tar.gz" uploads/
```

### Alternative: `rsync` (incremental to another disk/server)

Good for nightly sync to a NAS or backup VM:

```bash
rsync -a --delete \
  services/assessment/04-stays/uploads/ \
  /mnt/backups/stays-uploads/
```

Use `--delete` only if the destination is a dedicated mirror (not a shared folder with other data).

### Recommended schedule

| Environment | DB | Uploads | Retention |
|-------------|-----|---------|-----------|
| **Production** | Daily (automated) | Daily (same window) | 7–30 daily + 4 weekly |
| **Sandbox / staging** | Before destructive tests | Before wipe/redeploy | Last 3 |
| **Local dev** | Optional before `db:reset-test` | Optional if you care about test photos | Manual |

Run backups during low traffic (e.g. 02:00 local). Keep DB dump and uploads archive **paired by timestamp** (the bundled script does this).

---

## 3) Automated backup script

Bundled script runs **DB** (host or docker) + **uploads tar** with matching timestamps:

```bash
cd services/assessment/04-stays
npm run backup
```

Optional:

```bash
BACKUP_DIR=/var/backups/stays USE_DOCKER=1 npm run backup
STAYS_SANDBOX_PG_CONTAINER=my-pg-container npm run backup
```

**Output (example):**

```
backups/stays-db-2026-09-02T103045.dump
backups/stays-uploads-2026-09-02T103045.tar.gz
backups/stays-backup-2026-09-02T103045.manifest.txt
```

Add to cron (Linux production):

```cron
0 2 * * * cd /opt/stays/services/assessment/04-stays && BACKUP_DIR=/var/backups/stays bash scripts/backup.sh >> /var/log/stays-backup.log 2>&1
```

**Windows:** use Git Bash, WSL, or Task Scheduler calling `bash scripts/backup.sh`.

`backups/` is gitignored — do not commit dumps.

---

## 4) Full restore (DB + uploads)

**Warning:** Restore **overwrites** the target database contents and replaces `uploads/`. Test on a copy first.

### 4.1 Stop the API

```bash
# stop dev:stack or the production process manager
npm run dev:stack:stop   # if using local stack
```

### 4.2 Restore database

Pick the `.dump` file from the same backup set as your uploads archive.

Set variables once:

```bash
cd services/assessment/04-stays
set -a && source .env && set +a
CONTAINER="${STAYS_SANDBOX_PG_CONTAINER:-integrated-systems-pg-sandbox}"
DUMP=backups/stays-db-2026-09-02T103045.dump
```

#### Option A — Docker sandbox (no host pg_restore)

```bash
# Reset schema
docker exec -i "$CONTAINER" psql -U postgres -d stays_assessment -v ON_ERROR_STOP=1 <<'SQL'
DROP SCHEMA IF EXISTS stays CASCADE;
CREATE SCHEMA stays;
SQL

# Copy dump into container, restore, remove temp file
REMOTE="/tmp/stays-restore.dump"
docker cp "$DUMP" "${CONTAINER}:${REMOTE}"
docker exec "$CONTAINER" pg_restore \
  -U postgres -d stays_assessment \
  --no-owner --no-acl --schema=stays \
  "$REMOTE"
docker exec "$CONTAINER" rm -f "$REMOTE"
```

#### Option B — Host `pg_restore` (production or host client installed)

`STAYS_DATABASE_URL` must point at the **target** database (e.g. `stays_assessment`).

```bash
psql "$STAYS_DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
DROP SCHEMA IF EXISTS stays CASCADE;
CREATE SCHEMA stays;
SQL

pg_restore \
  --dbname="$STAYS_DATABASE_URL" \
  --no-owner \
  --no-acl \
  --schema=stays \
  "$DUMP"
```

#### Option C — restore to a fresh empty database (host)

Useful for disaster-recovery drill on a new DB name:

```bash
# Create empty DB (connect to postgres maintenance DB)
MAINT=$(node -e "
  const u = new URL(process.env.STAYS_DATABASE_URL);
  u.pathname = '/postgres';
  console.log(u.toString());
")
psql "$MAINT" -c "DROP DATABASE IF EXISTS stays_assessment_restore;"
psql "$MAINT" -c "CREATE DATABASE stays_assessment_restore;"

RESTORE_URL=$(node -e "
  const u = new URL(process.env.STAYS_DATABASE_URL);
  u.pathname = '/stays_assessment_restore';
  console.log(u.toString());
")

pg_restore --dbname="$RESTORE_URL" --no-owner --no-acl "$DUMP"
# Point STAYS_DATABASE_URL at stays_assessment_restore temporarily to verify, then swap.
```

#### Option D — plain SQL file

```bash
psql "$STAYS_DATABASE_URL" -v ON_ERROR_STOP=1 -f backups/stays-db-2026-09-02T103045.sql
```

### 4.3 Restore uploads

```bash
cd services/assessment/04-stays
ARCHIVE=backups/stays-uploads-2026-09-02T103045.tar.gz

# Safety: move aside current uploads
mv uploads "uploads.bak.$(date +%s)" 2>/dev/null || true

tar -xzf "$ARCHIVE" -C .
# restores ./uploads/...
```

### 4.4 Start API and smoke test

```bash
npm run dev:stack   # or production start command
```

Verify:

1. Login works (`/api/v1/stays/auth/login`).
2. Open a listing that had photos — images load from `/api/v1/stays/media/files/...`.
3. Optional: `npm run media:orphans` — reports DB/disk sync issues.

---

## 5) Local restore drill (sandbox)

Use this checklist after `bash scripts/backup.sh` on a machine with sandbox Postgres running (`npm run sandbox:up` from monorepo root, port **5433**).

1. Create backup: `bash scripts/backup.sh`
2. Note file names in `backups/`
3. Make a trivial change (e.g. insert a test row or upload one photo via wizard)
4. Stop API
5. Run §4.2 + §4.3 with the noted files
6. Start API — confirm pre-change state returned

If backup fails with “container is not running”, start sandbox: `npm run sandbox:up` (repo root).

---

## 6) Known risk — local uploads

- Photos for listings, wizard steps, and avatars referenced as `/api/v1/stays/media/files/<key>` exist **only** under `uploads/` on the API host.
- Git does **not** track `uploads/*` (see `.gitignore`).
- Redeploying code, resizing a disk, or provisioning a new server **without** restoring `uploads/` breaks image URLs even if PostgreSQL is restored correctly.
- **Mitigation today:** daily paired backups (DB + uploads) and off-host copy of `backups/`.
- **Long-term fix (out of scope):** object storage (S3/Cloudinary) + CDN URLs in DB.

---

## 7) What this runbook does *not* cover

| Item | Notes |
|------|--------|
| `FLOW_ORCHESTRATOR_DATABASE_URL` | Separate DB for workflow monitor — backup separately if you rely on it |
| SSO / platform auth DB | Not part of Stays service |
| Secrets in `.env` | Back up `.env` via your secret manager, not in git |
| `publishGates.ts` / wizard code | Unrelated to backup |

---

## Quick reference

```bash
# Backup (auto: docker if no host pg_dump)
npm run backup

# Restore DB via docker sandbox
CONTAINER="${STAYS_SANDBOX_PG_CONTAINER:-integrated-systems-pg-sandbox}"
DUMP=backups/stays-db-TIMESTAMP.dump
docker exec -i "$CONTAINER" psql -U postgres -d stays_assessment -c "DROP SCHEMA IF EXISTS stays CASCADE; CREATE SCHEMA stays;"
docker cp "$DUMP" "${CONTAINER}:/tmp/restore.dump"
docker exec "$CONTAINER" pg_restore -U postgres -d stays_assessment --no-owner --no-acl --schema=stays /tmp/restore.dump
docker exec "$CONTAINER" rm -f /tmp/restore.dump

# Restore uploads (host)
tar -xzf backups/stays-uploads-TIMESTAMP.tar.gz -C services/assessment/04-stays
```
