---
title: "Tasks: Spec-gate ask reduction"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "spec gate ask reduction tasks"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Spec-gate ask reduction

<!-- SPECKIT_LEVEL: 3 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

`C` is `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs`. `T` is `.skilled/skills/system-spec-kit/runtime/tests/hooks/`. `SUITE` is `env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node --experimental-test-module-mocks --test $T/spec-gate-*.test.mjs .skilled/hooks/spec-gate/tests/dsh-spec-gate.test.mjs`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Record the hook-suite baseline pass and fail counts (`scratch/baseline.txt`). Verify: `tail -5 scratch/baseline.txt` shows the `# pass` and `# fail` lines from `$SUITE`. [EVIDENCE: scratch/baseline.txt, node suites 178/0, OpenCode+Vibe+menu 31/0, vitest 160/0]
- [x] T002 Record each enforce adapter's tool-input field shape and its `runEnforceGate` call site (`scratch/adapter-inputs.md`). Verify: the file lists eight adapters, each with a file:line. [EVIDENCE: scratch/adapter-inputs.md lists eight adapters with file:line]
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T003 [P] Rewrite the Gate 3 section, the Self-Check line and Violation Recovery so the model asks only on a spec-gate notice or a denied write, with the no-hook fallback (`AGENTS.md`). Verify: `rg -n 'BEFORE using ANY tool' AGENTS.md` no longer frames Gate 3 as self-evaluated, and `rg -c 'gate-3-classifier.ts|classifyPrompt|AI_SESSION_CHILD=1' AGENTS.md` prints at least 3. [EVIDENCE: AGENTS.md Gate 3 section rewritten, `agents-md-check.cjs` STATUS=OK findings=0 after `agents-md-manifest.cjs --write`]
- [x] T004 [P] Align ALWAYS 4, NEVER 7 and When to Use with hook-owned asking (`.skilled/skills/system-spec-kit/SKILL.md`). Verify: `rg -n 'spec-gate hook' .skilled/skills/system-spec-kit/SKILL.md` prints the updated rules. [EVIDENCE: SKILL.md ALWAYS 4 and NEVER 7 now name the spec-gate hook]
- [x] T005 Add linked-worktree detection plus binding read, write and validation, and resolve an opened gate from a valid binding (`$C`). Verify: the binding cases in `$T/spec-gate-core.test.mjs` pass. [EVIDENCE: spec-gate-core.mjs `isLinkedWorktree` line 830, binding tests pass, suite 183/0]
- [x] T006 Add single-packet candidate detection with a 1,500 ms git budget, the announcement notice and the detected binding source (`$C`). Verify: the detection cases for 0, 1 and 2 candidates pass. [EVIDENCE: `detectCandidatePacket` and `boundNotice` in spec-gate-core.mjs, suite 191/0 rerun by orchestrator]
- [x] T007 Let a path or skip answer rebind a gate satisfied by a detected or worktree binding, and overwrite the worktree binding on a path (`$C`). Verify: the rebind cases pass. [EVIDENCE: rebind tests for worktree and detected sources pass in suite 191/0]
- [x] T008 Add edit sizing from raw tool input and the one-file trivial-skip branch with `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` and a `trivial-skip` log row (`$C`). Verify: the trivial cases for within limit, 11th line, second file, new file and limit 0 pass. [EVIDENCE: `measureEditLines` and the trivial-skip branch in spec-gate-core.mjs, trivial cases pass in suite 199/0]
- [x] T009 Pass the raw tool input to `runEnforceGate` in every enforce adapter (Claude, Codex, Cursor, Devin, DSH, Pi, OpenCode, Vibe). Verify: `rg -n 'toolInput' ` over the eight adapter files prints one call site each. [EVIDENCE: eight adapters pass `toolInput`; OpenCode+Vibe+menu 31/0, Pi and path-parity vitest 160/0]
- [x] T010 Add the core test cases for binding, detection, rebind and trivial skip (`$T/spec-gate-core.test.mjs`). Verify: `$SUITE` passes with more tests than the baseline. [EVIDENCE: suite grew from 178 to 199 passing, 0 failing; the Codex apply_patch deny fixture now carries 12 changed lines so it stays above the trivial limit]
- [x] T011 Document the worktree binding, detection, the announcement and the trivial switch (`.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md`). Verify: `rg -n 'worktree-binding|SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES' ` over the README prints both. [EVIDENCE: README "Asking less" subsection and `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` row, `validate_document.py --type readme` 0 issues]
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Rerun the whole hook suite from the final state (`scratch/final-suite.txt`). Verify: `$SUITE` exits 0 and the pass count is the baseline plus the new cases. [EVIDENCE: scratch/final-suite.txt, 208/0, exit 0, after the review-round fixes]
- [x] T013 Run the AGENTS.md doctor check (`AGENTS.md`). Verify: `/doctor:agents-md` check reports no failed contract. [EVIDENCE: `agents-md-check.cjs` STATUS=OK rows=12 findings=0]
- [x] T014 Dispatch a read-only review of every changed file to cli-pi `openai/gpt-6-luna` xhigh, not a native Claude agent, and fix any P0 or P1 (`review`). Verify: the verdict is APPROVED or COMMENTED. [EVIDENCE: six Luna xhigh rounds, scratch/review*-last.txt; every P1 introduced by this change fixed with a regression test that fails on the old code; the round-five Windows-separator P1 rejected as pre-existing because `isPathWithin` and the exempt-path checks compare against `/` at HEAD; recorded in implementation-summary.md limitation 8]
- [x] T015 Validate the packet (`spec.md`). Verify: `validate.sh <packet> --strict` prints `RESULT: PASSED`. [EVIDENCE: validate.sh --strict, Errors: 0 Warnings: 0, RESULT: PASSED, 2026-12-12]
<!-- /ANCHOR:phase-3 -->


