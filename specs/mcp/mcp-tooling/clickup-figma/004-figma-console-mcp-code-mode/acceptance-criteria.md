---
title: "Acceptance Criteria: figma-console-mcp as the Code Mode Figma manual"
description: "The criteria this packet must satisfy before it may be closed, each one met, waived by a decision record, or superseded by one."
trigger_phrases:
  - "figma console mcp code mode acceptance criteria"
importance_tier: "important"
contextType: "implementation"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-tooling/clickup-figma/004-figma-console-mcp-code-mode"
    last_updated_at: "2026-12-12T11:22:07Z"
    last_updated_by: "scaffold"
    recent_action: "Marked every criterion with its evidence"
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
<!-- SPECKIT_TEMPLATE_SOURCE: acceptance-criteria | v2.4 -->
# Acceptance Criteria: figma-console-mcp as the Code Mode Figma manual

<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

> This document decides whether the packet may close. A packet is closeable when
> every row below is `Met`, `Waived` or `Superseded`. A `Waived` or `Superseded`
> row MUST name an ADR that exists in `decision-record.md`.

---

<!-- ANCHOR:metadata -->
## 1. METADATA

**Packet:** `004-figma-console-mcp-code-mode`
**Level:** 2
**Status:** Complete
**Date:** 2026-12-12
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:criteria -->
## 2. CRITERIA

One row per criterion. `AC-ID` is stable once written: supersede a criterion, never renumber it. A new row takes the highest AC-ID plus one.

| AC-ID | REQ | Given / When / Then | Verification | Status | Waiver |
|-------|-----|---------------------|--------------|--------|--------|
| AC-001 | REQ-001 | Given the edited `.utcp_config.json`, When the Code Mode validator runs, Then it passes and the `figma` manual runs `figma-console-mcp@latest` with `FIGMA_ACCESS_TOKEN` and `FIGMA_TOOLSETS=all` | `validate_config.py .utcp_config.json` printed `VALIDATION PASSED`, exit 0; `python3 -m json.tool` exit 0 | Met | - |
| AC-002 | REQ-002 | Given `mcp-wiring.md`, When a reader looks for a route, Then it finds the native route, the 403 reason, the console setup, the call syntax and a four-runtime table | Sections 2 to 5 of `references/mcp-wiring.md`; `validate_document.py` exit 0 with 0 issues | Met | - |
| AC-003 | REQ-003 | Given the live docs, When the old tool names are searched, Then they appear only as history or in fixtures | `rg -n "figma-developer-mcp\|get_figma_data\|download_figma_images" .skilled --glob '!**/changelog/**' --glob '!**/benchmark/**'` lists only replacement notes, `doctor.sh`'s detection check and dated fixtures | Met | - |
| AC-004 | REQ-004 | Given the tool names cited in `mcp-wiring.md`, When they are checked against the 2.5.2 list, Then none is missing | Name check printed `missing: []` | Met | - |
| AC-005 | REQ-005 | Given the mode, When its version is read, Then it is 1.3.0.0 with a changelog entry | `SKILL.md` `version: 1.3.0.0`; `changelog/v1.3.0.0.md` validates with 0 issues | Met | - |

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

**Closeable:** Yes

Every criterion is met; a live Figma call still waits on the operator's token and plugin import, which no criterion covers.
<!-- /ANCHOR:closure -->
