# HomeCafe — Multi-Tenant Home Kitchen SaaS Platform

HomeCafe connects neighborhood home cooks with students, commuters, and families through personalized `/cafe/{slug}` storefronts (with interactive 3D café scenes), location-based discovery, live Socket.IO order tracking & chat, an owner kitchen dashboard with English/Urdu voice menu entry, two-tier driver delivery workflows, server-enforced SaaS subscription tiers (`Free`, `Basic`, `Pro`), and a Super Admin governance console.

---

## Documentation Index

- **[API Reference](docs/API_REFERENCE.md)** — All REST routes, roles, and example payloads
- **[Security Architecture & OWASP Matrix](docs/SECURITY.md)** — Full-stack security controls & efficiency design
- **[Cloud Deployment Guide (Neon + Render + Netlify)](docs/DEPLOYMENT.md)** — Step-by-step free 3-tier deployment
- **[5-Minute Live Demo Script](docs/DEMO_SCRIPT.md)** — Step-by-step walkthrough (`Customer → Owner → Driver → Admin`)
- **[Known Limitations & Roadmap](docs/KNOWN_LIMITATIONS.md)** — Honest engineering scope & production trade-offs

---

## Tech Stack

- **Frontend**: React 18, Vite 5 (`vite-plugin-pwa`, Rollup `manualChunks`, `React.lazy`), React Router 6, Three.js (3D Café Studio), Leaflet (`react-leaflet`), Socket.IO Client, Axios, Vitest + React Testing Library
- **Backend**: Node.js, Express 4, Prisma ORM 5 (`engineType = "binary"`), Socket.IO 4, Zod, JWT + rotating hashed refresh tokens, `bcryptjs`, Helmet (strict CSP + `X-Frame-Options`), `multer` 2.x + binary magic-byte upload verification, Jest + Supertest
- **Database**: Microsoft SQL Server (SSMS compatible) with versioned Prisma migrations, SQL Server `CHECK` constraints, unique `(cafeId, orderNumber)` enforcement, and filtered query indexes
- **CI / E2E**: GitHub Actions (`.github/workflows/ci.yml`) + Playwright E2E (`e2e/homecafe.spec.js`)

---

## Canonical Ports & Environment Setup

All docs and configs use one consistent port pairing:
- **Backend API & Socket.IO**: `http://localhost:3000` (`PORT=3000`)
- **Frontend Dev Server (Vite)**: `http://localhost:3001` (`CLIENT_URL=http://localhost:3001`)

### 1. Create the database & least-privilege DB user (SQL Server / Neon)

Open SQL Server Management Studio (SSMS), connect to your local SQL Server instance, and run:

```sql
CREATE DATABASE homecafe;
```

Then create a dedicated **least-privilege application user** (`homecafe_app`, granted strictly `db_datareader` + `db_datawriter` on `homecafe` only — never `sa` / `sysadmin`) using **[backend/prisma/create-least-privilege-user.sql](backend/prisma/create-least-privilege-user.sql)** (which includes scripts for both SQL Server and Neon PostgreSQL).

Make sure **TCP/IP** is enabled on port `1433` in SQL Server Configuration Manager and Mixed Mode authentication is enabled.

### 2. Configure environment variables

Copy `backend/.env.example` to `backend/.env` (and optionally root `.env.example` to `.env`):

```env
PORT=3000
NODE_ENV=development
CLIENT_URL=http://localhost:3001
USE_MOCK_DB=false
DATABASE_URL="sqlserver://localhost:1433;database=homecafe;user=homecafe_app;password=YOUR_APP_DB_PASSWORD;encrypt=true;trustServerCertificate=true"
JWT_ACCESS_SECRET=replace-with-a-long-random-secret
JWT_REFRESH_SECRET=replace-with-another-long-random-secret
SUPER_ADMIN_SETUP_SECRET=replace-with-one-time-admin-setup-secret
PAYMENT_PROVIDER=sandbox
AI_PROVIDER=mock
```

