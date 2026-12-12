---
title: "Single-writer rule"
description: "Keeps one mutating writer active per worktree during dispatch."
trigger_phrases:
  - "Single-writer rule"
  - "one mutating writer"
  - "loop dispatch safety"
  - "worktree writer"
version: 1.0.1.0
---

# Single-writer rule

## 1. OVERVIEW

Keeps one mutating writer active per worktree during dispatch.

A loop can hold read-only inspection items and mutating repair items in the same table. The runner and the workflow cooperate so that only one item changes the worktree at a time. This rule protects the diff an operator or reviewer reads and keeps one verification result tied to one change set.

---

## 2. HOW IT WORKS

### Runner Side

When a ready set contains a mutating item, `next` returns only the first such item in table order. Read-only ready items can still be returned together when no writer is ready. `record` applies the same rule from the write side: a mutating unit is refused while another ready mutating unit is still open, and the refusal names the open writer. The log holds no dispatch row, so a dispatched writer is a ready unit with no row, and readiness is the signal the writer guard reads. The runner never dispatches an executor. It runs an item's verify only when it records that item with `--run`.

### Workflow Side

The dispatch step walks the ready list in the returned order. It dispatches each item's executor with the item's evidence bar and records the item with `loop.cjs record --run`, so the runner runs the declared verify itself and stores the exit code it observed. The step then reads the printed row and the resulting diff. A mutating item is finished through that record before another mutating item is dispatched. A refusal from `record` stops the run as `BLOCKED`, because the refused row left the item unfinished and re-dispatching it would repeat the same failure.

### Operating Rules

The mode skill states the rule three ways. Keep one mutating writer active per worktree. Do not dispatch another mutating item until the current item is verified and recorded. Never run concurrent mutating dispatches against one worktree. The workflow repeats the constraint for each dispatch, so a manual run and an automated run follow the same rule.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Skill contract | States the one-writer rule and the concurrent-dispatch prohibition. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Filters the ready list to the first mutating item and refuses a second open writer at record time. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Enforces one mutating dispatch at a time and a record before the next writer. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers the first-writer filter, the ready list order and the record refusal for a second open writer. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/next-single-writer.md` | Manual playbook | Checks that two independent writers produce one ready item. |

---

## 4. SOURCE METADATA

- Group: Safety guards
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `safety-guards/single-writer-rule.md`

Related references:
- [next-command.md](../runner-commands/next-command.md) - The command that applies the filter.
- [verified-record-guard.md](verified-record-guard.md) - The record rule that closes the writer.
