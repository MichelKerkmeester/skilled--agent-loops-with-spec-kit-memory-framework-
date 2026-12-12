---
title: "Implementation Plan: Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max"
description: "Cut the cli-devin roster and the fan-out Devin allowlist to the 18 SWE-2.1 ids read from devin models list, move the default to swe-2-1-max, and drop the Hy4 family from cli-opencode. Runner tests against a HEAD baseline and a live dispatch probe prove it."
trigger_phrases:
  - "devin swe 2 1 only roster plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | TypeScript, CommonJS, Markdown, JSON |
| **Framework** | None |
| **Storage** | None |
| **Testing** | Vitest in `system-deep-loop/runtime`, the advisor router parity test, a live `devin -p` probe |

### Overview
Read the SWE-2.1 ids from `devin models list`, then replace the Devin allowlist in `fanout-run.cjs` and `executor-config.ts` with exactly those ids and default `swe-2-1-max`. Rewrite every cli-devin doc to that roster, swap the hub routing vocabulary and remove the Hy4 family from cli-opencode. The runner suites run against a baseline captured at HEAD.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [x] Problem statement clear and scope documented
- [x] Success criteria measurable
- [x] Dependencies identified

### Definition of Done
- [x] All acceptance criteria met
- [x] `npx vitest run` on the six affected deep-loop test files prints 0 failed
- [x] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Mirrored allowlist.

### Key Components
- **`DEVIN_SUPPORTED_MODELS` in `executor-config.ts`**: The typed allowlist and default the config layer validates against.
- **`DEVIN_ALLOWED_MODELS` in `fanout-run.cjs`**: The synchronous copy the command builder checks. A test asserts the two match.
- **The cli-devin docs**: Tell a session which ids exist and which one is the default.

### Data Flow
A lineage names a model or none. The builder takes `lineage.model` or `DEVIN_DEFAULT_MODEL`, refuses it when it is not in the allowlist, and otherwise passes it to `devin -p --model`.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| `fanout-run.cjs` and `executor-config.ts` allowlists | Own which Devin ids dispatch | Update to 18 SWE-2.1 ids | Allowlist, rejection and mirror tests in `fanout-run.vitest.ts` |
| Tests, `combo-matrix`, `dispatch-iteration`, advisor `run-command-behaviour.mjs` | Consume the allowlist or pin a Devin id | Update pinned ids | `rg "swe-2-max\|glm-5-2"` over them prints nothing |

Required inventories:
- Same-class producers: `rg -n "DEVIN_SUPPORTED_MODELS|DEVIN_ALLOWED_MODELS|DEVIN_DEFAULT_MODEL" .skilled --glob '*.{ts,cjs,mjs}'`.
- Consumers of changed symbols: `rg -n "'(swe|glm-5-2|swe-2-max)'" .skilled --glob '*.{ts,cjs,mjs,py}'`.
<!-- /ANCHOR:affected-surfaces -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the live SWE-2.1 roster and runs the four runner test files at HEAD. Implementation replaces the allowlists, tests, docs and routing vocabulary. Verification reruns the runner suites, the parity test, a live probe and the strict validator. Follow the ordered tasks in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Unit | Devin allowlist, default, mirror and fallback drift | Vitest |
| Integration | Hub router signature parity | Vitest in `system-skilled-advisor/runtime` |
| Manual | One live `swe-2-1-max` dispatch | `devin -p` |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Devin CLI 3000.17.16 with an active login | External | Green | No live probe, and the roster could not be read |
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: SWE-2.1 dispatches fail or a needed lineage pins a removed id.
- **Procedure**: Revert the changed files with `git checkout` on the paths in `spec.md` §3, then rerun `init-skill-graph.sh`.
<!-- /ANCHOR:rollback -->

---


---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► Implementation ──► Verification
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | Implementation |
| Implementation | The HEAD baseline and the live roster read | Verification |
| Verification | Implementation | Closure |
<!-- /ANCHOR:phase-deps -->

---
