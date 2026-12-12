---
name: deep-loop
description: Builds bounded, verified work loops from a situation and records progress in the packet that owns it.
argument-hint: "[situation]"
version: 1.0.0.0
allowed-tools: [Read, Write, Edit, Bash, Grep, Glob, Task]
---

# Bounded Deep Loop

Turn a situation into a small, bounded sequence of work with explicit verification and recorded progress.

---

## 1. WHEN TO USE

Use the `loop` mode when work needs a concrete plan, ordered dispatch, verification and a clear stop condition.

Use it to:

- Build a loop on the spot from the current situation.
- Place its goal row, work table and state log beside the packet, phase child or goal that owns the work.
- Coordinate assistant dispatch while keeping each item tied to evidence and a verification command.

Do not use it when an existing mode already owns a specialized lifecycle, such as a deep research or deep review run.

The command for this mode is `/deep:loop`.

---

## 2. SMART ROUTING

Use the `loop` mode to build and run a bounded, verified work loop from the current situation.
The `/deep:loop` command creates the loop in the packet, phase child or goal that owns the work.
Load [`references/loop-contract.md`](./references/loop-contract.md) on every invocation.
That contract defines the `goal.md` Loop decision, the `loop.md` table and the state log.
The runner is [`scripts/loop.cjs`](./scripts/loop.cjs), which checks the contract and reports ready work and status.
The orchestrator dispatches ready work to assistants; the script never spawns them.
Read [`ROUTER.md`](./ROUTER.md) before choosing packet-local resources.
The router discovers local markdown and guards every load with `_guard_in_skill`; it has one leaf and no other packet resource loads.
If the request does not establish a loop intent or owner, use its `UNKNOWN_FALLBACK` checklist instead of guessing.

---

## 3. HOW IT WORKS

### Build the Loop

1. Put the loop in the packet, phase child or goal that owns the work. Keep `goal.md`, `loop.md` and `loop-state.jsonl` together.
2. Add one `Loop:` row to the `Decisions` table in `goal.md`. Declare `list`, `rotation` or `graph`, an explicit cap and a no-progress exit.
3. Write `loop.md` with the contract's six columns: `id`, `after`, `executor`, `mutates`, `evidence bar` and `verify`.
4. Match the table to the declared shape. A rotation requires a repeat line, and a list or graph must not have one. Every shape may use `after` edges.
5. Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet <dir>`. Continue only when it reports `ok: true`.

### Run the Loop

After the check passes, run this cycle:

1. Run `next --packet <dir>` and read the returned `round`, `ready` items and `stop` value.
2. Continue only when `stop` is `continue`. On `blocked`, repair the failed item as step 5 describes, then return to step 1. Any other value leaves the cycle for the close.
3. Dispatch the ready items to assistants. The script never spawns them. It returns at most one ready mutating item so only one writer changes the worktree at a time.
4. Record each result with `record --run` from the project root. The runner executes the item's declared `verify`, or the `new_cmd` of its latest `repaired` row, under a 120-second timeout, then appends a `verified` row on exit zero or a `failed` row with the exit code it observed and a short output tail. Read the diff for changes before moving on.
5. Read the row the runner printed. Report it as `Item failed` when its status is `failed`, including a verify that hit the timeout. Repair a `blocked` item by recording `repaired` with the new command, then recording the rerun.
6. Return to step 1.
7. At the close, run `status` once. It prints `stop`, `reason`, `open_items` and `findings`, and the orchestrator reports them as printed.

`loop.cjs` never dispatches assistants. It runs the verification itself and refuses a record for work that is not ready, for a second mutating item while another writer is open, and at a `done`, `capped` or `no_progress` stop. It appends state to `loop-state.jsonl` and refuses rows bound to another packet or worktree.

---

## 4. RULES

### ✅ ALWAYS

- Keep one mutating writer active per worktree. Do not dispatch another mutating item until the current item is verified and recorded.
- Record every result through `record --run`, which runs the declared verify and stamps the exit it observed. Include no verification command or exit code of your own.
- Keep the loop files under the packet, phase child or goal that owns the work.
- Use `loop.cjs record` as the only writer for `loop-state.jsonl`.
- Keep the packet path and worktree binding unchanged when resuming a loop.

### ❌ NEVER

- Never mark an item verified from a claim, an unrun command or a self-reported exit code.
- Never edit or append to `loop-state.jsonl` by hand.
- Never run concurrent mutating dispatches against one worktree.
- Never let the runner decide or perform assistant dispatch.

### ⚠️ ESCALATE IF

- `check` reports an invalid goal row or loop table.
- The runner reports that state belongs to another packet or worktree.
- An item cannot be verified, a failure blocks the work or the loop reaches `no_progress` or `capped` with work open.

---

## 5. REFERENCES

- [`references/loop-contract.md`](./references/loop-contract.md) defines loop files, shapes, commands, state fields and stop conditions.
- [`scripts/loop.cjs`](./scripts/loop.cjs) implements `check`, `next`, `record`, `status` and `rebind`. `rebind` re-approves an edited contract or a moved packet after operator approval.
- `/deep:loop` is the command surface for the `loop` mode.

---

## 6. SUCCESS CRITERIA

- The loop is stored beside the goal that owns it and passes `check`.
- No item is recorded as verified unless the runner observed a zero exit from its verify.
- State entries remain bound to the same packet and worktree.
- The final status and any unfinished work are reported accurately.

---

## 7. INTEGRATION POINTS

- Mode key: `loop`.
- Command: `/deep:loop`.
- Runner: `scripts/loop.cjs`.
- Required loop reference: `references/loop-contract.md`.
