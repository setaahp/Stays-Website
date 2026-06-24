# Stays Assessment — Frontend

Airbnb-like UI for homes, experiences, and on-demand services.

**Full guide:** [docs/13-stays-assessment.md](../../../docs/13-stays-assessment.md)

## Quick start

### Via Shell (port 5173)

```bash
# from monorepo root
npm run dev:stack
```

Open **http://localhost:5173/stays** or the **Stays** card on the dashboard.

### Standalone (API + UI)

```bash
cd services/assessment/04-stays
npm run dev:stack
```

**http://127.0.0.1:3024/stays/**

## Ports

| Part | Port | Path |
|------|------|------|
| Shell | 5173 | `/stays` → links to MF |
| MF stays | 3024 | `/stays/` |
| Stays API | 4013 | `/api/v1/stays` |

The MF proxies API calls directly to `:4013` (not through Gateway).

## Demo login

| Login | Password |
|-------|----------|
| `demo_guest` or `guest@stays.demo` | `stays-demo` |
| `demo_host` or `host@stays.demo` | `stays-demo` |

Use the header role switcher to toggle Guest / Host without logging out.

## Seed demo listings

From monorepo root:

```bash
npm run db:seed-fresh
```

Creates 50 homes, 50 experiences, and 50 services.
