# Research: Improving the /deep:loop dynamic loop mode

`research/research.md` is the canonical synthesis of this run. Five iterations ran on `cli-claude-code` with `claude-opus-5-5` at medium effort, one lens per iteration, and the fifth merged and ranked the rest.

## 1. Executive Summary

The loop mode works, and its mirrors, spec-kit docs, tool surface and leaf manifest agree with it. Its weak points sit at the edges of a run: the approved contract is not pinned until the first `record`, a rerun redrafts the contract instead of resuming, the blocked display tells the operator to `rebind` when the real repair is a new `verified` row, and `record` itself never checks the stop value, so a cap can be recorded past.

Build three P1 bundles in order, each opening with a failing test:

1. Pin and resume (A1, A2, U2, A3): pin the contract with `rebind` right after approval, and let `/deep:loop` resume from an existing `loop-state.jsonl`. No runner code.
2. Refusal and blocked displays (U1, U5, then U7 and U8): split "Contract refused" from "Item failed", and bound the `:auto` check retry at three.
3. A narrowed record guard (F1 as reconciled in section 8): refuse `record` on `done`, `capped` and `no_progress`, and refuse `verified` only for an item that is neither ready nor the failed item.

No item is P0: each P1 defect needs an executor or driver to act outside the workflow first. No P1 reopens a decision the 007 research made.

## 2. Research Question and Scope

How to improve `/deep:loop` across four lenses: runner logic (`loop.cjs`, `loop-contract.md`, shapes, stop rules, state binding, single writer), integration (hub, mode registry, advisor routing, the sk-create-goal Loop row lint, spec-kit docs, runtime mirrors), automation (hand steps, resume, fan-out, unattended runs) and UX (the command flow, prompts, reporting, errors, docs and playbook). Every recommendation carries a file:line source, a benefit, a cost and risk, and a priority. This run changed no file outside its own research folder.

## 3. Method

- Iteration 1 read the whole runner and contract and the deep-loop YAML loop phase, and filtered every gap through the 007 adopt-later and rejected tables.
- Iteration 2 compared the hub, registry, router, advisor scorer and corpus, the goal lint and all seven runtime mirrors.
- Iteration 3 traced the steps the AI performs by hand in `deep-loop.yaml` against what the runner already supports.
- Iteration 4 read the presentation asset against every exit of the YAML, the router input gate and the playbook.
- Iteration 5 re-read ten load-bearing cited lines, all of which held, then reconciled conflicts and ranked the bundles.
- The orchestrator re-read three iteration 1 citations (`loop.cjs:749`, `loop.cjs:422-424`, `loop.cjs:536-538`) during the run, and each says what the iteration claims.
- F1 and A1 are code traces, not executed reproductions, because the leaves could not write outside the research folder. Bundles 1 and 3 therefore start with the failing test that would confirm each.

## 4. Runner logic (Q1, iteration 1)

The write path is the weak point. `next` and `status` enforce the stop rules, but `record` does not.

| ID | Priority | Gap | Small fix | Benefit, cost and risk |
|----|----------|-----|-----------|------------------------|
| F1 | P1 | `record` never checks the stop value or readiness. A clean round recorded after `capped` or `no_progress` turns the stop into `done`, and a `verified` row can close a graph item whose dependencies are open [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:792-835] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:685-694] | Refuse `record` on `done`, `capped` and `no_progress`. Refuse `verified` for an item not in `getReadyItems`. Keep `failed` and `repaired` open on `blocked` | The cap becomes a runner guarantee at the write. About 10 lines and 3 tests. Low risk if the `repaired` recovery stays open. Code-traced, not yet executed |
| F2 | P2 | A non-repeat item after a repeat item runs once, after the first area of round one, and the contract does not say so [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:626-647] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:119] | One contract sentence and a pointer to a child loop for all-area summaries | Prevents a silently partial summary. One sentence. No risk |
| F3 | P3 | The contract demands a cap and an exit on every shape, but list and graph never stop on them [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:26] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:683-698] | One sentence saying only a rotation is capped. Cap gating stays rejected as 007 decided | Removes a false belief that the cap bounds graph retries. No risk |
| F4 | P3 | A non-object JSON line is reported as a binding mismatch, and the workflow then sends the AI to `rebind` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:536-538] [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:40] | Name the bad line in the message | Correct repair advice. Trivial |
| F5 | P3 | A free-text value starting with `--` is refused as missing, which stops the run [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:422-424] | Accept `--flag=value` for free-text flags | One fewer avoidable stop. About 5 lines |
| F6 | P3, adopt-later | The digest skips scripts that verify cells call [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:387-393] | Hash packet-relative verify scripts | Closes a gate-weakening path. About 20 lines. Promote on a mid-run script edit |

