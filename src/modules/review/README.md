# Module 2c: human review and approval

`store.tsx` holds app state (React context + reducer, saved to localStorage):

- `SUGGESTIONS[id]`: the AI suggestion (never modified).
- `reviews[id]`: `status` (pending / accepted / modified), analyst `values`, `comment`, per-reference `refReviews`.
- `audit`: every action with the value it replaced.
- `approved`: set by the analyst; withdrawn automatically when anything changes afterwards.
- `modelInputs(state)`: the values passed to the OPEP model.
