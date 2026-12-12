---
title: "Stop values"
description: "Resolves the loop stop as continue, done, blocked, no_progress or capped."
trigger_phrases:
  - "Stop values"
  - "loop stop condition"
  - "no_progress stop"
  - "capped loop"
version: 1.0.1.0
---

# Stop values

## 1. OVERVIEW

Resolves the loop stop as continue, done, blocked, no_progress or capped.

The runner returns one stop value from `next` and `status`. Only `continue` allows another dispatch. The other four values close the loop, and the close reports the printed stop, reason, open items and findings.

---

## 2. HOW IT WORKS

### Stop Order

The runner evaluates the stop in this order.

1. `blocked` when the latest row for a non-repeat item is `failed`, or when the latest row for any area of a repeat item is `failed`.
2. `done` when every list or graph item is verified, or when the last completed rotation has no P0 or P1 findings and every non-repeat item is verified.
3. `no_progress` when the last completed rotation fixed nothing and P0 or P1 findings remain.
4. `capped` when completed rotations reach the cap.
5. `continue` in every other case.

A clean completed rotation outranks the cap because `done` is checked first. A rotation with a cap of zero reports `capped` before any round runs.

### Reasons And Ready Work

Each stop carries a reason. The blocked reason names the failed item. The rotation-done reason states that the last completed round has no open findings. The list and graph done reason states that every item is verified. The no-progress reason states that the last completed round left findings and fixed none. The capped reason states that the completed round count reached the cap. The continue reason states that work remains.

When the stop is not `continue`, `next` returns an empty ready array. The orchestrator does not dispatch after any close value.

### Records At A Stop

The stop also decides whether a write lands. Every record is refused while the stop is `done`, `capped` or `no_progress`, including a `failed` or `repaired` row, and that refusal names the stop and its reason. A `blocked` stop still accepts records, because the unit whose latest row is `failed` or `repaired` has to stay recordable for the loop to recover. A cap and a no-progress exit therefore hold at the write, not only at the dispatch.

### Close Reporting

At the close, the workflow reports the values `status` printed and never derives or rounds them. When the stop is `no_progress` or `capped` and the findings show open P0 or P1, the workflow carries out the no-progress exit the goal row declares and reports the open findings as follow-ups instead of reporting the loop as finished. A `blocked` stop prints the refusal and the repair path.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements the stop order, reasons and the empty ready rule. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the five stop values and their order. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Defines the close report and the no-progress exit rule. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers every stop value, the zero cap, the empty ready list after a stop and the record refusal at every terminal stop. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/status-stop-values.md` | Manual playbook | Checks the done and no_progress stops for completed rotations. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/stop-values.md`

Related references:
- [status-command.md](status-command.md) - The command that prints the stop.
- [goal-loop-decision.md](../loop-contract/goal-loop-decision.md) - The cap and no-progress exit the stop uses.
