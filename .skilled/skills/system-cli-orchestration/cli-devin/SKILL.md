---
name: cli-devin
description: "Devin CLI executor for Cognition-backed coding, cloud handoff, subagent delegation, and cross-AI validation."
allowed-tools: [Bash, Read, Glob, Grep]
version: 1.5.0.0
---

# Devin CLI Orchestrator - Cross-AI Task Delegation

> **CRITICAL — SELF-INVOCATION PROHIBITED**
>
> This skill dispatches to the Cognition CLI binary (`devin`). If the agent currently reading this skill is itself running inside Devin (detection signals listed in [`ROUTER.md`](./ROUTER.md) §3), the skill MUST refuse to load and return the documented error message instead of generating any `devin` invocation.
>
> A running CLI skill never dispatches itself. The cli-X skills are for **cross-AI delegation only** — never self-invocation.

Orchestrate Cognition's Devin CLI for tasks that benefit from a second AI perspective, Cognition's SWE-2.1 model at the effort tier the task needs, subagent delegation with `run_subagent`, cloud handoff via `/handoff`, or parallel code generation.

**Core Principle**: Use Devin for what it does best. Delegate, validate, integrate. The calling AI stays the conductor.

---

## 1. WHEN TO USE

### Activation Triggers

- **Cross-AI Validation** — code review second perspective, security audit alternative analysis, bug detection, independent implementation attempts.
- **Cloud Handoff** — long-running tasks, complex refactors, CI-like validation, browser-dependent workflows offloaded to a cloud Devin session via `/handoff`.
- **Subagent Delegation** — specialized profile matches (`subagent_explore`, `subagent_general`, custom `.devin/agents/[name]/AGENT.md` profiles), parallel task processing through Devin's native subagent system.
- **SWE-2.1 Dispatch** — tasks that specifically want Cognition's SWE-2.1, the only model family this skill dispatches, with the effort tier selected per-dispatch with `--model`.
- **Parallel Code Generation** — offloading generation, simultaneous code generations, background docs/test generation through subagents.
- **Specialized Generation** — explicit Devin requests, test suite generation, code translation, batch documentation, visual input via clipboard paste or `@` file mentions.

### When NOT to Use

- **You ARE Devin already.** If your runtime is Devin (detection signal: `$DEVIN_PROJECT_DIR` env var set, `devin` in process ancestry, or credentials present at `~/.local/share/devin/credentials.toml` while a session is active), this skill refuses to load. Self-invocation creates a circular dispatch loop and burns tokens for no value.
- Simple, quick tasks where CLI overhead is not worth it, or tasks needing an immediate response (auth/network round-trips may delay).
- Context already loaded and understood by the current agent.
- Interactive refinement requiring the full-screen REPL (use `devin` directly instead).
- Tasks where Devin CLI is not installed.

---

## 2. SMART ROUTING

The hub's `cli-devin` mode signal routes a Devin CLI dispatch here when a request names `devin`, Cognition, an autonomous SWE dispatch, a cloud handoff or a subagent.

`references/cli-reference.md` and `assets/prompt-quality-card.md` load on every invocation; the hub `ROUTER.md` names the mode's first leaves.

Read [`ROUTER.md`](./ROUTER.md) before selecting skill-local resources; open only the matched files.

---

## 3. HOW IT WORKS

### Prerequisites

Install via `devin setup` (interactive wizard) or `curl -fsSL https://devin.ai/install | bash`.

cli-devin authenticates through **Devin account OAuth**. Run `devin auth login` and complete the browser flow (or `--force-manual-token-flow` for SSH/remote sessions).

Full install, auth, flag, permission-mode, session, and troubleshooting tables live in the ALWAYS-loaded [cli-reference.md](./references/cli-reference.md). This section keeps only the routing decisions and dispatch-critical gotchas.

### Execution Ownership

This packet owns user-facing routing, the `command -v devin` availability probe, prompt construction, and the self-invocation guard.

