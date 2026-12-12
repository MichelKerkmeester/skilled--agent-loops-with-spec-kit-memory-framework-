---
title: Deep Research Strategy - loop mode improvement research
description: Session strategy for the /deep:loop improvement research run.
trigger_phrases:
  - "deep research strategy"
  - "research strategy template"
  - "research session tracking"
  - "exhausted research approaches"
  - "research stop conditions"
  - "ruled out research directions"
importance_tier: normal
contextType: planning
version: 1.14.3.0
---

# Deep Research Strategy - Session Tracking Template

Runtime template copied to `{spec_folder}/research/` during initialization. Tracks research progress across iterations.

## 1. OVERVIEW

### Purpose

Serves as the "persistent brain" for a deep research session. Records what to investigate, what worked, what failed, and where to focus next. Read by the orchestrator and agents at every iteration.

### Usage

- **Init:** Orchestrator copies this template to `{spec_folder}/research/deep-research-strategy.md` and populates Topic, Key Questions, Known Context, and Research Boundaries from config and memory context.
- **Per iteration:** Agent reads Next Focus, writes iteration evidence, and the reducer refreshes What Worked/Failed, answered questions, carried-forward questions, ruled-out directions, and Next Focus.
- **Mutability:** Mutable — analyst-owned sections remain stable, while machine-owned sections are rewritten by the reducer after each iteration. Section 3 is a generated projection from the reducer registry.
- **Protection:** Shared state with explicit ownership boundaries. Orchestrator validates consistency on resume.

### Question Injection Surface

Use `{spec_folder}/research/inbox.jsonl` to append external questions during an active run. Each line is one JSON object with:

- `id`: stable inbox record identifier
- `text`: question text to promote
- `source`: concrete source label, such as an angle bank entry, analyst strategy, or operator note
- `origin`: one of `angle-bank`, `analyst-strategy`, `frontier`, `operator`, or `legacy-import`
- `injectedAtIteration`: iteration number when the question was introduced
- `promotedQuestionId`: promoted registry question id, or `null` until promotion

The reducer reads the inbox on every reduce step and carries `origin` into the question registry and dashboard badges. Direct edits to Section 3 still work as a compatibility path, but they are attributed as `legacy-import`.

Question ownership is explicit:

- Inbox rows are immutable input.
- The reducer registry is canonical question state.
- Section 3 is rendered only from the registry view.

When an inbox row targets an existing registry question but carries different text, the reducer keeps the registry value, records `operatorDecision: needs_decision`, and appends a `question_conflict` event with both `inboxValue` and `registryValue`.

---

## 2. TOPIC
How to improve the new /deep:loop dynamic loop mode: its runner logic (.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs and references/loop-contract.md, the list, rotation and graph shapes, stop rules, state binding, single-writer rule), its integration with the rest of the system (system-deep-loop hub and mode registry, skill advisor routing, sk-create-goal Loop row lint, system-spec-kit packet docs, the runtime mirrors for Claude, Codex, OpenCode, Pi, Devin, DSH and Vibe), automation (what the AI does by hand today that the runner or command could do, resume after interruption, fan-out of independent graph items across executors, unattended runs), and UX (the /deep:loop command flow in .skilled/commands/deep/loop.md and its assets, setup prompts, status and close reporting, error and refusal messages, docs and playbook). Ground every recommendation in a file:line source. Each recommendation names its expected benefit, its cost and risk, and a priority.

---

<!-- ANCHOR:key-questions -->
## 3. KEY QUESTIONS (remaining)
- [x] Q1 Runner logic: where do loop.cjs and loop-contract.md fall short on the list, rotation and graph shapes, stop rules, state binding and the single-writer rule, and what small change fixes each gap?
- [x] Q2 Integration: where do the system-deep-loop hub and mode registry, skill advisor routing, the sk-create-goal Loop row lint, the system-spec-kit packet docs and the runtime mirrors (Claude, Codex, OpenCode, Pi, Devin, DSH, Vibe) disagree with the loop mode or with each other?
- [x] Q3 Automation: what does the AI do by hand in a /deep:loop run that loop.cjs or the command could do, and what would resume after interruption, fan-out of independent graph items across executors and unattended runs need?
- [x] Q4 UX: where do the /deep:loop command flow (loop.md, its YAML and presentation asset), setup prompts, status and close reporting, error and refusal messages, docs and playbook confuse or slow the operator?
- [x] Q5 Ranking: which recommendations across the four lenses give the most benefit for their cost and risk, and what priority does each get?

