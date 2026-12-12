# Iteration 1: Q1 Runner logic

## Focus

Q1 Runner logic: where do loop.cjs and loop-contract.md fall short on the list, rotation and graph shapes, stop rules, state binding and the single-writer rule, and what small change fixes each gap? The iteration read the whole runner, the contract, the workflow YAML loop phase and the runner test names, then checked each candidate gap against the adopt-later and rejected tables of 007-graph-teachings-research so nothing already decided is re-recommended.

## Actions Taken

1. Read `references/loop-contract.md` in full (159 lines).
2. Read `scripts/loop.cjs` in full (966 lines).
3. Listed the 66 runner test names and read the rotation ordering tests (`loop.test.cjs:571-667`).
4. Read the `phase_loop` and `phase_close` steps of `.skilled/commands/deep/assets/deep-loop.yaml`.
5. Read the decided tensions, adopt-later and rejected tables of 007 (`research.md:84-125`) and grepped 008 and 009 implementation summaries for what shipped.

## Findings

### F1 (P1, new): `record` never checks the stop value or readiness, so a run can pass its cap or no-progress exit by recording past it

`next` returns an empty `ready` list once `stop` is anything but `continue` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:749], but `record` only validates the item, area, status flags and verify command [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:792-835]. The status it computes is used only to stamp `round` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:889] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:896]. After `capped` or `no_progress`, `status.round` is completed rounds plus one, so a repeat-item record opens round cap+1. `completedRounds` counts every complete round up to the highest recorded one [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:606-617], and `done` is tested before `no_progress` and `capped` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:685-694]. A clean round recorded past the cap therefore turns `capped` into `done`. The same path lets a `verified` row close a graph item whose `after` dependencies are still open, which `next` would never have offered. The contract states the cap as a stop the runner owns [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:133-139], so the gap is real. [INFERENCE: traced from the code paths above. Not executed, because this iteration may not write outside its research folder. A scratch test that records a clean round after `capped` and reads `status` would confirm it.]

- Fix: in `runRunner`, refuse `record` when `status.stop` is `done`, `capped` or `no_progress`, and refuse `verified` for an item that is not in `getReadyItems(contract, rows, status)`, allowing `failed` and `repaired` rows while `blocked` so the existing O7 recovery keeps working. About 10 runner lines and 3 tests.
- Benefit: the cap and the no-progress exit become runner-enforced at the write, not only at `next`. Cost and risk: low. A driver that today records out of order would be refused, which is the intent. The `repaired` path must stay open on `blocked` or the O7 recovery breaks.
- Priority: P1. Not in 007's adopt-later or rejected tables.

### F2 (P2, new): a non-repeat item after a repeat item runs once, after only the first area of round one, and the contract does not say so

For a non-repeat item, the dependency area is the current area [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:770-776], and a non-repeat item completes once for the whole run [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:573-580]. The test `a non-repeat item between repeat items does not deadlock the rotation` asserts that `report` is ready after `inspect` is verified in the first area only [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:626-647]. The contract says only that non-repeat items wait for their dependencies [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:119]. An author who writes a `summarize` row after `inspect` expecting a summary of every area gets one built from the first area of round one.

- Fix: one contract sentence in section 5 stating the rule, plus pointing to a child loop or a trailing item that depends on every repeat item when an all-area summary is wanted. The behavior is locked by a test that prevents a deadlock, so documenting it is cheaper and safer than changing it.
- Benefit: prevents a silently partial summary. Cost: one sentence. Risk: none.
- Priority: P2.

### F3 (P3, partially new): the contract requires a cap and a no-progress exit for every shape but never says list and graph ignore both

The contract demands a cap and an exit on every Loop row [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:26], while `capped` and `no_progress` are only reachable for a rotation [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:683-698] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:137-138]. 007 already rejected making the cap optional, because the goal lint requires it [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:89]. What is new is the documentation gap: an author of a graph believes the cap bounds retries, while a graph item can be `repaired` and retried without limit.

- Fix: one sentence in section 2: "A list or graph reads the cap and the exit but never stops on them. Only a rotation is capped. A list or graph stops at `done` or `blocked`."
- Benefit: removes a false belief about bounded retries. Cost: one sentence. Risk: none. Priority: P3.

### F4 (P3, new): a non-object JSON line is reported as a binding mismatch

`readState` throws `loop-state.jsonl is bound to a different packet or worktree` when a line parses to `null` or a number [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:536-538]. The YAML then tells the AI to run `rebind` for that message [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:40], which appends a row and leaves the bad line in place.

