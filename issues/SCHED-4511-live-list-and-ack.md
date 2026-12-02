---
id: SCHED-4511
title: Live list with Ack per row
status: ready
plan: R1, R2
---

On-call needs to see new incidents the moment they come in and take one with a click.

- New incidents appear at the top of the list as they arrive, newest first (R1).
- Each row opens its incident panel (`data-testid="incident-panel"`), which names the incident id.
  **Ack** lives only in the panel (`data-testid="panel-ack"`). Clicking it calls `api.ack(id)` for the
  selected incident and marks its row acked (`data-testid="acked"`) (R2, revised by product after step-one proof).

Acceptance: a new incident shows at the top without a reload; opening a row names that incident in the panel; Ack in the panel acks only that selected incident, even when new arrivals move list rows. No row-level Ack remains.
