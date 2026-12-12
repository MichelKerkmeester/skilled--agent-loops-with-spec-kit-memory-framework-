---
title: "Implementation Plan: Spec-gate ask reduction"
description: "Rewrite the AGENTS.md Gate 3 section so the hook is the only asker, then extend the shared spec-gate core with a per-worktree binding, single-packet auto-bind and a logged trivial skip, with the eight enforce adapters passing raw tool input."
trigger_phrases:
  - "spec gate ask reduction plan"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Spec-gate ask reduction

<!-- SPECKIT_LEVEL: 3 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js ESM (`.mjs`, `.js`), TypeScript for the Pi adapter, Markdown for AGENTS.md and SKILL.md |
| **Framework** | Skilled spec-gate policy core with eight runtime adapters |
| **Storage** | JSON files in the gitignored `.skilled/skills/.state/spec-gate/` directory |
| **Testing** | `node --test` suites under `.skilled/skills/system-spec-kit/runtime/tests/hooks/` |

### Overview

The documentation change lands first, because it removes the duplicate asker on its own. The core then gains three behaviors in `spec-gate-core.mjs`, each failing open to today's result, and each adapter forwards its raw tool input so the core can size an edit. New cases in `spec-gate-core.test.mjs` prove every behavior, and the whole hook suite reruns against a captured baseline.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node --experimental-test-module-mocks --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-*.test.mjs` exits 0 with the baseline pass count plus the new cases
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Shared policy core

### Key Components
- **`spec-gate-core.mjs`**: owns gate state, the worktree binding, candidate detection, edit sizing and the decision each adapter relays.
- **Enforce adapters**: forward `tool_input` unchanged to `runEnforceGate`, so sizing logic stays in one place.
- **AGENTS.md Gate 3 section**: tells the model when to ask, which is now only when the hook says so.

### Data Flow
A user turn reaches `classifyIntent`, which may open the gate or, finding a valid worktree binding, satisfy it. A write reaches `evaluateMutation` with the tool input. The core then checks, in order, satisfied or skipped state, the worktree binding, exempt paths, the trivial-skip limit and single-packet detection, and falls back to today's notice or deny.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `spec-gate-core.mjs` `classifyIntent` / `evaluateMutation` / `runEnforceGate` | Owns the gate decision | update | new core test cases |
| Enforce adapters (Claude, Codex, Cursor, Devin, DSH, Pi, OpenCode, Vibe) | Relay the decision | update: pass `toolInput` | adapter suites pass |
| Classify adapters | Relay classification | unchanged | adapter suites pass |
| `gate-3-classifier.ts` | Decides which prompts open the gate | not a consumer | no diff |
| `AGENTS.md` Gate 3 section | Model-facing contract | update | `/doctor:agents-md` check |
| `agents-md-manifest.json` | Checks Gate 3 anchors | unchanged | doctor check passes |

Required inventories:
- Consumers of `runEnforceGate`: `rg -n 'runEnforceGate' .skilled .opencode .vibe .pi .dsh --glob '!**/node_modules/**' --glob '!**/dist/**'`.
- Matrix axes: checkout kind (linked or primary) by gate state (open undelivered, open delivered, satisfied) by candidate count (0, 1, 2) by edit size (within or over the limit, existing or new file).
- Invariant: no new path denies or advises where today's code allowed, and a binding or candidate outside `specs/` never satisfies the gate.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Follow the ordered tasks in `tasks.md`. Setup captures the hook-suite baseline and the adapter input shapes. Implementation rewrites the Gate 3 prose, then adds the binding, detection and trivial skip to the core and the input pass-through to the adapters. Verification reruns every hook suite against the baseline, runs `/doctor:agents-md` check and validates the packet.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `classifyIntent`, `evaluateMutation`, edit sizing, candidate detection | `node --test` with temporary git repositories and worktrees |
| Integration | Each enforce adapter with a real payload shape | existing adapter suites |
| Manual | AGENTS.md Gate 3 wording | reading the section and the doctor check |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| `git` on PATH | External | Green | Detection and linked-worktree checks fail open to the question |
| cli-pi `openai/gpt-6-luna` xhigh (cli-codex hangs at launch here, so Q004 in decision-record.md moved the work) | External | Green | Implementation and review stop and wait for the operator, because the operator ruled out native Claude agents on 2026-12-12 |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: a session writes without any question where it should have been asked, or a hook suite regresses after merge.
- **Procedure**: `git revert` the packet's commits. For the trivial skip alone, set `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES=0`. Delete stray gitignored `worktree-binding.json` files.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup baseline | Verification |
| Verification | Implementation | Packet close |
<!-- /ANCHOR:phase-deps -->

