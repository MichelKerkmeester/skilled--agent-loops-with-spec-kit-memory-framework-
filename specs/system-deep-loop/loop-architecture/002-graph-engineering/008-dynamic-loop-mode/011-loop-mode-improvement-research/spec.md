---
title: "Feature Specification: Phase 11: loop-mode-improvement-research"
description: "The /deep:loop dynamic loop mode works, but nobody has audited its runner, integration, automation and UX together. This phase runs a five-iteration deep research pass that returns cited, prioritized improvements."
trigger_phrases:
  - "loop mode improvement research"
  - "phase 11 loop mode improvement research"
  - "deep loop improvement recommendations"
importance_tier: "normal"
contextType: "research"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Phase 11: loop-mode-improvement-research

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/673-dynamic-loop-mode` |
| **Parent Spec** | ../spec.md |
| **Phase** | 11 of 11 |
| **Predecessor** | 010-integration-polish |
| **Successor** | None |
| **Handoff Criteria** | `research/research.md` holds a ranked list of recommendations, each with a file and line source, a benefit, a cost and risk, and a priority |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is **Phase 11** of the dynamic loop mode packet. It is research only and changes no file outside this folder, apart from the one phase row in the parent `spec.md`.

**Scope Boundary**: read and cite the `/deep:loop` runner, contract, command and the surfaces that integrate it. Write findings under `research/` only.

**Dependencies**:
- The `/deep:research` workflow at `.skilled/commands/deep/assets/deep-research.yaml`, run in `:auto`
- The `cli-claude-code` executor running `claude-opus-5-5` at medium effort

**Deliverables**:
- `research/research.md`, the synthesis with the ranked recommendations
- The iteration files, deltas and state log under `research/`
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Phases 001 to 010 built, trialled, reviewed and polished `/deep:loop`, but each phase looked at one slice. No pass has yet weighed the runner logic, its integration with the hub, advisor, goals, spec kit and runtime mirrors, the work the AI still does by hand, and the operator UX side by side.

### Purpose
Return a prioritized, cited list of improvements to `/deep:loop` that a later build phase can pick from without re-reading the code.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ wc -l .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md .skilled/commands/deep/loop.md
     966 .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs
     159 .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md
      74 .skilled/commands/deep/loop.md
    1199 total
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Investigate the runner logic: `loop.cjs` and `loop-contract.md`, the list, rotation and graph shapes, stop rules, state binding and the single-writer rule
- Investigate integration: the system-deep-loop hub and mode registry, skill advisor routing, the sk-create-goal Loop row lint, system-spec-kit packet docs and the runtime mirrors for Claude, Codex, OpenCode, Pi, Devin, DSH and Vibe
- Investigate automation: hand steps the runner or command could take over, resume after interruption, fan-out of independent graph items across executors, unattended runs
- Investigate UX: the `/deep:loop` command flow and assets, setup prompts, status and close reporting, error and refusal messages, docs and playbook
- Rank every recommendation with a file:line source, an expected benefit, a cost and risk, and a priority

### Out of Scope
- Changing any runner, command, skill or mirror file - this phase only researches; a later phase builds
- The `010-integration-polish` folder - other workers are editing it

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `research/` (this folder) | Create | Deep research state, iterations and `research.md` |
| `../spec.md` | Modify | One phase row for this phase |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | Five iterations run on `cli-claude-code` with `claude-opus-5-5` | `research/deep-research-state.jsonl` holds five iteration records whose executor is `cli-claude-code` |
| REQ-002 | Every recommendation is sourced and weighed | Each entry in `research/research.md` names a path and line, a benefit, a cost and risk, and a priority |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-003 | All four lenses are covered | `research/research.md` has recommendations for runner logic, integration, automation and UX |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `research/research.md` exists and lists the ranked recommendations.
- **SC-002**: `validate.sh --strict` on this folder prints `RESULT: PASSED`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The `claude` CLI with bypass permissions | No iterations run | The workflow halts on an unavailable executor instead of switching to native |
| Risk | Workers cite lines that do not exist | Med | The synthesis spot-checks citations against the files |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS

- None blocking. The research questions live in `research/deep-research-strategy.md`.
- Research topic: how to improve the new /deep:loop dynamic loop mode: its runner logic (.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs and references/loop-contract.md, the list, rotation and graph shapes, stop rules, state binding, single-writer rule), its integration with the rest of the system (system-deep-loop hub and mode registry, skill advisor routing, sk-create-goal loop row lint, system-spec-kit packet docs, the runtime mirrors for claude, codex, opencode, pi, devin, dsh and vibe), automation (what the ai does by hand today that the runner or command could do, resume after interruption, fan-out of independent graph items across executors, unattended runs), and ux (the /deep:loop command flow in .skilled/commands/deep/loop.md and its assets, setup prompts, status and close reporting, error and refusal messages, docs and playbook). ground every recommendation in a file:line source. each recommendation names its expected benefit, its cost and risk, and a priority.

### Research Context
Deep research for this topic is complete, and `research/research.md` is the canonical final synthesis.

<!-- BEGIN GENERATED: deep-research/spec-findings -->
Findings synced from `research/research.md`, which remains the source of truth.

- Five iterations ran on `cli-claude-code` with `claude-opus-5-5` at medium effort and answered all five questions. No item is P0.
- P1, build in order, each opening with a failing test: pin the approved contract with `rebind` and add a resume path (A1, A2, U2, A3); split the blocked display so a failed item gets the right repair and bound the `:auto` check retry (U1, U5); refuse `record` on terminal stops and refuse `verified` only for an item neither ready nor failed (F1, narrowed).
- P2: one Loop row parse shared by the runner and the goal lint (I1), a per-item progress line (U4), one folder question (U3), two contract sentences (F2, F3) and a larger advisor routing corpus (I2).
- Already sound: the seven runtime mirrors, the spec-kit loop docs, the registry tool surface and the leaf manifest.
<!-- END GENERATED: deep-research/spec-findings -->
<!-- /ANCHOR:questions -->

---
