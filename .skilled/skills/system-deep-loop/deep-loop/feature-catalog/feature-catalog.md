---
title: "deep-loop: Feature Catalog"
description: "Unified reference combining the complete feature inventory and current-reality reference for the deep-loop system."
trigger_phrases:
  - "deep-loop feature catalog"
  - "dynamic loop mode"
  - "bounded verified loop"
  - "loop contract and runner"
last_updated: "2026-12-12"
version: 1.0.1.0
---

# deep-loop: Feature Catalog

This document combines the current feature inventory for the `deep-loop` system into a single reference. The root catalog acts as the system-level directory: it summarizes the command surface, loop contract, runner commands, safety guards and routing surfaces, and points to the per-feature files that carry the deeper implementation and validation anchors.

---

## 1. OVERVIEW

Use this catalog as the canonical inventory for the live `deep-loop` feature surface. The numbered sections below group the mode by the surface that owns each behavior, so readers can move from a top-level summary into per-feature reference files without losing the contract behind each command.

| Category | What it groups | Primary surfaces |
|---|---|---|
| Command surface | The `/deep:loop` entry point, its execution modes and its visible setup and result lines | [loop.md command router](../../../../commands/deep/loop.md), [deep-loop workflow](../../../../commands/deep/assets/deep-loop.yaml), [presentation contract](../../../../commands/deep/assets/deep-loop-presentation.txt) |
| Loop contract | The goal decision, work table and shape rules that define a loop before work starts | [loop contract](./../references/loop-contract.md), [loop runner](./../scripts/loop.cjs) |
| Runner commands | The five subcommands that check, select, record, report and re-approve loop work | [loop runner](./../scripts/loop.cjs), [runner tests](./../scripts/tests/loop.test.cjs) |
| Safety guards | The dispatch, verification and state rules that keep closure tied to evidence and location | [mode skill](./../SKILL.md), [loop runner](./../scripts/loop.cjs) |
| Routing | Advisor and hub routing that reaches the loop mode through the single deep-loop identity | [hub skill](../../SKILL.md), [mode registry](../../mode-registry.json), [hub router](../../hub-router.json) |

---

## 2. COMMAND SURFACE

These entries cover the `/deep:loop` entry point, the difference between autonomous and approval-gated execution, and the lines an operator sees during setup and close.

### Deep loop command

#### Description

Routes a bounded loop request from /deep:loop into the packet that owns the work.

#### How It Works

The command binds the situation through a mandatory input gate, resolves the owning spec folder and keeps `goal.md`, `loop.md` and `loop-state.jsonl` in that packet. A recorded loop whose state still matches its contract resumes at `next` instead of being drafted again. The command loads the mode skill, the packet router and the loop contract before it runs the workflow, and it never uses the runner as an executor.

#### Source Files

See [`command-surface/deep-loop-command.md`](command-surface/deep-loop-command.md) for full implementation and validation file listings.

---

### Execution modes

#### Description

Runs the loop setup and dispatch as an autonomous or approval-gated execution.

#### How It Works

`:auto` resolves setup without a prompt, fails fast when a required field is missing and proceeds to the first round after the contract check passes and the approved contract is pinned. `:confirm` or no suffix shows the consolidated setup prompt, and the approval gate displays the drafted Loop row and the complete table before round one. Both modes pin the approved contract with `rebind` before that first round, and a packet whose recorded loop still matches its contract resumes at `next`.

#### Source Files

See [`command-surface/execution-modes.md`](command-surface/execution-modes.md) for full implementation and validation file listings.

---

### Setup and result presentation

#### Description

Defines the setup prompt, approval display and result lines an operator sees.

#### How It Works

The presentation contract owns the consolidated setup questions, the round line, the success and stopped-with-findings displays, the Contract refused and Item failed displays, the examples and the next-step suggestions. The Item failed display prints the exit code and output tail the runner observed. The workflow reports the values the runner printed and never derives or rounds them.

#### Source Files

See [`command-surface/setup-and-result-presentation.md`](command-surface/setup-and-result-presentation.md) for full implementation and validation file listings.

---

## 3. LOOP CONTRACT

These entries define the packet files that declare a loop. The runner validates all three parts before it reads or writes state.

