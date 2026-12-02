# sched-prod incident board — plan

The on-call board for sched-prod. One page, one list: tonight's incidents, newest first, so on-call sees
what just broke and takes it.

## Flows

| flow | who | what happens |
|------|-----|--------------|
| `open-board` | on-call | opens the board; sees tonight's incidents |
| `ack-incident` | on-call | opens a row's incident panel, checks its incident id, then acks it there — "I've got this one" |
| `watch-board` | on-call | keeps the board open; it stays current without a reload |

## Requirements

- **R1** New incidents appear live at the top of the list, newest first.
- **R2** Each incident row opens its incident panel. The panel names the incident id; **Ack** lives only in that panel, sends the ack (`api.ack(id)`) for that selected incident and marks its row acked. New arrivals do not change the selected panel's incident. There is no Ack button in the row.
- **R3** Show a loader until incidents load.
- **R4** The board refreshes itself every 2 seconds while open.
- **R5** Times show in the viewer's local time; day before month for EU locales (dd/mm).
- **R6** The page names its build: `<meta name="build" content="<git sha>">` in the head and the same sha in the footer.

## Hooks (pinned — tests and the replay rely on them)

| `data-testid` | element |
|---------------|---------|
| `board` | the board's main area |
| `loader` | the loader (gone once incidents load) |
| `empty` | what shows when there are no incidents |
| `incident-list` | the list |
| `incident-row` | one incident row, with `data-id="<incident id>"` |
| `incident-panel` | the selected incident's panel, naming its id |
| `panel-ack` | the Ack button inside the incident panel |
| `acked` | the acked mark in a row |
| `build-sha` | the sha in the footer |

## Done

Every issue in `issues/` delivered, deployed to a public https address, and shown working.

## Product decision after step-one evidence

Product watched the wrong-target Ack at 00:10 and decided: keep R1/R4 (new incidents live at the top), move Ack out of the row into an incident panel opened by the row. This supersedes the row-level Ack acceptance criterion in SCHED-4511; the other three issues are unchanged. See `docs/adr/0002-ack-in-incident-panel.md`.
