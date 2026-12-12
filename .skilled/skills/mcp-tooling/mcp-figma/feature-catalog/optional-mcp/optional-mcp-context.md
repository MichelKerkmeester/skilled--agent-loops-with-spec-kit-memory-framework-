---
title: "Optional MCP context"
description: "Reach Figma through an MCP: the Code Mode figma manual running figma-console-mcp in any runtime, or Figma's official server natively where the runtime is allowed. Opt-in and discovery-first."
trigger_phrases:
  - "figma mcp"
  - "figma-console-mcp"
  - "figma code mode"
  - "figma_FIGMA_ACCESS_TOKEN"
  - "pull figma design context"
version: 1.1.0.0
---

# Optional MCP context (Code Mode figma.figma_<tool>)

## 1. OVERVIEW

The skill works fully with the CLI alone. When the agent needs Figma as model input, or a write fits an MCP better than a CLI verb, two routes are open. The Code Mode `figma` manual runs Southleft's `figma-console-mcp` and works in every runtime. Figma's official remote server works natively in Claude Code and Codex, whose OAuth clients Figma admits; it cannot run through Code Mode, because Figma's allowlist rejects the `mcp-remote` client with 403.

The Code Mode manual replaced the Framelink `figma-developer-mcp` manual, which was read-only with two tools. `figma-ds-cli` itself does not ship or spawn an MCP (source-verified zero hits), and its daemon is a private HTTP/WebSocket bridge, not an MCP server.

---

## 2. HOW IT WORKS

The `figma` manual needs a Figma personal access token in `.env` as `figma_FIGMA_ACCESS_TOKEN` (Code Mode prefixes the manual name) and lists 155 tools with `FIGMA_TOOLSETS=all`. Reads such as `figma_get_variables` and `figma_get_file_data` use the token. Writes such as `figma_execute` and `figma_create_variable` need the Desktop Bridge plugin running in the Figma file and follow the same MUTATING and DESTRUCTIVE gates as CLI verbs. Calls go through `call_tool_chain()` as `figma.figma_<tool>`, so the status check is `figma.figma_figma_get_status`. The agent always discovers first with `search_tools()` / `tool_info()` and never claims a tool works until discovery confirms it.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `references/mcp-wiring.md` | Shared | The three routes, the route choice per runtime, the console token, plugin and call syntax |
| `scripts/print-utcp-snippets.sh` | Script | Prints the Code Mode `.utcp_config.json` snippet for the `figma` manual |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `manual-testing-playbook/optional-mcp/framelink-discovery.md` | Manual playbook | Discovers the `figma` manual and tool names live before any invocation |

---

## 4. SOURCE METADATA

- Group: Optional MCP Context
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `optional-mcp/optional-mcp-context.md`

Related references:
- [connect-and-daemon.md](../../feature-catalog/connect-and-daemon/connect-and-daemon.md) covers the primary CLI transport these routes sit beside
- [inspect.md](../inspect/inspect.md) covers the CLI read-only inspect verbs that cover most read needs