> **Fail-loud database behavior**: If `DATABASE_URL` is set and Prisma fails to connect, the backend throws on startup rather than silently falling back to an in-memory store. Set `USE_MOCK_DB=true` explicitly only when running without SQL Server.

### 3. Install, migrate, generate Prisma Client, and seed

```bash
npm install
cd backend
npx prisma migrate deploy
npx prisma generate
node prisma/seed.js
```

> `prisma/seed.js` is **100% idempotent** — running `node prisma/seed.js` multiple times updates existing demo records safely without duplicate-key errors.

### 4. Start the application (two terminals)

- **Terminal 1 — Backend (`http://localhost:3000`)**:
  ```bash
  cd backend
  npm run dev
  ```
- **Terminal 2 — Frontend (`http://localhost:3001`)**:
  ```bash
  cd frontend
  npm run dev
  ```

Open **`http://localhost:3001`** in your browser. Vite proxies `/api`, `/uploads`, and `/socket.io` directly to `http://127.0.0.1:3000`.

---

## Seeded Demo Accounts (All Stakeholders Ready for Exam)

All seeded accounts share the password **`HomeCafeDemo!2026`**:

| Role | Name | Email | What's Pre-Loaded for Demo |
| --- | --- | --- | --- |
| **Super Admin** | Areesha Admin | `admin@homecafe.local` | Full `/admin` console (area overview, kitchen suspend/approve, pending driver approval) |
| **Owner (PRO)** | Sana Malik | `sana@homecafe.local` | **Sana's Kitchen** (`/cafe/sanas-kitchen`), PRO 3D Café (street lamp, fairy lights, neon sign), `HOME15`/`STUDENT10` promos, 35% surplus deal, orders in every stage, Best Chef of the Month |
| **Owner (BASIC)** | Amna Tariq | `amna@homecafe.local` | **Amna's Tiffin House** (`/cafe/amnas-tiffin-house`), BASIC 3D Café, student meals under Rs 300, 30% surplus deal, active Tiffin Passes |
| **Owner (FREE)** | Bilal Ahmed | `bilal@homecafe.local` | **Warm Crumb Bakery** (`/cafe/warm-crumb-bakery`), FREE 30-order plan meter (ready to demo live upgrade to Basic/Pro!) |
| **Owner (Empty)** | Nadia Chef | `newchef@homecafe.local` | **Nadia's New Kitchen** (`/cafe/nadias-new-kitchen`), freshly opened with **0 dishes** (add 1+ dish anytime) |
| **Customer 1** | Hira Khan | `hira@homecafe.local` | 2 saved Gulberg/DHA GPS addresses, Weekly 5-Meal Tiffin Pass, active orders, live Owner & Driver chats, follows & reviews |
| **Customer 2** | Zainab Student | `zainab@homecafe.local` | Johar Town hostel address, Monthly 20-Meal Tiffin Pass, JazzCash & Easypaisa sandbox orders, reviews |
| **Driver (Approved)** | Hamza Rider | `rider@homecafe.local` | Globally **APPROVED** (`BIKE · LEB-4821`), online in Gulberg, 2 READY pool orders + ASSIGNED (proposed fee & chat) + PICKED_UP (live map) + DELIVERED |
| **Driver (Pending)** | Kamran Express | `driver2@homecafe.local` | **PENDING** global approval (`SCOOTER · LEC-9024`), approved for Sana's Kitchen only (demos two-tier approval & Super Admin approval!) |

---

## Database Schema & ER Diagram

