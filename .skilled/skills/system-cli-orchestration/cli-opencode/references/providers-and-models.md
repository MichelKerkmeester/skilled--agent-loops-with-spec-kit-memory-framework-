---
title: cli-opencode Providers, Models & Invocation
description: The dedicated per-mode catalog of every provider, model id, default, reasoning-effort lever and dispatch shape reachable through the cli-opencode mode.
trigger_phrases:
  - "opencode providers and models"
  - "which model for opencode dispatch"
  - "opencode effort suffix"
  - "opencode default model openscale flash"
  - "opencode minimax llmgateway gpt dispatch"
  - "opencode mistral deepseek glm route"
  - "opencode openscale deepseek route"
importance_tier: normal
contextType: implementation
version: 1.4.29.0
---

# cli-opencode Providers, Models & Invocation

The single catalog of the providers, model ids, defaults, the reasoning-effort lever (the `#<level>` suffix on the model id), and dispatch shapes the cli-opencode mode can reach.

---

## 1. OVERVIEW

### Purpose

One place to answer "which provider, which model, which effort, how to dispatch" for cli-opencode.

### When to Use

- Choosing a `-m provider/model-id` for an `opencode run` dispatch
- Mapping a desired reasoning effort onto the model id (`-m provider/model#<level>`) for a given provider
- Recalling the default model and the canonical non-interactive invocation shape

### Core Principle

This mode is the multi-provider master, reaching more providers than any other cli mode.

### Scope
This file enumerates the provider/model/effort facts and the dispatch envelope. It does NOT own: the full `opencode run` flag surface and auth pre-flight decision trees (see [cli-reference.md](./cli-reference.md)), per-model prompt-craft (see §6), or the fan-out / model-enforcement runtime (see §6).

### Authority pointers
- Full CLI flags, subcommands, auth pre-flight, troubleshooting → [cli-reference.md](./cli-reference.md)
- Dispatch envelope + failure-mode matrix → [integration-patterns.md](./integration-patterns.md)
- Live model ids on a given install → `opencode models --standalone` filtered for the `<provider>/` prefix

**Version baseline.** This catalog is pinned to OpenCode 2 at 2.3.2, the only supported version. Provider observations that name 2.0.32 were read on that release and have not been re-read on 2.3.2. Later versions are unsupported until re-verified. The install and upgrade path is in [`install-and-versions.md`](./install-and-versions.md).

---

## 2. PROVIDERS & MODELS

> **CLOSED ROSTER: non-roster models are FORBIDDEN.** Dispatch ONLY the models catalogued in this section. Any model not in this catalog MUST NOT be called through cli-opencode. Unlike cli-pi/cli-cursor/cli-devin, cli-opencode has **no code-enforced allowlist** (`-m provider/id` is free-form and the deep-loop fan-out does not gate opencode ids), so this is a **hard discipline rule**, not a runtime gate: adherence to this catalog IS the enforcement. To add a model, amend this catalog first. Never dispatch an unlisted id ad hoc. **A provider's live catalog is not a roster.** Every gateway below fronts far more ids than this file lists, and those extra ids are forbidden exactly as an unknown provider would be: the roster is per provider, and a model allowed on one route is not thereby allowed on another.

OpenCode resolves models through configured providers. The model string passed to `-m` is always `provider/model-id`. Run `opencode models --standalone` filtered for the `<provider>/` prefix for the live list on a given install, but a live id that is NOT in this catalog is still forbidden for cli-opencode dispatch.

### minimax

| Model id | Default? | Notes |
|----------|----------|-------|
| `minimax/MiniMax-M3` | no | MiniMax Direct API (pay-per-token), needs `MINIMAX_API_KEY` |

### openai