The single-writer rule drops every ready reader while a writer is ready, and there is still no claim [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:788-789]. 007 kept `next --claim` adopt-later until a double dispatch is seen [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:100]. Fan-out across executors (Q3) is that trigger, so Q3 weighs it.

Not re-recommended, because 007 decided them with evidence: an optional cap for lists and graphs, a lock or lease, verify equality and a sixth stop value [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:111-125].

## 5. Integration (Q2, iteration 2)

- **I1 (P2): the goal lint and the runner read the Loop row differently.** The runner requires the cap and the exit on the Loop row itself [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:105-120]. The lint accepts them on any line of Decisions or Completion Criteria [SOURCE: .skilled/skills/sk-doc/sk-create-goal/scripts/lint-goal-criteria.cjs:309-313]. The two also differ on the shape regex, the second-Loop-row rule and quote masking [SOURCE: .skilled/skills/sk-doc/sk-create-goal/scripts/lint-goal-criteria.cjs:68] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:101-106]. So a goal can pass `/create:goal` and then fail `loop.cjs check`. Fix: move the Loop row parse into `loop-patterns.cjs` and call it from both. About 20 lines and 2 tests, low risk.
- **I2 (P2 corpus, P3 relabel): the advisor's loop routing is thin.** Loop is `metadata` class with no lexical projection [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:96-98] [SOURCE: .skilled/skills/system-skilled-advisor/runtime/scripts/skill_advisor.py:3551-3557]. It is reached only through the hub's `loop-aliases` [SOURCE: .skilled/skills/system-deep-loop/hub-router.json:44-46]. The corpus carries three loop prompts with no rotation or graph phrasing [SOURCE: .skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/command-prompts.jsonl:114-116]. Fix: add about 8 corpus rows and rerun the baseline. Relabel loop to `command-bridge`, which its contract text describes [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:12], or document why `metadata` is right.
- **I3 (P3): the hub's `graph-metadata.json` leaves loop mode out** of its key files, domains, entities and causal summary [SOURCE: .skilled/skills/system-deep-loop/graph-metadata.json:138-148] [SOURCE: .skilled/skills/system-deep-loop/graph-metadata.json:170]. Fix: about 6 JSON lines plus a skill-graph regeneration.
- **I4 (P3): SKILL.md says loop leads, while the tie-break ranks loop last** [SOURCE: .skilled/skills/system-deep-loop/SKILL.md:12] [SOURCE: .skilled/skills/system-deep-loop/hub-router.json:7]. Keep the tie-break, which prefers the read-only modes, and reword the prose.
- **Observation for Q3:** the deep-loop dispatch guards key on registry agents, and loop has none [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:94]. So the single-writer rule is enforced only by `next`, not at dispatch.

These surfaces agree with the loop mode: all seven runtime mirrors, the system-spec-kit loop section [SOURCE: .skilled/skills/system-spec-kit/references/structure/folder-structure.md:306-312], the registry tool surface and the leaf manifest.

## 6. Automation (Q3, iteration 3)

