# Iteration 3: Q3 Automation

## Focus

Q3: what the AI does by hand in a `/deep:loop` run that `loop.cjs` or the command could do, and what resume after interruption, fan-out of independent graph items across executors and unattended runs would need. I traced each step of `deep-loop.yaml` against what the runner already computes, then read the command's input gate, the presentation result displays and the runner's approval and append code. 007's adopt-later and rejected tables were the filter, so nothing below reopens a decided item without a new fact.

## Actions Taken

1. Read `.skilled/commands/deep/assets/deep-loop.yaml` in full (79 lines) and `.skilled/commands/deep/loop.md` in full (74 lines).
2. Read `loop.cjs` binding, state read, ready selection, record validation and the runner dispatch (lines 470-565 and 740-966).
3. Read the contract's state log and running sections (`loop-contract.md:86-159`) and the presentation result displays.
4. Read 007's four decided tensions and the adopt-later table (`research.md:84-104`).
5. Read the runner test for an edited contract (`loop.test.cjs:942-968`) to see what the approval check covers.

## Findings

### A1 (P1, new): the approved contract is never pinned, so an edit made before the first record becomes the approved contract

The confirm gate approves the drafted Loop row and `loop.md` [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:18-26], and `:auto` goes straight to the loop after `check` [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:27-29]. Neither step writes anything. The runner takes the approved digests from the latest row that carries a `contract` and starts with `approved = null` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:852], so on an empty state file it refuses nothing [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:859]. The first `record` then stamps whatever digests the files have at that moment. A first mutating executor that loosens a verify cell in `loop.md` therefore records its own edit as approved. The runner test for an edited contract records a row before it edits [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:946-960], so this window has no test.

- **Fix:** add one YAML step after the gate (confirm) and after `step_check_contract` (auto) that runs `loop.cjs rebind --packet '{spec_folder}'`. `rebind` already writes the binding and both digests on an empty state file [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:145]. Add one contract sentence saying the first row is that pin, and one test.
- **Benefit:** closes the only window where the digest guard does not run. **Cost:** about 4 YAML lines, 1 contract sentence, 1 test, no runner code. **Risk:** low. The row is labelled `rebind` although nothing was bound before. If that reads wrong, a `start` alias is a 3-line runner change. **Priority:** P1.

### A2 (P1, new): `/deep:loop` has no resume path, and rerunning it redrafts the approved contract

The input gate requires a `<situation>` [SOURCE: .skilled/commands/deep/loop.md:13-16], and `phase_prepare` always opens with `step_draft_packet` [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:5-11]. A run interrupted mid-loop can only be restarted through that draft step. A redraft changes the digest, `next` refuses with `goal.md or loop.md changed since the loop was approved` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:859], and the blocked display offers `rebind` as the repair [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:92]. That repair approves the redraft. The runner itself needs nothing for resume: an item is complete when its latest row is verified [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:119], so `next` on the existing state picks up where the run stopped.

- **Fix:** in `phase_prepare`, when `loop-state.jsonl` exists in the owning folder, skip drafting and checking the contract, run `status`, show its round and open items, and enter `phase_loop` at `step_get_next`. In `loop.md`, accept `--spec-folder` with no situation as resume when that file exists.
- **Benefit:** resume becomes one command, and an interrupted run cannot silently re-approve a redrafted contract. **Cost:** about 6 YAML lines, 2 command lines, 1 presentation line. **Risk:** low. Resume must still refuse when `next` exits 1, which the existing `on_exit_1` already does. **Priority:** P1.

### A3 (P2, partially new): an interrupted mutating item is re-dispatched over its own partial diff

Dispatch writes no row. Only `record` and `rebind` write the state file [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:91]. So after a crash, `next` offers the same first writer again [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:788-789], and the executor reruns on top of whatever it half-wrote. 007 kept `next --claim` adopt-later, with "a crash" as its promotion trigger [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:100]. Unattended runs make that trigger expected but not yet observed, so the claim stays adopt-later.

- **Smaller fix now (YAML only):** on resume (A2), before dispatching a writer, run its verify. If it exits 0, record it verified with no redispatch. Otherwise read the diff before dispatching. The step already requires running verify and reading the diff [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:52].
- **Benefit:** avoids double-applying a finished change. **Cost:** about 3 YAML lines. **Risk:** low. A verify that passes before the work is done is already a contract defect [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:51]. **Priority:** P2.

### A4 (P3, partially new): the AI runs verify and copies the exit code by hand, which is why the quoting rule exists

The YAML has the AI run `item.verify`, capture the exit code [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:52], and retype both into a `record` command [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:55]. That needs a quoting rule [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:56]. `record` accepts any integer `--exit`. It only refuses a `verified` row whose exit is not 0 [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:815-817]. An opt-in `record --run` could run the accepted verify (the declared cell or a repaired `new_cmd`, the set computed at `loop.cjs:818-827`) and record the observed exit. That removes the transcription and the quoting rule. Two things hold it back. The contract says the AI runs the verify cell [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:51]. And 007's tension 1 found that a real rotation cell holds `<round>-<area>` placeholders, not a runnable command [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:86], so `--run` could only serve cells without placeholders.