Research and review lineages delegate process construction and execution to the deep-loop runtime at `../../system-deep-loop/runtime/scripts/fanout-run.cjs`, using executor kind `cli-devin`. That runner accepts only the `research` and `review` loop types, so a single build or doc dispatch uses the child dispatch envelope in [providers-and-models.md](./references/providers-and-models.md) §5.

The runtime is the single Devin execution adapter. Do not add a packet-local wrapper, command builder, or spawn path. Direct `devin -p` snippets below are operator reference and manual-testing examples; research and review lineages use the shared runtime, and a one-shot dispatch uses the child envelope.

### Provider Auth Pre-Flight (Devin Account OAuth)

**MANDATORY before any first dispatch in a session.** cli-devin authenticates through Devin account OAuth only. If `devin auth login` has not been completed on this machine, a dispatch fails with an authentication error mid-round-trip. Run this check once per session, cache the result, and re-run it only if a dispatch fails with an auth error.

```bash
# One-shot pre-flight: capture Devin auth status for routing
DEVIN_AUTH=$(devin auth status 2>&1)
echo "$DEVIN_AUTH" | grep -qi "logged in" && DEVIN_AUTH_OK=1 || DEVIN_AUTH_OK=0
```

**Decision tree** (apply in order — first match wins):

| State | DEVIN_AUTH_OK | Action |
|-------|---------------|--------|
| OAuth ready | 1 | Proceed with `devin -p --model <model> --permission-mode <mode> -- "<prompt>"` |
| Not logged in | 0 | **ASK user** to run `devin auth login` — surface the command, do NOT dispatch. Never substitute a different auth method or skip the check. |

**User prompt template — not logged in:**

```
Devin is not authenticated on this machine. cli-devin uses Devin account OAuth only.
Run `devin auth login` (browser flow; or `devin auth login --force-manual-token-flow` for SSH/remote),
then confirm when login finishes — the skill will retry the original dispatch.
```

**Error-recovery contract.** If a dispatch returns an auth error after pre-flight passed (OAuth expired or revoked), invalidate the cache, rerun `devin auth login`, and re-check before retrying. Never substitute a model the user didn't approve.

### Default Invocation (Skill Default)

**Default model + permission mode**: `swe-2-1-max` · `dangerous` permission mode. The CLI's `swe` alias still resolves to the older SWE-2, so every dispatch names the full `swe-2-1-max` id.

```bash
devin -p \
  --model swe-2-1-max \
  --permission-mode dangerous \
  -- \
  "<prompt>"
```

> **Why `dangerous` is the default for implementation work.** Under `accept-edits` Devin may
> edit files but every other tool call is refused with
> `warning: rejected a tool call that requires confirmation`. In a non-interactive `-p` session
> there is nobody to confirm, so the dispatch cannot read a module to check an export, cannot
> grep, and cannot run the tests it was asked to run. The observed failure is not an error —
> it is a dispatch that spends its whole budget exploring, writes nothing, and exits 0. A
> caller who does not diff the worktree afterwards will read that as success.
>
> The marginal risk is smaller than the name suggests: `accept-edits` already grants arbitrary
> file modification, which is the destructive capability. `dangerous` adds the ability to run
> commands, which is what lets the executor verify its own work instead of handing back
> unverified edits. Use `auto` for read-only review, analysis, and research, where no
> elevation is needed.
>
> **`auto` is read-only, not tool-free.** It refuses any tool call that wants confirmation,
> and a shell command counts even when the command only reads. Observed on 2026-09-15: a
> crawl dispatched under `auto` decided on its own to run a `git` command to check state,
> was refused with `warning: rejected a tool call that requires confirmation`, and exited 0
> having reported almost nothing. A research dispatch that might shell out therefore needs
> `dangerous` with a read-only instruction in the prompt, and the caller diffs the worktree
> afterwards to confirm it wrote nothing. Reserve `auto` for a dispatch whose whole job is
> reading files.

**User override** (honor explicit user phrasing verbatim):

