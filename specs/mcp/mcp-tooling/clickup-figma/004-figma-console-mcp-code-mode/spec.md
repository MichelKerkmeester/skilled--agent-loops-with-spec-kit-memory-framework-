---
title: "Feature Specification: figma-console-mcp as the Code Mode Figma manual"
description: "The Code Mode figma manual ran the read-only Framelink server with two tools, and Figma's official server cannot run through Code Mode, so OpenCode and Pi had no Figma write route. This packet swaps in figma-console-mcp and documents the three Figma routes per runtime."
trigger_phrases:
  - "figma console mcp code mode"
  - "replace the read only framelink figma manual"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: figma-console-mcp as the Code Mode Figma manual

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `main` (no branch created) |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
The Code Mode `figma` manual ran the Framelink `figma-developer-mcp`, which is read-only with two tools. Figma's official remote server reads and writes, but its OAuth allowlist rejects Code Mode's `mcp-remote` client with 403, so a runtime without a native Figma connection (OpenCode, Pi) had no MCP route that writes. The `mcp-figma` docs described only the Framelink manual and called the official server out of scope.

### Purpose
Every runtime reaches a read and write Figma MCP through Code Mode, and the `mcp-figma` docs say which of the three routes each runtime should use.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
```text
$ git show HEAD:.utcp_config.json | python3 -I -c "...print the figma manual's args and env keys..."
['-y', 'figma-developer-mcp@latest', '--stdio'] ['FIGMA_API_KEY']

$ printf initialize + tools/list | FIGMA_TOOLSETS=<unset|all> npx -y figma-console-mcp@2.5.2
default 30
all 155
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Replace the `figma` manual in `.utcp_config.json` with `figma-console-mcp` in local stdio mode, keeping the manual name.
- Rename the documented token from `figma_FIGMA_API_KEY` to `figma_FIGMA_ACCESS_TOKEN` in `.env.example` and every live doc.
- Rewrite `mcp-figma/references/mcp-wiring.md` around three routes with a route choice per runtime, and release `mcp-figma` v1.3.0.0.
- Correct the live docs elsewhere in `.skilled` that named the old manual (`mcp-code-mode`, `sk-code-frontend`, two `graph-metadata.json` strings).

### Out of Scope
- Editing `.env` or creating the Figma token - the operator owns credentials.
- Changelogs, benchmark reports, dated discovery fixtures and the generated `phrase-variants.json` - they record past state.
- Renaming `manual-testing-playbook/optional-mcp/framelink-discovery.md` - other files link the path; its content now tests the new manual.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.utcp_config.json` | Modify | `figma` manual runs `figma-console-mcp@latest` with `FIGMA_ACCESS_TOKEN` and `FIGMA_TOOLSETS=all` |
| `.env.example` | Modify | `figma_FIGMA_ACCESS_TOKEN` line |
| `.skilled/skills/mcp-tooling/mcp-figma/**` | Modify | SKILL, ROUTER, README, install guide, references, assets, examples, catalog, playbook, scripts |
| `.skilled/skills/mcp-tooling/mcp-figma/changelog/v1.3.0.0.md` | Create | Release note |
| `.skilled/skills/mcp-code-mode/**` | Modify | Figma examples, env tables, tool counts |
| `.skilled/skills/sk-code/sk-code-frontend/references/figma-to-code.md`, `README.md` | Modify | Tool ladder and pass table |
| `.skilled/skills/mcp-tooling/graph-metadata.json`, `.skilled/skills/mcp-code-mode/graph-metadata.json` | Modify | One description string each |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS

REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | `.utcp_config.json` parses and its `figma` manual runs `npx -y figma-console-mcp@latest` with env `FIGMA_ACCESS_TOKEN: ${FIGMA_ACCESS_TOKEN}` and `FIGMA_TOOLSETS: all`. |
| REQ-002 | `mcp-wiring.md` documents the native official route, why it cannot run through Code Mode, the console manual setup (token scopes, `.env` name, Desktop Bridge plugin), the call syntax and a route table for Claude Code, Codex, OpenCode and Pi. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | No live doc under `.skilled` outside changelogs, benchmarks and dated fixtures shows `figma_get_figma_data`, `download_figma_images` or `figma-developer-mcp` as current. |
| REQ-004 | Every console tool name the new docs cite exists in the 2.5.2 tool list. |
| REQ-005 | `mcp-figma` is at v1.3.0.0 with a changelog entry in the existing format. |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: `python3 .skilled/skills/mcp-code-mode/scripts/validate_config.py .utcp_config.json` prints `VALIDATION PASSED` and exits 0.
- **SC-002**: A Code Mode registration of `figma-console-mcp@2.5.2` with `FIGMA_TOOLSETS=all` lists 155 tools, and `tool_info` prints the `<manual>.<manual>_figma_get_status` access form the docs teach.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | The operator's `figma_FIGMA_ACCESS_TOKEN` in `.env` | Without it the `figma` manual does not register | Docs and `.env.example` name the key and scopes; the handoff lists it |
| Risk | `@latest` pulls a release whose plugin changed | Medium: writes fail until the plugin is re-imported | Troubleshooting covers the re-import; `doctor.sh` prints the plugin path |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

### Performance
- **NFR-P01**: N/A, no service runs in this repo; Code Mode loads a tool's schema only when it is called.
- **NFR-P02**: N/A, same reason.

### Security
- **NFR-S01**: No token value is written to any tracked file; the config references `${FIGMA_ACCESS_TOKEN}`.
- **NFR-S02**: The docs name client-name spoofing past Figma's allowlist as not supported.

### Reliability
- **NFR-R01**: The manual lists every tool at start (`FIGMA_TOOLSETS=all`), because Code Mode ignores `tools/list_changed`.
- **NFR-R02**: `doctor.sh` warns when the manual still runs `figma-developer-mcp`.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: no `figma_FIGMA_ACCESS_TOKEN` in `.env` makes Code Mode reject the manual with a variable-not-found error, documented in troubleshooting.
- Maximum input: all 155 tools are listed; Code Mode keeps them out of the prompt until called.
- Failure path: the Desktop Bridge plugin is not running, so `figma_get_status` reports `transport.active: "none"` and writes fail; troubleshooting gives the fix.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 12/25 | About 40 files, almost all docs, one config entry |
| Risk | 6/25 | Config swap is reversible; credential stays with the operator |
| Research | 10/20 | Upstream README, a tools/list probe and a Code Mode registration probe |
| **Total** | **28/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocks the packet. The operator still has to add the token and import the plugin before a live call.
<!-- /ANCHOR:questions -->

---
