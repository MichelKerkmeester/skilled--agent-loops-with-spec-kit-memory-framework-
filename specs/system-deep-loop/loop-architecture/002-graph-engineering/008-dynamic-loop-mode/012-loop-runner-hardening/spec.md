---
title: "Feature Specification: Loop Runner Hardening"
description: "The live review found that verified loop records can trust self-reported exits and ignore readiness or writer state. The Vibe harness can expose the grader and stall on its update dialog. The command flow also lacks a true resume path and gives the advisor ask policy too little meaning."
trigger_phrases:
  - "loop runner hardening"
  - "verified record enforcement"
  - "deep loop resume path"
  - "deep loop scenario validation"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Loop Runner Hardening

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | In Progress |
| **Created** | 2026-12-12 |
| **Branch** | worktrees/673-dynamic-loop-mode |
| **Parent Spec** | ../spec.md |
| **Phase** | 12 of 12 |
| **Predecessor** | 011-loop-mode-improvement-research |
| **Successor** | None |
| **Handoff Criteria** | All six work packages meet their acceptance criteria, strict validation passes and all 14 conversation scenarios have three recorded runs |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:phase-context -->
## Phase Context

This is phase 12 of the dynamic loop mode phase parent.

**Scope Boundary**: Implement the seven selected live-review recommendations and the matching P1 research items through the six work packages below. The status and TMPDIR corrections from the P2 findings are included because the approved work packages call for them.

**Dependencies**:
- Phase 011 research is complete and its section 9 identifies A1, U1, F1 and U5.
- Vibe is available with the deepseek-flash model and max thinking for the repeated live scenarios.

**Deliverables**:
- Runner-enforced verification, contract binding and recording guards.
- Corrected Vibe setup and command flow with scenario evidence.
- A clarified advisor brief and a stronger scenario package.
- Three live Vibe results for each of the 14 conversation scenarios.
<!-- /ANCHOR:phase-context -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The live review found that a verified record can contain a caller-supplied success code and can bypass item readiness or another open writer. The scenario runner copies its grader into the scratch project and Vibe can stop at an update dialog during restart. The command and advisor flows also mis-handle unreadable situations, resume and ask semantics, while several scenario checks accept unchanged or self-produced evidence.

### Purpose
Make the loop runner observe verification itself, make approval and resume behavior explicit, and make live scenario results independent and repeatable.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

N/A: this packet describes planned changes. The implementation and live scenario runs have not started. The operator-provided review and the phase 011 synthesis record the current failures.
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Run each declared verify command from the project root and store the observed exit code with a bounded output tail.
- Pin the approved contract and enforce readiness, writer and terminal-stop guards when recording.
- Report findings for graph and list loops and define the meaning of fixed findings.
- Isolate conversation scratch copies, handle the Vibe release dialog and place TMPDIR inside the scratch project.
- Clarify missing-input, resume, contract-refusal and item-failure behavior across the command and advisor brief.
- Repair the requested scenario checks and record three live Vibe runs for each conversation scenario.

