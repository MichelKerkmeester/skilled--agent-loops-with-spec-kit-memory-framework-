// ───────────────────────────────────────────────────────────────────
// MODULE: Deep-Loop Executor Config
// ───────────────────────────────────────────────────────────────────

import { z } from 'zod';

// ───────────────────────────────────────────────────────────────────
// 1. TYPE DEFINITIONS
// ───────────────────────────────────────────────────────────────────

export const EXECUTOR_KINDS = [
  'native',
  'cli-codex',
  'cli-claude-code',
  'cli-opencode',
  'cli-cursor',
  'cli-devin',
  'cli-pi',
  'cli-deepseek-harness',
  'cli-mistral-vibe',
] as const;
export type ExecutorKind = typeof EXECUTOR_KINDS[number];

// Ordered low→high. `ultra` is codex gpt-6-sol's top reasoning tier, above `max`.
export const REASONING_EFFORTS = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max', 'ultra'] as const;
export type ReasoningEffort = typeof REASONING_EFFORTS[number];

// Codex models whose top reasoning tier sits below `ultra`. A model absent from this map is
// unconstrained here, because Codex itself decides for an id this file has never heard of.
// An unpinned lineage runs gpt-6-luna, so that ceiling also covers a config with no model.
const CODEX_EFFORT_CEILINGS: Readonly<Record<string, ReasoningEffort>> = {
  'gpt-5.5': 'xhigh',
  'gpt-6-luna': 'max',
};
const CODEX_UNPINNED_MODEL = 'gpt-6-luna';

export const SERVICE_TIERS = ['priority', 'standard', 'fast'] as const;
export type ServiceTier = typeof SERVICE_TIERS[number];

export const WEB_SEARCH_POLICIES = ['inherit', 'disabled', 'cached', 'live'] as const;
export type WebSearchPolicy = typeof WEB_SEARCH_POLICIES[number];

/** Live-tool policies resolved for one executor invocation. */
export interface LiveToolsConfig {
  readonly webSearch: WebSearchPolicy;
  /** MCP server names the leaf may reach, appended to its toolset list. */
  readonly mcpServers: readonly string[];
}

/** Fan-out assignment models accepted by the schema. */
export const FANOUT_ASSIGNMENT_MODELS = ['flat_pool', 'wave'] as const;

/** Fan-out assignment model selected for a lineage or fan-out block. */
export type FanoutAssignmentModel = typeof FANOUT_ASSIGNMENT_MODELS[number];

const SANDBOX_MODES = ['read-only', 'workspace-write', 'danger-full-access'] as const;
export type SandboxMode = typeof SANDBOX_MODES[number];
export type ClaudePermissionMode = 'plan' | 'acceptEdits' | 'bypassPermissions';

/**
 * Cursor's real approval-flag family (live-verified against the installed CLI):
 * `plan` is Cursor's `--mode plan` read-only/planning mode (reads allowed,
 * edits/shell blocked), `auto-review` is `--auto-review` ("Smart Auto"), and
 * `force` is `--force`/`--yolo` ("Run Everything"). The fan-out never selects
 * `auto-review`: Smart Auto prompts for tool calls it deems unsafe, and a
 * non-interactive leaf has no stdin to answer, so it could block until the
 * lineage timeout — both write modes use `force` instead.
 */
export type CursorApprovalMode = 'plan' | 'auto-review' | 'force';

// ───────────────────────────────────────────────────────────────────
// 2. CONSTANTS
// ───────────────────────────────────────────────────────────────────

/**
 * An MCP server is addressed by the toolset name its executor assigns it, which is the
 * server's configured name; the pattern is that identifier shape, so a name that cannot be
 * a toolset fails at parse time instead of surfacing as a silent dispatch miss.
 */
export const MCP_SERVER_NAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

export const liveToolsSchema = z.object({
  webSearch: z.enum(WEB_SEARCH_POLICIES).default('inherit'),
  mcpServers: z.array(z.string().regex(MCP_SERVER_NAME_PATTERN)).default([]),
}).default({ webSearch: 'inherit', mcpServers: [] });

export const executorConfigSchema = z.object({
  kind: z.enum(EXECUTOR_KINDS).default('native'),
  model: z.string().min(1).nullable().default(null),
  configDir: z.string().trim().min(1).nullable().default(null),
  reasoningEffort: z.enum(REASONING_EFFORTS).nullable().default(null),
  serviceTier: z.enum(SERVICE_TIERS).nullable().default(null),
  sandboxMode: z.enum(SANDBOX_MODES).nullable().default(null),
  // Hard ceiling of 1 hour per iteration: bounds a single executor invocation so a
  // runaway per-iteration call cannot by itself consume the whole autonomous lifetime budget.
  timeoutSeconds: z.number().int().positive().max(3600).default(900),
  // Optional fable-5 governor capsule for this executor's prompts. Universal and
  // kind-agnostic on purpose: intentionally absent from EXECUTOR_KIND_FLAG_SUPPORT
  // and the unsupported-field scan, so any executor kind may carry it. null = none.
  governor: z.string().min(1).nullable().default(null),
  // Names the agent persona a lineage runs as. Only a kind that declares it
  // in EXECUTOR_KIND_FLAG_SUPPORT may carry it, so the unsupported-field scan below
  // rejects it on every other kind. The name grammar is deliberately not restated
  // here: the dispatcher validates it against the persona naming rule it also uses to
  // build the skill argument, and two copies of that rule would drift apart.
  agentPersona: z.string().trim().min(1).nullable().default(null),
  liveTools: liveToolsSchema,
});

export type ExecutorConfig = z.infer<typeof executorConfigSchema>;