<!-- /ANCHOR:key-questions -->

---

## 4. NON-GOALS
- Building or editing any runner, command, skill or mirror file. This run only researches.
- The research and review modes, except where loop mode shares their runtime.
- The 010-integration-polish folder, which other workers are editing.

---

## 5. STOP CONDITIONS
- Stop policy is max-iterations: run all 5 iterations.
- Stop early only on an unavailable executor or three failed iterations in a row.

---

<!-- ANCHOR:answered-questions -->
## 6. ANSWERED QUESTIONS
- Q1 Runner logic: where do loop.cjs and loop-contract.md fall short on the list, rotation and graph shapes, stop rules, state binding and the single-writer rule, and what small change fixes each gap?
- Q2 Integration: where do the system-deep-loop hub and mode registry, skill advisor routing, the sk-create-goal Loop row lint, the system-spec-kit packet docs and the runtime mirrors (Claude, Codex, OpenCode, Pi, Devin, DSH, Vibe) disagree with the loop mode or with each other?
- Q3 Automation: what does the AI do by hand in a /deep:loop run that loop.cjs or the command could do, and what would resume after interruption, fan-out of independent graph items across executors and unattended runs need?
- Q4 UX: where do the /deep:loop command flow (loop.md, its YAML and presentation asset), setup prompts, status and close reporting, error and refusal messages, docs and playbook confuse or slow the operator?
- Q5 Ranking: which recommendations across the four lenses give the most benefit for their cost and risk, and what priority does each get?

<!-- /ANCHOR:answered-questions -->

---

<!-- MACHINE-OWNED: START -->
<!-- ANCHOR:what-worked -->
## 7. WHAT WORKED
- reading the whole runner once and then filtering every candidate through 007's decided tables kept the iteration from re-proposing rejected machinery. Most of the new gaps came from the write path (`record`), which 007 did not examine as closely as `next` and `status`. (iteration 1)
- comparing each surface against the runner's own parse, instead of against the docs, found I1, because the lint and the runner each look correct alone. (iteration 2)
- tracing each YAML step against the runner function it relies on found A1 and A2. Each surface is correct alone, and the gap only shows at the handoff between them. (iteration 3)
- mapping each display to the branch that should show it found U1, U4 and U8, because the displays were written per stop value while the YAML branches by exit code, and the gaps sit where those two cuts differ. Reading the playbook as evidence of behavior, not only as coverage, found U2. (iteration 4)
- ranking bundles by the files they touch exposed N1, because F1 and U1 both edit the record path's behavior from opposite sides, and only reading them together showed the conflict. (iteration 5)

<!-- /ANCHOR:what-worked -->

---

<!-- ANCHOR:what-failed -->
## 8. WHAT FAILED
- a scratch reproduction of F1 was not possible inside the write scope, so the highest-priority finding rests on a code trace. (iteration 1)
- the advisor's live scorer was not run, so I2 rests on corpus size and the class label, not a measured miss. (iteration 2)
- A1 has no executed reproduction, for the scope reason above. (iteration 3)
- the hook behavior behind U3 could not be observed inside the write scope. (iteration 4)
- the two P1 code traces still lack an executed reproduction, for the scope reason above. (iteration 5)

<!-- /ANCHOR:what-failed -->

---

<!-- ANCHOR:exhausted-approaches -->
## 9. EXHAUSTED APPROACHES (do not retry)
### `status` printing open items: already shipped by 009 [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/009-review-remediation/implementation-summary.md:67]. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: `status` printing open items: already shipped by 009 [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/009-review-remediation/implementation-summary.md:67].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: `status` printing open items: already shipped by 009 [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/009-review-remediation/implementation-summary.md:67].

### A `record` readiness guard to stop out-of-loop records. It would remove the only unblock path U1 relies on. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: A `record` readiness guard to stop out-of-loop records. It would remove the only unblock path U1 relies on.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A `record` readiness guard to stop out-of-loop records. It would remove the only unblock path U1 relies on.

### A missing display for `capped` or `no_progress` without open findings. Both stops require an unclean completed round, so P0 plus P1 is above zero whenever either fires [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:684-694]. The three result displays cover every stop other than `continue`. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: A missing display for `capped` or `no_progress` without open findings. Both stops require an unclean completed round, so P0 plus P1 is above zero whenever either fires [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:684-694]. The three result displays cover every stop other than `continue`.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A missing display for `capped` or `no_progress` without open findings. Both stops require an unclean completed round, so P0 plus P1 is above zero whenever either fires [SOURCE: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:684-694]. The three result displays cover every stop other than `continue`.

