---
title: "Tasks: Merge /local-skilled-alignment and /local-doc-alignment into one /local-alignment command with change and topic scopes"
description: "Task Format: T### [P?] Description (file path). Verify: <command> prints <expected output>"
trigger_phrases:
  - "unified local alignment tasks"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: tasks-core | v2.4 -->
# Tasks: Merge /local-skilled-alignment and /local-doc-alignment into one /local-alignment command with change and topic scopes

<!-- SPECKIT_LEVEL: 1 -->

---

<!-- ANCHOR:notation -->
## Task Notation
<!-- FILL: Keep the prefix table and add the two shell variables this task list uses. GOOD: `R` is `scripts/rotate-logs.sh`. `A` is `logs/archive/`. WEAK: Variables are defined below. -->

| Prefix | Meaning |
|--------|---------|
| `[ ]` | Pending |
| `[x]` | Completed |
| `[P]` | Parallelizable |
| `[B]` | Blocked |

**Task Format**: `T### [P?] Description (file path). Verify: <command> prints <expected output>`
<!-- /ANCHOR:notation -->

---

<!-- ANCHOR:phase-1 -->
## Phase 1: Setup
<!-- FILL: Replace the sample tasks with the real setup steps. Each task names a file and a verify command. GOOD: T001 Confirm `logs/archive/` holds 10 archives. Verify: `ls logs/archive | wc -l` prints 10. WEAK: T001 Set up the project. -->

- [x] T001 Record the baseline of the existing alignment suites (`.skilled/commands/assets/local-skilled-alignment/tests/`). Verify: `node --test` over both suites prints `tests 110`, `pass 107`, `fail 3`.
- [x] T002 Read both command docs and their workflow inputs (`.skilled/commands/local-skilled-alignment.md`). Verify: `grep -n '^inputs:' .skilled/commands/assets/local-*-alignment/*-auto.yaml` prints two lines.
<!-- /ANCHOR:phase-1 -->

---

<!-- ANCHOR:phase-2 -->
## Phase 2: Implementation
<!-- FILL: Write one implementation task per file change. Add a `Verify:` line with the command and its expected output. GOOD: T002 Add the `--keep <n>` branch. Verify: `--keep 3` leaves 3 archives. WEAK: T002 Implement the feature. -->

- [x] T003 Add the scope, flag and topic resolver (`.skilled/commands/assets/local-alignment/resolve-mode.cjs`). Verify: `node resolve-mode.cjs args -- HEAD` prints `"mode":"change"`.
- [x] T004 Add the resolver tests (`.skilled/commands/assets/local-alignment/tests/resolve-mode.test.cjs`). Verify: `node --test` on it prints `pass 8` and `fail 0`.
- [x] T005 Add the router presentation (`.skilled/commands/assets/local-alignment/local-alignment-presentation.txt`). Verify: `rg -n 'STATUS=' local-alignment-presentation.txt` prints the error and result lines.
- [x] T006 Add the unified router (`.skilled/commands/local-alignment.md`). Verify: `rg -n 'resolve-mode.cjs' .skilled/commands/local-alignment.md` prints the args and topics-for-scope calls.
- [x] T007 Turn the old commands into aliases (`.skilled/commands/local-skilled-alignment.md`). Verify: `rg -n 'local-alignment.md' .skilled/commands/local-*-alignment.md` prints one line per alias.
- [x] T008 Generate the runtime mirrors (`.codex/prompts/local-alignment.md`). Verify: each sync script with `--check` prints PASS with 53 prompts.
- [x] T009 Name the new command in the coverage note (`.skilled/skills/sk-doc/sk-create-command/assets/command-contract.json`). Verify: the doctor contract tests print `pass 208` and `fail 0`.
<!-- /ANCHOR:phase-2 -->

---

<!-- ANCHOR:phase-3 -->
## Phase 3: Verification
<!-- FILL: Write one verification task per requirement. Each one runs a command. GOOD: T003 Run both invocations. Verify: `ls logs/archive | wc -l` prints 3 and 10. WEAK: T003 Test everything. -->

- [x] T010 Run every alignment suite (`.skilled/commands/assets/`). Verify: `node --test` over the three test folders prints `tests 118`, `pass 115`, `fail 3`, the baseline plus 8.
- [x] T011 Run the resolver on a real change scope (`~/.local/state/local-skilled-alignment/Skilled/20261212T000450Z/scope.json`). Verify: `topics-for-scope` prints `doctor-ownership` and `system-skilled-bots`.
- [x] T012 Run the new command live (`.skilled/commands/local-alignment.md`). Verify: `/local-alignment HEAD :auto --no-lanes` writes `battery.json` and `report.md` in its run folder.
<!-- /ANCHOR:phase-3 -->

---

<!-- ANCHOR:completion -->
## Completion Criteria
<!-- FILL: Keep the three completion lines and add the one artifact that proves the phase is done. GOOD: `--keep 3` leaves 3 archives and the suite passes. WEAK: Work is complete. -->

- [x] All tasks marked `[x]`
- [x] No `[B]` blocked tasks remaining
- [x] Manual verification passed
<!-- /ANCHOR:completion -->

---

<!-- ANCHOR:cross-refs -->
## Cross-References
<!-- FILL: Name the spec and plan files. Add the decision record when the packet has one. GOOD: Specification: `spec.md`. Plan: `plan.md`. WEAK: See the other docs. -->

- **Specification**: See `spec.md`
- **Plan**: See `plan.md`
<!-- /ANCHOR:cross-refs -->

---



