# Add ticket list filtering + SLA badge

## What I changed
Two new things on the main ticket list, wired through the whole stack:

1. **Filtering** — `GET /tickets` now accepts optional `status` and `assigneeId`
   query params. You can use them together (AND), and the list still returns
   everything when no filter is set. You can also pass `assigneeId=unassigned` to
   see tickets nobody owns. The React list gets two dropdowns above the table.
2. **SLA badge** — every ticket now has an `slaStatus` of **On track** or
   **Breached** (breached = not resolved within its `sla_hours`). It shows as a
   coloured badge in a new **SLA** column.

Extra supporting change: a small **`GET /agents`** endpoint so the assignee
dropdown can list every agent.

## How to review (small, layered diff)
Read in this order:

1. `api/src/mappers.ts` — `computeSlaStatus` + the `slaStatus` field. This is the
   core rule; the unit tests pin down its edge cases.
2. `api/src/tickets/tickets.schema.ts` — validates the filter params.
3. `api/src/tickets/tickets.repository.ts` — builds the query with safe
   placeholders. **Note:** I also fixed an existing N+1 query here (see
   DECISIONS.md).
4. `api/src/tickets/tickets.routes.ts` — reads the query and passes filters down.
5. `api/src/users/` — `listAgents` + the `GET /agents` route (registered in
   `server.ts`).
6. `web/src/TicketList.tsx` + `web/src/styles.css` — the dropdowns, the SLA badge,
   and the empty-state message.
7. `web/vite.config.ts` — added `/agents` to the dev proxy (see DECISIONS.md).

## Tests
- `api/test/mappers.test.ts` — SLA rule: within/past the deadline, resolved
  early/late, and the exact-deadline boundary.
- `api/test/tickets.test.ts` — filter by status, by assignee, unassigned,
  combined, invalid status → 400, `slaStatus` per ticket, and `GET /agents`.

Run everything with `npm test`. `tsc --noEmit` is clean for both `api` and `web`.

## What I did not do (details in DECISIONS.md)
- No "At risk" SLA state — kept to the breach the brief defined.
- Filters are not yet stored in the URL (a filtered view is not shareable yet).
- Left the existing `updated_at`-not-updating issue alone (out of scope) but
  flagged it.