---

## Phase 4: Deep-Review Remediation

A three-iteration deep review of the merged change returned FAIL with one P1 and seven P2 findings (`review/review-report.md` section 3). These tasks fix every one in worktree 680.

- [x] T016 An edit that replaces every occurrence is never trivial, and patch headers are found by position (`$C`). Verify: `measureEditLines` returns null for `replace_all` and `replaceAll`, an apply_patch `--- x` line counts, and a counted git hunk counts changed lines that look like headers. [EVIDENCE: Luna brief `scratch/brief-7-edit-sizing.md` 211/0; the orchestrator replaced the adjacent-pair header rule with hunk-count consumption and added `a counted hunk counts changed lines that look like file headers`, which fails on the adjacent-pair rule (0 pass, 1 fail) and passes now]
- [x] T017 Detection runs only in a linked worktree, the worktree binding file is not exempt for tool writes, and a packet whose `spec.md` changed at or after the gate opened never auto-binds (`$C`, spec-gate README). Verify: the four new core tests pass. [EVIDENCE: Luna brief `scratch/brief-8-detection-limits.md` 215/0; the OpenCode and Pi detected-packet tests moved into linked worktrees with a backdated `spec.md`]
- [x] T018 Make absolute home paths in scratch/ and review/ files relative. Verify: `rg -n '/Users/[a-z]' scratch review` prints nothing. [EVIDENCE: rg prints nothing; the review report and iteration 2 still quote the pattern `/Users/...` when describing the finding, which is not a path]
- [x] T019 Document `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` in ENV-REFERENCE.md, environment-variables.md and the hooks README. Verify: `rg -l SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` lists all three. [EVIDENCE: all three list it]
- [x] T020 Update the enforce playbook for the three allow paths, add a trivial-skip step and refresh the suite counts. Verify: replaying steps 3 to 7 matches every expected signal. [EVIDENCE: replay shows the step 6 deny and the step 7 `trivial-skip` log line; steps 1 and 2 now expect 13 and 146]
- [x] T021 Shorten the AGENTS.md Gate 3 section to 14 lines and 2,570 bytes or fewer, and add acceptance rows for SC-001 to SC-003. Verify: the section measures within both limits and `agents-md-check.cjs` passes. [EVIDENCE: 14 lines, 2,484 bytes; manifest rewritten; STATUS=OK rows=12 findings=0; AC-009 to AC-011 added]
- [x] T022 Rerun every suite from the final state (`scratch/final-suite.txt`). Verify: all three groups exit 0. [EVIDENCE: node 215/0, menu+Vibe+OpenCode 33/0, Pi+path-parity vitest 166/0]

---

## Phase 5: Re-Ask On New Work

The Gate 3 rewrite told the model never to ask on a quiet turn, and the hook is quiet once a session is bound, so new work started mid-session stayed on the first packet. These tasks restore the re-ask in worktree 681.

