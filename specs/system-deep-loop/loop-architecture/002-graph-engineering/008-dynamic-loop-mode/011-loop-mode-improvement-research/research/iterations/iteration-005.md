# Iteration 5: Q5 Ranking

## Focus

Q5: which recommendations across the four lenses give the most benefit for their cost and risk, and what priority does each get. This iteration merges F (iteration 1), I (iteration 2), A (iteration 3) and U (iteration 4) into one table. It bundles items that land in the same files, orders the bundles, checks every P1 against 007's decided tables, and names a promotion trigger for every adopt-later item. It also spot-checks the load-bearing cited lines before ranking on them.

## Actions Taken

1. Read the strategy, config and all four prior iteration files, plus the progressive `research.md`.
2. Spot-checked the runner's stop order, ready gate, record validation and approval check (`loop.cjs:670-700`, `745-750`, `786-920`).
3. Spot-checked the contract's ready, stop-order and rebind text (`loop-contract.md:117-146`), the YAML prepare and loop steps (`deep-loop.yaml:5-56`), the Failure display and setup prompt (`deep-loop-presentation.txt:24-29`, `87-92`), the router input gate (`loop.md:3`, `13-16`), the goal lint's section-wide scan (`lint-goal-criteria.cjs:309-313`) and 007's `next --claim` row (`research.md:100`).

## Spot-Check Results

Every checked line still says what the earlier iterations claimed:

| Claim | Line read | Holds |
|---|---|---|
| `next` returns nothing unless stop is `continue` (F1, A7) | `if (status.stop !== 'continue') return [];` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:749] | Yes |
| `record` checks no stop and no readiness. Status only stamps `round` (F1, U1) | `validateRecordOptions` covers item, area, counts, exit and verify set only [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:792-835]. `round: status.round` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:896] | Yes |
| Approval starts at null, so an empty state file refuses nothing (A1) | `let approved = null;` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:852] and the refusal [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:859] | Yes |
| `blocked` comes from the latest failed row and is checked first (U1) | [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:680-682] and stop order item 1 [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:135] | Yes |
| Every run opens with a redraft (A2, U2) | `step_draft_packet` is the first prepare step [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:5-6] | Yes |
| A failing check reruns with no bound (U5) | `on_exit_1: ... rerun check. Continue only after exit 0.` [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:16] | Yes |
| One Failure display for exit 1 and `blocked`, repair always `rebind` (U1, U8) | [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:87-92] | Yes |
| The lint scans any line for the cap and exit (I1) | `scanned.some(...)` [SOURCE: .skilled/skills/sk-doc/sk-create-goal/scripts/lint-goal-criteria.cjs:309-310] | Yes |
| The argument hint has no resume form (U2) | `"<situation> [:auto|:confirm] [--spec-folder=PATH]"` [SOURCE: .skilled/commands/deep/loop.md:3] | Yes |
| `next --claim` is adopt-later until a crash or double dispatch (A3, F7) | [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:100] | Yes |

## Findings

### N1 (new): F1 and U1 conflict, and the ranked F1 must carry an exemption for the failed item

F1 proposed refusing `verified` for any item not in `getReadyItems`. While the loop is `blocked`, `getReadyItems` returns an empty list [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:749]. So F1 as written would refuse the `verified` row that U1 names as the only way out of `blocked` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:680-682]. F1 kept `failed` and `repaired` open on `blocked` but not `verified`. Iteration 4 went the other way and ruled out any readiness guard. Both are partly right [INFERENCE: based on the two code paths above]. The reconciled rule keeps both benefits:

- Refuse any `record` when `stop` is `done`, `capped` or `no_progress`. This is the cap guarantee, and it does not touch the unblock path.
- Refuse `verified` for an item that is neither in `getReadyItems` nor the item (or item-area) whose latest row is `failed` or `repaired`.
- Lock the reconciled rule with a test that records `failed`, then `verified` for the same item, and reads `stop=continue`.

This is a correction to both earlier iterations. F1 stays P1 only in this narrowed form, and it ships after the U1 display so the documented unblock path and the guard land together.

### N2 (new): the A1 pin and the A2 resume depend on each other, so they cannot ship separately