- **A1 (P1): pin the approved contract.** Neither the confirm gate nor `:auto` writes a row [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:18-29]. The runner starts with `approved = null` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:852], so the first `record` stamps whatever digests exist, including an edit the first executor made. Fix: run `loop.cjs rebind` right after approval or check. Cost is about 4 YAML lines, 1 contract sentence and 1 test, with no runner code. Risk is low.
- **A2 (P1): add a resume path to `/deep:loop`.** The input gate requires a situation [SOURCE: .skilled/commands/deep/loop.md:13-16], and `phase_prepare` always redrafts [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:5-11]. So a rerun changes the digest, and the blocked display's `rebind` repair [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:92] approves the redraft. Fix: when `loop-state.jsonl` exists, skip drafting, run `status` and enter `phase_loop`. Cost is about 8 lines. Risk is low.
- **A3 (P2): verify first on resume.** A dispatched writer leaves no row, so after a crash `next` re-offers it [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:788-789]. `next --claim` stays adopt-later [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:100]. The YAML-only fix runs the writer's verify before redispatch and records it verified when the verify exits 0.
- **A4 (P3): opt-in `record --run`.** It would replace the hand-copied exit code and the quoting rule [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:52-56]. Two things limit it: the contract says the AI runs verify [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:51], and rotation cells hold placeholders (007 tension 1). Cost is 25 to 35 runner lines. Risk is medium.
- **A5 (P3): reader fan-out with no runner change.** `next` already returns every ready reader [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:789], but the YAML serializes them [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:47]. Dispatch the readers at once and record serially, because `record` appends with no lock [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:883]. This is in tension with 007's "ordering, not concurrency".
- **A6 (P3): executor dispatch rule for unattended runs.** When the free-text executor cell names a `cli-*` skill, load its SKILL.md and pass the evidence bar and the required output lines [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:48].
- **Observations:** one failed branch idles every independent graph branch [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:749]. The no-progress exit taken is recorded only in chat [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:67-79], which is input for Q4.

## 7. UX (Q4, iteration 4)

- **U1 (P1): the blocked display offers the wrong repair for a failed item.** One Failure display covers both a runner refusal and `stop=blocked`, and its Repair line always says `rebind` [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:87-92]. Rebinding does not clear a failed row, because `blocked` comes from the latest row per item [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:680-682]. The real way out is a new `verified` row, which `record` accepts while blocked [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:815-829]. The contract never says so [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:135]. Fix: split the display into "Contract refused" and "Item failed", and add one contract sentence and one next-step row. About 10 lines, no runner code, low risk.
- **U2 (P1, ships with A2): the resume scenario passes only because the AI departs from the workflow.** DLM-012 resumes by sending a new situation [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md:83], while the workflow always redrafts first [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:5-6]. Fix: a resume form in the argument hint [SOURCE: .skilled/commands/deep/loop.md:3], a "Resumed" display, and DLM-012 rewritten to that form.
- **U3 (P2): the folder can be asked twice, and Gate 3's Skip contradicts "no skip option".** [SOURCE: .skilled/commands/deep/loop.md:21] [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:24-29]. The playbook answers the documentation question with D [SOURCE: .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md:69]. Fix: one router sentence that makes question 2 or `--spec-folder` the Gate 3 answer. This rests on the documents, because the hook was not run.
- **U4 (P2): per-item results are invisible during a run.** Only the round line prints [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:50-54]. Fix: print one item line after each `record` from the values just recorded [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:55].
- **U5 (P2): a failing check in `:auto` reruns with no bound and no display** [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:16]. Fix: stop after three attempts with the refused display.
- **U6 to U9 (P3):** the close report stays in chat only [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:67-79]. The auto fail-fast display has no trigger that agrees with the router's ask [SOURCE: .skilled/commands/deep/loop.md:14] [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:31-36]. Exit 2 has no display [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:87]. The `"<situation>; A; A"` reply format splits on semicolons [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:26].

Checked and sound: the three result displays cover every stop other than `continue`, because `capped` and `no_progress` both require open P0 or P1 findings [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:684-694].

## 8. Ranking (Q5, iteration 5)

