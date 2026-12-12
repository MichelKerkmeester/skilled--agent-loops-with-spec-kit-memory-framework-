# Enforce adapter inventory

Each row names the raw tool-input object the adapter already holds and the call it makes into the core.

| Runtime | File | Raw input | Core call |
|---------|------|-----------|-----------|
| Claude | `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs` | `payload.tool_input` (line 31) | `runEnforceGate` line 32 |
| Codex | `.skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-enforce.mjs` | `payload.tool_input`, patch text in `command`, `input` or `patch` (line 48) | `runEnforceGate` line 49 |
| Cursor | `.skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-enforce.mjs` | `payload.tool_input` (line 33) | `runEnforceGate` line 34 |
| Devin | `.skilled/skills/system-spec-kit/runtime/hooks/devin/spec-gate-enforce.mjs` | `payload.tool_input` (line 33) | `runEnforceGate` line 34 |
| DSH | `.skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-enforce.mjs` | `exec.arguments` (line 52) | `runEnforceGate` line 50 |
| Pi | `.skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-enforce.ts` | `event.input` (line 104) | `runEnforceGate` line 102 |
| Vibe | `.vibe/plugins/repo-guards/spec-gate.mjs` | `call.input` (line 64) | `runEnforceGate` line 62 |
| OpenCode | `.opencode/plugins/system-spec-gate.js` | `output.args` (line 264) | `evaluateMutation` line 270 |

OpenCode is the one adapter that calls `evaluateMutation` directly, so the core must read the tool input there and not only in `runEnforceGate`. Classify adapters and `gate-3-classifier.ts` do not consume the change.