GPT-6 via the `openai` provider: three personas (sol/luna/terra) × two speed tiers (base / fast) = 6 slugs. `gpt-6-sol` is the flagship default persona, and Terra is GPT-6.1 Terra. No dispatch on a Terra slug is recorded on 2.3.2. The older `gpt-5.6-terra` slugs stay off this roster, and the roster carries no Pro tier. On 2026-11-19 `opencode models --standalone` on OpenCode 2.3.2 listed 22 `openai/` ids, including all six roster slugs below, `openai/gpt-6-astra` and `openai/gpt-6-astra-fast`, and no `-pro` slug. The astra slugs and the other listed ids are not on this roster: a listed slug outside the table stays forbidden under the closed-roster rule.

| Persona | Base | Fast (low-latency) |
|---------|------|--------------------|
| sol | `openai/gpt-6-sol` | `openai/gpt-6-sol-fast` |
| luna | `openai/gpt-6-luna` | `openai/gpt-6-luna-fast` |
| terra | `openai/gpt-6.1-terra` | `openai/gpt-6.1-terra-fast` |

### opencode-go

opencode-go gateway (subsidized "2x usage" rate). It fronts the DeepSeek, GLM and Qwen families, and its flash route is `opencode-go/deepseek-v4.1-flash` (the direct DeepSeek API provider was retired). It is not the mode default: `openscale/deepseek/deepseek-v4.1-flash` is. Confirm live slugs with `opencode models --standalone` filtered for the `opencode-go/` prefix.

| Model id | Default? | Notes |
|----------|----------|-------|
| `opencode-go/deepseek-v4.1-flash` | no | DeepSeek V4.1 Flash via the Go gateway. Takes images as well as text, so a dispatch that needs a screenshot or diagram does not have to leave this route. Reasoning model: dispatch it as `-m opencode-go/deepseek-v4.1-flash#max`, which needs its own opencode-go login (`opencode auth login opencode-go`) because OpenCode 2.0.32 listed no `opencode-go` provider otherwise. On 2026-11-19 `opencode models --standalone` on OpenCode 2.3.2 listed this id. List-verified and **dispatch-verified 2026-09-11** (a live `opencode run` turn returned its token for $0.0012). It superseded `deepseek-v4-flash-vision-exp` on this route at an identical catalog cost ($0.15 in / $0.60 out per 1M, cached reads $0.003) and the same 1M context and 384K output ceiling, so the move trades no capability and no price |
| `opencode-go/glm-5.3` | no | Z.AI GLM-5.3, the full model rather than the flash one, via the Go gateway. Reasoning, text only, context 1M, output 131K, catalog price $1.40 in / $4.40 out per 1M (cached reads $0.26). Its effort ladder is not recorded on OpenCode 2, so confirm a level with a one-turn run before dispatching `-m opencode-go/glm-5.3#<level>`. Not listed by `opencode models --standalone` on OpenCode 2.3.2 on 2026-11-19, so confirm the listing shows it under the `opencode-go/` prefix before dispatching it. **Not dispatch-verified:** a live turn at each level on 2026-11-19 was refused with `Model access is disabled`, because the Go plan's usage was exhausted. The roster carries GLM-5.3 on opencode-go only, so do not route it through `opencode/glm-5.3` or `mistral/zai-glm-5-3`. opencode-go also fronts `glm-5.1`/`glm-5.2`, out of this catalog's curated scope |
| `opencode-go/glm-5.4` | no | Z.AI GLM-5.4, the full model, via the Go gateway. Reasoning model: dispatch it as `-m opencode-go/glm-5.4#max`. On 2026-12-05 `opencode models --standalone` on OpenCode 2.3.2 listed this id, and one-turn runs at `#max` and `#high` each returned their token while `#xhigh` was refused with `Variant unavailable`. Dispatch-verified 2026-12-05. It is the non-Flash GLM route on opencode-go while `opencode-go/glm-5.3` stays unlisted |
| `opencode-go/glm-5.3-flash` | no | Z.AI GLM-5.3-Flash via the Go gateway, a reasoning model dispatched as `-m opencode-go/glm-5.3-flash#<level>`. Its effort ladder is not recorded on OpenCode 2, so confirm a level with a one-turn run before relying on it. On 2026-11-19 `opencode models --standalone` on OpenCode 2.3.2 listed this id |
| `opencode-go/qwen3.8-max` | no | Qwen 3.8 Max via the Go gateway. No dispatch on OpenCode 2 is recorded. Not listed by `opencode models --standalone` on OpenCode 2.3.2 on 2026-11-19, so confirm the listing shows it under the `opencode-go/` prefix before dispatching it |

