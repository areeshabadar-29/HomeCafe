# routes/

Express `Router` definitions only. Each file maps an HTTP verb + path to a
controller function — no business logic, no direct Prisma calls here.

Example (added in Phase 2): `auth.routes.js`, `cafe.routes.js`, `food.routes.js`.
