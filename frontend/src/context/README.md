# context/

React Context providers for cross-cutting client state: `AuthContext`
(current user + tokens), `CartContext` (items in the active cart),
`CafeContext` (the café an owner is currently managing). Kept separate from
`hooks/` — a context *holds* state, a hook *consumes/derives* it.
