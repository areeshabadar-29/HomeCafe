# HomeCafe REST & Real-Time API Reference

- **Base URL**: `http://localhost:3000/api`
- **Authentication**: `Authorization: Bearer <accessToken>` header + `HttpOnly` refresh cookie (`hc_refresh`) with rotating hashed refresh tokens.
- **Response envelope**:
  - Success: `{ "success": true, "data": { ... } }`
  - Error: `{ "success": false, "message": "...", "details": [...] }`

---

## 1. Auth & Account (`/api/auth`)

| Method | Endpoint | Role / Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a `CUSTOMER`, `CAFE_OWNER`, or `DRIVER` account |
| `POST` | `/api/auth/login` | Public (10 fails/15m rate limit) | Authenticate and receive access token + refresh cookie |
| `POST` | `/api/auth/refresh` | Refresh cookie | Rotate refresh token (revokes previous token) and issue new access token |
| `POST` | `/api/auth/logout` | Optional Bearer / cookie | Revoke stored `refreshTokenHash` and clear refresh cookie |
| `GET` | `/api/auth/me` | Authenticated | Return current user profile |
| `PATCH` | `/api/auth/me/preferences` | Authenticated | Update `defaultPaymentMethod` (`CASH_ON_DELIVERY`, `JAZZCASH`, `EASYPAISA`, `CARD`) |
| `POST` | `/api/auth/forgot-password` | Public | Create SHA-256 hashed 15-min password reset token (never leaked in response) |
| `POST` | `/api/auth/reset-password` | Public | Consume valid reset token, update password, and revoke active refresh tokens |
| `GET` | `/api/auth/super-admin/status` | Public | Check whether a Super Admin has already been claimed |
| `POST` | `/api/auth/super-admin/claim` | Public (5 req/15m + `setupSecret`) | One-time Super Admin bootstrap; permanently disabled once an admin exists |

**Example — Login (`POST /api/auth/login`)**:
```json
{
  "email": "hira@homecafe.local",
  "password": "HomeCafeDemo!2026"
}
```

---

## 2. Public Discovery (`/api/cafes`, `/api/foods`)

| Method | Endpoint | Role / Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/cafes` | Public | Geo-radius & filtered search (`lat`, `lng`, `radiusKm`, `q`, `categoryName`, `supportsDelivery`, `supportsPickup`, `availableOnly`, `sort`, `page`) |
| `GET` | `/api/cafes/:idOrSlug` | Public | Public storefront profile, 3D `sceneConfig`, menu grouped by category, active promos & reviews |
| `GET` | `/api/foods` | Public | Search dishes across kitchens (`q`, `minPrice`, `maxPrice`, `surplusOnly`, `availableOnly`, `page`) |
| `GET` | `/api/foods/:foodId` | Public | Public dish detail, ingredients, customization options, and surplus pricing |

---

## 3. Kitchen Management & Menu (`/api/cafes/:cafeId/...`)

| Method | Endpoint | Role / Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/cafes/me` | `CAFE_OWNER`, `SUPER_ADMIN` | Fetch the authenticated owner's kitchen |
| `POST` | `/api/cafes` | Authenticated | Create a new home kitchen storefront (3-step wizard) |
| `PATCH` | `/api/cafes/:cafeId` | Owner / Admin | Update kitchen profile, cutoff, auto-accept, daily limit, or 3D `sceneConfig` |
| `PATCH` | `/api/cafes/:cafeId/active` | Owner / Admin | Pause or reopen kitchen (`{ "isActive": false }`) |
| `PATCH` | `/api/cafes/:cafeId/popup-note` | Owner / Admin | Set or clear customer welcome popup note |
| `POST` | `/api/cafes/:cafeId/images` | Owner / Admin | Upload profile/banner image (`multer` 2.x + JPEG/PNG/WebP magic-byte check) |
| `GET/POST/PATCH/DELETE` | `/api/cafes/:cafeId/categories` | Owner / Admin | Manage menu categories |
| `GET` | `/api/cafes/:cafeId/foods/manage` | Owner / Admin | List all dishes (including hidden/sold-out) |
| `POST` | `/api/cafes/:cafeId/foods` | Owner / Admin | Create dish (supports Quick Add with only `name` + `price`) |
| `PATCH/DELETE` | `/api/cafes/:cafeId/foods/:foodId` | Owner / Admin | Edit or delete a dish |
| `PATCH` | `/api/cafes/:cafeId/foods/:foodId/quantity` | Owner / Admin | Update live daily plate stock |
| `PATCH` | `/api/cafes/:cafeId/foods/:foodId/surplus` | Owner / Admin | Activate/clear End-of-Day Surplus Saver discount (`discountPercent`, `durationHours`) |
| `POST` | `/api/cafes/:cafeId/foods/repeat-yesterday` | Owner / Admin | One-tap restore of previous day's menu |
| `POST` | `/api/cafes/:cafeId/foods/reset-stock` | Owner / Admin | Reset all dishes to `dailyCapacity` |

---

## 4. Orders & Payments (`/api/orders`, `/api/cafes/:cafeId/orders`)