### A runner change for resume. The fold already resumes, so the gap is only in the command (A2). -- BLOCKED (iteration 3, 1 attempts)
- What was tried: A runner change for resume. The fold already resumes, so the gap is only in the command (A2).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A runner change for resume. The fold already resumes, so the gap is only in the command (A2).

### A scratch reproduction of A1 was not run, because writes outside the research packet are barred. A1 rests on the code trace at `loop.cjs:852-859` and on the missing test case. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: A scratch reproduction of A1 was not run, because writes outside the research packet are barred. A1 rests on the code trace at `loop.cjs:852-859` and on the missing test case.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: A scratch reproduction of A1 was not run, because writes outside the research packet are barred. A1 rests on the code trace at `loop.cjs:852-859` and on the missing test case.

### Having `loop.cjs` dispatch executors. The router forbids it [SOURCE: .skilled/commands/deep/loop.md:23], and A4 is limited to running the verify. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Having `loop.cjs` dispatch executors. The router forbids it [SOURCE: .skilled/commands/deep/loop.md:23], and A4 is limited to running the verify.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Having `loop.cjs` dispatch executors. The router forbids it [SOURCE: .skilled/commands/deep/loop.md:23], and A4 is limited to running the verify.

### Keeping F1 in its iteration 1 form. It blocks the U1 unblock path (N1). -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Keeping F1 in its iteration 1 form. It blocks the U1 unblock path (N1).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Keeping F1 in its iteration 1 form. It blocks the U1 unblock path (N1).

### Keeping iteration 4's blanket rejection of a readiness guard. The terminal-stop half of F1 never touches the unblock path (N1). -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Keeping iteration 4's blanket rejection of a readiness guard. The terminal-stop half of F1 never touches the unblock path (N1).
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Keeping iteration 4's blanket rejection of a readiness guard. The terminal-stop half of F1 never touches the unblock path (N1).

### Leaf manifest drift. The loop leaf is the contract alone [SOURCE: .skilled/skills/system-deep-loop/leaf-manifest.json:4-8], which matches the packet SKILL.md rule to load it on every invocation [SOURCE: .skilled/skills/system-deep-loop/deep-loop/SKILL.md:35]. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Leaf manifest drift. The loop leaf is the contract alone [SOURCE: .skilled/skills/system-deep-loop/leaf-manifest.json:4-8], which matches the packet SKILL.md rule to load it on every invocation [SOURCE: .skilled/skills/system-deep-loop/deep-loop/SKILL.md:35].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Leaf manifest drift. The loop leaf is the contract alone [SOURCE: .skilled/skills/system-deep-loop/leaf-manifest.json:4-8], which matches the packet SKILL.md rule to load it on every invocation [SOURCE: .skilled/skills/system-deep-loop/deep-loop/SKILL.md:35].

### Mirror drift for `/deep:loop`. All seven runtimes reach the canonical command. Claude symlinks the file [SOURCE: .claude/commands/deep/loop.md:1], OpenCode symlinks the whole `deep` directory, Codex, Pi, DSH and Vibe carry generated pointer prompts [SOURCE: .codex/prompts/deep-loop.md:1] [SOURCE: .pi/prompts/deep-loop.md:1] [SOURCE: .dsh/prompts/deep-loop.md:1] [SOURCE: .vibe/prompts/deep-loop.md:1], and Devin has no command tree and reaches skills through its `skills` symlink, the same as research and review. Loop has no agent, so no agent mirror is missing. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Mirror drift for `/deep:loop`. All seven runtimes reach the canonical command. Claude symlinks the file [SOURCE: .claude/commands/deep/loop.md:1], OpenCode symlinks the whole `deep` directory, Codex, Pi, DSH and Vibe carry generated pointer prompts [SOURCE: .codex/prompts/deep-loop.md:1] [SOURCE: .pi/prompts/deep-loop.md:1] [SOURCE: .dsh/prompts/deep-loop.md:1] [SOURCE: .vibe/prompts/deep-loop.md:1], and Devin has no command tree and reaches skills through its `skills` symlink, the same as research and review. Loop has no agent, so no agent mirror is missing.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Mirror drift for `/deep:loop`. All seven runtimes reach the canonical command. Claude symlinks the file [SOURCE: .claude/commands/deep/loop.md:1], OpenCode symlinks the whole `deep` directory, Codex, Pi, DSH and Vibe carry generated pointer prompts [SOURCE: .codex/prompts/deep-loop.md:1] [SOURCE: .pi/prompts/deep-loop.md:1] [SOURCE: .dsh/prompts/deep-loop.md:1] [SOURCE: .vibe/prompts/deep-loop.md:1], and Devin has no command tree and reaches skills through its `skills` symlink, the same as research and review. Loop has no agent, so no agent mirror is missing.

