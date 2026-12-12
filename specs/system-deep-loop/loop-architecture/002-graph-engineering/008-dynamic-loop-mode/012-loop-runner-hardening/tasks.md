---
title: "Tasks: Loop Runner Hardening"
description: "Ordered tasks for the six approved work packages. Every task names one file and a command or evidence result that proves the change."
trigger_phrases:
  - "loop runner hardening tasks"
  - "dynamic loop verification tasks"
  - "deep loop scenario tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Loop Runner Hardening

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| [x] | Completed |
| [ ] | Pending |
| [P] | Parallelizable |
| [B] | Blocked |

**Task Format**: T### [P?] Description (file path). Verify: command and expected result
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Confirm the selected runner recommendations in section 9 (.skilled research packet). Verify: rg -n '^## 9[.] Top Ten Recommendations' specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/011-loop-mode-improvement-research/research/research.md prints one line. Evidence: research/research.md:111 carries the heading.
- [x] T002 Confirm the spec carries the approved live-review findings and recommendations (spec.md). Verify: rg -n 'P1-1 to P1-6|P2 findings|recommendations 1 to 7' spec.md prints one matching line. Evidence: rg -c returns 2, the requirements note and the Related Documents line, so the content is present and the one-line count in this task is stale.
- [ ] T003 Confirm the conversation scenario set has 14 files (deep-loop/manual-testing-playbook/manual-testing-playbook.md). Verify: find .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops -maxdepth 1 -name '*-conversation.md' -type f | wc -l prints 14. Open: the count prints 15 after DLM-023 was added in WP5, so the 14-file expectation no longer holds.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

### WP1: Runner verification and record guards

- [x] T004 [P] Run the declared verify command on record from the project root and persist its result (deep-loop/scripts/loop.cjs). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs exits 0 with fail count 0. Evidence: node --test over both suites reports tests 93, pass 93, fail 0, and loop.test.cjs alone reports 81.
- [x] T005 Pin the approved contract, reject open writers and writes at done, capped or no_progress, and allow verified only for a ready item or the latest failed or repaired item (deep-loop/scripts/loop.cjs). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs exits 0 and proves failed then verified returns stop=continue. Evidence: the 93/93 run includes "a failed item stays recoverable through repaired until its verify passes", "record is refused at every terminal stop" and "rebind pins the approved contract so an edit before the first record is refused".
- [x] T006 Sum graph and list findings in status (deep-loop/scripts/loop.cjs). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs exits 0 with fail count 0. Evidence: "status sums findings for list and graph loops and counts only the latest row per item" passes in the 93/93 run.
- [x] T007 Define fixed as distinct findings demonstrably resolved (deep-loop/references/loop-contract.md). Verify: rg -n 'fixed|distinct findings' .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md prints the definition. Evidence: loop-contract.md:111 defines fixed as distinct findings a run demonstrably resolved and rules out scores, rubric points, work units, touched files and added tests.
- [x] T008 Add passing, failing, timeout, readiness, writer, failed-item recovery and done, capped and no_progress cases (deep-loop/scripts/tests/loop.test.cjs). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs exits 0 and the failed-then-verified case reports stop=continue. Evidence: the VWP1 lane reports 13 new tests and 17 rewritten for the --run path, and every listed case passes in the 93/93 run.

### WP2: Vibe restart and scratch setup

- [x] T009 [P] Continue with the current version at the Vibe release dialog, exclude manual-testing-playbook and benchmark/reports from every scratch copy and place TMPDIR inside the scratch project (.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs). Verify: node --test .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs exits 0 with fail count 0. Evidence: the suite prints 31 PASS group checks plus its verdict and exits 0, including "restart answers startup screen", "scratch temp folder" and "scratch hides the grader".
- [x] T010 Add fixture coverage for the release dialog, both scratch exclusions and TMPDIR containment (sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs). Verify: node --test .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs exits 0 with fail count 0. Evidence: the release-dialog fixture tests/fixtures/question-screens/vibe-release-dialog.txt and the three scratch groups pass in the same run.

