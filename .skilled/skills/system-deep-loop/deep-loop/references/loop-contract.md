---
title: "Loop Contract"
description: "Declares a loop shape and the packet files that define and record its work."
trigger_phrases:
  - "dynamic loop contract"
  - "loop.md format"
  - "Loop decision row"
  - "loop state JSONL"
importance_tier: important
contextType: reference
version: 1.0.1.0
---

# Loop Contract

The loop contract has three parts in the packet that owns the loop.

## 1. OVERVIEW

The contract is the `goal.md` Loop row, the `loop.md` table and the `loop-state.jsonl` log that declare and record a loop's work. `loop.cjs` enforces it, so a packet that breaks a rule is refused before any work runs. The runner also binds every row it writes to one packet and one checkout.

---

## 2. THE LOOP DECISION IN GOAL.MD

A row in the Decisions table that contains `Loop:` followed by `list`, `rotation` or `graph` declares the loop shape. The same row gives a cap and a no-progress exit. The cap is a number in digits or words such as `three` or `twenty-one`, immediately before `rounds`, `rotations`, `cycles`, `passes`, `generations`, `re-runs` or `re-reviews` (optionally preceded by `review`), with an optional bound phrase such as `at most` or `up to` before it, or the form `round 3 is the last`, anywhere in the row. Write the cap after a `Cap:` or `Round cap:` key, as in `Round cap: at most 3 rotations`: the first key's count is the cap whatever else the row says, and a first key with no readable count refuses the row, even when a later key has one. Without a key, the first count in `rounds`, `rotations`, `cycles` or `generations` is the cap. A count in `passes`, `re-runs` or `re-reviews` is the cap only when the row names no round-type unit at all outside `Loop: <shape>`, because a pass count often sizes one round. A row that names a round-type unit but no round-type count the grammar reads, such as `1’000 rounds`, `2 full rounds` or `two (2) rounds`, is refused, and so is a row where such a count comes before a readable one. A round-type unit used to size one round, after `per`, `each`, `every`, `a`, `the`, `last`, `first` or a slash, is not a count.

For example, `Loop: rotation. Cap: at most 3 rotations. No-progress exit: stop after one full rotation with no fix and report open findings as follow-ups.` declares a rotation loop with a cap of three.

---

## 3. THE LOOP.MD TABLE

Place one markdown table beside `goal.md`. It has these six columns in this exact order: `id`, `after`, `executor`, `mutates`, `evidence bar` and `verify`.

Open `loop.md` with a frontmatter block before the table, as every packet doc does. Strict spec validation fails a packet whose markdown file has none. The runner reads any line that contains `|` as table text and any line that starts with `repeat` as a repeat line, so keep `|` out of every frontmatter value and start no frontmatter line with `repeat`.

```markdown
---
title: "Loop: <what the loop finishes>"
description: "Items, dependencies and verify commands for this packet's loop."
trigger_phrases:
  - "<two to six words naming the loop>"
importance_tier: "normal"
contextType: "general"
---
```

Each `id` is unique kebab-case and matches `^[a-z0-9][a-z0-9-]*$`. Leave `after` empty or give a comma-separated list of ids in the same table. Those dependencies must not form a cycle. `mutates` is `yes` or `no`. The `executor`, `evidence bar` and `verify` cells must contain text.

The `verify` cell is one shell command that `record --run` executes exactly as written from the project root. It must exit nonzero when the evidence bar is unmet. A test suite that passes whether or not the row's work was done is not a verify for that row, and a verify that passes on the untouched seed proves nothing about the item. Write the evidence bar as the yes or no question the row answers, and the verify as the command that answers it. An item done by hand gets a verify that checks what the operator left behind, such as `rg -n 'approved' decision-record.md`. Write a pipe inside a cell as `\|`.

An optional single line can name the items that repeat for each area and list the areas in order. Every item id on that line must exist, each item id and each area name must appear once, and the area list must contain at least one non-empty area. The runner counts a duplicated id or area as a separate unit while one row satisfies every copy, so a duplicate can report `done` after one unit ran.

The table must agree with the Loop decision. A `rotation` shape requires a `repeat:` line, and a `list` or `graph` shape must not have one. Any shape may use `after` edges.

### List example