### Goal Loop decision

#### Description

Declares the loop shape, cap and no-progress exit in the owning goal.md.

#### How It Works

One Decisions row contains `Loop:` followed by `list`, `rotation` or `graph`. The same row gives a cap in digits or number words and a no-progress exit phrase. Quoted text is masked before the parser reads the row, so a quoted mention cannot declare a shape.

#### Source Files

See [`loop-contract/goal-loop-decision.md`](loop-contract/goal-loop-decision.md) for full implementation and validation file listings.

---

### Loop table

#### Description

Defines ordered work in loop.md with six columns, dependencies and one verify command per row.

#### How It Works

`loop.md` opens with frontmatter and then one table with `id`, `after`, `executor`, `mutates`, `evidence bar` and `verify` in that order. Item ids are unique kebab-case, `after` edges must resolve without a cycle, `mutates` is `yes` or `no`, and each verify cell holds one command that exits nonzero when the evidence bar is unmet.

#### Source Files

See [`loop-contract/loop-table.md`](loop-contract/loop-table.md) for full implementation and validation file listings.

---

### Loop shapes

#### Description

Matches the work table to a list, rotation or graph plan.

#### How It Works

A list or graph declares ordered work without a repeat line. A rotation adds one `repeat:` line that names the repeated item ids and the ordered areas. Every shape may use `after` edges, and a repeated cycle that needs its own cap becomes a child loop with its own packet files.

#### Source Files

See [`loop-contract/loop-shapes.md`](loop-contract/loop-shapes.md) for full implementation and validation file listings.

---

## 4. RUNNER COMMANDS

These entries cover the five `loop.cjs` subcommands. Every subcommand validates the contract first, and the state-writing commands refuse a changed contract until a rebind approves it.

### Check command

#### Description

Validates goal.md and loop.md before any work starts.

#### How It Works

`check` parses the goal decision and the loop table, applies the shape rules and prints one JSON line. A valid packet prints `ok: true` with the shape, cap, items and repeat block. A contract failure prints `ok: false` with an errors array and exits 1, while a usage error exits 2.

#### Source Files

See [`runner-commands/check-command.md`](runner-commands/check-command.md) for full implementation and validation file listings.

---

### Next command

#### Description

Returns the current round, ready items and stop value.

#### How It Works

`next` prints `round`, `ready` and `stop`. It walks repeat areas in declared order, applies `after` dependencies within the active area and returns at most one ready mutating item. When `stop` is not `continue`, `ready` is empty.

#### Source Files

See [`runner-commands/next-command.md`](runner-commands/next-command.md) for full implementation and validation file listings.

---

### Record command

#### Description

Appends one verified, failed or repaired outcome to the loop state log.

#### How It Works

`record` validates the item, the area and the guards, supplies the timestamp and round, then appends one JSON line to `loop-state.jsonl` and prints that row. With `--run` it executes the item's declared verify from the project root under a 120-second timeout and stores the exit code it observed with a short output tail, writing `verified` only for exit zero. A caller-supplied exit code cannot produce a verified row. A repaired row needs the old command, the reason and the new command. A refusal exits 1 without changing the state file.

#### Source Files

See [`runner-commands/record-command.md`](runner-commands/record-command.md) for full implementation and validation file listings.

---

### Status command

#### Description

Reports loop progress, open items, findings and the current stop.

#### How It Works

`status` prints the shape, cap, round, item counts, open items, findings, stop and reason. For a rotation the round is completed rounds plus one, and findings come from the last completed round. For a list or graph, findings sum the counts on the latest row of every item. The stop is chosen in a fixed order from blocked, done, no_progress, capped and continue.

#### Source Files

See [`runner-commands/status-command.md`](runner-commands/status-command.md) for full implementation and validation file listings.

---

### Rebind command

#### Description

Re-approves an edited contract or a moved packet for the existing state log.

#### How It Works

`rebind` appends one row with `kind` set to `rebind`, the current packet and worktree binding and the current digests of `goal.md` and `loop.md`. It runs only after the operator approves an edited contract or a move. Later runner commands accept the new digest and binding from that row.

#### Source Files