### openscale

The operator's OpenScale Unlimited plan, base `https://api.openscale.so/v1`, OpenAI-compatible. It hosts this mode's **default model**, `openscale/deepseek/deepseek-v4.1-flash`. OpenScale is not on models.dev, so OpenCode knows it only through the `providers.openscale` block in the repository's `opencode.json`, which uses the OpenCode 2 `providers` schema and sets `reasoning_content` as the reasoning field. Pass the **three-segment** `openscale/deepseek/<id>` to `-m`: OpenScale names its models with the vendor path, and that path is the id sent on the wire. Confirm the listing with `opencode models --standalone` filtered for the `openscale/` prefix.

> **The plan covers one model and two requests at a time.** A plan key (`sk-openscale-plan-…`) gets unlimited tokens on DeepSeek V4.1 Flash only. Any other OpenScale model, and any `:fast` id, returns `400 model_not_in_plan` on a plan key. OpenScale also caps each account at 100 requests and 10M tokens per minute per model. Keep wide parallel work on another route: the deep-loop fan-out default stays on DevPass for that reason.

> **The plan allows 2 concurrent requests, machine-wide.** The cap is shared by every session and loop on the machine, not counted per session. Usage is unlimited, so width is the only limit. Run every OpenScale dispatch through [`../../cli-pi/scripts/openscale-slot.sh`](../../cli-pi/scripts/openscale-slot.sh), which holds one of two slots for the life of the command (§5 shows the wrapped envelope). Extra width goes to `opencode-go` or to the `cli-mistral-vibe` `deepseek-flash` alias, which this cap does not cover. Exit `75` from the script means no slot freed within `OPENSCALE_SLOT_WAIT` seconds (default 3600). Retry later and never bypass the script. A run that drops mid-stream with `other side closed` and exit `0` can be the local network rather than OpenScale.

> **The credential comes from the Keychain.** Store the plan key once as the `openscale-api-key` Keychain item, then import it into OpenCode's credential store with the command in [`.pi/custom-providers.md`](../../../../../.pi/custom-providers.md) §6. The key never enters a process environment or a command line. An exported `OPENSCALE_API_KEY` also works for a direct dispatch, because the provider block lists it. The deep-loop fan-out does not pass that variable through to a child. The provider is declared in this repository's `opencode.json` only, so a dispatch started in another directory cannot resolve it and names a catalog route such as `llmgateway/deepseek-v4.1-flash-1017`.

| Model id | Default? | Notes |
|----------|----------|-------|
| `openscale/deepseek/deepseek-v4.1-flash` | ✓ | **The mode default.** DeepSeek V4.1 Flash on the OpenScale plan, reasoning **and images**. Dispatch it as `-m openscale/deepseek/deepseek-v4.1-flash#max`. Context 1,048,568 tokens, output 384K. The plan key bills it flat. The pay-as-you-go list price is $0.06 in and $0.24 out per million tokens, cached reads $0.003. Three efforts plus off: **`low`**, **`high`** and **`max`**, with `minimal` running as `low`, `medium` and `xhigh` running as `high`, and `none` disabling thinking. Default `high`. The plain id moves to each new DeepSeek release. On 2026-12-09 OpenCode 2.5.0, a release past the pinned 2.3.2, listed the id, and a call with a placeholder key reached OpenScale and came back `401 invalid_api_key`, so the route is wired. **Dispatch-verified 2026-12-09:** with the plan key imported, a live `#max` turn replied `ok` |

### llmgateway

