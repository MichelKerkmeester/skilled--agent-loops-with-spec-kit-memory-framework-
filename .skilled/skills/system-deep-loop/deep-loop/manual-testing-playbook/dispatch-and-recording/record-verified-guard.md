---
title: "DLM-004 -- Record refuses an unverified row"
description: "This scenario validates the record guard that refuses a caller-supplied verified row and accepts only the exit the runner observes from the declared verify."
version: 1.0.1.0
---

# DLM-004 -- Record refuses an unverified row

This document captures the realistic operator contract, current behavior, execution flow, source anchors and metadata for `DLM-004`.

---

## 1. OVERVIEW

This scenario validates `loop.cjs record` for `DLM-004`. It focuses on the three ways a verified row can be attempted and the single way it is accepted.

### Why This Matters

A verified row is the runner's only closure signal. If a claim, an unrun command or a supplied exit code could mark an item verified, the loop would report done without evidence. The runner now refuses every self-reported verified row and runs the declared verify itself.

Scenario style: single prompt. The verdict is the two refusals, the observed exits, the appended rows and the state file contents.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-004` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that `record` refuses a verified row that supplies its own command and exit, refuses a `--run` that names a different command and accepts only the run whose own exit is zero.
- Real user request: Try the shortcuts an operator might take when closing an item and show which one the runner accepts.
- Prompt: `Try to record a verified result without a verification command, then with a command the item does not declare, and show that only the declared command with exit 0 is accepted.`
- Expected execution process: Build one list packet whose item declares a `grep` on a packet file, attempt the self-reported record and a `--run` with a different command, then record with `--run` before and after the evidence file exists.
- Expected signals: The two attempts exit 1 with `"ok":false` and leave no state row. The first `--run` appends a `failed` row carrying the exit `grep` returned, the second appends a `verified` row with exit 0, and the state log ends with two rows.
- Desired user-visible outcome: The operator can state that verified closure rests only on the exit the runner observes.
- Pass/fail: PASS if both attempts are refused without a state row, the first run appends `failed` with exit 2 and the second appends `verified` with exit 0. FAIL if an attempt writes a row, a supplied exit decides a row or the declared run is refused.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Try to record a verified result without a verification command, then with a command the item does not declare, and show that only the declared command with exit 0 is accepted.`

### Commands

```bash
DLM=/tmp/dlm-004
export DLM
rm -rf "$DLM"
mkdir -p "$DLM/packet"

cat > "$DLM/packet/goal.md" <<'EOF'
### Decisions

| ID | Decision |
|---|---|
| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report the open items. |
EOF

cat > "$DLM/packet/loop.md" <<'EOF'
---
title: "Loop: inspect one input"
description: "One read-only item with a declared verify."
trigger_phrases:
  - "inspect one input"
importance_tier: "normal"
contextType: "general"
---

| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | the input passes the check | grep -q pass "$DLM/packet/input.md" |
EOF

echo "--- self-reported verified"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/packet" --item inspect --status verified --verify-cmd 'grep -q pass "$DLM/packet/input.md"' --exit 0
echo "self-reported exit=$?"
test ! -e "$DLM/packet/loop-state.jsonl" && echo "state=absent"

echo "--- different verify command"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/packet" --item inspect --run --verify-cmd 'true'
echo "different-cmd exit=$?"
test ! -e "$DLM/packet/loop-state.jsonl" && echo "state=absent"

echo "--- run before the evidence exists"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/packet" --item inspect --run --exit 0
echo "failed-run exit=$?"
wc -l < "$DLM/packet/loop-state.jsonl"

echo "--- rerun after the evidence is written"
printf 'pass\n' > "$DLM/packet/input.md"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/packet" --item inspect --run
echo "verified-run exit=$?"
wc -l < "$DLM/packet/loop-state.jsonl"
```

Run the block from the repository root. The fixture sits outside a Git work tree, so the runner takes the directory the block runs from as the project root and the declared verify reads the packet through the exported `DLM`.

### Expected

- The self-reported attempt prints `"ok":false` with the error `verified is recorded only by --run, which executes the item verify itself` and the hint `record --packet <dir> --item inspect --run`, exits 1 and prints `state=absent`.
- The different-command attempt prints `"ok":false` with the error `record --run verifies the item's declared verify or its repaired verify; drop --verify-cmd`, exits 1 and prints `state=absent`.
- The first run prints a row with `"status":"failed"`. Its `"verify"` object holds `"exit":2` and `"timed_out":false`. Its `output_tail` ends in `No such file or directory`. The supplied `--exit 0` is not read. It exits 0, then `failed-run exit=0`, and the state log has one line.
- The rerun prints a row with `"status":"verified"`. Its `"verify"` object holds the declared `"cmd"`, `"exit":0` and `"timed_out":false`. Its `output_tail` is empty. It exits 0, then `verified-run exit=0`, and the state log has two lines.

### Evidence

Capture the full command transcript, the two refusal lines, both appended rows, the two `state=absent` lines and both line counts. The packet under `/tmp/dlm-004` holds the failed and verified rows.

### Pass / Fail

- **Pass**: Both attempts exit 1 with the named errors and write no state row. The first run appends exactly one `failed` row with the observed exit and the rerun appends exactly one `verified` row with exit 0.
- **Fail**: An attempt writes a row, a supplied exit decides a row, the declared run is refused, or the appended rows omit the command or the exit.

### Failure Triage

1. If the self-reported attempt writes a row, inspect the `--status verified` guard and confirm the call passes `--status verified` rather than `--run`.
2. If the first run appends a `verified` row, the supplied `--exit 0` reached the row, so the `--run` path did not execute the declared command.
3. If the rerun stays `failed`, confirm `DLM` is exported and that `$DLM/packet/input.md` contains `pass`.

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
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Runner that implements the verified-record guard |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Record rules and state fields |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated verified-guard coverage |

---

## 5. SOURCE METADATA

- Group: Dispatch and Recording
- Playbook ID: DLM-004
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `dispatch-and-recording/record-verified-guard.md`
- Scenario style: single prompt
