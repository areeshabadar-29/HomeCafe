# HomeCafe — Known Limitations & Production Roadmap

This document transparently summarizes the intentional scope boundaries and trade-offs in this academic release, along with how each would be upgraded for large-scale production deployment.

---

## 1. Payments (Sandbox Only — No Real Card Processing)
- **Current state**: Cash on Delivery (`CASH_ON_DELIVERY`) is fully implemented end-to-end (including owner/driver collection confirmation and auto-capture on `DELIVERED`). Digital methods (`JAZZCASH`, `EASYPAISA`, `CARD`) route through a clean provider interface (`backend/src/payments/`) backed by a deterministic **Sandbox provider** (`SandboxPaymentProvider`).
- **Why**: PCI-DSS compliance forbids handling or storing raw card numbers/CVVs without a certified payment gateway (e.g., Stripe Checkout, PayFast Pakistan, or JazzCash Merchant API) and signed webhook verification.
- **Production upgrade**: Swap `SandboxPaymentProvider` with a hosted-checkout adapter + HMAC webhook controller without touching order lifecycle code.

## 2. File Storage (Local Disk Uploads)
- **Current state**: Uploaded kitchen banners and dish photos are validated using binary magic-byte inspection (`JPEG`, `PNG`, `WebP`) via `multer` 2.x and stored under `backend/uploads/`.
- **Limitation**: Local disk storage does not survive ephemeral container restarts or scale across multiple backend instances.
- **Production upgrade**: Stream validated buffers to Amazon S3, Azure Blob Storage, or Cloudflare R2 and serve via CDN.

## 3. Password Reset & Notification Delivery
- **Current state**: Password reset tokens are SHA-256 hashed in SQL Server with a 15-minute expiry and single-use revocation; in `NODE_ENV === 'development'`, the reset path is logged to the backend console only (never returned in the HTTP API response). In-app notifications use SQL Server + Socket.IO.
- **Limitation**: No live SMTP / SMS / Push gateway (SendGrid, Resend, Twilio, Firebase FCM) is configured by default so the app runs offline with zero paid API keys.
- **Production upgrade**: Plug an email/SMS transport into `auth.service.js` and `notification.service.js`.

## 4. Browser Voice Recognition Dependency
- **Current state**: Hands-free English & Urdu voice menu entry uses the browser's native Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) backed by our server-side parser (`/api/ai/parse-dish`, `/api/ai/parse-command`).
- **Limitation**: Web Speech API works best in Chromium browsers (Chrome, Edge) with an active microphone and internet access to the browser's speech engine; Firefox does not expose `SpeechRecognition`.
- **Mitigation**: Every voice panel includes an instant **type-or-paste text command fallback** that uses the exact same English/Roman-Urdu/Urdu parser.

## 5. SQL Server String Columns + `CHECK` Constraints vs. Native Enums
- **Current state**: Prisma's SQL Server connector does not support GraphQL-style native `enum` blocks; domain columns (`users.role`, `orders.status`, `orders.paymentMethod`, `orders.paymentStatus`, `orders.fulfillmentType`, `cafes.status`, `driver_profiles.approvalStatus`) are enforced at **both** the Zod API layer and the SQL Server layer via explicit `CHECK` constraints in `backend/prisma/migrations/20261221000100_hardening_constraints_indexes/migration.sql`.

## 6. Single-Instance Socket.IO & Rate-Limit Store
- **Current state**: Socket.IO rooms and `express-rate-limit` counters reside in Node.js process memory.
- **Limitation**: Horizontal scaling across multiple backend replicas requires a shared backing store.
- **Production upgrade**: Attach `@socket.io/redis-adapter` and `rate-limit-redis`.

## 7. 3D Bundle Size (`vendor-three`)
- **Current state**: Three.js (`vendor-three`, ~149 kB gzipped) is code-split and lazy-loaded strictly on `/cafe/:slug` and `/owner/studio`, keeping the main landing/browse bundle lean (`~32 kB` gzipped). Further reduction is possible by swapping procedural Three.js scenes with lightweight instanced meshes or CSS/SVG fallbacks on low-end GPUs.