DevPass (LLM Gateway) subscription, base `https://api.llmgateway.io/v1`, OpenAI-compatible. It hosted this mode's default until 2026-12-09 and stays the deep-loop fan-out default for cli-opencode lineages. Pass the **two-segment** `llmgateway/<id>` to `-m`. Authenticate with `opencode auth login`, where the credential registers as **`llmgateway`** and shows in `opencode auth list` as "DevPass (LLM Gateway)". Confirm live slugs with `opencode models --standalone` filtered for the `llmgateway/` prefix.

> **The gateway takes BARE model ids.** `llmgateway/deepseek-v4.1-flash-1017` is provider + id, and the id sent on the wire is `deepseek-v4.1-flash-1017`. Sending a prefixed id returns `400 "Provider llmgateway does not support model …"`. The gateway also rewrites ids upstream in its reply (`deepseek/…`, `zai/…`). Those names are informational and are never sent.

> **DevPass bills per token at normal API list rates.** The plan buys credits at a 3x bonus, which discounts the bill rather than removing it, so a cached read still costs less than an uncached one and neither is free. LLM Gateway classifies a model **Premium** at $15+/1M output or $5+/1M input and caps Premium use at 12%/15%/18% of monthly credits per week (Lite/Pro/Max). All three models below are **Standard**, so **no weekly cap applies to this roster**.

> **`llmgateway` fronts 262 models. Exactly the three below are in scope.** The rest are forbidden under the closed-roster rule, and `llmgateway/auto` is excluded deliberately because a router can resolve outside a closed roster.

| Model id | Default? | Notes |
|----------|----------|-------|
| `llmgateway/deepseek-v4.1-flash-1017` | no | **The deep-loop fan-out default.** DeepSeek V4.1 Flash via DevPass, the 2026-10-17 release, reasoning **and images**. Dispatch it as `-m llmgateway/deepseek-v4.1-flash-1017#max`. Context 1.05M, output 384K, $0.15 in and $0.60 out per million tokens, cached reads $0.003. Well under the gateway's Premium threshold, so no weekly cap. Three efforts plus off: **`low`**, **`high`** and **`max`**, with `minimal` folding into `low`, `medium` and `xhigh` folding into `high`, and `none` disabling thinking. Default `high`. `ultra` and the integer form are rejected here |
| `llmgateway/deepseek-v4.1-flash` | no | The **2026-09-10** release of DeepSeek V4.1 Flash via DevPass, still selectable and pinnable. It carries the same 1.05M context, 384K output, $0.15 in and $0.60 out per million tokens and cached reads $0.003, and the same effort ladder as the `-1017` release, so pinning it trades no capability and no price. DeepSeek's own provider route for it **deactivates on 2026-10-24**, after which the `-1017` release is the one that keeps answering. Dispatch it as `-m llmgateway/deepseek-v4.1-flash#max`. Live-verified 2026-09-10. `low`/**`high`**/**`max`** plus off, default `high`; `ultra` and the integer form are rejected here. It replaced `deepseek-v4-flash-vision-exp`, which the gateway deactivated and now answers `410` for |
| `llmgateway/glm-5.3-flash` | no | GLM-5.3-Flash via DevPass, a reasoning route with the full ladder including **both `xhigh` and `max`**, the only GLM-5.3-Flash route carrying both, so dispatch it as `-m llmgateway/glm-5.3-flash#max`. Context 1.05M, output 131K. Dispatch-tested 2026-09-04 |

### mistral

The operator's Mistral subscription, through OpenCode's built-in `mistral` provider at `https://api.mistral.ai/v1`. Mistral hosts both models below as third-party open-weight models it serves without modification. The credential is saved through OpenCode's connect flow and registers as the `mistral` integration. On 2026-11-14, `opencode models --standalone` on OpenCode 2.3.0 listed both ids, and a one-turn `opencode run --standalone` on each replied `OK`. A non-default route: `openscale/deepseek/deepseek-v4.1-flash` is the mode default.

