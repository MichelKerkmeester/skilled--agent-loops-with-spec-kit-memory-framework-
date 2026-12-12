---
title: "Record command"
description: "Appends one verified, failed or repaired outcome to the loop state log."
trigger_phrases:
  - "Record command"
  - "loop.cjs record"
  - "record loop result"
  - "verified record"
version: 1.0.1.0
---

# Record command (loop.cjs record)

## 1. OVERVIEW

Appends one verified, failed or repaired outcome to the loop state log.

`record` is the only command that appends work rows to `loop-state.jsonl`. With `--run` it executes the item's declared verify itself, decides verified or failed from the exit code it observed, and stores that code with a bounded output tail. It supplies the timestamp and round, then prints the row it wrote. A refusal leaves the state file unchanged.

---

## 2. HOW IT WORKS

### Required And Optional Flags

The command takes `--packet`, `--item` and one of `--run`, `--status failed` or `--status repaired`. It accepts `--area` for a repeat item, `--p0`, `--p1` and `--fixed` for finding counts, `--old-cmd`, `--reason` and `--new-cmd` for a repair and `--note` for an operator note. `--verify-cmd` and `--exit` belong to a `--status failed` or `--status repaired` record, because a run record reads the command and the exit on its own. Integer flags must be integers and the finding counts cannot be negative.

### How The Run Works

`record --run` reads the item's declared verify, or the `new_cmd` of the unit's latest repaired row, runs it from the project root under a 120-second timeout and appends one row. Exit zero writes `verified`. Any other exit writes `failed` with the code the runner observed. A timeout or a signal kill writes `failed` with `exit` set to `null` and `timed_out` set to `true`.

The row carries `timed_out` and `output_tail`, the last 2000 characters of the command's combined output with trailing whitespace removed. `LOOP_VERIFY_TIMEOUT_MS` lowers the 120-second ceiling for a test run and cannot raise it. The project root is the Git top level of the packet, and outside a Git repository it is the directory `record` was invoked from.

The command exits 0 whenever it appended a row, so a failed verify is normal output rather than a command failure. Read the printed row's `status` for the outcome.

### Status Rules

`verified` is written only by `--run`. A `record --status verified --verify-cmd <command> --exit 0` call is refused with a message that names `--run`, because a caller-supplied exit code cannot establish that the work is done. A supplied `--exit` is never read, and `--status verified` alongside `--run` changes nothing.

`--run` takes no `--status failed` and no repair flags. A `--status failed` or `--status repaired` record keeps its own flags, and `repaired` requires `--old-cmd`, `--reason` and `--new-cmd`. A `--run` record also refuses a `--verify-cmd` that differs from the declared or repaired command.

A repeat item requires an area from the declared list. A non-repeat item does not accept an area. A verified rotation record for a repeat item also requires `--p0`, `--p1` and `--fixed`. Older rows with missing counts still read as zero and can make status report `done` while findings remain open.

### Record Guards

Every record is refused while the stop is `done`, `capped` or `no_progress`, and that refusal covers a `failed` or `repaired` row too. A `blocked` stop still accepts records, because that is how the loop recovers.

A record is accepted for a unit the runner offers now, or for the unit whose latest row is `failed` or `repaired`. Any other unit is refused as not ready, and that refusal names the units that are ready now. A mutating unit is refused while another ready mutating unit is still open, and that refusal names the open writer. The log holds no dispatch row, so a dispatched writer is a ready unit with no row, and that readiness is what the writer guard reads.

### Row Shape

Each row carries `ts`, `packet_path`, `worktree`, `round`, `item`, `area`, `status`, `verify`, `findings`, `repair`, `note` and `contract`. The `verify` object holds `cmd` and `exit`, and a run row adds `timed_out` and `output_tail`. The `findings` object appears when a count flag was passed and is `null` otherwise. A verified rotation repeat record always carries the object. The `contract` object holds the SHA-256 digest of `goal.md` and `loop.md`, which later commands use to detect a changed contract.

### Refusals

A refusal exits 1 and prints an `ok: false` errors array. A usage error exits 2. The state file must end with a newline before the append, so the command adds one when a hand-edited file lacks it. It refuses a symlinked or non-regular state file, invalid JSON, a row bound to another packet or worktree, and a contract that changed since approval, whose repair is a `rebind` after the operator approves the edit.

The workflow reports a refusal as Contract refused, and reports Item failed only when a row exists with status `failed`. It stops as `BLOCKED` on a refusal and does not call `next` again, because the refused row left the item unfinished.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Script | Implements the run, the record guards, the state row shape and append behavior. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Documents the run behavior, the record flags, the status rules and the state fields. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Defines the record --run command and the recovery path after a failed row. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Covers the run, the observed exit and output tail, the timeout, the writer and stop refusals, the item and area refusals and newline repair. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/dispatch-and-recording/record-verified-guard.md` | Manual playbook | Checks the verified guard and the unchanged state after a refusal. |

---

## 4. SOURCE METADATA

- Group: Runner commands
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `runner-commands/record-command.md`

Related references:
- [next-command.md](next-command.md) - The command that returns the item to record.
- [verified-record-guard.md](../safety-guards/verified-record-guard.md) - The guard behind the verified status.