### Mirror parity for `/deep:loop` is settled. Do not re-check it unless a mirror generator changes. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Mirror parity for `/deep:loop` is settled. Do not re-check it unless a mirror generator changes.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Mirror parity for `/deep:loop` is settled. Do not re-check it unless a mirror generator changes.

### No executed reproduction of F1 or A1, because writes outside the research packet are barred. Both stay code-traced, and bundles 1 and 3 each start with a failing test. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: No executed reproduction of F1 or A1, because writes outside the research packet are barred. Both stay code-traced, and bundles 1 and 3 each start with a failing test.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: No executed reproduction of F1 or A1, because writes outside the research packet are barred. Both stay code-traced, and bundles 1 and 3 each start with a failing test.

### Rating any item P0. No finding corrupts state or approves an unapproved contract without an executor or driver first acting outside the workflow. -- BLOCKED (iteration 5, 1 attempts)
- What was tried: Rating any item P0. No finding corrupts state or approves an unapproved contract without an executor or driver first acting outside the workflow.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Rating any item P0. No finding corrupts state or approves an unapproved contract without an executor or driver first acting outside the workflow.

### Re-proposing `next --claim`, a lease or a retry. 007 holds them adopt-later with named triggers [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:98-100], and no crash or double dispatch has been observed. -- BLOCKED (iteration 3, 1 attempts)
- What was tried: Re-proposing `next --claim`, a lease or a retry. 007 holds them adopt-later with named triggers [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:98-100], and no crash or double dispatch has been observed.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Re-proposing `next --claim`, a lease or a retry. 007 holds them adopt-later with named triggers [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:98-100], and no crash or double dispatch has been observed.

### Re-recommending an optional cap for lists and graphs, a lock or lease, verify equality, or a sixth stop value: 007 decided each with evidence [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:111-125], and this iteration found no new fact that reopens them. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Re-recommending an optional cap for lists and graphs, a lock or lease, verify equality, or a sixth stop value: 007 decided each with evidence [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:111-125], and this iteration found no new fact that reopens them.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Re-recommending an optional cap for lists and graphs, a lock or lease, verify equality, or a sixth stop value: 007 decided each with evidence [SOURCE: specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md:111-125], and this iteration found no new fact that reopens them.

### Refusing a `failed` row recorded with exit 0: the YAML uses exactly that for a missing COUNTS line [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:62], so it is legitimate. -- BLOCKED (iteration 1, 1 attempts)
- What was tried: Refusing a `failed` row recorded with exit 0: the YAML uses exactly that for a missing COUNTS line [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:62], so it is legitimate.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Refusing a `failed` row recorded with exit 0: the YAML uses exactly that for a missing COUNTS line [SOURCE: .skilled/commands/deep/assets/deep-loop.yaml:62], so it is legitimate.

### Spec-kit doc drift. `folder-structure.md` names the Loop row, the frontmatter requirement and the single writer [SOURCE: .skilled/skills/system-spec-kit/references/structure/folder-structure.md:306-312], matching the contract [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:36]. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Spec-kit doc drift. `folder-structure.md` names the Loop row, the frontmatter requirement and the single writer [SOURCE: .skilled/skills/system-spec-kit/references/structure/folder-structure.md:306-312], matching the contract [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:36].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Spec-kit doc drift. `folder-structure.md` names the Loop row, the frontmatter requirement and the single writer [SOURCE: .skilled/skills/system-spec-kit/references/structure/folder-structure.md:306-312], matching the contract [SOURCE: .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md:36].

### The spec-gate hook was not run, so U3's double ask rests on the two documents, not on an observed session. -- BLOCKED (iteration 4, 1 attempts)
- What was tried: The spec-gate hook was not run, so U3's double ask rests on the two documents, not on an observed session.
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: The spec-gate hook was not run, so U3's double ask rests on the two documents, not on an observed session.

