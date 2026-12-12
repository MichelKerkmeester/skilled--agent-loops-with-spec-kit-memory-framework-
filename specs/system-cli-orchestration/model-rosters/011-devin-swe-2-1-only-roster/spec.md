---
title: "Feature Specification: Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max"
description: "Cognition released SWE-2.1, but cli-devin still defaulted to swe-2-max and carried eight other families. This packet cuts the docs and the fan-out allowlist to the 18 SWE-2.1 ids and removes HY4 Flash Free from the cli-opencode and cli-pi rosters."
trigger_phrases:
  - "devin swe 2 1 only roster"
  - "cut the cli devin roster to swe 2"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Cut the cli-devin roster to SWE-2.1 only, every effort, priority and lightning id, and move the fan-out runner default to swe-2-1-max

<!-- SPECKIT_LEVEL: 2 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA

| Field | Value |
|-------|-------|
| **Level** | 2 |
| **Priority** | P1 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `main` (uncommitted) |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE

### Problem Statement
Cognition released SWE-2.1, and `devin models list` shows it in 18 ids. cli-devin still defaulted to `swe-2-max`, carried DeepSeek, Gemini, GLM, GPT Luna, SWE-2 and SWE-1.7, and the fan-out runner refused every SWE-2.1 id. The cli-opencode roster still named the Hy4 family that HY4 Flash Free came from.

### Purpose
cli-devin dispatches SWE-2.1 and nothing else, at every effort tier and lane Devin lists, and no cli-pi or cli-opencode roster names HY4 Flash Free.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
Run on `main` at `92083c82e40`, before any change:

```text
$ devin models list | grep -E '^\s+swe-2-1' | wc -l
      18
$ devin models list | grep -A1 '^SWE-2 (swe-2)'
SWE-2 (swe-2)
  aliases: swe
$ rg -c 'swe-2-1' .skilled/skills/system-cli-orchestration/cli-devin | awk -F: '{s+=$2} END {print s+0}'
0
$ grep -n "DEVIN_DEFAULT_MODEL = " scripts/fanout-run.cjs
const DEVIN_DEFAULT_MODEL = 'swe-2-max';
$ rg -n -i hy4 .skilled/skills/system-cli-orchestration/cli-opencode .skilled/skills/system-cli-orchestration/cli-pi
cli-opencode/references/providers-and-models.md:75: ... It fronts the DeepSeek, GLM, Qwen and Hy4 families ...
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE

### In Scope
- Replace the cli-devin roster in every doc of the mode with the 18 SWE-2.1 ids, default `swe-2-1-max`.
- Cut the fan-out runner's Devin allowlist to the same 18 ids and move its default to `swe-2-1-max`, in `fanout-run.cjs` and `executor-config.ts`, with the tests that pin them.
- Swap the hub routing vocabulary from SWE-2, SWE-1.7 and Grok Devin phrases to `swe-2.1`, and rebuild the skill graph.
- Remove the Hy4 family from the cli-opencode opencode-go section.
- Record the change in cli-devin 1.5.0.0 and cli-opencode 2.0.5.0 changelogs.

### Out of Scope
- The `deepseek` executor in `sk-doc/sk-create-repo-rule/scripts/rule-experiment.py` - it is a separate tool that calls Devin directly, not the cli-devin roster. Flagged to the operator.
- Past changelogs and benchmark reports - they record history.
- Devin's built-in subagent default model - the docs now call it Devin's cheap default rather than naming SWE-1.6, which no command here verified.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `cli-devin/SKILL.md`, `README.md`, `ROUTER.md` | Modify | Roster, default, overrides, fan-out fallback line, version 1.5.0.0 |
| `cli-devin/references/*.md`, `cli-devin/assets/prompt-templates.md` | Modify | Catalog table, examples and selection tables |
| `cli-devin/manual-testing-playbook/**` | Modify | Scenario commands name `swe-2-1-max` |
| `system-deep-loop/runtime/scripts/fanout-run.cjs`, `lib/deep-loop/executor-config.ts` | Modify | Allowlist and default |
| `system-deep-loop/runtime/tests/**` (4 files) | Modify | Allowlist, default and drift fixtures |
| `system-cli-orchestration/{ROUTER.md,graph-metadata.json,hub-router.json,description.json}` | Modify | Routing vocabulary |
| `system-skilled-advisor/runtime/scripts/{skill-graph.json,routing-accuracy/run-command-behaviour.mjs}` | Modify | Rebuilt graph, Devin model constant |
| `sk-doc/sk-create-repo-rule/scripts/rule-experiment.py` | Modify | `swe` executor pins `swe-2-1-max` |
| `cli-opencode/references/providers-and-models.md`, `cli-opencode/SKILL.md` | Modify | Hy4 removed, versions bumped |
| `cli-devin/changelog/v1.5.0.0.md`, `cli-opencode/changelog/v2.0.5.0.md` | Create | Release notes |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement |
|----|-------------|
| REQ-001 | The fan-out runner accepts exactly the 18 SWE-2.1 ids, refuses every other id including the bare `swe` alias, and defaults to `swe-2-1-max` |
| REQ-002 | `swe-2-1-max` dispatches live through `devin -p` |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement |
|----|-------------|
| REQ-003 | No live cli-devin doc names a non-SWE-2.1 model id as dispatchable |
| REQ-004 | No cli-pi or cli-opencode roster names HY4 Flash Free or the Hy4 family |
| REQ-005 | The hub routing vocabulary names `swe-2.1` and keeps the router signature parity test green |

> Acceptance criteria for these requirements live in `acceptance-criteria.md`,
> which is the document that decides whether this packet may close.
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA

- **SC-001**: The six affected deep-loop test files pass with no failure, against a HEAD baseline of 494 of 494 on four of them.
- **SC-002**: `validate.sh --strict` on this packet prints `RESULT: PASSED`.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | Devin's live roster on 3000.17.16 | An id Devin later drops fails at dispatch | Every id was read verbatim from `devin models list`, and the docs name that command as the authority |
| Risk | A lineage or script pins a removed id | High | It now fails the allowlist before a request, with the allowed list in the error. The changelog names the repin |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:nfr -->
## L2: NON-FUNCTIONAL REQUIREMENTS
<!-- /ANCHOR:nfr -->

N/A: the change edits an allowlist and docs. It adds no service, endpoint or data path.

---

<!-- ANCHOR:edge-cases -->
## L2: EDGE CASES

- Empty input: a lineage with no model takes `swe-2-1-max`.
- Maximum input: all 18 ids build a dispatch command, which the allowlist test exercises.
- Failure path: the bare `swe`, `swe-2-max`, `glm-5-2` and other removed ids throw `not in the enforced allowlist` before a request.
<!-- /ANCHOR:edge-cases -->

---

<!-- ANCHOR:complexity -->
## L2: COMPLEXITY ASSESSMENT

| Dimension | Score | Notes |
|-----------|-------|-------|
| Scope | 14/25 | About 40 files across four skills, mostly docs |
| Risk | 8/25 | Narrows an allowlist, so pinned lineages can break |
| Research | 4/20 | One live roster read and one dispatch probe |
| **Total** | **26/70** | **Level 2** |
<!-- /ANCHOR:complexity -->

---

<!-- ANCHOR:questions -->
## 10. OPEN QUESTIONS

- None blocking. The `deepseek` executor in `rule-experiment.py` waits on the operator.
<!-- /ANCHOR:questions -->

---
