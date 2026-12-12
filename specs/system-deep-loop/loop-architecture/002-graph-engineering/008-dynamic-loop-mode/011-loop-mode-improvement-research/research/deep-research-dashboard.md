---
title: Deep Research Dashboard
description: Auto-generated reducer view over the research packet.
---

# Deep Research Dashboard - Session Overview

Auto-generated from JSONL state log, iteration files, findings registry, and strategy state. Never manually edited.

<!-- ANCHOR:overview -->
## 1. OVERVIEW

Reducer-generated observability surface for the active research packet.

<!-- /ANCHOR:overview -->
<!-- ANCHOR:status -->
## 2. STATUS
- Topic: How to improve the new /deep:loop dynamic loop mode: its runner logic (.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs and references/loop-contract.md, the list, rotation and graph shapes, stop rules, state binding, single-writer rule), its integration with the rest of the system (system-deep-loop hub and mode registry, skill advisor routing, sk-create-goal Loop row lint, system-spec-kit packet docs, the runtime mirrors for Claude, Codex, OpenCode, Pi, Devin, DSH and Vibe), automation (what the AI does by hand today that the runner or command could do, resume after interruption, fan-out of independent graph items across executors, unattended runs), and UX (the /deep:loop command flow in .skilled/commands/deep/loop.md and its assets, setup prompts, status and close reporting, error and refusal messages, docs and playbook). Ground every recommendation in a file:line source. Each recommendation names its expected benefit, its cost and risk, and a priority.
- Started: 2026-12-12T13:27:21Z
- Status: COMPLETE
- Iteration: 5 of 5
- Session ID: 2026-12-12T13:27:21Z
- Parent Session: none
- Lifecycle Mode: new
- Generation: 1
- continuedFromRun: none
- stopReason: maxIterationsReached

<!-- /ANCHOR:status -->
<!-- ANCHOR:progress -->
## 3. PROGRESS

| # | Focus | Track | Ratio | Findings | Status |
|---|-------|-------|-------|----------|--------|
| 1 | Q1 Runner logic: where do loop.cjs and loop-contract.md fall short on the list, rotation and graph shapes, stop rules, state binding and the single-writer rule, and what small change fixes each gap? | runner | 0.79 | 7 | complete |
| 2 | Q2 Integration: where do the system-deep-loop hub and mode registry, skill advisor routing, the sk-create-goal Loop row lint, the system-spec-kit packet docs and the runtime mirrors (Claude, Codex, OpenCode, Pi, Devin, DSH, Vibe) disagree with the loop mode or with each other? | integration | 0.80 | 5 | complete |
| 3 | Q3 Automation: trace the deep-loop.yaml steps the AI performs by hand against loop.cjs; scope resume, fan-out and unattended runs | automation | 0.81 | 8 | complete |
| 4 | Q4 UX: read the presentation asset against every on_exit and stop branch in deep-loop.yaml, the setup prompt against the input gate, and the command-surface playbook scenarios | ux | 0.89 | 9 | complete |
| 5 | Q5 Ranking: merge F, I, A and U findings into one benefit, cost and risk table, bundle by file, check P1s against 007, name promotion triggers | ranking | 0.60 | 5 | complete |

- iterationsCompleted: 5
- keyFindings: 50
- openQuestions: 0
- resolvedQuestions: 5

<!-- /ANCHOR:progress -->
<!-- ANCHOR:questions -->
## 4. QUESTIONS
- Answered: 5/5
- [x] Q1 Runner logic: where do loop.cjs and loop-contract.md fall short on the list, rotation and graph shapes, stop rules, state binding and the single-writer rule, and what small change fixes each gap?
- [x] Q2 Integration: where do the system-deep-loop hub and mode registry, skill advisor routing, the sk-create-goal Loop row lint, the system-spec-kit packet docs and the runtime mirrors (Claude, Codex, OpenCode, Pi, Devin, DSH, Vibe) disagree with the loop mode or with each other?
- [x] Q3 Automation: what does the AI do by hand in a /deep:loop run that loop.cjs or the command could do, and what would resume after interruption, fan-out of independent graph items across executors and unattended runs need?
- [x] Q4 UX: where do the /deep:loop command flow (loop.md, its YAML and presentation asset), setup prompts, status and close reporting, error and refusal messages, docs and playbook confuse or slow the operator?
- [x] Q5 Ranking: which recommendations across the four lenses give the most benefit for their cost and risk, and what priority does each get?

<!-- /ANCHOR:questions -->
<!-- ANCHOR:uncovered-questions -->
## Uncovered Questions
- Count: 0
- None

<!-- /ANCHOR:uncovered-questions -->
<!-- ANCHOR:trend -->
## 5. TREND
- newInfoRatio sparkline: ▆▆▆▆▆▆▆▆▆▆▆▇▇▇█▇▅▄▂▁
- score sparkline: ▆▆▆▆▆▆▆▆▆▆▆▇▇▇█▇▅▄▂▁
- Last 3 ratios: 0.81 -> 0.89 -> 0.60
- Stuck count: 0
- Guard violations: none recorded by the reducer pass
- convergenceScore: 0.60
- coverageBySources: {"code":39,"other":25}
- Advisory events: none

