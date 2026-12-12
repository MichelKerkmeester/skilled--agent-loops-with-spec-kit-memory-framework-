---
title: "Loop shapes"
description: "Matches the work table to a list, rotation or graph plan."
trigger_phrases:
  - "Loop shapes"
  - "list loop"
  - "rotation loop"
  - "graph loop"
version: 1.0.1.0
---

# Loop shapes

## 1. OVERVIEW

Matches the work table to a list, rotation or graph plan.

The shape word in the goal row decides how the runner reads the table. Lists and graphs are one-pass shapes. `next` scans items in table order and considers an item ready when its `after` dependencies have verified records. If any ready item mutates, `next` returns only the first ready mutating item. Otherwise, it returns all ready items together in table order. Table order therefore determines selection order among ready items, but does not make a list run one item at a time. A rotation repeats a set of items over declared areas until a round is clean or the cap is reached. The table rules are the same for every shape, and each shape adds one structural requirement.

---

## 2. HOW IT WORKS

### List

A list shape runs each item once and must not contain a repeat line. The loop is done when every item has a verified record. A list is the smallest shape and fits work whose items are known up front.

### Rotation

A rotation shape requires exactly one repeat line. The line names the repeated items and the ordered areas. A round completes when every repeated item has a verified record for every declared area in that round. The runner picks the first declared area that still has repeat work and applies the `after` dependencies within that area. A non-repeat item can sit in the same table and must also be verified before a clean rotation can stop as `done`.

The rotation close uses the findings from the last completed round. A clean round with every non-repeat item verified stops as `done`. A round that leaves P0 or P1 findings and fixes none stops as `no_progress`. A rotation that reaches its cap with findings still open stops as `capped`.

### Graph

A graph shape runs each item once and must not contain a repeat line. An item becomes ready only when every dependency has a verified record. With no edges, the items are independent and are offered under the same `next` rules as a list. The loop is done when every item is verified.

### Repeat Line

The repeat line has the form `repeat: <id>, <id> over <area>, <area>`. The ids must exist in the table, each id and area must appear once, and the area list must contain at least one non-empty area. A duplicated id or area counts as a separate unit while one row satisfies every copy, so a duplicate can report `done` after one unit ran. That is why the contract asks for unique ids and areas.

### Nested Cycles

When one item hides its own repeated cycle, such as a review that repeats over several areas until it is clean, make that cycle a child loop. The child gets its own folder with its own `goal.md`, `loop.md` and cap. The parent row's verify can run `loop.cjs status` against the child and require the child stop to be `done`.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the list, rotation and graph examples and the repeat line. |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Applies the shape rules and repeat-line validation. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers list, rotation and graph acceptance, repeat-line refusals and dependency edges. |
| `.skilled/skills/system-deep-loop/manual-testing-playbook/loop-mode/check-contract-shape.md` | Manual playbook | Checks a valid rotation and a list contract with a repeat line. |

---

## 4. SOURCE METADATA

- Group: Loop contract
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `loop-contract/loop-shapes.md`

Related references:
- [goal-loop-decision.md](goal-loop-decision.md) - The shape word and cap in the goal row.
- [loop-table.md](loop-table.md) - The table columns and item rules.
