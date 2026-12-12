---
title: "Feature Specification: Merge /local-skilled-alignment and /local-doc-alignment into one /local-alignment command with change and topic scopes"
description: "Two operator-local alignment commands share one engine but have separate entry points, flags and names. One /local-alignment command picks the change scope or the topic scope from its argument, can chain the topic checks a change touches, and keeps the old names as aliases."
trigger_phrases:
  - "unified local alignment"
  - "merge local skilled alignment and local doc alignment"
  - "/local-alignment command"
importance_tier: "normal"
contextType: "general"
---
<!-- SPECKIT_TEMPLATE_SOURCE: spec-core | v2.4 -->
# Feature Specification: Merge /local-skilled-alignment and /local-doc-alignment into one /local-alignment command with change and topic scopes

<!-- SPECKIT_LEVEL: 1 -->
---

<!-- ANCHOR:metadata -->
## 1. METADATA
<!-- FILL: Fill every row: level, priority, status, date and branch. Use the real branch name. GOOD: Priority P1. Status Draft. Branch `feat/rotate-logs-keep`. WEAK: Priority TBD. Status maybe. -->

| Field | Value |
|-------|-------|
| **Level** | 1 |
| **Priority** | P2 |
| **Status** | Complete |
| **Created** | 2026-12-12 |
| **Branch** | `main` |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:problem -->
## 2. PROBLEM & PURPOSE
<!-- FILL: State the problem in two sentences: what breaks, and for whom. GOOD: The rotate-logs script never deletes old archives, so a host that copies `logs/archive` fills its disk. WEAK: The script has issues with output. -->

### Problem Statement
The operator runs two alignment commands, `/local-skilled-alignment` for what a git change broke and `/local-doc-alignment` for whether a topic's docs match its code. They already share the lane runner, executor presets, aggregator, literal-fix applier and run pruner, yet each has its own name, router and flag list. After a change the operator has to run both by hand and work out which topics the change touched.

### Purpose
One `/local-alignment` command runs either check from its argument and can chain the topic checks a change touches, with the old names kept as aliases.
<!-- /ANCHOR:problem -->

<!-- ANCHOR:measured-behavior -->
### Measured Behavior
<!-- FILL: Run the command this change affects and paste the command and its verbatim output. Quote every number the spec states about current behavior from this block. Write `N/A:` and a reason when no command applies. GOOD: `bash scripts/rotate-logs.sh` with 10 archives, then `ls logs/archive | wc -l` prints 10. WEAK: The script deletes old logs. -->
```text
$ ls .skilled/commands/local-*alignment.md
.skilled/commands/local-doc-alignment.md
.skilled/commands/local-skilled-alignment.md
$ grep -o "Shared from [^:]*: .*" .skilled/commands/local-doc-alignment.md
Shared from `.skilled/commands/assets/local-skilled-alignment/`: `executors.json`, `run-lanes.cjs`, `aggregate-findings.cjs`, `apply-fixes.cjs`, `prune-runs.cjs` and `alignment-lib.cjs`.
```
<!-- /ANCHOR:measured-behavior -->

---

<!-- ANCHOR:scope -->
## 3. SCOPE
<!-- FILL: List three to five things this change does, each starting with a verb. Before you list a new file, module, option, layer or dependency, name what fails today without it, or drop it. GOOD: Add a `--keep <n>` option that deletes all but the newest n archives in `logs/archive/`. WEAK: Update the script and docs. -->

### In Scope
- Add `/local-alignment`, a router that picks the change scope for a git target and the topic scope for a name in `topics.json`, with `--change` and `--topic` to force either.
- Add a mode resolver script that parses the arguments, rejects a flag that belongs to the other scope and lists the topics whose code roots a change's files fall under. Without it the router's choice lives only in prose and cannot be tested.
- Add `--with-topics`, which runs the topic check for each topic the change touched after the change check.
- Turn `/local-skilled-alignment` and `/local-doc-alignment` into aliases that forward to `/local-alignment`.
- Generate the runtime mirrors for the new command.

### Out of Scope
- Changing either workflow YAML, the battery, the lanes or the critic - the engine stays as it is so both checks behave exactly as before.
- Moving the asset folders - many scripts and tests resolve each other by those paths.
- Deleting the alias names - they stay until the operator retires them.

### Files to Change