---


---

<!-- ANCHOR:dependency-graph -->
## L3: DEPENDENCY GRAPH

```
┌─────────────┐     ┌──────────────┐     ┌─────────────┐
│  Baseline   │────►│  Core change │────►│   Verify    │
└─────────────┘     └──────┬───────┘     └─────────────┘
       │                   │
       │             ┌─────▼──────┐
       └────────────►│  Adapters  │
                     └────────────┘
   Docs (AGENTS.md, SKILL.md) run in parallel with the core change
```

### Dependency Matrix

| Component | Depends On | Produces | Blocks |
|-----------|------------|----------|--------|
| Baseline | None | Pass counts | Verify |
| Docs | None | Gate 3 prose | Verify |
| Core | Baseline | Binding, detection, sizing | Adapters, Verify |
| Adapters | Core request field | `toolInput` pass-through | Verify |
<!-- /ANCHOR:dependency-graph -->

---

<!-- ANCHOR:critical-path -->
## L3: CRITICAL PATH

1. **Core change with tests** - 90 minutes - CRITICAL
2. **Adapter pass-through** - 30 minutes - CRITICAL
3. **Full suite rerun and review** - 30 minutes - CRITICAL

**Total Critical Path**: about 150 minutes

**Parallel Opportunities**:
- The AGENTS.md and SKILL.md rewrite and the core change can run simultaneously
- The README update can run after the core change lands
<!-- /ANCHOR:critical-path -->

---

<!-- ANCHOR:milestones -->
## L3: MILESTONES

| Milestone | Description | Success Criteria | Target |
|-----------|-------------|------------------|--------|
| M1 | Prose defers to the hook | `/doctor:agents-md` check passes on the edited AGENTS.md | Implementation |
| M2 | Core behaviors land | new core cases pass | Implementation |
| M3 | Ready to close | every hook suite passes and `validate.sh --strict` prints `RESULT: PASSED` | Verification |
<!-- /ANCHOR:milestones -->

---

## L3: ARCHITECTURE DECISION RECORD

### ADR-001: The spec-gate hook is the only asker

**Status**: Accepted

**Context**: The model and the hook both decide whether to ask, and the model asks far more often.

**Decision**: The model asks only on a hook notice or a denied write, with a fallback where no hook is live. The full record, with ADR-002 to ADR-004, is in `decision-record.md`.

**Consequences**:
- One asker, so literal models stop asking every turn
- Asking depends on hook health, mitigated by the fallback line and `/doctor:setup`

**Alternatives Rejected**:
- Keeping model-side evaluation in shorter prose: two askers remain

---

## AI EXECUTION PROTOCOL

### Pre-Task Checklist

- Read the target file and the task's Verify clause before editing.
- Confirm the working directory is the worktree `/Users/michelkerkmeester/worktrees/public/678-spec-gate-ask-reduction`.
- Confirm the hook-suite baseline is recorded in `scratch/baseline.txt`.

### Execution Rules

| Rule | Detail |
|------|--------|
| Scope | Only the files in spec.md Files to Change |
| Fail open | Every new branch returns today's result on error |
| Comments | Durable WHY only, never packet, task or ADR ids |
| Tests | Each behavior gets a passing case before its task is marked done |

### Status Reporting Format

Report each task as `T### done|blocked: <one line>` with the command that verified it and its exit status.

### Blocked Task Protocol

Mark the task `[B]`, write the failing command and output in `scratch/blocked.md`, and stop that lane. After three failed fixes for one symptom, escalate to the operator with two or three options.
