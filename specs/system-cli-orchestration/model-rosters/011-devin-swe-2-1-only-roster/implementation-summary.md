---
title: "Implementation Summary"
description: "cli-devin now dispatches Cognition's SWE-2.1 and nothing else, at all 18 ids Devin lists, with swe-2-1-max as the default in the docs and the fan-out runner. HY4 Flash Free is gone from the cli-opencode roster."
trigger_phrases:
  - "devin swe 2 1 only roster implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-cli-orchestration/model-rosters/011-devin-swe-2-1-only-roster"
    last_updated_at: "2026-12-12T08:45:22Z"
    last_updated_by: "claude-opus-session"
    recent_action: "Runner suites, parity test and live probe passed; packet docs written"
    next_safe_action: "Operator reviews the uncommitted diff and decides on the rule-experiment deepseek executor"
    blockers: []
    key_files: []
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-011-devin-swe-2-1-only-roster"
      parent_session_id: null
    completion_pct: 100
    open_questions: []
    answered_questions: []
---
<!-- SPECKIT_TEMPLATE_SOURCE: impl-summary-core | v2.4 -->
# Implementation Summary

<!-- SPECKIT_LEVEL: 2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:metadata -->
## Metadata

| Field | Value |
|-------|-------|
| **Spec Folder** | 011-devin-swe-2-1-only-roster |
| **Completed** | 2026-12-12 |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

cli-devin now dispatches one model family, Cognition's SWE-2.1. Every other family left the docs and the fan-out allowlist, so a lineage cannot reach them by accident. HY4 Flash Free is gone from the cli-opencode roster as well.

### Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max

You pick a SWE-2.1 id by effort tier and lane. Six standard tiers are free: the bare `swe-2-1` plus low, medium, high, xhigh and max. Each also comes in a paid `-lightning` (Ultrafast) and `-priority` form. A lineage that names no model runs `swe-2-1-max`. One that names the bare `swe` alias is refused, because Devin still resolves that alias to SWE-2.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `system-deep-loop/runtime/lib/deep-loop/executor-config.ts` | Modified | 18-id allowlist, default `swe-2-1-max` |
| `system-deep-loop/runtime/scripts/fanout-run.cjs` | Modified | The synchronous mirror of the same allowlist and default |
| `system-deep-loop/runtime/tests/unit/{fanout-run,fanout-merge,executor-adapter-capabilities}.vitest.ts`, `tests/stress/cli-adapter/fixtures/adapter-fixture.ts` | Modified | Fixtures pin SWE-2.1 ids |
| `cli-devin/SKILL.md`, `README.md`, `ROUTER.md` | Modified | Roster, default, overrides, fan-out fallback, version 1.5.0.0 |
| `cli-devin/references/{providers-and-models,cli-reference,integration-patterns,devin-tools,agent-delegation}.md`, `assets/prompt-templates.md` | Modified | Catalog, examples, selection tables |
| `cli-devin/manual-testing-playbook/` (18 scenario files) | Modified | Commands name `swe-2-1-max` |
| `system-cli-orchestration/{ROUTER.md,graph-metadata.json,hub-router.json,description.json}` | Modified | `swe-2.1` routing vocabulary |
| `system-skilled-advisor/runtime/scripts/skill-graph.json` | Regenerated | `init-skill-graph.sh` output |
| `system-skilled-advisor/runtime/scripts/routing-accuracy/run-command-behaviour.mjs`, `sk-doc/sk-create-repo-rule/scripts/rule-experiment.py` | Modified | Devin pins `swe-2-1-max` |
| `cli-opencode/references/providers-and-models.md`, `cli-opencode/SKILL.md` | Modified | Hy4 removed, versions 1.4.29.0 and 2.0.5.0 |
| `cli-devin/changelog/v1.5.0.0.md`, `cli-opencode/changelog/v2.0.5.0.md` | Created | Release notes |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

The SWE-2.1 ids were read from `devin models list` on 3000.17.16, and `swe-2-1-max` was probed live before any edit. The runner baseline ran against HEAD copies of the two source files. The allowlists, tests and docs followed, then the hub vocabulary and a skill-graph rebuild. Nothing is committed.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Keep all 18 ids, paid lanes included | The operator asked for every effort, priority and fast mode |
| Refuse the bare `swe` alias | Devin lists it under SWE-2, so allowing it would let an unpinned id leave SWE-2.1 |
| Stop naming SWE-1.6 as the subagent default | No command here confirmed it, so the docs say Devin's cheap default instead |
| Leave the `deepseek` executor in `rule-experiment.py` | It is the repo-rule tool's executor, not the cli-devin roster. The operator decides |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| Runner suites, six files | PASS: 545 passed, 2 skipped, 0 failed. The four baseline files hold 494 tests, the same count that passed 494 of 494 at HEAD |
| `npm run typecheck` in `system-deep-loop/runtime` | PASS, exit 0 |
| `npm run typecheck:tests` | 217 errors, none on a changed line, so none from this change |
| Router signature parity | PASS, 2 of 2 |
| `init-skill-graph.sh` | PASS, `in_sync: true` |
| Live `devin -p --model swe-2-1-max` | PASS, printed `READY`, exit 0 |
| `rg -i hy4` over cli-pi and cli-opencode | PASS, exit 1 |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **17 of 18 ids are list-verified only.** Only `swe-2-1-max` was dispatched. Probe another tier with one read-only call before relying on it.
2. **The bare tier ids are unlabeled.** `swe-2-1`, `swe-2-1-lightning` and `swe-2-1-priority` show no tier name in the picker, so the docs make no effort claim for them.
<!-- /ANCHOR:limitations -->

---
