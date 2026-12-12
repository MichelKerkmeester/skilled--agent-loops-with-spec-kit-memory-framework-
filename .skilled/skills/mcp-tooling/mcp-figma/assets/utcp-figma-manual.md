---
title: Figma Code Mode Manual - figma-console-mcp snippet
description: Paste-ready .utcp_config.json manual entry plus .env note for the figma-console-mcp server via Code Mode, the Figma route every runtime shares.
trigger_phrases:
  - "figma code mode manual"
  - "figma-console-mcp utcp config"
  - "figma console mcp snippet"
  - "figma mcp env key"
importance_tier: normal
contextType: implementation
version: 1.1.0.0
---

# Figma Code Mode Manual - figma-console-mcp snippet

Open this when the `figma` manual is missing from `.utcp_config.json` or still points at the old Framelink server. It is the config entry to paste in, together with the `.env` key the server reads.

---

## 1. OVERVIEW

### Purpose

The mcp-figma skill works fully with the `figma-ds-cli` alone. This asset is for the Code Mode route: Southleft's `figma-console-mcp` in local stdio mode, which reads and, with its Desktop Bridge plugin running in Figma, writes. It is the one Figma MCP route that works in every runtime, because Figma's official remote server rejects Code Mode's OAuth client (see [mcp-wiring.md](../references/mcp-wiring.md) Section 3).

### Usage

Add the manual object below to the `manual_call_templates` array of `.utcp_config.json`, put the prefixed key in `.env` (see [env-template.md](./env-template.md)), import the Desktop Bridge plugin once, then restart the runtime. Calls are `figma.figma_<tool>` through `call_tool_chain()`, and because upstream names start with `figma_`, a call reads `figma.figma_figma_get_status`. Discover with `search_tools()` / `tool_info()` before invoking.

---

## 2. UTCP MANUAL ENTRY

**Key Points**:
- Manual `name` is `figma`, so the call namespace is `figma.figma_<tool>` and the env prefix is `figma_`.
- Transport is `stdio`, launched on demand through `npx -y figma-console-mcp@latest`.
- The token is referenced as `${FIGMA_ACCESS_TOKEN}` and supplied in `.env` as `figma_FIGMA_ACCESS_TOKEN`.
- `FIGMA_TOOLSETS` is `all` so Code Mode sees all 155 tools at start. Code Mode does not refresh on `tools/list_changed`, so the default core set (30 tools) would hide the rest.

**Template** (add to `manual_call_templates` in `.utcp_config.json`):

```json
{
  "name": "figma",
  "call_template_type": "mcp",
  "config": {
    "mcpServers": {
      "figma": {
        "transport": "stdio",
        "command": "npx",
        "args": ["-y", "figma-console-mcp@latest"],
        "env": {
          "FIGMA_ACCESS_TOKEN": "${FIGMA_ACCESS_TOKEN}",
          "FIGMA_TOOLSETS": "all"
        }
      }
    }
  }
}
```

**Field Guidelines**:

**`name`**:
- Manual namespace. Keep it `figma` so calls resolve as `figma.figma_<tool>` and env vars resolve as `figma_<VAR>`.

**`args`**:
- `["-y", "figma-console-mcp@latest"]` runs the server in local mode over stdio. `-y` avoids an interactive npx prompt. No `--stdio` flag is needed.

**`env.FIGMA_ACCESS_TOKEN`**:
- References `${FIGMA_ACCESS_TOKEN}`. Code Mode prefixes it with the manual name, so the `.env` key is `figma_FIGMA_ACCESS_TOKEN`.

**`env.FIGMA_TOOLSETS`**:
- A literal value, not a variable reference, so it needs no `.env` entry.

---

## 3. .ENV NOTE

**Key Points**:
- With manual `figma`, the `.env` key is `figma_FIGMA_ACCESS_TOKEN` (not bare `FIGMA_ACCESS_TOKEN`).
- The value is a Figma personal access token with the scopes listed in [env-template.md](./env-template.md).
- Never commit `.env`, and never paste the token into user-facing output.

**Template** (add to `.env`):

```bash
# Figma (Code Mode prefixes env vars with the manual name "figma")
figma_FIGMA_ACCESS_TOKEN=figd_your_token_here
```

---

## 4. CALL EXAMPLE

**Discover first, then call** through Code Mode's `call_tool_chain()`:

```typescript
call_tool_chain({
  code: `
    // 1) Is the Desktop Bridge plugin connected?
    const status = await figma.figma_figma_get_status({ probe: true });
    // 2) Read variables from a file (schema confirmed with tool_info first).
    const vars = await figma.figma_figma_get_variables({
      fileUrl: "https://www.figma.com/design/FILE_KEY/Name"
    });
    return { status, vars };
  `,
  timeout: 120000
});
```

Write tools such as `figma.figma_figma_execute` and `figma.figma_figma_create_variable` need the plugin running and follow the skill's MUTATING gate. Delete tools need an explicit target and a rollback first.

---

## 5. RELATED RESOURCES

- [env-template.md](./env-template.md) - The prefixed `.env` line and token scopes.
- [mcp-wiring.md](../references/mcp-wiring.md) - The three Figma routes, the route choice per runtime, the plugin setup and the call syntax.