Build three P1 bundles in this order: pin and resume, then the refusal displays, then a narrowed record guard. No item is P0, because each P1 defect needs an executor or driver to act outside the workflow first. Ten cited lines were re-read before ranking, and all still hold.

**One correction to earlier iterations.** F1 as first written would refuse the `verified` row that U1 names as the only way out of `blocked`, because `next` returns no ready items while blocked [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:749]. Iteration 4 went the other way and rejected any readiness guard. The reconciled rule refuses any `record` on `done`, `capped` or `no_progress`. It refuses `verified` only for an item that is neither ready nor the item whose latest row is `failed` or `repaired`. A test that records `failed` and then `verified` for the same item and reads `stop=continue` locks that rule.

| Rank | Bundle | Items | Priority | Benefit | Cost and risk |
|---|---|---|---|---|---|
| 1 | Pin and resume | A1, A2, U2, A3 | P1 | Closes the one window where the digest guard does not run [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:852]. Resume becomes one command that never re-approves a redraft. A1 and A2 depend on each other, because resume keys on the state file the pin creates | About 15 YAML and command lines, a Resumed display, 1 contract sentence, 1 playbook turn and 1 test. No runner code. Low risk |
| 2 | Refusal and blocked displays | U1, U5, then U7 and U8 | P1, with U7 and U8 at P3 | The right repair for a failed item, so `rebind` stops being the reflex [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:87-92]. A bad `:auto` situation stops after three tries [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:16] | About 17 lines, 1 contract sentence and 1 playbook turn. Low risk |
| 3 | Record guard, reconciled | F1 as narrowed above | P1 | The cap and the no-progress exit hold at the write [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:792-835] | About 15 runner lines and 4 tests. Low to medium risk. It must exempt the failed item and ship after bundle 2 |
| 4 | Shared Loop row parse | I1 | P2 | A goal that passes the lint also passes `check` [SOURCE: .skilled/skills/sk-doc/sk-create-goal/scripts/lint-goal-criteria.cjs:309-313] | About 20 lines moved and 2 tests. Low risk |
| 5 | In-run progress line | U4 | P2 | An unattended run can be audited item by item | 4 lines. Low risk |
| 6 | One folder question | U3, U9 | P2, with U9 at P3 | One folder question, and no Skip the command cannot honor | About 3 lines. Low risk. The double ask is inferred from the docs |
| 7 | Contract clarifications | F2, F3 | P2, with F3 at P3 | No silently partial summary and no belief that the cap bounds graph retries | 2 sentences in the same edit as bundles 1 and 2. No risk |
| 8 | Advisor routing corpus | I2 | P2 for the corpus, P3 for the relabel | Loop routing recall gets measured | About 8 rows plus a baseline run. The relabel touches the drift guard |
| 9 | Runner messages | F4, F5 | P3 | The right repair for a corrupt line, and no stop on a note that starts with `--` | About 6 lines. Low risk |
| 10 | Unattended dispatch rules | A6, A5 | P3 | Consistent `cli-*` dispatch, and faster independent readers | 2 to 4 YAML lines. A5 sits in tension with 007's "ordering, not concurrency" |
| 11 | Hub metadata | I3, I4 | P3 | The hub describes three modes, and its prose matches its tie-break | About 7 lines and a regeneration. Low risk |
| 12 | Durable close report | U6 | P3 | An overnight stop can be read in the morning | 1 to 2 lines. Adds a spec-doc write at close |

**Adopt-later, with promotion triggers:**

- F6 hashes the verify scripts. Promote it on a mid-run script edit.
- A4 adds `record --run`. Promote it when a recorded exit code differs from the real one.
- A7 lets independent branches continue past `blocked`. Promote it when a graph blocks while an independent branch is still ready.
- `next --claim` stays as 007 left it. Promote it on a crash, a double dispatch, or once A5's reader fan-out ships.

No P1 reopens a 007 decision. Bundle 1 reuses `rebind` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:145] and adds no lock or claim. Bundle 2 changes only displays and docs. Bundle 3 adds no stop value and keeps the cap mandatory [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:111-125].