- [x] T023 Let a full spec path rebind any satisfied or skipped session, and tell the question to ask again only for work outside the bound folder (`$C`). Verify: `new work rebinds a typed or skipped session only on a full spec path` passes. [EVIDENCE: passes in node suites 216/0; fails on the previous core, 0 pass 1 fail]
- [x] T024 Restore the re-ask on new work in AGENTS.md Gate 3 and in system-spec-kit SKILL.md ALWAYS 4 and NEVER 7. Verify: the section stays within 14 lines and under 2,570 bytes and `agents-md-check.cjs` passes. [EVIDENCE: 14 lines, 2,568 bytes; manifest rewritten; STATUS=OK rows=12 findings=0; validate_document 0 issues on SKILL.md]
- [x] T025 Document the wider rebind and the shared-binding rule in the spec-gate README. Verify: `validate_document.py --type readme` passes. [EVIDENCE: 0 issues]
- [x] T026 Run concurrent sessions in one linked worktree through the real Claude hooks (`scratch/new-work-concurrency.txt`). Verify: the moving session rebinds, the other keeps its packet, a new session inherits the latest. [EVIDENCE: A on 002-second, B on 001-first, shared binding 002-second, C announced to 002-second]
- [x] T027 Rerun every suite (`scratch/final-suite.txt`). Verify: all exit 0. [EVIDENCE: node 216/0, menu+Vibe+OpenCode 33/0, vitest 166/0]

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Every acceptance-criteria row is `Met`, and `scratch/final-suite.txt` holds the passing run [EVIDENCE: every row Met; final-suite.txt node 216/0, menu+Vibe+OpenCode 33/0, vitest 166/0]
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Decisions**: See `decision-record.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |

A blocked task is marked `[B]` with its failing command in `scratch/blocked.md`.
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md [EVIDENCE: spec.md REQ-001 to REQ-008]
- [x] CHK-002 [P0] Technical approach defined in plan.md [EVIDENCE: plan.md sections 3 and 4]
- [x] CHK-003 [P1] Dependencies identified and available [EVIDENCE: plan.md section 6, worktree 678 provisioned]
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check` passes on every changed `.mjs` and `.js` file [EVIDENCE: all 10 changed .mjs/.js files print ok]
- [x] CHK-011 [P0] No comment in changed code names a packet, task, ADR or spec path [EVIDENCE: grep of added comment lines for ADR-/REQ-/CHK-/AC-/T0nn/specs/ ids finds none]
- [x] CHK-012 [P1] Every new branch fails open to today's result on error [EVIDENCE: binding, detection and sizing wrap in try/catch returning null or the existing notice; tests `isLinkedWorktree fails open`, `missing tool input keeps the existing notice`, budget probe]
- [x] CHK-013 [P1] Adapters only forward input, with sizing logic kept in the core [EVIDENCE: every adapter passes raw `toolInput`; DSH, Pi and OpenCode also deliver the core's bound notice; `measureEditLines` and all sizing live in spec-gate-core.mjs]
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met [EVIDENCE: acceptance-criteria.md every row Met; validate AC_CLOSURE closeable]
- [x] CHK-021 [P0] `$SUITE` passes from the final state [EVIDENCE: scratch/final-suite.txt 216/0; OpenCode+Vibe+menu 33/0; Pi and path-parity vitest 166/0]
- [x] CHK-022 [P1] Edge cases tested: zero and two candidates, primary checkout, deleted bound packet, limit 0 [EVIDENCE: spec-gate-core.test.mjs cases for zero and two changed packets, primary checkout, deleted and out-of-spec bindings, trivial line limit zero]
- [x] CHK-023 [P1] Error scenarios validated: git missing or failing falls back to the question [EVIDENCE: tests `a non-Git project keeps the spec-folder question` and `isLinkedWorktree fails open`; scratch/budget-probe.txt slow-git run returns the question]
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:fix-completeness -->
## FIX ADDENDUM: FIX COMPLETENESS

- [x] CHK-FIX-001 [P0] The behavior change is classed `cross-consumer`, because the core request shape gains a field every enforce adapter fills [EVIDENCE: plan.md affected surfaces; eight adapters changed]
- [x] CHK-FIX-002 [P0] Same-class producer inventory: every `runEnforceGate` caller is listed in `scratch/adapter-inputs.md` [EVIDENCE: scratch/adapter-inputs.md lists the eight adapters]
- [x] CHK-FIX-003 [P0] Consumer inventory: classify adapters and the classifier are confirmed unchanged [EVIDENCE: `git diff --name-only` lists no classify, prebind or gate-3-classifier file]
- [x] CHK-FIX-004 [P0] Path tests cover a binding outside `specs/`, a deleted packet and a symlinked path [EVIDENCE: tests for deleted and out-of-spec bindings, a symlinked specs root, a spec marker linked outside the spec roots, and an outside marker symlink during detection]
- [x] CHK-FIX-005 [P1] The matrix axes in plan.md are each covered by at least one test row [EVIDENCE: checkout kind (linked and primary tests), gate state (undelivered detection, delivered, satisfied binding), candidate count (0, 1, 2), edit size (within, over, new file)]
- [x] CHK-FIX-006 [P1] Tests restore `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` and other env they set [EVIDENCE: the limit is passed through the request `env` object; no added test line writes process.env]
- [x] CHK-FIX-007 [P1] Evidence is pinned to the fix commit SHA [EVIDENCE: the single packet commit carries `Spec: hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction`; find its SHA with `git log -E --grep='^Spec: hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction'`]
<!-- /ANCHOR:fix-completeness -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets in changed files [EVIDENCE: diff adds no token, key or credential; fixtures use example.invalid]
- [x] CHK-031 [P0] A binding or candidate path is validated through `acceptPriorAnswerBinding` before it satisfies the gate [EVIDENCE: readValidatedWorktreeBinding and the detection branch call acceptPriorAnswerBinding and packetAndSpecWithinSpecRoot]
- [x] CHK-032 [P1] Git commands run with `execFileSync` and fixed arguments, never a shell string [EVIDENCE: all three git call sites use execFileSync('git', gitCommandArgs([...]))]
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec, plan and tasks name the same four behaviors [EVIDENCE: REQ-001 to REQ-004, plan section 3, T005 to T009]
- [x] CHK-041 [P1] Code comments state the durable WHY of each new branch [EVIDENCE: comments on binding liveness, marker symlinks, spec-root containment, diff-table cap and order-aware counting]
- [x] CHK-042 [P2] Spec-gate README updated [EVIDENCE: README `Asking less` subsection and the env table row]
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in scratch/ only [EVIDENCE: `.sk-code-route-task.tmp` removed from the worktree root; probe repos removed from TMPDIR]
- [x] CHK-051 [P1] scratch/ holds the baseline, adapter inventory, final suite output, budget probe, npm-test summary, and the dispatch briefs and review outputs kept as review evidence (operator decision 2026-12-12) [EVIDENCE: `git status --porcelain -uall scratch`]
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 14 | 14/14 |
| P1 Items | 21 | 21/21 |
| P2 Items | 2 | 2/2 |

**Verification Date**: 2026-12-12
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:arch-verify -->
## L3+: Architecture Verification

- [x] CHK-100 [P0] Architecture decisions documented in `decision-record.md` [EVIDENCE: decision-record.md ADR-001 to ADR-004]
- [x] CHK-101 [P1] All ADRs have status Accepted [EVIDENCE: decision-record.md metadata tables]
- [x] CHK-102 [P1] Implementation follows each ADR, checked by the review in T014 [EVIDENCE: review rounds checked against spec.md and the ADRs; no ADR deviation reported]
- [x] CHK-103 [P2] Migration path: none needed, since the binding file is new and gitignored [EVIDENCE: worktree-binding.json lives under .skilled/skills/.state/, which is gitignored]
<!-- /ANCHOR:arch-verify -->

---

<!-- ANCHOR:perf-verify -->
## L3+: Performance Verification

- [x] CHK-110 [P1] Detection respects the 1,500 ms git budget (NFR-P01), checked by a test with a slow git stub or by timing the detection call [EVIDENCE: scratch/budget-probe.txt, a 3 s git stub cuts detection's call at 1,000 ms and falls back to the question]
<!-- /ANCHOR:perf-verify -->

---

<!-- ANCHOR:deploy-ready -->
## L3+: Deployment Readiness

- [x] CHK-120 [P0] Rollback procedure documented in plan.md section 7, and `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES=0` verified by test [EVIDENCE: plan.md section 7; test `trivial line limit zero disables the skip`]
- [x] CHK-121 [P1] Built `dist` outputs for any changed TypeScript are rebuilt, or no TypeScript source changed [EVIDENCE: the one changed .ts file, the Pi adapter, is covered by tsconfig.pi.json with noEmit, so it has no dist]
<!-- /ANCHOR:deploy-ready -->

---

<!-- ANCHOR:compliance-verify -->
## L3+: Compliance Verification

- [x] CHK-130 [P1] Security review completed as part of T014 [EVIDENCE: adversarial lane plus later rounds; symlink escapes and execFileSync usage checked and fixed]
- [x] CHK-131 [P1] No new dependency added [EVIDENCE: no package.json or lockfile in the diff]
<!-- /ANCHOR:compliance-verify -->

---

<!-- ANCHOR:docs-verify -->
## L3+: Documentation Verification

- [x] CHK-140 [P1] All spec documents synchronized at close [EVIDENCE: tasks, acceptance criteria and implementation summary carry the 216/33/166 counts, the six review rounds, the deep review and the new-work fix]
- [x] CHK-141 [P1] The operator's private `~/.claude/CLAUDE.md` difference is named in implementation-summary.md as an operator follow-up [EVIDENCE: implementation-summary.md known limitation 1; the operator approved the copy and it was synced 2026-12-12]
<!-- /ANCHOR:docs-verify -->

---

<!-- ANCHOR:sign-off -->
## L3+: Sign-Off

| Approver | Role | Status | Date |
|----------|------|--------|------|
| Operator | Merges the worktree branch | [ ] Approved | |
<!-- /ANCHOR:sign-off -->