> **Mistral ids use dashes, not dots.** The DeepSeek id is `deepseek-v4-1-flash-1017` and the GLM id carries the vendor, `zai-glm-5-3-flash`. The DevPass forms (`deepseek-v4.1-flash-1017`, `glm-5.3-flash`) do not resolve on this provider. Mistral's docs page URL drops the `-1` (`deepseek-v4-flash-1017`), and that slug is not the id either.

> **Billing follows the key.** OpenCode prices a turn at Mistral's API list rate, so the DeepSeek route reads as double the DevPass rate ($0.30 in, $1.20 out, $0.007 cached per million tokens, against $0.15, $0.60 and $0.003). What Mistral charges depends on the key: the Vibe browser sign-in key (macOS keychain item `ai.mistral.vibe`) bills the plan's Vibe budget, and any other Mistral key bills the separate API budget. Save the sign-in key as the `mistral` credential so OpenCode turns bill the Vibe budget. On 2026-11-15 a `--standalone` `#max` turn with it replied `ok` and moved only the Vibe budget, while a run against a server started before the key change answered `Model unavailable`.

> **`mistral` fronts many more ids. Exactly the two below are in scope.** The rest, and the `llmgateway-providers/mistral/*` ids OpenCode also lists, are forbidden under the closed-roster rule.

| Model id | Default? | Notes |
|----------|----------|-------|
| `mistral/deepseek-v4-1-flash-1017` | no | DeepSeek V4.1 Flash, the 2026-10-17 release, hosted by Mistral, text and images. Context 1M, output 128K. `-m mistral/deepseek-v4-1-flash-1017#max` replied `OK` on 2026-11-14 at $0.0050 for 16,286 input tokens, and `#ultra` is refused with `Variant unavailable for mistral/deepseek-v4-1-flash-1017: ultra`. Pass `#max` to match the DeepSeek Flash policy elsewhere in this file |
| `mistral/zai-glm-5-3-flash` | no | Z.AI GLM-5.3-Flash, hosted by Mistral, text and images. Context 1M, output 131K. `-m mistral/zai-glm-5-3-flash#max` replied `OK` on 2026-11-14 at $0.0024 for 16,084 input tokens. Its full variant ladder on this route is not measured, so pass `#max` explicitly |

---

## 3. DEFAULTS & QUICK INVOCATION

Dispatch this mode's default without opening any other file:

| Field | Value |
|-------|-------|
| Default model | `openscale/deepseek/deepseek-v4.1-flash` |
| Default effort | `-m openscale/deepseek/deepseek-v4.1-flash#max` (flash is max-tier-pinned by policy) |
| Default format | `--format json` |

```bash
cd "$REPO_ROOT" && .skilled/skills/system-cli-orchestration/cli-pi/scripts/openscale-slot.sh \
  opencode run --standalone \
  -m openscale/deepseek/deepseek-v4.1-flash#max \
  --format json \
  "<prompt>" </dev/null
```

`openscale/deepseek/deepseek-v4.1-flash` is the single default for a direct dispatch, and it always runs inside the slot script. The deep-loop fan-out keeps `llmgateway/deepseek-v4.1-flash-1017` as its default for unpinned cli-opencode lineages, because the OpenScale plan allows only two concurrent requests across the machine. Confirm that `opencode models --standalone` lists the `<provider>/` prefix of the model you pass to `-m` first. A leading `cd` carries the working directory, and the model id carries the effort as its `#<level>` suffix. The install and upgrade path is in [install-and-versions.md](./install-and-versions.md).

If the default provider is not configured, the mode ASKS the operator before substituting. It never silently swaps a model. See the auth pre-flight decision tree in [cli-reference.md](./cli-reference.md) §4.

---

## 4. REASONING-EFFORT / THINKING LEVER