- Fix: change the message to `loop-state.jsonl line N is not a JSON object`. One line and one test.
- Benefit: the error names the real repair, and the workflow does not send the AI to a rebind that cannot fix it. Cost: trivial. Risk: none. Priority: P3.

### F5 (P3, new): a free-text value that starts with `--` is refused as a missing value

`parseRunnerArgs` treats any value starting with `--` as a missing value [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:422-424]. A note such as `--p0 line missing`, or a repair reason quoting a flag, makes `record` exit 2, and the YAML stops the run on a nonzero `record` [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:64].

- Fix: accept the `--flag=value` form for free-text flags (`--note`, `--reason`, `--old-cmd`, `--new-cmd`, `--verify-cmd`), or apply the `--` check only to the next token when it is itself a known flag. About 5 lines and 1 test.
- Benefit: removes one avoidable stop of an unattended run. Cost: low. Risk: low. Priority: P3.

### F6 (P3, partially new): the contract digest does not cover the scripts a verify cell calls

The approval digest hashes only `goal.md` and `loop.md` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:387-393], and the refusal compares only those two digests [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:852-861]. A verify cell such as `node check-output.cjs` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:63] can have its script weakened mid-run with no `rebind`. 007 kept a cell-only digest adopt-later [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:99], and the whole-file digest has since shipped. The script gap is new, but no observed failure promotes it.

- Fix when promoted: hash packet-relative files named in verify cells and store them beside the two digests.
- Benefit: closes a gate-weakening path. Cost: about 20 lines plus path parsing. Risk: false refusals on legitimate script fixes, which `rebind` already handles. Priority: P3, adopt-later. Promote when a verify script is edited mid-run.

### F7 (observation, links to Q3): the single-writer rule also serializes every reader behind the writer

When any ready item mutates, `next` returns only that item and drops every ready reader [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:788-789] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:119]. That is safe, because a reader could observe a half-written diff, but it caps fan-out. There is still no claim, so two drivers calling `next` get the same writer. 007 kept `next --claim` adopt-later, to promote on a double dispatch or crash [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:100]. Fan-out across executors, which Q3 asks about, would be exactly that promotion trigger. No new recommendation here. Q3 should weigh it.

## Ruled Out

- Re-recommending an optional cap for lists and graphs, a lock or lease, verify equality, or a sixth stop value: 007 decided each with evidence [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:111-125], and this iteration found no new fact that reopens them.
- `status` printing open items: already shipped by 009 [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/009-review-remediation/implementation-summary.md:67].
- Refusing a `failed` row recorded with exit 0: the YAML uses exactly that for a missing COUNTS line [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:62], so it is legitimate.

## Dead Ends

None yet. The 007 rejected table is effectively an exhausted-approach list for runner machinery.

## Edge Cases

- Ambiguous input: "small change" was read as runner or contract edits of about 20 lines or fewer. Larger machinery was deferred to Q3.
- Contradictory evidence: none. F3 sits beside 007's rejection of an optional cap and does not contradict it, because it is a documentation fix, not cap gating.
- Missing dependencies: no scratch execution, because writes are limited to the research folder. F1 rests on a code trace.
- Partial success: none.

## Sources Consulted

- .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:1-159
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:1-966
- .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:571-667
- .skilled/commands/deep/assets/deep-loop.yaml:30-79
- specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:84-125
- specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/009-review-remediation/implementation-summary.md:67-164

## Assessment

- New information ratio: 0.79
- Questions addressed: Q1 Runner logic
- Questions answered: Q1 Runner logic (gaps and small fixes named. F1 still needs an executed confirmation)

## Reflection

- What worked and why: reading the whole runner once and then filtering every candidate through 007's decided tables kept the iteration from re-proposing rejected machinery. Most of the new gaps came from the write path (`record`), which 007 did not examine as closely as `next` and `status`.
- What did not work and why: a scratch reproduction of F1 was not possible inside the write scope, so the highest-priority finding rests on a code trace.
- What I would do differently: ask the synthesis or a build phase to turn F1 into a failing test first.

## Questions Answered

- Q1 Runner logic: six gaps with fixes (F1 to F6) and one observation handed to Q3 (F7).

## Questions Remaining

- Q2 Integration, Q3 Automation, Q4 UX, Q5 Ranking.

## Recommended Next Focus

Q2 Integration: compare the system-deep-loop `mode-registry.json`, `hub-router.json` and SKILL.md loop entries, the skill advisor's loop routing, the sk-create-goal lint's use of `loop-patterns.cjs`, and the seven runtime mirrors of `.skilled/commands/deep/loop.md` and the deep-loop YAML for drift.