### Tool surface drift. The registry's loop tool surface matches the command's `allowed-tools`, Task included [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:85-90] [SOURCE: .skilled/commands/deep/loop.md:4]. -- BLOCKED (iteration 2, 1 attempts)
- What was tried: Tool surface drift. The registry's loop tool surface matches the command's `allowed-tools`, Task included [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:85-90] [SOURCE: .skilled/commands/deep/loop.md:4].
- Why blocked: Repeated iteration evidence ruled this direction out.
- Do NOT retry: Tool surface drift. The registry's loop tool surface matches the command's `allowed-tools`, Task included [SOURCE: .skilled/skills/system-deep-loop/mode-registry.json:85-90] [SOURCE: .skilled/commands/deep/loop.md:4].

<!-- /ANCHOR:exhausted-approaches -->

---

<!-- ANCHOR:ruled-out-directions -->
## 10. RULED OUT DIRECTIONS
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

<!-- /ANCHOR:ruled-out-directions -->

---

<!-- ANCHOR:divergence-frontier -->
## 10A. SATURATED DIRECTIONS AND DIVERGENCE FRONTIER
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Saturated: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

<!-- /ANCHOR:divergence-frontier -->

---

<!-- ANCHOR:carried-forward-open-questions -->
## 11A. CARRIED-FORWARD OPEN QUESTIONS
[None yet]

<!-- /ANCHOR:carried-forward-open-questions -->

---

<!-- ANCHOR:next-focus -->
## 11. NEXT FOCUS
[All tracked questions are resolved]

<!-- /ANCHOR:next-focus -->

---

<!-- MACHINE-OWNED: END -->
## 12. KNOWN CONTEXT
The continuity ladder for this packet holds only the fresh charter in spec.md, and the free-text ripgrep recipe on the topic is a clean no-hit (exit 1). The parent packet 008-dynamic-loop-mode carries ten earlier phases: 007-graph-teachings-research ranked adopt-now and adopt-later items, 008 built them and 009-review-remediation closed review findings. Do not re-recommend an item those phases already shipped; check the code first.

resource-map.md not present; skipping coverage gate

### Bounded Context Snapshot

Populate during initialization when the target is codebase-scoped. Keep this pointer-based and small:

- Source pointers: `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs`, `loop-patterns.cjs`, `references/loop-contract.md`, `SKILL.md`, `ROUTER.md`, `manual-testing-playbook/`; `.skilled/commands/deep/loop.md`, `assets/deep-loop.yaml`, `assets/deep-loop-presentation.txt`; `.skilled/skills/system-deep-loop/mode-registry.json`, `hub-router.json`, `SKILL.md`.
- Integration points: skill advisor scoring under `.skilled/skills/system-skilled-advisor/`, the sk-create-goal Loop row lint, system-spec-kit docs naming `loop.md` and `loop-state.jsonl`, runtime mirrors under `.claude/`, `.codex/`, `.opencode/`, `.pi/`, `.devin/`, `.dsh/`, `.vibe/`.
- Prior phase evidence: `specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/007-graph-teachings-research/research/research.md` and `009-review-remediation/implementation-summary.md`.
- Constraints: read-only research; every recommendation carries a file:line source.

Do not inline full source bodies. Do not dispatch the retired standalone context loop. Use `@context` for one-shot retrieval, and use this snapshot only to seed the research loop.

---

## 13. RESEARCH BOUNDARIES
- Max iterations: 5
- Convergence threshold: 0.05 (stop policy max-iterations, so telemetry only)
- Per-iteration budget: 24 tool calls, 10 minutes
- Progressive synthesis: true (default)
- research/research.md ownership: workflow-owned canonical synthesis output
- Lifecycle branches: `new`, `resume`, `restart`, `completed-continue` through `--extend=N` and `--extend-minutes=M` (live)
- Deferred lifecycle branch: `fork` (not runtime-wired)
- Machine-owned sections: reducer controls Sections 3, 6, 7-11A, including Section 10A pivot lineage
- Question injection surface: `{spec_folder}/research/inbox.jsonl`
- Question conflict owner: reducer registry; `question_conflict` events surface inbox/registry disagreements for operator decision
- Canonical pause sentinel: `research/.deep-research-pause`
- Capability matrix: `.skilled/skills/system-deep-loop/deep-research/assets/runtime-capabilities.json`
- Capability matrix doc: `.skilled/skills/system-deep-loop/deep-research/references/guides/capability-matrix.md`
- Capability resolver: `.skilled/skills/system-deep-loop/deep-research/scripts/runtime-capabilities.cjs`
- Current generation: 1
- Started: 2026-12-12T13:27:21Z
