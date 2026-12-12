---
title: "figma-mcp"
description: "The Code Mode Figma MCP for the mcp-figma skill: Southleft's figma-console-mcp, registered as the figma manual. A manual registration, not a vendored server."
trigger_phrases:
  - "figma mcp code mode"
  - "figma-console-mcp"
  - "figma desktop bridge plugin"
version: 1.1.0.0
---

# figma-mcp

> The Code Mode Figma MCP for the mcp-figma skill. Nothing is installed here: it is a manual registration, not a vendored server.

---

## 1. OVERVIEW

Southleft's `figma-console-mcp` (MIT) reads Figma through the REST API with a personal access token and writes through its Desktop Bridge plugin running in Figma Desktop. It is registered as the `figma` manual in the repo's `.utcp_config.json` (stdio, launched with `npx -y figma-console-mcp@latest`), so no install step happens in this folder. It replaced the Framelink `figma-developer-mcp` manual, which was read-only with two tools.

The `figma-ds-cli` (see [`../figma-cli/`](../figma-cli/)) remains the primary surface. Figma's official remote server is a second MCP route, but only natively in runtimes on Figma's OAuth allowlist; it cannot run through Code Mode. [`../../references/mcp-wiring.md`](../../references/mcp-wiring.md) gives the route choice per runtime.

---

## 2. QUICK START

1. Put a Figma personal access token in `.env` as `figma_FIGMA_ACCESS_TOKEN` (scopes in [`../../assets/env-template.md`](../../assets/env-template.md)).
2. In Figma Desktop, import `~/.figma-console-mcp/plugin/manifest.json` once through **Plugins > Development > Import plugin from manifest...**, then run the plugin in the file.
3. Restart the runtime, then confirm the manual through Code Mode:

```ts
const tools = await search_tools({ task_description: "figma status variables", limit: 10 });
const info = await tool_info({ tool_name: "figma.figma.figma_get_status" });
```

Expected result: `tool_info()` returns a schema and `Access as: figma.figma_figma_get_status(args)`.

---

## 3. CONFIGURATION

| Option | Value | Notes |
|---|---|---|
| Manual name | `figma` | Set in `.utcp_config.json` |
| Transport | stdio, `npx -y figma-console-mcp@latest` | No local vendoring |
| `FIGMA_TOOLSETS` | `all` | Lists all 155 tools at start; Code Mode does not refresh on `tools/list_changed` |
| `.env` key | `figma_FIGMA_ACCESS_TOKEN` | Code Mode prefixes every manual's env vars with the manual name |
| Call syntax | `figma.figma_<tool>` | Upstream names start with `figma_`, so calls read `figma.figma_figma_get_status` |
| Plugin | Desktop Bridge, WebSocket on ports 9223 to 9232 | Needed for writes, non-Enterprise variable reads and live status |

---

## 4. TROUBLESHOOTING

| What You See | Cause | Fix |
|---|---|---|
| `Variable 'figma_FIGMA_ACCESS_TOKEN' not found` | The prefixed key is missing from `.env` | Add `figma_FIGMA_ACCESS_TOKEN`, then restart the runtime |
| Only about 30 `figma` tools are listed | `FIGMA_TOOLSETS` is not `all` | Set it to `all` in the manual's `env` |
| `figma_get_status` shows `transport.active: "none"` | The Desktop Bridge plugin is not running in the file | Run the plugin; re-import the manifest after a plugin update |

---

## 5. RELATED RESOURCES

### Related Documents

| Document | Purpose |
|---|---|
| [`../figma-cli/README.md`](../figma-cli/README.md) | The primary CLI transport |
| [`../../references/mcp-wiring.md`](../../references/mcp-wiring.md) | The three routes, the route choice per runtime, and call examples |
| [`../../SKILL.md`](../../SKILL.md) | Runtime contract for the mcp-figma skill |

### Source

- npm: [`figma-console-mcp`](https://www.npmjs.com/package/figma-console-mcp)
- GitHub: [southleft/figma-console-mcp](https://github.com/southleft/figma-console-mcp)
