# Database reset (final tests)

Resets the **Stays assessment** database (`stays_assessment`) to a clean sandbox state for end-to-end testing.

> This service uses **PostgreSQL** (`pg`), not MongoDB/Mongoose.

## What it does

1. **Hard cleanup** — removes all bookings, workflow sessions, notifications, flow registry rows, and related data.
2. **Users** — keeps only two sandbox accounts:
   - `user_host_01` (host)
   - `user_guest_01` (guest)
3. **Listings** — creates exactly three published listings for `user_host_01`: one home, one experience, one service.
4. **No active bookings** — database is empty and ready for manual or automated tests.

Optional: if `FLOW_ORCHESTRATOR_DATABASE_URL` is set, linked flow instances are removed from the orchestrator DB as well.

## Prerequisites

- PostgreSQL running (see repo sandbox docs; default port `5433`).
- `.env` in `services/assessment/04-stays/` with `STAYS_DATABASE_URL` (copy from `.env.example`).

Stop the Stays API before resetting if it is running, to avoid connection conflicts.

## Run

From `services/assessment/04-stays`:

```bash
node scripts/db-reset.js
```

Or:

```bash
npm run db:reset-test
```

## Backup

See **[BACKUP_RUNBOOK.md](../BACKUP_RUNBOOK.md)** for PostgreSQL + `uploads/` backup/restore.

Quick backup:

```bash
npm run backup
# or: bash scripts/backup.sh
```

## Login after reset

| Role  | Username        | Password     |
|-------|-----------------|--------------|
| Host  | `user_host_01`  | `stays-demo` |
| Guest | `user_guest_01` | `stays-demo` |

Emails (`host@test.stays.sandbox`, `guest@test.stays.sandbox`) are fake sandbox addresses only.

## Security

- No real user data or production credentials.
- Uses local `.env` only; do not commit secrets.
