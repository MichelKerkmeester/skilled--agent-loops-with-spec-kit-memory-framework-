---
title: "Feature Specification: Spec-gate ask reduction"
description: "AI sessions ask the Gate 3 spec-folder question far more often than the hook does, because AGENTS.md tells the model to run the gate itself before every tool call. This packet makes the hook the only asker, remembers an answer per linked worktree, auto-binds a detected packet with a one-line announcement and lets a one-file edit of 10 lines or fewer pass as a logged skip."
trigger_phrases:
  - "spec gate ask reduction"
  - "gate 3 asks too often"
  - "spec folder question noise gpt"
  - "worktree spec folder binding"
  - "trivial edit gate skip"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core + level2-verify + level3-arch | v2.4 -->
# Feature Specification: Spec-gate ask reduction

<!-- SPECKIT_LEVEL: 3 -->


---

## EXECUTIVE SUMMARY

Developers on the GPT provider, and to a lesser degree on Claude, are asked for a spec folder again and again, because the AGENTS.md prose tells the model to evaluate Gate 3 itself before any tool use while the spec-gate hook already asks once and remembers the answer. This packet moves the asking into the hook alone, carries an answer across sessions inside one linked worktree, auto-binds a packet the hook can detect and lets a tiny one-file edit pass as a logged skip. The proof is the spec-gate test suites plus new cases for each behavior, and an AGENTS.md Gate 3 section that tells the model to ask only when a hook notice or a denied write reaches it.

**Key Decisions**: the hook is the single asker (ADR-001), worktree binding applies to linked worktrees only (ADR-002), a single detected packet is auto-bound and announced rather than asked (ADR-003), a one-file edit of 10 lines or fewer is a logged skip (ADR-004).

**Critical Dependencies**: the eight runtime adapters must pass the raw tool input to the shared core, so the core can size an edit.

---
<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 3 |
| **Priority** | P1 |
| **Status** | Draft |
| **Created** | 2026-12-12 |
| **Branch** | `worktrees/678-spec-gate-ask-reduction` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement

The AGENTS.md Gate 3 section tells the model to pass every gate "BEFORE using ANY tool" and to re-evaluate on each user message, and it lists four options, five exception classes and a classifier contract. An instruction-literal model, GPT above all, reads that as a duty to ask on any turn that might write, even though the spec-gate hook already asks once at the first write and stores the answer. The hook's own log shows the gap: 2 Codex events in the whole log against 1,414 Claude advise events, so on Codex nearly every spec-folder question comes from the prose, not the hook.

### Purpose

A developer is asked for a spec folder at most once per task, and not at all when the packet is already known or the edit is trivial, while every non-trivial change still lands in a documented packet or a recorded skip.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior

```text
$ L=.skilled/skills/.state/spec-gate/spec-gate-warnings.log   # primary checkout, 2026-12-12
$ awk -F' \\| ' '{split($1,a," "); print a[3], $5}' $L | sort | uniq -c | sort -rn
1414 claude advise
 345 pi advise
 187 opencode would-deny
  11 claude would-deny
   4 pi would-deny
   2 codex advise
$ awk -F' \\| ' '{split($1,a," "); print a[3], $2}' $L | sort -u | awk '{print $1}' | uniq -c
 411 claude
   2 codex
  13 opencode
  13 pi
$ head -1 $L | cut -c1-24 ; tail -1 $L | cut -c1-24
2026-09-24T08:53:46.850Z
2026-12-12T07:10:19.714Z
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope

- Rewrite the AGENTS.md Gate 3 section, its Self-Check line and Violation Recovery so the model asks only when a spec-gate notice or a denied write reaches it, keeping the `gate-3-classifier.ts`, `classifyPrompt` and `AI_SESSION_CHILD=1` anchors the doctor manifest checks.
- Align the system-spec-kit `SKILL.md` rules that tell the model to ask A/B/C/D on every file modification with the hook-owned asking.
- Persist a bound spec folder per linked worktree in the gitignored spec-gate state directory, and treat a valid binding as a satisfied gate in later sessions of that worktree.
- Detect a single candidate packet from the branch's changed spec folders when the gate opens, auto-bind it, deliver a one-line announcement notice instead of the question and let a later path or skip answer rebind it.
- Let an edit to one existing file that changes 10 lines or fewer pass an open gate as a logged `trivial-skip`, with the limit set by `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` and the gate returning for any second file or new file.

### Out of Scope

- The Gate 3 classifier vocabulary in `gate-3-classifier.ts` - which prompts open the gate is unchanged, only who asks and when.
- The operator's private `~/.claude/CLAUDE.md` copy of the framework - it lives outside the repository, so the operator updates it by hand.
- Enforce mode defaults - `SYSTEM_SPEC_GATE_ENFORCE` keeps its current opt-in behavior.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `AGENTS.md` | Modify | Gate 3 section, Self-Check line and Violation Recovery defer asking to the hook |
| `.skilled/skills/system-spec-kit/SKILL.md` | Modify | ALWAYS 4, NEVER 7 and When to Use align with hook-owned asking |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` | Modify | Worktree binding, packet detection and auto-bind, trivial-skip sizing, rebind after auto-bind |
| `.skilled/skills/system-spec-kit/runtime/hooks/{claude,codex,cursor,devin,dsh,pi}/spec-gate-enforce.*` | Modify | Pass the raw tool input to `runEnforceGate` |
| `.opencode/plugins/system-spec-gate.js`, `.vibe/plugins/repo-guards/spec-gate.mjs` | Modify | Pass the raw tool input to `runEnforceGate` |
| `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` | Modify | Cases for binding, detection, rebind and trivial skip |
| `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` | Modify | Document the new behaviors and the switch |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The AGENTS.md Gate 3 section tells the model to ask the spec-folder question only when a spec-gate notice or a denied write reaches it, and to ask once before the first write only where no spec-gate hook is live. It still names `gate-3-classifier.ts`, `classifyPrompt` and `AI_SESSION_CHILD=1`, and `/doctor:agents-md` check passes. |
| REQ-002 | In a linked worktree, a session whose gate was satisfied with a spec folder writes a worktree binding, and a later session in the same worktree resolves an opened gate to satisfied from that binding, announcing the packet once with a `SPEC GATE: bound` notice instead of delivering the question. The primary checkout never writes or reads a binding. |
| REQ-003 | In a linked worktree, when the gate is open and undelivered and exactly one packet folder under a spec root (`specs/` or `.opencode/specs/`) changed on the branch or in the working tree, the first non-exempt mutation binds that packet, returns an announcement notice naming it instead of the question, and leaves the gate satisfied. Zero or several candidates keep today's question, and so does a candidate whose `spec.md` changed at or after the gate opened. |
| REQ-004 | An edit to one existing, non-exempt file whose changed lines total 10 or fewer passes an open gate as allow, writes a `trivial-skip` row to the warning log and does not record question delivery. A second distinct file, a new file or a cumulative total above the limit returns today's notice or deny. |
| REQ-005 | Every existing spec-gate suite passes unchanged in behavior apart from the cases this packet adds or deliberately updates. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-006 | After an auto-bind or a worktree binding, a user turn naming a different spec-folder path rebinds to it, and a skip answer records a skip, both in the session and, for a path, in the worktree binding. After a typed answer or a skip, only a full spec path rebinds, so an ordinary follow-up never moves a bound session. |
| REQ-009 | When new work starts mid-session outside the bound packet's scope, the model asks once more and routes the reply with the same A/B/C/D guidance, and the reply rebinds the session and, in a linked worktree, the shared binding. A quiet turn on the same work still never asks. |
| REQ-007 | `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` sets the trivial limit, `0` turns the trivial skip off, and the README documents it with the worktree binding and the detection behavior. |
| REQ-008 | The system-spec-kit `SKILL.md` no longer tells the model to ask A/B/C/D on every file modification, and points at the hook-owned asking instead. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `node --test` over `spec-gate-core.test.mjs` passes with new cases for binding, detection, rebind and trivial skip, and every adapter suite passes.
- **SC-002**: The AGENTS.md Gate 3 section is shorter than today's and contains no instruction to evaluate the gate before every tool call, verified by reading the section and by `/doctor:agents-md` check.
- **SC-003**: In a scripted scenario in a linked worktree, a second session after a bound first session reaches its first write with no question delivered.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Runtime adapters pass the raw tool input | Without it the core cannot size an edit, so the trivial skip never fires | The core treats a missing input as not trivial, so a missed adapter keeps today's behavior |
| Risk | A runtime whose hook is not live loses the model-side gate | A non-trivial change could go undocumented there | AGENTS.md keeps a one-line fallback to ask once before the first write where no hook is live |
| Risk | Detection binds the wrong packet | Work is recorded in an unrelated packet | Only a single candidate auto-binds, the announcement names it and any path answer rebinds |
<!-- /ANCHOR:risks -->

