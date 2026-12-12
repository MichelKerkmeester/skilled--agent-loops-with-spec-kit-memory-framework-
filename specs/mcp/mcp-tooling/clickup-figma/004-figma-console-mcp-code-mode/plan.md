---
title: "Implementation Plan: figma-console-mcp as the Code Mode Figma manual"
description: "Swap the figma manual in .utcp_config.json to figma-console-mcp, then rewrite the mcp-figma docs around three Figma routes and correct the other live docs that named the old manual. Verified by the config validator, a tools/list probe and a Code Mode registration probe."
trigger_phrases:
  - "figma console mcp code mode plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: figma-console-mcp as the Code Mode Figma manual

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | JSON config, Markdown docs, two Bash scripts |
| **Framework** | Code Mode (UTCP) MCP manuals |
| **Storage** | None |
| **Testing** | `validate_config.py`, sk-doc `validate_document.py`, MCP probes |

### Overview
One config entry changes: the `figma` manual runs `figma-console-mcp` in local stdio mode. The `mcp-figma` mode docs are rewritten around three routes (native official server, Code Mode console, CLI), and the other live docs that named the Framelink manual are corrected. The probes prove the package resolves, the tool count and the call syntax the docs teach.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `validate_config.py .utcp_config.json` prints `VALIDATION PASSED` and exits 0
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Config swap plus docs.

### Key Components
- **`figma` manual in `.utcp_config.json`**: launches `npx -y figma-console-mcp@latest` with the token reference and `FIGMA_TOOLSETS=all`.
- **`mcp-figma/references/mcp-wiring.md`**: the one reference that explains the three routes and the route choice per runtime; other docs point to it.

### Data Flow
Code Mode substitutes `${FIGMA_ACCESS_TOKEN}` from `figma_FIGMA_ACCESS_TOKEN` in `.env`, starts the server over stdio, and lists its tools. Reads go to Figma's REST API; writes go over WebSocket (ports 9223 to 9232) to the Desktop Bridge plugin in Figma Desktop.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `.utcp_config.json` `figma` manual | Producer of the Code Mode Figma tools | update | `validate_config.py` passes |
| `mcp-figma`, `mcp-code-mode`, `sk-code-frontend` docs | Consumers that name the manual, token and tools | update | `rg -n "figma-developer-mcp\|get_figma_data\|download_figma_images" .skilled` shows only history and fixtures |

Required inventories:
- Same-class producers: `rg -n "figma-developer-mcp|FIGMA_API_KEY" .utcp_config.json .env.example`.
- Consumers of changed symbols: `rg -n "figma-developer-mcp|get_figma_data|download_figma_images|figma_FIGMA_API_KEY" .skilled --glob '!**/changelog/**' --glob '!**/benchmark/**'`.
- Matrix axes: runtime (Claude Code, Codex, OpenCode, Pi) by route (native, Code Mode console).
- Algorithm invariant: N/A, no parser or resolver changes.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the `mcp-figma` docs, the upstream README and the current manual. Implementation swaps the manual in `.utcp_config.json` and rewrites the docs that named the old manual. Verification runs the config validator, the MCP probes, sk-doc validation and the strict packet validator; `tasks.md` owns the ordered work.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | `.utcp_config.json` structure | `validate_config.py`, `python3 -m json.tool` |
| Integration | Package resolves, tool count, callable name | stdio `tools/list` probe; Code Mode `register_manual` + `tool_info` probe |
| Manual | Doc structure and routing vocabulary | sk-doc `validate_document.py`, `ci-router-vocabulary-reach.cjs --hub mcp-tooling` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| npm package `figma-console-mcp` | External | Green (2.5.2 resolves) | Manual cannot start |
| Operator's Figma token in `.env` | External | Yellow (not added yet) | Manual does not register until added |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: The console manual breaks Code Mode startup or the operator prefers the read-only server.
- **Procedure**: Restore the `figma` entry from git (`git checkout HEAD -- .utcp_config.json .env.example`) and restart the runtime; the docs revert with the same command over their paths.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | Setup | Verification |
| Verification | Implementation | Close |
<!-- /ANCHOR:phase-deps -->

---
