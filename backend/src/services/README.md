# services/

All business logic and database access (via Prisma) lives here. Services are
plain functions that take/return plain data — they know nothing about
`req`/`res`, which is what makes them independently testable and reusable
(e.g. the future AI ingredient-matching feature will call `food.service.js`
directly).
