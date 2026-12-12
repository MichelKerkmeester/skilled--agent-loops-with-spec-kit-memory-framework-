---
title: "Verified record guard"
description: "Requires the declared verification command and exit 0 before an item counts as verified."
trigger_phrases:
  - "Verified record guard"
  - "verified status requirement"
  - "verification command"
  - "exit 0 guard"
version: 1.0.1.0
---

# Verified record guard

## 1. OVERVIEW

Requires the declared verification command and exit 0 before an item counts as verified.

The guard ties closure to a command that actually ran. A row marked `verified` must carry the command the contract declared and the real exit status of that command. A claim, an unrun command or an incomplete check cannot satisfy it.

---

## 2. HOW IT WORKS

### Verified Status

A verified row is written only by `record --run`. The runner reads the item's declared verify, or the `new_cmd` of the unit's latest repaired row, runs it from the project root under a 120-second timeout and appends `verified` only when that run exits 0. The row stores the exit code the runner observed plus `timed_out` and `output_tail`, the last 2000 characters of the command's output.

A caller-supplied exit code cannot satisfy the guard. `record --status verified --verify-cmd <command> --exit 0` is refused with a message that names `--run`, a supplied `--exit` is never read, and `--status verified` alongside `--run` changes nothing. A nonzero exit, a timeout and a signal kill each append a `failed` row with `exit` set to the observed code or `null`.

The row is also refused when the item is neither ready nor the unit whose latest row is `failed` or `repaired`, when another ready mutating unit is still open, and when the stop is `done`, `capped` or `no_progress`. A verified row therefore rests on a verify the runner ran, on an item the runner offered and on a loop that was still open.

A rotation repeat item adds a findings requirement. Its verified record must carry `--p0`, `--p1` and `--fixed`, because the rotation close reads those counts to decide between a clean round, a no-progress close and a capped close. Older rows with missing counts still read as zero and can make `status` report `done` while findings remain open, so the guard refuses new rows with missing counts.

### Repaired And Failed Status

A repaired row requires the old command, the reason and the new command. It records that the verification approach changed, and its `new_cmd` becomes the command `--run` executes for that unit next. It is not completion.

A failed row is written by the runner from its own run when that run exits nonzero, times out or is killed. The row keeps the observed exit and the output tail, and `status` reports `blocked` for that item. The workflow records `failed` without a run only when the defect is a missing output line such as a COUNTS line, and then it omits `--exit` rather than claiming a code nothing observed.

### Workflow Evidence

The dispatch step runs the item's executor, reads the resulting diff, then records the item with `--run` so the runner observes the verification itself. A refusal writes no row, so the workflow reports Contract refused and stops as `BLOCKED`. A failed row is reported as Item failed with the exit and output tail the runner stored. Recovery is to fix what the verify checks and record the same item with `--run` again, which the runner accepts while that item's latest row is `failed` or `repaired`.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements the run, the observed exit and the verified, repaired and failed record rules. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the run requirement, the observed exit and the finding counts. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Defines the record --run command and the Contract refused and Item failed displays. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers the run requirement, the caller-supplied exit refusal, the writer and stop guards, the repaired command path and the rotation findings requirement. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/record-verified-guard.md` | Manual playbook | Checks refusal behavior and the unchanged state file. |

---

## 4. SOURCE METADATA

- Group: Safety guards
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `safety-guards/verified-record-guard.md`

Related references:
- [record-command.md](../runner-commands/record-command.md) - The command that applies the guard.
- [single-writer-rule.md](single-writer-rule.md) - The dispatch rule the guard closes.