**Build order:** bundles 1, 2 and 3 each open with a failing test: A1's pre-record edit, the unblock path, and F1's record past the cap. Then bundles 4 to 7 run as one P2 pass. The P3 bundles and the adopt-later rows wait for their triggers.

## 9. Top Ten Recommendations

| # | Item | Priority | Source | Benefit | Cost and risk |
|---|------|----------|--------|---------|---------------|
| 1 | A1: pin the approved contract with `loop.cjs rebind` right after approval or check | P1 | [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:852] [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:18-29] | Closes the only window where an edit made before the first `record` becomes the approved contract | About 4 YAML lines, 1 contract sentence, 1 test. Low |
| 2 | A2 with U2: a resume path that skips drafting when `loop-state.jsonl` exists, a resume form in the argument hint and a Resumed display | P1 | [SOURCE: .skilled/commands/deep/loop.md:3] [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:5-11] | Resume becomes one command and stops re-approving a redraft | About 8 YAML lines, 6 presentation lines, 1 playbook turn. Low. Depends on A1 |
| 3 | U1: split the Failure display into "Contract refused" and "Item failed" and document the unblock path | P1 | [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:87-92] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:680-682] | A blocked operator gets the right repair, and `rebind` stops approving whatever is on disk | About 10 lines, no runner code. Low |
| 4 | F1, narrowed: refuse `record` on terminal stops, and refuse `verified` only for an item neither ready nor failed | P1 | [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:792-835] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:749] | The cap and the no-progress exit hold at the write | About 15 runner lines, 4 tests. Low to medium; must exempt the failed item and ship after U1 |
| 5 | U5: stop a failing `:auto` contract check after three attempts with the refused display | P1 | [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:16] | An unattended run no longer loops forever on a bad situation | 2 YAML lines. Low |
| 6 | A3: run the writer's verify before redispatching it on resume | P2 | [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:788-789] | An interrupted writer is not re-run over its own partial diff | A few YAML lines. Low; relies on verify cells failing before the work is done |
| 7 | I1: move the Loop row parse into `loop-patterns.cjs` and call it from the runner and the goal lint | P2 | [SOURCE: .skilled/skills/sk-doc/sk-create-goal/scripts/lint-goal-criteria.cjs:309-313] [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:105-120] | A goal that passes `/create:goal` also passes `loop.cjs check` | About 20 lines moved, 2 tests. Low |
| 8 | U4: print one item line after each `record` | P2 | [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:50-54] | An unattended run can be followed item by item | About 4 lines. Low |
| 9 | U3: make the loop's folder question, or `--spec-folder`, the Gate 3 answer | P2 | [SOURCE: .skilled/commands/deep/loop.md:21] | One folder question instead of two, and no Skip the command cannot honor | About 3 lines. Low; the double ask is inferred from docs |
| 10 | I2: add about 8 loop prompts, rotation and graph phrasings included, to the advisor routing corpus and rerun the baseline | P2 | [SOURCE: .skilled/skills/system-skilled-advisor/runtime/scripts/routing-accuracy/command-prompts.jsonl:114-116] | Loop routing recall becomes measured | About 8 rows and a baseline run. Low |

Also P2: F2, one contract sentence that a non-repeat item after a repeat item runs once after the first area [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:119].

## 10. What Is Already Sound

- All seven runtime mirrors reach the canonical `/deep:loop` command [SOURCE: .claude/commands/deep/loop.md:1] [SOURCE: .codex/prompts/deep-loop.md:1].
- The spec-kit loop section matches the contract [SOURCE: .skilled/skills/system-spec-kit/references/structure/folder-structure.md:306-312].
- The registry's loop tool surface matches the command's `allowed-tools` [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:85-90].
- The three result displays cover every stop other than `continue` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:684-694].

## 11. Recommendations and Build Order

