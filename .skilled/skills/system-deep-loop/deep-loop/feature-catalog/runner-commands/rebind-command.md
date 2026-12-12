---
title: "Rebind command"
description: "Re-approves an edited contract or a moved packet for the existing state log."
trigger_phrases:
  - "Rebind command"
  - "loop.cjs rebind"
  - "re-approve loop contract"
  - "packet moved"
version: 1.0.1.0
---

# Rebind command (loop.cjs rebind)

## 1. OVERVIEW

Re-approves an edited contract or a moved packet for the existing state log.

The runner detects a changed contract or a changed packet binding and refuses further work until an operator approves the change. `rebind` records that approval. It appends one marker row with the current binding and the current digests of `goal.md` and `loop.md`.

---

## 2. HOW IT WORKS

### When To Run It

Run `rebind` once straight after the operator approves the loop, or straight after a passing check in `:auto`, and before the first record. That row pins the contract the operator approved. Run it again after the operator approves an edited `goal.md` or `loop.md`, or after the packet moves to a new path or checkout. Without the marker row, the first record stamps whatever the two files hold at that moment, and `next`, `record` and `status` refuse a changed contract with the message that the contract changed since the loop was approved. Those commands also refuse a state row bound to another packet or worktree.

### What It Writes

The command appends one row with `kind` set to `rebind`, the current `packet_path` and `worktree`, and a `contract` object with the current SHA-256 digest of `goal.md` and `loop.md`. It prints the row it wrote. The command validates the contract before it appends, so a broken contract cannot be re-approved.

### Binding Reset

The latest rebind row resets the binding check floor. Rows written before it may carry an older binding, and rows from the rebind onward must match the current packet and worktree. This is how a moved packet or a repaired checkout becomes usable again without editing the state log by hand.

### Exit Codes

A successful rebind exits 0. A contract failure or a state refusal exits 1 with an `ok: false` errors array. A usage error exits 2. The state log stays append-only in every case.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements the rebind row, digest capture and binding reset. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents when rebind is required and what it records. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Names rebind as the repair for a refused contract or binding. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers edited-contract refusal, rebind approval and repairing rows bound to another worktree. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/rebind-command.md`

Related references:
- [record-command.md](record-command.md) - The work rows that carry the contract digest.
- [state-binding.md](../safety-guards/state-binding.md) - The packet and worktree binding rules.
