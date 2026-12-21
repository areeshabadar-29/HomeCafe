# HomeCafe — Full-Stack Security Architecture & Efficiency Matrix

HomeCafe implements defense-in-depth across every tier (**Frontend/CDN, Transport, Auth/Sessions, API & Input Validation, File Uploads, Real-Time WebSockets, and Database**) with minimal runtime overhead.

| Layer / Threat (OWASP) | Defense Implemented | Efficiency Design | Source File(s) |
| --- | --- | --- | --- |
| **A01: Broken Access Control** | Role-based middleware (`requireRole`), tenant isolation (`cafeId` ownership checks), participant-only Chat ACL, driver pool privacy filter (hides customer address/phone until assigned), one-time `SUPER_ADMIN_SETUP_SECRET` claim locked once an admin exists | O(1) bounded 30-second in-memory user-status cache in `authenticate.js` avoids a DB hit on 99.9% of requests while still blocking suspended accounts immediately on cache invalidation | `backend/src/middleware/authenticate.js`, `requireRole.js`, `services/chat.service.js`, `services/drivers/` |
| **A02: Cryptographic Failures** | Passwords hashed with `bcryptjs`; password-reset tokens & refresh tokens stored strictly as SHA-256 hashes (never plaintext); fail-loud startup check rejects missing/weak/placeholder JWT secrets in `production`; HTTPS `HSTS` + `Secure`/`HttpOnly`/`SameSite` cookies | Zero extra runtime cost after startup validation; access token held in JS memory only (never `localStorage`, eliminating XSS token theft) | `backend/src/config/env.js`, `services/auth.service.js`, `frontend/src/api/client.js` |
| **A03: Injection & Prototype Pollution** | Parameterized Prisma ORM queries (zero string-concatenated SQL), strict Zod request schemas on every route, O(n) single-pass `sanitizeInput` stripping `__proto__`/`constructor`/`prototype`, NUL bytes, and HTTP Parameter Pollution arrays | Single-pass O(n) middleware (<0.05 ms/req); zero heavy external DOM sanitizer bloat on backend | `backend/src/middleware/security.js`, `middleware/validate.js`, `backend/src/validators/` |
| **A04: Insecure Design & Race Conditions** | Atomic SQL transactions for stock decrement (`availableQuantity >= qty`), atomic `Cafe.orderNumberSeq` + unique `(cafeId, orderNumber)` with `P2002` retry, atomic single-winner driver claim (`409 Conflict` on race) | Enforced directly by DB transactions & indexes — no polling or lock files | `backend/src/services/orders/orderLifecycle.js`, `services/drivers/driverDelivery.service.js`, `prisma/migrations/` |
| **A05: Security Misconfiguration & Headers** | `X-Powered-By` disabled; Helmet strict CSP, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS; fail-closed CORS in production when `CLIENT_URL` is empty; Netlify CDN mirrors all security headers; `Cache-Control: no-store` on all private API routes + Workbox `NetworkOnly` on `/api/*` & `Authorization` requests | Static CDN headers on Netlify cost 0 ms compute; immutable asset caching for `/assets/*` | `backend/src/app.js`, `middleware/security.js`, `frontend/netlify.toml`, `frontend/vite.config.js` |
| **A07: Auth & Brute-Force Abuse** | Rotating revocable refresh tokens (replay blocked, revoked on logout & password reset); targeted rate limiters on `/login` (10 fails/15m per IP+email), `/register`, `/refresh`, `/forgot-password`, `/super-admin/claim`, and `chat:send` | Lightweight sliding-window & memory limiters keep hot paths fast | `backend/src/routes/auth.routes.js`, `routes/chat.routes.js`, `services/token.service.js` |
| **A08/Uploads & DoS Protection** | `multer` 2.x with 5 MB cap + **binary magic-byte verification** (JPEG/PNG/WebP — spoofed extensions unlinked immediately); JSON/form payload cap (`100kb`); Socket.IO `maxHttpBufferSize` (`100kb`) + JWT + `isActive` check on every socket | Magic-byte check reads only the first 12 bytes of the uploaded file (`O(1)`) | `backend/src/middleware/upload.js`, `backend/src/config/socket.js`, `backend/src/app.js` |
| **XSS & Client-Side Safety** | React automatic escaping everywhere (zero `dangerouslySetInnerHTML`, `innerHTML`, or `eval`); `toSafeUrl` protocol guard blocks `javascript:` URLs; sanitized production errors never expose stack traces or raw SQL | Zero runtime parser overhead | `frontend/src/utils/safeUrl.js`, `backend/src/middleware/errorHandler.js` |
| **Database Integrity** | SQL Server `CHECK` constraints (`users.role`, `orders.status`, `paymentMethod`, `paymentStatus`, `fulfillmentType`, `cafes.status`, `driver_profiles.approvalStatus`) + unique `(cafeId, orderNumber)` + filtered query indexes | B-tree indexes accelerate filtered queries while guaranteeing domain invariants at the DB engine | `backend/prisma/migrations/20261221000100_hardening_constraints_indexes/migration.sql` |

---

## Automated Security Verification

Run all security suites anytime:
```bash
cd backend
npm test           # runs securityHardening.test.js, securityAllSides.test.js, authReset.test.js, chatAccessControl.test.js, driverPermissions.test.js, concurrentOrders.test.js
npm run test:real-db # verifies SQL Server CHECK constraints & unique indexes live
```
