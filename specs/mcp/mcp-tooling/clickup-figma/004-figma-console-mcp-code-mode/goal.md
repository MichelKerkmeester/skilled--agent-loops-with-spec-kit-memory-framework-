---
title: "Goal: figma-console-mcp as the Code Mode Figma manual"
description: "The durable directive this packet executes against and the criteria that decide when it is done."
trigger_phrases:
  - "figma console mcp code mode goal"
importance_tier: "important"
contextType: "planning"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-tooling/clickup-figma/004-figma-console-mcp-code-mode"
    last_updated_at: "2026-12-12T11:22:07Z"
    last_updated_by: "scaffold"
    recent_action: "Swapped the figma manual and rewrote the route docs"
    next_safe_action: "Operator adds the token and imports the plugin"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-004-figma-console-mcp-code-mode"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: goal | v2.2 -->
# Goal: figma-console-mcp as the Code Mode Figma manual

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->
<!-- GOAL_AUTHORING: .skilled/skills/sk-doc/sk-create-goal/SKILL.md -->

---

<!-- ANCHOR:directive -->
## 1. DURABLE DIRECTIVE

**Objective:** Give every runtime a Figma MCP that reads and writes through Code Mode, and document which Figma route each runtime should use.

### Decisions

Frozen choices. Changing one is an amendment.

| ID | Decision |
|----|----------|
| D1 | The Code Mode manual keeps the name `figma` and runs `figma-console-mcp` in local stdio mode with `FIGMA_ACCESS_TOKEN`. |
| D2 | Figma's official server stays a native connection; client-name spoofing is documented as not supported. |

<!-- /ANCHOR:directive -->

---


<!-- ANCHOR:completion -->
## 3. COMPLETION CRITERIA

- [x] `validate_config.py .utcp_config.json` exits 0 with `VALIDATION PASSED`.
- [x] `mcp-figma/references/mcp-wiring.md` holds a route table for Claude Code, Codex, OpenCode and Pi.
- [x] `validate.sh <packet> --strict --quiet` prints `RESULT: PASSED`.
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:log -->
## 4. LOG

Everything below is VOLATILE. It is not part of the directive, it is not copied
into the objective, and it is expected to grow. Progress, evidence, deviations
and findings belong here.

### Progress

| Item | State | Evidence |
|------|-------|----------|
| Manual swap | Done | `validate_config.py` exit 0 |
| Route docs | Done | `validate_document.py` exit 0 on 33 docs |
| Probes | Done | 30 / 155 tools; `Access as: <manual>.<manual>_figma_get_status` |
| Live check | Reads pass, write skipped | get_status, REST get_file_data, bridge get_selection answered; pushed 62ebe8ddfe5 |

### Deviations and findings

| Item | Note |
|------|------|
| `FIGMA_TOOLSETS=all` added | Not in the brief; Code Mode ignores `tools/list_changed`, so without it only 30 of 155 tools are visible |
| Tool count | README says 158 for local mode; 2.5.2 lists 155, which the docs quote |
<!-- /ANCHOR:log -->