```markdown
| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect-input | | local agent | no | input summary is present | test -s summary.md |
| review-output | | local agent | no | output has a source for each claim | node check-output.cjs |
```

### Rotation example

```markdown
| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| inspect | | local agent | no | each file has a recorded finding | node inspect.cjs |
| repair | inspect | local agent | yes | no P0 or P1 finding remains in the area | node inspect.cjs --fail-on p0,p1 |

repeat: inspect, repair over source files, test files
```

### Graph example

```markdown
| id | after | executor | mutates | evidence bar | verify |
|---|---|---|---|---|---|
| define-contract | | local agent | no | contract fields are listed | node check-contract.cjs |
| implement-check | define-contract | local agent | yes | checker emits a result | node --test |
| review-result | define-contract, implement-check | local agent | no | result matches the contract | node review-result.cjs |
```

---

## 4. THE LOOP-STATE.JSONL LOG

Place `loop-state.jsonl` beside `goal.md`. The file is append-only and only `loop.cjs record` and `loop.cjs rebind` write it. Each line is one JSON object with these fields:

| Field | Value |
| --- | --- |
| `ts` | Timestamp |
| `packet_path` | Repository-relative packet path |
| `worktree` | Absolute repository top level |
| `kind` | `"rebind"` on a rebind row, absent otherwise |
| `round` | Round number |
| `item` | Loop item id |
| `area` | Area name or `null` |
| `status` | `verified`, `failed` or `repaired` |
| `verify` | An object with `cmd` and `exit`. A `record --run` row also carries `timed_out` and `output_tail`, the last 2000 characters of the command's output |
| `findings` | An object with `p0`, `p1` and `fixed` when a count flag was passed, or `null` when none was. A verified rotation repeat-item record always carries the object |
| `repair` | An object with `old_cmd`, `reason` and `new_cmd`, or `null` |
| `note` | Note text or `null` |
| `contract` | An object with `goal_sha256` and `loop_sha256`, the sha256 of each file |

### What the counts mean

`p0` and `p1` are the open findings an item reports at the level it names. `fixed` counts distinct findings a run demonstrably resolved, and each finding counts once. A score, a rubric point, a work unit, a file touched and a test added are not findings, so none of them can be counted as fixed. When a later record resolves a finding an earlier record did not, count it in the record that resolved it. A row with no counts reads as zero everywhere the counts are summed.

---

## 5. RUNNING THE LOOP

All runner commands validate `goal.md` and `loop.md` first. An invalid contract prints its errors and exits `1`. A usage error exits `2`.

### Get the next work

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs next --packet <dir>`. It prints one JSON line with `round`, `ready` and `stop`. Each ready item has `id`, `area`, `mutates`, `executor`, `evidence_bar` and `verify`. `area` is `null` for a non-repeat item, and `mutates` is a boolean.

An item is complete when its latest row is `verified`. Repeat items complete separately for each area in the current round. The runner picks the first declared area that still has repeat work, then applies the `after` dependencies within that area. Non-repeat items wait for their dependencies. If any ready item mutates, `ready` contains only the first such item in table order. Otherwise it contains every ready item. When `stop` is not `continue`, `ready` is empty.

### Record work

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet <dir> --item <id> --run [--area <name>] [--p0 <n> --p1 <n> --fixed <n>] [--note <text>]` from the project root. The runner reads the item's declared `verify`, or the `new_cmd` of the unit's latest `repaired` row, runs it in the project root under a 120-second timeout, and appends one JSON line holding the exit code it observed plus `timed_out` and `output_tail`. Exit zero appends a `verified` row. Any other exit appends a `failed` row. A timeout appends a `failed` row with `exit` set to `null` and `timed_out` set to `true`, and a command killed by a signal appends a `failed` row with `exit` set to `null`. The command exits `0` whenever it appended a row, so read the printed row's `status` for the outcome. A refusal exits `1` without changing the state file, and a usage error exits `2`.

The project root is the Git top level of the packet. Outside a Git repository it is the directory `record` is invoked from. `LOOP_VERIFY_TIMEOUT_MS` lowers the 120-second ceiling for a test run and cannot raise it. A timeout stops the command the runner started, so a verify that launches a background process has to stop it itself.