### Out of Scope
- Review recommendations 8 through 11 except the TMPDIR, findings and repeat-run work explicitly adopted here.
- Other research P2 proposals such as moving the Loop parser or adding new rotation shapes.
- Changes to deep research or deep review behavior outside the selected deep-loop command and its scenarios.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Modify | Run verification, pin approval and enforce record guards and status counts |
| .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md | Modify | Define verified records and fixed finding counts |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs | Modify | Prove runner verification, contract binding and record guards |
| .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs | Create | Check that every mutating scenario verify fails on its untouched seed |
| .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs | Modify | Handle the Vibe update dialog, scratch exclusions and TMPDIR |
| .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs | Modify | Cover Vibe restart and scratch environment behavior |
| .skilled/commands/deep/loop.md | Modify | Treat unreadable situation references as missing input |
| .skilled/commands/deep/assets/deep-loop.yaml | Modify | Pin approval, resume from matching state and cap auto checks |
| .skilled/commands/deep/assets/deep-loop-presentation.txt | Modify | Separate contract refusal from item failure |
| .skilled/skills/system-skilled-advisor/runtime/lib/skill-advisor-brief.ts | Modify | Explain that ask means offer and wait without starting |
| .skilled/skills/system-skilled-advisor/runtime/tests/command-brief-golden.vitest.ts | Modify | Assert the rendered ask policy |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md | Modify | Define the shared untouched-seed check and the repeated-run report |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-missing-situation-conversation.md | Modify | Match the valid missing-situation question |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md | Modify | Require a true resume when state digests match |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/advisor-loop-offer-conversation.md | Modify | Check that the offer is made and no draft is written |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/state-binding/changed-draft-refusal.md | Create | Preserve changed-draft refusal as a separate negative case |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/feature-recursive-improvement-graph-conversation.md | Modify | Align generation output fields and keep its verify read-only |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/prompt-self-improvement-graph-conversation.md | Modify | Require a score strictly above the baseline |
| .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/*.md | Modify | Require mutating item verifies to fail on the untouched seed |
| .skilled/skills/system-deep-loop/benchmark/reports/<run-label>/ | Create | Store the live results and evidence written by record-playbook-run.cjs |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | loop.cjs record --run executes the declared verify from the project root with a finite 120-second timeout, stores the observed exit code and a bounded output tail, and never records verified when the command fails or times out. |
| REQ-002 | The runner pins the approved contract after approval or check. It refuses every record at done, capped or no_progress and refuses writes while another writer is open. It refuses a verified record when the item is neither ready nor the item whose latest row is failed or repaired, preserving the failed-item recovery path. |
| REQ-003 | loop.cjs status aggregates findings across graph and list loops. loop-contract.md defines fixed as the count of distinct findings demonstrably resolved, not score points or work units. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-004 | The Vibe adapter continues with the current version at its release dialog and sets TMPDIR inside the scratch project. |
| REQ-005 | The command treats unreadable situation references as missing. When goal.md, loop.md and loop-state.jsonl exist and the goal and loop digests match, it resumes with next. It distinguishes contract refusal from item failure and stops a failing :auto contract check after three attempts. |
| REQ-006 | The advisor brief says ask means offer and wait without starting. Scenario checks hide the grader, require real improvement and reject verifies that pass on the untouched seed. |
| REQ-007 | All 14 conversation scenarios run live on Vibe with deepseek-flash and max thinking three times each. record-playbook-run.cjs stores each scenario's k/3 result with its evidence. |

> Acceptance criteria for these requirements live in acceptance-criteria.md,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: A verified state row contains the exit code observed by the runner and a bounded output tail. A failed or timed out verify never creates a verified row.
- **SC-002**: The command resumes existing matching state with next and presents contract refusal separately from item failure.
- **SC-003**: The scenario package hides its grader and records three live results for each of the 14 conversation scenarios.

<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Vibe with deepseek-flash and max thinking | Live validation cannot produce comparable evidence when the model or runtime is unavailable | Record a named blocker and do not claim the live validation gate passed |
| Dependency | Node test suite, advisor Vitest and runtime mirror checks | A missing tool can block verification of its package | Keep each command in its work package and report the unavailable check |
| Risk | Verify commands can be slow or can write evidence | A hang or partial output could be mistaken for success | Run with the stated timeout from the project root and persist the real result |
| Risk | Model responses vary between runs | One passing scenario can hide a flaky prompt or check | Run every conversation scenario three times and report k/3 with evidence |

<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: Each verify subprocess stops after 120 seconds.
- **NFR-P02**: The runner stores a bounded output tail rather than the complete verify output.

### Security
- **NFR-S01**: A caller-supplied exit code cannot establish that an item is verified.
- **NFR-S02**: Every conversation scratch setup excludes manual-testing-playbook and benchmark/reports content from the subject copy.

### Reliability
- **NFR-R01**: A timed out or nonzero verify remains distinguishable from a successful verify in state and output.
- **NFR-R02**: Each live scenario has three recorded outcomes and one k/3 summary with evidence.

<!-- /ANCHOR:nfr -->

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: A situation that names only resources the agent cannot read is missing. The command asks for readable input and writes no draft.
- Maximum input: A verify runs for at most 120 seconds and its stored output is limited to the configured tail.
- Failure path: A failed verify reports Item failed. A stale digest, terminal stop or active writer reports Contract refused and writes no verified row.

<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 10/25 | Runner, command, advisor, harness and scenario surfaces each have focused verification |
| Risk | 8/25 | State transitions, subprocesses and repeated live model runs need explicit evidence |
| Research | 5/20 | The live review and research synthesis were read before authoring |
| **Total** | **23/70** | Level 2, consistent with the level helper result of 46/100 |

<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None. The verify timeout is set to 120 seconds for this phase.

<!-- /ANCHOR:questions -->

## RELATED DOCUMENTS

- Parent packet: ../spec.md
- Research synthesis: ../011-loop-mode-improvement-research/research/research.md section 9
- Live review: the operator-provided live-results review with P1-1 to P1-6, the P2 findings and recommendations 1 to 7
