---
title: Figma Code Mode Env Template - prefixed token line
description: The single prefixed .env line and the token scopes for the figma-console-mcp manual used by this project's Code Mode.
trigger_phrases:
  - "figma env template"
  - "figma access token prefixed"
  - "figma code mode token"
  - "figma_figma_access_token env"
importance_tier: normal
contextType: implementation
version: 1.1.0.0
---

# Figma Code Mode Env Template - prefixed token line

Open this when you set up the Code Mode `figma` manual, because the manual does not register until the token exists in the prefixed form Code Mode expects.

---

## 1. OVERVIEW

### Purpose

The `figma-ds-cli` needs no Figma token, since it drives the live Figma Desktop session. This line is for the Code Mode `figma` manual, which runs `figma-console-mcp` and reads a Figma personal access token.

### Usage

Create the token, copy the line below into the project `.env`, replace the placeholder and never commit `.env`. The manual entry that consumes this key lives in [utcp-figma-manual.md](./utcp-figma-manual.md).

---

## 2. TOKEN SCOPES

Create the token in Figma (help article: Manage personal access tokens). Scopes, all Read unless noted:

- File content
- File versions
- Library content
- Library assets
- Comments (Read and write)
- Current user
- Variables (Enterprise only, optional)

The token is shown once at creation and starts with `figd_`.

---

## 3. ENV LINE

**Key Points**:
- Code Mode prefixes env vars with `{manual_name}_`. The manual is `figma`, so the key MUST be `figma_FIGMA_ACCESS_TOKEN`.
- An older `figma_FIGMA_API_KEY` line belonged to the replaced Framelink manual and is no longer read.
- Keep credentials out of version control and out of user-facing output.

**Template** (add to `.env`):

```bash
# Figma (figma-console-mcp; Code Mode prefixes env vars with the manual name "figma")
figma_FIGMA_ACCESS_TOKEN=figd_your_token_here
```

---

## 4. VERIFY

Confirm the key exists without printing its value:

```bash
grep -c '^figma_FIGMA_ACCESS_TOKEN=' .env   # prints 1 when the key is present
```

A missing key surfaces the Code Mode error "Variable 'figma_FIGMA_ACCESS_TOKEN' ... not found" and the `figma` manual does not register.

---

## 5. RELATED RESOURCES

- [utcp-figma-manual.md](./utcp-figma-manual.md) - The paste-ready `.utcp_config.json` manual entry that consumes this key.
- [mcp-wiring.md](../references/mcp-wiring.md) - The three Figma routes and the Desktop Bridge plugin setup.
