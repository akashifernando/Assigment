# Decision Log

## Assumptions I made
- **SLA has only two states: "On track" and "Breached".** The brief only
  describes a breach, so I did not add an "at risk" state. It can be added later.
- **"Breached" means the ticket was not finished in time.** I measure the
  deadline as `created_at + sla_hours`. If the ticket is resolved, I check the
  time it was resolved; if it is still open, I check the current time. So a
  ticket that was resolved *late* still shows as "Breached".
- **A ticket exactly on the deadline is still "On track".** It only breaches
  once the time goes past the deadline. I added a test for this so it is on
  purpose, not by accident.
- **A closed ticket with no closing time shows no SLA (null).** If a ticket is
  `closed` but has no `resolved_at`, we cannot know when it was closed, so we do
  not guess. The SLA is returned as `null` and the UI shows a "—" instead of a
  wrong "Breached" badge. (Note: today the code only sets `resolved_at` when a
  ticket becomes `resolved`, not when it becomes `closed`, so this case is real.)
- **Filters are query params on `GET /tickets`** (`?status=...&assigneeId=...`).
  Both are optional and can be used together (AND). A wrong `status` returns a
  400 error, like the rest of the API.
- **I added an "Unassigned" filter option** (`assigneeId=unassigned`) because
  agents often want to see tickets that nobody owns yet.

## Design decisions
- **I followed the patterns already in the code:** SQL in the `*.repository.ts`
  files, validation with zod in `*.schema.ts`, thin route handlers, and the
  `snake_case` → `camelCase` conversion in `mappers.ts`.
- **Filter values are passed safely** using SQL placeholders (`$1`, `$2`), never
  by pasting user input into the query string.
- **The SLA rule lives in one small function (`computeSlaStatus`).** The API
  computes it and sends a `slaStatus` field to the front end, so the browser just
  shows a badge and never re-does the calculation. The function takes the current
  time as an argument, which makes it easy to test without a database or waiting
  for the clock.
- **I added a small `GET /agents` endpoint** so the assignee dropdown can show
  the full list of agents (an agent is just a user here).

## Where I used AI
- I used Claude (Claude Code) to explore the code, write the feature across all
  layers, and write the tests.
- **Accepted:** the overall structure (repository / route / mapper) and reusing
  the existing badge styles.
- **Corrected / decided myself:** the SLA rules (resolved-late = breached, and
  the exact-deadline case), and choosing to add a real `GET /agents` endpoint
  instead of the quicker shortcut of building the dropdown from the loaded
  tickets (that shortcut would miss agents who have no tickets right now).

## Anything I noticed in the existing code
- **`listTickets` had an N+1 query problem.** It loaded all tickets, then ran a
  separate query per ticket for the assignee name *and* another for the comment
  count. I changed it to one single query with a join (the `getTicketById`
  function already worked this way). Same result, far fewer database round-trips.
- **The Vite dev proxy only forwarded `/tickets`, not `/agents`.** My new
  `/agents` call returned the HTML page instead of JSON, which caused the error
  *"Unexpected token '<'"*. I added `/agents` to the proxy in `vite.config.ts`.
- **`updated_at` is never changed when a ticket's status changes** (`updateStatus`
  only sets `status`/`resolved_at`). This is outside my task, so I left it, but I
  am flagging it. A simple `set updated_at = now()` would fix it.

## What I'd do with more time
- Add a front-end test for `TicketList` (change a filter → it refetches → the
  badge shows). I relied on the API tests plus checking the UI by hand.
- Add an "At risk" SLA state (for example, when 75% of the time is used up) so
  agents get a warning before a breach.
- Put the active filters in the URL so a filtered list can be shared and survives
  a page refresh, matching the app's existing hash-based routing.
