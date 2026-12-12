#!/usr/bin/env bash
# ───────────────────────────────────────────────────────────────
# COMPONENT: MCP-FIGMA UTCP SNIPPETS
# ───────────────────────────────────────────────────────────────
# Print the OPTIONAL Code Mode wiring for the figma-console-mcp manual.
# PRINTS ONLY, never edits .utcp_config.json or .env. Figma's official remote
# server cannot run through Code Mode: its OAuth allowlist rejects the client.

set -euo pipefail

cat <<'EOF'
== Optional Figma MCP via Code Mode (figma-console-mcp), print only ==

This project ships a Code Mode manual named "figma" (figma-console-mcp).
If it is missing from .utcp_config.json, add this entry under manual_call_templates[]:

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

Then add the token to .env (Code Mode PREFIXES the variable with the manual name):

  figma_FIGMA_ACCESS_TOKEN=figd_your_token_here

Token scopes (Read unless noted): File content, File versions, Library content,
Library assets, Comments (Read and write), Current user, Variables (Enterprise only).

Write tools need the Desktop Bridge plugin running in the Figma file. Import once:
  Figma Desktop -> Plugins -> Development -> Import plugin from manifest...
  select ~/.figma-console-mcp/plugin/manifest.json (npx figma-console-mcp --print-path)

Verify in Code Mode (do not guess tool names):
  search_tools({ task_description: "figma status variables", limit: 10 })
  tool_info({ tool_name: "figma.figma.figma_get_status" })

Call pattern (naming = {manual}.{manual}_{tool}; upstream tools start with figma_):
  call_tool_chain({ code: `
    const status = await figma.figma_figma_get_status({ probe: true });
    return { status };
  ` })

This script changed nothing. Edit .utcp_config.json / .env yourself after review.
EOF