A2's resume skips drafting when `loop-state.jsonl` exists. Without A1, a run interrupted before its first `record` has no state file, so a resume redrafts anyway. A run interrupted after the first record has digests stamped by whatever the first executor left on disk [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:852-859]. With A1, the pin row exists from the moment the contract is approved, so the existence of the state file is exactly the signal resume needs [INFERENCE: based on A1's pin through `rebind`, which writes a row on an empty state file per loop-contract.md:145]. They form one bundle.

### N3 (ranking): the merged table

Benefit is weighed against cost and risk on one scale. P0 is reserved for a defect that corrupts state or approves an unapproved contract with no operator action. No item meets that bar: A1's window needs an executor to edit `loop.md` before the first record, and F1 needs a driver to record outside `next`. So the top tier is P1.

| Rank | Bundle | Items | Priority | Files | Expected benefit | Cost | Risk |
|---|---|---|---|---|---|---|---|
| 1 | Pin and resume | A1 + A2 + U2 + A3 | P1 | `deep-loop.yaml:5-29`, `loop.md:3,13-16`, presentation (Resumed display), contract one sentence, DLM-012, 1 runner test | Closes the only window where the digest guard does not run [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:852]. Resume becomes one command and stops re-approving a redraft [SOURCE: .skilled/commands/deep/assets/deep-loop-presentation.txt:92]. DLM-012 tests specified behavior | About 15 YAML and command lines, 6 presentation lines, 1 contract sentence, 1 playbook turn, 1 test. No runner code | Low. The pin row is labelled `rebind`. A3's verify-first step relies on verify cells that fail before the work is done, which the contract already requires [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:51] |
| 2 | Refusal and blocked displays | U1 + U5 + U8 + U7 | P1 (U1, U5), P3 (U7, U8) | presentation `:9,31-36,87-92,113-117`, `deep-loop.yaml:16-17`, contract one sentence, DLM-021 | A blocked operator gets the right repair, and `rebind` stops being the reflex that approves whatever is on disk. A bad `:auto` situation fails after three tries with its errors shown | About 15 presentation lines, 2 YAML lines, 1 contract sentence, 1 playbook turn | Low |
| 3 | Record guard (reconciled) | F1 as narrowed by N1 | P1 | `loop.cjs:792-835` or `runRunner` near `:887`, 4 tests | The cap and the no-progress exit become runner guarantees at the write, and a graph item cannot close before its dependencies | About 15 runner lines and 4 tests | Low to medium. Must exempt the failed item (N1), or the U1 path breaks. Ship after bundle 2 |
| 4 | Shared Loop row parse | I1 | P2 | `loop-patterns.cjs`, `loop.cjs:94-122`, `lint-goal-criteria.cjs:62-72,302-317` | A goal that passes `/create:goal` also passes `loop.cjs check` | About 20 lines moved, 2 tests | Low. Goals with the cap only in a criterion get a new lint finding, as intended |
| 5 | In-run progress line | U4 | P2 | presentation `:50-54`, `deep-loop.yaml:55` | An unattended run can be followed and audited item by item | 3 presentation lines, 1 YAML pointer | Low |
| 6 | One folder question | U3 + U9 | P2 (U3), P3 (U9) | `loop.md:21`, presentation `:24-29` | One folder question instead of two, no Skip the command cannot honor, a reply format that survives a semicolon | About 3 lines | Low. U3's double ask is inferred from documents, not an observed hook run |
| 7 | Contract clarifications | F2 + F3 | P2 (F2), P3 (F3) | `loop-contract.md` sections 2 and 5 | No silently partial all-area summary. No false belief that the cap bounds graph retries | 2 sentences, landing in the same edit as the bundle 1 and 2 sentences | None |
| 8 | Advisor routing corpus | I2 corpus, then I2 relabel | P2 (corpus), P3 (relabel) | `command-prompts.jsonl:114-116`, `mode-registry.json:12,96-98` | Loop routing recall becomes measured, including rotation and graph phrasings | About 8 corpus rows plus one baseline run. The relabel touches the drift guard | Low for the corpus. Medium for the relabel |
| 9 | Runner message and argument fixes | F4 + F5 | P3 | `loop.cjs:422-424,536-538` | The right repair for a corrupt line, and no avoidable stop on a `--` note | About 6 lines, 2 tests | Low |
| 10 | Dispatch rules for unattended runs | A6 + A5 | P3 | `deep-loop.yaml:47-51` | Consistent `cli-*` dispatch across runtimes (A6). Shorter wall-clock for graphs with independent readers (A5) | 2 to 4 YAML lines | Low for A6. A5 risks colliding temp paths and sits in tension with 007's "ordering, not concurrency" [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:130] |
| 11 | Hub metadata | I3 + I4 | P3 | `graph-metadata.json:138-148,170`, `SKILL.md:12,27` | Graph consumers see three modes. The hub prose matches its tie-break | About 6 JSON lines, 1 sentence, a graph regeneration | Low |
| 12 | Durable close report | U6 | P3 | `deep-loop.yaml:67-79` | An operator can read an overnight stop and the exit taken in the morning | 1 to 2 YAML lines | Low to medium. Adds a spec-doc write to close |

