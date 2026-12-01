# components/

Reusable, presentational UI pieces, grouped by feature area:

- `common/`  — buttons, inputs, modals, spinners, layout shells (navbar, footer)
- `cafe/`    — café card, café profile header, hours/location display
- `food/`    — food card, food detail panel, ingredient tag list
- `cart/`    — cart drawer, cart line item, quantity stepper
- `order/`   — order status badge, order timeline, order summary card

A component should not call `api/` directly for anything beyond what its
props give it — data fetching belongs in the page or a hook.
