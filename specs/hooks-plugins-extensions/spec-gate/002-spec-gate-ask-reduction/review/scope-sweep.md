# Scope sweep

Seed terms from the packet docs, searched with fixed-string ripgrep over the system-spec-kit, .opencode/plugins and .vibe/plugins doc surfaces.

| Seed term | Files matched |
|---|---|
| SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES | runtime/hooks/lib/spec-gate/README.md |
| SPEC GATE: bound | AGENTS.md, SKILL.md, runtime/hooks/lib/spec-gate/README.md |
| trivial-skip | runtime/hooks/lib/spec-gate/README.md, SKILL.md |
| runEnforceGate | runtime/hooks/README.md, runtime/tests/hooks/README.md |
| spec-gate-core.mjs | 18 READMEs and references, including references/config/environment-variables.md, runtime/ENV-REFERENCE.md, manual-testing-playbook/plugins-and-hooks/spec-mutation-gate-enforce.md |

| Dropped term | Reason |
|---|---|
| worktree binding | no match on the surface |

| Added file | Terms |
|---|---|
| .skilled/skills/system-spec-kit/references/config/environment-variables.md | spec-gate-core.mjs (env switch documentation surface) |
| .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md | spec-gate-core.mjs (env switch documentation surface) |
| .skilled/skills/system-spec-kit/runtime/hooks/README.md | runEnforceGate, spec-gate-core.mjs |
| .skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/spec-mutation-gate-enforce.md | spec-gate-core.mjs |
