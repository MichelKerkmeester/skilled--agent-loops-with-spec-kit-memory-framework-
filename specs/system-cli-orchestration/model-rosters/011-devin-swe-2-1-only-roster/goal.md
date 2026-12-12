---
title: "Goal: Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "devin swe 2 1 only roster goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/model-rosters/011-devin-swe-2-1-only-roster"
    last_updated_at: "2026-12-12T08:45:22Z"
    last_updated_by: "scaffold"
    recent_action: "Authored the durable directive"
    next_safe_action: "Execute against the completion criteria"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "claude-opus-2026-12-12-devin-swe-2-1"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE
<!-- FILL: Write one sentence: what the packet is for, not how. GOOD: Keep only the newest n archives on request. WEAK: Improve the script. -->

**Objective:** cli-devin dispatches Cognition's SWE-2.1 and nothing else, and no cli-pi or cli-opencode roster names HY4 Flash Free.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The roster is all 18 SWE-2.1 ids, standard, `-lightning` and `-priority`, as `devin models list` prints them (operator answer) |
| D2 | The fan-out runner and its tests change with the docs (operator answer) |
| D3 | The bare `swe` alias is refused, because Devin still resolves it to SWE-2 |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA
<!-- FILL: Write one command-checkable criterion per line. GOOD: `--keep 3` leaves 3 archives in `logs/archive` and exits 0. WEAK: The work is done. -->

- [x] The six affected deep-loop test files report 0 failed.
- [x] A live `devin -p --model swe-2-1-max` call exits 0 with the requested reply.
- [x] `rg -i hy4` over cli-pi and cli-opencode prints no line.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG
<!-- FILL: Record each step with its command output. Keep this table current. GOOD: T001 Done. `ls logs/archive | wc -l` printed 3. WEAK: Progress is good. -->

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Runner allowlist, docs, routing, HY4 | Done | See `implementation-summary.md` Verification |

### Deviations and findings

| Item | Note |
|------|------|
| The HEAD baseline first ran while edits landed | It was rerun against HEAD copies of the two source files: 494 of 494 passed |
| A splice in `fanout-run.cjs` first removed the Cursor and Pi blocks | The file was rebuilt from HEAD and the Devin block reapplied with a unique anchor, so the diff holds only the Devin change |
<!-- /ANCHOR:log -->