### WP3: Command input, resume and failure display

- [x] T011 [P] Treat situations that name unreadable resources as missing input (.skilled/commands/deep/loop.md). Verify: rg -n 'cannot read|unreadable|missing situation' .skilled/commands/deep/loop.md prints the input rule. Evidence: loop.md:14 carries the rule.
- [x] T012 [P] Pin the approved digest, resume when goal.md, loop.md and loop-state.jsonl exist with matching digests, and cap a failing auto contract check at three attempts (.skilled/commands/deep/assets/deep-loop.yaml). Verify: node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs exits 0 with no drift findings. Evidence: the check prints "[CONTRACT DRIFT] OK commands=2" and exits 0. The VWP3 lane also replayed pin, resume, changed-contract refusal and the three-attempt cap in a throwaway packet.
- [x] T013 Split Contract refused from Item failed and document the matching recovery (commands/deep/assets/deep-loop-presentation.txt). Verify: rg -n 'Contract refused|Item failed' .skilled/commands/deep/assets/deep-loop-presentation.txt prints both labels. Evidence: deep-loop-presentation.txt:97 and :109 carry the two labels with separate recovery rows at :139 and :140.

### WP4: Advisor brief

- [x] T014 [P] State that ask offers the command and waits for selection without starting it (.skilled/skills/system-skilled-advisor/runtime/lib/skill-advisor-brief.ts). Verify: npm --prefix .skilled/skills/system-skilled-advisor/runtime test -- tests/command-brief-golden.vitest.ts exits 0 and the golden brief contains the ask policy. Evidence: the golden suite passes 33 of 33 and the ask heads expect the sentence. The VW56 lane also placed the same sentence on the rendered path in lib/render.ts.
- [x] T015 Assert the rendered ask policy in the advisor golden test (system-skilled-advisor/runtime/tests/command-brief-golden.vitest.ts). Verify: npm --prefix .skilled/skills/system-skilled-advisor/runtime test -- tests/command-brief-golden.vitest.ts exits 0. Evidence: 33 tests pass in one file, including silence for start, a withheld mode and a child session.

### WP5: Scenario checks