- **Benefit:** no transcribed exit and no quoting failure. **Cost:** about 25 to 35 runner lines plus tests for timeout and cwd. **Risk:** medium, because the runner starts executing shell. **Priority:** P3. Promote when a recorded exit code is found to differ from the real one.

### A5 (P3, partially new; extends iteration 1 F7): the runner allows reader fan-out but the YAML serializes it

When no ready item mutates, `next` returns every ready reader [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:789] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:119]. The YAML still walks them one by one, "in returned order" [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:47], and its single-writer constraint covers only mutating items [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:51]. One rule would give fan-out across executors with no runner change: dispatch all non-mutating ready items at once, then record each one in turn from the driver. Records must stay serial. `record` appends with no lock [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:883], and its trailing-newline repair reads and then appends [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:565-569], so concurrent records could race. 007 holds that the graph shape buys ordering, not concurrency, and that fan-out needs task-instance identity [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:130]. Ready readers already carry distinct `id` and `area` values, which covers identity within one round.

- **Benefit:** shorter wall-clock for graphs with two or more independent readers, the case the decision guide reserves graph for. **Cost:** 2 YAML lines. **Risk:** readers whose verify commands write shared temp paths could collide. The design question is 007's. **Priority:** P3.

### A6 (P3, new): an unattended run has no rule for turning the executor cell into a dispatch

The `executor` cell is free text [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:49], and the YAML only says "The AI dispatches item.executor" [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:48]. When a cell names a `cli-*` executor, the repository requires reading that CLI's `SKILL.md` before composing the prompt. The loop workflow does not repeat that requirement, so an `:auto` run depends on the driver remembering it.

- **Fix:** one YAML requirement: when `item.executor` names a `cli-*` skill, load its `SKILL.md` before dispatch and pass `item.evidence_bar` and the COUNTS and FIXED output lines the item must print. **Benefit:** a consistent dispatch across runtimes. **Cost:** 1 to 2 YAML lines. **Risk:** low. **Priority:** P3.

### A7 (observation): one failed branch stops every independent branch

`getReadyItems` returns nothing unless the stop is `continue` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:749], and `blocked` is checked first [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:135]. In an unattended graph, one failed branch idles the rest of the run even when other branches do not depend on it. Changing the stop order is a contract change, so this is recorded with a promotion trigger: a graph run that blocks with an independent branch still ready. No recommendation now.

### A8 (observation): the no-progress exit leaves no durable trace

`phase_close` reports only to chat [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:67-79], and the stopped display names the exit taken [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:81]. `status` can recompute the stop at any time, but which no-progress action was taken is recorded nowhere, so an operator reading an overnight run in the morning cannot see it. A UX question for Q4. No change is proposed here.

## Ruled Out

- Re-proposing `next --claim`, a lease or a retry. 007 holds them adopt-later with named triggers [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:98-100], and no crash or double dispatch has been observed.
- Having `loop.cjs` dispatch executors. The router forbids it [SOURCE: .skilled/commands/deep/loop.md:23], and A4 is limited to running the verify.
- A runner change for resume. The fold already resumes, so the gap is only in the command (A2).

## Dead Ends

- A scratch reproduction of A1 was not run, because writes outside the research packet are barred. A1 rests on the code trace at `loop.cjs:852-859` and on the missing test case.

## Edge Cases

- Ambiguous input: "fan-out across executors" could mean mutating items too. I took the narrow reading, readers only, because the single-writer rule is settled.
- Contradictory evidence: A5 against 007:130. Both are cited. Neither is resolved, and A5 is P3.
- Missing dependencies: none.
- Partial success: none.

## Questions Answered

- Q3 Automation: what does the AI do by hand in a /deep:loop run that loop.cjs or the command could do, and what would resume after interruption, fan-out of independent graph items across executors and unattended runs need?

## Questions Remaining

- Q4 UX, Q5 Ranking.

## Sources Consulted

- .skilled/commands/deep/assets/deep-loop.yaml:5-79
- .skilled/commands/deep/loop.md:13-23
- .skilled/commands/deep/assets/deep-loop-presentation.txt:60-100
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:470-569, 740-966
- .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:49-51, 86-159
- .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:942-968
- specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:84-130

## Assessment

- New information ratio: 0.81 (5 new, 3 partially new out of 8)
- Questions addressed: Q3
- Questions answered: Q3

## Reflection

- What worked and why: tracing each YAML step against the runner function it relies on found A1 and A2. Each surface is correct alone, and the gap only shows at the handoff between them.
- What did not work and why: A1 has no executed reproduction, for the scope reason above.
- What I would do differently: for Q4, read the presentation asset end to end against the YAML's `on_exit` branches, because A2 and A8 already show that the display and the workflow drift apart.

## Recommended Next Focus

Q4 UX: read `.skilled/commands/deep/assets/deep-loop-presentation.txt` in full against every `on_exit_*` and stop branch in `deep-loop.yaml`, the consolidated setup prompt against `loop.md:13-16`, and the playbook graph-loop scenarios. Look for missing displays: resume (A2), a durable record of the no-progress exit (A8), and the blocked repair text that invites re-approving a redraft.