| User says | Resolve to |
|-----------|------------|
| (nothing specified) | `--model swe-2-1-max --permission-mode dangerous` |
| "Use swe high" / "Use swe xhigh" | `--model swe-2-1-high` / `--model swe-2-1-xhigh` `--permission-mode dangerous` |
| "Use swe low" / "Use swe medium" | `--model swe-2-1-low` / `--model swe-2-1-medium` `--permission-mode dangerous` |
| "Use swe max fast" / "ultrafast" | `--model swe-2-1-max-lightning --permission-mode dangerous` |
| "Use swe max priority" | `--model swe-2-1-max-priority --permission-mode dangerous` |
| "Use swe accept-edits" | `--model swe-2-1-max --permission-mode accept-edits` |
| "Use autonomous sandbox" | `--sandbox --permission-mode autonomous` |

> **Fan-out fallback:** a deep-loop lineage that pins no model runs **SWE 2.1 Max**. The family is named here on purpose, without a version or an effort tier, so this line does not go stale when the family ships a point release; the runner resolves the current id. A drift test keeps the two in the same family.

Honor the dimensions the user names. Otherwise the model stays `swe-2-1-max` and the permission mode stays `dangerous`.

### Model Selection

Default `swe-2-1-max`. Switch per-dispatch with `--model <name>`; there is no headless reasoning-effort flag, so the effort tier is picked through the model id and autonomy through `--permission-mode`.

The roster is one family, **SWE-2.1**, 262K context, in 18 ids:

- **Free effort tiers**: `swe-2-1-low`, `swe-2-1-medium`, `swe-2-1-high`, `swe-2-1-xhigh`, `swe-2-1-max`, and the bare `swe-2-1`.
- **Ultrafast (paid)**: the same six with a `-lightning` suffix, e.g. `swe-2-1-max-lightning`, and the bare `swe-2-1-lightning`.
- **Priority (paid)**: the same six with a `-priority` suffix, e.g. `swe-2-1-max-priority`, and the bare `swe-2-1-priority`.

Full roster, prices and the permission-mode lever in [references/providers-and-models.md](references/providers-and-models.md).

**Selection Strategy**: default `swe-2-1-max` for reasoning-heavy and everyday work, `swe-2-1-high` or `swe-2-1-medium` for routine generation and review, `swe-2-1-low` for quick edits and lookups. Add `-lightning` only when latency matters more than cost. Per-task rationale table: [cli-reference.md](./references/cli-reference.md) §5.

### Devin Subagent Delegation

The calling AI is the conductor. Devin's `run_subagent` tool spawns independent workers that share tools and codebase context but operate in their own conversation chain.

Two built-in profiles (`subagent_explore` read-only, `subagent_general` full-access) plus custom `.devin/agents/[name]/AGENT.md` profiles shape HOW Devin processes the subtask.

Full roster and invocation patterns: [agent-delegation.md](./references/agent-delegation.md).

| Task Type | Profile | Model |
|-----------|---------|-------|
| Read-only codebase exploration | `subagent_explore` | Devin's cheap default subagent model |
| General-purpose code changes | `subagent_general` | Same as parent agent |
| Custom specialized worker | `.devin/agents/[name]/AGENT.md` | Pinned in AGENT.md or default |

Subagents run foreground (parent pauses) or background (parallel, auto-deny unapproved tools). The `run_subagent` tool takes a profile, not a model — to pin a model on a write-capable subagent, use a custom AGENT.md with a `model:` field.

### Devin Skills, Rules, and Native Agent Profiles

Devin discovers the skills and rules already in the repository, and this packet adds no adapter for either.

A session loads the checkout's root `AGENTS.md`, cut at Devin's fixed 16,384-byte limit per rule file, because `.devin/config.json` turns the Claude import off.

The live `devin skills list` and `devin rules list` output is recorded in [agent-delegation.md](./references/agent-delegation.md) §10.

#### Agent Roster Parity

All 11 repo agents are dispatchable through `run_subagent`: `ai-council`, `code`, `context`, `debug`, `deep-research`, `deep-review`, `design`, `markdown`, `orchestrate`, `prompt-improver`, `review`. A live roster probe lists them alongside Devin's own `subagent_explore` and `subagent_general`.

