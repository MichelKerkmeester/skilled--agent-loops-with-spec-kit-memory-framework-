---
title: "Decision Record: figma-console-mcp as the Code Mode Figma manual"
description: "Operator decisions and their verbatim answers for this packet."
trigger_phrases:
  - "004-figma-console-mcp-code-mode operator decisions"
importance_tier: "normal"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-tooling/clickup-figma/004-figma-console-mcp-code-mode"
    last_updated_at: "2026-12-12T13:10:36.370Z"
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
# Decision Record: figma-console-mcp as the Code Mode Figma manual

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | No live write probe is run against the design-system file; only reads are verified. | Not stated. | none | implementation-summary.md verification and limitations |
| Q002 | Push everything to origin main, including the AGENTS.md and sk-design style library changes from other sessions, as separate scoped commits. | Not stated. | none | commits f37a480edb4, 06c67914a4c, 62ebe8ddfe5 |
| Q003 | Commit after the live check, decline the figma-remote native-MCP advisory, and delete the old figma_FIGMA_API_KEY once the new key reads. | Not stated. Evidence: numbered_list, option not_applicable, overlap 0, imperative false, shift false. | none | goal.md D2, implementation-summary.md |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

### Q001
<!-- source: claude:7c75847f-17bc-4aba-b41a-8691c9a5fd32:toolu_011yqyqgC1YPFh9LK1ccUM8v:0 -->

Question:
```text
Bridge and REST reads both work on '• DS - Design System'. Which harmless write probe should I run to prove writes work?
```

Options:
```text
Temp rectangle (Recommended)
Scratch file instead
Skip the write probe
```

Answer:
```text
Skip the write probe
```

### Q002
<!-- source: claude:7c75847f-17bc-4aba-b41a-8691c9a5fd32:toolu_01GLWyFKbiYQdsgyBJ4U6BUR:0 -->

Question:
```text
Local main is 2 commits ahead of origin/main (packets 004 and 011) and 0 behind. Still uncommitted: 4,865 sk-design style-library files (+62k/-36k lines) and AGENTS.md (14+/11-). Neither came from this session. What should go to remote main?
```

Options:
```text
Only the 2 commits (Recommended)
Everything
```

Answer:
```text
Everything
```

### Q003
<!-- source: claude:7c75847f-17bc-4aba-b41a-8691c9a5fd32:chat:bda82342-8486-4593-82ef-5cffc8ddf34e:6fb6feb5-a53f-4d25-bf44-bf86fe9b4cfb -->

Question:
```text
Commit packets 004 and 011 after the live check? Decline the native-MCP advisory for figma-remote? Delete the old figma_FIGMA_API_KEY line from the dotenv file once the read check passes?
```

Options: none

Answer:
```text
yes to all as recced
```

<!-- /ANCHOR:operator-answers-verbatim -->
