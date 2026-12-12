---
title: "DLM-006 -- Status reports each stop value"
description: "This scenario validates the runner's status output for the done, blocked, no_progress and capped stop values and the record refusal each final stop applies."
version: 1.0.1.0
---

# DLM-006 -- Status reports each stop value

This document captures the realistic operator contract, current behavior, execution flow, source anchors and metadata for `DLM-006`.

---

## 1. OVERVIEW

This scenario validates `loop.cjs status` for `DLM-006`. It focuses on the four stop values, the state each one describes and the record refusal the three final stops apply.

### Why This Matters

The orchestrator reports the stop value the runner prints, never a derived one. An operator who cannot reproduce each stop from a small packet cannot tell an honest close from a loop that stopped early. A record after a final stop is refused, so a closed loop cannot grow another row.

Scenario style: single prompt. The verdict is a direct reading of four status JSON lines and the three record refusals.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-006` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that `status` reports `done`, `blocked`, `no_progress` and `capped` from the state each condition describes and that a record after a final stop is refused.
- Real user request: Walk the runner through the four ways a loop stops, report each printed stop and reason, then try to add one more record after each final stop.
- Prompt: `Walk four small packets through the runner until status reports done, blocked, no_progress and capped, and report each stop with its reason.`
- Expected execution process: Build one list packet for `blocked`, one for `done` and two rotation packets for `no_progress` and `capped`, record every row through `record --run` against a declared verify, then run `status` on each and attempt one more record after the three final stops.
- Expected signals: The four calls print `"stop":"blocked"`, `"stop":"done"`, `"stop":"no_progress"` and `"stop":"capped"` with the matching reasons. The blocked packet returns no ready work from `next`. Each record after `done`, `no_progress` or `capped` exits 1 with `"ok":false` and a refusal naming that stop, and it appends no row.
- Desired user-visible outcome: The operator can name each stop value, the state that produced it, the reason the runner printed and the write each final stop refuses.
- Pass/fail: PASS if all four status calls print the named stop and reason, the blocked `next` returns an empty `ready` array and the three final-stop records are refused without a new row. FAIL if a stop or reason differs, a status call exits nonzero, the blocked packet offers work or a final-stop record is accepted.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Walk four small packets through the runner until status reports done, blocked, no_progress and capped, and report each stop with its reason.`

### Commands

```bash
DLM=/tmp/dlm-006
export DLM
rm -rf "$DLM"
mkdir -p "$DLM/blocked" "$DLM/done" "$DLM/no-progress" "$DLM/capped"

cat > "$DLM/blocked/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report the open items. |
EOF

cat > "$DLM/blocked/loop.md" <<'EOF'
---
title: "Loop: inspect one input"
description: "One read-only item."
trigger_phrases:
  - "inspect one input"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the input passes the check | test -s "$DLM/blocked/notes.md" |
EOF

cat > "$DLM/done/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report the open items. |
EOF

cat > "$DLM/done/loop.md" <<'EOF'
---
title: "Loop: inspect one input"
description: "One read-only item."
trigger_phrases:
  - "inspect one input"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the input passes the check | test -s "$DLM/done/notes.md" |
EOF

cat > "$DLM/no-progress/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: rotation. Cap: 3 rotations. No-progress exit: stop after one full rotation with no fix and report the open findings. |
EOF

cat > "$DLM/no-progress/loop.md" <<'EOF'
---
title: "Loop: review each area"
description: "Rotation over two areas."
trigger_phrases:
  - "review each area"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | each area has a recorded finding | test -s "$DLM/no-progress/review.md" |

repeat: inspect over source files, test files
EOF

cat > "$DLM/capped/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: rotation. Cap: 1 rotation. No-progress exit: stop after one full rotation with no fix and report the open findings. |
EOF

cat > "$DLM/capped/loop.md" <<'EOF'
---
title: "Loop: review each area"
description: "Rotation over two areas."
trigger_phrases:
  - "review each area"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | each area has a recorded finding | test -s "$DLM/capped/review.md" |

repeat: inspect over source files, test files
EOF

echo "--- blocked"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/blocked" --item inspect --run
echo "blocked-record exit=$?"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet "$DLM/blocked"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs next --packet "$DLM/blocked"

echo "--- done"
printf 'the input passes the check\n' > "$DLM/done/notes.md"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/done" --item inspect --run
echo "done-record exit=$?"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet "$DLM/done"
echo "--- record after done"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/done" --item inspect --run
echo "done-refused exit=$?"

echo "--- no_progress"
printf 'source files: one P0 finding\ntest files: one P1 finding\n' > "$DLM/no-progress/review.md"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/no-progress" --item inspect --area "source files" --p0 1 --p1 0 --fixed 0 --run
echo "source-record exit=$?"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/no-progress" --item inspect --area "test files" --p0 0 --p1 1 --fixed 0 --run
echo "test-record exit=$?"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet "$DLM/no-progress"
echo "--- record after no_progress"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/no-progress" --item inspect --area "source files" --run
echo "no-progress-refused exit=$?"

echo "--- capped"
printf 'source files: one P0 finding\ntest files: one P1 finding\n' > "$DLM/capped/review.md"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/capped" --item inspect --area "source files" --p0 1 --p1 0 --fixed 1 --run
echo "source-record exit=$?"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/capped" --item inspect --area "test files" --p0 0 --p1 1 --fixed 0 --run
echo "test-record exit=$?"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet "$DLM/capped"
echo "--- record after capped"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/capped" --item inspect --area "source files" --run
echo "capped-refused exit=$?"
```

