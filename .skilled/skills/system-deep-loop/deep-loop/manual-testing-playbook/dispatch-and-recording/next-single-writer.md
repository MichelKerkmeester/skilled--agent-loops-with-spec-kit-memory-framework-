---
title: "DLM-003 -- Next returns at most one mutating item"
description: "This scenario validates the runner's ready-work selection for two mutating items, for two read-only items and for the records that readiness refuses."
version: 1.0.1.0
---

# DLM-003 -- Next returns at most one mutating item

This document captures the realistic operator contract, current behavior, execution flow, source anchors and metadata for `DLM-003`.

---

## 1. OVERVIEW

This scenario validates `loop.cjs next` for `DLM-003`. It focuses on the single-writer rule, the read-only batch rule and the record guard that reads the same readiness.

### Why This Matters

Two writers in one worktree can overwrite each other. The runner returns only the first ready writer so the orchestrator can finish and record it before another writer starts, while read-only items may still be dispatched together. `record` reads the same readiness, so a second writer or an item whose `after` item is unverified is refused before its verify runs.

Scenario style: single prompt. The verdict is a direct reading of the `ready` arrays and the two refusals.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-003` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that `next` returns one ready mutating item in table order, returns every ready read-only item together and refuses a record for the second writer or for an item that waits on an unverified item.
- Real user request: Check how many items the runner offers when two writers are ready, then try to close the second writer and an item whose dependency has not run.
- Prompt: `Ask the runner for the next work in a packet with two ready writers and in one with two ready readers, and report how many items come back each time.`
- Expected execution process: Build one list packet with two ready writers, one with two ready readers and one with a read-only item that waits for another, then run `next` on each and attempt the two records that readiness refuses.
- Expected signals: The two-writer packet returns a one-item `ready` array whose id is the first declared writer. The two-reader packet returns a two-item `ready` array with both ids. The ordered packet returns only `inspect`. Both record attempts exit 1 with `"ok":false` and write no state row.
- Desired user-visible outcome: The operator can state the single-writer rule, the read-only batch rule and the record refusals that follow from readiness.
- Pass/fail: PASS if the two-writer packet returns only `write-first`, the two-reader packet returns both readers, the ordered packet returns only `inspect`, and both record attempts are refused without a state row. FAIL if both writers appear, the wrong writer appears, a ready reader is omitted, an unready record is accepted or a refusal writes a row.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Ask the runner for the next work in a packet with two ready writers and in one with two ready readers, and report how many items come back each time.`

### Commands

```bash
DLM=/tmp/dlm-003
export DLM
rm -rf "$DLM"
mkdir -p "$DLM/writers" "$DLM/readers" "$DLM/ordered"

cat > "$DLM/writers/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report the open items. |
EOF

cat > "$DLM/writers/loop.md" <<'EOF'
---
title: "Loop: two ready writers"
description: "Two mutating items with no dependency."
trigger_phrases:
  - "two ready writers"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| write-first | | local agent | yes | the first change has a diff | git diff --check |
| write-second | | local agent | yes | the second change has a diff | git diff --check |
EOF

cat > "$DLM/readers/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report the open items. |
EOF

cat > "$DLM/readers/loop.md" <<'EOF'
---
title: "Loop: two ready readers"
description: "Two read-only items with no dependency."
trigger_phrases:
  - "two ready readers"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| read-first | | local agent | no | the first summary is present | test -s "$DLM/readers/first-summary.md" |
| read-second | | local agent | no | the second summary is present | test -s "$DLM/readers/second-summary.md" |
EOF

cat > "$DLM/ordered/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report the open items. |
EOF

cat > "$DLM/ordered/loop.md" <<'EOF'
---
title: "Loop: inspect then review"
description: "One read-only item that waits for another."
trigger_phrases:
  - "inspect then review"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the input summary is present | test -s "$DLM/ordered/summary.md" |
| review | inspect | local agent | no | the review names a source for each claim | test -s "$DLM/ordered/review.md" |
EOF

echo "--- writers"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs next --packet "$DLM/writers"
echo "writers exit=$?"
echo "--- readers"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs next --packet "$DLM/readers"
echo "readers exit=$?"
echo "--- second writer"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/writers" --item write-second --run
echo "second-writer exit=$?"
test ! -e "$DLM/writers/loop-state.jsonl" && echo "state=absent"
echo "--- ordered"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs next --packet "$DLM/ordered"
echo "ordered exit=$?"
echo "--- item before its dependency"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/ordered" --item review --run
echo "not-ready exit=$?"
test ! -e "$DLM/ordered/loop-state.jsonl" && echo "state=absent"
```

### Expected

- The writers call prints one JSON line with `"stop":"continue"`, `"round":1` and a `ready` array of length 1 whose only id is `write-first`.
- The readers call prints one JSON line with `"stop":"continue"` and a `ready` array of length 2 whose ids are `read-first` and `read-second` in table order.
- The ordered call prints one JSON line with `"stop":"continue"` and a `ready` array holding only `inspect`.
- The second-writer attempt prints `"ok":false` with the error `record is refused for mutating item write-second while write-first is the open writer`, exits 1 and prints `state=absent`.
- The not-ready attempt prints `"ok":false` with the error `record requires a ready item; review is not ready, ready now: inspect`, exits 1 and prints `state=absent`.
- Every `next` call exits 0.

### Evidence

Capture the full command transcript, the three `next` JSON lines, both refusal lines, the two `state=absent` lines and every `exit=` line. The fixture packets under `/tmp/dlm-003` are the inputs.

### Pass / Fail

- **Pass**: The writers packet returns only `write-first`, the readers packet returns both read-only ids, the ordered packet returns only `inspect`, both record attempts are refused and every `next` call exits 0.
- **Fail**: Both writers are returned, the returned writer is not the first declared one, a ready reader or the ordered `inspect` is missing, a refused record writes a row, or an exit status differs.

### Failure Triage

1. If both writers appear, confirm both rows carry `mutates` set to `yes` and check the runner version at `scripts/loop.cjs`.
2. If the wrong writer appears, confirm `write-first` is the first data row in the table.
3. If a reader or the ordered `inspect` is missing, run `check` on the packet and confirm the table and goal row are valid before retrying `next`.
4. If a refused record writes a row, confirm the attempt carries `--run` and that no earlier row for the item exists.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page, review protocol and orchestration guide |
| [loop-mode.md](../../../feature-catalog/loop-mode/loop-mode.md) | Hub feature-catalog entry for the loop mode |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Runner that implements `next` and ready-item selection |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Ready-item and single-writer rules |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated single-writer and read-only batch coverage |

---

## 5. SOURCE METADATA

- Group: Dispatch and Recording
- Playbook ID: DLM-003
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `dispatch-and-recording/next-single-writer.md`
- Scenario style: single prompt
