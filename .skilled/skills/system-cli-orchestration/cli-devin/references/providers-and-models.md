---
title: cli-devin Providers, Models & Invocation
description: The dedicated per-mode catalog of every model id, alias, default, permission-mode lever and dispatch shape reachable through the cli-devin mode.
trigger_phrases:
  - "devin providers and models"
  - "which model for devin dispatch"
  - "devin swe default model"
  - "devin permission mode effort lever"
  - "devin swe 2.1 effort tiers"
  - "devin model alias reference"
importance_tier: normal
contextType: implementation
version: 1.5.0.0
---

# cli-devin Providers, Models & Invocation

The single catalog of the models, aliases, defaults, permission-mode lever, and dispatch shapes the cli-devin mode can reach.

---

## 1. OVERVIEW

### Purpose

One place to answer "which model, which uid, which permission mode, how to dispatch" for cli-devin.

### When to Use
- Choosing a `--model <alias>` for a `devin -p` dispatch
- Mapping desired autonomy onto the `--permission-mode` lever (Devin has no headless reasoning-effort flag)
- Recalling the default model and the canonical non-interactive invocation shape

### Core Principle

This mode is backed by **Cognition's Devin CLI**, a single binary that fronts dozens of model families through family slugs, aliases, and model uids. cli-devin keeps one family in scope: **SWE-2.1**, at every effort tier Devin lists for it.

### Scope
This file enumerates the model/alias/default facts and the dispatch envelope. It does NOT own: the full `devin` flag surface, auth pre-flight, session and troubleshooting tables (see [cli-reference.md](./cli-reference.md)), per-model prompt-craft (see [../SKILL.md](../SKILL.md) §4 Rule 10), or the fan-out / model-enforcement runtime (see §6).

### Authority pointers
- Full CLI flags, subcommands, auth pre-flight, permission modes, troubleshooting → [cli-reference.md](./cli-reference.md)
- Dispatch envelope + failure-mode matrix → [integration-patterns.md](./integration-patterns.md)
- Live model ids on a given install → `devin models`

---

## 2. PROVIDERS & MODELS

Devin resolves models through a single backing service (Cognition). The value passed to `--model` is a family slug, an alias, or a full model uid. cli-devin dispatches one family, SWE-2.1, in the 18 uids `devin models list` printed for it on devin 3000.17.16. Model uids, context, and price are read live from that command.

### Cognition: SWE-2.1

Every uid has a 262K context. Sorted by lane, then by effort tier.

| Model uid | Lane | Effort | Price |
|-----------|------|--------|-------|
| `swe-2-1` | Standard | No tier suffix | Free |
| `swe-2-1-low` | Standard | Low | Free |
| `swe-2-1-medium` | Standard | Medium | Free |
| `swe-2-1-high` | Standard | High | Free |
| `swe-2-1-xhigh` | Standard | XHigh | Free |
| `swe-2-1-max` | Standard | Max. **The skill default** | Free |
| `swe-2-1-lightning` | Ultrafast | No tier suffix | $5 in · $0.5 cached · $25 out per 1M |
| `swe-2-1-low-lightning` | Ultrafast | Low | $5 in · $0.5 cached · $25 out per 1M |
| `swe-2-1-medium-lightning` | Ultrafast | Medium | $5 in · $0.5 cached · $25 out per 1M |
| `swe-2-1-high-lightning` | Ultrafast | High | $5 in · $0.5 cached · $25 out per 1M |
| `swe-2-1-xhigh-lightning` | Ultrafast | XHigh | $5 in · $0.5 cached · $25 out per 1M |
| `swe-2-1-max-lightning` | Ultrafast | Max | $5 in · $0.5 cached · $25 out per 1M |
| `swe-2-1-priority` | Priority | No tier suffix | $0.5 in · $0.05 cached · $2.5 out per 1M |
| `swe-2-1-low-priority` | Priority | Low | $0.5 in · $0.05 cached · $2.5 out per 1M |
| `swe-2-1-medium-priority` | Priority | Medium | $0.5 in · $0.05 cached · $2.5 out per 1M |
| `swe-2-1-high-priority` | Priority | High | $0.5 in · $0.05 cached · $2.5 out per 1M |
| `swe-2-1-xhigh-priority` | Priority | XHigh | $0.5 in · $0.05 cached · $2.5 out per 1M |
| `swe-2-1-max-priority` | Priority | Max | $0.5 in · $0.05 cached · $2.5 out per 1M |

