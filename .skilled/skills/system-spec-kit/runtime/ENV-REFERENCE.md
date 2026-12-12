---
title: SPECKIT Environment Variable Reference
description: Environment variables read by the surviving spec-kit engine (validation orchestrator, generated metadata, level contracts, continuity writer and runtime hook adapters), plus shared, advisor-owned and external run-surface names documented for adjacent operator setup.
---

# SPECKIT Environment Variable Reference

> Environment variables read by the spec-kit engine in this package, plus the shared IPC and skill-advisor variables that live outside it but are documented here because operators configure them alongside it.

---

## 1. OVERVIEW

All variables are optional. The engine runs with sensible defaults when none are set. Variables use **graduated semantics** unless noted: they default to ON and you disable them by setting `=false`.

`/doctor:env` reads this file at run time, then adds every setting in the root `.env.example` that this file does not document, with the default and description written on that line. It shows a switch's default and where it is set, by name only, and saves a preference only after you approve the exact line and destination. The root README's Environment Settings section says where to set a value locally.

**What this package still is.** The memory engine was removed. The MCP transport (`context-server`), the memory tools and handlers, the memory database and its launcher, sqlite vector search, the in-package embedding providers, the evals and migrations, and the spec-memory CLI shim and plugin bridge are all gone. What remains is the spec-kit engine: the validation orchestrator, the graph and description metadata generators, the documentation level contracts, the continuity writer's imports, and the runtime hook adapters under `hooks/` for Claude, Codex, Cursor, Devin and Pi.

**What is documented elsewhere but kept here.** The skill advisor and the shared IPC code under `.skilled/skills/system-spec-kit/shared` and `.skilled/bin` were not touched by the removal. Their variables keep rows below, and each row's Source column names the file that reads it so ownership is unambiguous. The DeepSeek Harness run surface is documented by name only for adjacent setup. Its runtime owns those settings.

**Flag convention:**

| Pattern | Meaning |
|---------|---------|
| `!== 'false'` | **Graduated ON**: enabled by default, set `false` to disable |
| `=== 'true'` | **Opt-in OFF**: disabled by default, set `true` to enable |
| `parseFloat(... \|\| 'N')` | Numeric with fallback default N |
| `?.trim()` | String, empty = use default |

### Flag inventory

