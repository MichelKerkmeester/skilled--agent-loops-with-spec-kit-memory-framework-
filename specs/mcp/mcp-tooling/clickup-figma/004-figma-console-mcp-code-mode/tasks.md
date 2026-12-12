---
title: "Tasks: figma-console-mcp as the Code Mode Figma manual"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "figma console mcp code mode tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: figma-console-mcp as the Code Mode Figma manual

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:notation -->
## Task Notation

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`

`F` is `.skilled/skills/mcp-tooling/mcp-figma`. `C` is `.skilled/skills/mcp-code-mode`.
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup

- [x] T001 Read the current `figma` manual (`.utcp_config.json`). Verify: `git show HEAD:.utcp_config.json` shows args `['-y', 'figma-developer-mcp@latest', '--stdio']` and env key `FIGMA_API_KEY`.
- [x] T002 Read the upstream README and package metadata (`figma-console-mcp`). Verify: `npm view figma-console-mcp version license` prints `2.5.2` and `MIT`.
- [x] T003 Probe the package over stdio (`figma-console-mcp@2.5.2`). Verify: a `tools/list` probe prints `default 30` and `all 155`.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation

- [x] T004 Swap the `figma` manual to `figma-console-mcp@latest` with `FIGMA_ACCESS_TOKEN` and `FIGMA_TOOLSETS=all` (`.utcp_config.json`). Verify: `python3 -m json.tool .utcp_config.json` exits 0.
- [x] T005 Rename the token line (`.env.example`). Verify: `rg -c '^figma_FIGMA_ACCESS_TOKEN=' .env.example` prints 1.
- [x] T006 Rewrite the routes reference (`F/references/mcp-wiring.md`). Verify: `rg -n '^## 2. ROUTE CHOICE PER RUNTIME' F/references/mcp-wiring.md` prints one line.
- [x] T007 Rewrite the two assets (`F/assets/utcp-figma-manual.md`, `F/assets/env-template.md`). Verify: `rg -c 'figma_FIGMA_ACCESS_TOKEN' F/assets/env-template.md` prints a count above 0.
- [x] T008 Update SKILL, ROUTER, README, install guide, troubleshooting and the other mode docs (`F/**`). Verify: `rg -n 'get_figma_data|download_figma_images' F --glob '!changelog/**'` prints only the historical line in `mcp-wiring.md`.
- [x] T009 Update the print and doctor scripts (`F/scripts/print-utcp-snippets.sh`, `F/scripts/doctor.sh`). Verify: `bash -n` on both exits 0.
- [x] T010 Add the release note and bump the mode (`F/changelog/v1.3.0.0.md`, `F/SKILL.md`). Verify: `rg -n '^version: 1.3.0.0' F/SKILL.md` prints one line.
- [x] T011 Update the Code Mode examples (`C/**`). Verify: `rg -n 'figma-developer|FIGMA_API_KEY' C` prints nothing.
- [x] T012 Update the Figma-to-code ladder (`.skilled/skills/sk-code/sk-code-frontend/references/figma-to-code.md`). Verify: `rg -c 'figma-console-mcp' .skilled/skills/sk-code/sk-code-frontend/references/figma-to-code.md` prints a count above 0.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification

- [x] T013 Validate the config (`.utcp_config.json`). Verify: `validate_config.py .utcp_config.json` prints `VALIDATION PASSED` and exits 0.
- [x] T014 Confirm the call syntax in Code Mode (`figma-console-mcp@2.5.2`). Verify: `tool_info` on a probe manual prints `Access as: fcmprobe.fcmprobe_figma_get_status(args)`, and the probe was deregistered.
- [x] T015 Confirm every cited console tool exists (`F/references/mcp-wiring.md`). Verify: the name check against the 2.5.2 tool list prints `missing: []`.
- [x] T016 Validate the changed docs (`F/**`, `C/**`, sk-code-frontend). Verify: `validate_document.py` exits 0 on every changed doc.
- [x] T017 Probe the hub routing vocabulary (`F/ROUTER.md`). Verify: `ci-router-vocabulary-reach.cjs --hub mcp-tooling` prints `RESULT: PASSED`.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---

## Verification Checklist

<!-- ANCHOR:protocol -->
## Verification Protocol

| Priority | Handling | Completion Impact |
|----------|----------|-------------------|
| **[P0]** | HARD BLOCKER | Cannot claim done until complete |
| **[P1]** | Required | Must complete OR get user approval |
| **[P2]** | Optional | Can defer with documented reason |
<!-- /ANCHOR:protocol -->

---

<!-- ANCHOR:pre-impl -->
## Pre-Implementation

- [x] CHK-001 [P0] Requirements documented in spec.md (REQ-001 to REQ-005)
- [x] CHK-002 [P0] Technical approach defined in plan.md (config swap plus docs)
- [x] CHK-003 [P1] Dependencies identified and available (`npm view` resolved 2.5.2)
<!-- /ANCHOR:pre-impl -->

---

<!-- ANCHOR:code-quality -->
## Code Quality

- [x] CHK-010 [P0] `python3 -m json.tool .utcp_config.json` and `bash -n` on the two changed scripts exit 0
- [x] CHK-011 [P0] `validate_config.py` reports no errors or warnings
- [x] CHK-012 [P1] `doctor.sh` warns when the manual still runs `figma-developer-mcp`
- [x] CHK-013 [P1] Manual entry matches the style of the other stdio manuals in `.utcp_config.json`
<!-- /ANCHOR:code-quality -->

---

<!-- ANCHOR:testing -->
## Testing Checklist

- [x] CHK-020 [P0] All acceptance criteria met (`acceptance-criteria.md`)
- [x] CHK-021 [P0] Stdio `tools/list` probe and Code Mode registration probe ran
- [x] CHK-022 [P1] Edge case: default toolset lists 30 tools, documented with the `all` fix
- [x] CHK-023 [P1] Error scenario: no plugin gives `transport.active: "none"`, documented in troubleshooting
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:security -->
## Security

- [x] CHK-030 [P0] No token value in any tracked file; the config holds `${FIGMA_ACCESS_TOKEN}` only
- [x] CHK-031 [P0] `.env` was inspected by key name only (`env-secret.cjs keys`)
- [x] CHK-032 [P1] Docs name client-name spoofing as not supported
<!-- /ANCHOR:security -->

---

<!-- ANCHOR:docs -->
## Documentation

- [x] CHK-040 [P1] Spec/plan/tasks synchronized
- [x] CHK-041 [P1] Script comments carry no packet ids
- [x] CHK-042 [P2] `mcp-figma` README and install guide updated
<!-- /ANCHOR:docs -->

---

<!-- ANCHOR:file-org -->
## File Organization

- [x] CHK-050 [P1] Temp files kept in the session scratchpad, outside the repo
- [x] CHK-051 [P1] Packet `scratch/` holds only `.gitkeep`
<!-- /ANCHOR:file-org -->

---

<!-- ANCHOR:summary -->
## Verification Summary

| Category | Total | Verified |
|----------|-------|----------|
| P0 Items | 8 | 8/8 |
| P1 Items | 10 | 10/10 |
| P2 Items | 1 | 1/1 |

**Verification Date**: 2026-12-12
<!-- /ANCHOR:summary -->

---