<!-- /ANCHOR:trend -->
<!-- ANCHOR:dead-ends -->
## 6. DEAD ENDS
- `status` printing open items: already shipped by 009 [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/009-review-remediation/implementation-summary.md:67]. (iteration 1)
- Re-recommending an optional cap for lists and graphs, a lock or lease, verify equality, or a sixth stop value: 007 decided each with evidence [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:111-125], and this iteration found no new fact that reopens them. (iteration 1)
- Refusing a `failed` row recorded with exit 0: the YAML uses exactly that for a missing COUNTS line [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:62], so it is legitimate. (iteration 1)
- Leaf manifest drift. The loop leaf is the contract alone [SOURCE: .skilled/skills/system-deep-loop/leaf-manifest.json:4-8], which matches the packet SKILL.md rule to load it on every invocation [SOURCE: .skilled/skills/system-deep-loop/deep-loop/SKILL.md:35]. (iteration 2)
- Mirror drift for `/deep:loop`. All seven runtimes reach the canonical command. Claude symlinks the file [SOURCE: .claude/commands/deep/loop.md:1], OpenCode symlinks the whole `deep` directory, Codex, Pi, DSH and Vibe carry generated pointer prompts [SOURCE: .codex/prompts/deep-loop.md:1] [SOURCE: .pi/prompts/deep-loop.md:1] [SOURCE: .dsh/prompts/deep-loop.md:1] [SOURCE: .vibe/prompts/deep-loop.md:1], and Devin has no command tree and reaches skills through its `skills` symlink, the same as research and review. Loop has no agent, so no agent mirror is missing. (iteration 2)
- Mirror parity for `/deep:loop` is settled. Do not re-check it unless a mirror generator changes. (iteration 2)
- Spec-kit doc drift. `folder-structure.md` names the Loop row, the frontmatter requirement and the single writer [SOURCE: .skilled/skills/system-spec-kit/references/structure/folder-structure.md:306-312], matching the contract [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:36]. (iteration 2)
- Tool surface drift. The registry's loop tool surface matches the command's `allowed-tools`, Task included [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:85-90] [SOURCE: .skilled/commands/deep/loop.md:4]. (iteration 2)
- A runner change for resume. The fold already resumes, so the gap is only in the command (A2). (iteration 3)
- A scratch reproduction of A1 was not run, because writes outside the research packet are barred. A1 rests on the code trace at `loop.cjs:852-859` and on the missing test case. (iteration 3)
- Having `loop.cjs` dispatch executors. The router forbids it [SOURCE: .skilled/commands/deep/loop.md:23], and A4 is limited to running the verify. (iteration 3)
- Re-proposing `next --claim`, a lease or a retry. 007 holds them adopt-later with named triggers [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:98-100], and no crash or double dispatch has been observed. (iteration 3)
- A `record` readiness guard to stop out-of-loop records. It would remove the only unblock path U1 relies on. (iteration 4)
- A missing display for `capped` or `no_progress` without open findings. Both stops require an unclean completed round, so P0 plus P1 is above zero whenever either fires [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:684-694]. The three result displays cover every stop other than `continue`. (iteration 4)
- The spec-gate hook was not run, so U3's double ask rests on the two documents, not on an observed session. (iteration 4)
- Keeping F1 in its iteration 1 form. It blocks the U1 unblock path (N1). (iteration 5)
- Keeping iteration 4's blanket rejection of a readiness guard. The terminal-stop half of F1 never touches the unblock path (N1). (iteration 5)
- No executed reproduction of F1 or A1, because writes outside the research packet are barred. Both stay code-traced, and bundles 1 and 3 each start with a failing test. (iteration 5)
- Rating any item P0. No finding corrupts state or approves an unapproved contract without an executor or driver first acting outside the workflow. (iteration 5)

<!-- /ANCHOR:dead-ends -->
<!-- ANCHOR:divergent-pivots -->
## 6A. DIVERGENT PIVOTS
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergent-pivots -->
<!-- ANCHOR:next-focus -->
## 7. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->
<!-- ANCHOR:active-risks -->
## 8. ACTIVE RISKS
- None active beyond normal research uncertainty.

<!-- /ANCHOR:active-risks -->
<!-- ANCHOR:blocked-stops -->
## 9. BLOCKED STOPS
No blocked-stop events recorded.

<!-- /ANCHOR:blocked-stops -->
<!-- ANCHOR:graph-convergence -->
## 10. GRAPH CONVERGENCE
- graphConvergenceScore: 0.00
- graphDecision: [Not recorded]
- graphBlockers: none recorded

<!-- /ANCHOR:graph-convergence -->