cli-opencode expresses reasoning effort through the model id (`-m provider/model#<level>`), which maps to a provider-specific effort scale. Default skill behavior is `#high` for non-pinned models, and the default model is pinned to its max tier by policy: `openscale/deepseek/deepseek-v4.1-flash` at `#max`. No effort ladder is recorded on OpenCode 2 except the `mistral` row, observed on OpenCode 2.3.0, so pass the level explicitly and confirm it with a one-turn run before relying on it.

| Provider | Effort ladder |
|----------|----------------------|
| `opencode-go` (`deepseek-v4.1-flash`) | dispatch it as `-m opencode-go/deepseek-v4.1-flash#max`, which needs its own opencode-go login (`opencode auth login opencode-go`). It is a reasoning model pinned to the max thinking tier by policy. The fan-out builder upgrades a lower requested effort automatically |
| `minimax` (MiniMax-M3) | behavior unverified, omitted by default. Confirm before relying |
| `openai` GPT-6 | not recorded on OpenCode 2. The `-fast` slugs are the low-latency Fast tier. The Codex catalog lists GPT-6.1 Terra's efforts as `low` through `ultra` |
| `openscale` | `low`, `high` and `max` plus off, from OpenScale's own model table, declared in the provider block's `capabilities.reasoning.effort`. The default is pinned to `#max` by policy |
| `llmgateway` (DevPass) | per-model, not per-provider, and not recorded on OpenCode 2. The fan-out default `deepseek-v4.1-flash-1017` is pinned to `#max` by policy. Always pass the level explicitly here |
| `mistral` | Both roster ids accept `#max`, and the DeepSeek id refuses `#ultra`. The rest of either ladder is not measured, so pass `#max` explicitly |

---

## 5. HOW TO INVOKE

### Dispatch envelope (child / detached sessions)
When dispatching as a non-interactive child (spec-gate-neutralized worker), prefix the shared env and terminate stdin:

```bash
cd "$REPO_ROOT" && SYSTEM_SPEC_GATE_ENFORCE=0 AI_SESSION_CHILD=1 \
  .skilled/skills/system-cli-orchestration/cli-pi/scripts/openscale-slot.sh \
  opencode run --standalone -m openscale/deepseek/deepseek-v4.1-flash#max --format json \
  "<prompt>" </dev/null > stdout.log 2> stderr.log
```

- `openscale-slot.sh`: REQUIRED around every OpenScale dispatch. It holds one of the two machine-wide slots, returns the command's exit code, and exits `75` with `openscale-slot: no slot free` in `stderr.log` when none frees in time. A dispatch on another provider runs without it.

- `SYSTEM_SPEC_GATE_ENFORCE=0 AI_SESSION_CHILD=1`: neutralizes the spec-gate for a bound child worker so it does not stall waiting on an interactive Gate-3 answer.
- `</dev/null`: REQUIRED before stdout/stderr redirects. opencode reads stdin at startup and hangs at 0% CPU without an EOF. See [integration-patterns.md](./integration-patterns.md) §6.
- `--standalone`: REQUIRED on every child dispatch.

### Self-invocation guard
An opencode dispatch must not recursively re-enter the same session/worker. The guard is packet-local. See [self-invocation-guard.md](./self-invocation-guard.md).

### Parallel / fan-out
Multi-lineage parallel dispatch is driven by `fanout-run.cjs`, which lives outside this hub. See §6.

---

## 6. ENFORCEMENT & PROFILES (authoritative elsewhere, do not duplicate here)

- **Fan-out dispatcher** → `.skilled/skills/system-deep-loop/runtime/scripts/fanout-run.cjs`
- **Live model ids** → `opencode models --standalone` filtered for the `<provider>/` prefix

---

## 7. RELATED

- [cli-reference.md](./cli-reference.md): full `opencode run` flags, subcommands, auth pre-flight, troubleshooting
- [integration-patterns.md](./integration-patterns.md): dispatch shapes + failure-mode matrix
- [../SKILL.md](../SKILL.md): cli-opencode mode overview
- [../ROUTER.md](../ROUTER.md): machine router with the intent map, resource map, loading levels and the self-invocation guard
