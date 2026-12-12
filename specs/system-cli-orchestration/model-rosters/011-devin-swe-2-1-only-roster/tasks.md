---
title: "Tasks: Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "devin swe 2 1 only roster tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max

<!-- SPECKIT_LEVEL: 2 -->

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

`D` is `.skilled/skills/system-cli-orchestration/cli-devin`. `R` is `.skilled/skills/system-deep-loop/runtime`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the live SWE-2.1 roster (`devin models list`). Verify: the `swe-2-1` id count prints 18, and `aliases: swe` sits under SWE-2, not SWE-2.1.
- [x] T002 Capture the runner baseline at HEAD (`R/tests/unit`). Verify: the four Devin-facing test files print 494 passed, 0 failed.
- [x] T003 Probe the new default live (`devin -p --model swe-2-1-max`). Verify: it prints `READY` and exits 0.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Replace the Devin allowlist and default (`R/lib/deep-loop/executor-config.ts`, `R/scripts/fanout-run.cjs`). Verify: `git diff` touches only the Devin block and two example comments, and `node --check` exits 0.
- [x] T005 Repoint the Devin fixtures (`R/tests/unit/fanout-run.vitest.ts`, `fanout-merge.vitest.ts`, `executor-adapter-capabilities.vitest.ts`, `R/tests/stress/cli-adapter/fixtures/adapter-fixture.ts`). Verify: `rg "swe-2-max|'glm-5-2'"` over them prints only the rejection list.
- [x] T006 Rewrite the roster docs (`D/SKILL.md`, `D/references/providers-and-models.md`, `D/references/cli-reference.md`). Verify: each names `swe-2-1-max` as default and lists no other family as dispatchable.
- [x] T007 Swap the example models (`D/references/*.md`, `D/assets/prompt-templates.md`, `D/manual-testing-playbook/**`, `D/README.md`, `D/ROUTER.md`). Verify: `rg -c "adaptive|glm|deepseek|luna|swe-2-max"` leaves only the out-of-scope notes and a codex example.
- [x] T008 Swap the hub routing vocabulary (`system-cli-orchestration/{ROUTER.md,graph-metadata.json,hub-router.json,description.json}`). Verify: `rg "swe-2 dispatch|swe-1.7 dispatch|grok 4.5 devin"` prints nothing, then `init-skill-graph.sh` completes.
- [x] T009 Repoint the other Devin callers (`system-skilled-advisor/runtime/scripts/routing-accuracy/run-command-behaviour.mjs`, `sk-doc/sk-create-repo-rule/scripts/rule-experiment.py`). Verify: both name `swe-2-1-max` and `python3 -m py_compile` exits 0.
- [x] T010 Remove the Hy4 family (`cli-opencode/references/providers-and-models.md`). Verify: `rg -i hy4` over cli-opencode and cli-pi exits 1.
- [x] T011 Add the release notes (`D/changelog/v1.5.0.0.md`, `cli-opencode/changelog/v2.0.5.0.md`). Verify: each `version:` matches its `SKILL.md`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T012 Rerun the runner suites (`R/tests/unit`). Verify: the six Devin-facing test files print 0 failed. Observed: 545 passed, 2 skipped, 0 failed; the four baseline files still hold 494 tests.
- [x] T013 Run the hub router parity test (`system-skilled-advisor/runtime/tests/parity/router-signature-parity.vitest.ts`). Verify: 2 passed.
- [x] T014 Validate this packet (`validate.sh --strict`). Verify: it prints `RESULT: PASSED`. Observed: `RESULT: PASSED (errors=0 warnings=0)` after `repair-derived.cjs --apply`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed: the live `swe-2-1-max` probe printed `READY`
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
- **Acceptance**: See `acceptance-criteria.md`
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
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md
- [x] CHK-002 [P0] Technical approach defined in plan.md
- [x] CHK-003 [P1] Dependencies identified and available: `devin --version` printed 3000.17.16
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `node --check scripts/fanout-run.cjs` exits 0
- [x] CHK-011 [P0] `npm run typecheck` in `R` exits 0. `typecheck:tests` reports 217 errors, none on a changed line
- [x] CHK-012 [P1] A removed id throws `not in the enforced allowlist` before a request
- [x] CHK-013 [P1] Code comments state the durable reason and carry no packet id
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met
- [x] CHK-021 [P0] Manual testing complete: live probe exit 0
- [x] CHK-022 [P1] Edge cases tested: default, full allowlist, rejection list
- [x] CHK-023 [P1] Error scenarios validated: rejection test passes
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No hardcoded secrets: the diff adds model ids only
- [x] CHK-031 [P0] Input validation implemented: the allowlist rejects unknown ids
- [x] CHK-032 [P1] Auth/authz: N/A, Devin's OAuth flow is untouched
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized
- [x] CHK-041 [P1] Code comments adequate
- [x] CHK-042 [P2] README updated: cli-devin README names SWE-2.1
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files in the session scratchpad only, none in the repository
- [x] CHK-051 [P1] scratch/ holds no task output
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 9 | 9/9 |
| P1 Items | 11 | 11/11 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-12
<!-- /ANCHOR:summary -->

---
