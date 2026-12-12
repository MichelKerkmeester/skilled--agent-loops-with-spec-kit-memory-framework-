# Iteration 4: Q4 UX

## Focus

Q4: where the `/deep:loop` command flow, setup prompts, status and close reporting, error and refusal messages, docs and playbook confuse or slow the operator. I read the presentation asset in full against every `on_exit_*` and stop branch in `deep-loop.yaml`, the consolidated setup prompt against the input gate, the runner's stop computation and record guard, and the three playbook scenarios that touch the command surface (resume, missing situation, blocked graph). Iteration 3's A2 and A8 were the leads. I did not re-propose the A2 runner-free resume itself, only its visible side.

## Actions Taken

1. Read `.skilled/commands/deep/loop.md` (74 lines) and `.skilled/commands/deep/assets/deep-loop.yaml` (79 lines) in full.
2. Read `.skilled/commands/deep/assets/deep-loop-presentation.txt` (119 lines) in full and mapped each display to the YAML branch that should show it.
3. Read the runner's stop computation (`loop.cjs:670-710`), its usage errors and its `record` guard (`loop.cjs:795-835`), and grepped the contract for any unblock or resume rule.
4. Read playbook scenarios DLM-012 (resume after restart), DLM-010 (auto missing situation) and DLM-021 (blocked graph).

## Findings

### U1 (P1, new): the blocked display offers the wrong repair for a failed item, and no doc says how to unblock

Two different events reach the one Failure display: a runner refusal (any command exits 1) and `stop=blocked` from a failed item [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:87]. The Repair line always points at `loop.cjs rebind` [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:92]. That is the right repair for a moved packet or an edited contract [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:40], and the wrong one for a failed item: rebinding does not clear a failed row, because `blocked` is computed from the latest row per item [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:680-682]. The real repair is to fix the cause, rerun the verify and record a new `verified` row. `record` checks no readiness, so that row is accepted while the loop is blocked [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:815-829], and the latest-row rule then clears the block [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:119]. The contract states the `blocked` stop and says nothing about leaving it [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:135]. The next-step table has rows for done, open findings and a refused contract, and none for a failed item [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:113-117]. DLM-021 proves the loop stops blocked and never tests the way out [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/blocked-graph-conversation.md:33].

- **Fix:** split the Failure display into "Contract refused" (exit 1, repair `rebind` after approval) and "Item failed" (stop `blocked`, repair: fix the cause, rerun `<item.verify>`, record `verified` for `<item>`, then resume). Add one contract sentence that a later `verified` row for the failed item clears `blocked`, and one next-step row. Extend DLM-021 with a recovery turn.
- **Benefit:** a blocked operator gets the correct repair, and `rebind` stops being the reflex that approves whatever is on disk. **Cost:** about 10 presentation lines, 1 contract sentence, 1 playbook turn, no runner code. **Risk:** low. **Priority:** P1.

### U2 (P1, partially new; the visible side of iteration 3's A2): the resume scenario passes only because the AI departs from the workflow

DLM-012 resumes by sending a new situation, `/deep:loop:auto "finish the remaining item in specs/dlm-probe, ..."` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md:83]. It has to, because the input gate requires a situation [SOURCE: .skilled/commands/deep/loop.md:13-16]. The workflow then opens with `step_draft_packet` [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:5-6], and a redraft would change the digest the setup row stamped [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md:59]. The scenario's PASS therefore depends on the AI choosing to keep the existing `loop.md`, which no step tells it to do. The scenario looks like coverage for resume, but it covers a behavior the workflow does not specify. The operator also has no documented way to ask for status mid-run: the scenario's first turn uses plain language [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md:64], and the argument hint offers no status or resume form [SOURCE: .skilled/commands/deep/loop.md:3].

- **Fix:** ship with A2. Add the resume form to the argument hint, add a "Resumed" display (round, items done and open items from `status`), and rewrite DLM-012's third turn to the resume form so the scenario tests the specified path.
- **Benefit:** resume is visible and tested as designed. **Cost:** about 2 command lines, 5 presentation lines and 1 playbook turn, on top of A2. **Risk:** low. **Priority:** P1, bundled with A2.

### U3 (P2, new): the folder question can be asked twice, and Gate 3's Skip answer contradicts the loop's packet requirement

The router resolves the owning folder through Gate 3 [SOURCE: .skilled/commands/deep/loop.md:21], and the consolidated prompt asks for the folder again [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:24]. The presentation says the folder question has no skip option because a loop lives in a packet [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:29], yet Gate 3 offers D) Skip, and the playbook answers the documentation question with "D" before running the loop [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md:69] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-missing-situation-conversation.md:69]. Those runs still work because `--spec-folder` names the packet, so the skip is silently overridden.

- **Fix:** one router sentence: the consolidated prompt's question 2, or `--spec-folder`, is the Gate 3 answer for this command, and a Skip answer still requires an owning folder because the loop files are the packet. Drop question 2 when Gate 3 already bound a folder.
- **Benefit:** one folder question instead of two, and no skip answer that the command cannot honor. **Cost:** 2 lines. **Risk:** low. The double ask is inferred from the two documents. I did not run the spec-gate hook. **Priority:** P2.

### U4 (P2, new): per-item results are invisible during a run

The only in-run display is the round line, `Round <round>: <count> ready, stop=<stop>` [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:50-54]. After each `record`, nothing names the item, its status, its exit code or its counts, although the AI holds every one of them to build the record command [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:55]. On a rotation, `next` does not return the round's findings at all [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:117], so an operator watching an unattended run sees counts of ready items until close.