### Notes on the roster
- Pass the full uid to `--model`, e.g. `--model swe-2-1-max`. SWE-2.1 has no alias, and the bare `swe` alias still resolves to the older SWE-2 family, so `--model swe-2-1-max` leaves this roster.
- `swe-2-1-max` is dispatch-verified: a direct `devin -p` call on devin 3000.17.16 returned the requested reply at exit 0 on 2026-12-12. The other 17 uids are list-verified only.
- The picker calls the `-lightning` lane "Ultrafast". A request for "fast" means a `-lightning` uid. The `-priority` lane is a separate paid lane.
- The bare `swe-2-1`, `swe-2-1-lightning` and `swe-2-1-priority` carry no tier name in the picker, so this catalog does not claim which effort they run at. Name a tier when the effort matters.
- Every other Devin family, including SWE-2, SWE-2 Flash, SWE-1.7, the `adaptive` router and the third-party models, is out of this skill's scope and rejected by the fan-out allowlist. `devin models list` still shows them.
- Subagents dispatched via `run_subagent` take a profile, not a model: `subagent_explore` runs on Devin's cheap default, `subagent_general` inherits the parent model. To pin a model on a write-capable subagent, use a custom `.devin/agents/<name>/AGENT.md` with a `model:` field.

---

## 3. DEFAULTS & QUICK INVOCATION

Dispatch this mode's default without opening any other file:

| Field | Value |
|-------|-------|
| Default model | `swe-2-1-max` |
| Default permission mode | `--permission-mode accept-edits` |
| Prompt separator | `--` before the print-mode prompt (required) |

If Devin is not authenticated (`devin auth status` not "logged in"), the mode ASKS the operator to run `devin auth login`. It never substitutes a different auth method or a model the user did not approve. See the auth pre-flight decision tree in [cli-reference.md](./cli-reference.md) §3.

```bash
devin -p \
  --model swe-2-1-max \
  --permission-mode accept-edits \
  -- \
  "<prompt>"
```

---

## 4. REASONING-EFFORT / THINKING LEVER

cli-devin has **no headless reasoning-effort flag**. There is no `--effort` equivalent for non-interactive `devin -p` dispatch, and OpenCode carries the level on the model id instead (`-m provider/model#<level>`). Two distinct levers stand in its place:

**1. Permission mode (`--permission-mode`), the autonomy lever.** This is what a dispatch actually controls: how much the agent may do without asking, not how hard it "thinks." Choose the least-permissive mode that lets the task complete.

| Mode | Flag | Behavior | Best for |
|------|------|----------|----------|
| Auto | `--permission-mode auto` | Auto-approves read-only tools and prompts for writes AND shell | Reading and summarising only (`devin -p` default). NOT a research crawl: see the warning below |
| Accept Edits | `--permission-mode accept-edits` | Auto-approves workspace edits + read-only, and prompts for shell | Code generation, refactoring (**skill default**) |
| Smart | `--permission-mode smart` | Auto-runs actions a fast model judges safe | Trusted workflows with judgment calls |
| Dangerous | `--permission-mode dangerous` | Auto-approves all tools without prompting | Full trust. **Requires explicit user approval** |

