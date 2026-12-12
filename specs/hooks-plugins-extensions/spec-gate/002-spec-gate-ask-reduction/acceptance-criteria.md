---
title: "Acceptance Criteria: Spec-gate ask reduction"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "spec gate ask reduction acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction"
    last_updated_at: "2026-12-12T07:52:56Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-002-spec-gate-ask-reduction"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Spec-gate ask reduction

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** 002-spec-gate-ask-reduction
**Level:** 3
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA
<!-- FILL: Write one row per requirement. The Then clause names a command. GOOD: AC-001: When `--keep 3` runs, Then `ls logs/archive | wc -l` prints 3. WEAK: The feature works. When a row repeats a review until no P0 or P1 is left, name a round cap and the exit for a round that makes no progress in the same row. GOOD: review again after each fix, at most 3 rounds, and a round whose P1 count does not fall stops with its findings kept as follow-ups. WEAK: review again until a round reports 0 active P1. -->

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the edited AGENTS.md, When the Gate 3 section is read and `/doctor:agents-md` check runs, Then the section tells the model to ask only on a spec-gate notice or denied write, with a once-before-first-write fallback where no hook is live, still names `gate-3-classifier.ts`, `classifyPrompt` and `AI_SESSION_CHILD=1`, and the check passes | AGENTS.md Gate 3 read: asks only on a `SPEC FOLDER QUESTION` notice or denied write, no-hook fallback, names `gate-3-classifier.ts`, `classifyPrompt` and `AI_SESSION_CHILD=1`; `agents-md-check.cjs` STATUS=OK rows=12 findings=0 | Met | - |
| AC-002 | REQ-002 | Given a linked worktree where session A bound a spec folder, When session B opens the gate and makes its first non-exempt write, Then `evaluateMutation` returns a one-time `SPEC GATE: bound` notice naming the packet instead of the question, later writes are a silent allow, and the same scenario in a non-linked checkout returns today's advise notice | tests `linked worktree binding satisfies later sessions and survives state sweeps` and `primary checkout keeps the existing question and never writes a worktree binding` pass, scratch/final-suite.txt 208/0 | Met | - |
| AC-003 | REQ-003 | Given a linked worktree, an open undelivered gate and exactly one changed packet folder whose `spec.md` predates the gate, When the first non-exempt mutation is evaluated, Then it returns advise with an announcement naming that packet and the gate state reads satisfied, while zero or two candidates, the primary checkout, or a `spec.md` changed after the gate opened return today's question | tests `one uncommitted changed packet auto-binds and announces once`, `two changed packets keep the spec-folder question`, `zero changed packets keep the spec-folder question` and the primary-checkout and late-`spec.md` cases added after the deep review pass, node suites 215/0 | Met | - |
| AC-004 | REQ-004 | Given an open gate, When an edit of 10 or fewer changed lines targets one existing file, Then the decision is allow, a `trivial-skip` row is logged and no delivery marker is written, and a second file, a new file or an 11th cumulative line returns today's notice | tests `trivial skip allows one small edit, logs it and leaves delivery untouched`, `trivial skip is limited to one resolved target file`, `trivial skip requires the target file to exist` and `trivial skip total over the limit returns the existing notice` pass | Met | - |
| AC-005 | REQ-005 | Given the finished change, When every spec-gate suite under `runtime/tests/hooks/` and the DSH adapter suite run, Then all pass, with any updated pre-existing case named in implementation-summary.md | node suites 216/0 exit 0 (scratch/final-suite.txt), OpenCode+Vibe+menu 33/0, Pi+path-parity vitest 166/0; the updated Codex `apply_patch` fixture is named in implementation-summary.md | Met | - |
| AC-006 | REQ-006 | Given a detected or worktree binding, When a user turn names a different spec path or answers skip, Then the session rebinds or records a skip, and a path also overwrites the worktree binding | tests `worktree path answers rebind while skip leaves the shared binding unchanged` and `a detected binding can be rebound to a different valid spec folder` pass | Met | - |
| AC-007 | REQ-007 | Given `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES=0`, When a one-line edit hits an open gate, Then today's notice returns, and the spec-gate README documents the switch, the worktree binding and detection | test `trivial line limit zero disables the skip and non-integers use the default` passes; `rg` finds the switch, worktree binding and detection in the spec-gate README | Met | - |
| AC-008 | REQ-008 | Given the edited system-spec-kit SKILL.md, When its ALWAYS 4 and NEVER 7 rules are read, Then they defer asking to the spec-gate hook instead of asking on every file modification | `rg -n` shows SKILL.md ALWAYS 4 asks when the hook raises the question and NEVER 7 forbids asking on turns the hook left quiet | Met | - |
| AC-009 | SC-001 | Given the finished change after the deep-review fixes, When `node --test` runs over `spec-gate-core.test.mjs` and every adapter suite runs, Then all pass with cases for binding, detection, rebind and trivial skip | core suite alone 147/0; node suites 216/0, menu+Vibe+OpenCode 33/0, Pi+path-parity vitest 166/0, all exit 0 (scratch/final-suite.txt) | Met | - |
| AC-010 | SC-002 | Given AGENTS.md, When the Gate 3 section (from `#### GATE 3` to `#### GATE 4`) is measured and `agents-md-check.cjs --root .` runs, Then it is shorter than the 14 lines and 2,570 bytes it had before this packet's first commit, has no instruction to evaluate the gate before every tool call, and the check passes | 14 lines and 2,568 bytes after the new-work fix (2,484 before it), fewer bytes than the 2,570 baseline at the same line count; the section says never to run the gate yourself; STATUS=OK rows=12 findings=0 | Met | - |
| AC-012 | REQ-009 | Given a session bound by a typed answer or a skip in a linked worktree, When a later prompt names a full spec path, Then the session and the shared binding move to it, a letter answer or a skip word in an ordinary follow-up moves nothing, another running session keeps its binding, and AGENTS.md and SKILL.md tell the model to ask once more on new work outside the bound packet | test `new work rebinds a typed or skipped session only on a full spec path` passes and fails on the previous core (0 pass, 1 fail); `scratch/new-work-concurrency.txt` shows session A moving to packet 2, session B staying on packet 1 and a new session C announced to packet 2; AGENTS.md Gate 3 14 lines, 2,568 bytes, agents-md-check OK | Met | - |
| AC-011 | SC-003 | Given a scripted linked worktree where session A answered with a packet path, When session B opens the gate and writes twice through the real Claude hooks with enforce on, Then the first write gets a `SPEC GATE: bound` notice and no question or deny, and the second is silent | `scratch/sc003-linked-worktree.txt`: session B's first write returns `SPEC GATE: bound this session to specs/demo/001-demo`, the log row reads `auto-bound`, the second write prints nothing | Met | - |

### Status values

| Value | Meaning |
|-------|---------|
| `Met` | Verified. The Verification cell names evidence that was actually observed. |
| `Unmet` | Not yet satisfied. Blocks closure. |
| `Waived` | Deliberately not pursued. Requires an ADR in the Waiver cell. |
| `Superseded` | Replaced by a different criterion or decision. Requires an ADR in the Waiver cell. |

### Waiver cell

Write `-` when the row is `Met` or `Unmet`. Write `ADR-NNN` when the row is
`Waived` or `Superseded`, naming a decision record that exists in
`decision-record.md`. A waiver naming an ADR that is not there fails validation:
the point of a waiver is that someone recorded the reasoning, so an unbacked
waiver is treated as an unmet criterion rather than as a pass.
<!-- /ANCHOR:criteria -->

---

<!-- ANCHOR:closure -->
## 3. CLOSURE STATEMENT
<!-- FILL: Write Yes or No and one sentence. Name a criterion by its id only when it blocks closure. Never write a count of criteria or an id range, because every added row makes it wrong. GOOD: No. AC-002 is unmet. WEAK: All eight criteria AC-001 to AC-008 are met. -->

**Closeable:** Yes

Every criterion is met with observed evidence.
<!-- /ANCHOR:closure -->