```mermaid
erDiagram
    User ||--o| Cafe : owns
    User ||--o| DriverProfile : has_profile
    User ||--o{ Address : saves
    User ||--o{ Order : places
    User ||--o{ DeliveryAssignment : delivers
    User ||--o{ Review : writes
    User ||--o{ Notification : receives
    User ||--o{ TiffinPass : subscribes
    User ||--o{ Follow : follows
    User ||--o{ Favorite : favorites
    User ||--o{ Message : sends

    Cafe ||--o{ Category : organizes
    Cafe ||--o{ Food : serves
    Cafe ||--o{ Order : fulfills
    Cafe ||--o| Subscription : has_plan
    Cafe ||--o{ SubscriptionPayment : pays
    Cafe ||--o{ Promotion : offers
    Cafe ||--o{ Review : receives
    Cafe ||--o{ DriverCafeApproval : approves
    Cafe ||--o{ TiffinPass : provides

    Category ||--o{ Food : groups
    DriverProfile ||--o{ DriverCafeApproval : approved_for

    Order ||--|{ OrderItem : contains
    Food ||--o{ OrderItem : ordered_in
    Order ||--o| DeliveryAssignment : assigned_to
    Order ||--o{ Conversation : has_chats
    Order ||--o{ Review : rated_by
    Conversation ||--o{ Message : contains
```

Key database integrity features (enforced in `backend/prisma/migrations/`):
- **Unique `(cafeId, orderNumber)`** index paired with atomic `Cafe.orderNumberSeq` counter + `P2002` conflict retry.
- **SQL Server `CHECK` constraints** on `users.role`, `users.defaultPaymentMethod`, `orders.status`, `orders.paymentMethod`, `orders.paymentStatus`, `orders.fulfillmentType`, `cafes.status`, and `driver_profiles.approvalStatus`.
- **Filtered query indexes** on `orders(cafeId)`, `orders(customerId)`, `orders(status)`, `orders(cafeId, status)`, `reviews(cafeId)`, `reviews(foodId)`, `foods(cafeId, isEnabled)`, and `notifications(userId, isRead)`.

---

## Testing, Formatting & CI

```bash
# Backend ESLint + full Jest/Supertest suite (security, transitions, drivers, chat, concurrency, payments)
cd backend
npm run lint
npm test

# Real SQL Server Prisma integration suite (verifies live CHECK constraints, unique keys & rollbacks)
cd backend
npm run test:real-db

# Frontend ESLint + Vitest & React Testing Library + Production Bundle Build
cd frontend
npm run lint
npm test
npm run build

# End-to-End Playwright test (Register -> Place Order -> Owner Accept)
npx playwright test

# Code formatting with Prettier
cd frontend
npm run format:check
```

---

## Troubleshooting (Windows, Prisma & Node.js)

1. **Prisma `EPERM` DLL lock or Node 26 silent crashes on Windows**
   - `backend/prisma/schema.prisma` is pinned to `engineType = "binary"` (`query-engine-windows.exe`) instead of the N-API `.dll.node` library, preventing both Node 26 native ABI crashes and Windows file-lock errors during `npx prisma generate`.
   - If `npx prisma generate` ever fails because a previous `node` process is running, stop `npm run dev` first and re-run `npx prisma generate`.
2. **Port `3000` returns `401` on public `/browse` or connects to another app**
   - Another local server listening on IPv6 `[::]:3000` can hijack `localhost:3000` on Windows. `frontend/vite.config.js` explicitly proxies to `http://127.0.0.1:3000` (IPv4) to avoid this conflict.
   - Confirm HomeCafe's backend printed `HomeCafe API + Socket.IO listening on http://0.0.0.0:3000`.
3. **Prisma migration error `P3019` on SQL Server**
   - Prisma 5 requires `provider = "mssql"` inside `backend/prisma/migrations/migration_lock.toml` (already configured).
   - If you previously used `prisma db push` on an existing local database, mark the baseline once with `npx prisma migrate resolve --applied 20261221000000_init`, then run `npx prisma migrate deploy`.
4. **Voice mic turns on but doesn't hear speech**
   - Open Windows **Settings → System → Sound → Input** and verify the input bar moves when speaking (if using a headset or disabled internal mic, select the active microphone).
   - In Chrome/Edge, click the lock/tune icon next to `localhost:3001` → allow **Microphone**.
   - Use **Chrome or Edge** (Web Speech API is supported natively; Firefox requires the built-in text fallback input).