> **Headless, a prompt is a refusal.** `devin -p` defaults to `auto`, and in print mode there is
> nobody to answer a prompt, so the tool call is rejected and the run exits 0 having done nothing.
> That makes `auto` wrong for any task that must run a command, a research crawl included: observed
> 2026-09-15, a crawl dispatched on `auto` returned success with no findings. Use `auto` only when
> reading and summarising is genuinely the whole task. File modification needs `accept-edits` or
> higher for the same reason.

`--sandbox` is orthogonal containment, not a fifth permission mode. It enables Devin's OS sandboxing and does not select an additional `--permission-mode` value. Combine it with one of the four modes above when containment is required. This separation matches the live `devin --help` surface.

**2. Model thinking level, interactive only.** Some models support configurable reasoning depth, but it is **not exposed as a headless flag**. In an interactive REPL session, cycle the thinking level with `Alt+T` (macOS: `Opt+T`), or switch the interactive model with `/model <name>` / `Alt+T`. For non-interactive `-p` dispatch, choose the depth by picking the SWE-2.1 uid instead: `swe-2-1-max` or `swe-2-1-xhigh` for deep reasoning, `swe-2-1-high` or `swe-2-1-medium` for routine work, `swe-2-1-low` for minimal. The effort tier is baked into the uid, and so are the Ultrafast lane (`-lightning`) and the Priority lane (`-priority`). Neither is a separate flag.

---

## 5. HOW TO INVOKE

### Dispatch envelope (child / detached sessions)
When dispatching as a non-interactive child (spec-gate-neutralized worker), prefix the shared env, keep the `--` separator, and terminate stdin:

```bash
SYSTEM_SPEC_GATE_ENFORCE=0 AI_SESSION_CHILD=1 devin -p \
  --model swe-2-1-max --permission-mode accept-edits \
  -- "<prompt>" </dev/null > stdout.log 2> stderr.log
```

- `SYSTEM_SPEC_GATE_ENFORCE=0 AI_SESSION_CHILD=1`: neutralizes the spec-gate for a bound child worker so it does not stall waiting on an interactive Gate-3 answer, and marks the dispatch as an orchestrated sub-session so the worktree wrapper shares the parent worktree (SKILL.md §4 rules 15–16).
- `--` before the prompt is REQUIRED. Without it the prompt can be parsed as CLI flags.
- `</dev/null` is REQUIRED before stdout/stderr redirects (and inside any `while read` loop). `devin -p` inherits the caller's stdin and silently drains it, dropping later dispatches. See [integration-patterns.md](./integration-patterns.md) §4.

### Self-invocation guard
A devin dispatch must not recursively re-enter a session already running inside Devin. The guard is packet-local and inline. See [../ROUTER.md](../ROUTER.md) §3 "Self-Invocation Guard" (detects `$DEVIN_PROJECT_DIR`, `devin` process ancestry, and active-session credentials).

### Cloud handoff
Devin's unique `/handoff` transfers the current session to a cloud VM (own shell, browser, full repo access) for long-running, browser-dependent, or CI-like work. See [cloud-handoff.md](./cloud-handoff.md).

### Parallel / fan-out
Multi-lineage parallel dispatch is driven by `fanout-run.cjs` (executor kind `cli-devin`), which lives outside this hub. See §6.

---

## 6. ENFORCEMENT & PROFILES (authoritative elsewhere, do not duplicate here)

- **Fan-out dispatcher + model enforcement** → `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs` (executor kind `cli-devin`)
- **Live model ids** → `devin models` on the target install

---

## 7. RELATED

- [cli-reference.md](./cli-reference.md): full `devin` flags, subcommands, auth pre-flight, permission modes, troubleshooting
- [integration-patterns.md](./integration-patterns.md): dispatch shapes + failure-mode matrix
- [cloud-handoff.md](./cloud-handoff.md): `/handoff` cloud-session mechanics and state transfer
- [../SKILL.md](../SKILL.md): cli-devin mode overview, hard rules and dispatch gotchas
- [../ROUTER.md](../ROUTER.md): machine router with the intent map, resource map, loading levels and the self-invocation guard