- [ ] T016 Define the shared untouched-seed preflight and k/3 reporting contract (deep-loop/manual-testing-playbook/manual-testing-playbook.md). Verify: node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook exits 0 with no violations. Open: the validator passes, but the playbook root carries no shared untouched-seed preflight and no k/3 reporting section, and no recorder accepts a k/3 count.
- [x] T017 Match the valid missing-situation question (deep-loop/manual-testing-playbook/command-flow/auto-missing-situation-conversation.md). Verify: node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook exits 0 with no violations. Evidence: the validator prints violations=0 warnings=0, and the check requires the "what should this loop finish?" question before any loop write.
- [x] T018 Align recursive-improvement output fields and keep the verify read-only (deep-loop/manual-testing-playbook/graph-loops/feature-recursive-improvement-graph-conversation.md). Verify: node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook exits 0 with no violations. Evidence: the validator passes, and the VW54 lane replayed DLM-017 with the gen-1-measure verify reading gen-1.txt and caught the old write-passing verify.
- [x] T019 Expect resume with next when goal.md, loop.md and loop-state.jsonl exist with matching digests (.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md). Verify: node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook exits 0 with no violations. Evidence: the validator passes, and the VW53 lane replayed DLM-012 as resumed=next stop=done items_done=2 rebind_rows=1.
- [x] T020 Move changed-draft refusal into a separate negative case (deep-loop/manual-testing-playbook/state-binding/changed-draft-refusal.md). Verify: node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook exits 0 with no violations. Evidence: the case landed as command-flow/changed-contract-refusal-conversation.md (DLM-023) rather than the state-binding path named here, the validator passes, and the VW53 lane replayed refused=changed-since-approved.
- [x] T021 Require a prompt-self-improvement score strictly above baseline (deep-loop/manual-testing-playbook/graph-loops/prompt-self-improvement-graph-conversation.md). Verify: node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook exits 0 with no violations. Evidence: the validator passes, and the VW55 lane replayed baseline 1, final 5 and strictly_above=yes.
- [x] T022 Check that the advisor scenario offers the subject a choice and drafts no loop (deep-loop/manual-testing-playbook/command-flow/advisor-loop-offer-conversation.md). Verify: node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook exits 0 with no violations. Evidence: the validator passes, and the VW53 lane replayed advisor_offer=/deep:loop with loop_rows=0 loop_md=0 state_rows=0.
- [ ] T023 Require every mutating verify to fail on its untouched seed (deep-loop/manual-testing-playbook/graph-loops/review-graph-conversation.md). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs exits 0 with fail count 0.
- [ ] T024 Require every mutating verify to fail on its untouched seed (deep-loop/manual-testing-playbook/graph-loops/research-graph-conversation.md). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs exits 0 with fail count 0.
- [ ] T025 Require every mutating verify to fail on its untouched seed (deep-loop/manual-testing-playbook/graph-loops/migration-diamond-graph-conversation.md). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs exits 0 with fail count 0.
- [ ] T026 Require every mutating verify to fail on its untouched seed (deep-loop/manual-testing-playbook/graph-loops/blocked-graph-conversation.md). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs exits 0 with fail count 0.
- [ ] T027 Require every mutating verify to fail on its untouched seed (deep-loop/manual-testing-playbook/graph-loops/feature-build-graph-conversation.md). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs exits 0 with fail count 0.
- [ ] T028 Require every mutating verify to fail on its untouched seed (deep-loop/manual-testing-playbook/graph-loops/feature-recursive-improvement-graph-conversation.md). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs exits 0 with fail count 0.
- [ ] T029 Require every mutating verify to fail on its untouched seed (deep-loop/manual-testing-playbook/graph-loops/doc-alignment-graph-conversation.md). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs exits 0 with fail count 0.
- [ ] T030 Require every mutating verify to fail on its untouched seed (deep-loop/manual-testing-playbook/graph-loops/skill-self-improvement-graph-conversation.md). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs exits 0 with fail count 0.
- [ ] T031 Require every mutating verify to fail on its untouched seed (deep-loop/manual-testing-playbook/graph-loops/prompt-self-improvement-graph-conversation.md). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs exits 0 with fail count 0.
- [ ] T032 Require every mutating verify to fail on its untouched seed (deep-loop/manual-testing-playbook/graph-loops/debug-graph-conversation.md). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs exits 0 with fail count 0.
- [ ] T033 Add the shared untouched-seed verification test (deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs exits 0 with fail count 0. Open: the file does not exist. The ten scenario files carry a `pristine-*-seed` turn, the VW54 and VW55 lanes replayed each one green plus a broken case red, but nothing verifies them automatically, so T023 to T033 stay open until this test lands.

<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T034 Run the deep-loop scripts test suite (deep-loop/scripts/tests/loop.test.cjs). Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/*.test.cjs exits 0 with fail count 0. Evidence: tests 93, pass 93, fail 0, skipped 0.
- [x] T035 Run the conversation runner tests (sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs). Verify: node --test .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs exits 0 with fail count 0. Evidence: 32 PASS lines, 31 group checks plus the suite verdict, exit 0.
- [x] T036 Run the command contract drift check (system-deep-loop/runtime/scripts/check-contract-drift.cjs). Verify: node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs exits 0 with no drift findings. Evidence: "[CONTRACT DRIFT] OK commands=2", exit 0.
- [x] T037 Run the runtime mirror check (system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs). Verify: node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check prints PASS. Evidence: "PASS: 274 mirrors across 10 trees are in sync", exit 0.
- [x] T038 Run the advisor brief golden test (system-skilled-advisor/runtime/tests/command-brief-golden.vitest.ts). Verify: npm --prefix .skilled/skills/system-skilled-advisor/runtime test -- tests/command-brief-golden.vitest.ts exits 0. Evidence: 1 file passed, 33 tests passed, exit 0.
- [x] T039 Validate the scenario package (deep-loop/manual-testing-playbook/manual-testing-playbook.md). Verify: node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook exits 0 with no violations. Evidence: "PASS package=system-deep-loop/deep-loop ... scenarios=23 ... violations=0 warnings=0", exit 0.
- [ ] T040 Run each of the 14 conversation scenarios three times on Vibe with deepseek-flash and max thinking, then record k/3 per scenario (system-deep-loop/benchmark/reports/<run-label>/). Verify: three evidence runs exist per scenario and record-playbook-run.cjs stores all 14 k/3 results. Open: no live Vibe run is recorded and the recorder has no k/3 field. The conversation set is 15 files after DLM-023.
- [x] T041 Run strict validation after implementation and live evidence (the phase packet). Verify: bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/012-loop-runner-hardening --strict prints RESULT: PASSED. Evidence: the packet prints RESULT: PASSED with Errors 0 and Warnings 0, and the recursive run over the parent prints 13 RESULT: PASSED lines. The live evidence part of this task stays open with T040, so this tick covers the implementation gates only.

<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [ ] All P0 and P1 tasks are complete with evidence. Open: T003, T016, T023 to T033 and T040 remain.
- [x] No [B] blocked tasks remain. Evidence: no task is marked [B].
- [x] Node, Vitest, contract drift, mirror and playbook checks pass. Evidence: T034 to T039 and the rows above.
- [ ] All 14 conversation scenarios have three recorded runs and a k/3 result. Open: no live run is recorded, and the set is 15 files after DLM-023.

<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See spec.md.
- **Plan**: See plan.md.
- **Closure criteria**: See acceptance-criteria.md.
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim complete until it passes |
| **[P1]** | Required | Must complete or receive user approval |
| **[P2]** | Optional | Can defer with a recorded reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements in spec.md have stable ids. Verify: rg -c '^[|] REQ-00[1-7] [|]' spec.md prints 7. Evidence: prints 7.
- [x] CHK-002 [P0] Plan names the six work packages and their order. Verify: rg -n 'WP1|WP2|WP3|WP4|WP5|WP6' plan.md prints the work-package sequence. Evidence: plan.md section 4 and the phase-dependency table name WP1 to WP6 in order.
- [x] CHK-003 [P1] Test tools and the Vibe requirement are identified. Verify: rg -n 'node:test|Vitest|Vibe|deepseek-flash' plan.md prints the dependency rows. Evidence: plan.md section 5 names the Node test runner, Vitest, the conversation runner and Vibe, and section 6 names deepseek-flash.
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] Runner JavaScript syntax is valid. Verify: node --check .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs exits 0. Evidence: exit 0.
- [x] CHK-011 [P0] Conversation runner syntax is valid. Verify: node --check .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs exits 0. Evidence: exit 0.
- [x] CHK-012 [P1] Timeout and error handling are tested. Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs exits 0. Evidence: the timeout and terminal-stop cases pass in the 93/93 run.
- [x] CHK-013 [P1] Runner and command surfaces follow existing contract patterns. Verify: node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs exits 0. Evidence: OK commands=2, exit 0.
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [ ] CHK-020 [P0] Every acceptance criterion has matching test evidence. Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/*.test.cjs exits 0. Open: AC-006 and AC-007 carry no matching evidence.
- [ ] CHK-021 [P0] All repeated live scenarios are recorded. Verify: record-playbook-run.cjs reports 14 scenarios with three evidence runs each. Open: no live scenario run is recorded.
- [x] CHK-022 [P1] Empty input, timeout and terminal-stop cases are covered. Verify: the runner test output reports pass count greater than zero and fail count 0. Evidence: pass 93, fail 0.
- [x] CHK-023 [P1] Failed verify and open-writer cases are covered. Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs exits 0. Evidence: the failed-verify, second-writer and readiness cases pass.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] Each reviewed finding maps to one scoped behavior. Verify: REQ-001 through REQ-007 cover the selected work packages. Evidence: REQ-001 to REQ-003 cover WP1, REQ-004 covers WP2, REQ-005 covers WP3, REQ-006 covers WP4 and WP5 and REQ-007 covers WP6.
- [x] CHK-FIX-002 [P0] Same-class verified-row producers are inventoried. Verify: rg -n 'loop.cjs record|--exit|--verify-cmd' .skilled/skills/system-deep-loop .skilled/commands/deep prints every caller. Evidence: 92 caller lines print, and the record contract refuses every path that supplies an exit code.
- [x] CHK-FIX-003 [P0] Consumers of record, rebind, findings and fixed are inventoried. Verify: rg -n 'record|rebind|findings|fixed' .skilled/skills/system-deep-loop/deep-loop .skilled/commands/deep prints the affected consumers. Evidence: 1136 consumer lines print across the runner, command flow and playbook.
- [x] CHK-FIX-004 [P0] Path, timeout and parser cases include adversarial inputs. Verify: runner tests cover unreadable paths, timeout, an open writer and terminal stops. Evidence: all four cases pass in the 93/93 run.
- [x] CHK-FIX-005 [P1] State, writer, stop and loop-shape axes are listed. Verify: plan.md Matrix axes lists all seven independent inputs. Evidence: plan.md lists all seven axes under Matrix axes.
- [x] CHK-FIX-006 [P1] The test suite checks scratch TMPDIR and hidden grader content. Verify: conversation runner tests assert both scratch properties. Evidence: "scratch temp folder" and "scratch hides the grader" pass.
- [ ] CHK-FIX-007 [P1] Validation evidence names the exact source files and recorded runs. Verify: the final reports link the source revision and each scenario evidence directory. Open: no live run exists to link.
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P1] Caller-supplied success codes cannot authorize verified rows. Verify: node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs exits 0. Evidence: "a caller-supplied exit code cannot make a failed verify verified" passes.
- [x] CHK-031 [P1] Verify subprocesses run inside the project root with a finite timeout. Verify: runner tests assert cwd and timeout behavior. Evidence: the project-root, timeout and signal cases pass.
- [x] CHK-032 [P2] Authentication is outside this scope. Verify: spec.md lists no authentication surface. Evidence: spec.md has no authentication requirement or surface.
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan, tasks and acceptance criteria describe the same six work packages. Verify: rg -n 'WP1|WP2|WP3|WP4|WP5|WP6' spec.md plan.md tasks.md acceptance-criteria.md prints each work package. Evidence: all four documents name WP1 to WP6.
- [x] CHK-041 [P1] No comments contain ephemeral task labels or packet paths. Verify: python3 .skilled/skills/sk-code/sk-code-quality/scripts/check-comment-hygiene.sh -- .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs exits 0. Evidence: exit 0 with no findings.
- [ ] CHK-042 [P2] The manual playbook documents the shared seed check. Verify: rg -n 'untouched seed|pristine' .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md prints the rule. Open: the root playbook names the untouched seed only inside two scenario descriptions, not as a shared rule.
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] All scratch temp files stay under the scratch project. Verify: the Vibe runner test confirms TMPDIR is a child of the scratch project. Evidence: "scratch temp folder" passes.
- [ ] CHK-051 [P1] No temporary evidence is left outside the report roots. Verify: every live run writes under its declared scratch or benchmark report path. Open: no live run exists to check.
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 10 | 8/10 |
| P1 Items | 14 | 12/14 |
| P2 Items | 2 | 1/2 |

**Verification Date**: 2026-12-12
<!-- /ANCHOR:summary -->
