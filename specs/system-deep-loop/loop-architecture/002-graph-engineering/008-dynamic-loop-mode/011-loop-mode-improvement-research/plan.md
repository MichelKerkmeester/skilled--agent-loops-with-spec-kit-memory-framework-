---
title: "Implementation Plan: Phase 11: loop-mode-improvement-research"
description: "Run /deep:research in :auto for five iterations on cli-claude-code with claude-opus-5-5 at medium effort, then synthesize a ranked, cited list of /deep:loop improvements."
trigger_phrases:
  - "loop mode improvement research plan"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Phase 11: loop-mode-improvement-research

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
<!-- FILL: Fill the stack row and write three sentences: what changes, where, and how you will prove it. GOOD: Change one bash script. Add one `--keep <n>` option. Prove it with an archive count. WEAK: This plan describes the implementation. -->

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Markdown research artifacts over a Node.js (CommonJS) runner |
| **Framework** | The /deep:research workflow (`deep-research.yaml`) |
| **Storage** | JSONL ledger and state log under `research/` |
| **Testing** | `verify-iteration.cjs` per iteration and `validate.sh --strict` at the end |

### Overview
The workflow dispatches one fresh `cli-claude-code` leaf per iteration, each covering a lens of the topic. The reducer folds each iteration into the registry and strategy. The synthesis ranks every recommendation by benefit, cost and risk, and priority.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
<!-- FILL: Turn each gate into a check a command can answer. Keep the boxes unticked until they pass. GOOD: `ls scripts/rotate-logs.sh` prints the path and `ls logs/archive | wc -l` prints 10 before the task starts. WEAK: The team agrees the plan is ready. -->

### Definition of Ready
- [x] Problem statement clear and scope documented. Evidence: `spec.md` §§2–3.
- [x] Success criteria measurable. Evidence: `spec.md` §5.
- [x] Dependencies identified. Evidence: `spec.md` §§3 and 6.

### Definition of Done
- [x] All acceptance criteria met. Evidence: `research/deep-research-state.jsonl`, `research/research.md` §9 and strict validation.
- [x] `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <this folder> --strict` prints `RESULT: PASSED`. Evidence: `validate.sh --strict` printed `RESULT: PASSED`.
- [x] Docs updated (spec/plan/tasks). Evidence: `spec.md`, `plan.md`, `tasks.md`, `implementation-summary.md`.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
<!-- FILL: Name the pattern in three words, then list the one component that changes. Name what fails today without each component you add, or drop it. GOOD: Single script branch. The component is `scripts/rotate-logs.sh`. WEAK: Standard architecture. -->

### Pattern
Other: an iterative research loop with externalized state

### Key Components
- **`dispatch-iteration.cjs`**: runs one `claude -p` iteration per loop pass
- **`reduce-state.cjs`**: folds each iteration into the registry, dashboard and strategy

### Data Flow
Prompt pack, then leaf iteration file and delta, then gateway state record, then reducer, then the next prompt. The synthesis reads every iteration file.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
<!-- FILL: Point to `tasks.md` and name the three phases in one line. GOOD: Setup reads `scripts/rotate-logs.sh` and counts the archives. Implementation adds `--keep` to `scripts/rotate-logs.sh`. Verification runs `scripts/rotate-logs.sh --keep 3` and counts 3. WEAK: See tasks. -->

Follow the ordered tasks in `tasks.md`. It owns the Setup, Implementation and Verification phase checkboxes and task state.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
<!-- FILL: Name the one command you will run and the output it must print. GOOD: `ls logs/archive | wc -l` prints 3 after `--keep 3` and 10 after a plain run. WEAK: Test it manually. -->

N/A — record any testing beyond the verification tasks in `tasks.md` here.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
<!-- FILL: List each tool the change needs, or write `None`. GOOD: `bash` and `awk`. No new package. WEAK: Usual dependencies. -->

N/A — record dependencies beyond the components named in the architecture here.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
<!-- FILL: Name the trigger and the one command that reverts the change. GOOD: Trigger: `--keep 3` removes an archive newer than the three kept. Revert the one commit. WEAK: Roll back if needed. -->

N/A — record rollback steps beyond reverting the scoped change here.
<!-- /ANCHOR:rollback -->

---

