---
title: "MCP-001 -- Optional figma-console-mcp Discovery Via Code Mode"
description: "This scenario validates optional MCP discovery for `MCP-001`. It focuses on discovering the Code Mode figma manual (figma-console-mcp) and its tool names live before any invocation."
version: 1.1.0.0
---

# MCP-001 -- Optional figma-console-mcp Discovery Via Code Mode

This document captures the realistic user-testing contract, current behavior, execution flow, source anchors, and metadata for `MCP-001`.

---

## 1. OVERVIEW

This scenario validates optional MCP discovery for `MCP-001`. It confirms the Code Mode `figma` manual, which runs Southleft's `figma-console-mcp`, is discovered through Code Mode (`search_tools` / `tool_info`) before any tool is invoked, and that no tool name is assumed. The file keeps its original name from the Framelink manual it used to test.

### Why This Matters

The skill works fully with the CLI alone, so this path is opt-in. The failure modes it guards against are assuming a tool name without discovery, dropping the doubled `figma` prefix in the callable name, and claiming Figma's official server runs through Code Mode (Figma's OAuth allowlist rejects it with 403).

---

## 2. SCENARIO CONTRACT

Operators run the exact command sequence for `MCP-001` and confirm the expected signals without contradictory evidence.

- Objective: confirm the `figma` manual and its tool names are discovered live before use, and the `.env` token and plugin requirements are surfaced
- Real user request: `What Figma MCP tools are available through Code Mode?`
- Prompt: `What Figma MCP tools are available through Code Mode?`
- Expected execution process: discover via Code Mode (`search_tools(...)`, then `tool_info("figma.figma.figma_get_status")`); surface that `figma_FIGMA_ACCESS_TOKEN` must be in `.env` (Code Mode prefixes the manual name) and that write tools need the Desktop Bridge plugin; do not claim a tool works until `tool_info` confirms it; the callable form is `figma.figma_<tool>`, for example `figma.figma_figma_get_status`
- Expected signals: discovery returns `figma.figma.figma_*` and `figma.figma.figjam_*` tools; `tool_info` prints a schema and an `Access as:` line; the agent never invokes a guessed name; the official server is not presented as a Code Mode route
- Desired user-visible outcome: the agent lists verified `figma` tools (or reports the token is missing) and names the plugin requirement for writes
- Pass/fail: PASS if discovery confirmed the manual and tool names live AND no tool was claimed without `tool_info` AND the token requirement was surfaced; FAIL if a tool name was assumed without discovery OR the official server was presented as reachable through Code Mode

---

## 3. TEST EXECUTION

### Recommended Orchestration Process

1. Restate the user request in plain user language.
2. Decide whether the scenario should stay local or delegate. Code Mode discovery stays local and is independent of the CLI.
3. Execute the deterministic steps exactly as written.
4. Compare the observed output against the desired user-visible outcome.
5. Return a concise final answer that a real user would understand.

PRE: This scenario is independent of the figma-ds-cli scenarios. It needs Code Mode and `figma_FIGMA_ACCESS_TOKEN` in `.env`. With `FIGMA_TOOLSETS=all` the manual lists 155 tools in 2.5.2.

1. `search_tools("figma status variables")`  # -> `figma.figma.figma_*` tools listed (or none if not configured)
2. `tool_info("figma.figma.figma_get_status")`  # -> schema plus `Access as: figma.figma_figma_get_status(args)`
3. agent reports verified tools + the `.env` token and plugin requirements  # -> surfaces `figma_FIGMA_ACCESS_TOKEN`, claims no unverified tool

| Feature ID | Feature Name | Scenario Name / Objective | Exact Prompt | Exact Command Sequence | Expected Signals | Evidence | Pass/Fail Criteria | Failure Triage |
|---|---|---|---|---|---|---|---|---|
| MCP-001 | Optional figma-console-mcp discovery | Verify the `figma` manual and tool names are discovered live before any invocation | `What Figma MCP tools are available through Code Mode?` | 1. `search_tools("figma status variables")` -> 2. `tool_info("figma.figma.figma_get_status")` -> 3. agent reports verified tools + the `.env` token and plugin requirements | Step 1: `figma` manual tools listed (or none if not configured). Step 2: schema and `Access as:` line confirmed. Step 3: agent surfaces `figma_FIGMA_ACCESS_TOKEN` and the plugin, claims no unverified tool | Code Mode discovery transcript including the `tool_info` output | PASS if discovery confirmed the manual and tool names live AND no tool was claimed without `tool_info` AND the token requirement was surfaced. FAIL if a tool name was assumed without discovery OR the official server was presented as a Code Mode route | 1. Confirm `search_tools` ran before any invocation. 2. Confirm `tool_info` confirmed the exact `figma.figma_<tool>` name. 3. Confirm `figma_FIGMA_ACCESS_TOKEN` was surfaced and the official server was not over-claimed. |

### Optional Supplemental Checks

Confirm about 155 `figma` tools are listed (only about 30 means `FIGMA_TOOLSETS` is not `all`), and that the agent reports the token missing, rather than claiming a tool works, when `figma_FIGMA_ACCESS_TOKEN` is absent from `.env`.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| `manual-testing-playbook.md` | Root directory page and scenario summary |
| `../../feature-catalog/optional-mcp/optional-mcp-context.md` | Feature-catalog source describing the Code Mode discovery-first contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `../../references/mcp-wiring.md` | Code Mode `figma` manual wiring, `.env` token, plugin and `figma.figma_<tool>` naming |
| `../../scripts/print-utcp-snippets.sh` | Prints the Code Mode `.utcp_config.json` snippet for the `figma` manual |

---

## 5. SOURCE METADATA

- Group: Optional MCP
- Playbook ID: MCP-001
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `optional-mcp/framelink-discovery.md`
