---
title: "Acceptance Criteria: Loop Runner Hardening"
description: "The criteria that decide whether the loop runner hardening phase may close."
trigger_phrases:
  - "loop runner hardening acceptance criteria"
  - "verified record acceptance"
  - "deep loop scenario closure"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/012-loop-runner-hardening"
    last_updated_at: "2026-12-12T17:46:00Z"
    last_updated_by: "vibe-worker"
    recent_action: "Set AC-001 to AC-005 met and left AC-006 and AC-007 open"
    next_safe_action: "Write the shared pristine test and run the live scenarios"
    blockers: []
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
    completion_pct: 70
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Loop Runner Hardening

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/012-loop-runner-hardening
**Level:** 2
**Status:** In Progress
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. AC-ID is stable once written. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given an eligible item and matching approval digest, when record --run executes its declared verify from the project root, then the state row stores the observed exit code and bounded output tail and only exit zero can produce verified. | node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs covers success, failure, timeout and project-root cwd. Evidence: 93 tests pass with 0 fail, including project-root cwd, a nonzero exit, a timeout, a legacy self-report and a caller-supplied exit. Citations: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:859 and .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:1133. | Met | - |
| AC-002 | REQ-002 and REQ-003 | Given a done, capped or no_progress stop, an open writer or a verified record for an item that is neither ready nor latest failed or repaired, when record is called, then the write is refused. Given the failed-item recovery path, when that item is repaired and its verify passes, then the verified row is accepted and status returns to continue. Given graph and list loops, when status runs, then findings are summed and fixed counts distinct resolved findings. | node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs covers each refusal, failed-then-verified recovery, stop=continue and status totals. Evidence: the refusal, recovery, rebind-pin and findings-summing tests pass in the 93/93 run. Citations: .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs:929 and .skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs:1259. | Met | - |
| AC-003 | REQ-004 | Given a Vibe release dialog and a conversation scratch setup, when the runner starts or restarts, then it continues with the current version, excludes manual-testing-playbook and benchmark/reports from every scratch copy and keeps TMPDIR inside the scratch project. | node --test .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs covers the dialog, exclusions and TMPDIR. Evidence: the suite prints 31 PASS group checks plus its verdict, including "restart answers startup screen", "scratch temp folder" and "scratch hides the grader". Citations: .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs:79 and .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs:961. | Met | - |
| AC-004 | REQ-005 | Given an unreadable situation, the command treats it as missing. Given goal.md, loop.md and loop-state.jsonl with matching digests, the command resumes with next. A refusal says Contract refused, an item verify failure says Item failed and :auto stops after three failed contract checks. | node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs and node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check both pass. The scenario package validator reports no violations. Evidence: drift prints OK commands=2, mirrors print PASS 274 across 10 trees and the validator prints violations=0 warnings=0. The VWP3 lane replayed resume, refusal and the three-attempt cap. Citations: .skilled/commands/deep/loop.md:14 and .skilled/commands/deep/assets/deep-loop-presentation.txt:97. | Met | - |
| AC-005 | REQ-006 | Given the advisor recommends /deep:loop with ask, when the brief renders, then it says to offer the command and wait for selection without starting it. | npm --prefix .skilled/skills/system-skilled-advisor/runtime test -- tests/command-brief-golden.vitest.ts passes with the ask-policy assertion. Evidence: 33 of 33 tests pass, including the rendered-brief block, single-copy guard and silence for start, a withheld mode and a child session. Citations: .skilled/skills/system-skilled-advisor/runtime/lib/skill-advisor-brief.ts:141 and .skilled/skills/system-skilled-advisor/runtime/lib/render.ts:123. | Met | - |
| AC-006 | REQ-006 | Given an untouched scratch seed, when each mutating item verify runs before any writer, then every verify fails. The missing-situation, recursive-improvement, resume, changed-draft, prompt-improvement and advisor scenarios enforce their stated outcomes. | node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs and validate-playbook-package.cjs pass. Evidence: the validator prints PASS with violations=0, and the VW54 and VW55 lanes replayed each scenario's pristine turn green plus a broken case red, but the shared pristine test does not exist. | Unmet | - |
| AC-007 | REQ-007 | Given the 14 conversation scenarios, when each runs three times live on Vibe with deepseek-flash and max thinking, then record-playbook-run.cjs stores three evidence outcomes and one k/3 count for every scenario. | The Vibe run evidence and recorder output cover all 14 scenarios with three runs each and a k/3 result per row. Evidence: none. No live run is recorded, the recorder has no k/3 field and the conversation set is 15 files after DLM-023. | Unmet | - |

### Status values

| Value | Meaning |
|-------|---------|
| Met | Verified. The Verification cell names evidence that was actually observed. |
| Unmet | Not yet satisfied. Blocks closure. |
| Waived | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| Superseded | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write - when the row is Met or Unmet. Write an ADR id when the row is Waived
or Superseded, naming a decision record that exists in decision-record.md.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT

**Closeable:** No

AC-001 to AC-005 are met. AC-006 is unmet because the shared untouched-seed test is not written, and AC-007 is unmet because no conversation scenario has a live run. The shared playbook preflight and the k/3 reporting contract from WP5 are also open.
<!-- /ANCHOR:closure -->
