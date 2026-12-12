---
title: "deep-loop"
description: "Builds bounded, verified loops in the packet, phase child or goal that owns the work."
trigger_phrases:
  - "deep loop"
  - "dynamic loop mode"
  - "bounded verified loop"
  - "/deep:loop"
version: 1.0.2.0
---

# deep-loop

> Turn a situation into ordered work with explicit verification, state and stop conditions.

---

## 1. OVERVIEW

### At a Glance

| Aspect | What you get |
| --- | --- |
| **Use it for** | A bounded loop tailored to the current situation and its owning goal |
| **Invoke with** | `/deep:loop` |
| **Produces** | A checked `goal.md` Loop row, `loop.md` work table and `loop-state.jsonl` log |
| **Stops on** | `done`, `blocked`, `no_progress` or `capped` |

### What It Does

The `loop` mode builds a bounded work plan in the packet, phase child or goal that owns it. The orchestrator dispatches ready items, and `loop.cjs record --run` verifies and records each result.

---

## 2. QUICK START

1. Add one `Loop:` row to the `Decisions` table in the owning `goal.md`.
2. Create `loop.md` beside `goal.md` using the six columns in [the loop contract](./references/loop-contract.md).
3. Check the packet:

```bash
node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet <packet-dir>
```

4. Repeat `next`, assistant dispatch, `record --run` and `status` until a stop status is returned.

---

## 3. HOW IT WORKS

| Stage | Action |
| --- | --- |
| **Setup** | Declare a list, rotation or graph shape, cap and no-progress exit. |
| **Check** | Validate the goal decision and loop table before work begins. |
| **Dispatch** | The orchestrator assigns ready items. The script never spawns assistants. |
| **Verify and record** | `loop.cjs record --run` executes the item's `verify` from the project root under a 120-second timeout. It appends `verified` on exit zero, or `failed` with the observed exit code and a short output tail. |
| **Status** | Continue on `continue`; stop on `done`, `blocked`, `no_progress` or `capped`. |

The runner returns at most one ready item that mutates files. Read-only ready items may be dispatched together. Keep one mutating writer active per worktree.

### Key Files

| File | Role |
| --- | --- |
| [`SKILL.md`](./SKILL.md) | Mode workflow and operating rules |
| [`ROUTER.md`](./ROUTER.md) | Packet-local resource router |
| [`references/loop-contract.md`](./references/loop-contract.md) | Goal row, table, state and command contract |
| [`scripts/loop.cjs`](./scripts/loop.cjs) | `check`, `next`, `record` and `status` runner |

---

## 4. INTEGRATION & NAVIGATION

### When To Use This Skill

Use it when the current work needs a small, explicit loop with bounded retries and evidence for closure. Use a specialized mode when it already owns the work's lifecycle.

---

## 5. TROUBLESHOOTING

| What you see | Likely cause | Next step |
| --- | --- | --- |
| `check` returns errors | The goal row or table does not match the contract | Fix the named rows and rerun `check` |
| `next` returns no ready work | Dependencies remain open or a stop status was reached | Run `status` and inspect the reason |
| `record` rejects the state log | The log belongs to another packet or worktree | Resume from the original packet and checkout |

---

## 6. FAQ

### Does the runner dispatch assistants?

No. The orchestrator dispatches the ready items. The runner checks the plan, selects work, runs the verify it records and reports status.

### What counts as verified?

The runner executed the declared verification command, or the new command of the item's latest repair, and observed exit code `0`. A caller cannot state the outcome, and a failed run or a timeout is recorded as `failed`.

---

## 7. VERIFICATION

The packet check prints JSON with `ok: true` for a valid contract. Each verified item must also carry the exit code the runner observed and the output tail it kept.

---

## 8. RELATED DOCUMENTS

- [`SKILL.md`](./SKILL.md) describes the mode workflow.
- [`ROUTER.md`](./ROUTER.md) loads the loop contract for this mode.
- [`references/loop-contract.md`](./references/loop-contract.md) defines packet files and runner behavior.
- [`scripts/loop.cjs`](./scripts/loop.cjs) implements the runner commands.
- [`manual-testing-playbook/`](./manual-testing-playbook/) carries deterministic scenarios for the runner, state and command surfaces.
- [`feature-catalog/`](./feature-catalog/) is the feature inventory by category, with implementation and validation anchors.