Each `.devin/agents/<name>/AGENT.md` is a **symlink** to the canonical `.claude/agents/<name>.md`, matching the discovery-mirror precedent already used for `.claude/hooks/` and `.codex/hooks/`. One source of truth, so a mirror can never drift from the agent it mirrors.

This works because Devin's failure with Claude-format agents is a *discovery-path* limitation, not a *format-parsing* one: the same file Devin ignores at `.claude/agents/<name>.md` registers correctly once reachable at Devin's own `.devin/agents/<name>/AGENT.md` path -- Claude's `tools:` frontmatter field is accepted as-is, so no per-agent translation to `allowed-tools:` is needed.

Invoke by naming the profile explicitly:

```bash
command -v devin
devin --permission-mode bypass -p \
  "Use the review subagent to review the current diff for correctness, security, and repository-convention consistency. Cite file paths and line numbers." \
  2>&1
```

The experimental native profile format ([docs.devin.ai/cli/subagents](https://docs.devin.ai/cli/subagents)) and its YAML fields are in [agent-delegation.md](./references/agent-delegation.md) §5.

#### Installed-Version Findings

Devin `3000.2.17` does not import `.claude/agents/*.md` as its docs claim, so the `.devin/agents/<name>/AGENT.md` symlinks above exist, and it has no command-file system. The probes behind both findings are in [agent-delegation.md](./references/agent-delegation.md) §10.

### Cloud Handoff

Devin's unique `/handoff` command transfers the current session to a cloud Devin session with its own VM, shell, browser, and full repo access. Use for long-running tasks, complex refactors, CI-like validation, browser-dependent workflows, and parallel execution. Full mechanics and state transfer: [cloud-handoff.md](./references/cloud-handoff.md).

### Dispatch-Critical Gotchas

The full flag glossary, permission modes, unique capabilities (`/handoff`, `run_subagent`, `devin mcp`, session resume/continue, `--sandbox`), essential command examples, and troubleshooting table are in the ALWAYS-loaded [cli-reference.md](./references/cli-reference.md). Four gotchas that silently break a dispatch and must be honored at routing time:

- **`devin -p` is non-interactive and exits after one turn** — it prints the response to stdout and exits. For multi-turn work, use `devin -c` (continue) or `devin -r <session-id>` (resume). Do not expect a REPL from `-p`.
- **`--permission-mode` defaults to `auto` (read-only auto-approve).** File-modification tasks silently prompt or no-op without elevated mode.
  - Pass `--permission-mode dangerous` whenever the task requires edits.
  - `accept-edits` is only half a grant. It permits writes but refuses the reads and commands an implementer needs, so a dispatch under it can burn its whole budget and exit 0 having written nothing.
  - The `--sandbox` flag selects `autonomous` mode, the only mode available in sandbox sessions.
- **`devin -p` rejects MCP tool calls under `auto`/`accept-edits`** (and `smart` may be unavailable). When a least-privilege MCP allowlist is preferable to blanket elevation, grant it in a machine-local config:
```json
// .devin/config.local.json
{ "permissions": { "allow": ["mcp__<server>__*"] } }
```
Then `auto`/`accept-edits` auto-approve exactly those MCP tools; reserve `dangerous` for throwaway isolated runners.
- **Always pass `--model` explicitly in scripts** — omitting it relies on the caller's `~/.config/devin/config.json` default, which may be a different model. Explicit means reproducible regardless of who runs it.
- **The `swe` alias is not SWE-2.1** — `devin models list` shows `aliases: swe` under the older SWE-2 family, and SWE-2.1 has no alias. Always name the full id, e.g. `swe-2-1-max`. `devin models list` is the authority for every id and its display name; this document's roster is a convenience copy.
- **The picker's "Ultrafast" is the `-lightning` suffix** — the TUI labels `swe-2-1-max-lightning` as "SWE-2.1 Ultrafast Max", so an operator asking for "fast" or "ultrafast" means a `-lightning` id. The `-priority` ids are a separate paid lane.
- **A free-tier model still dispatches when the Pro quota reads 0%** — the six SWE-2.1 effort ids without a suffix are billed as Free, and a free-tier dispatch succeeded with `Pro · 0% remaining` showing in the TUI. Quota exhaustion gates the paid `-lightning` and `-priority` ids, so do not abandon a dispatch on the quota banner alone; probe with a trivial read-only call first.
- **`devin --help` is NOT the authoritative `--permission-mode` enum.** It prints 4 values; the binary accepts 8.
  - Canonical set with aliases: `normal` (`auto`), `accept-edits`, `smart`, `dangerous` (`yolo`, `bypass`), `autonomous` (requires `--sandbox`).
  - Do not "correct" a mode value in this skill because help omits it. That conclusion is wrong and has been reached before.
  - Probe instead: `devin --permission-mode <value> --prompt-file /nonexistent` (exit 2 = rejected, exit 1 = accepted).
  - The enum also moves between releases, so re-probe after an upgrade rather than trusting either help or this line.
- **Use `--` before every print-mode prompt** — `devin -p -- "list all TODO comments"` prevents the prompt from being parsed as CLI flags. The prompt must follow the separator, or load it with `--prompt-file`.

---

## 4. RULES

### ✅ ALWAYS

1. Verify Devin CLI is installed before first invocation (`command -v devin`).
2. Delegate research and review lineages to `../../system-deep-loop/runtime/scripts/fanout-run.cjs` with executor kind `cli-devin`. It rejects every other loop type, so a single build or doc dispatch uses the child dispatch envelope in [providers-and-models.md](./references/providers-and-models.md) §5. Never build a second adapter in this packet.
3. Use `--permission-mode auto` for review/analysis/research, and `--permission-mode dangerous` for code generation and file modification. `devin -p` itself defaults to `auto`, so omitting the flag causes a silent no-op on edit tasks.
    Prefer `dangerous` over `accept-edits` for any task that must read files or run its own verification; `accept-edits` refuses those calls and the dispatch fails silently.
4. Validate Devin-generated code (XSS, injection, eval, syntax checks via `node --check`, `tsc --noEmit`, etc.) before applying.
5. Capture stderr (`2>&1`) so rate-limit messages and errors surface.
6. **Redirect devin stdin from `/dev/null` on EVERY non-interactive dispatch**, not only inside a `while read` loop, the condition this rule used to name and the reason it was skipped.
    Pattern: `devin -p -- "$PROMPT" > "$LOG" 2>&1 </dev/null &`. Without `</dev/null`, the backgrounded devin process inherits the loop's stdin and silently consumes the remaining lines.
    See `references/integration-patterns.md#background-execution` → "Silent Stdin Consumption".
7. **Specify model + permission mode explicitly** — never rely on caller environment. Default: `--model swe-2-1-max --permission-mode dangerous`. Honor user overrides verbatim. Drop to `swe-2-1-medium` or `swe-2-1-low` for quick, cheap work.
8. Route to the appropriate subagent profile when the task matches a specialization (see Section 3 routing table); use `subagent_explore` for read-only research, `subagent_general` for code changes.
9. **Pass the spec folder to the delegated agent** in the prompt: if the calling AI has an active Gate-3 spec folder, include `Spec folder: <path> (pre-approved, skip Gate 3)`. If none, ASK the user before delegating — the delegated agent cannot answer Gate 3 in non-interactive `-p` mode.
10. **Prompt construction & model-craft (cli-* family precedence).** Compose every dispatch prompt via the 2-tier rule canonical in `../../sk-prompt/assets/cli-prompt-quality-card.md`:
    1. **Fast path (default).** Build from the local `assets/prompt-quality-card.md`, which delegates the framework table + CLEAR check to the canonical card.
    2. **Deep path (escalation).** Dispatch `@prompt-improver` via the Task tool (never load full `sk-prompt` inline) when any canonical **Tier 2** trigger applies — the trigger list lives in `../../sk-prompt/assets/cli-prompt-quality-card.md` under "Tier 2 — Deep path"; do not re-enumerate it here.
11. **Never inject user-level voice/personalization content into AI-orchestrated Devin delegations.** Devin CLI reads user-level rules from `~/.config/devin/` and project `.devin/` config. When an AI delegates via `devin -p`, the calling AI's own voice rules govern the response. Do NOT read user config and paste into delegation prompts.
    Keep delegations focused on task/model/permission-mode/(spec-folder pre-approval). If the user asks how to make Devin sound more like another tool in *their own* sessions, point to `~/.config/devin/config.json`, not any repo asset.
12. **Code Standards Loading (surface-aware contract)** — When dispatching for code review or code generation, instruct the dispatched session to:
    1. load `sk-code`;
    2. let `sk-code` emit a surface tag matching the detected stack from markers and target files;
    3. load the selected surface resources and run its verification commands;
    4. add `code-review` only for formal findings-first review output.
    Fallback: if the surface cannot be determined confidently, ask for the runtime surface and verification command set. NEVER hardcode obsolete sibling code skills in dispatch prompts.
13. **Design Standards Loading (measured-reference contract)** — When dispatching for design or UI work, instruct the dispatched session to:
    1. load `sk-design-md-generator`;
    2. extract a measured Style Reference DESIGN.md from the live source before building UI, with named color tokens, type scale, components, Quick-Start CSS/Tailwind;
    3. build against those measured tokens and run the extraction's validate step to confirm hex/section fidelity.
    Fallback: if there is no live source to measure, ask for the reference URL or the exact tokens to build against. NEVER treat `mcp-figma` or `sk-design-md-generator` as a taste, visual-direction, or critique authority. The extraction measures real CSS, it does not judge design.
14. **Pass the design reference manifest to the dispatched session.** When dispatching design or UI work, inline a `DESIGN_DISPATCH_MANIFEST v1` block in the prompt. The child cannot resolve skill paths, so the manifest travels in the payload, not by reference.
    It carries `styleReferenceExtracted` true, the live `source` that was measured, the measured design tokens / type scale / components the child must build against, `loadedFiles`, and `proofDemandBack`.
    If the manifest cannot be assembled, because no Style Reference was extracted or there is no live source to measure, ASK before launching the child rather than starting a silent design dispatch. The child returns the demanded proof; the parent reconciles it on the return path.
15. **Single-dispatch discipline (operator-gated, session-scoped).** Default: launch ONE cli-* dispatch at a time across the cli-* family (cli-devin, cli-codex, cli-claude-code, cli-opencode, cli-cursor). Wait for the dispatched agent's work to return, verify outputs exist, then SIGKILL only the dispatch THIS skill started.
    - Capture the PID at launch (`devin -p -- ... & DEVIN_PID=$!`) and kill that captured PID directly plus its own orphan children (`kill -9 "$DEVIN_PID" 2>/dev/null; pkill -9 -P "$DEVIN_PID" 2>/dev/null`), then apply the same PID-scoped `gtimeout` cleanup.
    - **Never use a blanket `pkill -9 -f "devin -p"` pattern.** It kills EVERY running `devin` process on the machine, including the operator's unrelated devin sessions.
    - Only launch the next dispatch (this skill OR a sibling) after the prior one is dead and RSS has dropped.
    - **Within a deep-flow session** (deep-review / deep-research): the operator authorizes the whole multi-iteration session at start. Iterations chain back-to-back with kill-between as the safety mechanism, NOT a per-iteration confirmation prompt.
    - **Exception (cross-skill parallel)**: when the operator explicitly authorizes N parallel dispatches, run N concurrently, but still SIGKILL each by its own captured PID as its work returns.
16. **Set `AI_SESSION_CHILD=1` in the dispatched child's env AND state the exemption in the prompt.** The variable makes the waiver true; it does not make it observable.
    The reader being waived is a model, and a model cannot see an environment variable, so a child given only the variable still stops to ask the documentation-scope question and writes nothing, at exit code zero.
    Copy the preamble from [`shared/references/child-dispatch-preamble.md`](../shared/references/child-dispatch-preamble.md) to the top of every non-interactive prompt.
    The variable also matters for the per-session worktree wrapper (`.skilled/bin/worktree-session.sh`). A dispatched `devin -p` is an orchestrated sub-session, not a new top-level session, so it must SHARE the parent's worktree, not allocate its own.
    The wrapper checks `AI_SESSION_CHILD` (plus a `git --git-common-dir` structural backstop) and exec's in place when set.
    Pattern: `AI_SESSION_CHILD=1 devin -p -- ... </dev/null`. Harmless when the wrapper is not in use. See `.skilled/bin/README.md` → "Worktree session isolation".

17. **Agent-persona injection (attach identity, not just the task).** Every dispatch composes `{resolved agent persona + task prompt}` — never a bare task.
    - Resolve the persona from the ACTIVE runtime's agent directory per AGENTS.md §9 (`.skilled/agents/<name>.md`, `.claude/agents/<name>.md`, etc. — never hardcode one runtime).
    - Map each subtask to the RIGHT agent (`code`→code, `review`→review, `design`→design, research→`deep-research`, docs→`markdown`), not one default.
    - **Devin has a native persona surface:** dispatch via `run_subagent` naming the resolved profile (`.devin/agents/<name>/AGENT.md` mirrors all 11 canonical agents; see "Agent Roster Parity"). Native resolution satisfies the rule.
    - On a bare top-level `devin -p` that names no subagent, **INLINE** the persona block into the payload using the same in-payload pattern as the `DESIGN_DISPATCH_MANIFEST` (Rule 14). The child cannot resolve agent paths by reference.
    - A persona-less dispatch runs the leaf as a generic assistant, silently dropping the agent's tool-scope, verification gates, and output contract.
    Canonical contract: `../../sk-prompt/assets/cli-prompt-quality-card.md` "Persona Injection"; native precedent: `orchestrate.md` "Agent Loading Protocol". Rare exceptions (native surface used, focused summary for a small-context model, pure-mechanical command) are declared at the dispatch site.

### ⛔ NEVER

1. Use `--permission-mode dangerous` in a task the user has not approved it for (full shell beyond workspace = damage risk). One explicit approval covers every dispatch in that task, the default invocation included, and a new task needs a new approval. `accept-edits` (workspace edits auto-approve) does not require pre-approval.
2. Trust Devin output blindly for security-sensitive code, send sensitive data (API keys, passwords, credentials) in prompts, or hammer the API with rapid sequential calls.
3. Use Devin for tasks where context is already loaded — direct action by the calling AI is faster.
4. Assume Devin output is correct without verification — cross-reference codebase and project standards.
5. Build or maintain a packet-local Devin execution adapter; the deep-loop runtime is the execution authority.

### ⚠️ ESCALATE IF

1. Devin CLI is not installed and user has not acknowledged (provide `devin setup` or install URL).
2. Rate limits are persistently exceeded (suggest checking the Devin account's plan and usage limits).
3. Devin output conflicts with existing code patterns (present both perspectives; user decides).
4. Task requires `--permission-mode dangerous` and the user has not approved it for this task (describe the risks and ask once for the whole task). `accept-edits` does not require escalation.
5. Cloud handoff is requested for a task involving sensitive data or production systems (confirm the cloud session's isolation and data handling before handing off).

### Memory Handback Protocol

When the calling AI needs to preserve session context from a Devin CLI delegation, run the canonical procedure: extract the `MEMORY_HANDBACK` section, build structured JSON, scrub secrets, then invoke `generate-context.js` via `--stdin`/`--json`/temp-file.

The continuity writer is the last step; nothing is handed to an index. Full procedure and caveats: [`system-spec-kit/references/cli/memory-handback.md`](../../system-spec-kit/references/cli/memory-handback.md). Devin-specific Memory Epilogue template: [assets/prompt-templates.md](./assets/prompt-templates.md) §12.

```bash
printf '%s' "$JSON_PAYLOAD" | node .skilled/skills/system-spec-kit/runtime/cli/dist/continuity/generate-context.js --stdin [spec-folder]
```

---

## 5. REFERENCES

### Core References

- [cli-reference.md](./references/cli-reference.md) - Complete CLI subcommands, flags, permission modes, and config reference
- [integration-patterns.md](./references/integration-patterns.md) - Cross-AI orchestration patterns and workflows
- [devin-tools.md](./references/devin-tools.md) - Built-in capabilities documentation (run_subagent, /handoff, MCP, session management, Fetch)
- [agent-delegation.md](./references/agent-delegation.md) - Subagent profile roster, routing table, and invocation patterns
- [cloud-handoff.md](./references/cloud-handoff.md) - /handoff cloud-handoff mechanics, use cases, and state transfer
- [providers-and-models.md](./references/providers-and-models.md) - The SWE-2.1 roster, tiers and defaults
- [manual-testing-playbook.md](./manual-testing-playbook/manual-testing-playbook.md) - 20-scenario Devin-native manual validation package

### Templates and Assets

- [prompt-templates.md](./assets/prompt-templates.md) - Copy-paste ready prompt templates for common tasks
- [prompt-quality-card.md](./assets/prompt-quality-card.md) - Fast-path prompt framework + CLEAR check (ALWAYS loaded)

### Shared (cli-* family)

- [shared-smart-router.md](../../system-spec-kit/references/cli/shared-smart-router.md) - Helper-function bodies for the smart router.
- [memory-handback.md](../../system-spec-kit/references/cli/memory-handback.md) - Canonical 7-step Memory Handback procedure.

### External

- [Devin CLI Documentation](https://docs.devin.ai/cli) - Official CLI documentation
- [Devin Web App](https://app.devin.ai) - Cloud session management and tracking

### Reference Loading Notes

- Load only references needed for current intent; [`ROUTER.md`](./ROUTER.md) is the single routing authority.
- `cli-reference.md` is ALWAYS loaded as baseline.

---

## 6. SUCCESS CRITERIA

### Task Completion

- Devin CLI invoked with correct subcommand, flags, model, and permission mode.
- Output captured, validated, and integrated appropriately; no security vulnerabilities introduced.
- Rate limits handled gracefully (retry or fallback strategy).
- Appropriate subagent profile and permission mode matched to task type (auto/accept-edits for review, accept-edits/dangerous for generation).
- Cloud handoff used when the task benefits from a VM, browser, or long-running execution.
- Orchestrated execution delegated to the shared deep-loop runtime without a packet-local adapter.

### Skill Quality

- All 8 sections present with the required H2 headings.
- Smart routing covers all intent signals with UNKNOWN_FALLBACK.
- Reference files provide deep-dive content without duplication.

---

## 7. INTEGRATION POINTS

### Framework Integration

This skill operates within the behavioral framework defined in [AGENTS.md](../../../../AGENTS.md).

Key integrations:
- **Gate 2**: Skill routing via `skill_advisor.py`
- **Tool Routing**: Per AGENTS.md Section 5 decision tree
- **Continuity**: Context preserved by `/speckit:save`, which writes through `generate-context.js`
- **Execution**: Shared deep-loop runtime (`../../system-deep-loop/runtime/scripts/fanout-run.cjs`)

**Tool roles**: Bash dispatches the CLI; Read/Glob/Grep validate output.

---

## 8. REFERENCES AND RELATED RESOURCES

The router discovers reference, asset, and script docs dynamically (Section 5 is the authored index). Start with the ALWAYS-loaded `references/cli-reference.md` and `assets/prompt-quality-card.md`, then load task-specific resources per Smart Routing.

Related skills: `cli-codex` for OpenAI-backed dispatch, `cli-claude-code` for extended reasoning, `cli-opencode` for full OpenCode runtime dispatch, `cli-cursor` for Composer/shared-editor-config dispatch, `sk-code` for code-quality contracts, `mcp-code-mode` for external MCP work, and `system-spec-kit` for packet handback.

