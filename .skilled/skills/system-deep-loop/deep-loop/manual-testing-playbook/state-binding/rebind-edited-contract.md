---
title: "DLM-007 -- Rebind re-approves an edited contract"
description: "This scenario validates the contract-digest guard that refuses an edited loop.md until rebind records a new approval."
version: 1.0.1.0
---

# DLM-007 -- Rebind re-approves an edited contract

This document captures the realistic operator contract, current behavior, execution flow, source anchors and metadata for `DLM-007`.

---

## 1. OVERVIEW

This scenario validates `loop.cjs rebind` for `DLM-007`. It focuses on the digest check that refuses a changed contract and the rebind row that re-approves it.

### Why This Matters

An edited contract changes what the loop promises. The runner must refuse to continue against unapproved work, and the operator must have one explicit re-approval action rather than editing the state log.

Scenario style: single prompt. The verdict is the refusal message, the rebind row and the edited verify command returned by `next`.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-007` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that an edited `loop.md` is refused until `rebind` records new digests and that the next call uses the edited verify command.
- Real user request: Change a loop's verification command after it starts, then re-approve the change and continue.
- Prompt: `Approve a loop, edit its contract, show the runner refuses it, then rebind and show the next call uses the edited verify.`
- Expected execution process: Pin the approved contract with one `rebind` row, edit the item's verify command, run `next`, run `rebind`, then run `next` again.
- Expected signals: The approval `rebind` exits 0 with `"kind":"rebind"`. The first `next` exits 1 with `goal.md or loop.md changed since the loop was approved; run rebind to re-approve`. The second `rebind` exits 0 with `"kind":"rebind"`. The last `next` exits 0 and returns the edited verify command.
- Desired user-visible outcome: The operator can state that contract edits require a rebind and that the loop then uses the new command.
- Pass/fail: PASS if the first rebind pins the contract, the changed contract is refused before the second rebind and the next call after it returns the edited verify. FAIL if the edited contract runs before rebind, a rebind fails, or the old verify is still returned.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Approve a loop, edit its contract, show the runner refuses it, then rebind and show the next call uses the edited verify.`

### Commands

```bash
DLM=/tmp/dlm-007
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

echo "--- approve"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rebind --packet "$DLM/packet"
echo "approve exit=$?"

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
| inspect | | local agent | no | the input passes the v2 check | node check-v2.cjs |
EOF

echo "--- changed contract"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs next --packet "$DLM/packet"
echo "changed exit=$?"

echo "--- rebind"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rebind --packet "$DLM/packet"
echo "rebind exit=$?"

echo "--- next after rebind"
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs next --packet "$DLM/packet"
echo "after-rebind exit=$?"
wc -l < "$DLM/packet/loop-state.jsonl"
```

### Expected

- The approval `rebind` prints one row with `"kind":"rebind"` and `contract` digests, exits 0 and prints `approve exit=0`.
- The changed-contract `next` prints `"ok":false` with the error `goal.md or loop.md changed since the loop was approved; run rebind to re-approve`, exits 1 and prints `changed exit=1`.
- The second `rebind` prints one row with `"kind":"rebind"` and the new `contract` digests, exits 0 and prints `rebind exit=0`.
- The next call prints `"stop":"continue"` with a ready item whose `verify` is `node check-v2.cjs`, exits 0 and prints `after-rebind exit=0`.
- The state log has two lines.

### Evidence

Capture the full command transcript, all JSON lines and exit statuses plus the final line count. The packet under `/tmp/dlm-007` holds the approval row and the rebind row.

### Pass / Fail

- **Pass**: The first rebind writes the approval row, the changed contract is refused before the second rebind with the named error, that rebind writes one rebind row and the next call returns the edited verify command with exit 0.
- **Fail**: The edited contract runs before rebind, a `rebind` fails or writes no row, or the old verify command is still returned.

### Failure Triage

1. If the changed contract is not refused, confirm the `loop.md` edit changes the verify cell and therefore its digest.
2. If `rebind` fails, read its `errors` array and confirm the packet still passes `check`.
3. If the next call returns the old verify, confirm the second `next` runs after the rebind row was appended and that the packet path is unchanged.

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
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Runner that implements the digest check and `rebind` |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract digests and rebind rules |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated changed-contract and rebind coverage |

---

## 5. SOURCE METADATA

- Group: State Binding
- Playbook ID: DLM-007
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `state-binding/rebind-edited-contract.md`
- Scenario style: single prompt
