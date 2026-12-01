# HomeCafe

An online marketplace where anyone can open a virtual home café: create a menu,
manage orders, and sell homemade food to nearby customers.

## Monorepo Layout

```
homecafe/
├── backend/     Node.js + Express REST API (SQL Server via Prisma)
└── frontend/    React + Vite single-page app
```

Each half has its own `package.json`, `.env`, and dependency tree — they are
deployed as two separate services (e.g. API on a Node host, frontend as a
static build behind a CDN/reverse proxy).

See `backend/README.md` and `frontend/README.md` (added in later phases) for
service-specific instructions. Phase-by-phase implementation notes live in
`docs/` as the project grows.

## Local Development (Phase 1 scope)

At this stage only the **structure and configuration** exist — no working
routes yet. From Phase 2 onward you will run:

```
cd backend && npm install && npm run dev
cd frontend && npm install && npm run dev
```