export const EXECUTOR_KIND_FLAG_SUPPORT: Record<ExecutorKind, readonly (keyof ExecutorConfig)[]> = {
  native: ['liveTools'],
  'cli-codex': ['model', 'reasoningEffort', 'serviceTier', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
  'cli-claude-code': ['model', 'configDir', 'reasoningEffort', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
  'cli-opencode': ['model', 'reasoningEffort', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
  // No reasoningEffort: the live cursor-agent CLI (2026.07.23-e383d2b) rejects the
  // parameterized `model[effort=...]` bracket outright ("Cannot use this model"),
  // confirmed live 2026-07-24 — effort tiers are baked into the model id itself
  // (e.g. `gpt-5.2-high`), not a separate flag. No configDir: no confirmed Cursor
  // CLI flag isolates the shared `.cursor/` config dir (open question, deferred).
  'cli-cursor': ['model', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
  // No reasoningEffort and no serviceTier: `devin --help` (live 2026-07-27) lists
  // only --model, --permission-mode, --sandbox, and --config. Both thinking tier
  // and priority routing are baked into the model uid instead — `swe-2-1-high` vs
  // `swe-2-1-max`, `swe-2-1-max` vs `swe-2-1-max-priority` — so neither
  // is a separate flag. No configDir: --config takes a config *file* path
  // (~/.config/devin/config.json), not a home directory, so it does not fit the
  // configDir contract the way CLAUDE_CONFIG_DIR does.
  'cli-devin': ['model', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
  // Pi exposes reasoning as a first-class `--thinking` flag (off..max), independent
  // of the model id, so reasoningEffort is forwarded. It has no OS sandbox, but read-only
  // narrows its tools to a read allowlist, so sandboxMode is accepted. No service-tier surface.
  'cli-pi': ['model', 'reasoningEffort', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
  // dsh selects a route through its model patch and a persona through a separate patch.
  // The route patch pins the supported DeepSeek Flash models to max reasoning.
  // sandboxMode selects the harness's own read-only or workspace-write permission mode.
  'cli-deepseek-harness': ['model', 'reasoningEffort', 'sandboxMode', 'timeoutSeconds', 'liveTools', 'agentPersona'],
  // Vibe has no reasoning flag — thinking is pinned per roster row in `.vibe/config.toml` —
  // and no OS sandbox or persona surface. Read-only narrows its tools to a read allowlist,
  // so sandboxMode is accepted, and parseExecutorConfig accepts no other sandbox value.
  'cli-mistral-vibe': ['model', 'sandboxMode', 'timeoutSeconds', 'liveTools'],
};

/** How a kind's command receives the iteration prompt. */
export type ExecutorPromptChannel = 'argv' | 'stdin' | 'file';

/** The shape of the stdout a fan-out lineage log captures for a kind. */
export type ExecutorLogFormat = 'text' | 'opencode-json' | 'claude-stream-json' | 'dsh-json';

/** Where a run's provider cost comes from: the lineage log, or nowhere (reads as unknown). */
export type ExecutorCostSource = 'log' | 'none';

/**
 * How a requested reasoning effort reaches the executor: a CLI flag, a suffix on the model
 * argument, a tier baked into the model id, a pinned config or patch, or not at all.
 */
export type ExecutorEffortSurface = 'flag' | 'model-suffix' | 'model-id' | 'config' | 'none';

/**
 * What a requested sandbox mode changes in the command: a sandbox flag, a permission or
 * approval mode, a restricted tool allowlist, a permission config that denies tools by
 * name, or nothing.
 */
export type ExecutorSandboxSurface =
  | 'sandbox-flag'
  | 'permission-mode'
  | 'tool-allowlist'
  | 'permission-config'
  | 'none';

/**
 * What a rerun resumes. `artifact` means the loop continues from the state, delta and
 * iteration files on disk; no command carries a provider session to resume a model session.
 */
export type ExecutorResumeMode = 'artifact';

/** One executor kind's command surface, as its command builders emit it. */
export interface ExecutorAdapterCapability {
  /** Executable the command runs, or null for a kind that spawns no subprocess. */
  readonly binary: string | null;
  readonly promptChannel: ExecutorPromptChannel | null;
  /** Format of the fan-out lineage log; null for a kind with no lineage command. */
  readonly logFormat: ExecutorLogFormat | null;
  readonly costSource: ExecutorCostSource;
  readonly effortSurface: ExecutorEffortSurface;
  readonly sandboxSurface: ExecutorSandboxSurface;
  readonly resume: ExecutorResumeMode;
}

/**
 * The per-kind command surface, kept beside the field-support table so a reader can see
 * what each kind does with a prompt, an effort and a sandbox without reading its builder.
 * The builders do not read this record; a conformance test checks it against them, so a
 * builder change that drifts from it fails that test.
 */
export const EXECUTOR_ADAPTER_CAPABILITIES = Object.freeze({
  native: Object.freeze({
    binary: null,
    promptChannel: null,
    logFormat: null,
    costSource: 'none',
    effortSurface: 'none',
    sandboxSurface: 'none',
    resume: 'artifact',
  }),
  'cli-codex': Object.freeze({
    binary: 'codex',
    promptChannel: 'stdin',
    logFormat: 'text',
    costSource: 'none',
    effortSurface: 'flag',
    sandboxSurface: 'sandbox-flag',
    resume: 'artifact',
  }),
  'cli-claude-code': Object.freeze({
    binary: 'claude',
    promptChannel: 'argv',
    logFormat: 'claude-stream-json',
    costSource: 'log',
    effortSurface: 'flag',
    sandboxSurface: 'permission-mode',
    resume: 'artifact',
  }),
  'cli-opencode': Object.freeze({
    binary: 'opencode',
    promptChannel: 'argv',
    logFormat: 'opencode-json',
    costSource: 'log',
    effortSurface: 'model-suffix',
    sandboxSurface: 'permission-config',
    resume: 'artifact',
  }),
  'cli-cursor': Object.freeze({
    binary: 'cursor-agent',
    promptChannel: 'argv',
    logFormat: 'text',
    costSource: 'none',
    effortSurface: 'model-id',
    sandboxSurface: 'sandbox-flag',
    resume: 'artifact',
  }),
  'cli-devin': Object.freeze({
    binary: 'devin',
    promptChannel: 'argv',
    logFormat: 'text',
    costSource: 'none',
    effortSurface: 'model-id',
    sandboxSurface: 'permission-mode',
    resume: 'artifact',
  }),
  'cli-pi': Object.freeze({
    binary: 'pi',
    promptChannel: 'argv',
    logFormat: 'text',
    costSource: 'none',
    effortSurface: 'flag',
    sandboxSurface: 'tool-allowlist',
    resume: 'artifact',
  }),
  'cli-deepseek-harness': Object.freeze({
    binary: 'dsh',
    promptChannel: 'stdin',
    logFormat: 'dsh-json',
    costSource: 'none',
    effortSurface: 'config',
    sandboxSurface: 'permission-mode',
    resume: 'artifact',
  }),
  'cli-mistral-vibe': Object.freeze({
    binary: 'vibe',
    promptChannel: 'file',
    logFormat: 'text',
    costSource: 'none',
    effortSurface: 'config',
    sandboxSurface: 'tool-allowlist',
    resume: 'artifact',
  }),
} as const satisfies Record<ExecutorKind, ExecutorAdapterCapability>);

/**
 * Whether an executor kind's `sandboxMode` maps to a real PREVENTIVE OS-level
 * boundary -- a confinement flag the executor's own CLI enforces before a
 * forbidden read/write/exec runs -- as opposed to an approval mode, a
 * post-hoc containment guard, or no enforcement at all. `sandboxMode` being
 * present in `EXECUTOR_KIND_FLAG_SUPPORT` above only means the field is
 * accepted; it does NOT mean the kind can actually confine the process. A
 * `false` entry here does not mean the kind is unconfined in practice --
 * fanout-run.cjs applies its own control per kind (Claude Code's
 * --permission-mode approval gate, an external_directory deny for cli-opencode's
 * file tools under workspace-write and a deny of its edit, shell and subagent tools under
 * read-only, a read-tool allowlist for a read-only cli-mistral-vibe, the `auto`
 * permission mode for a read-only cli-devin, a restricted tool allowlist for
 * cli-pi, and the fan-out's post-hoc write-containment guard, which reports an
 * out-of-scope write rather than preventing it) -- it means none of those controls
 * is an OS-level boundary the way `--sandbox` is for codex and cursor. Callers must
 * not infer preventive OS confinement from `sandboxMode` alone on a `false` entry.
 */
export const EXECUTOR_PREVENTIVE_SANDBOX_CAPABILITY: Record<ExecutorKind, boolean> = {
  // sandboxMode is not in EXECUTOR_KIND_FLAG_SUPPORT for this kind
  native: false,
  // --sandbox is forwarded straight to codex's own OS-level confinement
  'cli-codex': true,
  // --permission-mode is an approval mode: Claude Code's tool gate decides which calls run,
  // and no OS boundary confines the process once a call is approved
  'cli-claude-code': false,
  // No confinement flag exists; workspace-write denies external_directory to the file tools only
  // (Bash can still write outside the working directory), and read-only denies the edit, shell
  // and subagent tools through the inline permission config, a tool gate rather than a boundary
  'cli-opencode': false,
  // --sandbox enabled/disabled is a real OS confinement flag, independent of the approval mode
  'cli-cursor': true,
  // --sandbox is deliberately never passed (conflicts with non-interactive auto-approval);
  // confinement is the fan-out's post-hoc write-containment guard, not an OS boundary
  'cli-devin': false,
  // Read-only is a tool-allowlist restriction only, not an OS boundary
  'cli-pi': false,
  // Workspace-write blocks home writes; OS temp remains writable.
  'cli-deepseek-harness': true,
  // Read-only is a tool-allowlist restriction only, not an OS boundary; every other mode
  // passes no confinement
  'cli-mistral-vibe': false,
};

/** Proven web-search policies for every shipped executor kind. */
export const EXECUTOR_WEB_SEARCH_CAPABILITY_MATRIX = {
  native: {
    inherit: true,
    disabled: false,
    cached: false,
    live: false,
  },
  'cli-codex': {
    inherit: true,
    disabled: true,
    cached: false,
    live: true,
  },
  'cli-claude-code': {
    inherit: true,
    disabled: false,
    cached: false,
    live: false,
  },
  'cli-opencode': {
    inherit: true,
    disabled: false,
    cached: false,
    live: true,
  },
  // No confirmed cursor-agent web-search flag (checked live, 2026-07-24): same
  // flag-less shape as cli-claude-code — inherit only, nothing enforceable.
  'cli-cursor': {
    inherit: true,
    disabled: false,
    cached: false,
    live: false,
  },
  // No web-search flag in `devin --help` (checked live 2026-07-27): same
  // flag-less shape as cli-cursor and cli-claude-code — inherit only, nothing
  // enforceable either way.
  'cli-devin': {
    inherit: true,
    disabled: false,
    cached: false,
    live: false,
  },
  'cli-pi': {
    inherit: true,
    disabled: false,
    cached: false,
    live: false,
  },
  // dsh receives no per-dispatch web-search switch; its route profile has no web tool.
  'cli-deepseek-harness': {
    inherit: true,
    disabled: false,
    cached: false,
    live: false,
  },
  // No Vibe web-search switch is confirmed; same flag-less shape as cli-cursor and
  // cli-devin — inherit only, nothing enforceable either way.
  'cli-mistral-vibe': {
    inherit: true,
    disabled: false,
    cached: false,
    live: false,
  },
} as const satisfies Record<ExecutorKind, Record<WebSearchPolicy, boolean>>;

/**
 * Pi is a provider pass-through with no house model. Keep dispatch scoped to
 * the operator-confirmed picker roster so generic provider routing cannot broaden it.
 */
export const PI_SUPPORTED_MODELS = [
  // DeepSeek V4.1 Flash is DevPass-fronted on pi under its dated 2026-10-17 gateway literal,
  // the rotation default; `PI_MODEL_PROVIDERS` in fanout-run.cjs holds the provider mapping
  // for it. The undated September literal is not registered in .pi/models.json, so pi
  // cannot run it and it stays off this roster. The gateway deactivated the older vision-exp
  // id and answers 410 for it, so the 4.1 line is the live route.
  'deepseek-v4.1-flash-1017',
  // Provider-qualified DeepSeek V4.1 Flash route, for runs that must bill through
  // opencode-go instead of DevPass. The literal names its provider, so it maps to exactly
  // one route and the dated literal above keeps DevPass.
  'opencode-go/deepseek-v4.1-flash',
  // Provider-qualified DeepSeek V4.1 Flash route through the operator's flat-price OpenScale
  // plan. OpenScale names the model with its vendor path, so the literal carries all three
  // segments and maps to itself as the selector. Explicit-only: the plan runs two requests at
  // full speed and queues the rest, so a wide fan-out would mostly wait.
  'openscale/deepseek/deepseek-v4.1-flash',
  'minimax-m3',
  'gpt-6-luna',
  'gpt-6-sol',
  'gpt-6.1-terra',
  'qwen3.8-max',
  // OpenRouter carries exactly two models here, each keeping its upstream provider path so
  // `${provider}/${model}` composes the full three-segment OpenRouter selector:
  // DeepSeek V4 Flash Vision (openrouter/deepseek/deepseek-v4-flash-vision-exp) and GLM-5.3-Flash
  // (openrouter/z-ai/glm-5.3-flash). OpenRouter fronts hundreds of other ids; a live catalog is
  // not a roster, and no other model routes through it from here.
  'deepseek/deepseek-v4-flash-vision-exp',
  'z-ai/glm-5.3-flash',
  // DevPass (LLM Gateway) fronts GLM-5.3-Flash under a bare literal, so `${provider}/${model}`
  // composes the two-segment llmgateway/glm-5.3-flash selector that gateway requires — a
  // distinct literal from the OpenRouter `z-ai/` one above, so each routes to its own provider.
  // opencode-go fronts the same model, but one literal maps to one provider, so that route is
  // direct-dispatch only and intentionally absent here. The fan-out slot
  // goes to DevPass because it bills a flat-price plan rather than per token.
  'glm-5.3-flash',
] as const;
export type PiSupportedModel = typeof PI_SUPPORTED_MODELS[number];

/** Stable rotation default: the 2026-10-17 DeepSeek V4.1 Flash release, reached here through DevPass under its own dated gateway literal. */
export const PI_DEFAULT_MODEL: PiSupportedModel = 'deepseek-v4.1-flash-1017';

/** True when `model` is in the enforced cli-pi allowlist. */
export function isPiModelAllowed(model: string): model is PiSupportedModel {
  return (PI_SUPPORTED_MODELS as readonly string[]).includes(model);
}

/** Keep explicit route selection available, with only the verified Gateway route as default. */
export const DSH_SUPPORTED_MODELS = [
  'deepseek-v4.1-flash-1017',
  // OpenCode Go is configured, not verified, and remains explicit-only.
  'deepseek-v4.1-flash',
] as const;
export type DshSupportedModel = typeof DSH_SUPPORTED_MODELS[number];

export const DSH_DEFAULT_MODEL: DshSupportedModel = 'deepseek-v4.1-flash-1017';

/** True when `model` is in the DeepSeek harness model allowlist. */
export function isDshModelAllowed(model: string): model is DshSupportedModel {
  return (DSH_SUPPORTED_MODELS as readonly string[]).includes(model);
}

/**
 * Vibe selects a model by the alias on its roster row, not by the provider's own model
 * name: the roster maps `deepseek-flash` and `glm-flash` onto the two allowed rows, and a
 * row without a max thinking pin is off-roster. Vibe has no reasoning flag, so the pin
 * lives on the row and the config never carries a reasoningEffort.
 */
export const VIBE_SUPPORTED_MODELS = ['deepseek-flash', 'glm-flash'] as const;
export type VibeSupportedModel = typeof VIBE_SUPPORTED_MODELS[number];

/** True when `model` is in the enforced cli-mistral-vibe allowlist. */
export function isVibeSupportedModel(model: string): model is VibeSupportedModel {
  return (VIBE_SUPPORTED_MODELS as readonly string[]).includes(model);
}

/**
 * DeepSeek V4 Flash and GLM-5.3-Flash are reasoning models pinned to their TOP tier: they are
 * never dispatched at a lower effort. Both top out at `max` on every route reachable from
 * here, so one pin covers them.
 *
 * A model's top tier is a property of the ROUTE, not of the model name. GLM-5.3-Flash
 * exposes `low`/`high`/`max` on OpenRouter, opencode-go and DevPass — the routes whose
 * literals reach this function — and has no `xhigh` on either, so pinning a GLM literal to
 * `xhigh` would send the fan-out routes a tier their provider does not offer.
 *
 * DeepSeek's id is bare on cli-pi (`deepseek-v4.1-flash-1017`, fronted by DevPass) and
 * cli-deepseek-harness, and provider-prefixed on cli-opencode
 * (`deepseek/deepseek-v4-flash`, `opencode-go/deepseek-v4.1-flash`). The OpenScale literal
 * (`openscale/deepseek/deepseek-v4.1-flash`) keeps its vendor path on both cli-pi and
 * cli-opencode, and the trailing segment match pins it too. The OpenRouter `-latest`
 * variant (`deepseek/deepseek-v4-flash-latest`) is the same reasoning family and is pinned
 * too. GLM-5.3-Flash is matched on both its bare DevPass literal (`glm-5.3-flash`) and
 * its OpenRouter vendor-prefixed literal (`z-ai/glm-5.3-flash`); DevPass offers `max`, so the
 * pin lands on a tier that route actually has. The devin `-max` uid already
 * bakes the tier into the id and is intentionally not matched here.
 */
export function isFlashMaxPinnedModel(model: string): boolean {
  return /(^|\/)(deepseek-v4-flash(-latest|-vision-exp)?|deepseek-v4\.1-flash(-1017)?|glm-5\.3-flash)$/.test(model);
}

/** Effective reasoning effort after the Flash top-tier pin. */
export function pinReasoningEffortForModel(
  model: string,
  reasoningEffort: string | null | undefined,
): string | null | undefined {
  return isFlashMaxPinnedModel(model) ? 'max' : reasoningEffort;
}

/**
 * Enforced allowlist of cursor-agent --model ids. Cursor's live roster spans
 * 150+ hosted-frontier ids across GPT/Claude/Gemini/Grok/GLM/Kimi families,
 * with no per-model prompt-craft data for almost all of them and ids that
 * drift over time — dispatch is scoped to this curated set only, confirmed
 * live via `cursor-agent --list-models` (2026-08-12, account
 * mkerkmeester@proton.me, cursor-agent 2026.08.11-e8db854; no id here was
 * ever fabricated). This is a hard gate, not a typo-checked reference: any
 * caller-supplied model outside this set must be rejected before a command
 * is constructed. `auto` (Cursor's own router) is deliberately excluded — it
 * can silently resolve to a model outside this allowlist, defeating the
 * point of enforcing one. Entries are sorted alphabetically, not grouped by
 * family.
 *
 * Grok 4.6 joined this allowlist alongside Grok 4.5 (2026-08-12) — both
 * versions are live and dispatchable on Cursor, so this is an addition, not
 * a swap. 4.6 adds a fourth tier, xhigh, that 4.5 never had (8 ids:
 * low/medium/high/xhigh, each with a -fast sibling); 4.5 keeps its original
 * 6 (low/medium/high, each with a -fast sibling). All 8 Grok 4.6 ids were
 * live-dispatch-tested end-to-end before being added here.
 *
 * GPT-5.6 Luna Max joined this allowlist (2026-08-14): gpt-5.6-luna-max and
 * gpt-5.6-luna-max-fast — the first GPT-5.6 persona in the curated Cursor
 * scope. Both ids were confirmed present verbatim in the live
 * `cursor-agent --list-models` output on 2026-08-14 ("GPT-5.6 Luna 1M Max" /
 * "GPT-5.6 Luna Max Fast"). Unlike the Grok entries above, these two were
 * list-verified only, NOT dispatch-tested (operator decision) — no
 * dispatch-test claim is made for them.
 *
 * Gemini 3.7 Flash High joined this allowlist (2026-08-15):
 * gemini-3.8-flash-high — the Gemini id in the curated Cursor scope, moved up
 * from 3.7 on 2026-09-04 once cursor-agent listed the 3.8 tiers.
 * Cursor's display name is just "Gemini 3.7 Flash" but the id carries the
 * -high suffix; the low and medium sibling tiers stay out of scope.
 * Confirmed present verbatim in the live `cursor-agent --list-models` output
 * and dispatch-tested end-to-end (probe dispatch returned a live model
 * response, exit 0) on 2026-08-15.
 *
 * Grok 4.7 joined this allowlist alongside Grok 4.5 and 4.6 (2026-09-26).
 * Cursor lists its ids without the `cursor-` prefix the older Grok ids carry,
 * so they sort with the g-ids rather than beside them. All 8 ids
 * (low/medium/high/xhigh, each with a -fast sibling) were confirmed in the
 * live `cursor-agent --list-models` output and dispatch-tested end-to-end
 * (a probe dispatch returned a live model response, exit 0) before being
 * added here.
 */
export const CURSOR_SUPPORTED_MODELS = [
  'composer-2.5',
  'composer-2.5-fast',
  'cursor-grok-4.5-high',
  'cursor-grok-4.5-high-fast',
  'cursor-grok-4.5-low',
  'cursor-grok-4.5-low-fast',
  'cursor-grok-4.5-medium',
  'cursor-grok-4.5-medium-fast',
  'cursor-grok-4.6-high',
  'cursor-grok-4.6-high-fast',
  'cursor-grok-4.6-low',
  'cursor-grok-4.6-low-fast',
  'cursor-grok-4.6-medium',
  'cursor-grok-4.6-medium-fast',
  'cursor-grok-4.6-xhigh',
  'cursor-grok-4.6-xhigh-fast',
  'gemini-3.8-flash-high',
  'glm-5.2-high',
  'glm-5.2-max',
  'gpt-5.6-luna-max',
  'gpt-5.6-luna-max-fast',
  'grok-4.7-high',
  'grok-4.7-high-fast',
  'grok-4.7-low',
  'grok-4.7-low-fast',
  'grok-4.7-medium',
  'grok-4.7-medium-fast',
  'grok-4.7-xhigh',
  'grok-4.7-xhigh-fast',
] as const;
export type CursorSupportedModel = typeof CURSOR_SUPPORTED_MODELS[number];

/** Default model when a cli-cursor dispatch omits one — Cursor's own native model, now that `auto` is no longer an allowed id. */
export const CURSOR_DEFAULT_MODEL: CursorSupportedModel = 'composer-2.5';

/** True when `model` is in the enforced cli-cursor allowlist. */
export function isCursorModelAllowed(model: string): model is CursorSupportedModel {
  return (CURSOR_SUPPORTED_MODELS as readonly string[]).includes(model);
}

/**
 * Enforced allowlist of devin --model ids. Devin accepts a family slug, an
 * alias, or a full model uid across dozens of families, which is far more
 * surface than deep-loop dispatch needs or has prompt-craft data for. This set
 * is one family, SWE-2.1, at every effort tier Devin lists for it: the bare id
 * plus low, medium, high, xhigh and max, each also in its paid `-lightning`
 * (Ultrafast) and `-priority` variants. Every entry was read verbatim from the
 * live `devin models list` on devin 3000.17.16. Entries are sorted
 * alphabetically.
 *
 * The bare `swe` alias is left out on purpose: Devin still resolves it to the
 * older SWE-2 family, so allowing it would let an unpinned id leave SWE-2.1.
 */
export const DEVIN_SUPPORTED_MODELS = [
  'swe-2-1',
  'swe-2-1-high',
  'swe-2-1-high-lightning',
  'swe-2-1-high-priority',
  'swe-2-1-lightning',
  'swe-2-1-low',
  'swe-2-1-low-lightning',
  'swe-2-1-low-priority',
  'swe-2-1-max',
  'swe-2-1-max-lightning',
  'swe-2-1-max-priority',
  'swe-2-1-medium',
  'swe-2-1-medium-lightning',
  'swe-2-1-medium-priority',
  'swe-2-1-priority',
  'swe-2-1-xhigh',
  'swe-2-1-xhigh-lightning',
  'swe-2-1-xhigh-priority',
] as const;
export type DevinSupportedModel = typeof DEVIN_SUPPORTED_MODELS[number];

/**
 * The free max-effort tier. `swe-2-1-max` is dispatch-verified on devin
 * 3000.17.16; the other ids are list-verified only.
 */
export const DEVIN_DEFAULT_MODEL: DevinSupportedModel = 'swe-2-1-max';

/** True when `model` is in the enforced cli-devin allowlist. */
export function isDevinModelAllowed(model: string): model is DevinSupportedModel {
  return (DEVIN_SUPPORTED_MODELS as readonly string[]).includes(model);
}

// ───────────────────────────────────────────────────────────────────
// 3. DOMAIN ERRORS
// ───────────────────────────────────────────────────────────────────

type ExecutorConfigIssue = {
  path: PropertyKey[];
  message: string;
};

/** Error thrown when a reserved executor kind is selected before wiring exists. */
export class ExecutorNotWiredError extends Error {
  kind: Extract<ExecutorKind, 'cli-claude-code'>;

  constructor(kind: Extract<ExecutorKind, 'cli-claude-code'>) {
    super(`Executor kind '${kind}' is reserved in the schema but not yet wired. Awaiting future spec for ${kind} integration.`);
    this.name = 'ExecutorNotWiredError';
    this.kind = kind;
  }
}

/** Error thrown when executor configuration validation fails. */
export class ExecutorConfigError extends Error {
  issues: ExecutorConfigIssue[];

  constructor(input: { issues: ExecutorConfigIssue[] }) {
    super(input.issues.map((issue) => `${issue.path.map(String).join('.') || '<root>'}: ${issue.message}`).join('; '));
    this.name = 'ExecutorConfigError';
    this.code = 'INPUT_VALIDATION';
    this.issues = input.issues;
  }

  readonly code: 'INPUT_VALIDATION';
}

// ───────────────────────────────────────────────────────────────────
// 4. HELPERS
// ───────────────────────────────────────────────────────────────────

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && !Array.isArray(value) && typeof value === 'object';
}

function normalizeSandboxMode(mode: SandboxMode | null | undefined): SandboxMode {
  return mode ?? 'workspace-write';
}

function normalizeExecutorConfigInput(raw: unknown): unknown {
  if (!isRecord(raw) || !Object.prototype.hasOwnProperty.call(raw, 'type')) {
    return raw;
  }

  const legacyKind = raw.type;
  if (typeof legacyKind !== 'string') {
    return raw;
  }

  if (typeof raw.kind === 'string' && raw.kind !== legacyKind) {
    throw new ExecutorConfigError({
      issues: [{
        path: ['type'],
        message: `deprecated executor field 'type' conflicts with canonical kind '${raw.kind}'`,
      }],
    });
  }

  console.warn("[executor-config] Deprecated executor field 'type' was provided; use 'kind' instead.");
  const { type: _legacyType, ...rest } = raw;
  return {
    ...rest,
    kind: typeof raw.kind === 'string' ? raw.kind : legacyKind,
  };
}

function normalizeIssues(error: z.ZodError<ExecutorConfig>): ExecutorConfigIssue[] {
  return error.issues.map((issue) => ({
    path: issue.path,
    message: issue.message,
  }));
}

// ───────────────────────────────────────────────────────────────────
// 5. EXPORTS
// ───────────────────────────────────────────────────────────────────

/**
 * Map a generic sandbox mode to the executor-agnostic CLI sandbox mode.
 *
 * @param mode - Generic sandbox mode or undefined.
 * @returns CLI-compatible sandbox mode.
 */
export function resolveSandboxMode(mode: SandboxMode | null | undefined): SandboxMode {
  return normalizeSandboxMode(mode);
}

/**
 * Map a generic sandbox mode to the Claude Code permission mode.
 *
 * @param mode - Generic sandbox mode or undefined.
 * @returns Claude-compatible permission mode.
 */
export function resolveClaudePermissionMode(mode: SandboxMode | null | undefined): ClaudePermissionMode {
  switch (normalizeSandboxMode(mode)) {
    case 'read-only':
      return 'plan';
    case 'danger-full-access':
      return 'bypassPermissions';
    default:
      return 'acceptEdits';
  }
}

/**
 * Map a generic sandbox mode to Cursor's approval-flag family.
 *
 * `read-only` maps to `plan`, Cursor's real read-only mode via `--mode plan`.
 * Both `workspace-write` and `danger-full-access` map to `force`: a
 * non-interactive leaf must never stall on an approval prompt, and only
 * `force` auto-approves every tool. The two write modes differ by OS
 * confinement (the `--sandbox` value the builder emits), not by approval mode.
 *
 * @param mode - Generic sandbox mode or undefined.
 * @returns Cursor-compatible approval mode.
 */
export function resolveCursorApprovalMode(mode: SandboxMode | null | undefined): CursorApprovalMode {
  switch (normalizeSandboxMode(mode)) {
    case 'read-only':
      return 'plan';
    default:
      return 'force';
  }
}

/**
 * Parse and validate a raw executor configuration.
 *
 * Normalizes legacy `type` fields, validates against the Zod schema,
 * and enforces executor-kind-specific field support.
 *
 * @param raw - Raw input to parse (JSON-parsed object).
 * @returns Validated ExecutorConfig.
 * @throws {@link ExecutorConfigError} If validation fails.
 */
export function parseExecutorConfig(raw: unknown): ExecutorConfig {
  const parsed = executorConfigSchema.safeParse(normalizeExecutorConfigInput(raw));
  if (!parsed.success) {
    throw new ExecutorConfigError({
      issues: normalizeIssues(parsed.error),
    });
  }

  const config = parsed.data;
  const supportedFlags = EXECUTOR_KIND_FLAG_SUPPORT[config.kind];
  const unsupportedFields: string[] = [];
  const allOptionalFields: (keyof ExecutorConfig)[] = [
    'model',
    'configDir',
    'reasoningEffort',
    'serviceTier',
    'sandboxMode',
    'timeoutSeconds',
    'liveTools',
    'agentPersona',
  ];

  for (const field of allOptionalFields) {
    if (!supportedFlags.includes(field) && config[field] !== null && !(field === 'timeoutSeconds' && config[field] === 900)) {
      unsupportedFields.push(field);
    }
  }

  if (unsupportedFields.length > 0) {
    throw new ExecutorConfigError({
      issues: unsupportedFields.map((field) => ({
        path: [field],
        message: `field '${field}' is not supported by executor kind '${config.kind}'. Supported fields for ${config.kind}: ${
          supportedFlags.length ? supportedFlags.join(', ') : 'none'
        }.`,
      })),
    });
  }

  // Vibe narrows its tools for read-only and has no control for a write-capable mode, so a
  // config that names one would claim a boundary the command never applies.
  if (config.kind === 'cli-mistral-vibe' && config.sandboxMode !== null && config.sandboxMode !== 'read-only') {
    throw new ExecutorConfigError({
      issues: [{
        path: ['sandboxMode'],
        message: `cli-mistral-vibe accepts sandboxMode 'read-only' only; it has no control for '${config.sandboxMode}'.`,
      }],
    });
  }

  if (config.kind === 'cli-mistral-vibe' && config.model !== null && !isVibeSupportedModel(config.model)) {
    throw new ExecutorConfigError({
      issues: [{
        path: ['model'],
        message: `cli-mistral-vibe model '${config.model}' is not in the enforced allowlist: ${VIBE_SUPPORTED_MODELS.join(', ')}`,
      }],
    });
  }

  if (config.kind === 'cli-codex' && config.reasoningEffort) {
    const model = config.model ?? CODEX_UNPINNED_MODEL;
    const ceiling = CODEX_EFFORT_CEILINGS[model];
    if (ceiling && REASONING_EFFORTS.indexOf(config.reasoningEffort) > REASONING_EFFORTS.indexOf(ceiling)) {
      throw new ExecutorConfigError({
        issues: [{
          path: ['reasoningEffort'],
          message: `reasoning effort '${config.reasoningEffort}' is above the '${ceiling}' ceiling of cli-codex model '${model}'.`,
        }],
      });
    }
  }

  return config;
}

/**
 * Reject an executor policy unless its adapter has a proven implementation.
 *
 * @param config - Validated executor configuration.
 * @param path - Error path prefix for nested fan-out entries.
 * @throws {@link ExecutorConfigError} If the requested policy is unsupported.
 */
/**
 * Which executor kinds can name MCP servers per lineage. DeepSeek Harness mounts one
 * through an opt-in `--patch`; every sibling either reads servers from a repo dotfolder
 * the lineage cannot vary or has no per-run switch.
 */
export const EXECUTOR_MCP_SERVER_CAPABILITY: Record<ExecutorKind, boolean> = {
  native: false,
  'cli-codex': false,
  'cli-claude-code': false,
  'cli-opencode': false,
  'cli-cursor': false,
  'cli-devin': false,
  'cli-pi': false,
  'cli-deepseek-harness': true,
  'cli-mistral-vibe': false,
};

/**
 * The servers a kind may mount per lineage when it cannot take an arbitrary name. DeepSeek
 * Harness has one MCP patch, so `code_mode` is the only server it can mount.
 */
export const EXECUTOR_MCP_SERVER_ROSTER: Partial<Record<ExecutorKind, readonly string[]>> = {
  'cli-deepseek-harness': ['code_mode'],
};

/**
 * Toolset names a lineage may never smuggle in through the MCP list: `delegation` spawns
 * sub-agents outside the runner's boundary, `memory` bleeds state across sessions, and
 * `clarify` waits on a user who is not there.
 */
export const MCP_SERVER_RESERVED_NAMES: readonly string[] = ['delegation', 'memory', 'clarify'];

/**
 * Reject a lineage that names MCP servers on an executor kind without a per-run MCP switch,
 * or that names a reserved toolset.
 *
 * @param config - Validated executor configuration.
 * @param path - Error path prefix for nested fan-out entries.
 * @throws {@link ExecutorConfigError} If the request cannot be honored.
 */
export function assertExecutorMcpServerCapability(
  config: ExecutorConfig,
  path: PropertyKey[] = [],
): void {
  const servers = config.liveTools.mcpServers;
  if (servers.length === 0) {
    return;
  }
  if (!EXECUTOR_MCP_SERVER_CAPABILITY[config.kind]) {
    throw new ExecutorConfigError({
      issues: [{
        path: [...path, 'liveTools', 'mcpServers'],
        message: `liveTools.mcpServers is not supported by executor kind '${config.kind}'; only cli-deepseek-harness names MCP servers per lineage`,
      }],
    });
  }
  const roster = EXECUTOR_MCP_SERVER_ROSTER[config.kind];
  const unmountable = roster ? servers.filter((name) => !roster.includes(name)) : [];
  if (unmountable.length > 0) {
    throw new ExecutorConfigError({
      issues: [{
        path: [...path, 'liveTools', 'mcpServers'],
        // unmountable is non-empty only when a roster exists, so roster is defined here.
        message: `liveTools.mcpServers for '${config.kind}' may name only ${roster!.join(', ')}; got ${unmountable.join(', ')}`,
      }],
    });
  }
  const reserved = servers.filter((name) => MCP_SERVER_RESERVED_NAMES.includes(name.toLowerCase()));
  if (reserved.length > 0) {
    throw new ExecutorConfigError({
      issues: [{
        path: [...path, 'liveTools', 'mcpServers'],
        message: `liveTools.mcpServers may not name a reserved toolset: ${reserved.join(', ')}`,
      }],
    });
  }
}

/**
 * Reject a lineage whose web-search policy its executor kind cannot honor.
 *
 * @param config - Validated executor configuration.
 * @param path - Error path prefix for nested fan-out entries.
 * @throws {@link ExecutorConfigError} If the policy is unsupported for the kind.
 */
export function assertExecutorWebSearchCapability(
  config: ExecutorConfig,
  path: PropertyKey[] = [],
): void {
  const policy = config.liveTools.webSearch;
  if (EXECUTOR_WEB_SEARCH_CAPABILITY_MATRIX[config.kind][policy]) {
    return;
  }

  throw new ExecutorConfigError({
    issues: [{
      path: [...path, 'liveTools', 'webSearch'],
      message: `web-search policy '${policy}' is not supported by executor kind '${config.kind}'`,
    }],
  });
}

interface ExecutorConfigSources {
  cli?: Partial<ExecutorConfig>;
  file?: Partial<ExecutorConfig>;
}

/**
 * Resolve an executor configuration by merging CLI and file sources.
 *
 * @param sources - CLI and file partial configs (CLI takes precedence).
 * @returns Validated ExecutorConfig.
 */
export function resolveExecutorConfig(sources: ExecutorConfigSources): ExecutorConfig {
  const merged = {
    ...(sources.file ?? {}),
    ...(sources.cli ?? {}),
  };
  return parseExecutorConfig(merged);
}

// ───────────────────────────────────────────────────────────────────
// 6. FAN-OUT CONFIG
// ───────────────────────────────────────────────────────────────────
//
// Opt-in layer ABOVE the single-executor path. When a fan-out config is present,
// the loop runs N executor "lineages" concurrently (capped), each running the
// existing sequential loop in its own isolated sub-packet. The single-executor
// path (executorConfigSchema / parseExecutorConfig) is untouched and remains the
// default; callers use EITHER a single `executor` OR a `fanout` block, never both.

const LINEAGE_LABEL_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const MAX_FANOUT_MODELS = 16;
const MAX_FANOUT_BRANCHES = 16;
const MAX_FANOUT_REPLICAS = 16;
const MAX_EXPANDED_LINEAGES = 256;

const lineageMetadataShape = {
  iterations: z.number().int().positive().nullable().default(null),
  promptFramework: z.string().min(1).nullable().default(null),
  assignment_model: z.enum(FANOUT_ASSIGNMENT_MODELS).default('flat_pool'),
  depends_on: z.array(z.string().trim().min(1)).default([]),
  touches: z.array(z.string().trim().min(1)).default([]),
};

/**
 * One fan-out lineage: a single executor config plus fan-out metadata.
 *
 * - `label`: directory-safe id for the lineage's isolated sub-packet.
 * - `count`: number of replicas of THIS config to run (e.g. 5x the same model).
 * - `iterations`: per-lineage max-iterations override; null = packet default.
 * - `promptFramework`: optional per-model prompt framing key (e.g. "costar",
 *   "tidd-ec") resolved against sk-prompt when a consumer renders the
 *   lineage prompt. null = consumer default. Loop-type-agnostic and optional, so
 *   research/review lineages that omit it are unaffected.
 * - `assignment_model`: defaults to the existing flat pool; `wave` is accepted
 *   only so the runtime guard can reject activation attempts explicitly.
 * - `depends_on` / `touches`: reserved dependency and path-domain metadata for
 *   a future guarded planner; flat-pool execution ignores them after logging.
 */
export const lineageExecutorSchema = executorConfigSchema.extend({
  label: z.string().min(1).regex(LINEAGE_LABEL_PATTERN, {
    message: "label must match /^[a-z0-9][a-z0-9-]*$/ (lowercase, digits, hyphens; dir-safe)",
  }),
  count: z.number().int().positive().max(MAX_FANOUT_REPLICAS).default(1),
  ...lineageMetadataShape,
});

export type LineageExecutor = z.infer<typeof lineageExecutorSchema>;

export const fanoutModelSchema = executorConfigSchema.extend({
  id: z.string().min(1).regex(LINEAGE_LABEL_PATTERN, {
    message: "id must match /^[a-z0-9][a-z0-9-]*$/ (lowercase, digits, hyphens; dir-safe)",
  }),
});

export const fanoutBranchSchema = z.object({
  id: z.string().min(1).regex(LINEAGE_LABEL_PATTERN, {
    message: "id must match /^[a-z0-9][a-z0-9-]*$/ (lowercase, digits, hyphens; dir-safe)",
  }),
  ...lineageMetadataShape,
});

const fanoutControlShape = {
  assignment_model: z.enum(FANOUT_ASSIGNMENT_MODELS).default('flat_pool'),
  concurrency: z.number().int().positive().max(8).default(2),
  maxRetries: z.number().int().nonnegative().max(5).default(5),
  // Stall detection defaults ON and is non-disableable while running autonomously: a
  // lineage that stops emitting progress is aborted and requeued within the ceiling and
  // fails loud, instead of hanging silently at 0% CPU until the hours-scale subprocess
  // timeout. Capped at 5 minutes; zero (the old opt-out) is now rejected, not accepted.
  lagCeilingMs: z.number().int().positive().max(300000).default(300000),
  progressHeartbeatSeconds: z.number().nonnegative().default(60),
  // Preserve is the default because attribution on a shared checkout is a guess, and a
  // restore acts on that guess by overwriting the bytes found on disk; restore is opt-in.
  // Strict: an unknown key in this block is usually a removed option the caller still
  // believes in, and a silently stripped key would run with none of the guard they named.
  containment: z.strictObject({
    mode: z.enum(['preserve', 'restore']).default('preserve'),
    // How many newly dirty paths outside the lineage, per progress heartbeat, mean a
    // second writer shares this checkout. A couple of them is ordinary life on a
    // working tree (a build, an editor save, a formatter); a burst is somebody else.
    // Three ignores the former and still catches the latter. Zero disables this arm.
    churnThreshold: z.number().int().nonnegative().default(3),
    // The same question asked of the whole run instead of one window: a neighbour that
    // dirties a path every few heartbeats never exceeds the per-window threshold above,
    // and a running total is the only count that sees it. Twelve sits above the slow
    // trickle a working tree produces on its own, and zero disables this arm.
    churnCumulativeThreshold: z.number().int().nonnegative().default(12),
  // `prefault` rather than `default`: Zod returns a default unparsed, so a literal that names
  // only some fields would leave the rest undefined at runtime while the type claims them all.
  }).prefault({ mode: 'preserve', churnThreshold: 3, churnCumulativeThreshold: 12 }),
  // The stop policy is a dispatch-level directive carried by the CLI flag, not
  // config data. Object parsing drops unknown keys silently, so a caller who put
  // it here would believe forced depth was pinned while the run stopped on
  // convergence instead -- and the artifacts would read as a legitimate
  // convergence, making the mistake invisible after the fact. Reject it loudly.
  stopPolicy: z.never().optional(),
};

export const legacyFanoutConfigSchema = z.object({
  executors: z.array(lineageExecutorSchema).min(1).max(MAX_FANOUT_BRANCHES),
  models: z.never().optional(),
  branches: z.never().optional(),
  replicas: z.never().optional(),
  ...fanoutControlShape,
});

export const fanoutManifestSchema = z.object({
  executors: z.never().optional(),
  models: z.array(fanoutModelSchema).min(1).max(MAX_FANOUT_MODELS),
  branches: z.array(fanoutBranchSchema).min(1).max(MAX_FANOUT_BRANCHES),
  replicas: z.number().int().positive().max(MAX_FANOUT_REPLICAS),
  ...fanoutControlShape,
});

/** Legacy executor lists and Cartesian manifests are intentionally exclusive. */
export const fanoutConfigSchema = z.union([
  legacyFanoutConfigSchema,
  fanoutManifestSchema,
]);

export type FanoutManifest = z.infer<typeof fanoutManifestSchema>;
type ParsedFanoutConfig = z.infer<typeof fanoutConfigSchema>;

/** Normalized fan-out config consumed by the existing scheduler. */
export interface FanoutConfig {
  readonly executors: LineageExecutor[];
  readonly assignment_model: FanoutAssignmentModel;
  readonly concurrency: number;
  readonly maxRetries: number;
  readonly lagCeilingMs: number;
  readonly progressHeartbeatSeconds: number;
  readonly containment: {
    readonly mode: 'preserve' | 'restore';
    readonly churnThreshold: number;
    readonly churnCumulativeThreshold: number;
  };
}

function isFanoutManifest(config: ParsedFanoutConfig): config is FanoutManifest {
  return Array.isArray(config.models);
}

function assertUniqueManifestIds(
  values: readonly { id: string }[],
  field: 'models' | 'branches',
): void {
  const seen = new Set<string>();
  values.forEach((value, index) => {
    if (seen.has(value.id)) {
      throw new ExecutorConfigError({
        issues: [{ path: [field, index, 'id'], message: `duplicate ${field.slice(0, -1)} id '${value.id}'` }],
      });
    }
    seen.add(value.id);
  });
}

/**
 * Compile a Cartesian manifest into the scheduler's existing lineage shape.
 *
 * @param manifest - Validated models-by-branches manifest.
 * @returns Deterministically ordered single-replica lineages.
 * @throws {@link ExecutorConfigError} If identifiers collide or exceed the legacy ceiling.
 */
export function compileFanoutManifest(manifest: FanoutManifest): LineageExecutor[] {
  assertUniqueManifestIds(manifest.models, 'models');
  assertUniqueManifestIds(manifest.branches, 'branches');

  const expandedCount = manifest.models.length * manifest.branches.length * manifest.replicas;
  if (expandedCount > MAX_EXPANDED_LINEAGES) {
    throw new ExecutorConfigError({
      issues: [{
        path: ['replicas'],
        message: `manifest expands to ${expandedCount} lineages; maximum is ${MAX_EXPANDED_LINEAGES}`,
      }],
    });
  }

  const lineages: LineageExecutor[] = [];
  const seenLabels = new Set<string>();
  for (const modelEntry of manifest.models) {
    const { id: modelId, ...executor } = modelEntry;
    for (const branchEntry of manifest.branches) {
      const { id: branchId, ...branch } = branchEntry;
      for (let replica = 1; replica <= manifest.replicas; replica += 1) {
        const label = `${branchId}-${modelId}-r${replica}`;
        if (seenLabels.has(label)) {
          throw new ExecutorConfigError({
            issues: [{
              path: ['branches'],
              message: `compiled lineage label '${label}' collides; choose unambiguous model and branch ids`,
            }],
          });
        }
        seenLabels.add(label);
        lineages.push({
          ...executor,
          ...branch,
          label,
          count: 1,
        });
      }
    }
  }
  return lineages;
}

/**
 * Surface the fan-out union branch that matched the input most closely.
 *
 * Zod reports a failed union as one issue whose message is only "Invalid input", while
 * the per-branch issues that name the offending field live in `issue.errors`. The branch
 * with the fewest issues recognized the most of the input, so reporting it keeps a single
 * unknown or mistyped key visible instead of hiding it behind the union wrapper.
 */
function normalizeFanoutUnionIssue(issue: z.ZodIssue): ExecutorConfigIssue[] {
  if (issue.code !== 'invalid_union' || issue.errors.length === 0) {
    return [{ path: issue.path, message: issue.message }];
  }
  const closest = issue.errors.reduce((best, candidate) =>
    (candidate.length < best.length ? candidate : best));
  return closest.flatMap(normalizeFanoutUnionIssue);
}

/**
 * Parse and validate a raw fan-out configuration.
 *
 * Each entry's executor subset is routed through {@link parseExecutorConfig} so
 * ALL existing kind/model/flag rules apply per lineage with zero duplication.
 * Labels must be unique and base-label (count>1) expansion must not collide.
 *
 * @param raw - Raw input to parse (JSON-parsed object).
 * @returns Validated FanoutConfig.
 * @throws {@link ExecutorConfigError} If validation fails.
 */
export function parseFanoutConfig(raw: unknown): FanoutConfig {
  const parsed = fanoutConfigSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ExecutorConfigError({ issues: parsed.error.issues.flatMap(normalizeFanoutUnionIssue) });
  }

  const parsedConfig = parsed.data;
  const hasManifest = isFanoutManifest(parsedConfig);

  if (hasManifest) {
    parsedConfig.models.forEach((entry, index) => {
      const { id: _id, ...executorSubset } = entry;
      try {
        parseExecutorConfig(executorSubset);
      } catch (err: unknown) {
        if (err instanceof ExecutorConfigError) {
          throw new ExecutorConfigError({
            issues: err.issues.map((issue) => ({ path: ['models', index, ...issue.path], message: issue.message })),
          });
        }
        throw err;
      }
    });
  }

  const executors = hasManifest
    ? compileFanoutManifest(parsedConfig)
    : parsedConfig.executors;
  const config: FanoutConfig = {
    executors,
    assignment_model: parsedConfig.assignment_model,
    concurrency: parsedConfig.concurrency,
    maxRetries: parsedConfig.maxRetries,
    lagCeilingMs: parsedConfig.lagCeilingMs,
    progressHeartbeatSeconds: parsedConfig.progressHeartbeatSeconds,
    containment: parsedConfig.containment,
  };

  // Reuse the canonical single-executor validator per entry (kind/model/flags).
  if (!hasManifest) {
    config.executors.forEach((entry, index) => {
      const {
        label: _label,
        count: _count,
        iterations: _iterations,
        promptFramework: _promptFramework,
        assignment_model: _assignmentModel,
        depends_on: _dependsOn,
        touches: _touches,
        ...executorSubset
      } = entry;
      try {
        parseExecutorConfig(executorSubset);
      } catch (err: unknown) {
        if (err instanceof ExecutorConfigError) {
          throw new ExecutorConfigError({
            issues: err.issues.map((issue) => ({ path: ['executors', index, ...issue.path], message: issue.message })),
          });
        }
        throw err;
      }
    });
  }

  // Labels must be unique among the declared lineages.
  const seenLabels = new Set<string>();
  config.executors.forEach((entry, index) => {
    if (seenLabels.has(entry.label)) {
      throw new ExecutorConfigError({
        issues: [{ path: ['executors', index, 'label'], message: `duplicate lineage label '${entry.label}'` }],
      });
    }
    seenLabels.add(entry.label);
  });

  // Expanded labels (count>1 → label-1, label-2, …) must not collide either.
  const expandedLabels = new Set<string>();
  for (const lineage of expandLineages(config)) {
    if (expandedLabels.has(lineage.label)) {
      throw new ExecutorConfigError({
        issues: [{ path: ['executors'], message: `expanded lineage label '${lineage.label}' collides; rename base labels` }],
      });
    }
    expandedLabels.add(lineage.label);
  }

  return config;
}

/**
 * Validate every expanded lineage before the scheduler or a subprocess can run.
 *
 * @param lineages - Concrete scheduler inputs after replica expansion.
 * @throws {@link ExecutorConfigError} If any kind-policy combination is unsupported.
 */
export function preflightFanoutCapabilities(lineages: readonly LineageExecutor[]): void {
  lineages.forEach((lineage, index) => {
    assertExecutorWebSearchCapability(lineage, ['lineages', index]);
    assertExecutorMcpServerCapability(lineage, ['lineages', index]);
  });
}

/**
 * Expand a fan-out config into concrete per-replica lineages.
 *
 * A `count` of 1 keeps the base label; `count > 1` yields `${label}-1` …
 * `${label}-N`. Each expanded lineage carries `count: 1` so downstream
 * consumers see one runnable unit per element.
 *
 * @param config - Validated FanoutConfig.
 * @returns Flat list of single-replica lineages (one runnable unit each).
 */
export function expandLineages(config: FanoutConfig): LineageExecutor[] {
  const lineages: LineageExecutor[] = [];
  for (const entry of config.executors) {
    if (entry.count === 1) {
      lineages.push({ ...entry, count: 1 });
      continue;
    }
    for (let replica = 1; replica <= entry.count; replica += 1) {
      lineages.push({ ...entry, label: `${entry.label}-${replica}`, count: 1 });
    }
  }
  return lineages;
}