### N4 (adopt-later): every deferred item with its promotion trigger

| Item | Why deferred | Promote when |
|---|---|---|
| F6 hash verify scripts [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:387-393] | No observed weakening, and false refusals on legitimate script fixes | A verify script is edited mid-run |
| A4 `record --run` [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:52-56] | The runner would start executing shell. Rotation cells hold placeholders | A recorded exit code is found to differ from the real one |
| A7 independent branches continue past `blocked` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:749] | Changes the stop order, a contract change | A graph run blocks while an independent branch is still ready |
| F7 and A3's `next --claim` [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:100] | 007's trigger not yet met | A crash or a double dispatch is observed, or A5's reader fan-out ships and two drivers run at once |

### N5 (P1 check against 007): no P1 reopens a decided item

007 rejected an optional cap, a lock or lease, verify equality and a sixth stop value [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:111-125], and kept `next --claim` adopt-later [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:100]. Bundle 1 adds no lock or claim; A1 reuses `rebind` [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:145]. Bundle 2 is display and documentation only. Bundle 3 adds no stop value and leaves the cap mandatory; it only enforces the existing stops at the write. None of the three conflicts with a 007 decision [INFERENCE: based on comparing each bundle's change with the four rejected rows and the adopt-later row].

## Ruled Out

- Rating any item P0. No finding corrupts state or approves an unapproved contract without an executor or driver first acting outside the workflow.
- Keeping F1 in its iteration 1 form. It blocks the U1 unblock path (N1).
- Keeping iteration 4's blanket rejection of a readiness guard. The terminal-stop half of F1 never touches the unblock path (N1).

## Dead Ends

- No executed reproduction of F1 or A1, because writes outside the research packet are barred. Both stay code-traced, and bundles 1 and 3 each start with a failing test.

## Edge Cases

- Ambiguous input: "priority" was read on the P0, P1 and P2 scale the topic names, with P3 kept for the already-tagged low items and adopt-later rows. P3 is treated as below P2.
- Contradictory evidence: F1 against iteration 4's ruled-out readiness guard. Resolved by N1's narrowed rule.
- Missing dependencies: none.
- Partial success: none.

## Sources Consulted

- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:670-700, 745-750, 786-920
- .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:117-146
- .skilled/commands/deep/assets/deep-loop.yaml:5-56
- .skilled/commands/deep/assets/deep-loop-presentation.txt:24-29, 87-92
- .skilled/commands/deep/loop.md:3, 13-16
- .skilled/skills/sk-doc/sk-create-goal/scripts/lint-goal-criteria.cjs:309-313
- specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:100
- research/iterations/iteration-001.md to iteration-004.md

## Assessment

- New information ratio: 0.60 (N1, N2 and N5 new; N3 and N4 partially new as a synthesis of earlier findings; plus the simplicity bonus for resolving the F1 and U1 contradiction)
- Questions addressed: Q5
- Questions answered: Q5

## Reflection

- What worked and why: ranking bundles by the files they touch exposed N1, because F1 and U1 both edit the record path's behavior from opposite sides, and only reading them together showed the conflict.
- What did not work and why: the two P1 code traces still lack an executed reproduction, for the scope reason above.
- What I would do differently: a build phase should open with the two failing tests (A1's pre-record edit, F1's record past the cap), plus N1's unblock test, before any edit.

## Questions Answered

- Q5 Ranking: which recommendations across the four lenses give the most benefit for their cost and risk, and what priority does each get?

## Questions Remaining

- None. All five key questions are answered.

## Recommended Next Focus

Synthesis and a build phase. Build bundles 1, 2 and 3 in that order, each opening with its failing test. Then bundles 4 to 7 as one P2 pass, and leave the P3 bundles and N4's adopt-later rows to their triggers.