- **Fix:** an item line after each successful `record`: `<id>[@<area>]: <status> exit=<n> p0=<n> p1=<n> fixed=<n>`, printed from the values just recorded. **Benefit:** the operator can follow and audit a long run as it goes. **Cost:** 3 presentation lines and 1 YAML pointer. **Risk:** low, since the values are already the recorded ones. **Priority:** P2.

### U5 (P2, new): in `:auto`, a failing contract check loops with no bound and no display

`step_check_contract` on exit 1 says to fix the contract and rerun check, continuing only after exit 0 [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:16]. There is no attempt limit, and no display shows the refused rows, so in `:auto` the drafting AI can rewrite the contract repeatedly with the operator seeing nothing. The repository's own rule stops local retries after three failed fixes for one symptom (AGENTS.md §3, Execution Behavior).

- **Fix:** bound the rerun to three attempts. After the third, show the "Contract refused" display (U1) with the check's errors array and stop. **Benefit:** a bad situation fails fast and visibly instead of being silently redrafted. **Cost:** 1 YAML line. **Risk:** low. **Priority:** P2.

### U6 (P3, partially new; extends iteration 3's A8): the close report leaves no durable trace

`phase_close` reports to chat only [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:67-79], including the no-progress exit actually taken [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:81]. `status` can recompute the stop later, but which exit was carried out is recorded nowhere. The state file cannot hold it, because only `record` and `rebind` write it [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:91].

- **Fix:** in `step_report`, when the run is unattended, write the close display into the packet's continuity through `/speckit:save`, which the success next-step row already suggests [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:115], for every stop instead of only `done`. **Benefit:** an operator reading an overnight run in the morning sees the stop and the exit taken. **Cost:** 1 to 2 YAML lines. **Risk:** low to medium, because it adds a spec-doc write to the close phase. **Priority:** P3.

### U7 (P3, new): the auto fail-fast display has no trigger that the router agrees with

With `:auto` and no situation, the router asks a question and waits [SOURCE: .skilled/commands/deep/loop.md:14], and the auto table names a targeted ask [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:9]. The Auto Fail-Fast display ends with `STATUS=FAIL` for an unresolved field [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:31-36], but no rule says when it applies instead of the ask. DLM-010 tests only the ask [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-missing-situation-conversation.md:33].

- **Fix:** one sentence: fail-fast applies only when the targeted ask gets no usable reply, or in a non-interactive dispatch. **Cost:** 1 line. **Risk:** none. **Priority:** P3.

### U8 (P3, new): usage errors (exit 2) have no display

The Failure display covers exit 1 and `blocked` [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:87]. Every YAML step routes exit 2 to "stop and report the usage or missing-file error" [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:17] with no template, so errors like `packet is missing loop.md` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:349] reach the operator with no `STATUS=` line. **Fix:** extend the Failure trigger to exit 1 or 2. **Cost:** 1 line. **Risk:** none. **Priority:** P3.

### U9 (P3, new): the setup reply format splits on semicolons

The consolidated prompt asks for `"<situation>; A; A"` [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:26]. A situation sentence that contains a semicolon is split in the wrong place. **Fix:** ask for one answer per line, numbered as the questions are. **Cost:** 1 line. **Risk:** none. **Priority:** P3.

## Ruled Out

- A missing display for `capped` or `no_progress` without open findings. Both stops require an unclean completed round, so P0 plus P1 is above zero whenever either fires [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:684-694]. The three result displays cover every stop other than `continue`.
- A `record` readiness guard to stop out-of-loop records. It would remove the only unblock path U1 relies on.

## Dead Ends

- The spec-gate hook was not run, so U3's double ask rests on the two documents, not on an observed session.

## Edge Cases

- Ambiguous input: "playbook" could mean all 22 scenarios. I read the three on the command surface and the blocked graph, because the other graph scenarios test loop shapes, not the command's displays.
- Contradictory evidence: U3 (presentation:29 against Gate 3's Skip option) and U7 (loop.md:14 against presentation:31-36). Both sides are cited, and each fix picks one wording.
- Missing dependencies: none.
- Partial success: none.

## Questions Answered

- Q4 UX: where do the /deep:loop command flow (loop.md, its YAML and presentation asset), setup prompts, status and close reporting, error and refusal messages, docs and playbook confuse or slow the operator?

## Questions Remaining

- Q5 Ranking.

## Sources Consulted

- .skilled/commands/deep/loop.md:3-24
- .skilled/commands/deep/assets/deep-loop.yaml:5-79
- .skilled/commands/deep/assets/deep-loop-presentation.txt:1-119
- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:329-461, 670-710, 795-835
- .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:91, 117-139
- .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md:1-120
- .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-missing-situation-conversation.md:1-90
- .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/blocked-graph-conversation.md:25-40

## Assessment

- New information ratio: 0.89 (7 new, 2 partially new out of 9)
- Questions addressed: Q4
- Questions answered: Q4

## Reflection

- What worked and why: mapping each display to the branch that should show it found U1, U4 and U8, because the displays were written per stop value while the YAML branches by exit code, and the gaps sit where those two cuts differ. Reading the playbook as evidence of behavior, not only as coverage, found U2.
- What did not work and why: the hook behavior behind U3 could not be observed inside the write scope.
- What I would do differently: for Q5, rank across all four lenses on one scale, and bundle findings that ship together (A1 with A2 with U2, U1 with U5).

## Recommended Next Focus

Q5 Ranking: merge F (iteration 1), I (iteration 2), A (iteration 3) and U (iteration 4) into one benefit, cost and risk table. Bundle items that land in the same file and order them: A1 plus A2 plus U2 plus A3 as one "resume and pin" change, U1 plus U5 plus U8 as one "refusal displays" change. Check each P1 against 007's decided tables once more, and name the promotion trigger for every P3 kept.
