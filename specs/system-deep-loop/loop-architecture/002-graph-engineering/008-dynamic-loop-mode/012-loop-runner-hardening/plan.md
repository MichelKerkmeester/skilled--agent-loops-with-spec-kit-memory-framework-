---
title: "Implementation Plan: Loop Runner Hardening"
description: "This phase hardens verification and state transitions in the dynamic loop runner, then repairs its command and advisor surfaces. The implementation uses focused Node and Vitest checks followed by repeated live Vibe scenarios."
trigger_phrases:
  - "loop runner hardening plan"
  - "dynamic loop verification"
  - "deep loop scenario hardening"
importance_tier: "important"
contextType: "implementation"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Loop Runner Hardening

<!-- SPECKIT_LEVEL: 2 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS, TypeScript, YAML and Markdown |
| **Framework** | Node test, Vitest and the conversation scenario runner |
| **Storage** | loop-state.jsonl plus isolated scratch projects and playbook reports |
| **Testing** | Node tests, advisor Vitest, contract drift check, mirror check and live Vibe scenarios |

### Overview
The runner will execute a declared verify command itself and use the observed result to decide whether an item can be recorded as verified. Command and advisor changes will make approval, resume and failure behavior explicit. Scenario changes will hide grader material, reject weak checks and produce three live results for each of the 14 conversation scenarios.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES

### Definition of Ready
- [ ] The research synthesis and live review agree on the selected behavior.
- [ ] The exact runner, command, advisor and scenario files are listed in spec.md.
- [ ] The 14 conversation scenarios have isolated scratch seeds.

### Definition of Done
- [ ] Every acceptance criterion is met with evidence.
- [ ] Node tests, advisor tests, contract drift and runtime mirror checks pass.
- [ ] The live report records three results and a k/3 count for every conversation scenario.
- [ ] The phase packet prints RESULT: PASSED under strict validation.
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE

### Pattern
Contract-enforced runner with isolated scenario execution.

### Key Components
- **loop.cjs**: Runs declared verification from the project root and gates records against observed results, readiness, writer state and contract binding.
- **Conversation runner**: Copies a filtered scratch environment, handles Vibe startup and keeps temporary files inside the scratch project.
- **Command flow and advisor brief**: Explain missing input, approval, resume, refusal and ask behavior to the subject.
- **Manual testing playbook**: Checks untouched seeds before mutation and captures repeated live outcomes.

### Data Flow
The command treats unreadable situation references as missing. When goal.md, loop.md and loop-state.jsonl exist and their digests match, it resumes with next instead of drafting again. After approval or check it records the approved digest. The runner dispatches ready work and executes its declared verify on record. Status aggregates findings for graph and list loops. The playbook starts from an untouched scratch seed, runs its preflight checks and stores each live scenario result.
<!-- /ANCHOR:architecture -->

---

<!-- ANCHOR:affected-surfaces -->
## FIX ADDENDUM: AFFECTED SURFACES

| Surface | Current Role | Action | Verification |
|---------|--------------|--------|--------------|
| deep-loop/scripts/loop.cjs and references/loop-contract.md | Producer of state rows and owner of record rules | Update verify execution, contract binding, readiness and finding counts | Node tests cover pass, failure, timeout, stop and writer cases |
| deep-loop/scripts/tests/loop.test.cjs | Runner behavior tests | Update | node --test exits 0 with fail count 0 |
| sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs | Scratch setup and Vibe conversation driver | Update | Runner tests cover the release dialog, exclusions and TMPDIR |
| commands/deep/loop.md and its YAML and presentation assets | Input gate and command behavior | Update | Contract drift check and runtime mirror check report no drift |
| system-skilled-advisor/runtime/lib/skill-advisor-brief.ts | Renders the advisor recommendation brief | Update | Golden Vitest asserts ask offers and waits without starting |
| deep-loop/manual-testing-playbook | Defines conversation inputs, seed checks and expected outcomes | Update | Package validator reports no violations and live evidence shows the checks ran |
| deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs | Shared untouched-seed verify check | Create | Node test proves each mutating verify fails on its untouched seed |

