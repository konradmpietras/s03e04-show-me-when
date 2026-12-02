# Ack in a named incident panel

Status: accepted by course product, 2026-12-02.

## Evidence

On source build `3c504db9823e1e778b649b8bc22300fd6575ec09`, step-one recording `step1-race.webm` at 00:10 shows a pointer aimed at INC-2725's Ack. A live incident pushes the row down; the same physical click acknowledges INC-8027. The course accepted that evidence.

## Product's decision, unchanged

> Read it. Watched it at 00:10. New incidents stay live at the top. Ack leaves the row: a row opens its incident panel, and Ack lives there. Change the plan, rebuild, and send a proof of the new build. — product

## Consequences

- R1/R4 stay unchanged: poll every two seconds and prepend new incidents immediately.
- R2 changes: rows select an incident; the separate panel names its id and owns Ack. The operator reads the id before committing Ack. Opening a different row cannot itself acknowledge anything.
- Keep the panel selection independent of list order; capture the selected id when Ack starts, including across an in-flight response or another selection.
- Remove row-level `data-testid="ack"`; add `incident-panel` and `panel-ack`. Keep `acked` on acknowledged rows. All other original pinned hooks remain.
- API schema and incident data are unchanged. Viewer-local date behavior is unchanged. Empty responses end the loader and show the empty state.
- Keep existing row DOM nodes when prepending; do not rebuild or remove unchanged rows during refresh.