| Method | Endpoint | Role / Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/orders` | Authenticated | Place order with atomic stock decrement, atomic `orderNumberSeq`, promo & surplus pricing, and COD/Sandbox payment intent |
| `GET` | `/api/orders/mine` | Authenticated | Customer's order history |
| `GET` | `/api/orders/:orderId` | Customer / Owner / Assigned Driver / Admin | View single order details & live delivery assignment |
| `POST` | `/api/orders/:orderId/cancel` | Customer (owner of order) | Cancel `PLACED`/`ACCEPTED` order, restore stock, refund sandbox payment |
| `POST` | `/api/orders/:orderId/payment/confirm` | Owner / Assigned Driver / Admin | Mark Cash-on-Delivery payment as `PAID` |
| `GET` | `/api/cafes/:cafeId/orders` | Owner / Admin | Owner Order Board feed |
| `PATCH` | `/api/cafes/:cafeId/orders/:orderId/status` | Owner / Admin | Advance order status (`PLACED → ACCEPTED → COOKING → READY → DELIVERED`, or `REJECTED`) |
| `GET` | `/api/cafes/:cafeId/analytics` | Owner / Admin | Today's totals + Pro daily/weekly revenue charts & best-selling dishes |

**Example — Place Order (`POST /api/orders`)**:
```json
{
  "cafeId": "cafe-sana-id",
  "fulfillmentType": "DELIVERY",
  "paymentMethod": "CASH_ON_DELIVERY",
  "deliveryAddress": "House 12, Gulberg III, Lahore",
  "items": [
    { "foodId": "food-biryani-id", "quantity": 2 }
  ]
}
```

---

## 5. Drivers & Deliveries (`/api/drivers`, `/api/cafes/:cafeId/drivers`)

| Method | Endpoint | Role / Auth | Description |
| --- | --- | --- | --- |
| `GET/PATCH` | `/api/drivers/me` | `DRIVER` | View or update vehicle type & plate number |
| `PATCH` | `/api/drivers/me/online` | `DRIVER` | Toggle online availability (requires global or cafe approval) |
| `PATCH` | `/api/drivers/me/location` | `DRIVER` | Push live GPS coordinates (`lat`, `lng`) to assigned orders via Socket.IO |
| `GET` | `/api/drivers/pool` | `DRIVER` | List `READY` delivery orders (privacy-filtered: hides customer phone & address) |
| `GET` | `/api/drivers/deliveries` | `DRIVER` | Driver's assigned deliveries (includes customer address & phone) |
| `POST` | `/api/drivers/orders/:orderId/accept` | `DRIVER` | Atomically claim a `READY` order (`409 Conflict` if already assigned) |
| `PATCH` | `/api/drivers/orders/:orderId/status` | `DRIVER` (assigned only) | Progress delivery `ASSIGNED → PICKED_UP → DELIVERED` (auto-captures COD) |
| `POST` | `/api/drivers/orders/:orderId/propose-fee` | `DRIVER` (assigned only) | Propose adjusted delivery fee |
| `POST` | `/api/drivers/orders/:orderId/respond-fee` | Customer / Owner / Admin | `ACCEPT` or `REJECT` proposed delivery fee |
| `GET` | `/api/cafes/:cafeId/drivers` | Owner / Admin | List drivers and per-kitchen approval status |
| `PATCH` | `/api/cafes/:cafeId/drivers/:driverProfileId/approval` | Owner / Admin | Approve or revoke a driver for this kitchen |
| `POST` | `/api/cafes/:cafeId/orders/:orderId/assign-driver` | Owner / Admin | Directly assign an approved driver to a `READY` order |

---

## 6. Real-Time Chat, Subscriptions, Community, Voice AI & Admin

| Domain | Key Endpoints | Role / Auth |
| --- | --- | --- |
| **Chat** | `GET /api/chat/unread`, `GET/POST /api/orders/:orderId/chat/:type/messages`, `POST .../read` | Strict participants only (`CUSTOMER_OWNER` or `CUSTOMER_DRIVER`) |
| **Addresses** | `GET/POST/PATCH/DELETE /api/addresses`, `PATCH /api/addresses/:id/default` | Authenticated (own addresses only) |
| **Subscriptions & Promos** | `GET /api/cafes/:cafeId/subscription`, `POST .../upgrade`, `GET/POST/PATCH/DELETE .../promotions` | Owner / Admin |
| **Community & Tiffin Pass** | `GET /api/community/leaderboard`, `POST /api/community/cafes/:cafeId/follow`, `POST .../favorite`, `GET/POST /api/community/tiffin-passes`, `POST .../skip-tomorrow`, `POST .../redeem` | Public leaderboard; Authenticated for passes/follows |
| **Voice AI** | `POST /api/ai/parse-dish`, `POST /api/ai/parse-command` | `CAFE_OWNER`, `SUPER_ADMIN` |
| **Reviews & Feedback** | `POST /api/reviews`, `GET/POST /api/feedback` | Authenticated (public read on `/api/feedback`) |
| **Super Admin** | `GET /api/admin/overview`, `PATCH /api/admin/cafes/:cafeId/status`, `PATCH /api/admin/users/:userId/active`, `GET /api/admin/drivers`, `PATCH /api/admin/drivers/:driverProfileId/approval` | `SUPER_ADMIN` |

---

## 7. Socket.IO Real-Time Events

Clients connect to `http://localhost:3000` with `{ auth: { token: accessToken } }`:
- `order:status` — Broadcast to customer, kitchen owner, and assigned driver when order/payment state changes
- `chat:message` — Live chat message inside `CUSTOMER_OWNER` or `CUSTOMER_DRIVER` conversation
- `driver:location` — Live `{ driverId, lat, lng }` updates for active deliveries on `LiveDeliveryMap`