Same-class producer inventory: before implementation, search for record commands and caller-supplied exit codes with rg -n 'loop.cjs record|--exit|--verify-cmd' .skilled/skills/system-deep-loop .skilled/commands/deep. Update every producer that can emit a verified row so only the runner's observed result authorizes it.

Consumer inventory: search for record, rebind, findings and fixed with rg -n 'record|rebind|findings|fixed' .skilled/skills/system-deep-loop/deep-loop .skilled/commands/deep .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook. Update command flow, status output, contract docs and scenario assertions that consume those fields.

Matrix axes:
- Verify result: exit zero, nonzero or timeout.
- Item state: ready, latest row failed or repaired, or neither.
- Writer state: no open writer or another writer open.
- Stop state: continue, blocked, capped, no_progress or done.
- Contract state: matching digest, edited before approval or explicitly rebound.
- Loop shape: graph or list.
- Scenario setup: Vibe release dialog present or absent and scratch TMPDIR inside or outside the project.

Algorithm invariant: A verified row exists only when the runner observed exit zero from the declared verify in the project root, the approved digest matches, no writer is open and the item is ready or its latest row is failed or repaired. Every record write at done, capped or no_progress is refused. A nonzero exit or timeout cannot become verified.
<!-- /ANCHOR:affected-surfaces -->

---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES

Setup reads the research synthesis and live review, inventories the affected surfaces and prepares untouched seeds for the 14 conversation scenarios.

Implementation follows tasks.md. WP1 through WP4 run in parallel. WP5 follows after all four packages pass their focused checks.

Verification starts after WP5. WP6 runs all 14 conversation scenarios three times on Vibe with deepseek-flash and max thinking, records k/3 per scenario and runs the contract, mirror and packet gates.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY

| Test Type | Scope | Tools |
|-----------|-------|-------|
| Runner unit | Verify execution, record guards, contract pinning and status counts | node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/*.test.cjs |
| Conversation runner | Vibe release dialog, scratch exclusions and TMPDIR containment | node --test .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs |
| Advisor brief | Rendered ask policy says offer and wait without starting | npm --prefix .skilled/skills/system-skilled-advisor/runtime test -- tests/command-brief-golden.vitest.ts |
| Command contract | Command source and compiled contract surfaces are synchronized | node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs |
| Runtime mirrors | Command and asset mirrors match their source files | node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check |
| Scenario package | Scenario formats, references and shared checks are valid | node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook |
| Pristine-seed checks | Each mutating item verify fails before the seed is changed | node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/manual-testing-playbook-pristine.test.cjs |
| Live validation | Fourteen scenarios run three times on the requested Vibe model and effort | run-conversation-scenario.cjs and record-playbook-run.cjs |
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES

| Dependency | Type | Status | Impact if Blocked |
|------------|------|--------|-------------------|
| Node.js and the deep-loop node:test suite | Internal | Available | Runner behavior cannot be closed without its tests |
| Advisor runtime and Vitest | Internal | Available | The rendered ask policy cannot be proven |
| Vibe with deepseek-flash and max thinking | External runtime | Required for WP6 | Live validation stays open until three runs per scenario are recorded |
| tmux, a logged-in Vibe session and model quota | External runtime | Required for WP6 | A named blocker is recorded for any scenario that cannot run |

No new package dependency is planned.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN

- **Trigger**: A focused test shows that valid ready work is refused, an invalid record is accepted or the command mirror differs from its source.
- **Procedure**: Revert only the source files in this packet's file table, regenerate their runtime mirrors and rerun the contract and mirror checks. Keep scenario reports as evidence of the failed behavior.
<!-- /ANCHOR:rollback -->

---

<!-- ANCHOR:phase-deps -->
## L2: PHASE DEPENDENCIES

```
Setup ──► WP1 through WP4 in parallel ──► WP5 ──► WP6
```

| Phase | Depends On | Blocks |
|-------|------------|--------|
| Setup | None | WP1, WP2, WP3 and WP4 |
| WP1 through WP4 | Setup | WP5 |
| WP5 | WP1, WP2, WP3 and WP4 | WP6 |
| WP6 | WP5 | Phase handoff |
<!-- /ANCHOR:phase-deps -->