Bundles 1, 2 and 3 each open with a failing test: A1's pre-record edit, the unblock path after a failed item, and F1's record past the cap. Bundles 4 to 7 then run as one P2 pass. The P3 bundles (F4, F5, A5, A6, I3, I4, U6 to U9) and the adopt-later rows wait for their triggers. Section 8 holds the full twelve-bundle table with files, benefit, cost and risk.

## Eliminated Alternatives

| Approach | Reason Eliminated | Evidence | Iteration(s) |
|---|---|---|---|
| Optional cap for lists and graphs, a lock or lease, verify equality, a sixth stop value | 007 decided each with evidence, and no new fact reopens them | [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:111-125] | 1, 5 |
| `status` printing open items | Already shipped by 009 | [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/009-review-remediation/implementation-summary.md:67] | 1 |
| Refusing a `failed` row recorded with exit 0 | The YAML uses it for a missing COUNTS line | [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:62] | 1 |
| Mirror, leaf manifest, spec-kit doc and tool surface drift | Checked and found consistent | [SOURCE: .skilled/skills/system-deep-loop/leaf-manifest.json:4-8] [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:85-90] | 2 |
| A runner change for resume | The state fold already resumes; the gap is only in the command | [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:5-11] | 3 |
| `loop.cjs` dispatching executors | The router forbids it | [SOURCE: .skilled/commands/deep/loop.md:23] | 3 |
| Re-proposing `next --claim`, a lease or a retry now | 007 holds them adopt-later with named triggers, none observed | [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:98-100] | 3 |
| F1 in its iteration 1 form | It refuses the `verified` row that is the only way out of `blocked` | [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:749] | 5 |
| Iteration 4's blanket rejection of any readiness guard | The terminal-stop half never touches the unblock path | [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:680-682] | 4, 5 |
| Rating any item P0 | Every P1 defect needs an executor or driver to act outside the workflow first | iteration 5, N3 | 5 |

Dead ends: no executed reproduction of F1 or A1 was possible inside the research write scope, and the spec-gate hook behind U3 was not run.

## Divergence Map

- Saturated directions: none recorded. The run used the default convergence mode and stop policy `max-iterations`.
- Pivots taken: none. No divergent pivot ran, and no Council artifacts exist.
- Pivot failures and audited overrides: none.
- Remaining frontier: the two code-traced P1 claims (F1, A1) and the inferred U3 double ask, each named below as an open question.

## 12. Open Questions

- Does a clean round recorded after `capped` really flip the stop to `done` (F1)? A scratch test that records past the cap and reads `status` settles it.
- Does an edit to `loop.md` before the first `record` become the approved contract (A1)? A test that edits the contract between approval and the first record settles it.
- Does the spec gate and the loop setup really ask for the folder twice (U3)? One live `/deep:loop` session settles it.
- Should loop mode be relabelled from `metadata` to `command-bridge` in the mode registry (I2 relabel)? It touches the drift guard, so it waits for a decision.

## 13. Adopt-Later Items

See section 8. F6, A4, A7 and `next --claim` each carry a promotion trigger, and none has fired.

## 14. References

- `research/iterations/iteration-001.md` to `iteration-005.md`, the per-lens evidence
- `research/resource-map.md`, the files this run cited
- `specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md`, the decided tables this run filtered against
- `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`, `references/loop-contract.md`, `.skilled/commands/deep/loop.md`, `assets/deep-loop.yaml`, `assets/deep-loop-presentation.txt`

## 15. Convergence Report

- Stop reason: maxIterationsReached
- Total iterations: 5
- Questions answered: 5 / 5
- Remaining questions: 0
- Last 3 iteration summaries: run 3: Q3 Automation (0.81); run 4: Q4 UX (0.89); run 5: Q5 Ranking (0.6)
- Convergence threshold: 0.05 (stop policy max-iterations, so the vote was telemetry only)
- Divergence summary: no divergent pivots recorded
- Segment transitions, wave scores, and checkpoint metrics are experimental and omitted from the live report.
