# controllers/

Thin request/response layer. A controller function:
1. Reads `req.params` / `req.body` / `req.user`
2. Calls one or more `services/` functions to do the actual work
3. Sends the response via `utils/ApiResponse.js`, or calls `next(err)`

Controllers never contain SQL/Prisma calls or multi-step business rules —
that belongs in `services/`.