**There is no longer a feature-flag registry to tabulate.** `lib/search/search-flags.ts` was deleted with the memory engine, taking about ninety retrieval, ranking, graph, cognitive and feedback gates with it. `lib/config/capability-flags.ts` survives but now declares six gates, all of them in [Section 3](#3-spec-validation-and-generated-metadata): `SPECKIT_GENERATOR_HARDENING`, `SPECKIT_GENERATED_METADATA_GRANDFATHER`, `SPECKIT_GENERATED_METADATA_DRIFT_GATE`, `SPECKIT_IDENTITY_MERGE_SAFETY`, `SPECKIT_IDEMPOTENT_DESCRIPTION_WRITES` and `SPECKIT_STATUS_COMPLETION_CONSISTENCY_GATE`.

Every variable below now lives in the section that owns its reader, and each row's Source column names that file. If you are looking for a flag that used to be in this table and cannot find it, it was retired: nothing reads it, and setting it does nothing.
Total unique variables documented: 216, counted as unique backticked names in the `Variable` column of every table below. Recount with that method when adding rows. Multi-variable cells count once per name. The flag tables name their variables in a `governing env var` column instead, so the four names that appear only there (`SPECKIT_DIRECTIVE_LIFECYCLE_DEDUP`, `SPECKIT_DIRECTIVE_LIFECYCLE_STATE_DIR`, `SPECKIT_ENTITY_CONFIG_PATH`, `SPECKIT_PI_DIRECTIVE_DEDUP`) sit outside this count. With them the document names 220. Every spec-kit-owned name must have a verified reader in its source. The DeepSeek Harness names are listed for adjacent setup and are verified against its external run-surface documentation.

### Data Quality and Generator Hardening (028/005)

Generator and validation-gate flags for the spec-data-quality and generator-hardening packets. Most have since graduated to default-on and enforcing. The two that stay off are the grandfather escape hatch and the status-completion gate, which is held in report mode until its existing backlog is reviewed. These are the live half of the flag surface: unlike the retrieval registry in the table above, changing one of these affects `validate.sh` and the metadata generators.

| flag name | default state (ON/OFF) | governing env var | which automation it gates | runtime read site |
| --- | --- | --- | --- | --- |
| Generator hardening | ON | `SPECKIT_GENERATOR_HARDENING` | Persists the graph-metadata `source_fingerprint`, routes the phase-parent classification and the derived children list through one `listPhaseChildren` enumeration, and moves access/freshness telemetry to the index-layer store so a read or resume no longer dirties the generated JSON | `lib/config/capability-flags.ts`, `lib/graph/graph-metadata-parser.ts`, `lib/spec/is-phase-parent.ts`, `lib/graph/access-telemetry.ts`, `lib/resume/resume-ladder.ts`, `lib/validation/generated-metadata-integrity.ts` |
| Generated-metadata grandfather | OFF (enforcing) | `SPECKIT_GENERATED_METADATA_GRANDFATHER` | Graduated default-off-enforcing: a generated-metadata integrity violation (including a missing or mismatched `source_fingerprint`) is a hard strict error. Set `true`/`1` to restore the non-blocking report-mode `info` for a tree that has not been restamped | `lib/config/capability-flags.ts`, `lib/validation/generated-metadata-integrity.ts` |
| Status-completion consistency gate | OFF (report mode) | `SPECKIT_STATUS_COMPLETION_CONSISTENCY_GATE` | New check, inverse polarity from the flag above: cross-checks a stored `derived.status: complete` against `completion_pct`/open `tasks.md` items. Default OFF because a repo-wide sweep found 213 folders already mislabeled `complete` by a prior `deriveStatus` defect (fixed separately). A disagreement surfaces in `--strict` output but stays non-blocking until the existing backlog is reviewed. Set `true`/`1` to enforce (fails strict) | `lib/config/capability-flags.ts`, `lib/validation/generated-metadata-integrity.ts` |
| Identity and merge safety | ON | `SPECKIT_IDENTITY_MERGE_SAFETY` | Graduated default-on: both generators resolve a shared specs-root-relative spec-folder identity and the merge preserves a non-null parent plus unions children so a scoped re-derive cannot erase lineage. Set `false`/`0`/`off` to restore the legacy caller-base path and spread merge | `lib/config/capability-flags.ts`, `lib/graph/graph-metadata-parser.ts` |
| Idempotent description writes | ON | `SPECKIT_IDEMPOTENT_DESCRIPTION_WRITES` | Graduated default-on: a per-folder description write whose only delta is the volatile stamp is skipped and the aggregate-cache write is gated on a real member delta, preserving the prior timestamp. Set `false`/`0`/`off` to restore the unconditional legacy write | `lib/config/capability-flags.ts` |
| Generated-metadata z-exclusion | ON | `SPECKIT_GENERATED_METADATA_Z_EXCLUSION` | Excludes `z-future` staging directories from the spec-folder discovery scanner. `z_archive` stays in the scan. Set `false` to restore the prior scanner that descended them | `lib/search/folder-discovery.ts` |
| Entity config path override | (bundled rules) | `SPECKIT_ENTITY_CONFIG_PATH` | Points `resolveExtractionRules()` at a JSON rule file. A readable, valid file replaces the built-in rules. Any read, parse or validation failure logs a warning and falls back to the built-in set | `lib/extraction/entity-extractor.ts` |
| Metadata disk-path consistency enforce | ON (enforcing) | `SPECKIT_METADATA_DISK_CONSISTENCY_ENFORCE` | Advisory→enforce toggle for the `METADATA_DISK_PATH_CONSISTENCY` rule: a `description.json`/`graph-metadata.json` path mismatch against the on-disk folder fails `--strict`. Graduated 2026-07-10 on a reconciled tree-wide census (1,130 real mismatches reconciled. Remaining residual is non-production paths, see 019-validation-enforce-graduation/implementation-summary.md). Set `false` to fall back to advisory-only | `cli/rules/check-metadata-disk-consistency.sh` |
| Status cross-doc consistency enforce | ON (enforcing) | `SPECKIT_STATUS_CROSS_DOC_ENFORCE` | Advisory→enforce toggle for the `STATUS_CROSS_DOC_CONSISTENCY` rule: a classified-status disagreement between `spec.md` and `implementation-summary.md` fails `--strict`. Graduated 2026-07-10 on a reconciled tree-wide census (2 documented residuals remain, see 019-validation-enforce-graduation/implementation-summary.md). Set `false` to fall back to advisory-only | `cli/rules/check-status-cross-doc-consistency.sh` |
| Graph metadata child-drift enforce | ON (enforcing) | `SPECKIT_CHILD_DRIFT_ENFORCE` | Advisory→enforce toggle for the `GRAPH_METADATA_CHILD_DRIFT` rule: a phase parent's `children_ids` missing an on-disk phase child fails `--strict`. Also gates a dist-presence freshness guard on the child-scanner dependency, so a stale or missing scanner build fails closed rather than silently reporting clean. Graduated 2026-07-10 on a reconciled tree-wide census, see 019-validation-enforce-graduation/implementation-summary.md. Set `false` to fall back to advisory-only | `cli/rules/check-graph-metadata-child-drift.sh`, `cli/lib/dist-freshness.cjs` |

### Provisional Measurement Contract

Publication-facing metric rows now use the shared measurement contract from `lib/context/shared-payload.ts`.

- Every publishable metric field must declare one certainty label: `exact`, `estimated`, `defaulted`, or `unknown`.
- Headline multipliers stay blocked unless prompt, completion, cache-read, and cache-write token fields all have `provider_counted` authority. Later packets should reuse `canPublishMultiplier()` instead of inventing packet-local gates.
- Publication-grade rows must carry methodology metadata with `schemaVersion`, `methodologyStatus`, and at least one provenance entry before they can be emitted.
- No environment variable disables or downgrades this contract. The telemetry and eval toggles that once fed it were removed with the memory engine, and nothing replaced them.

### Hook kill-switches

Every repo-authored hook concern is enabled by default except two: `session-handover`, which ships on for Claude Code and off for every other runtime, and `claude-user-hook-sync`, which ships off everywhere because it rewrites the operator's own Claude settings. Its enable flags decide in order: the runtime's own `SYSTEM_SESSION_HANDOVER_<RUNTIME>_ENABLED` when it holds a value, then `SYSTEM_SESSION_HANDOVER_ENABLED` when it holds one, and with both empty only Claude Code runs. Set the master flag or one canonical concern flag to a truthy value (`1`, `true`, `yes`, or `on`, case-insensitive) to disable that surface. Resolver failures are fail-open.

Flags can be set as environment variables **or** in a config file: copy `.skilled/hooks/hook-flags.env.example` to `.skilled/hooks/hook-flags.env` (gitignored) and set the same `KEY=value` names there. A real environment variable always overrides the file, so a persisted default can be flipped back for one session. `HOOK_FLAGS_CONFIG` overrides the config file path.

**These names are derived, not written down.** `concernFlag()` in `.skilled/hooks/shared/hook-flags.cjs` builds the default shape `SYSTEM_<CONCERN>_DISABLED` from the concern slug, and `CONCERN_CANONICAL` overrides it for the six concerns owned by a named surface (`goal`, `dispatch`, `mcp-route-guard`, `codex-watchdog`, `git-preflight`, `post-edit-quality`). Grepping the repo for one of the derived names therefore finds nothing, which is expected and not evidence the flag is dead. The Source column below names the surface the concern gates, not a literal read site.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `SYSTEM_HOOKS_DISABLED` | unset (enabled) | truthy disable flag | Master switch for every concern below. Alias: `MK_HOOKS_DISABLED`. | `.skilled/hooks/shared/hook-flags.{cjs,mjs,sh}` |
| `SYSTEM_SKILL_ADVISOR_DISABLED` | unset (enabled) | truthy disable flag | Disables skill-advisor injection and makes the `advisor_recommend` direct call abstain. Aliases: `SYSTEM_SKILLED_ADVISOR_DISABLED`, `SYSTEM_SKILLED_ADVISOR_HOOK_DISABLED`, `SYSTEM_SKILLED_ADVISOR_PLUGIN_DISABLED`, `SYSTEM_SKILL_ADVISOR_HOOK_DISABLED`, `SYSTEM_SKILL_ADVISOR_PLUGIN_DISABLED`, `SPECKIT_SKILL_ADVISOR_HOOK_DISABLED`, `SPECKIT_SKILL_ADVISOR_PLUGIN_DISABLED`, `MK_SKILL_ADVISOR_DISABLED`, `MK_SKILL_ADVISOR_HOOK_DISABLED`, `MK_SKILL_ADVISOR_PLUGIN_DISABLED`. | `system-skilled-advisor/hooks/claude/user-prompt-submit.ts`, `.opencode/plugins/system-skilled-advisor.js`, `system-skilled-advisor/runtime/lib/advisor-disabled.ts`, `system-skilled-advisor/runtime/skill-advisor-cli.ts`, `system-skilled-advisor/runtime/handlers/advisor-recommend.ts` |
| `SYSTEM_SPEC_GATE_DISABLED` | unset (enabled) | disable flag (1) | Disables Gate-3 delivery and enforcement. Alias: `SPECKIT_SPEC_GATE_DISABLED`. | `hooks/lib/spec-gate/spec-gate-core.mjs`, `.opencode/plugins/system-spec-gate.js` |
| `SYSTEM_COMPLETION_DISABLED` | unset (enabled) | truthy disable flag | Disables completion-evidence warnings. Aliases: `SYSTEM_COMPLETION_SENTINEL_DISABLED`, `SYSTEM_SPECKIT_COMPLETION_DISABLED`. | `hooks/*/completion-evidence*`, `.opencode/plugins/system-completion-sentinel.js` |
| `CODEX_WATCHDOG_DISABLED` | unset (enabled) | truthy disable flag | Disables Codex hook-drift warnings. No aliases. | `.opencode/plugins/codex-hooks-watchdog.js` |
| `SYSTEM_PERMISSION_POLICY_DISABLED` | unset (enabled) | truthy disable flag | Disables Devin permission-policy decisions. No aliases. | `hooks/devin/permission-request-policy.mjs` |
| `SYSTEM_DIRECTIVE_LIFECYCLE_DISABLED` | unset (enabled) | truthy disable flag | Disables directive lifecycle boundary handling. No aliases. | `system-skilled-advisor/hooks/claude/directive-lifecycle-boundary.ts`, `hooks/claude/directive-lifecycle-boundary.ts` |
| `SYSTEM_DISPATCH_DISABLED` | unset (enabled) | truthy disable flag | Disables dispatch preflight and audit hooks. Alias: `CLI_DISPATCH_AUDIT_DISABLED`. | `.skilled/hooks/cli-dispatch/`, `.opencode/plugins/cli-dispatch-audit.js` |
| `SK_CODE_POST_EDIT_QUALITY_DISABLED` | unset (enabled) | truthy disable flag | Disables post-edit quality warnings. No aliases. | `.skilled/hooks/post-edit-quality/`, `.opencode/plugins/sk-code-post-edit-quality.js` |
| `SYSTEM_TASK_DISPATCH_DISABLED` | unset (enabled) | truthy disable flag | Disables task-dispatch warnings and denials. No aliases. | `.skilled/hooks/subagent-dispatch-guard/`, `.opencode/plugins/system-deep-loop-guard.js` |
| `SYSTEM_DECISION_CAPTURE_DISABLED` | unset (enabled) | truthy disable flag | Disables operator decision capture: the answer hooks and plugins queue nothing and the stop hook sends no save nudge. No aliases. | `.skilled/hooks/decision-capture/`, `.opencode/plugins/decision-capture.js`, `hooks/claude/session-stop.ts` |
| `SYSTEM_ASK_SURFACE_DISABLED` | unset (enabled) | truthy disable flag | Disables the ask-surface guard: a turn ending in a typed option menu is neither sent back nor logged as a fire. No aliases. | `.skilled/hooks/ask-surface-guard/`, `.opencode/plugins/ask-surface-guard.js` |
| `SYSTEM_ENV_SECRET_GUARD_DISABLED` | unset (enabled) | truthy disable flag | Disables the dotenv guard: reads and writes of `.env` files are no longer refused, the after-call check stops, and the three OpenCode inspection tools report that they are disabled. Read from the process environment only, never from `hook-flags.env`, which an agent can write. No aliases. | `.skilled/hooks/env-secret-guard/`, `.opencode/plugins/env-secret-guard.js` |
| `SYSTEM_OVERLAY_GUARD_DISABLED` | unset (enabled) | truthy disable flag | Turns the whole overlay guard off: an edit to a file a vendored copy's overlay owns is no longer refused, and with `strictWrites` on neither is a write no overlay owns. No aliases. | `.skilled/hooks/overlay-guard/`, `.opencode/plugins/overlay-guard.js` |
| `MCP_ROUTE_GUARD_DISABLED` | unset (enabled) | truthy disable flag | Disables MCP route warnings and audit records. No aliases. | `.skilled/hooks/mcp-route-guard/`, `.opencode/plugins/mcp-route-guard.js` |
| `SYSTEM_NATIVE_MCP_ADVISORY_DISABLED` | unset (enabled) | truthy disable flag | Disables the native MCP migration advisory. No aliases. | `.skilled/hooks/native-mcp-advisory/`, `.opencode/plugins/native-mcp-advisory.js`, `.pi/extensions/native-mcp-advisory.ts` |
| `OPENCODE_GOAL_DISABLED` | unset (enabled) | truthy disable flag | Disables goal injection and tools. Alias: `OPENCODE_GOAL_PLUGIN_DISABLED`. | `.skilled/hooks/goal/`, `.opencode/plugins/opencode-goal.js` |
| `SK_GIT_PREFLIGHT_DISABLED` | unset (enabled) | truthy disable flag | Disables git-preflight advisories. No aliases. | `.skilled/skills/sk-git/scripts/hooks/`, `.opencode/plugins/sk-git-preflight-advisory.js` |
| `SYSTEM_SESSION_LIFECYCLE_DISABLED` | unset (enabled) | truthy disable flag | Disables session-start, stop, and compaction hook handling. No aliases. | `hooks/{claude,codex,cursor,devin,pi}/session-*` |
| `SYSTEM_GIT_WORKTREE_GUARD_DISABLED` | unset (enabled) | truthy disable flag | Disables the worktree warning. Aliases: `SYSTEM_WORKTREE_GUARD_DISABLED` (pre-rename), `SPECKIT_WORKTREE_GUARD=off` (caller-side, exact `off` grammar). | `.skilled/bin/worktree-guard.sh`, `hooks/pi/session-start-advisories.ts` |
| `SPECKIT_WORKTREE_AUTOREAP` | `1` (enabled) | `0`, `off`, `false` or `no` disables | Stops only the session-start sweep that removes merged, idle, clean numbered worktrees, run detached at most once per 6 hours. The worktree warning still runs; disabling the guard stops both. | `.skilled/bin/worktree-guard.sh`, `.skilled/bin/worktree-reaper.sh` |
| `SPECKIT_WORKTREE_BASE` | unset (git config `speckit.worktreeBase`, then `<repo>/.worktrees`) | path | Directory that holds the numbered and wrapper worktrees, so they can live outside the checkout. A leading `~/` expands to the home directory and a relative path resolves against the main checkout. The environment variable outranks the git config key. | `.skilled/bin/worktree-session.sh`, `.skilled/bin/worktree-reaper.sh`, `.skilled/skills/sk-git/scripts/worktree-naming.sh`, `.skilled/commands/doctor/scripts/git-setup-check.cjs` |
| `SPECKIT_GIT_TIMEOUT` | `20` | seconds | Seconds one index-reading git call may take in the git hooks, the launcher and the worktree reaper before it is stopped. A non-numeric or zero value falls back to 20. A hook that hits the bound blocks with `BLOCKED [gate:git-timeout]`, and the worktree reaper keeps what it was judging. The internal `GIT_BOUND_SECONDS` override outranks this setting when it is set. | `.skilled/scripts/git-hooks/lib/bounded-git.sh`, `.skilled/bin/worktree-reaper.sh`, `.skilled/bin/worktree-session.sh` |
| `SPECKIT_WORKTREE_ADD_TIMEOUT` | `60` | seconds | Seconds the launcher gives `git worktree add` before it fails the launch. The launcher hands the value to the git bound for that one call, so a non-numeric or zero value falls back to the 20 second git bound. | `.skilled/bin/worktree-session.sh` |
| `SPECKIT_FSMON_REAPER` | unset (`fsmonitor-daemon-reaper.sh` beside the caller) | path | Overrides the fsmonitor daemon reaper script that the launcher's idle sweep, the worktree reaper's removal step and the doctor run. | `.skilled/bin/worktree-session.sh`, `.skilled/bin/worktree-reaper.sh`, `.skilled/commands/doctor/scripts/git-setup-check.cjs` |
| `SPECKIT_WORKTREE_REAPER` | unset (`worktree-reaper.sh` beside the guard) | path | Overrides the worktree reaper script that the session-start sweep and the doctor's numbered-worktree count run. | `.skilled/bin/worktree-guard.sh`, `.skilled/commands/doctor/scripts/git-setup-check.cjs` |
| `FSMON_PROBE_TIMEOUT` | `15` | seconds | Seconds one `lsof` listing, and in the fsmonitor daemon reaper one git call, may take before it is stopped. The worktree reaper counts an unfinished listing as a busy worktree and keeps it, and falls back to 15 on a non-numeric or zero value. The fsmonitor daemon reaper refuses to run on a non-numeric value. | `.skilled/bin/worktree-reaper.sh`, `.skilled/bin/fsmonitor-daemon-reaper.sh` |
| `SYSTEM_BOTS_ENQUEUE_DISABLED` | unset (enabled) | truthy disable flag | Disables the bots enqueue leg of the post-commit hook, so a commit in a repository that opts in with `gitHookTrigger` queues no bot request. The leg is the `bots-enqueue` hook concern. | `.skilled/scripts/git-hooks/post-commit`, `.skilled/hooks/shared/hook-flags.sh` |
| `NO_COLOR` | unset (colour on) | string | A display switch rather than a kill switch. Any non-empty value makes `bots ui` draw without colour, and the verb passes `--mono` to the screen binary, which also reads `NO_COLOR` and `TERM` itself, so a direct `bots-ui` run draws mono too. | `.skilled/bin/bots.cjs` |
| `SYSTEM_GIT_HOOKS_CHECK_DISABLED` | unset (enabled) | truthy disable flag | Disables the git-hooks installation warning. Caller-side alias: `SPECKIT_GIT_HOOKS_GUARD=off` (exact `off` grammar). | `.skilled/bin/check-git-hooks.sh`, `hooks/pi/session-start-advisories.ts` |
| `SYSTEM_DIST_FRESHNESS_DISABLED` | unset (enabled) | truthy disable flag | Disables dist-freshness checks. No aliases. | `.skilled/skills/sk-code/sk-code-quality/scripts/check-dist-staleness.sh`, `.opencode/plugins/system-dist-freshness-guard.js` |
| `SYSTEM_SESSION_CLEANUP_DISABLED` | unset (enabled) | truthy disable flag | Disables session cleanup and teardown. No aliases. | `.skilled/scripts/session-cleanup.sh`, `.opencode/plugins/session-cleanup.js` |
| `SYSTEM_HOOK_INSTALL_DISABLED` | unset (enabled) | truthy disable flag | Disables Codex hook installation and check mode. No aliases. | `.skilled/bin/install-codex-hooks.mjs`, `hooks/pi/session-start-advisories.ts` |
| `SYSTEM_GIT_COMMIT_HOOKS_DISABLED` | unset (enabled) | truthy disable flag | Emergency-off switch for the pre-commit chain. No aliases. Unset keeps every pre-commit gate active. The mass-deletion gate belongs to pre-push and has its own switch. | `.skilled/scripts/git-hooks/pre-commit` |
| `SYSTEM_LIVE_SYNC_DISABLED` | unset (enabled) | truthy disable flag | Master switch for the whole live-sync loop: post-commit autosync publish, SessionStart primary reconcile, IDE follower auto-start, and self-heal hook auto-install. No aliases. | `.skilled/scripts/git-hooks/post-commit`, `.skilled/bin/check-git-hooks.sh`, `.skilled/bin/git-primary-reconcile.sh`, `.skilled/bin/git-live-follow.sh` |
| `SYSTEM_PRIMARY_RECONCILE_DISABLED` | unset (enabled) | truthy disable flag | Disables SessionStart reconciliation of the clean primary live checkout only. Publish, follower, and self-heal legs keep running. No aliases. | `.skilled/bin/git-primary-reconcile.sh` |
| `SYSTEM_LIVE_FOLLOW_DISABLED` | unset (enabled) | truthy disable flag | Disables the IDE checkout follower auto-start only. The publish and self-heal legs keep running. No aliases. | `.skilled/bin/git-live-follow.sh` |
| `SYSTEM_SESSION_HANDOVER_DISABLED` | unset (no effect, the concern is on for Claude Code and off elsewhere by default) | truthy disable flag | Disables every session-handover hook on every runtime: the nudge, the arm, the compact pointers, the Claude sub-agent guard, the Codex prompt seed, the Pi extension, the OpenCode plugin and the Vibe parts. Wins over `SYSTEM_SESSION_HANDOVER_ENABLED` and every per-runtime enable flag. Its second spelling `SYSTEM_IN_SESSION_HANDOVER_DISABLED` answers while this one is unset or blank. Also read from `.skilled/hooks/hook-flags.env`. | `.skilled/hooks/session-handover/` |
| `SYSTEM_SESSION_HANDOVER_ENABLED` | unset (on for Claude Code, off elsewhere) | enable flag | Turns on the session-handover hooks on every runtime, which ship off everywhere but Claude Code: the nudge, the arm, the compact pointers, the Codex prompt seed, the Pi extension, the OpenCode plugin and the Vibe parts. `0` turns them off on Claude Code too, except the goal-command start claim, which the Claude compact pointer still delivers. A per-runtime flag below overrides it for that runtime. `SYSTEM_SESSION_HANDOVER_DISABLED` and the master switch still win over it. While it is off, `/speckit:handoff` refuses and auto-compaction stays the fallback. Its second spelling `SYSTEM_IN_SESSION_HANDOVER_ENABLED` answers while this one is unset or blank. Also read from `.skilled/hooks/hook-flags.env`. | `.skilled/hooks/shared/hook-flags.cjs`, `.skilled/hooks/session-handover/` |
| `SYSTEM_SESSION_HANDOVER_CLAUDE_ENABLED`, `SYSTEM_SESSION_HANDOVER_CODEX_ENABLED`, `SYSTEM_SESSION_HANDOVER_PI_ENABLED`, `SYSTEM_SESSION_HANDOVER_OPENCODE_ENABLED`, `SYSTEM_SESSION_HANDOVER_CURSOR_ENABLED`, `SYSTEM_SESSION_HANDOVER_DEVIN_ENABLED`, `SYSTEM_SESSION_HANDOVER_VIBE_ENABLED` | unset (falls back to `SYSTEM_SESSION_HANDOVER_ENABLED`) | per-runtime enable flag | Turns the session-handover hooks on (`1`) or off (`0`) for one runtime. A non-empty value wins over `SYSTEM_SESSION_HANDOVER_ENABLED` for that runtime, and an empty or unset value falls back to it. Each key is read from the environment first, then from `.skilled/hooks/hook-flags.env`, and the per-runtime rule applies after that, so a file `SYSTEM_SESSION_HANDOVER_CLAUDE_ENABLED=0` beats an environment `SYSTEM_SESSION_HANDOVER_ENABLED=1` for Claude Code. `SYSTEM_SESSION_HANDOVER_DISABLED` and the master switch still win. Each reads its second spelling `SYSTEM_IN_SESSION_HANDOVER_<RUNTIME>_ENABLED` while it is unset or blank. Example: `SYSTEM_SESSION_HANDOVER_ENABLED=1` with `SYSTEM_SESSION_HANDOVER_CLAUDE_ENABLED=0` is on for every runtime except Claude Code. | `.skilled/hooks/shared/hook-flags.cjs`, `.skilled/hooks/session-handover/` |
| `SYSTEM_CLAUDE_USER_HOOK_SYNC_ENABLED` | unset (off) | enable flag | Turns on the Claude user-hook sync: at each Claude Code session start in a primary checkout, `.skilled/bin/sync-claude-user-hooks.mjs --session-start` replaces every Skilled-owned hook in `~/.claude/settings.json` with this checkout's `.claude/settings.json` hooks and keeps every other key and hook. The first write keeps `~/.claude/settings.json.pre-skilled-hook-sync`. A linked worktree never syncs. Set it in the `.skilled/hooks/hook-flags.env` of the checkout that should own the copy; an environment value turns it on for every checkout. `SYSTEM_CLAUDE_USER_HOOK_SYNC_DISABLED` and the master switch still win. Also read from `.skilled/hooks/hook-flags.env`. | `.skilled/hooks/shared/hook-flags.cjs`, `.skilled/bin/sync-claude-user-hooks.mjs` |
| `SYSTEM_CLAUDE_USER_HOOK_SYNC_DISABLED` | unset (no effect, the concern is off by default) | truthy disable flag | Stops the Claude user-hook sync even while `SYSTEM_CLAUDE_USER_HOOK_SYNC_ENABLED` is set. No aliases. Also read from `.skilled/hooks/hook-flags.env`. | `.skilled/bin/sync-claude-user-hooks.mjs` |
| `SPECKIT_AUTOSYNC` | unset (defaults to 1 in wrapper sessions) | truthy flag | Per-launch publish opt-out for the live-sync loop. Wrapper sessions export 1 unless a pre-set 0 overrides it. With `SPECKIT_LIVE_BRANCH` it also lets pre-push update that exact branch without approval. Creating it still needs approval. | `.skilled/bin/worktree-session.sh`, `.skilled/scripts/git-hooks/post-commit` |
| `SPECKIT_LIVE_BRANCH` | (unset) | string | The live branch a wrapper session publishes its commits to, resolved from the primary checkout. Pre-push lets an update to exactly this branch through the remote gate when `SPECKIT_AUTOSYNC=1`. | `.skilled/bin/worktree-session.sh` |

`SYSTEM_SPEC_GATE_ENFORCE` is an opt-in control for denial, not a kill-switch. **`SPECKIT_DIST_AUTO_REBUILD` is not a disable flag**: it controls rebuild behavior after a freshness check and does not stop the check from running.

The session-handover concern's tuning variables are read directly by `.skilled/hooks/session-handover/`, not through the kill-switch resolver:

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `SESSION_HANDOVER_THRESHOLD` | `0.80` | number (0..1) | Fraction of the effective context window that triggers the handoff nudge. Keep it well above a fresh session's startup fill plus its remaining work. Codex live runs chained at `0.12` because each fresh session reached about 10% on startup alone. Also read from `.skilled/hooks/hook-flags.env`. | `.skilled/hooks/session-handover/` |
| `SESSION_HANDOVER_WINDOW_TOKENS` | (unset) | number (positive int, tokens) | Overrides the effective context window the fill ratio is measured against. Unset resolves `autoCompactWindow` from the Claude settings files, then one million tokens for a model id with the `[1m]` marker. Otherwise the window is unknown and the nudge is skipped. | `.skilled/hooks/session-handover/` |
| `SESSION_HANDOVER_MAX_HOPS` | `10` | number (non-negative int) | Relaunches allowed per `skilled-loop` run. The cap is enforced at three points: the wrapper declines a record at or above it, `prepare` writes no record and exits 3 with the manual claim command, and the killer unarms the record with reason `hop-cap` and sends no signal. Adapters stop nudging at the cap. Zero is accepted and declines every hop. Also read from `.skilled/hooks/hook-flags.env`. | `.skilled/hooks/session-handover/` |
| `SESSION_HANDOVER_MAX_AGE_MIN` | `10` | number (minutes) | Minutes an armed relaunch file stays valid. Also read from `.skilled/hooks/hook-flags.env`. | `.skilled/hooks/session-handover/` |
| `SESSION_HANDOVER_NOTIFY_HOPS` | (unset) | boolean | Set to `1` for a macOS notice each time a session hands over to a fresh one. Off by default. Also read from `.skilled/hooks/hook-flags.env`. | `.skilled/hooks/session-handover/lib/hop-history.cjs` |
| `SESSION_HANDOVER_GOAL` | (unset, on) | boolean | Set to `0`, `false`, `off` or `no` to stop a hand-over from carrying the sender's goal. `prepare` and `keep` then write, replace and remove no `goal_packet` note field, and `claim` and the wrapper pass no packet on. With it on, the two commands rewrite the field on every call from a goal they can prove, and a Codex sender has none. Also read from `.skilled/hooks/hook-flags.env`. | `.skilled/hooks/session-handover/` |
| `SESSION_HANDOVER_REPO_ROOT` | (unset) | string (absolute path) | Repository root that planned handoff note paths resolve under. Unset falls back to the install root that holds the concern, so a runtime started in a subdirectory still writes under the repo root. The `skilled-loop` wrapper exports it as its own real checkout root, keeping a value the caller exported outside a loop, so every CLI copy a looped session runs uses one handoffs directory. The generic `REPO_ROOT` is not read. | `.skilled/hooks/session-handover/` |
| `SKILLED_LOOP_TRUSTED_CHECKOUTS` | (unset) | string (colon-separated absolute paths) | Extra checkouts whose `.skilled/bin/skilled-loop` the sourced shell shim may run. The shim always trusts the checkout it was sourced from and the linked worktrees registered to it. Unset or empty trusts nothing extra. Only an operator sets it. | `.skilled/bin/skilled-loop-shell.sh` |
| `SYSTEM_SPEC_FOLDER` | (unset) | string (repo-relative packet path) | Spec packet the session is bound to. The Cursor spec-gate prebind satisfies Gate 3 from it at session start. Every session-handover nudge writes it into a planned handoff note's `spec_folder` so the relaunched session resumes that packet; a hook payload `spec_folder` takes precedence when one is sent. A value that is not a valid packet path is dropped and the field prints empty. | `.skilled/skills/system-spec-kit/runtime/hooks/cursor/`, `.skilled/hooks/session-handover/lib/nudge.cjs` |
| `CLAUDE_PID` | (set by Claude Code) | number (process id) | Claude's own process id. Session handover `prepare` uses it for the live-shell-child check and the Claude Stop hook as the killer target, both only while it descends from the `skilled-loop` process; otherwise each walks to the loop's direct child. A value that is not a positive integer makes `prepare` exit 2. | `.skilled/hooks/session-handover/` |
| `CLAUDE_CODE_SESSION_ID` | (set by Claude Code) | string (session id) | Claude's own session id. Session handover `prepare`, `keep` and `claim` use it as the `--session` value on Claude when the flag is left out. Every other runtime passes `--session` directly, except `prepare` on a Vibe session under `skilled-loop`, which can use the id its turn-start hook recorded. | `.skilled/hooks/session-handover/` |

`.skilled/bin/skilled-loop` exports the variables below to the runtime it starts. Start a runtime through it by hand, or source `.skilled/bin/skilled-loop-shell.sh` from the shell profile so a plain interactive `claude`, `pi`, `opencode`, `codex`, `devin`, `cursor-agent` or `vibe` launch starts under the wrapper, also in a repository that links `.skilled`. The shim runs only a wrapper inside the sourced checkout, a linked worktree registered to it or a checkout listed in `SKILLED_LOOP_TRUSTED_CHECKOUTS`. The variables describe the running loop, so an operator never sets them; the hooks and the CLI read them:

| Variable | Set to | Read by |
|----------|--------|---------|
| `SKILLED_LOOP_ID` | The wrapper's process id. Its presence marks a session as inside the loop. Unset or empty, the nudge asks only for a note the session keeps with `session-handover.cjs keep`, never for `prepare`, because only the wrapper can relaunch | Every adapter, the CLI, the killer, which signals only descendants of this process, and the shell shim, which leaves a launch alone once a loop runs |
| `SKILLED_LOOP_RUNTIME` | The runtime the wrapper started | The CLI, which records it in the relaunch record |
| `SKILLED_LOOP_HOPS` | Relaunches so far in this loop, starting at `0` | The CLI, the nudge and the killer, against `SESSION_HANDOVER_MAX_HOPS` |
| `SKILLED_LOOP_MODEL`, `SKILLED_LOOP_PROVIDER` | The first launch's model and provider flags | The wrapper itself, which carries them into the relaunch and the manual command |
| `SKILLED_LOOP_NAME` | The first launch's session name flag | The wrapper and the CLI |
| `SKILLED_LOOP_EFFORT` | The first launch's effort flag, `--effort` on Claude Code or `--thinking` on Pi | The wrapper itself, which carries it into the relaunch |
| `SKILLED_LOOP_PERMISSION_MODE` | The first launch's Claude Code `--permission-mode` value | The wrapper itself, which carries it into the relaunch |
| `SKILLED_LOOP_CLAIM_SEED` | The claim seed, on a relaunch or on a first launch started by the printed manual claim command | The Claude compact pointer, which claims the note after a start that ran the goal command |
| `SKILLED_LOOP_LAUNCHED_AT` | The launch time, in milliseconds | The CLI, which counts a Cursor model selection as this session's only when it changed after this time |
| `SESSION_HANDOVER_GOAL_PACKET` | The consumed note's `goal_packet` (a repo-relative directory holding `goal.md`), on a relaunch, or on a first launch started by the printed manual claim command, and only while `SESSION_HANDOVER_GOAL` is on. Absent on any other first launch and on a hop whose note carries no packet | The receiving session's goal binding. Never set it by hand |
| `SKILLED_LOOP_MANUAL_TEMPLATE` | The manual claim command for this runtime, with a placeholder for the note path | The core's manual claim command and the killer's timeout notice |

### Hook-level lifecycle flags

Directive-capsule lifecycle dedup has runtime-specific output cadence. Model-context surfaces deliver the complete advisor brief on the first message and after lifecycle boundaries, then retain only the dynamic `Advisor:` route line on a proven repeat. When a current route receipt suppresses a weak follow-up floored to a different skill, the fallback renders `Advisor: prompt skipped.` with the directive block. Pi visibly transforms the user's prompt, so a byte-identical repeat of its full contribution returns no transform and contributes neither the advisor brief nor the Pi dispatch reminder. Every uncertain path fails open to the surface's declared full behavior. These three are **owned by the skill advisor**, not by this package: their read sites are all under `.skilled/skills/system-skilled-advisor/hooks/`, and they survived the memory decommission untouched.

| flag name | default state (ON/OFF) | governing env var | which automation it gates | runtime read site |
| --- | --- | --- | --- | --- |
| Directive lifecycle dedup (model-context) | ON (graduated) | `SPECKIT_DIRECTIVE_LIFECYCLE_DEDUP` | Drops constant policy only for a confirmed same-epoch repeat with valid transcript evidence, matching versioned state, and an atomically advanced high-water mark. Registered host boundaries advance epoch/generation state. Failed or unidentified resets invalidate older receipts. Set `0`/`false`/`off`/`no` to restore always-full directive delivery; route receipts are separate and are gated by `SYSTEM_DIRECTIVE_LIFECYCLE_DISABLED` | `.skilled/skills/system-skilled-advisor/hooks/lib/directive-lifecycle.ts`, `directive-lifecycle-file-store.ts`, `directive-lifecycle-store.py`, `.skilled/skills/system-skilled-advisor/hooks/claude/directive-lifecycle-boundary.ts`, `.opencode/plugins/system-skilled-advisor.js` |
| Directive lifecycle dedup (Pi) | ON (graduated) | `SPECKIT_PI_DIRECTIVE_DEDUP` | Full advisor-and-dispatch contribution on the first message and after `session_start`/`session_compact`. A byte-identical repeat of the full contribution (route head plus directives) returns no transform, records no new delivery receipt, and leaves tool-call dispatch enforcement active. Set `0`/`false`/`off`/`no` to restore always-full | `.skilled/skills/system-skilled-advisor/hooks/pi/prompt-advisor.ts` (`decidePiDirectiveDelivery`) |
| Directive lifecycle state dir | `os.tmpdir()/speckit-advisor` | `SPECKIT_DIRECTIVE_LIFECYCLE_STATE_DIR` | Overrides the private state root used by the directory-descriptor-anchored subprocess store. The route-receipt store also uses this root and writes session receipts under its `route-receipts/` directory. Unsupported helper/platform, unsafe ownership/mode/type/link/size, contention, or IO failure disables suppression. A separate fail-safe poison root prevents recovered processes from reusing receipts after a failed boundary mutation | `.skilled/skills/system-skilled-advisor/hooks/lib/directive-lifecycle-file-store.ts`, `directive-lifecycle-store.py`, `.skilled/skills/system-skilled-advisor/hooks/lib/route-receipt.ts` |

---

## 2. INFRASTRUCTURE

**Ownership.** Every row here is either read by surviving package source or owned outside the
package. *Read by this package:* `SPECKIT_SPECS_DIR`.
*Read by the shared config module:* `SPECKIT_DB_DIR`/`SPEC_KIT_DB_DIR`, which `shared/config.ts`
resolves. This package's own runtime code has no live reader for either. The skill-advisor
launcher and the shared IPC bridge read
`SPECKIT_IPC_SOCKET_DIR`, `SPECKIT_MAX_SECONDARY_CLIENTS`,
`SPECKIT_LAUNCHER_BRIDGE_DISABLED`, `SPECKIT_LAUNCHER_IDLE_TIMEOUT_MIN`, the `SPECKIT_LEASE_PROBE_*`
trio and `SPECKIT_OPENCODE_HOOK_TIMEOUT_MS`. Those controls survived the memory decommission.
`MEMORY_BASE_PATH` has no reader left in either camp. `core/config.ts` still assigns it to an
exported constant that nothing in `runtime/` imports outside of a same-package parity test. The
row stays because that assignment is still real code, not because anything depends on its value.
The rows removed with that engine included the launcher log trio, the orphan-sweep budget pair, the
eval database path, the rebind and write-lock overrides, the preflight `MCP_*` numbers and the boot
FTS auto-heal. Nothing reads them any more.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `SPECKIT_DB_DIR` | (derived) | string | Directory override resolved by `getDbDir()`. `SPEC_KIT_DB_DIR` is checked first and wins. Either one is resolved against `process.cwd()` and must pass `validateResolvedPath()` or the call throws. Nothing outside `shared/config.ts` calls `getDbDir()` since the shared embeddings package was removed, and this package's own `runtime/` code does not read it. | `shared/config.ts` |
| `MEMORY_BASE_PATH` | `process.cwd()` | string | Workspace root assigned to the exported `DEFAULT_BASE_PATH` constant. Nothing in `runtime/` imports that constant outside of a same-package parity test, so this variable currently has no effect on running behavior. | `core/config.ts` |
| `SPECKIT_SPECS_DIR` | (unset) | string | Fallback specs-root used when resolving a spec folder that is not directly under `process.cwd()`. `SPEC_KIT_SPECS_DIR` is checked first and wins. The candidate is `resolve(cwd, <override>, <specFolder>)` and is used only if it exists. Otherwise resolution falls through to the spec-document finder. | `api/graph-refresh.ts` |
| `SPECKIT_LAUNCHER_BRIDGE_DISABLED` | `false` | boolean | Rollback flag for launcher bridge mode. Set `1` to force legacy strict-single-writer behavior, where a secondary launcher prints `LEASE_HELD_BY` and exits instead of attaching to the daemon IPC socket. | `.skilled/bin/lib/launcher-ipc-bridge.cjs`, `.skilled/bin/system-skilled-advisor-launcher.cjs` |
| `SPECKIT_MAX_SECONDARY_CLIENTS` | `64` | number | Maximum concurrent secondary stdio clients the daemon IPC socket accepts before refusing new bridge connections. A refused connection (accept-then-close) is indistinguishable from a dead daemon to probes, so keep this above the realistic concurrent-session fleet. Pinned to `64` in the runtime configs. | `shared/ipc/socket-server.ts`, `.skilled/bin/system-skilled-advisor-launcher.cjs` |
| `SPECKIT_LAUNCHER_IDLE_TIMEOUT_MIN` | `30` | number | Idle self-exit timeout, in minutes, for the daemon processes. Fractional values are allowed for tests. `0` disables the idle monitor. Primary stdio input and secondary IPC connect/data/write events refresh activity, and active secondary IPC clients keep the server alive. | `.skilled/skills/system-skilled-advisor/runtime/lib/ipc/launcher-idle-timeout.ts`, `.skilled/bin/system-skilled-advisor-launcher.cjs` |
| `SPECKIT_LEASE_PROBE_RETRIES` | `1` | number | Consecutive deep liveness-probe retries before a sibling launcher reaps the lease owner and respawns. `0` restores single-probe behavior. Requiring N consecutive failures stops a busy-but-alive owner being false-reaped into a duplicate daemon. Any `alive` probe short-circuits to a bridge. | `.skilled/bin/lib/launcher-ipc-bridge.cjs` |
| `SPECKIT_LEASE_PROBE_RETRY_TIMEOUT_MS` | `1500` | number | Per-attempt timeout, clamped to the 6999 ms probe ceiling, for each lease retry probe after the first. Kept short so the default budget stays under the launcher grace window. | `.skilled/bin/lib/launcher-ipc-bridge.cjs` |
| `SPECKIT_LEASE_PROBE_RETRY_BACKOFF_MS` | `250` | number | Backoff between consecutive lease liveness-probe attempts. | `.skilled/bin/lib/launcher-ipc-bridge.cjs` |
| `SPECKIT_IPC_SOCKET_DIR` | (derived) | string | Overrides the daemon IPC socket directory, using `daemon-ipc.sock` as the socket file name. **Required on macOS** for production runtimes: a long default path exceeds the 104-char `sun_path` limit and `listen()` fails with `EINVAL`, so the runtime configs pin each service to a short `/tmp/<service>` directory. | `.skilled/bin/lib/launcher-ipc-bridge.cjs`, `shared/ipc/socket-server.ts` |
| `SPECKIT_STOP_HOOK_ORPHAN_SWEEP` | `off` | enum | Stop-hook fallback when no `CLAUDE_SESSION_PID` is available. `off` (default) keeps the historical no-op, `dry-run` logs candidate reaps without mutating, and `1`/`on`/`live` reaps. Delegates to the orphan sweeper, which reaps ownerless or reparented processes: stale MCP helpers, and a parentless, own-uid process that has run from the user temp dir, a Claude scratchpad or a worktree scratch folder for 6+ hours (`ORPHAN_TEMP_PROCESS_AGE_HOURS`). It never guesses a PPID, so it cannot kill a live session. | `.skilled/scripts/session-cleanup.sh`, `.skilled/scripts/orphan-mcp-sweeper.sh`, `.opencode/plugins/session-cleanup.js` |
| `SPECKIT_OPENCODE_HOOK_TIMEOUT_MS` | `3000` | number | Owned by the skill-advisor hub for the OpenCode plugin bridge and advisor subprocesses. On timeout the bridge returns a prompt-safe degraded advisory brief instead of empty output. Set before launching OpenCode. | `.skilled/skills/system-skilled-advisor/runtime/lib/subprocess.ts` |

---

## 3. SPEC VALIDATION AND GENERATED METADATA

The live half of the package. `lib/validation/orchestrator.ts` runs the rule set, `lib/config/capability-flags.ts` gates the generator behavior, and the `cli/rules/*.sh` checks are invoked by `cli/spec/validate.sh`.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `SPECKIT_RULES` | (unset, all rules) | string (comma-separated) | Narrows a validation run to a named subset of rules. Each token is trimmed, upper-cased and hyphens become underscores, then resolved against rule ids and their aliases from the validator registry. **An unrecognised name throws** rather than being ignored, because a narrowed run that silently matches nothing would report a clean pass for a packet nobody checked. Empty or unset runs every rule. The subset is re-read per validation rather than pinned for the process lifetime. | `lib/validation/orchestrator.ts` |
| `SPECKIT_FRONTMATTER_ALLOWLIST` | (bundled `cli/lib/frontmatter-grandfather-allowlist.json`) | string (path) | Path to the spec-doc frontmatter grandfather allowlist JSON. A path that does not exist makes the allowlist check return false rather than throwing. | `lib/validation/spec-doc-structure.ts`, `cli/rules/check-frontmatter.sh` |
| `SPECKIT_VERBOSE_RESOLVER` | (unset) | flag (`"1"`) | Exactly `1` appends the underlying cause's stack to the error the documentation-level contract resolver raises when it falls back. Diagnostic only. | `lib/templates/level-contract-resolver.ts`, `cli/lib/template-utils.sh` |
| `SPECKIT_FOLDER_DISCOVERY_TOKEN_THRESHOLD` | `0.45` | number (0..1) | Per-token similarity threshold for folder-discovery name matching. Non-numeric values, or values outside `[0,1]`, fall back to the default. | `lib/search/folder-discovery.ts` |
| `SPECKIT_GENERATED_METADATA_Z_EXCLUSION` | `true` | boolean | Excludes `z-future` staging folders from the spec-folder discovery scanner. `z_archive` stays in the scan. Parsed as a tristate with default `true`. Set `false` to restore the prior scanner that descended them. | `lib/search/folder-discovery.ts` |
| `SPECKIT_INDEX_SPEC_DOCS` | `true` | boolean | Exactly the string `false` short-circuits spec-document discovery to an empty result with an empty discovery state. Any other value, including unset, leaves discovery on. | `handlers/spec-doc-discovery.ts` |
| `SPECKIT_VALIDATE_SCRIPT` | (bundled `cli/spec/validate.sh`) | string (path) | Overrides the `validate.sh` path the strict-pass-freshness sweep invokes per folder when re-baselining across multiple spec roots. Unset resolves the committed script next to the sweep tool. | `cli/sweep/strict-pass-freshness.ts` |
| `SPECKIT_TEMPLATES_BASE` | the templates/ directory of the skill that holds create.sh | string (path) | Overrides the template root `cli/spec/create.sh` copies a new packet's documents from. | `runtime/cli/spec/create.sh` |
| `SPECKIT_RG_BIN` | unset (`rg` found on `PATH`) | string (path) | Names the ripgrep executable the retrieval lane spawns. Set it when a shell exposes `rg` only as a function, which a spawned process cannot see. The recorded command line stays the documented `rg` form. | `runtime/cli/retrieval/lib/rg-lane.mjs` |
| `SPECKIT_AC_COVERAGE` | `true` | boolean | Default-on advisory (INFO, non-blocking) acceptance-criteria coverage scan during spec validation. Set `false` to opt out. | `cli/rules/check-ac-coverage.sh` |
| `SPECKIT_AC_COVERAGE_ENFORCE` | `false` | boolean | Promotes an under-floor coverage result from advisory to a failing rule. Off by default so the floor stays a target. | `cli/rules/check-ac-coverage.sh` |
| `SPECKIT_AC_COVERAGE_FLOOR` | `0.9` | number (0..1) | Minimum covered acceptance-criteria ratio for the advisory scan. Values outside `[0,1]` are clamped before the floor is calculated. | `cli/rules/check-ac-coverage.sh` |
| `SPECKIT_AC_COVERAGE_CUTOFF` | `2026-08-30` | ISO date | Forward-only rollout boundary for `SPECKIT_AC_COVERAGE_ENFORCE`. A packet whose `spec.md` `Created` date is after it fails under the floor when enforcement is on. A packet created on or before it, or with no readable date, stays advisory. A malformed value falls back to the default. | `cli/rules/check-ac-coverage.sh` |
| `SPECKIT_AC_CLOSURE` | `true` | boolean | Default-on closure gate (ERROR) for Levels 2/3/3+. Unmet acceptance criteria block a completion claim and a waiver must cite an ADR that exists in `decision-record.md`. Set `false` to opt out. An unrecognised value leaves the gate enabled. | `cli/rules/check-ac-closure.sh` |
| `SPECKIT_AC_CLOSURE_CUTOFF` | `2026-08-30` | ISO date | Forward-only rollout boundary. Packets whose `spec.md` `Created` date is on or before it, or cannot be read, stay advisory on every branch. A malformed value falls back to the default. | `cli/rules/check-ac-closure.sh` |
| `SPECKIT_SOURCE_TAG_CUTOFF` | `2026-10-04` | ISO date | Forward-only boundary for the `SOURCE_TAGS` warning. Packets whose `spec.md` `Created` date is on or before it, or cannot be read, are skipped. A malformed value falls back to the default. | `cli/rules/check-source-tags-helper.mjs` |
| `SPECKIT_SKIP_VALIDATION` | unset | truthy flag (`1`, `true`, `yes`, `on`) | Switches spec folder validation off for someone who does not care whether their docs drift from the expected formats. `validate.sh` runs no rule, prints one notice on stderr naming where the switch was set and exits 0. Under `--json` it still prints a report, `skipped: true` with one `VALIDATION_SKIPPED` info entry and no errors, so `repair-derived.cjs` and the pre-commit metadata gate read it as nothing to repair. `progressive-validate.sh --json` carries the same top-level `skipped` field, and `quality-audit.sh` and the strict-pass freshness sweep report a skipped folder as skipped, never as a pass. Read from the environment first and `.skilled/hooks/hook-flags.env` second, and a set environment value wins even when it is `0` or empty. `SPECKIT_VALIDATION=false` takes the same path. sk-doc's validators have their own switch, `SKDOC_SKIP_VALIDATION`. CI never sets it, and a skipped run is no evidence for a completion claim. | `cli/spec/validate.sh`, `.skilled/hooks/shared/hook-flags.sh` |
| `SPECKIT_DRAFT_AUTO_REPAIR` | `true` | boolean | Switch for the Draft auto-repair. On, a `validate.sh --strict` run over the full rule set runs `repair-derived.cjs --folder <packet> --apply` once when the packet's `spec.md` Status is Draft and every error is a derived-metadata one that tool can fix, prints each file it rewrote and validates again. The repair rewrites generated metadata (`description.json`, `graph-metadata.json`), frontmatter packet pointers and the Spec Folder row, and never any other body text. It does not run without `--strict`, when `SPECKIT_RULES` names a subset, or when `CI` is set, whatever this switch says. Set `0`/`false`/`off` to turn it off. The tools that run `validate.sh` as a child to read or audit a packet (`repair-derived.cjs`, `upgrade-legacy.mjs`, `quality-audit.sh`, `progressive-validate.sh`, the strict-pass freshness sweep) set it to `0`. | `cli/spec/validate.sh` |
| `SPECKIT_METADATA_DISK_CONSISTENCY_ENFORCE` | `true` | boolean | Advisory→enforce toggle for the `METADATA_DISK_PATH_CONSISTENCY` rule: a `description.json`/`graph-metadata.json` path mismatch against the folder's actual on-disk path fails `--strict`. Set `false`/`0` to fall back to advisory-only. | `cli/rules/check-metadata-disk-consistency.sh` |
| `SPECKIT_STATUS_CROSS_DOC_ENFORCE` | `true` | boolean | Advisory→enforce toggle for the `STATUS_CROSS_DOC_CONSISTENCY` rule: a classified-status disagreement between `spec.md` and `implementation-summary.md` fails `--strict`. Set `false`/`0` to fall back to advisory-only. | `cli/rules/check-status-cross-doc-consistency.sh`, `cli/lib/status-classifier.sh` |
| `SPECKIT_CHILD_DRIFT_ENFORCE` | `true` | boolean | Advisory→enforce toggle for the `GRAPH_METADATA_CHILD_DRIFT` rule: a phase parent's `graph-metadata.json.children_ids` missing an on-disk phase child fails `--strict`. Enforce mode also fails closed when the child-scanner dependency is unavailable or stale, gated by a dedicated `dist-freshness.cjs` entry scoped to that one file. Set `false`/`0` to fall back to advisory-only. | `cli/rules/check-graph-metadata-child-drift.sh`, `cli/lib/dist-freshness.cjs`, `cli/spec/is-phase-parent.ts` |
| `SPECKIT_COMPLETION_FRESHNESS` | `false` | boolean | Enables the strict-only completion freshness validation rule, which recomputes the packet content fingerprint and compares it with stored continuity metadata. Unset preserves existing validation output. | `cli/validation/continuity-freshness.ts` |
| `SPECKIT_COMPLETION_FRESHNESS_ENFORCE` | `false` | boolean | When completion freshness is enabled, promotes stale freshness findings from warning to error. | `cli/validation/continuity-freshness.ts` |
| `SPECKIT_IDENTITY_MERGE_SAFETY` | `true` | boolean | Shared spec-folder identity resolver and lineage-merge guard. Both generators resolve a specs-root-relative identity and the merge preserves a non-null parent and unions children, so a scoped or null-deriving re-derive cannot erase lineage. Set `false`/`0`/`off` to restore the legacy caller-base path and spread merge. | `lib/config/capability-flags.ts`, `lib/graph/graph-metadata-parser.ts`, `cli/spec-folder/generate-description.ts` |
| `SPECKIT_GENERATOR_HARDENING` | `true` | boolean | Persists the graph-metadata `source_fingerprint`, routes phase-parent classification and the derived children list through one `listPhaseChildren` enumeration, and moves access/freshness telemetry to the index-layer store so a read or resume no longer dirties the generated JSON. | `lib/config/capability-flags.ts`, `lib/graph/graph-metadata-parser.ts`, `lib/spec/is-phase-parent.ts`, `lib/graph/access-telemetry.ts`, `lib/resume/resume-ladder.ts`, `lib/validation/generated-metadata-integrity.ts` |
| `SPECKIT_GENERATED_METADATA_GRANDFATHER` | `false` | boolean | Grandfather report mode for the `GENERATED_METADATA_INTEGRITY` rule. Default off and enforcing: a violation, including a missing or mismatched `source_fingerprint`, is a hard strict error. Set `true`/`1` to restore the non-blocking report mode for a tree that has not been restamped. | `lib/config/capability-flags.ts`, `lib/validation/generated-metadata-integrity.ts` |
| `SPECKIT_STATUS_COMPLETION_CONSISTENCY_GATE` | `false` | boolean | Cross-checks a stored `derived.status: complete` against `completion_pct` and open `tasks.md` items, inside the `GENERATED_METADATA_INTEGRITY` rule. Default off and in report mode, the inverse polarity of the grandfather flag above: a disagreement surfaces in `--strict` output without failing the run. Set `true`/`1` to enforce. | `lib/config/capability-flags.ts`, `lib/validation/generated-metadata-integrity.ts` |
| `SPECKIT_GENERATED_METADATA_DRIFT_GATE` | `true` | boolean | Synopsis drift gate and shared-extractor routing. When set, both `description` and `causal_summary` derive from the one shared synopsis extractor, `source_doc_hashes` persist as the freshness key, and a drift report fails strict validation. | `lib/config/capability-flags.ts`, `cli/validation/generated-metadata-drift.ts` |
| `SPECKIT_IDEMPOTENT_DESCRIPTION_WRITES` | `true` | boolean | Content-gated `description.json` and global-cache writes. A per-folder save whose only delta is the volatile stamp is skipped, the aggregate cache write is gated on a real member delta, and the targeted upsert replaces only the changed entry. Set `false`/`0`/`off` to restore the unconditional legacy write. | `lib/config/capability-flags.ts` |

---

## 4. RUNTIME HOOK ADAPTERS

The `hooks/` tree ships thin per-runtime adapters for Claude, Codex, Cursor, Devin and Pi. Most delegate to the skill advisor's compiled hooks. The variables below are the ones those adapters read directly.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `SPECKIT_USER_PROMPT_TARGET` | (unset) | string (path) | Explicit target for the Claude user-prompt-submit shim, overriding the install-anchored ancestor walk. A trusted operator or test input, not a hardening boundary: the process that sets it already controls the hook environment. Honored **only when the path is absolute and names a regular file**. Otherwise the hook walks up from its own module location looking for `.skilled/skills/system-skilled-advisor/runtime/dist/hooks/claude/user-prompt-submit.js`. The walk exists because Claude may invoke the hook from any working directory. | `hooks/claude/user-prompt-submit.ts` |
| `SPECKIT_CLAUDE_HOOK_TIMEOUT_MS` | `2200` through the shim, `2500` without it | number (ms) | Budget the Claude user-prompt-submit shim passes to the skill-advisor hook it spawns. The shim kills that hook at 2500 ms, so it passes the smaller of the operator value and 2200 ms, which leaves the hook 300 ms to print its fallback line before the kill. A value that does not parse to a positive integer, unset or blank included, becomes 2200. The advisor hook reads the same variable and falls back to 2500 ms when it runs without the shim, and Pi's prompt advisor applies the same parse to time its own deadline. | `hooks/claude/user-prompt-submit.ts`, `.skilled/skills/system-skilled-advisor/hooks/claude/user-prompt-submit.ts`, `.skilled/skills/system-skilled-advisor/hooks/pi/prompt-advisor.ts` |
| `SPECKIT_DIRECTIVE_LIFECYCLE_BOUNDARY_TARGET` | (unset) | string (path) | Same override for the Claude directive-lifecycle-boundary shim, again honored only when the path is absolute and names a regular file, else the ancestor walk resolves `.skilled/skills/system-skilled-advisor/runtime/dist/hooks/claude/directive-lifecycle-boundary.js`. | `hooks/claude/directive-lifecycle-boundary.ts` |
| `SPECKIT_AUTHORED_CONTINUITY_SNAPSHOT` | (unset) | flag (`"1"`) | Exactly `1` enables the authored continuity snapshot path in the compact hook. The hook also accepts the same intent per-invocation through its input payload (`authored_continuity_snapshot: true` or `continuity_snapshot: "authored"`), so the env var is the process-wide form of a per-call option. Unset leaves the transcript-derived fallback in place. | `hooks/claude/compact-inject.ts` |

### Spec Gate (Gate-3)

Runtime-neutral Gate-3 policy envs read by `hooks/lib/spec-gate/spec-gate-core.mjs` and the OpenCode `system-spec-gate.js` plugin. Full API: [`hooks/lib/spec-gate/README.md`](hooks/lib/spec-gate/README.md).

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `SYSTEM_SPEC_GATE_ENFORCE` | (unset) | flag (`"0"`/`"1"`) | Opt-in deny mode. Unset, `evaluateMutation` returns `advise` for a mutation lacking a resolved spec folder. Set to an enabled value to promote that to `deny`. Set `0` to force advise even where a wrapper would otherwise enforce. | `hooks/lib/spec-gate/spec-gate-core.mjs` |
| `SYSTEM_SPEC_GATE_DISABLED` | unset (enabled) | disable flag (1) | When set to `1`, the gate is a complete fail-open no-op: no question, no denial, no state writes. Use `1`: the gate core reads only that value, and `true`, `yes` or `on` reach only the hooks hub's check, which a repository without the hooks hub does not run. | `hooks/lib/spec-gate/spec-gate-core.mjs` |
| `SYSTEM_SPEC_GATE_3_DELIVERY_SUPPRESSION` | (unset, suppression on) | flag | Gate-3 delivery is suppressed after the runtime records the persisted per-session marker (`questionDeliveredAtMs`/`questionDeliveredChannel`/`questionDeliveredCount`), so the notice appears once per open stretch. An explicit off value (`0`/`false`/`no`/`off`) makes every in-gate mutation carry it again. `1` only arms the legacy shadow telemetry that records the delivery decision. | `hooks/lib/spec-gate/spec-gate-core.mjs` (`GATE_3_DELIVERY_SUPPRESSION_ENV`) |
| `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` | `10` | integer | Changed-line limit for the one-file trivial skip: an edit to one existing file whose session total stays at or under it passes an open gate as allow and logs a `trivial-skip` row. `0` turns the skip off. A non-integer means `10`. | `hooks/lib/spec-gate/spec-gate-core.mjs` |
| `AI_SESSION_CHILD` | (unset) | flag (`"1"`) | When `1`, marks a dispatched sub-session with no user turn. `isChildSession` short-circuits both Gate-3 entrypoints to a complete no-op before any state read or write. Pair with `SYSTEM_SPEC_GATE_ENFORCE=0` when dispatching a child that must not inherit an enforced gate. | `hooks/lib/spec-gate/spec-gate-core.mjs`, `plugins/system-spec-gate.js` |

Retention, sweep, and warning-log tuning (`SYSTEM_SPEC_GATE_ACTIVE_RETENTION_DAYS`, `SYSTEM_SPEC_GATE_ARCHIVE_RETENTION_DAYS`, `SYSTEM_SPEC_GATE_SWEEP_INTERVAL_MS`, `SYSTEM_SPEC_GATE_WARNING_LOG_MAX_BYTES`) are read by the same core. See its source for defaults.

---

## 5. GIT-HOOK MARKER

Per-invocation switches the git hooks read. Each lets one command through one gate. None of them changes the commit, PR or branch rules, which have no bypass.

Each `SPECKIT_SKIP_*` gate below can also stay off permanently: git config `speckit.hooks.<key>` set to `off` in local or global config makes the hook act as if the variable were set, and `/doctor:git hooks` lists the keys and changes them. The `SPECKIT_ALLOW_*` approvals cannot be saved, and the commit, PR and branch rules change through `/doctor:git standards`.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `SPECKIT_SKIP_COMMENT_HYGIENE` | unset | `=1` | Skips the pre-commit comment-hygiene gate for this commit. | `.skilled/scripts/git-hooks/pre-commit` |
| `SPECKIT_SKIP_PHRASE_LINT` | unset | `=1` | Skips the pre-commit template phrase lint gate for this commit. | `.skilled/scripts/git-hooks/pre-commit` |
| `SPECKIT_SKIP_MIRROR_PARITY` | unset | `=1` | Skips the pre-commit mirror-parity gate for this commit. | `.skilled/scripts/git-hooks/pre-commit` |
| `SPECKIT_SKIP_CARD_SYNC` | unset | `=1` | Skips the pre-commit prompt-quality-card sync gate for this commit. | `.skilled/scripts/git-hooks/pre-commit` |
| `SPECKIT_SKIP_MCP_MUTATION_CLASS` | unset | `=1` | Skips the pre-commit MCP mutation-class gate for this commit. | `.skilled/scripts/git-hooks/pre-commit` |
| `SPECKIT_SKIP_ROUTE_REMINT` | unset | `=1` | Skips the pre-commit compiled-routing re-mint for this commit. | `.skilled/scripts/git-hooks/pre-commit` |
| `SPECKIT_SKIP_SPEC_REMINT` | unset | `=1` | Skips the pre-commit spec derived-metadata re-mint for this commit. | `.skilled/scripts/git-hooks/pre-commit` |
| `SPECKIT_SKIP_PREPARE_COMMIT_MSG` | unset | `=1` | Skips Commit-Id stamping and attribution-line removal for this commit. | `.skilled/scripts/git-hooks/prepare-commit-msg` |
| `SPECKIT_COMMIT_SPEC` | unset | `<track>/<packet>[/<phase>]` | Appends a `Spec:` trailer naming that packet when the message has none. | `.skilled/scripts/git-hooks/prepare-commit-msg` |
| `SPECKIT_SKIP_PREPUSH_SKILL_GATE` | unset | `=1` | Skips the pre-push skill-root metadata warning. | `.skilled/scripts/git-hooks/pre-push` |
| `SPECKIT_SKIP_PREPUSH_ROUTE_GATE` | unset | `=1` | Skips the pre-push compiled-route guard and routing-commit parity. | `.skilled/scripts/git-hooks/pre-push` |
| `SPECKIT_SKIP_PREPUSH_TRACK_GATE` | unset | `=1` | Skips the pre-push track-root consistency gate. | `.skilled/scripts/git-hooks/pre-push` |
| `SPECKIT_ALLOW_MASS_DELETION` | unset | `=1` | Approves one push that deletes more tracked files than the threshold. | `.skilled/scripts/git-hooks/lib/mass-deletion-guard.sh` |
| `SPECKIT_MASS_DELETION_THRESHOLD` | `100` | integer | The most tracked-file deletions a push may carry before it blocks. | `.skilled/scripts/git-hooks/lib/mass-deletion-guard.sh` |
| `SPECKIT_ALLOW_REMOTE_PUSH` | unset | `=1` or `=<branch>` | Approves one push to a branch outside the remote allowlist. `=1` approves an update only. Creating a branch needs `=<branch>`, naming it. | `.skilled/scripts/git-hooks/pre-push` |

---

## 6. SHARED RANKING ALGORITHMS

Not this package's: `.skilled/skills/system-spec-kit/shared/algorithms/rrf-fusion.ts` ships the RRF fusion primitives the skill advisor's fusion scorer imports. The memory pipeline that first called them is gone. The adaptive-fusion module that sat beside them went with it.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `SPECKIT_RRF` | `true` | boolean | Master switch for Reciprocal Rank Fusion, read as `!== 'false'`. | `shared/algorithms/rrf-fusion.ts` |
| `SPECKIT_RRF_K` | `40` | number | RRF smoothing constant `k`. Lower is more top-heavy, higher is flatter. Must be greater than 0. | `shared/algorithms/rrf-fusion.ts` |
| `SPECKIT_SCORE_NORMALIZATION` | `true` | boolean | Composite score normalization, read as `!== 'false'`. | `shared/algorithms/rrf-fusion.ts` |
| `SPECKIT_CALIBRATED_OVERLAP_BONUS` | `true` | boolean | Multi-channel overlap bonus. Read directly off `process.env` in the fusion module, lower-cased and trimmed, rather than through a flag registry. | `shared/algorithms/rrf-fusion.ts` |

---

## SKILL ADVISOR

Skill-advisor threshold and calibration overrides for tuning the lane fusion scorer and prompt-policy engine at runtime without code changes.

**Owned by the skill advisor, not by this package.** Every `runtime/...` path in the Source column below is relative to `.skilled/skills/system-skilled-advisor/`, never to the `system-spec-kit/runtime/` directory this document sits in. None of these variables is read by any file in this package.

**When a change takes effect.** The advisor daemon reads its environment once, when the launcher starts it, so a value changed in a shell or a dotenv file reaches it only after every advisor-attached session ends and a fresh one starts the daemon again. The Python advisor's native bridge starts a fresh child for each call, so it sees a changed value at once. The route-exclusion files are the exception on the daemon side: an edit to them is read on the next recommendation.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `SPECKIT_ADVISOR_CONFIDENCE_THRESHOLD` | `0.8` | number (0..1) | Override the confidence threshold used by the lane fusion scorer. Below this value, a recommendation is filtered out, and `confidenceOnly` mode skips only the uncertainty check. Parsed as a float. Values outside [0,1] fall back to the default. The fusion scorer reads the value once when its module loads, so a warm daemon keeps the value it read when the daemon starts until a restart, while the brief renderer reads it on each call; the per-request `confidenceThreshold` option of `advisor_recommend` is the supported override, and hook briefs always send `confidenceThreshold` 0.8, so the variable never reaches them. | `runtime/lib/compat/contract.ts` |
| `SPECKIT_ADVISOR_UNCERTAINTY_THRESHOLD` | `0.35` | number (0..1) | Override the uncertainty ceiling used by the lane fusion scorer. Above this value, a recommendation is filtered out. Parsed as a float. Values outside [0,1] fall back to the default. | `runtime/lib/compat/contract.ts` |
| `SPECKIT_ADVISOR_PROMPT_POLICY_PATH` | (bundled default) | string | Override path to the JSON file containing prompt-policy linguistic sets (EXACT_SKIP_COMMANDS, CASUAL_ACKNOWLEDGEMENTS, WORK_INTENT_VERBS, STOP_WORDS, GOVERNANCE_MARKERS) and fire-threshold constants. When unset, the bundled `data/prompt-policy.default.json` is used. | `runtime/lib/prompt-policy.ts` |
| `SPECKIT_ADVISOR_PROMPT_POLICY_MIN_VISIBLE_CHARS` | `15` | number | Minimum visible character count for the short-casual-acknowledgement skip path in prompt-policy. | `runtime/lib/prompt-policy.ts` |
| `SPECKIT_ADVISOR_PROMPT_POLICY_MEANINGFUL_TOKEN_FLOOR` | `3` | number | Minimum meaningful token count required by the work-intent-with-meaningful-tokens fire rule. | `runtime/lib/prompt-policy.ts` |
| `SPECKIT_ADVISOR_PROMPT_POLICY_LENGTH_AND_TOKEN_VISIBLE_CHARS` | `20` | number | The visible-character threshold for the length-and-token-threshold fire rule. | `runtime/lib/prompt-policy.ts` |
| `SPECKIT_ADVISOR_PROMPT_POLICY_LENGTH_AND_TOKEN_MEANINGFUL_FLOOR` | `4` | number | The meaningful-token threshold for the length-and-token-threshold fire rule. | `runtime/lib/prompt-policy.ts` |
| `SPECKIT_ADVISOR_PROMPT_POLICY_LONG_NON_CASUAL_CHARS` | `50` | number | The visible-character threshold for the long-non-casual-prompt fire rule. | `runtime/lib/prompt-policy.ts` |
| `SPECKIT_ADVISOR_LANE_WEIGHTS_JSON` | `{"explicit_author":0.42,"lexical":0.28,"graph_causal":0.13,"derived_generated":0.12}` | JSON string (partial merge) | Override live-lane weights for the lane fusion scorer. JSON object with any subset of `explicit_author`, `lexical`, `graph_causal`, `derived_generated` (all numbers in `[0, 1]`). Missing keys retain defaults. Invalid JSON, non-object values, out-of-range numbers, and unknown lane ids fall back to defaults. The advisor launcher forwards the value to its daemon child. | `runtime/lib/scorer/lane-registry.ts`, `.skilled/bin/system-skilled-advisor-launcher.cjs` |
| `SPECKIT_ADVISOR_LANE_SHADOW_WEIGHTS_JSON` | `{"explicit_author":0.40,"lexical":0.25,"graph_causal":0.20,"derived_generated":0.10}` | JSON string (partial merge) | Override shadow-mode lane weights for the lane fusion scorer's `weightedScore` calculation in `advisor-recommend.ts`. Same shape, merge semantics, and validation rules as `SPECKIT_ADVISOR_LANE_WEIGHTS_JSON`. | `runtime/lib/scorer/lane-registry.ts` |
| `SPECKIT_ADVISOR_DOC_TRIGGERS` | unset (off). The advisor launcher and the Python native bridge supply `true` as a repo default when the environment is silent | boolean (string `"true"`) | Opt-in doc-frontmatter trigger harvest: `skill_graph_scan` indexes reference/asset doc frontmatter into the `skill_docs` table, the watcher tracks harvestable docs, the derived lane scores doc phrases (top-3/skill, tier-weighted, 0.45 cap) and recommendations carry sanitized `matchedDocs` paths. Code default is off, so the daemon runs with the harvest ON only because the runtime configs supply `true`. Flag-off behavior is byte-identical to pre-feature. Must be present in the launcher's `CHILD_ENV_ALLOWLIST` to reach the daemon child (it is). Daemon adoption of a flip requires a fresh session after all advisor-attached sessions end. | `runtime/lib/skill-graph/doc-frontmatter.ts`, `.skilled/bin/system-skilled-advisor-launcher.cjs` |
| `SPECKIT_ADVISOR_WORKSPACE_ALLOWLIST` | unset | string (colon-separated paths) | Extra allowed `workspaceRoot` prefixes beyond the repo root, `os.tmpdir()`, `/tmp` and a project whose `.skilled` links to this source tree. Each colon-separated entry is canonicalized and added to the bounding allowlist. | `runtime/schemas/advisor-tool-schemas.ts` |
| `SPECKIT_PRIVATE_SKILL_ROOTS` | unset | string (path list) | Extra trusted roots, joined by the platform path delimiter (`:` on macOS and Linux), that a private `local-*` skill link may point into. Each entry must be an existing directory and is resolved to its real path. Without it the advisor indexes no private skill whose link points outside the skills root. | `runtime/lib/private-skill-target.cjs`, `runtime/scripts/skill_advisor_runtime.py`, `.skilled/bin/system-skilled-advisor-launcher.cjs` |
| `SPECKIT_ADVISOR_RRF_FUSION` | `false` | boolean (opt-in: `true`/`1`/`yes`/`on`/`enabled`) | Routes the lane fusion advisor scorer through Reciprocal Rank Fusion instead of the weighted blend when the process running the scorer carries the flag. Default OFF. The launcher's `CHILD_ENV_ALLOWLIST` and the Python bridge's `NATIVE_BRIDGE_ENV_ALLOWLIST` omit the key, so under daemon supervision the switch has no effect until one of them carries it. | `runtime/lib/scorer/fusion.ts` |
| `SPECKIT_METRICS_ENABLED` | unset (OFF) | boolean (`'true'`) | Enables advisor metrics emission. Default OFF, so the emit path runs only when set to `true`. | `runtime/lib/metrics.ts` |
| `SPECKIT_ADVISOR_SHADOW_DELTA_ENABLED` | unset (OFF) | boolean (`1`/`true`) | Enables shadow-delta collection at the default path. Setting `SPECKIT_ADVISOR_SHADOW_DELTA_PATH` alone also enables it. | `runtime/lib/shadow/shadow-sink.ts` |
| `SPECKIT_ADVISOR_SHADOW_DELTA_PATH` | unset | string (path, under workspace root) | Override path for the shadow-delta sink. Setting this enables shadow-delta collection on its own. | `runtime/lib/shadow/shadow-sink.ts` |
| `SPECKIT_ADVISOR_BM25_LEXICAL_SHADOW` | unset (OFF) | boolean (`1`/`true`/`yes`/`on`/`shadow`/`experimental`) | Scores a BM25 lexical lane in shadow mode. The lane's live weight stays 0, so it changes no recommendation, and its shadow weight feeds the shadow `weightedScore`. | `runtime/lib/scorer/lanes/lexical.ts`, `runtime/lib/scorer/lane-registry.ts` |
| `SPECKIT_ADVISOR_FEEDBACK_CALIBRATION_SHADOW` | unset (OFF) | boolean | When `advisor_validate` runs, reduces the hook outcome records to a feedback calibration report and appends it to the records file. No score changes. | `runtime/lib/scorer/feedback-calibration.ts` |
| `SPECKIT_ADVISOR_FEEDBACK_CALIBRATION_PATH` | a per-workspace file in the advisor's record folder | string (path) | Overrides the file the feedback calibration reports are appended to. | `runtime/lib/scorer/feedback-calibration.ts` |
| `SPECKIT_ADVISOR_ROUTE_EXCLUSIONS_DIR` | the runtime's `config/` folder | string (path) | Overrides the folder holding `route-exclusions.json` and its gitignored `route-exclusions.local.json`, which fully replaces the committed list when present. The advisor never routes a listed skill. An edit to either file is read on the next recommendation, without a daemon restart. | `runtime/lib/route-exclusions.ts`, `runtime/scripts/skill_advisor_runtime.py` |

---

## OPENCODE GOAL PLUGIN

Environment variables consumed by the local `.opencode/plugins/opencode-goal.js` plugin. These are plugin-level controls, not runtime flags. The same plugin owns `/goal history`, `/goal doctor`, `/goal health`, and `/goal resume`. Status output includes `provider_retry_after_ms` and verifier provenance via `verifier_source` alongside the existing budget fields. No budget, turn count or elapsed time limits a goal.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `OPENCODE_GOAL_PLUGIN_DISABLED` | unset (enabled) | boolean (`"1"`) | Disables goal injection and goal plugin behavior for the running OpenCode process. Restart OpenCode after changing it. | `.opencode/plugins/opencode-goal.js` |
| `OPENCODE_GOAL_AUTONOMY` | unset (continuation suppressed) | enum (`active`, `smoke`, `passive`, unset) | `active` enables guarded continuation, `smoke` logs would-fire decisions without sending a prompt, `passive` explicitly suppresses continuation, and unset is treated as disabled. | `.opencode/plugins/opencode-goal.js` |
| `OPENCODE_GOAL_DEBUG` | unset (off) | boolean (`"1"`) | Writes bounded debug events into `.skilled/skills/.state/goal/.goal-events.log`. | `.opencode/plugins/opencode-goal.js` |
| `OPENCODE_GOAL_VERIFIER` | `heuristic` | enum (`heuristic`, `llm`) | Selects the production default completion verifier when no injected `supervisorVerifier` is provided. `heuristic` is deterministic and fail-closed. `llm` opts into `ctx.client.session.promptAsync` semantic verdicts. Invalid values fall back to `heuristic`. | `.opencode/plugins/opencode-goal.js` |
| `OPENCODE_GOAL_MAX_OBJECTIVE_CHARS` | `4000` | number (positive int) | Maximum stored raw objective length. | `.opencode/plugins/opencode-goal.js` |
| `OPENCODE_GOAL_MAX_GOAL_PROMPT_CHARS` | `4000` | number (positive int, clamped to 4000) | Maximum generated `goalPrompt` length. | `.opencode/plugins/opencode-goal.js` |
| `OPENCODE_GOAL_MAX_INJECTION_CHARS` | `4800` | number (positive int) | Maximum `[active_goal]` system-injection block length. | `.opencode/plugins/opencode-goal.js` |
| `OPENCODE_GOAL_MAX_EVIDENCE_CHARS` | `1200` | number (positive int) | Maximum verifier evidence retained in goal state. | `.opencode/plugins/opencode-goal.js` |
| `OPENCODE_GOAL_STATE_ARCHIVE_RETENTION_DAYS` | `90` | number (positive int, days) | Retention window before an archived goal-state file is pruned. | `.opencode/plugins/opencode-goal.js` |
| `OPENCODE_GOAL_STATE_ACTIVE_RETENTION_DAYS` | `2` | number (positive int, days) | Age threshold before an orphaned active-state file is swept and archived. | `.opencode/plugins/opencode-goal.js` |
| `OPENCODE_GOAL_STATE_SWEEP_INTERVAL_MS` | `3600000` (1 hour) | number (positive int, ms) | Minimum interval between orphaned-active-state sweep passes. | `.opencode/plugins/opencode-goal.js` |

Detailed operator guidance lives in `.skilled/hooks/goal/goal-plugin.md`.

---

## CLI FRONT DOOR

The spec-memory CLI (`mcp-server/spec-memory-cli.ts`) and its `.skilled/bin/spec-memory.cjs` shim were removed with the memory engine, taking `SPECKIT_SPEC_MEMORY_CLI_WARM_ONLY`, `SPECKIT_SPEC_MEMORY_CLI_PROMPT_TIME`, `SPECKIT_SPEC_MEMORY_CLI_DEV_ALLOW_STALE` and the `--session-id` flag with them. What is left is the skill-advisor CLI, which is not this package's.

Warm-only and prompt-time flags accept `1`, `true`, `yes` or `on`. When any of them is set, the CLI defaults to `--warm-only`: it probes the daemon socket and exits `75` instead of cold-spawning the launcher, which is the contract prompt-time hooks rely on. `--no-warm-only` on the command line overrides the env default. Without warm-only, a cold daemon is auto-spawned through the matching launcher.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `SYSTEM_SKILLED_ADVISOR_CLI_WARM_ONLY` | unset (off) | flag | Default the skill-advisor CLI to warm-only. Alias: `SPECKIT_SKILL_ADVISOR_CLI_WARM_ONLY`. | `.skilled/skills/system-skilled-advisor/runtime/skill-advisor-cli.ts` |
| `SYSTEM_SKILLED_ADVISOR_CLI_PROMPT_TIME` | unset (off) | flag | Marks the skill-advisor CLI invocation as prompt-time, which implies warm-only. Alias: `SPECKIT_SKILL_ADVISOR_CLI_PROMPT_TIME`. | `.skilled/skills/system-skilled-advisor/runtime/skill-advisor-cli.ts` |
| `SPECKIT_CLI_PROMPT_TIME` | unset (off) | flag | Cross-CLI prompt-time marker, which implies warm-only. | `.skilled/skills/system-skilled-advisor/runtime/skill-advisor-cli.ts` |
| `OPENCODE_PROMPT_TIME` / `CLAUDE_CODE_PROMPT_TIME` | unset (off) | flag | Runtime-set prompt-time markers. Either implies warm-only, so a hook environment can flag prompt time once for the whole stack. | `.skilled/skills/system-skilled-advisor/runtime/skill-advisor-cli.ts` |
| `SYSTEM_SKILLED_ADVISOR_CLI_DEV_ALLOW_STALE` | unset (off) | boolean (`"1"`) | Dev override for the skill-advisor shim's dist-freshness guard (skips the exit-`69` stale check). Alias: `SPECKIT_SKILL_ADVISOR_CLI_DEV_ALLOW_STALE`. | `.skilled/bin/skill-advisor.cjs` |
| `SYSTEM_SKILLED_ADVISOR_CLI_TRUSTED` | unset (untrusted) | boolean (`"1"`) | Send skill-advisor CLI calls as trusted (equivalent to `--trusted`), required for the mutation tools `advisor_rebuild`, `skill_graph_scan` and apply-mode `skill_graph_propagate_enhances`. Alias: `SPECKIT_SKILL_ADVISOR_CLI_TRUSTED`. | `.skilled/skills/system-skilled-advisor/runtime/skill-advisor-cli.ts` |
| `SYSTEM_SKILLED_ADVISOR_TRUST_DEFAULT` | unset (untrusted) | string (`"trusted"`) | **Daemon-side** trust default for a caller whose transport `_meta` asserts no authority. The code default is untrusted. The advisor launcher sets `trusted` when it starts the daemon and the environment leaves the value unset. An explicit value, including `untrusted`, still wins. A caller can assert trust in `_meta`, so this default is a convenience for maintenance flows, not an access control. | `.skilled/skills/system-skilled-advisor/runtime/advisor-server.ts`, `.skilled/bin/system-skilled-advisor-launcher.cjs` |

The pre-rename forms (SYSTEM_SKILL_ADVISOR_* variables, /tmp/system-skill-advisor and system-skill-advisor.json) are still accepted. The kill switch SYSTEM_SKILL_ADVISOR_DISABLED stays the canonical name, and SYSTEM_SKILLED_ADVISOR_DISABLED, SYSTEM_SKILLED_ADVISOR_HOOK_DISABLED and SYSTEM_SKILLED_ADVISOR_PLUGIN_DISABLED work as aliases.

---

## DEEP-LOOP RUNTIME

Runtime overrides for the shared deep-loop fan-out merge and the executor recursion guard, read by the deep-loop runtime and never by this package.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `SPECKIT_FANOUT_NEAR_DUP_DEDUP` | `false` | boolean (opt-in `1`/`true`/`yes`/`on`) | Near-duplicate finding collapse in the fan-out merge. Default OFF keeps exact-id bucketing only. Set an enabled value to also collapse near-duplicate findings by content key. | `.skilled/skills/system-deep-loop/runtime/scripts/fanout-merge.cjs` |
| `SPECKIT_ALLOW_HOST_SESSION_EXECUTOR` | unset (guard enforced) | boolean (exactly `1` to enable) | Lets an operator run a CLI executor from inside their own session of that CLI on purpose. It skips only the recursion guard's ancestry check and session-variable check. The lineage, stack and lockfile layers still refuse. A dispatch it lets through prints one stderr line, and the executor record carries `recursionGuardRelaxed`. The child env never inherits it. | `.skilled/skills/system-deep-loop/runtime/lib/deep-loop/executor-audit.ts` |

---

## DEEP-LOOP GUARD PLUGIN

Detection and enforcement for Task-tool dispatches to deep-loop sub-agents (Deep Route mode mismatch, loop-like repeated orchestrate hand-offs), plus its own state-directory cleanup.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `SYSTEM_DEEP_LOOP_GUARD_REJECT` | unset (warn-only) | boolean (`1` to enable) | Hard-blocks a dispatch on a Deep Route mode mismatch instead of warning. | `.opencode/plugins/system-deep-loop-guard.js` |
| `SYSTEM_DEEP_LOOP_GUARD_REJECT_LOOP` | unset (warn-only) | boolean (`1` to enable) | Hard-blocks the 3rd+ non-command-driven repeated hand-off to the same loop executor instead of warning. | `.opencode/plugins/system-deep-loop-guard.js` |
| `SYSTEM_DEEP_LOOP_GUARD_ACTIVE_RETENTION_DAYS` | `2` | number (positive int, days) | Age threshold before an untouched per-session loop-guard state file is swept and archived. | `.opencode/plugins/system-deep-loop-guard.js` |
| `SYSTEM_DEEP_LOOP_GUARD_ARCHIVE_RETENTION_DAYS` | `90` | number (positive int, days) | Retention window before an archived loop-guard state file (or a dormant `guard-warnings.log`) is pruned. | `.opencode/plugins/system-deep-loop-guard.js` |
| `SYSTEM_DEEP_LOOP_GUARD_SWEEP_INTERVAL_MS` | `3600000` (1 hour) | number (positive int, ms) | Minimum interval between orphaned-loop-guard-state sweep passes, triggered on `session.created`. | `.opencode/plugins/system-deep-loop-guard.js` |

---

## DEEPSEEK HARNESS RUN SURFACE

DeepSeek Harness configuration names are listed here without values. The dispatch uses a scratch working directory and disposable `DSH_HOME`. It does not read a repository-root `.env`.

| Variable |
|----------|
| `DSH_HOME` |
| `LLMGATEWAY_API_KEY` |
| `OPENCODE_API_KEY` |
| `DSH_SPEC_FOLDER` |
| `DSH_SKILLS_SOURCE_DIR` |
| `DSH_SKILLS_OUTPUT_DIR` |
| `DSH_COMMANDS_SOURCE_DIR` |
| `DSH_PROMPTS_OUTPUT_DIR` |
| `DSH_AGENTS_SOURCE_DIR` |
| `DSH_AGENTS_OUTPUT_DIR` |

The six `DSH_*_DIR` names are mirror-sync overrides documented in `.skilled/skills/system-spec-kit/runtime/cli/dsh/README.md`. `DSH_SPEC_FOLDER` accepts a packet path relative to the DSH workspace or an absolute path inside it.

---

## MISTRAL VIBE RUN SURFACE

Mistral Vibe configuration names are listed here without values. The dispatch runs print mode from a scratch working directory with a disposable `VIBE_HOME`, and it does not read a repository-root `.env`.

| Variable |
|----------|
| `MISTRAL_API_KEY` |
| `MISTRAL_VIBE_SESSION_ROOT` |
| `VIBE_HOME` |
| `VIBE_SPEC_FOLDER` |
| `VIBE_SKILLS_SOURCE_DIR` |
| `VIBE_SKILLS_OUTPUT_DIR` |
| `VIBE_COMMANDS_SOURCE_DIR` |
| `VIBE_PROMPTS_OUTPUT_DIR` |
| `VIBE_AGENTS_SOURCE_DIR` |
| `VIBE_AGENTS_OUTPUT_DIR` |

`MISTRAL_API_KEY` is the Mistral provider key for Vibe and the `mistral` routes. Mistral bills the key from the Vibe browser sign-in, which macOS keeps in the keychain as `ai.mistral.vibe`, to the plan's Vibe budget, and any other key to the separate API budget. A `cli-mistral-vibe` fan-out lineage gets the sign-in key in this variable when the keychain holds one. `MISTRAL_VIBE_SESSION_ROOT` overrides the session root the save-time `sweep-vibe.mjs` reads, which defaults to `~/.vibe/logs/session`; a keyed or isolated run points it at its own `VIBE_HOME` tree so the sweep finds the journal it wrote. `VIBE_HOME` is Vibe's home override; a fan-out lineage sets its own. `VIBE_SPEC_FOLDER` names the packet whose goal slice the session-start hook injects, as a checkout-relative or absolute path; a fan-out lineage receives it as an absolute path. The six `VIBE_*_DIR` names are mirror-sync overrides read by the three generators under `.skilled/skills/system-spec-kit/runtime/cli/vibe/`: each source defaults to its `.skilled/` folder and each output to its `.vibe/` folder, and the generator tests point them at temporary folders.

A Vibe lineage also receives `SPECKIT_DIST_AUTO_REBUILD=0`. Every lineage runs the session-start dist check, and that check's default self-heal compiles into the checkout, so sibling lineages starting together would race one build. With the switch off, the lineage keeps the staleness warning and the parent session keeps the rebuild. The switch never disables the check itself; [the hook kill-switches](#hook-kill-switches) carry its general meaning.

---

## MANUAL TESTING PLAYBOOK RUN SURFACE

The plugin-utilization runner starts one live OpenCode session through the capture proxy and records the event stream, the model requests and the files the run wrote. Both overrides are optional and the runner supplies its own defaults.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `EVIDENCE_DIR` | `<checkout>/.skilled/skills/.state/plugin-utilization` | path | Where the runner writes `<name>.events.jsonl`, `<name>.capture.jsonl`, `<name>.effects.txt` and `<name>.exit`. A relative value resolves against the working directory. The path must not contain `..` and must resolve inside the checkout, otherwise the runner exits `2`. | `.skilled/skills/system-cli-orchestration/cli-opencode/manual-testing-playbook/plugin-utilization/run-plugin-scenario.sh` |
| `RUN_ALARM` | `600` | positive integer (seconds) | Whole seconds before the runner kills the session. The value must be a positive whole number written without a leading zero, otherwise the runner exits `2`. | `.skilled/skills/system-cli-orchestration/cli-opencode/manual-testing-playbook/plugin-utilization/run-plugin-scenario.sh` |

---

## ENV SECRET GUARD

The dotenv guard compares two values by an HMAC fingerprint instead of showing either one. The key comes from the process environment only. Set it in your shell profile, never in a file inside a repository, because a key the agent can read lets it test guesses against a fingerprint.

| Variable | Default | Type | Description | Source |
|----------|---------|------|-------------|--------|
| `ENV_SECRET_GUARD_PEPPER` | unset (no fingerprints) | string | HMAC-SHA256 key for `fingerprint` in the CLI and `env_secret_fingerprint` in OpenCode. Unset, both refuse rather than return an unkeyed digest. Generate one with `openssl rand -base64 32`. | `.skilled/hooks/env-secret-guard/lib/env-secret-guard.cjs` |
| `ENV_SECRET_GUARD_WRITE_CHECK` | `restore` | `restore` or `report` | What the guard does when a shell call changed, deleted or created a dotenv file. `restore` puts the file back and keeps the rejected version; `report` names the change and leaves it. | `.skilled/hooks/env-secret-guard/lib/env-secret-watch.cjs` |
| `ENV_SECRET_GUARD_STATE_DIR` | `$XDG_STATE_HOME/env-secret-guard`, else `~/.local/state/env-secret-guard` | path | Where the guard keeps its record of dotenv files and their backup copies. Keep it outside any repository. | `.skilled/hooks/env-secret-guard/lib/env-secret-watch.cjs` |

---

## 9. QUICK START EXAMPLES

Every example below drives a variable with a live reader. The retrieval registry in Section 1 is deliberately absent: setting one of those changes nothing.

### Narrow a validation run

```bash
# Run only two rules by id; an unknown name fails the run rather than matching nothing
SPECKIT_RULES=GENERATED_METADATA_INTEGRITY,STATUS_CROSS_DOC_CONSISTENCY \
  bash cli/spec/validate.sh specs/<track>/<packet> --strict
```

### Relax an enforcing validation gate

```bash
# Fall back to advisory-only for one run
export SPECKIT_METADATA_DISK_CONSISTENCY_ENFORCE=false
export SPECKIT_STATUS_CROSS_DOC_ENFORCE=false
export SPECKIT_CHILD_DRIFT_ENFORCE=false

# Report instead of failing on a tree that has not been restamped
export SPECKIT_GENERATED_METADATA_GRANDFATHER=true
```

### Turn on an opt-in validation check

```bash
# Freshness scan, then promote its stale findings from warning to error
export SPECKIT_COMPLETION_FRESHNESS=true
export SPECKIT_COMPLETION_FRESHNESS_ENFORCE=true
```

### Point the engine at a non-default tree

```bash
# Specs root used when a spec folder is not directly under the working directory
export SPECKIT_SPECS_DIR=/path/to/specs

# Directory the telemetry store and the skill advisor's database resolve under
export SPECKIT_DB_DIR=/path/to/db
```

### Diagnose a hook or resolver

```bash
# Log the underlying cause when the level-contract resolver falls back
export SPECKIT_VERBOSE_RESOLVER=1

# Disable one hook concern, or all of them
export SYSTEM_SKILL_ADVISOR_DISABLED=1
export SYSTEM_HOOKS_DISABLED=1
```

---

*Generated from source code analysis. Last updated: 2026-09-03, after the memory-engine decommission.*
