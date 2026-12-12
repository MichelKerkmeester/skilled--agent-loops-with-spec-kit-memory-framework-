---
title: "Status command"
description: "Reports loop progress, open items, findings and the current stop."
trigger_phrases:
  - "Status command"
  - "loop.cjs status"
  - "loop progress"
  - "open loop items"
version: 1.0.1.0
---

# Status command (loop.cjs status)

## 1. OVERVIEW

Reports loop progress, open items, findings and the current stop.

`status` is the read side of the runner. It computes the loop state from the contract and the recorded rows, then prints one JSON line with the stop, its reason and the progress behind it. The workflow calls it once at the close and reports the printed values.

---

## 2. HOW IT WORKS

### Reported Fields

The output carries `shape`, `cap`, `round`, `items_done`, `items_total`, `open_items`, `findings`, `stop` and `reason`. `open_items` lists each unfinished unit as an `id` and an `area`. For a rotation, `findings` holds the last completed round's P0, P1 and fixed counts and reads `null` before any round completes. For a list or graph, `findings` sums the counts on the latest row of every item, so a review verdict shows up in status. Only the latest row of an item counts, so a correcting record replaces the counts an earlier row carried. A row that carries no counts reads as zero.

For a rotation, `round` is the completed round count plus one. For a list or graph, `round` is 1. Progress counts a non-repeat item once and a repeated item once per area.

### Stop Selection

The stop is chosen in a fixed order. `blocked` wins when the latest row for a non-repeat item is `failed`, or when the latest row for any area of a repeat item is `failed`. `done` follows when every list or graph item is verified, or when the last completed rotation has no P0 or P1 findings and every non-repeat item is verified. `no_progress` follows when the last completed rotation fixed nothing and P0 or P1 findings remain. `capped` follows when completed rotations reach the cap. `continue` covers every other case.

### Close Behavior

At the close, the workflow reports `stop`, `reason`, `open_items` and `findings` exactly as printed. It never derives or rounds them. A `no_progress` or `capped` stop with open P0 or P1 findings takes the no-progress exit from the goal row and reports the findings as follow-ups instead of reporting the loop as finished.

### Refusals

A contract failure, an invalid state row or a state binding mismatch prints an `ok: false` errors array and exits 1. The workflow reports a blocked loop with the runner refusal and does not invent a stop value. A usage error exits 2.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements progress counting, findings rollup and the stop order. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the status fields and the stop order. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Defines the close status call and the reporting rule. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers every stop value, round math, open items, the list and graph finding sums and the rotation rollups. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/status-stop-values.md` | Manual playbook | Checks the done and no_progress stops for completed rotations. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/status-command.md`

Related references:
- [stop-values.md](stop-values.md) - The stop order in full.
- [record-command.md](record-command.md) - The rows status reads.
