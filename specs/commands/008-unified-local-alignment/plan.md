---
title: "Implementation Plan: Merge /local-skilled-alignment and /local-doc-alignment into one /local-alignment command with change and topic scopes"
description: "A new /local-alignment router picks the change or topic scope through one tested resolver script and runs that scope's existing workflow YAML unchanged. The two old commands become aliases."
trigger_phrases:
  - "unified local alignment plan"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: plan-core | v2.4 -->
# Implementation Plan: Merge /local-skilled-alignment and /local-doc-alignment into one /local-alignment command with change and topic scopes

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:summary -->
## 1. SUMMARY
<!-- FILL: Fill the stack row and write three sentences: what changes, where, and how you will prove it. GOOD: Change one bash script. Add one `--keep <n>` option. Prove it with an archive count. WEAK: This plan describes the implementation. -->

### Technical Context

| Aspect | Value |
|--------|-------|
| **Language/Stack** | Node.js CommonJS script and Markdown command docs |
| **Framework** | Skilled command router and workflow YAML |
| **Storage** | None |
| **Testing** | `node --test` |

### Overview
Add `.skilled/commands/local-alignment.md` and a resolver script under `.skilled/commands/assets/local-alignment/`. The resolver picks the scope, validates every flag and lists the topics a change touched, and the router runs the existing YAML for that scope. Tests for the resolver, the existing alignment suites and one live run prove it.
<!-- /ANCHOR:summary -->

---

<!-- ANCHOR:quality-gates -->
## 2. QUALITY GATES
<!-- FILL: Turn each gate into a check a command can answer. Keep the boxes unticked until they pass. GOOD: `ls scripts/rotate-logs.sh` prints the path and `ls logs/archive | wc -l` prints 10 before the task starts. WEAK: The team agrees the plan is ready. -->

### Definition of Ready
- [ ] Problem statement clear and scope documented
- [ ] Success criteria measurable
- [ ] Dependencies identified

### Definition of Done
- [ ] All acceptance criteria met
- [ ] `node --test .skilled/commands/assets/local-alignment/tests/resolve-mode.test.cjs` prints `pass 8` and `fail 0`
- [ ] Docs updated (spec/plan/tasks)
<!-- /ANCHOR:quality-gates -->

---

<!-- ANCHOR:architecture -->
## 3. ARCHITECTURE
<!-- FILL: Name the pattern in three words, then list the one component that changes. Name what fails today without each component you add, or drop it. GOOD: Single script branch. The component is `scripts/rotate-logs.sh`. WEAK: Standard architecture. -->

### Pattern
Thin router over unchanged workflows.

### Key Components
- **`resolve-mode.cjs`**: turns the arguments into a scope, an execution mode, the workflow path and its inputs, and lists the topics a change scope touched
- **`local-alignment.md`**: runs the resolver, prints the scope line and loads the chosen workflow, then chains topic runs under `--with-topics`

### Data Flow
Arguments go to `resolve-mode.cjs args`, its JSON picks the workflow YAML, and the YAML writes its run folder. Under `--with-topics` the change run's `scope.json` goes to `resolve-mode.cjs topics-for-scope`, and each listed topic runs the topic YAML.
<!-- /ANCHOR:architecture -->


---

<!-- ANCHOR:phases -->
## 4. IMPLEMENTATION PHASES
<!-- FILL: Point to `tasks.md` and name the three phases in one line. GOOD: Setup reads `scripts/rotate-logs.sh` and counts the archives. Implementation adds `--keep` to `scripts/rotate-logs.sh`. Verification runs `scripts/rotate-logs.sh --keep 3` and counts 3. WEAK: See tasks. -->

Setup records the baseline of the existing alignment suites. Implementation adds the resolver, its tests, the router, the presentation file, the aliases and the mirrors. Verification runs every suite, the resolver on a real `scope.json` and one live `/local-alignment HEAD :auto --no-lanes` run. Follow the ordered tasks in `tasks.md`.
<!-- /ANCHOR:phases -->

---

<!-- ANCHOR:testing -->
## 5. TESTING STRATEGY
<!-- FILL: Name the one command you will run and the output it must print. GOOD: `ls logs/archive | wc -l` prints 3 after `--keep 3` and 10 after a plain run. WEAK: Test it manually. -->

`node --test` over the three alignment test folders prints the baseline counts plus the 8 new resolver tests, and one live run writes `battery.json` and `report.md`.
<!-- /ANCHOR:testing -->

---

<!-- ANCHOR:dependencies -->
## 6. DEPENDENCIES
<!-- FILL: List each tool the change needs, or write `None`. GOOD: `bash` and `awk`. No new package. WEAK: Usual dependencies. -->

`node` only. No new package.
<!-- /ANCHOR:dependencies -->

---

<!-- ANCHOR:rollback -->
## 7. ROLLBACK PLAN
<!-- FILL: Name the trigger and the one command that reverts the change. GOOD: Trigger: `--keep 3` removes an archive newer than the three kept. Revert the one commit. WEAK: Roll back if needed. -->

Trigger: the new router misroutes a run. Restore the two original command docs from the copies taken before the change and delete `local-alignment.md` and its asset folder, which are local-only files.
<!-- /ANCHOR:rollback -->

---