| File Path | Change Type | Description |
|-----------|-------------|-------------|
| `.skilled/commands/local-alignment.md` | Create | The unified router |
| `.skilled/commands/assets/local-alignment/resolve-mode.cjs` | Create | Argument parsing, scope choice and topics for a change |
| `.skilled/commands/assets/local-alignment/local-alignment-presentation.txt` | Create | Router-level errors, mode line and chained-topic lines |
| `.skilled/commands/assets/local-alignment/tests/resolve-mode.test.cjs` | Create | Resolver tests |
| `.skilled/commands/local-skilled-alignment.md` | Modify | Alias to `/local-alignment --change` |
| `.skilled/commands/local-doc-alignment.md` | Modify | Alias to `/local-alignment --topic` |
| Runtime mirrors for `local-alignment` | Create | `.claude`, `.cursor`, `.codex`, `.pi` and `.dsh` entries |
| `.skilled/skills/sk-doc/sk-create-command/assets/command-contract.json` | Modify | Coverage note names the new root-level utility |
<!-- /ANCHOR:scope -->

---

<!-- ANCHOR:requirements -->
## 4. REQUIREMENTS
<!-- FILL: Write one testable requirement per row. Name the exact command or output. GOOD: With 10 archives, `bash scripts/rotate-logs.sh --keep 3` exits 0 and `ls logs/archive | wc -l` prints 3. WEAK: The option should work well. -->
REQ ids run in one sequence across the P0 and P1 tables. A new requirement takes the highest REQ id plus one. validate.sh does not link ids between files.

### P0 - Blockers (MUST complete)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-001 | A git target resolves to the change scope and a topic name to the topic scope. | `resolve-mode.cjs args -- HEAD` prints `"mode":"change"` and `args -- style-library-flat-files` prints `"mode":"topic"`. |
| REQ-002 | A flag of the other scope is rejected. | `args -- style-library-flat-files --base origin/main` prints an error naming `--base` and exits 2. |
| REQ-003 | Each scope loads its existing workflow YAML unchanged. | The resolver prints the auto or confirm YAML path of the matching existing command, and `git diff` shows no YAML change. |

### P1 - Required (complete OR user-approved deferral)

| ID | Requirement | Acceptance Criteria |
|----|-------------|---------------------|
| REQ-004 | `--with-topics` lists the topics whose code roots hold a changed file. | `topics-for-scope` on a scope with a file under `styles/lib` prints `style-library-flat-files`. |
| REQ-005 | The old names forward to the new command. | Both old command files name `/local-alignment` and the forced scope. |
| REQ-006 | The new command has runtime mirrors. | `.claude/commands/local-alignment.md` resolves and the codex, pi and dsh prompt files exist. |
<!-- /ANCHOR:requirements -->

---

<!-- ANCHOR:success-criteria -->
## 5. SUCCESS CRITERIA
<!-- FILL: Write one measurable outcome per line. A command can prove it. GOOD: With 10 archives in `logs/archive`, `bash scripts/rotate-logs.sh --keep 3` leaves 3. WEAK: The feature is successful. -->

- **SC-001**: `node --test .skilled/commands/assets/local-alignment/tests/resolve-mode.test.cjs` passes with 0 failures.
- **SC-002**: The existing alignment test suites pass with the same counts as before the change.
- **SC-003**: A `/local-alignment HEAD --no-lanes` run writes `battery.json` and `report.md`, the same artifacts as the old change command.
<!-- /ANCHOR:success-criteria -->

---

<!-- ANCHOR:risks -->
## 6. RISKS & DEPENDENCIES
<!-- FILL: Name one dependency and one risk. Give each a concrete mitigation. GOOD: A script that reads `--keep` with no value could delete every archive. Mitigation: reject a missing value with exit 2 and test it. WEAK: There may be some risk. -->

| Type | Item | Impact | Mitigation |
|------|------|--------|------------|
| Dependency | `topics.json` and the two workflow YAMLs | The router cannot run a scope without them | The resolver reports the missing path and exits 2 |
| Risk | A topic id that is also a git ref or path | Med | Topic names win, and `--change` forces the change scope |
<!-- /ANCHOR:risks -->

---

<!-- ANCHOR:questions -->
## 7. OPEN QUESTIONS
<!-- FILL: Write each open question as one line. Write `None` when nothing blocks. GOOD: Does a missing `--keep` value delete every archive? Decision: no, a missing value exits 2. WEAK: Edge cases are unclear. -->

- None. Decision: with no argument the command runs the change scope on `HEAD`, as the old change command did.
<!-- /ANCHOR:questions -->

---
