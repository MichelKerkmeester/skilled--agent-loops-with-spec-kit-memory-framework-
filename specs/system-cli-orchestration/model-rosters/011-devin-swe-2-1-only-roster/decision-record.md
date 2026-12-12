---
title: "Decision Record: Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "011-devin-swe-2-1-only-roster operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/model-rosters/011-devin-swe-2-1-only-roster"
    last_updated_at: "2026-12-12T09:01:02.773Z"
    last_updated_by: "decision-record-writer"
    recent_action: "Recorded operator decisions"
    next_safe_action: "Review the recorded operator decisions"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "decision-record-writer"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
# Decision Record: Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | Docs + runner + tests | Changing the docs alone would leave the runner rejecting `swe-2-1-max` and still dispatching SWE-2 | None | REQ-001 |
| Q002 | All 18 SWE-2.1 ids: every effort tier plus the `-priority` and `-lightning` lanes | The operator wants every thinking level and both speed lanes reachable. The question said 19, but the live list holds 18 | None | REQ-001 |
| Q003 | Repoint the `deepseek` executor in `rule-experiment.py` to `swe-2-1-high` | Existing `--executor deepseek` commands keep running, and Devin dispatch stays inside the SWE-2.1 roster | None | REQ-003 |
| Q004 | Move `figma-remote` into Code Mode | Chosen on the advisory's claim that the Code Mode `figma` manual covers it. A check then showed that manual has only two read-only tools, so the question was asked again as Q005 | None | None: outside this packet's scope |
| Q005 | Try an `mcp-remote` Code Mode manual for `https://mcp.figma.com/mcp`, and remove the native entry only if its sign-in works | Keeps the official server's write tools in reach. The trial failed: Figma answered the OAuth client registration with 403 Forbidden, so the native entry stays | Q004 | None: outside this packet's scope |
| Q006 | Build the figma-console-mcp change in this session instead of handing off | The operator preferred to keep momentum; the work went to a subagent to spare context. This answer belongs to packet 004-figma-console-mcp-code-mode, not this one | None | None: outside this packet's scope |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:f41fcf5f-c3b8-4dab-ac3d-c2e022406b80:toolu_017rmASuJqRX79K3MsDJzdfD:1 -->

Question:
```text
The fan-out runner in system-deep-loop (executor-config.ts, fanout-run.cjs and their tests) has its own Devin model allowlist and defaults to swe-2-max. If only the cli-devin docs change, the runner will reject swe-2-1-max and keep dispatching SWE-2. Should the runner change too?
```

Options:
```text
Docs + runner + tests (Recommended)
cli-devin docs only
```

Answer:
```text
Docs + runner + tests (Recommended)
```

### Q002
<!-- source: claude:f41fcf5f-c3b8-4dab-ac3d-c2e022406b80:toolu_017rmASuJqRX79K3MsDJzdfD:2 -->

Question:
```text
`devin models list` (CLI 3000.17.16) shows 19 SWE-2.1 ids. Six are free: swe-2-1 plus low, medium, high, xhigh and max. Lightning and priority variants are paid. Which ones should the roster keep?
```

Options:
```text
Free tiers only (Recommended)
All 19 SWE-2.1 ids
```

Answer:
```text
alll efforst, priority mode, fast mode etc
```

### Q003

Question:
```text
rule-experiment.py (the sk-doc repo-rule experiment tool) still has a `deepseek` executor that calls Devin with deepseek-v4-1-flash-max. That model is no longer in the cli-devin roster. What should happen to it?
```

Options:
```text
Remove it (Recommended)
Repoint to SWE-2.1
Leave as is
```

Answer:
```text
Repoint to SWE-2.1
```

### Q004

Question:
```text
`figma-remote` is registered directly in ~/.claude.json, which loads all its tool schemas into every session. The Code Mode `figma` manual already covers it. Should it move into .utcp_config.json?
```

Options:
```text
Move it (Recommended)
Keep native
```

Answer:
```text
Move it (Recommended)
```

### Q005

Question:
```text
The Code Mode `figma` manual only has 2 read-only tools (get_figma_data, download_figma_images). The native `figma-remote` is Figma's official server with about 60 tools, including every write tool (use_figma, generate_figma_design, create_new_file, Code Connect). Removing it would lose those. What now?
```

Options:
```text
Keep native (Recommended)
Remove anyway
Try a Code Mode manual
```

Answer:
```text
Try a Code Mode manual
```

### Q006
<!-- source: claude:2d4dc9f5-5a6e-4c7d-8800-eb98f935d657:toolu_01DwYpTxwK29tQz67QSSGg1q:1 -->

Question:
```text
Context in this session is about 70% full and this is a multi-file change (Code Mode config, mcp-figma mode docs, env template, verification). How should it run?
```

Options:
```text
Hand off to fresh session (Recommended)
Continue here
```

Answer:
```text
Continue here
```

<!-- /ANCHOR:operator-answers-verbatim -->
