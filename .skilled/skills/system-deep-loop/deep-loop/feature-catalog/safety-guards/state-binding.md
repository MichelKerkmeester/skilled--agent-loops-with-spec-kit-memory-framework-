---
title: "State binding and refusals"
description: "Binds every state row to one packet and one worktree and refuses unsafe state files."
trigger_phrases:
  - "State binding and refusals"
  - "loop state binding"
  - "loop-state.jsonl guard"
  - "regular file guard"
version: 1.0.1.0
---

# State binding and refusals

## 1. OVERVIEW

Binds every state row to one packet and one worktree and refuses unsafe state files.

`loop-state.jsonl` is an append-only log beside the goal. A row is only useful if later commands can trust where it came from. The runner records the packet and worktree on every row, checks them on every read and refuses a state file that could redirect a write outside the packet.

---

## 2. HOW IT WORKS

### Packet And Worktree Binding

Each row carries `packet_path` relative to the Git top level and `worktree` as that absolute top level. When Git cannot provide a top level, both values use the real packet directory with symlinks resolved. A symlinked packet directory therefore binds the same as its target.

On each read, the runner starts at the latest rebind row. Rows from that point must match the current packet and worktree. Rows written before the latest rebind may carry an older binding. A mismatch is refused with the message that the state file is bound to a different packet or worktree, and the repair is a rebind after the operator approves the move.

### Contract Digests

Every record and rebind row carries the SHA-256 digest of `goal.md` and `loop.md` in a `contract` object. Before `next`, `record` or `status` reads state, it compares the stored digest with the current files. A changed contract is refused with the message that the goal or loop changed since the loop was approved. The repair is a rebind after the operator approves the edit.

The workflow pins the approved contract with a `rebind` row straight after the operator approves the loop, or straight after an `:auto` check, and before the first record. Until a row carries a digest, the first record stamps whatever `goal.md` and `loop.md` hold at that moment, so an edit made between the check and the first record would become the approved contract. A packet whose rows still carry the current digest is also what the resume check reads to decide that a loop may continue at `next`.

### Regular-File Guard

The runner accepts only a regular file at `loop-state.jsonl`. A symlink is refused with the message that the state file must be a regular file, not a symlink. A directory, FIFO, socket or device is refused as a non-regular file. The guard exists because a symlink could redirect reads and writes outside the packet, and a dangling link would be created as its target on append. A missing state file is allowed, because the first record creates it.

### Other Refusals

The runner refuses a state file whose line is not valid JSON and names the line. A hand-edited or copied file that lacks a final newline gets the newline added before the append, so two JSON objects cannot merge into one invalid line. Every refusal exits 1, prints an `ok: false` errors array and leaves the state file unchanged. A usage error exits 2.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements binding resolution, digest checks, the regular-file guard and refusal exits. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the state fields, binding rule and rebind requirement. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers binding mismatch, edited contracts, the pin that refuses an edit made before the first record, symlink refusals, non-regular files, invalid JSON and non-Git real-path binding. |

---

## 4. SOURCE METADATA

- Group: Safety guards
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `safety-guards/state-binding.md`

Related references:
- [record-command.md](../runner-commands/record-command.md) - The command that writes bound rows.
- [rebind-command.md](../runner-commands/rebind-command.md) - The command that re-approves a changed binding.
