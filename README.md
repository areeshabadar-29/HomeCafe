# HomeCafe — Multi-Tenant Home Kitchen SaaS

HomeCafe connects neighborhood home cooks with nearby customers through unique `/cafe/{slug}` storefronts, location-based discovery, live order tracking, an owner Order Rail, server-enforced subscription tiers (`Free`, `Basic`, `Pro`), and a Super Admin governance console.

## Tech Stack
- **Frontend**: React 18, Vite, React Router DOM, Axios
- **Backend**: Node.js, Express, Prisma ORM, Zod, JWT + `bcryptjs`
- **Database**: Microsoft SQL Server (SSMS compatible) with an automatic in-memory fallback when `DATABASE_URL` is omitted

---

## Running with SQL Server & SSMS (Laptop Setup)

1. **Create the database in SSMS**:
   Open SQL Server Management Studio (SSMS), connect to your local SQL Server instance, and run:
   ```sql
   CREATE DATABASE HomeCafe;
   ```
   Ensure TCP/IP is enabled in **SQL Server Configuration Manager** (port `1433`) and Mixed Mode (SQL Server + Windows Authentication) is enabled if using a SQL login (`sa` or a dedicated app user).

2. **Configure environment variables**:
   Create a `.env` file in the project root (or `backend/.env`) based on `.env.example`:
   ```env
   DATABASE_URL="sqlserver://localhost:1433;database=HomeCafe;user=sa;password=YOUR_PASSWORD;encrypt=true;trustServerCertificate=true"
   JWT_ACCESS_SECRET="replace-with-a-long-random-secret"
   JWT_REFRESH_SECRET="replace-with-another-long-random-secret"
   PORT=3000
   CLIENT_URL=http://localhost:3000
   ```
   *(If using a named instance like `SQLEXPRESS`, specify `instanceName=SQLEXPRESS` or its port in `DATABASE_URL`.)*

3. **Push schema & seed SQL Server**:
   ```bash
   npm install
   cd backend
   npx prisma generate
   npx prisma db push
   node prisma/seed.js
   ```
   You can now inspect all tables (`users`, `cafes`, `categories`, `foods`, `orders`, `order_items`, `subscriptions`, `subscription_payments`, `promotions`) directly in SSMS.

4. **Start the app**:
   From the project root:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

5. **Claim Super Admin**:
   Visit `/admin` (or `/login` → **Super Admin Setup**) on first run to claim your Super Admin account, or set `SUPER_ADMIN_EMAIL` and `SUPER_ADMIN_PASSCODE` in `.env`.
