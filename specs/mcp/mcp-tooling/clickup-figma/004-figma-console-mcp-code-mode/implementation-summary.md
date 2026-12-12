---
title: "Implementation Summary"
description: "The Code Mode figma manual now runs figma-console-mcp, which reads and writes Figma in every runtime, and mcp-figma explains three Figma routes and which runtime can use each."
trigger_phrases:
  - "figma console mcp code mode implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "mcp/mcp-tooling/clickup-figma/004-figma-console-mcp-code-mode"
    last_updated_at: "2026-12-12T13:10:36Z"
    last_updated_by: "generate-context"
    recent_action: "Live-checked the figma manual reads and pushed packets 004 and 011 to origin main"
    next_safe_action: "Run a write probe through the Desktop Bridge when the operator wants the write path proven"
    packet_purpose: "Purpose: Every runtime reaches a read and write Figma MCP through Code Mode, and the `mcp-figma` docs say which of the three routes each runtime should use."
    blockers: []
    key_files:
      - ".utcp_config.json"
      - "specs/mcp/mcp-tooling/clickup-figma/004-figma-console-mcp-code-mode/implementation-summary.md"
    session_dedup:
      fingerprint: "sha256:4cfc4d640a452094e6f36f0f205834ef8e87dace24e807e5c4e656ee1b177dc7"
      session_id: "scaffold-004-figma-console-mcp-code-mode"
      parent_session_id: null
    session_ref:
      runtime: "claude"
      sessionId: "7c75847f-17bc-4aba-b41a-8691c9a5fd32"
      workspace: "/Users/michelkerkmeester/MEGA/Development/Skilled"
      savedAt: "2026-12-12T13:10:36Z"
      locatorKind: "transcript_path"
      version: 1
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 004-figma-console-mcp-code-mode |
| **Completed** | 2026-12-12 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

Every runtime now has a Figma MCP that writes. The Code Mode `figma` manual runs Southleft's `figma-console-mcp` instead of the read-only Framelink server, and `mcp-figma` says which of three routes each runtime should use.

### figma-console-mcp as the Code Mode Figma manual

You reach Figma from OpenCode or Pi through Code Mode now, with 155 tools including variable writes, `figma_execute` and token export. Claude Code and Codex keep Figma's official server as their native route for `use_figma` and design-to-code. The docs explain why the official server cannot run through Code Mode, so nobody tries the 403 path again.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.utcp_config.json` | Modified | `figma` manual runs `figma-console-mcp@latest`, env `FIGMA_ACCESS_TOKEN` and `FIGMA_TOOLSETS=all` |
| `.env.example` | Modified | `figma_FIGMA_ACCESS_TOKEN` line with a plugin note |
| `mcp-figma/references/mcp-wiring.md` | Modified | Rewritten around three routes and a route choice per runtime |
| `mcp-figma/assets/utcp-figma-manual.md`, `assets/env-template.md` | Modified | New manual entry, token name and scopes |
| `mcp-figma/SKILL.md`, `ROUTER.md`, `README.md`, `INSTALL-GUIDE.md` | Modified | Routes, token, plugin, router keywords; mode v1.3.0.0 |
| `mcp-figma/references/troubleshooting.md`, `figma-cli-reference.md`, `tool-surface.md` | Modified | Plugin and 403 cases, route pointers |
| `mcp-figma/mcp-servers/figma-mcp/README.md`, `figma-cli/README.md` | Modified | Console registration and setup |
| `mcp-figma/examples/*`, `feature-catalog/*`, `manual-testing-playbook/*` | Modified | Real console tool names and token |
| `mcp-figma/scripts/print-utcp-snippets.sh`, `doctor.sh`, `README.md` | Modified | New snippet; doctor warns on the old server |
| `mcp-figma/changelog/v1.3.0.0.md` | Created | Release note |
| `mcp-code-mode/**` (7 docs, `install.sh`, `graph-metadata.json`) | Modified | Figma examples and tables |
| `sk-code/sk-code-frontend/references/figma-to-code.md`, `README.md` | Modified | Tool ladder and pass table |
| `mcp-tooling/graph-metadata.json` | Modified | One domain string |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The upstream README, npm metadata and GitHub release fixed the package, version, license, token scopes and plugin steps. A stdio `tools/list` probe counted 30 tools by default and 155 with `FIGMA_TOOLSETS=all`. A temporary Code Mode manual confirmed the 155 count and the `<manual>.<manual>_figma_get_status` call form, then was deregistered. The config validator, sk-doc validation and the hub vocabulary probe ran after the edits.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| `@latest` rather than a pinned version | The upstream README shows `@latest` and recommends no pin; it matches the repo's other manuals |
| `FIGMA_TOOLSETS=all` in the manual env | Code Mode's MCP client ignores `tools/list_changed`, so the default 30-tool core set would hide 125 tools |
| Keep the playbook file name `framelink-discovery.md` | Three files link the path; renaming would widen the change for a cosmetic gain |
| Keep `figma-remote` native, not in Code Mode | Figma's OAuth allowlist rejects Code Mode's client, and spoofing a client name is not supported |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `python3 -m json.tool .utcp_config.json` | PASS, exit 0 |
| `validate_config.py .utcp_config.json` | PASS, `VALIDATION PASSED`, 14 manuals, exit 0 |
| `npx -y figma-console-mcp@2.5.2` stdio probe | PASS, 30 tools default, 155 with `all`; no token, no Figma contact |
| Code Mode `register_manual` + `tool_info` probe | PASS, 155 tools, `Access as: fcmprobe.fcmprobe_figma_get_status(args)`, deregistered |
| Cited tool names vs 2.5.2 list | PASS, `missing: []` |
| sk-doc `validate_document.py` on 33 changed docs | PASS, all exit 0 |
| `ci-router-vocabulary-reach.cjs --hub mcp-tooling` | PASS, 100 declared, 0 failures |
| sk-doc `leaf-route-replay` and `root-router-contract` tests | PASS, 26/26 and 1/1 |
| Live `figma.figma_figma_get_status({ probe: true })` through Code Mode, 2026-12-12 | PASS for the manual: server 2.5.2 in local mode, WebSocket on port 9223. Setup failed at layer 2, `No active file connected`, because the Desktop Bridge plugin was not running in an open file |
| Live check after the bridge connected, 2026-12-12 | PASS for reads: `figma_get_status` valid over WebSocket on `• DS - Design System`; REST `figma_get_file_data({ depth: 1 })` returned the file's pages with the new token; bridge `figma_get_selection` answered from page `• Media - Player`. `figma_get_design_system_summary` and `figma_execute` timed out on this large file. Write probe skipped by the operator |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **The write path is untested live.** Reads work over both REST and the bridge; the operator skipped the write probe. `figma_get_design_system_summary` and `figma_execute` timed out on a large design-system file, so heavy calls may need a larger `timeout` or a smaller file.
2. **The README advertises 158 tools; 2.5.2 lists 155.** The docs quote the measured count.
<!-- /ANCHOR:limitations -->

---