Run the block from the repository root. The fixtures sit outside a Git work tree, so the runner takes the directory the block runs from as the project root and each declared verify reads its packet through the exported `DLM`.

### Expected

- The blocked record appends a `failed` row with `"verify"` holding `"exit":1` and an empty `"output_tail"`, then `blocked-record exit=0`. The blocked status prints `"stop":"blocked"` with the reason `latest row for inspect is failed`, and the following `next` prints `"ready":[]` with `"stop":"blocked"`.
- The done record appends a `verified` row with `"verify"` holding `"exit":0`, then `done-record exit=0`. The done status prints `"stop":"done"` with the reason `every item is verified`.
- The record after done prints `"ok":false` with `record is refused while the loop stop is done (every item is verified)`, exits 1 and prints `done-refused exit=1`.
- The two no-progress records append `verified` rows with `"exit":0`, then `source-record exit=0` and `test-record exit=0`. The status prints `"stop":"no_progress"` with the reason `the last completed round left findings and fixed none`, `"round":2`, `"items_done":2`, `"items_total":2`, an empty `open_items` and `findings` at `{"p0":1,"p1":1,"fixed":0}`.
- The record after no_progress prints `"ok":false` with `record is refused while the loop stop is no_progress (the last completed round left findings and fixed none)`, exits 1 and prints `no-progress-refused exit=1`.
- The two capped records append `verified` rows with `"exit":0`, then `source-record exit=0` and `test-record exit=0`. The status prints `"stop":"capped"` with the reason `the completed round count reached the cap`, `"round":2`, `"items_done":2`, `"items_total":2`, an empty `open_items` and `findings` at `{"p0":1,"p1":1,"fixed":1}`.
- The record after capped prints `"ok":false` with `record is refused while the loop stop is capped (the completed round count reached the cap)`, exits 1 and prints `capped-refused exit=1`.

### Evidence

Capture the full command transcript, every appended row, the four status JSON lines, the blocked `next` line, the three refusal lines and every `exit=` line. The state rows under `/tmp/dlm-006` are the inputs status reads.

### Pass / Fail

- **Pass**: All four status calls print the named stop and reason, the blocked `next` returns no ready work, the three final-stop records are refused without a new row and every record call exits 0.
- **Fail**: A stop or reason differs, a status call exits nonzero, the blocked packet still offers ready work or a final-stop record is accepted.

### Failure Triage

1. If a stop value differs, run `status` again and read the latest state row for the item and area that decides the stop.
2. If `no_progress` is not reported, confirm the completed rotation has at least one P0 or P1 finding and `fixed` is 0.
3. If `capped` is not reported, confirm the cap is 1 rotation and both repeat areas have a completed round.
4. If `blocked` still offers work, inspect the latest row for the failed item and confirm its status is `failed`.
5. If a final-stop record is accepted, confirm the stop the preceding `status` printed and that the record ran against the same packet.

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
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Runner that implements `record`, `next` and `status` |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Stop order and finding-count rules |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated stop-value coverage |

---

## 5. SOURCE METADATA

- Group: Stop and Status
- Playbook ID: DLM-006
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `stop-and-status/status-stop-values.md`
- Scenario style: single prompt
