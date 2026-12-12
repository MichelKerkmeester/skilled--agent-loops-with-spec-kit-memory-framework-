---
title: "Feature Specification: Dynamic loop mode for system-deep-loop"
description: "Phase parent for a system-deep-loop mode that sets up a loop on the spot from the situation (improve, refine, review, research, or a graph of work items) and nests inside a packet, a phase child or a goal, without the fixed machinery of the research and review modes."
trigger_phrases:
  - "dynamic loop mode"
  - "on the fly graph loop"
  - "deep loop dynamic mode"
  - "loop spec contract"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode"
    last_updated_at: "2026-12-10T00:00:00Z"
    last_updated_by: "claude-opus"
    recent_action: "Phase parent created with child 001-research"
    next_safe_action: "Run the research phase through /deep:research"
    blockers: []
    key_files:
      - "001-research/spec.md"
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: phase-parent-spec | v2.3 -->

<!-- SPECKIT_LEVEL: 2 -->

# Feature Specification: Dynamic loop mode for system-deep-loop

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-10 |
| **Branch** | `worktrees/673-dynamic-loop-mode` |
| **Parent Spec** | `../spec.md` |
| **Parent Packet** | system-deep-loop/loop-architecture/002-graph-engineering |
| **Predecessor** | `../007-expansive-depth-mode/spec.md` |
| **Successor** | None |
| **Handoff Criteria** | The research phase validates strict and its synthesis proposes the later phases |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
`system-deep-loop` offers two fixed loop modes, `research` and `review`, each with a large pre-defined workflow (`.skilled/commands/deep/assets/deep-research.yaml` alone runs to 2,322 lines). Work that needs a different loop shape, such as an area rotation of review and fix cycles or a dependency graph of build items verified by the orchestrator, is hand-rolled each time in a packet's own `cycles.md` or as child packets. The hand-rolled loops in the bots refinement work show the cost: fan-out runs refuse `--extend`, so follow-up rounds became child packets, and workers reported "complete" while defects remained.

### Purpose
Give operators one command that builds a bounded, verified loop on the spot from the situation and nests inside the spec-kit packet, phase child or goal that owns it.

> **Phase-parent note:** This spec.md is the ONLY authored document at the parent level. All detailed planning, task breakdowns, checklists, and decisions live in the child phase folders listed in the Phase Documentation Map below.
<!-- /ANCHOR:problem -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Research into which existing primitives a dynamic loop can compose, the smallest loop-spec contract, bounding, verification ownership, nesting, concurrency and wiring cost
- A loop-spec contract and a phase plan for design, build, wiring, docs and playbook, and live trials, decided from the research
- The later phases, once the operator approves them after the research

### Out of Scope
- Changing `/deep:research` or `/deep:review` behavior, since the research decides whether they ever become presets
- Building anything in the research phase

### Files to Change
Each child owns its file list. The research phase writes only inside `001-research/`.

| File Path | Change Type | Phase | Description |
|-----------|-------------|-------|-------------|
| `001-research/` | Create | research | Research state, synthesis and phase proposal |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:phase-map -->
## PHASE DOCUMENTATION MAP

> This spec uses phased decomposition. Each phase is an independently executable child spec folder. All implementation details (plan, tasks, checklist, decisions, continuity) live inside the phase children.