Every record is refused at a `done`, `capped` or `no_progress` stop, which keeps a cap and a no-progress exit in force at the write. Every record is also refused for a unit that is not ready, so an item waits for its `after` items to be verified. A `blocked` stop still accepts records, because that is how the loop is recovered. The unit whose latest row is `failed` or `repaired` remains recordable, which is the way back out of `blocked`. A mutating unit is refused while another ready mutating unit is still open, so a second writer cannot be closed before the first. The log has no dispatch row, so a dispatched writer shows up as a ready unit with no row. That readiness is what the writer guard reads.

Every record row carries `contract`, the sha256 of `goal.md` and `loop.md`, which is what a later edit is checked against.

`verified` is recorded only by `--run`. A `record --status verified --verify-cmd <command> --exit 0` call is refused with a message that names `--run`, because a caller-supplied exit code cannot establish that the work is done. A supplied `--exit` is never read, and `--status verified` alongside `--run` changes nothing, so a run record rests only on the run. `--status failed` and `--status repaired` keep their flags. `repaired` requires `--old-cmd`, `--reason` and `--new-cmd`, and that `new_cmd` becomes the command `--run` executes for the unit next. A verified repeat-item rotation record requires `--p0`, `--p1` and `--fixed`. A repeat item requires an area from the declared list, and a non-repeat item does not accept one.

The runner binds every row to its checkout. `packet_path` is relative to the Git top level and `worktree` is that absolute top level. If Git cannot provide a top level, both values use the real packet directory, with symlinks resolved. A symlinked `loop-state.jsonl` is refused.

### Check loop status

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet <dir>`. It prints `shape`, `cap`, `round`, `items_done`, `items_total`, `open_items`, `findings`, `stop` and `reason`. `open_items` lists each unfinished unit as `id` and `area`. `findings` holds the last completed round's counts for a rotation. For a list or graph it sums the counts on the latest row of every item, so a review verdict shows up in status. Only the latest row of an item counts, so a correcting record replaces the counts an earlier row carried. For a rotation, `round` is completed rounds plus one. Progress counts each non-repeat item once and each repeated item once per area.

`stop` is chosen in this order:

1. `blocked` when the latest row for a non-repeat item is `failed`, or the latest row for any area of a repeat item is `failed`.
2. `done` when every list or graph item is verified, or the last completed rotation has no P0 or P1 findings and every non-repeat item is verified.
3. `no_progress` when the last completed rotation fixed nothing and P0 or P1 findings remain.
4. `capped` when completed rotations reach the cap.
5. `continue` in every other case.

When one item hides its own repeated cycle, such as a review that repeats over several areas until it is clean, make that cycle a child loop: its own folder with its own `goal.md`, `loop.md` and cap. The parent row's verify is `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet <child> | grep -q '"stop":"done"'`, which exits 1 for every stop other than `done`.

### Rebind

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rebind --packet <dir>`. It appends one row with `kind` set to `"rebind"`, the current binding and the digests of `goal.md` and `loop.md`, then prints that row.

Run it once straight after the operator approves the loop, or straight after `:auto` checks it, before the first `record`. Until a row carries a contract digest, the first record stamps whatever `goal.md` and `loop.md` hold at that moment, so an edit made between the check and the first record would become the approved contract. The pin closes that window.

Use it again after the operator approves an edited `goal.md` or `loop.md`, or after the packet moves. Without that row, `next`, `record` and `status` refuse a changed contract or a different binding, and the refusal names `rebind` as the repair.

---

## 6. CHECKING A PACKET

Run `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet <dir>` to validate `goal.md` and `loop.md`. A valid packet prints one JSON line in this form:

```json
{"ok":true,"shape":"graph","cap":3,"items":[{"id":"define-contract","after":[],"executor":"local agent","mutates":false,"evidenceBar":"contract fields are listed","verify":"node check-contract.cjs"}],"repeat":null}
```

The `mutates` value is a boolean in the output. A valid repeat line appears as `{"items":["inspect","repair"],"areas":["source files","test files"]}`. An invalid contract prints one JSON line with `ok` set to `false` and an `errors` array.

The command exits with code `0` for a valid contract, `1` when a contract rule fails and `2` for a usage error such as an unknown subcommand, a missing `--packet` argument or a packet without `goal.md` or `loop.md`.
