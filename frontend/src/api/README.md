# api/

One file per backend resource (`auth.api.js`, `cafes.api.js`, `foods.api.js`,
`orders.api.js`, ...), each wrapping the shared axios instance
(`client.js`, added in Phase 2) with typed request functions. Pages and
hooks import from here instead of calling axios/fetch directly, so the base
URL, auth header injection, and error normalization live in one place.
