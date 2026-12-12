---
title: "DLM-005 -- Record refuses an unknown flag"
description: "This scenario validates that record rejects the unknown --diff-read option as a usage error before it writes any state."
version: 1.0.1.0
---

# DLM-005 -- Record refuses an unknown flag

This document captures the realistic operator contract, current behavior, execution flow, source anchors and metadata for `DLM-005`.

---

## 1. OVERVIEW

This scenario validates the `record` argument parser for `DLM-005`. It focuses on an option the runner does not accept.

### Why This Matters

An unknown flag must not be silently ignored. A silently ignored option would let an operator believe an extra guard ran when the runner only saw a normal record. The parser treats the option as a usage error and exits 2.

Scenario style: single prompt. The verdict is the exit status, the usage error and the untouched state path.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-005` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that `record` exits 2 for `--diff-read`, prints a usage error naming `record` and writes no state row.
- Real user request: Try recording a verified item with a flag the runner may not support and report the result.
- Prompt: `Try recording a verified item with a --diff-read flag and report what the runner does with the unknown option.`
- Expected execution process: Build one list packet, then run one `record --run` command that adds `--diff-read`.
- Expected signals: The command exits 2, prints `"ok":false` with a `usage: record` line and leaves `loop-state.jsonl` absent.
- Desired user-facing outcome: The operator can state that unknown options are usage errors, not ignored extras.
- Pass/fail: PASS if the command exits 2 with the usage error and creates no state row. FAIL if the option is accepted, a row is written, or the exit status differs.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Try recording a verified item with a --diff-read flag and report what the runner does with the unknown option.`

### Commands

```bash
DLM=/tmp/dlm-005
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
| inspect | | local agent | no | the input passes the check | node check.cjs |
EOF

node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet "$DLM/packet" --item inspect --run --diff-read
echo "diff-read exit=$?"
test ! -e "$DLM/packet/loop-state.jsonl" && echo "state=absent"
```

### Expected

- The command prints one JSON line with `"ok":false` and an error that begins `usage: record --packet <dir> --item <id> (--run | --status <failed|repaired>) [options]`.
- The command exits 2 and prints `diff-read exit=2`.
- `loop-state.jsonl` does not exist, so the script prints `state=absent`.

### Evidence

Capture the full command transcript, the JSON line, the `diff-read exit=` line and the `state=absent` line. The packet under `/tmp/dlm-005` is the fixture.

### Pass / Fail

- **Pass**: The command exits 2 with the usage error naming `record` and leaves no state row.
- **Fail**: The command exits 0 or 1, the error does not name the usage form, or a state row appears.

### Failure Triage

1. If the command exits 0, inspect `parseRunnerArgs` in `scripts/loop.cjs` and confirm `--diff-read` is not in the record allowlist.
2. If a row appears, confirm the packet path and the state path point at the same fixture.
3. If the error is a contract refusal rather than a usage error, confirm the packet still passes `check`.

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
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Runner that parses record flags |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Record flag contract |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated usage-error coverage |

---

## 5. SOURCE METADATA

- Group: Dispatch and Recording
- Playbook ID: DLM-005
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `dispatch-and-recording/record-unknown-flag.md`
- Scenario style: single prompt
