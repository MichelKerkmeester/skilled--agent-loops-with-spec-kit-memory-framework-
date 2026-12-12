---
title: "Decision Record: Dynamic loop mode for system-deep-loop"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "008-dynamic-loop-mode operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode"
    last_updated_at: "2026-12-10T22:56:33.385Z"
    last_updated_by: "decision-record-writer"
    recent_action: "Recorded operator decisions"
    next_safe_action: "Review the recorded operator decisions"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-writer"
      parent_session_id: null
    completion_pct: 0
    open_questions: []
    answered_questions: []
---
# Decision Record: Dynamic loop mode for system-deep-loop

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | The run 2 review rotation resumed with DeepSeek V4.1 Flash max as the fixer after the cli-codex fixer hit its usage limit. | Not stated. | None | 006-live-trials/ |
| Q002 | A fresh Opus medium orchestrates a DeepSeek V4.1 Flash max deep research run that mines the past graph-engineering research and context repositories for improvements to the loop mode. | Not stated. Evidence: yes_no, option false, overlap 1, imperative true, shift false. | None | 007-graph-teachings-research/ |
| Q003 | Revert the four generated trigger-index files in worktree 673 and amend parent criterion 6 to name the /deep:loop advisor wiring and the files the work generates. | Not stated. | None | goal.md, 009-review-remediation/spec.md |
| Q004 | Recorded automatically: Build phase 012 (Recommended) | Two reviews of the live /deep:loop runs found runner gaps in verify trust, resume and ask policy, so the operator built phase 012 from review recommendations 1 to 7. | None | 012-loop-runner-hardening/ |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:9349ea5a-9a50-4e0f-8593-f3af8f8792fa:toolu_01HJcgpPLJnvwbPUX65Hw1me:0 -->

Question:
```text
Live trial run 2 (the review rotation) stopped at 'blocked' because the cli-codex fixer hit its ChatGPT usage limit (resets 11:05 PM, ~35 min). Two fixes never ran: packet-docs (1 P0, 3 P1 open) and runner round 2 (3 P1 open). How should I continue?
```

Options:
```text
Wait for Luna (Recommended)
Switch to DeepSeek
Keep blocked stop
```

Answer:
```text
Switch to DeepSeek
```

### Q002
<!-- source: claude:9349ea5a-9a50-4e0f-8593-f3af8f8792fa:chat:448dcfe6-396b-486e-bd3d-9912335bf885:42b8332f-1d04-4586-b1ac-9e54886f9d7f -->

Question:
```text
Run 2 is still on round 1's packet-docs review. Do you want that cross-check added?
```

Options: none

Answer:
```text
Run 10 iters of deep research using deepseek flash max orchestrated by fresh opus medium, that opus first analyzes our current skill were building afterwards he creates the deep research plan and research past research and context repo's to find teachings, ideas, logic etc to improve what were currently buildimg
```

### Q003
<!-- source: claude:3193be95-21c1-4c46-bffd-e4bd081828a9:toolu_01Y79RbxdemxFWaESvgMJh6E:0 -->

Question:
```text
LOGIC-SYNC on parent goal criterion 6, which I ticked too early. It says git status in worktree 673 lists changes only under the named scope. The full status has 775 entries, and 14 paths fall outside the literal scope: (a) the trigger index and 3 retrieval fixtures, which my rebuild in this session produced; (b) the advisor's command-attach.ts, projection.ts and skill_advisor.py, which 004-wiring changed to route /deep:loop; (c) the orchestrate.toml and patch.yml copies in .codex, .dsh and .vibe, which are generated mirrors of the W5 orchestrate.md fix; (d) agents-md-manifest.json, regenerated from the AGENTS.md fix; (e) the sk-doc activation manifest and its authored copy, which a recorded 009 decision refreshed; (f) the compiled deep-research and deep-review contracts, whose diff is digest-only. All of it is work the phases needed, except possibly (a). How should criterion 6 be made true?
```

Options:
```text
Revert (a), amend criterion (Recommended)
Amend criterion only
Untick criterion 6
```

Answer:
```text
Revert (a), amend criterion (Recommended)
```

### Q004
<!-- source: claude:9306a0c4-793b-4b0d-b90e-d278fee28587:toolu_01ECbmgaKy1RpWo3dBS17cXt:0 -->

Question:
```text
Two reviews of the live /deep:loop runs found runner gaps: the runner trusts a self-reported verify exit, has no resume path, and the ask policy isn't honored. Four scenario fixes are ready but uncommitted. How should I proceed?
```

Options:
```text
Build phase 012 (Recommended)
Commit fixes only
Commit, then rerun live
```

Answer:
```text
Build phase 012 (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->