---


## 7. NON-FUNCTIONAL REQUIREMENTS

### Performance
- **NFR-P01**: Packet detection runs only while the gate is open and undelivered, and its git calls are capped at 1,500 ms in total, after which it falls back to the question.

### Security
- **NFR-S01**: The worktree binding is validated through the existing `acceptPriorAnswerBinding` path on every read, so a hand-edited binding outside a spec root (`specs/` or `.opencode/specs/`, the roots a typed answer already accepts) never satisfies the gate.

### Reliability
- **NFR-R01**: Every new code path fails open to today's behavior: an error in binding, detection or sizing returns the existing notice or allow, never a deny the old code would not have given.

---

## 8. EDGE CASES

- Empty input: a mutation with no tool input or no file path is not trivial and follows today's rules.
- Maximum input: a branch that touched many packets yields several candidates, so the question is asked as today.
- Failure path: a binding whose packet was deleted or deprecated fails validation, is ignored and the gate asks as today.

---

## 9. COMPLEXITY ASSESSMENT

| Dimension | Score | Triggers |
|-----------|-------|----------|
| Scope | 18/25 | Files: about 14, LOC: about 600, Systems: AGENTS.md, spec-gate core, eight adapters |
| Risk | 14/25 | Auth: N, API: Y (core request shape), Breaking: N |
| Research | 8/20 | Adapter tool-input shapes per runtime |
| Multi-Agent | 8/15 | Workstreams: 2 (docs, hook code) |
| Coordination | 8/15 | Dependencies: adapters depend on the core request field |
| **Total** | **56/100** | **Level 3** |

---

## 10. RISK MATRIX

| Risk ID | Description | Impact | Likelihood | Mitigation |
|---------|-------------|--------|------------|------------|
| R-001 | A hook that is not live leaves the model without a gate once the prose stops asking | H | L | Fallback line in AGENTS.md, `/doctor:setup` reports hook health |
| R-002 | Auto-bind picks a packet the operator did not intend | M | M | Single candidate only, announced by name, rebind by naming a path |
| R-003 | A series of trivial edits adds up to undocumented work | M | L | Only one file per session, cumulative line limit, every skip logged |
| R-004 | A stale worktree binding carries into unrelated work in a reused worktree | M | L | Linked worktrees only, validation on every read, a path answer overwrites it |

---

## 11. USER STORIES

### US-001: Ask once, from the hook (Priority: P0)

**As a** developer on the GPT provider, **I want** the spec-folder question to come only from the hook at my first write, **so that** I am not asked on every turn of a task.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

### US-002: Remember the packet for my worktree (Priority: P0)

**As a** developer working a numbered worktree across several sessions, **I want** the packet I chose once to hold for every later session there, **so that** a new session or a hop does not ask again.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

### US-003: Skip the question for a known packet or a tiny edit (Priority: P1)

**As a** developer, **I want** the gate to announce a packet it can detect and to let a tiny one-file fix pass with a log line, **so that** I answer only when there is a real choice to make.

**Acceptance criteria:** see `acceptance-criteria.md` (rows referencing this story).

---

<!-- ANCHOR:questions -->
## 12. OPEN QUESTIONS

- None. The operator settled the four design choices on 2026-12-12: autonomous mode, linked worktrees only, auto-bind and announce, 10 lines in one file.
<!-- /ANCHOR:questions -->

---

## RELATED DOCUMENTS

- **Implementation Plan**: See `plan.md`
- **Task Breakdown**: See `tasks.md`
- **Verification Checklist**: See `tasks.md`
- **Decision Record**: See `decision-record.md`
- **Related packet**: `specs/hooks-plugins-extensions/spec-gate/001-spec-gate-question-noise`

---