| Phase | Folder | Focus | Status |
|-------|--------|-------|--------|
| 1 | 001-research/ | Ten research questions through `/deep:research`, synthesis, loop-spec contract and later-phase proposal | Complete |
| 2 | 002-contract/ | Goal `Loop:` row, `loop.md` table, `loop.cjs check` and the widened goal lint | Complete |
| 3 | 003-runner/ | `loop.cjs` next, record and status: one writer per worktree, verified closure, packet binding, stop decisions | Complete |
| 4 | 004-wiring/ | Metadata mode registration, `deep-loop` packet docs, `/deep:loop` command and runtime mirrors | Complete |
| 5 | 005-docs-playbook/ | Feature catalog, manual testing playbook, README and changelog | Complete |
| 6 | 006-live-trials/ | Bots rotation, graph and list contracts checked, and two real loops run to a recorded stop | Complete |
| 7 | 007-graph-teachings-research/ | 20 DeepSeek iterations in two steered waves mine past graph-engineering research for simpler, more automatic and more reliable loop design, finalized by an Opus high synthesis | Complete |
| 8 | 008-teachings-build/ | DeepSeek workers build the adopt-now items from the 007 research, unattended, each verified against the deep-loop gates | Complete |
| 9 | 009-review-remediation/ | Close every finding three read-only checks raised against /deep:loop, so its runner, routing, mirrors and docs agree | Complete |
| 10 | 010-integration-polish/ | Finish /deep:loop integration: command presentation and input gate, changelogs, loop.md frontmatter and the spec kit docs | Complete |
| 11 | 011-loop-mode-improvement-research/ | Five-iteration deep research into the /deep:loop runner, integration, automation and UX, returning cited, prioritized improvements | Complete |
| 12 | 012-loop-runner-hardening/ | Enforce runner verification and contract guards, repair command resume and ask behavior, then validate isolated scenarios with three live runs per conversation | Pending |

### Phase Transition Rules

- Each phase MUST pass `validate.sh` independently before the next phase begins
- Parent spec tracks aggregate progress via this map
- Use `/speckit:resume [parent-folder]/[NNN-phase]/` to resume a specific phase
- Run `validate.sh --recursive` on parent to validate all phases as integrated unit

### Phase Handoff Criteria

| From | To | Criteria | Verification |
|------|-----|----------|--------------|
| 001-research | 002-contract | The predecessor's goal criteria are all met | `validate.sh --strict` on the predecessor prints `RESULT: PASSED` |
| 002-contract | 003-runner | The predecessor's goal criteria are all met | `validate.sh --strict` on the predecessor prints `RESULT: PASSED` |
| 003-runner | 004-wiring | The predecessor's goal criteria are all met | `validate.sh --strict` on the predecessor prints `RESULT: PASSED` |
| 004-wiring | 005-docs-playbook | The predecessor's goal criteria are all met | `validate.sh --strict` on the predecessor prints `RESULT: PASSED` |
| 005-docs-playbook | 006-live-trials | The predecessor's goal criteria are all met | `validate.sh --strict` on the predecessor prints `RESULT: PASSED` |
| 006-live-trials | 007-graph-teachings-research | The live trials record their stops, so the research can weigh real loop failures | `loop.cjs status` on each trial run prints a stop other than continue |
| 007-graph-teachings-research | 008-teachings-build | The Opus high final ranking marks each recommendation adopt-now, adopt-later or reject | `007-graph-teachings-research/implementation-summary.md` holds the final ranking |
| 008-teachings-build | 009-review-remediation | [Criteria TBD] | [Verification TBD] |
| 009-review-remediation | 010-integration-polish | [Criteria TBD] | [Verification TBD] |
| 010-integration-polish | 011-loop-mode-improvement-research | /deep:loop is integrated and its review findings are closed | `010-integration-polish/implementation-summary.md` |
| 011-loop-mode-improvement-research | 012-loop-runner-hardening | The research phase is strict-valid and its final synthesis supports the selected runner, command and scenario hardening | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/011-loop-mode-improvement-research --strict` prints `RESULT: PASSED` and `research/research.md` section 9 names A1, U1, F1 and U5 |
<!-- /ANCHOR:phase-map -->

---

<!-- ANCHOR:questions -->
## 4. OPEN QUESTIONS

- Should `/deep:research` and `/deep:review` eventually become presets of the dynamic mode, or stay separate? The research answers this.
- Which later phases does the operator approve after the research?
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Phase children**: See sub-folders `[0-9][0-9][0-9]-*/` for per-phase spec.md, plan.md, tasks.md
- **Parent Spec**: See `../spec.md`
- **Graph Metadata**: See `graph-metadata.json` for `derived.last_active_child_id` pointer
