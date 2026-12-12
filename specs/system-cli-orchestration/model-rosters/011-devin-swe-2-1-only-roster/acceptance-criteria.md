---
title: "Acceptance Criteria: Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "devin swe 2 1 only roster acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/model-rosters/011-devin-swe-2-1-only-roster"
    last_updated_at: "2026-12-12T08:45:22Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the acceptance criteria for this packet"
    next_safe_action: "Meet, waive or supersede the open criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-devin-swe-2-1-only-roster"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill the packet id, the level, the status and the date. GOOD: `004-rotate-logs-keep`. Level 1. Draft. 2026-10-24. WEAK: Packet TBD. -->

**Packet:** 011-devin-swe-2-1-only-roster
**Level:** 2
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
| AC-001 | REQ-001 | Given a cli-devin lineage, When it names any of the 18 SWE-2.1 ids, names none, or names `swe`, `swe-2-max` or `glm-5-2`, Then the first two build a command (the second with `swe-2-1-max`) and the third throws `not in the enforced allowlist` | `npx vitest run tests/unit/fanout-run.vitest.ts` and the five sibling files: 545 passed, 0 failed, including the allowlist, default, rejection and mirror tests | Met | - |
| AC-002 | REQ-002 | Given devin 3000.17.16 logged in, When `devin -p --model swe-2-1-max --permission-mode auto --respect-workspace-trust false` asks for `READY`, Then it prints `READY` and exits 0 | Live probe on 2026-12-12 printed `READY`, `exit=0` | Met | - |
| AC-003 | REQ-003 | Given the cli-devin docs outside `changelog/` and `benchmark/`, When searched for removed families, Then only out-of-scope notes and a codex example remain | `rg -c -i -P "deepseek\|glm\|gpt-\|luna\|grok\|gemini\|swe-1-7\|swe-2-(max\|high\|medium)\b\|adaptive"` prints 4 hits: three Adaptive-router scope notes and the `codex exec --model gpt-5.5` example | Met | - |
| AC-004 | REQ-004 | Given cli-pi and cli-opencode outside `changelog/`, When searched for `hy4`, Then nothing matches | `rg -n -i hy4` over both exits 1 | Met | - |
| AC-005 | REQ-005 | Given the edited hub vocabulary, When the router parity test runs and the skill graph rebuilds, Then both succeed | `router-signature-parity.vitest.ts` 2 passed; `init-skill-graph.sh` printed `Skill graph initialization complete` with `in_sync: true` | Met | - |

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