See [`runner-commands/rebind-command.md`](runner-commands/rebind-command.md) for full implementation and validation file listings.

---

### Stop values

#### Description

Resolves the loop stop as continue, done, blocked, no_progress or capped.

#### How It Works

The stop order checks a failed latest row first, then clean completion, then a completed rotation that fixed nothing while findings remain, then the cap, and otherwise continues. Only `continue` allows dispatch, and a `done`, `capped` or `no_progress` stop refuses every record, while a `blocked` stop still accepts a record for the unit whose latest row failed or repaired. A close with `no_progress` or `capped` and open P0 or P1 findings takes the goal row's no-progress exit and reports the findings as follow-ups.

#### Source Files

See [`runner-commands/stop-values.md`](runner-commands/stop-values.md) for full implementation and validation file listings.

---

## 5. SAFETY GUARDS

These entries cover the rules that keep one writer active, keep verified closure tied to a real command and keep state bound to one packet and one checkout.

### Single-writer rule

#### Description

Keeps one mutating writer active per worktree during dispatch.

#### How It Works

The runner returns at most one ready item that mutates files, and it refuses a record for a mutating unit while another ready mutating unit is still open. The orchestrator dispatches that item and records it with `record --run`, which runs the verify and stores the observed exit, then reads the diff before it dispatches another mutating item. Read-only ready items may run together, and the runner never dispatches an executor itself.

#### Source Files

See [`safety-guards/single-writer-rule.md`](safety-guards/single-writer-rule.md) for full implementation and validation file listings.

---

### Verified record guard

#### Description

Requires the declared verification command and exit 0 before an item counts as verified.

#### How It Works

A verified row is written only by `record --run`, which runs the item's declared verify, or the new command of its latest repaired row, from the project root under a 120-second timeout. Exit zero appends `verified` and any other exit, a timeout or a signal kill appends `failed` with the exit the runner observed. A `record --status verified --verify-cmd <command> --exit 0` call is refused with a message that names `--run`, because a caller-supplied code cannot establish that the work is done. A repaired row records a changed command and is not completion. A rotation repeat item also needs the P0, P1 and fixed counts before a verified row is accepted.

#### Source Files

See [`safety-guards/verified-record-guard.md`](safety-guards/verified-record-guard.md) for full implementation and validation file listings.

---

### State binding and refusals

#### Description

Binds every state row to one packet and one worktree and refuses unsafe state files.

#### How It Works

Every row carries `packet_path` relative to the Git top level and `worktree` as that absolute top level. A non-Git packet uses the real directory with symlinks resolved. The workflow pins the approved contract with a `rebind` row after approval or an `:auto` check, before the first record, so an edit made in between is refused. The runner refuses a symlinked or non-regular state file, invalid JSON, a row bound to another packet or worktree, and a contract that changed since approval. Each refusal exits 1 and leaves the state file unchanged.

#### Source Files

See [`safety-guards/state-binding.md`](safety-guards/state-binding.md) for full implementation and validation file listings.

---

## 6. ROUTING

These entries describe how the loop mode is discovered and selected. The hub keeps one advisor identity and routes by `workflowMode` through the mode registry.

### Advisor routing

#### Description

Publishes the loop mode under the single system-deep-loop advisor identity.

#### How It Works

The mode registry marks the loop with `advisorRouting.routingClass` set to `metadata`, so the advisor resolves it by skill membership and keeps no loop entry in its lexical projection maps. The hub's single `graph-metadata.json` carries the loop intent signals and the packet has no advisor marker of its own.

#### Source Files

See [`routing/advisor-routing.md`](routing/advisor-routing.md) for full implementation and validation file listings.

---

### Hub and mode routing

#### Description

Routes a loop request through the system-deep-loop hub to the deep-loop packet and its contract.

#### How It Works

The hub scores the `loop` workflow mode from its loop aliases, with tie-break order research, review and loop. The mode registry names `deep-loop` as the packet, `/deep:loop` as the command and `custom` as the backend with a null runtime loop type. The packet router then loads `references/loop-contract.md` on every loop invocation.

#### Source Files

See [`routing/hub-and-mode-routing.md`](routing/hub-and-mode-routing.md) for full implementation and validation file listings.
