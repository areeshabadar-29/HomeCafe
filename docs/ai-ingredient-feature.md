# Future feature: ingredient-based dish suggestions

**Status: not implemented.** This note exists so the current schema/service
boundaries are chosen deliberately to support this later, without a rewrite.

## Idea

A café owner types the ingredients they have on hand (e.g. "chicken, rice,
potatoes, onions, tomatoes, spices"). The system suggests possible dishes
from their existing menu (or new dish ideas) plus rough quantities/pricing.

## Why today's schema already supports it

- `Food.ingredients` is already a plain text field per dish — an AI matching
  service can read every `Food` row for a café and compare against the
  owner's on-hand ingredient list without any new columns.
- All food/menu logic already lives in `services/food.service.js` (Phase 4),
  not scattered in controllers — a new `services/ai-suggestion.service.js`
  can import and reuse it (e.g. "list this café's enabled foods") instead of
  duplicating queries.
- The route layer is additive: a future `POST /api/cafes/:id/suggest-dishes`
  route + controller + service can be added without touching existing
  routes/controllers.

## When this gets built

Not part of Phases 1–11. When it is prioritized, it will likely become its
own phase: a new service that calls an LLM with (a) the owner's ingredient
list and (b) the café's existing `Food` rows, and returns suggestions — read
overhead only, no schema migration required for a first version.
