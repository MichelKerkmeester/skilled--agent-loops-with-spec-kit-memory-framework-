---
title: "Optional MCP Context Pull - Worked Walkthrough"
description: "Discovery-first walkthrough for the Code Mode figma manual (figma-console-mcp), mirroring playbook scenario MCP-001. Read-only and opt-in."
trigger_phrases:
  - "figma mcp example"
  - "pull design context example"
  - "figma console mcp discovery walkthrough"
version: 1.1.0.0
---

# Optional MCP Context Pull - Worked Walkthrough

## 1. OVERVIEW

The mcp-figma skill works fully with the CLI alone. This walkthrough covers the OPT-IN Code Mode route: reading Figma through the `figma` manual, which runs Southleft's `figma-console-mcp`. It mirrors playbook scenario MCP-001 and stays read-only end to end.

> Figma's official server is a native route in Claude Code and Codex, not a Code Mode one. See [`../references/mcp-wiring.md`](../references/mcp-wiring.md) Section 2 for the route choice per runtime.

---

## 2. PRECONDITIONS

- Code Mode is configured (`.utcp_config.json` contains the `figma` manual, stdio, `npx -y figma-console-mcp@latest`, `FIGMA_TOOLSETS=all`).
- A Figma personal access token is in `.env` as `figma_FIGMA_ACCESS_TOKEN`. Code Mode prefixes every manual's env vars with the manual name, so a bare `FIGMA_ACCESS_TOKEN` will NOT work.
- For a live status, the Desktop Bridge plugin runs in the open Figma file. Reads backed by the REST API work without it.
- Never paste the token into user-facing output.

Snippets to verify or (re)create the manual and the `.env` line: [`../assets/utcp-figma-manual.md`](../assets/utcp-figma-manual.md) and [`../assets/env-template.md`](../assets/env-template.md).

---

## 3. STEP 1: DISCOVER, NEVER ASSUME

Confirm the manual and its tool names live before relying on any of them (SKILL.md NEVER rule 6):

```typescript
// In Code Mode
const tools = await search_tools({ task_description: "figma variables design tokens", limit: 10 });
// expect names such as figma.figma.figma_get_variables

const info = await tool_info({ tool_name: "figma.figma.figma_get_variables" });
// expect a schema and "Access as: figma.figma_figma_get_variables(args)"
```

Naming is `figma.figma_<tool>`, and upstream names already start with `figma_`, so a call reads `figma.figma_figma_get_variables`.

---

## 4. STEP 2: PULL DESIGN CONTEXT (READ-ONLY)

```typescript
call_tool_chain({
  code: `
    const status = await figma.figma_figma_get_status({ probe: true });
    const vars = await figma.figma_figma_get_variables({
      fileUrl: "https://www.figma.com/design/FILE_KEY/Name"
    });
    return { ok: true, status, vars };
  `,
  timeout: 120000
});
```

Both calls are reads. Console write tools such as `figma_execute` change the document, so they follow the same gates as CLI writes: confirmation, explicit target, and a rollback for destructive tools.

---

## 5. FAILURE MODES

| What you see | Cause | Fix |
|---|---|---|
| No `figma` tools found | Manual not registered, or the token is missing so it did not register | Add the manual from [`../assets/utcp-figma-manual.md`](../assets/utcp-figma-manual.md) and the `.env` key, restart the session |
| `Variable 'figma_FIGMA_ACCESS_TOKEN' not found` | Bare or old key set instead of the prefixed key | Use `figma_FIGMA_ACCESS_TOKEN` in `.env` |
| `figma_get_status` shows `transport.active: "none"` | Desktop Bridge plugin not running | Run the plugin in the file |
| A `figma.figma_<tool>` call fails | Tool name assumed instead of discovered | Run `search_tools()` / `tool_info()` first |

Full wiring detail: [`../references/mcp-wiring.md`](../references/mcp-wiring.md). Scenario contract: [`../manual-testing-playbook/optional-mcp/framelink-discovery.md`](../manual-testing-playbook/optional-mcp/framelink-discovery.md).
