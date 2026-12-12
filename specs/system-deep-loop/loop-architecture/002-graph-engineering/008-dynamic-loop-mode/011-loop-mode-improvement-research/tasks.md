---
title: "Tasks: Phase 11: loop-mode-improvement-research"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "loop mode improvement research tasks"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Phase 11: loop-mode-improvement-research

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation
<!-- FILL: Keep the prefix table and add the two shell variables this task list uses. GOOD: `R` is `scripts/rotate-logs.sh`. `A` is `logs/archive/`. WEAK: Variables are defined below. -->

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Create this phase folder (`011-loop-mode-improvement-research/`). Verify: `ls` lists `spec.md`. Evidence: `spec.md` exists.
- [x] T002 Write the research charter (`spec.md`). Verify: `rg -n YOUR_VALUE spec.md` returns no matches. Evidence: `spec.md` contains no `YOUR_VALUE` placeholder.
- [x] T003 Initialize the research packet (`research/deep-research-config.json`). Verify: the config names `cli-claude-code` and `maxIterations` 5. Evidence: `research/deep-research-config.json`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Run five iterations (`research/iterations/`). Verify: `ls research/iterations/iteration-*.md | wc -l` prints 5. Evidence: five iteration files and five records in `research/deep-research-state.jsonl`.
- [x] T005 Synthesize the findings (`research/research.md`). Verify: the file lists ranked recommendations with sources. Evidence: `research/research.md` §9.
- [x] T006 Write the findings back to `spec.md`. Verify: `rg -c 'BEGIN GENERATED: deep-research/spec-findings' spec.md` prints 1. Evidence: `spec.md` contains one generated findings fence.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T007 Confirm the executor from the state log (`research/deep-research-state.jsonl`). Verify: each `iteration_start` row names `cli-claude-code`. Evidence: all five `iteration_start` rows name `cli-claude-code`, `claude-opus-5-5` and medium effort.
- [x] T008 Spot-check cited lines (`research/research.md`). Verify: five cited path and line claims match the files. Evidence: `research/research.md` §9 and the cited source ranges re-read.
- [x] T009 Validate the folder. Verify: `validate.sh --strict` prints `RESULT: PASSED`. Evidence: strict validation printed `RESULT: PASSED` with zero errors and warnings.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`. Evidence: T001–T009 carry evidence notes in `tasks.md`.
- [x] No `[B]` blocked tasks remaining. Evidence: no blocked task rows in `tasks.md`.
- [x] `research/research.md` holds the ranked recommendations. Evidence: `research/research.md` §9.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
<!-- FILL: Name the spec and plan files. Add the decision record when the packet has one. GOOD: Specification: `spec.md`. Plan: `plan.md`. WEAK: See the other docs. -->

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



