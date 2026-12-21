# HomeCafe — 5-Minute Live Examiner Demo Script

Use this script during your viva/demo so every role (`Customer → Owner → Driver → Super Admin`) flows smoothly without guesswork.

## Pre-Demo Checklist (2 minutes before presentation)

1. Confirm SQL Server is running and migrations + seed are fresh:
   ```powershell
   cd backend
   npx prisma migrate deploy
   node prisma/seed.js
   ```
2. Start **Backend** (Terminal 1):
   ```powershell
   cd backend
   npm run dev
   ```
   Verify: `HomeCafe API + Socket.IO listening on http://0.0.0.0:3000`.
3. Start **Frontend** (Terminal 2):
   ```powershell
   cd frontend
   npm run dev
   ```
   Verify: `http://localhost:3001`.
4. Open Chrome (for full Web Speech voice support) with two windows or one normal + one Incognito window so you can show real-time Socket.IO updates side by side.

---

## Minute 0:00 – 1:30 | Role 1: Customer Experience (Guest → Login → Order)

1. **Open `http://localhost:3001` as a guest** (no login required to browse!).
   - Point out **Student Budget Meals** (`Under Rs 300`, `Under Rs 500`, `Tonight's Surplus Deals`), **Hall of Taste** (`/community`), and the **English / اردو (Urdu)** language switcher + **Dark mode** toggle in the navbar.
2. **Open Sana's Kitchen (`/cafe/sanas-kitchen`)**:
   - Showcase the interactive **3D Animated Café Storefront** (click the chalkboard menu sign to pop open the full menu!) and the **Student Tiffin Pass** banner.
   - Add **Chicken Biryani** (with spice customization) to the Tiffin Cart.
3. **Sign in as Customer** (`hira@homecafe.local` / `HomeCafeDemo!2026`):
   - Note the inline email validation & **Forgot password** link on `/login`.
4. **Checkout at `/cart`**:
   - Choose **Delivery**, pick Hira's saved Gulberg address, pick an Occasion tag (`Hostel Group`), apply promo `HOME15` (15% off), and choose **Cash on Delivery** (or show **JazzCash Sandbox** stub).
   - Click **Place Order** → lands on live **Simmering Pot Tracker** (`/orders/:id`).

---

## Minute 1:30 – 3:00 | Role 2: Home Kitchen Owner (`Sana Khan`)

1. Open Incognito window → log in as **`sana@homecafe.local`** / **`HomeCafeDemo!2026`** → `/owner/orders`.
2. **Live Order Board**:
   - Point out the **New Order alert chime & banner**, **Plan Meter**, and drag/advance Hira's order: **`Accept` → `Cooking` → `Ready`**.
   - Click **Print ticket** to show the thermal kitchen slip, and send a quick **Order Chat** message (appears live in Hira's window via Socket.IO!).
3. **Today's Menu (`/owner/menu`)**:
   - Demonstrate **Voice Dish Entry** (or type `"Add Chicken Pulao 450 Rs 6 plates"` in the fallback box if the exam hall is noisy) + **IG/FB Caption Importer** + **End-of-Day Surplus Saver (`-30%`)**.
4. **3D Café Studio (`/owner/studio`) & Plans (`/owner/subscription`)**:
   - Toggle **Street Lamps / Fairy Lights** (Basic vs. Pro addons) in real time and show the **Free / Basic / Pro** plan comparison.
5. **Share & QR (`/owner/reviews`)**:
   - Point out the **9:16 Instagram/WhatsApp Story Poster Generator** with live QR code.

---

## Minute 3:00 – 4:00 | Role 3: Delivery Driver (`Usman Rider`)

1. Log in as **`rider@homecafe.local`** / **`HomeCafeDemo!2026`** → `/driver`.
2. Toggle **Online** → view Hira's **`READY`** order in the **Available Pool**.
   - Emphasize privacy: **customer phone & street address are hidden** until the driver claims the order.
3. Click **Accept delivery** → customer address & phone unlock immediately!
   - Mention atomic concurrency protection: if two drivers race, only one succeeds (`409 Conflict` for the second).
4. Click **Share GPS / Update Location** (updates live Leaflet map on Hira's order screen) → advance **`Picked Up` → `Delivered`**.
   - Notice **Cash on Delivery** automatically marks as **`PAID`** on delivery!

---

## Minute 4:00 – 4:45 | Role 4: Super Admin Governance (`/admin`)

1. Sign in as **`admin@homecafe.local`** / **`HomeCafeDemo!2026`** → `/admin`.
   - Note security hardening: `/api/auth/super-admin/claim` requires `SUPER_ADMIN_SETUP_SECRET` from `.env`, is rate-limited, and is already permanently locked because an admin exists.
2. Show **Area-Wise Kitchen Overview**, **Kitchen Approve / Suspend** toggle, and approve the pre-seeded pending driver **`Kamran Express`** (`driver2@homecafe.local`) in one click!

---

## Quick Exam Login Cheat Sheet (Password for all: `HomeCafeDemo!2026`)

- **Super Admin**: `admin@homecafe.local`
- **Owner (PRO — Best Chef, 3D Pro, Surplus, Promos)**: `sana@homecafe.local`
- **Owner (BASIC — Student Tiffins & 3D Basic)**: `amna@homecafe.local`
- **Owner (FREE — Upgrade Demo)**: `bilal@homecafe.local`
- **Owner (Empty Kitchen — 0 Dishes)**: `newchef@homecafe.local`
- **Customer (Saved Addresses, Weekly Tiffin Pass, Live Chats)**: `hira@homecafe.local`
- **Customer (Student Hostel, Monthly Tiffin Pass, JazzCash/Easypaisa)**: `zainab@homecafe.local`
- **Driver (Globally Approved, Online, Pool + Live Deliveries)**: `rider@homecafe.local`
- **Driver (Pending Global / Cafe-Only Approval)**: `driver2@homecafe.local`

---

## Minute 4:45 – 5:00 | Engineering Quality Proof (Terminal)

Show the examiner your test & build output in 10 seconds:
- `cd backend; npm test` → **9 suites, 35+ passing tests** (security, order transitions, concurrency, chat ACL, driver permissions)
- `cd backend; npm run test:real-db` → **5/5 passing tests against live SQL Server** (`CHECK` constraints, unique `(cafeId, orderNumber)`, transactional rollbacks)
- `cd frontend; npm test` → **Vitest + React Testing Library** passing for Login & Cart/Checkout
- Point to `.github/workflows/ci.yml` running lint, tests, and Vite build on every push.
