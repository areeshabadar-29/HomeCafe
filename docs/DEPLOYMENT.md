# HomeCafe Cloud Deployment Guide (Neon + Render + Netlify)

This 3-tier deployment is **100% free** (no credit card required), preserves your local SQL Server setup untouched, and gives you a live HTTPS PWA URL + real-time Socket.IO backend + persistent cloud PostgreSQL database pre-seeded with all 9 exam accounts.

---

## Step 1 — Create Free PostgreSQL Database on Neon (`https://neon.tech`)

1. Sign in to **Neon.tech** with GitHub.
2. Click **New Project** → name it `homecafe` → choose the closest region → **Create project**.
3. Copy the **Connection String** (make sure it starts with `postgresql://` and ends with `?sslmode=require`).
   - Example: `postgresql://neondb_owner:xxxx@ep-cool-sky.aws.neon.tech/neondb?sslmode=require`

---

## Step 2 — Deploy Backend API (Choose Vercel for 100% Zero-Card, OR Render for Socket.IO)

### Option 2A (100% Zero-Card, Fastest Cold Starts): Vercel (`https://vercel.com`)
1. Sign in to **Vercel** with GitHub → **Add New → Project** → import **`areeshabadar-29/HomeCafe`**.
2. Configure:
   - **Root Directory**: `backend` *(click Edit next to Root Directory and pick `backend`)*
   - **Framework Preset**: `Other`
   - **Build Command**: `npm run prisma:deploy:postgres`
3. Under **Environment Variables**, add:
   - `NODE_ENV` = `production`
   - `USE_MOCK_DB` = `false`
   - `DATABASE_URL` = *(your Neon PostgreSQL connection string)*
   - `CLIENT_URL` = `https://placeholder.netlify.app` *(update after Step 3!)*
   - `COOKIE_SECURE` = `true`
   - `JWT_ACCESS_SECRET` = *(32+ char random secret)*
   - `JWT_REFRESH_SECRET` = *(different 32+ char random secret)*
   - `SUPER_ADMIN_SETUP_SECRET` = *(random secret)*
   - `PAYMENT_PROVIDER` = `sandbox`
   - `AI_PROVIDER` = `mock`
4. Click **Deploy** → copy your Vercel URL (e.g., `https://homecafe-api-xxxx.vercel.app`) and verify `/api/health`.

### Option 2B (Includes Persistent Socket.IO): Render (`https://render.com`)

1. Sign in to **Render.com** with GitHub.
2. Click **New + → Web Service** → select your repository **`areeshabadar-29/HomeCafe`**.
3. Configure the service:
   - **Branch**: `feat/phases-5-10` *(or `main` if you merged your PR)*
   - **Root Directory**: `backend`
   - **Runtime**: `Node`
   - **Build Command**:
     ```bash
     npm install && npm run prisma:deploy:postgres
     ```
     *(This generates the PostgreSQL Prisma Client, pushes all tables to Neon, and seeds all 9 demo accounts automatically!)*
   - **Start Command**:
     ```bash
     npm start
     ```
   - **Instance Type**: `Free`
4. Scroll to **Environment Variables** and add:
   - `NODE_ENV` = `production`
   - `USE_MOCK_DB` = `false`
   - `DATABASE_URL` = *(paste your Neon connection string from Step 1)*
   - `CLIENT_URL` = `https://placeholder.netlify.app` *(you will update this right after Step 3!)*
   - `COOKIE_SECURE` = `true`
   - `JWT_ACCESS_SECRET` = *(any long random string, 32+ chars)*
   - `JWT_REFRESH_SECRET` = *(another long random string, 32+ chars)*
   - `SUPER_ADMIN_SETUP_SECRET` = *(any random secret)*
   - `PAYMENT_PROVIDER` = `sandbox`
   - `AI_PROVIDER` = `mock`
5. Click **Create Web Service**.
6. Wait ~2–3 minutes until logs show `HomeCafe API + Socket.IO listening...`.
7. Test your live backend URL in the browser:
   - `https://<your-render-name>.onrender.com/api/health`
   - Expected JSON: `{"success":true,"message":"HomeCafe API is running"}`

---

## Step 3 — Deploy React PWA Frontend on Netlify (`https://app.netlify.com`)

1. Sign in to **Netlify** with GitHub.
2. Click **Add new site → Import an existing project → GitHub** → choose **`areeshabadar-29/HomeCafe`**.
3. Configure build settings:
   - **Branch to deploy**: `feat/phases-5-10` *(or `main`)*
   - **Base directory**: `frontend`
   - **Build command**: `npm run build`
   - **Publish directory**: `frontend/dist` *(Netlify auto-resolves `dist` relative to `frontend`)*
4. Click **Add environment variables** before deploying:
   - `VITE_API_BASE_URL` = `https://<your-render-name>.onrender.com/api`
   - `VITE_SOCKET_URL` = `https://<your-render-name>.onrender.com`
5. Click **Deploy site**.
6. Once deployed, copy your live Netlify URL (e.g., `https://homecafe-app.netlify.app`).

---

## Step 4 — Connect CORS (`CLIENT_URL`) Back on Render

1. Go back to your Render service → **Environment**.
2. Update `CLIENT_URL` from the placeholder to your **exact Netlify URL** (no trailing slash!):
   - `CLIENT_URL` = `https://<your-site>.netlify.app`
3. Click **Save Changes** (Render redeploys in ~30 seconds).

---

## Step 5 — Verify Live Before Your Exam

1. Open `https://<your-site>.netlify.app` in Chrome.
2. Confirm all 4 seeded kitchens appear on Home / Browse (note: Render Free Tier wakes up in ~30–50 seconds after 15 min idle — always open your URL 2 minutes before presenting!).
3. Log in with any of the 9 pre-seeded accounts (password `HomeCafeDemo!2026`):
   - Customer: `hira@homecafe.local`
   - Owner (Pro): `sana@homecafe.local`
   - Driver (Approved): `rider@homecafe.local`
   - Super Admin: `admin@homecafe.local`
4. Test refreshing `/cafe/sanas-kitchen` and `/owner/orders` directly in the browser to confirm Netlify SPA routing works cleanly.
