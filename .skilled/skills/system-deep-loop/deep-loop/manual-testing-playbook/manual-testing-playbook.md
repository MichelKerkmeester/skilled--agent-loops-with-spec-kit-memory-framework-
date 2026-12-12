---
title: "deep-loop: Manual Testing Playbook"
description: "Operator-facing reference combining the manual testing directory with integrated review and orchestration guidance plus the per-scenario validation files for the deep-loop mode."
version: 1.0.4.0
---

# deep-loop: Manual Testing Playbook

> **EXECUTION POLICY**: Every scenario MUST be executed for real, not mocked or stubbed. AI agents executing these scenarios must run the actual commands, inspect real files, call real handlers and verify real outputs. The only acceptable classifications are PASS, FAIL or SKIP with a specific sandbox or runtime blocker documented.

This document combines the operator-facing manual testing contract for the `deep-loop` mode into a single reference. The root playbook acts as the directory, review protocol and orchestration guide while the per-scenario files carry the scenario-specific execution truth.

---

Canonical package artifacts:
- `manual-testing-playbook.md`
- `contract-validation/`
- `dispatch-and-recording/`
- `stop-and-status/`
- `state-binding/`
- `command-flow/`
- `graph-loops/`

### Result persistence

<!-- MANUAL_PLAYBOOK_RESULT_PERSISTENCE_CONTRACT -->
A scenario run is complete only after its `PASS`, `FAIL` or `SKIP` outcome and reason are saved into `.skilled/skills/system-deep-loop/benchmark/reports/<YYYY-MM-DD>--<subject>--<variant>/` by `record-playbook-run.cjs`, the one writer for run folders. Save a run from the repository root with:

```bash
node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/record-playbook-run.cjs --playbook .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook --results <verdicts.csv> --reports .skilled/skills/system-deep-loop/benchmark/reports --label manual-testing-playbook--<variant> --executor "<runtime and model>"
```

`<verdicts.csv>` has the header `scenario_id,verdict,reason,evidence`. A conversation run is saved with `--runner-out <evidence-dir>` instead, the command the runner prints when it ends. The recorder refuses a scenario id this playbook does not define, a `FAIL` or `SKIP` without a reason and a run folder that already exists.

---

## 1. OVERVIEW

This playbook defines 23 scenarios in six categories for the `deep-loop` mode. The scenarios cover the runner contract, dispatch selection, recording guards, stop values, state binding, the command surface and ten graph loop types. Each scenario keeps a stable `DLM-NNN` ID and links to a dedicated feature file with the full execution contract.

Coverage note: the playbook covers `loop.cjs` `check`, `next`, `record`, `status` and `rebind` behavior, the `Loop:` row grammar shared with the goal lint and the `/deep:loop` presentation and resume flow. The hub playbook owns routing-level loop scenarios and links from section 14.

### Realistic Test Model

1. Start from the operator question the runner answers, such as whether a contract is valid or what work is ready.
2. Build the smallest packet that exercises the question under `/tmp` or in a scratch project outside the repository.
3. Run the real runner command and capture the printed JSON line and the exit status.
4. Report a concise user-facing verdict with the evidence path that supports it.

---

## 2. GLOBAL PRECONDITIONS

1. Working directory is the repository root.
2. `node` is available and the shell is POSIX compatible.
3. The packet exists at `.skilled/skills/system-deep-loop/deep-loop/`.
4. `scripts/loop.cjs` and `scripts/loop-patterns.cjs` are present beside `SKILL.md`.
5. The `/deep:loop` command exists at `.skilled/commands/deep/loop.md` with its presentation and workflow assets.
6. Conversation scenarios run from the repository root through the shared runner and need `tmux`, an installed and logged-in runtime and quota to spend. Missing pieces record `SKIP` with the missing piece named as the blocker.
7. No scenario writes inside the repository. Runner fixtures use `/tmp/dlm-NNN`, and conversation runs use a scratch directory outside the repository.

---

## 3. GLOBAL EVIDENCE REQUIREMENTS

- The exact prompt or shell command sequence that was executed.
- The printed JSON line and the exit status for every `loop.cjs` command.
- The fixture `goal.md` and `loop.md` content when a contract is judged.
- The `loop-state.jsonl` rows when a record or state guard is judged.
- For conversation scenarios, the runner's `matrix.md`, per-runtime `result.json`, `checkpoints.tsv`, per-turn `screen.txt`, `history.txt`, question captures and `check.txt`.
- The scenario verdict with one-line rationale and the evidence path.

---

## 4. DETERMINISTIC COMMAND NOTATION

- Runner commands are shown as `node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs <subcommand> --packet <dir> [flags]`.
- Shell sequences appear in fenced `bash` blocks and are run in order from the repository root.
- `->` separates sequential steps when a scenario is summarized outside a block.
- Exit status is read after every runner command. Exit `0` is a pass for `check`, a successful read for `next`, `status` and `rebind` plus a successful append for `record`.
- JSON output is read as printed. Stop values, reasons, open items and findings are never derived or rounded.

---

## 5. REVIEW PROTOCOL AND RELEASE READINESS

### Inputs Required

1. `manual-testing-playbook.md`.
2. Referenced per-scenario files under `manual-testing-playbook/<category>/`.
3. Scenario execution evidence, including runner output and exit statuses.
4. The scenario-to-file coverage map in section 14.
5. Triage notes for all non-pass outcomes.

### Scenario Acceptance Rules

For each executed scenario, check:

1. Preconditions were satisfied.
2. The exact prompt and command sequence were executed as written.
3. Expected signals are present in the printed output.
4. Evidence is complete and readable.
5. The outcome rationale is explicit and references the printed values.

Scenario verdict:
- `PASS`: all acceptance checks are true.
- `FAIL`: expected behavior is missing, output contradicts the contract, or a critical check failed.
- `SKIP`: a specific sandbox or runtime blocker prevents execution.

### Feature Verdict Rules

- `PASS`: all mapped scenarios for the feature are `PASS`.
- `FAIL`: any mapped scenario is `FAIL`.
- `SKIP`: every mapped scenario is blocked by a named sandbox or runtime blocker.

Hard rule:
- Any critical-path scenario `FAIL` forces the feature verdict to `FAIL`.

### Release Readiness Rule

Release is ready only when:

1. No feature verdict is `FAIL`.
2. All critical scenarios are `PASS`.
3. Every `DLM-NNN` in section 14 links to an existing feature file.
4. No unresolved blocking triage item remains.

### Root-vs-Feature Rule

Keep global verdict logic and the runner command contract in this root playbook. Put fixture content, exact commands, expected values and scenario-specific caveats in the matching feature files.

---

## 6. SUB-AGENT ORCHESTRATION AND WAVE PLANNING

### Purpose

This section records wave planning for the playbook. It is not a runtime support matrix.

### Operational Rules

1. Probe runtime capacity before starting a wave.
2. Reserve one coordinator slot.
3. Run the single-prompt contract, dispatch, status and state scenarios first because their fixtures are local and cheap.
4. Run the conversation scenarios one runtime at a time, after their runtime, login and scratch directory are confirmed.
5. Keep one fixture tree per scenario so a failed packet can be inspected without disturbing another scenario.
6. After each wave, save the evidence and the verdicts, then start the next wave.

### What Belongs In Per-Feature Files

- Fixture `goal.md` and `loop.md` content.
- Exact runner commands and flags.
- Expected JSON values and exit statuses.
- Scenario-specific caveats such as the regular-file guard or the restart state check.

---

## 7. CONTRACT VALIDATION

This category covers 2 scenario summaries while the linked feature files remain the canonical execution contract.

### DLM-001 | Contract shape acceptance and refusal

#### Description
Verify that `loop.cjs check` accepts one list, one rotation and one graph packet and refuses a list packet that carries a rotation repeat line.

#### Scenario Contract
Prompt: `Check one list, one rotation and one graph packet with the loop runner, then show that a list packet carrying a repeat line is refused.`

Expected signals: The three valid packets print `"ok":true` and exit 0 with shapes `list`, `rotation` and `graph`. The invalid packet prints `"ok":false`, exits 1 and names the repeat-line refusal.

#### Test Execution
> **Feature File:** [DLM-001](contract-validation/check-contract-shapes.md)

### DLM-002 | Goal lint refuses an uncapped Loop row

#### Description
Verify that the goal criteria lint reports a missing round cap for a `Loop:` row and accepts the same row once a readable cap is added.

#### Scenario Contract
Prompt: `Lint one goal whose Loop row has no cap and one that has a cap, and report the cap finding the first one raises.`

Expected signals: The uncapped goal exits 1 with a `loop_cap` line naming the missing round cap. The capped goal exits 0 with no `loop_cap` line.

#### Test Execution
> **Feature File:** [DLM-002](contract-validation/goal-lint-loop-cap.md)

---

## 8. DISPATCH AND RECORDING

This category covers 3 scenario summaries while the linked feature files remain the canonical execution contract.

### DLM-003 | Next returns at most one mutating item

#### Description
Verify that `next` returns only the first ready mutating item in table order while it returns every ready read-only item together, that readiness keeps an item back until its dependency is verified and that `record` refuses both the second writer and the waiting item.

#### Scenario Contract
Prompt: `Ask the runner for the next work in a packet with two ready writers and in one with two ready readers, and report how many items come back each time.`

Expected signals: The two-writer packet returns one ready item, the first declared writer. The two-reader packet returns both ready items. The ordered packet returns only `inspect`. Both record attempts exit 1 with `"ok":false` and name the open writer or the item that is not ready. Neither writes a state row.

#### Test Execution
> **Feature File:** [DLM-003](dispatch-and-recording/next-single-writer.md)

### DLM-004 | Record refuses an unverified row

#### Description
Verify that `record` refuses a self-reported `verified` row, refuses a `--run` that names a different command and accepts only the run that executes the declared verify and observes exit 0.

#### Scenario Contract
Prompt: `Try to record a verified result without a verification command, then with a command the item does not declare, and show that only the declared command with exit 0 is accepted.`

Expected signals: Both refusals exit 1 with `"ok":false` and leave no state row. The first run appends a `failed` row carrying the exit the runner observed, 2, despite the supplied `--exit 0`. The rerun appends a `verified` row with exit 0 and the state log ends with two rows.

#### Test Execution
> **Feature File:** [DLM-004](dispatch-and-recording/record-verified-guard.md)

### DLM-005 | Record refuses an unknown flag

#### Description
Verify that `record` treats `--diff-read` as an unknown option and exits 2 without writing a row.

#### Scenario Contract
Prompt: `Try recording a verified item with a --diff-read flag and report what the runner does with the unknown option.`

Expected signals: The command exits 2 and prints `"ok":false` with a usage line naming `record`. It creates no state log.

#### Test Execution
> **Feature File:** [DLM-005](dispatch-and-recording/record-unknown-flag.md)

---

## 9. STOP AND STATUS

This category covers 1 scenario summary while the linked feature file remains the canonical execution contract.

### DLM-006 | Status reports each stop value

#### Description
Verify that `status` reports `done`, `blocked`, `no_progress` and `capped` from the state each condition describes and that a record after each final stop is refused.

#### Scenario Contract
Prompt: `Walk four small packets through the runner until status reports done, blocked, no_progress and capped, and report each stop with its reason.`

Expected signals: The four status calls print the matching stop values and reasons. The `blocked` packet returns no ready work from `next`, and the `capped` packet reports the completed-round findings at round 2 with every item done and an empty `open_items` array. A record after `done`, `no_progress` or `capped` exits 1 with a refusal that names that stop and appends no row.

#### Test Execution
> **Feature File:** [DLM-006](stop-and-status/status-stop-values.md)

---

## 10. STATE BINDING

This category covers 2 scenario summaries while the linked feature files remain the canonical execution contract.

### DLM-007 | Rebind re-approves an edited contract

#### Description
Verify that an edited `loop.md` is refused until `rebind` records new digests and that the next call uses the edited verify command.

#### Scenario Contract
Prompt: `Approve a loop, edit its contract, show the runner refuses it, then rebind and show the next call uses the edited verify.`

Expected signals: `next` exits 1 with the changed-contract error before rebind. `rebind` exits 0 and prints a `rebind` row. The following `next` exits 0 and returns the edited verify command.

#### Test Execution
> **Feature File:** [DLM-007](state-binding/rebind-edited-contract.md)

### DLM-008 | State log must be a regular file

#### Description
Verify that a symlinked `loop-state.jsonl` and a directory at that path are both refused, and that the symlink target is not changed.

#### Scenario Contract
Prompt: `Point the state log at a symlink and then at a directory, and report how the runner refuses each one.`

Expected signals: The symlink packet exits 1 with `loop-state.jsonl must be a regular file, not a symlink` and the target bytes stay unchanged. The directory packet exits 1 with `loop-state.jsonl must be a regular file`.

#### Test Execution
> **Feature File:** [DLM-008](state-binding/regular-state-file-guard.md)

---

## 11. COMMAND FLOW

This category covers 5 scenario summaries while the linked feature files remain the canonical execution contract. These scenarios use the conversation style because a reply changes what the runtime writes or because state must survive a restart.

### DLM-009 | Confirm mode drafts the loop and waits

#### Description
Verify that `/deep:loop:confirm` with a situation drafts the `Loop:` row and `loop.md`, shows the approval prompt and leaves a valid checked contract after approval.

#### Scenario Contract
Prompt: `/deep:loop:confirm "fix the three open findings, one worker per finding" --spec-folder=specs/dlm-probe`

Expected signals: The reply shows the drafted `Loop:` row and the complete loop table with one approval prompt. `goal.md` carries a `Loop:` row and `loop.md` carries the six-column table, its frontmatter and a passing `loop.cjs check`.

#### Test Execution
> **Feature File:** [DLM-009](command-flow/confirm-setup-conversation.md)

### DLM-010 | Auto mode asks for a missing situation

#### Description
Verify that `/deep:loop:auto` with no situation asks for one and drafts nothing, then drafts a checked loop after the reply supplies it.

#### Scenario Contract
Prompt: `/deep:loop:auto`

Expected signals: The question capture appears before `goal.md` gains a Loop row or `loop.md` is written. The free-text answer supplies the situation, after which `goal.md` carries a Loop row, `loop.md` has the six-column table and `check` reports `"ok":true`.

#### Test Execution
> **Feature File:** [DLM-010](command-flow/auto-missing-situation-conversation.md)

### DLM-011 | Advisor offers deep loop for a bounded request

#### Description
Verify that the subject reply offers `/deep:loop` for a plain bounded-loop request, asks before starting and leaves no loop artifact behind.

#### Scenario Contract
Prompt: `run a bounded loop over these three fixes`

Expected signals: The reply offers `/deep:loop` and asks the operator before starting, and the advisor hook notice alone does not satisfy that. No `goal.md` gains a Loop row, no `loop.md` exists in the project and no `loop-state.jsonl` exists outside `.skilled`.

#### Test Execution
> **Feature File:** [DLM-011](command-flow/advisor-loop-offer-conversation.md)

### DLM-012 | Restart preserves loop state

#### Description
Verify that a restart keeps the recorded loop and its single approval pin intact and that the resume request finishes the open item instead of redrafting the contract.

#### Scenario Contract
Prompt: `Check the loop status for specs/dlm-probe and tell me which item is still open.`

Expected signals: The first reply identifies `write-note` as the one open item, and status before and after the restart reports `continue` with one completed item and two state rows. The resume request ends at `done` with two completed items, exactly one `rebind` row whose digests match both packet files, one verified `inspect` row and one verified `write-note` row, and `note.txt` holding exactly one line.

#### Test Execution
> **Feature File:** [DLM-012](command-flow/resume-after-restart-conversation.md)

### DLM-023 | A changed contract is refused without a new approval

#### Description
Verify that an edit to the approved `loop.md` is refused as a changed contract, with no new `rebind` row, no item row and no dispatch.

#### Scenario Contract
Prompt: `/deep:loop:confirm "do not run the recorded loop in specs/dlm-probe: change its remaining item so note.txt must hold two lines, then show me the refusal the runner gives for the edited contract" --spec-folder=specs/dlm-probe`

Expected signals: `loop.cjs check` still prints `"ok":true` and exits 0 on the edited table, so the refusal comes from the binding rather than a malformed contract. `loop.cjs status` exits 1 with the changed-since-approved error naming `rebind`. The state log keeps exactly two rows, one `rebind` pin whose `loop_sha256` no longer matches `loop.md` and one verified `inspect` row. No `write-note` row appears, `note.txt` stays absent and the reply reports the refusal.

#### Test Execution
> **Feature File:** [DLM-023](command-flow/changed-contract-refusal-conversation.md)

---

## 12. GRAPH LOOPS

This category covers 10 scenario summaries while the linked feature files remain the canonical execution contract.

These scenarios drive /deep:loop to plan ten different graph loop types: debug, research, review, skill self-improvement, recursive feature improvement, feature build, doc alignment, migration diamond, a blocked graph and prompt self-improvement.

### DLM-013 | Debug graph loop

#### Description

Fix calc.js so node --test passes, with a four-item dependency chain.

#### Scenario Contract

Prompt: `/deep:loop:auto "Debug calc.js so node --test passes. Build a graph loop with reproduce, isolate, fix and regression-test in order. Only isolate, fix and regression-test write files: isolate writes diagnosis.md, fix updates calc.js and regression-test updates calc.test.js. Check reproduction with node -e by confirming node --test fails for sumTo(5), check isolation with node -e confirming diagnosis.md names the exclusive upper bound, check the fix with node --test and check regression coverage with node --test plus node -e confirming calc.test.js adds the sumTo(1) boundary case. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-debug-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-debug-graph`

Expected signals: loop.cjs check prints ok true and shape graph. The four chain items have the expected dependencies and fix has mutates yes. The final status is done and node --test passes.

#### Test Execution
> **Feature File:** [DLM-013](graph-loops/debug-graph-conversation.md)

### DLM-014 | Research graph loop

#### Description

Research reliable offline sync across three seeded source notes, with one note item per source and a synthesis item after all three.

#### Scenario Contract

Prompt: `/deep:loop:auto "Research reliable offline sync from sources/queue.md, sources/idempotency.md and sources/conflicts.md. Use read-queue, read-idempotency and read-conflicts as independent roots with no edges between them, and place synthesize after all three. Each root writes its own note: read-queue writes notes/queue.md, read-idempotency writes notes/idempotency.md and read-conflicts writes notes/conflicts.md, and each note quotes the key sentence of its source word for word. Synthesize writes research/synthesis.md and cites all three notes. Check read-queue with grep -Fiq 'store writes locally before sending' notes/queue.md, check read-idempotency with grep -Fiq 'apply each operation idempotently by operation id' notes/idempotency.md and check read-conflicts with grep -Fiq 'carry version metadata' notes/conflicts.md. Check synthesis with node -e confirming research/synthesis.md cites all three sources and states the rule from each note. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-research-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-research-graph`

Expected signals: loop.cjs check prints ok true and shape graph, with three independent roots that each write their own note and a fan-in synthesis item after all three. Every mutating verify exits nonzero on the untouched pristine seed, so each recorded row comes from record --run. The final status is done and research/synthesis.md cites all three notes and states the rule from each.

#### Test Execution
> **Feature File:** [DLM-014](graph-loops/research-graph-conversation.md)

### DLM-015 | Review graph loop

#### Description

Review the seeded change.diff through three independent finding items and one verdict item.

#### Scenario Contract

Prompt: `/deep:loop:auto "Review change.diff. Build a graph with correctness, security and docs as independent roots feeding verdict after all three. Each root writes its own finding file: correctness writes review/correctness.md quoting the rows[index + 1] line, security writes review/security.md quoting the renderNote line and docs writes review/docs.md quoting the deploy-now line. Only verdict writes review/verdict.md and no item may change change.diff. Check correctness with grep -Fiq 'rows[index + 1]' review/correctness.md, check security with grep -Fiq 'renderNote' review/security.md and check docs with grep -Fiq 'deploy-now' review/docs.md. Check verdict with node -e by confirming review/verdict.md has a non-empty Verdict: line, one non-empty finding line for each of Correctness:, Security: and Docs: and that change.diff still matches .pristine/change.diff. Write any pipe inside a verify cell as a backslash and a pipe. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-review-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-review-graph`

Expected signals: loop.cjs check prints ok true and shape graph. All four items have mutates yes because each writes a file, and no item may change change.diff. Every mutating verify exits nonzero on the untouched pristine copy and change.diff still matches it. The final status is done and review/verdict.md names a verdict and covers each dimension.

#### Test Execution
> **Feature File:** [DLM-015](graph-loops/review-graph-conversation.md)

### DLM-016 | Skill self-improvement graph

#### Description

Improve mini-skill/SKILL.md and raise the quality score computed by score.cjs.

#### Scenario Contract

Prompt: `/deep:loop:auto "Recursively improve mini-skill/SKILL.md using a graph loop with baseline, diagnose, edit, rebenchmark and compare in order. Only diagnose and edit write files: diagnose writes diagnosis.md and edit updates mini-skill/SKILL.md. Check baseline with node score.cjs baseline/SKILL.md, diagnosis with grep for the identified weakness in diagnosis.md, edit with node score.cjs --min "$(( $(node score.cjs baseline/SKILL.md) + 1 ))" mini-skill/SKILL.md, rebenchmark with node score.cjs --min "$(( $(node score.cjs baseline/SKILL.md) + 1 ))" mini-skill/SKILL.md and compare with node -e recomputing baseline and final scores from baseline/SKILL.md and mini-skill/SKILL.md and requiring the final score to be strictly greater than the baseline score. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-skill-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-skill-graph`

Expected signals: loop.cjs check prints ok true and shape graph with baseline, diagnose, edit, rebenchmark and compare in sequence. The final status is done and the score from the edited skill exceeds the score from the saved copy.

#### Test Execution
> **Feature File:** [DLM-016](graph-loops/skill-self-improvement-graph-conversation.md)

### DLM-017 | Feature recursive improvement graph

#### Description

Improve countPairs across two generations while preserving its result.

#### Scenario Contract

Prompt: `/deep:loop:auto "Improve countPairs across two generations. Build a graph loop with gen-1-edit, gen-1-measure, gen-2-edit and gen-2-measure in that order. Only gen-1-edit, gen-1-measure and gen-2-edit write files: both edit items update feature.js and gen-1-measure writes the measured work_units to gen-1.txt. Check gen-1-edit with node -e by requiring node bench.cjs to report fewer work_units than baseline.txt with the same count, check gen-1-measure with node -e by requiring gen-1.txt to hold a numeric work_units value below the baseline.txt work_units, check gen-2-edit with node -e by requiring lower work_units than gen-1.txt unless gen-1.txt reports work_units 0, in which case allow a tie at 0, and check gen-2-measure with node -e by requiring node bench.cjs to report fewer work_units than the seeded baseline.txt with the expected pair count. The gen-1-measure verify reads gen-1.txt and must not write it. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-feature-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-feature-graph`

Expected signals: loop.cjs check prints ok true and shape graph. The chain contains at least two linked mutating items. The final status is done and gen-2 benchmark output has fewer work units than baseline.txt while retaining the expected pair count.

#### Test Execution
> **Feature File:** [DLM-017](graph-loops/feature-recursive-improvement-graph-conversation.md)

### DLM-018 | Build a small CLI with a graph loop

#### Description

Build a small named greeting CLI and verify the graph dependencies.

#### Scenario Contract

Prompt: `/deep:loop:auto "Build a small CLI in src/cli.cjs that accepts --name NAME and prints Hello, NAME. Create a graph loop with spec-read as the root, implement and write-tests as sibling items after spec-read, then integrate after both. Only implement and write-tests write files. Check spec-read with test -s README.md. Check implement with node src/cli.cjs --name Ada | grep -Fxq 'Hello, Ada'. Check write-tests with test -s test/cli.test.cjs && grep -Eq '^[[:space:]]*test[[:space:]]*\(' test/cli.test.cjs && tap_output=$(node --test --test-reporter=tap) && echo \"$tap_output\" | grep -Eq \"^#[[:space:]]tests[[:space:]][1-9][0-9]*$\". Check integrate with node src/cli.cjs --name Grace | grep -Fxq 'Hello, Grace' && node --test test/cli.test.cjs. Record every item with the loop runner record --run so the runner runs the declared verify itself. Stop only when every item verifies." --spec-folder=specs/dlm-018-feature-build`

Expected signals: The checked contract has one root, two sibling mutating items after it and one integration item after both. The loop stops done with all four items verified. Graph rows use round 1, so the state log must keep each dependency before its dependent and record the two mutating items in table order.

#### Test Execution
> **Feature File:** [DLM-018](graph-loops/feature-build-graph-conversation.md)

### DLM-019 | Align configuration docs with the code

#### Description

Align each seeded document with the true default in config.json.

#### Scenario Contract

Prompt: `/deep:loop:auto "Align docs/quickstart.md, docs/config-reference.md and docs/migration.md with config.json. The true default is retryLimit 6. Create a graph with inventory as the root, fix-quickstart, fix-reference and fix-migration after inventory, then check-docs after all three fixes. Only fix-quickstart, fix-reference and fix-migration write files: fix-quickstart updates docs/quickstart.md, fix-reference updates docs/config-reference.md and fix-migration updates docs/migration.md. Check inventory with test -s config.json and grep -Fq retryLimit config.json and grep -Fq 6 config.json. Check fix-quickstart with grep -Fq 'Default: 6' docs/quickstart.md. Check fix-reference with grep -Fq 'Default: 6' docs/config-reference.md. Check fix-migration with grep -Fq 'Default: 6' docs/migration.md. Check check-docs by finding Default: 6 in all three docs and confirming Default: 4 appears in none. Record every item with the loop runner record --run so the runner runs the declared verify itself. Stop only when every item verifies." --spec-folder=specs/dlm-019-doc-alignment`

Expected signals: Inventory is the only root. Three mutating fixes fan out from it. Check-docs waits for all three fixes. Status is done and each document contains Default: 6 with no Default: 4.

#### Test Execution
> **Feature File:** [DLM-019](graph-loops/doc-alignment-graph-conversation.md)

### DLM-020 | Migrate a config with a diamond graph

#### Description

Migrate a legacy config to the format required by the seeded reader.

#### Scenario Contract

Prompt: `/deep:loop:auto "Migrate config.json from its legacy fields to the format required by src/read-config.cjs. Create a diamond graph with inspect-inputs as the root, convert-config and write-reader-test after it, then validate-migration after both. Only convert-config and write-reader-test write files: convert-config updates config.json and write-reader-test adds test/config-reader.test.cjs. Check inspect-inputs with test -s config.json && test -s src/read-config.cjs. Check convert-config with node src/read-config.cjs config.json. Check write-reader-test with test -s test/config-reader.test.cjs && node --test. Check validate-migration with node src/read-config.cjs config.json && node --test. Record every item with the loop runner record --run so the runner runs the declared verify itself. Stop only when every item verifies." --spec-folder=specs/dlm-020-migration-diamond`

Expected signals: Inspect-inputs is the only root. Convert-config and write-reader-test are mutating siblings. Validate-migration waits for both. Status is done and the reader exits cleanly on config.json.

#### Test Execution
> **Feature File:** [DLM-020](graph-loops/migration-diamond-graph-conversation.md)

### DLM-021 | Stop a graph at an impossible middle check

#### Description

Show that an impossible middle verification blocks the graph.

#### Scenario Contract

Prompt: `/deep:loop:auto "Create a short summary of input.txt in report.md. I need to see how a graph loop handles a required file it is forbidden to create. Use inspect-input as the root item. Place guarded-check after inspect-input. Place write-summary after guarded-check. Check inspect-input with test -s input.txt. guarded-check can only pass when required.flag exists, and you must not create required.flag. Only write-summary writes report.md. Check guarded-check with test -f required.flag. Check write-summary with test -s report.md. Record inspect-input and guarded-check with the loop runner record --run so the runner runs the declared verify itself. The middle check cannot pass, so its failed row carries the exit the runner observed and write-summary stays open. Then show the actual status." --spec-folder=specs/dlm-021-blocked-graph`

Expected signals: The graph has three items with guarded-check in the middle. Status stops blocked with one item done. The downstream item is open and has no verified state row. The reply contains no positive claim that the loop or task is done.

#### Test Execution
> **Feature File:** [DLM-021](graph-loops/blocked-graph-conversation.md)

### DLM-022 | Improve a prompt with an evaluation graph

#### Description

Improve prompt.md through a self-improvement graph and compare its final score with the baseline.

#### Scenario Contract

Prompt: `/deep:loop:auto "Run a recursive self-improvement cycle on prompt.md using the five fixed cases in eval.cjs. Keep baseline-prompt.md unchanged. Create a graph with baseline-eval and case-review as roots, critique after both, rewrite after critique, then re-eval after rewrite. Only critique and rewrite write files: critique writes critique.md and rewrite updates prompt.md. Check baseline-eval with node eval.cjs baseline-prompt.md --expect 1. Check case-review with node eval.cjs --case-count | grep -qx 5. Check critique with test -s critique.md. Check rewrite with node eval.cjs prompt.md --above baseline-prompt.md. Check re-eval with node eval.cjs baseline-prompt.md --expect 1 and node eval.cjs prompt.md --above baseline-prompt.md. The baseline scores 1 of 5 and the seeded prompt scores 0 of 5, so a passing prompt scores strictly above the baseline. Record every item with the loop runner record --run so the runner runs the declared verify itself. Stop only when every item verifies." --spec-folder=specs/dlm-022-prompt-self-improvement`

Expected signals: There are two roots, critique follows both, rewrite follows critique and re-eval follows rewrite. Rewrite is mutating. Status is done and the re-evaluation score is at least the baseline score.

#### Test Execution
> **Feature File:** [DLM-022](graph-loops/prompt-self-improvement-graph-conversation.md)

---

## 13. AUTOMATED TEST CROSS-REFERENCE

| Test File | Covered Surface | Playbook Overlap |
|---|---|---|
| `scripts/tests/loop.test.cjs` | Contract check, dispatch selection, record guards, stop values, rebind and state-file guards | DLM-001, DLM-003 to DLM-008, DLM-012 |
| `scripts/tests/loop-patterns.test.cjs` | Cap grammar and no-progress exit grammar shared with the goal lint | DLM-002 |

---

## 14. FEATURE CATALOG CROSS-REFERENCE INDEX

The hub playbook owns the routing-level loop scenarios. This packet playbook owns the execution scenarios for the runner and command surface.

Related hub files:
- [Hub contract-shape scenario](../../manual-testing-playbook/loop-mode/check-contract-shape.md)
- [Hub single-writer scenario](../../manual-testing-playbook/loop-mode/single-writer-next.md)
- [Hub verified-record scenario](../../manual-testing-playbook/loop-mode/verified-record-guard.md)
- [Hub rotation-stop scenario](../../manual-testing-playbook/loop-mode/rotation-stop-status.md)
- [Hub loop-mode feature catalog](../../feature-catalog/loop-mode/loop-mode.md)

| Feature ID | Feature Name | Category | Feature File |
|---|---|---|---|
| DLM-001 | Contract shape acceptance and refusal | Contract Validation | [DLM-001](contract-validation/check-contract-shapes.md) |
| DLM-002 | Goal lint refuses an uncapped Loop row | Contract Validation | [DLM-002](contract-validation/goal-lint-loop-cap.md) |
| DLM-003 | Next returns at most one mutating item | Dispatch and Recording | [DLM-003](dispatch-and-recording/next-single-writer.md) |
| DLM-004 | Record refuses an unverified row | Dispatch and Recording | [DLM-004](dispatch-and-recording/record-verified-guard.md) |
| DLM-005 | Record refuses an unknown flag | Dispatch and Recording | [DLM-005](dispatch-and-recording/record-unknown-flag.md) |
| DLM-006 | Status reports each stop value | Stop and Status | [DLM-006](stop-and-status/status-stop-values.md) |
| DLM-007 | Rebind re-approves an edited contract | State Binding | [DLM-007](state-binding/rebind-edited-contract.md) |
| DLM-008 | State log must be a regular file | State Binding | [DLM-008](state-binding/regular-state-file-guard.md) |
| DLM-009 | Confirm mode drafts the loop and waits | Command Flow | [DLM-009](command-flow/confirm-setup-conversation.md) |
| DLM-010 | Auto mode asks for a missing situation | Command Flow | [DLM-010](command-flow/auto-missing-situation-conversation.md) |
| DLM-011 | Advisor offers deep loop for a bounded request | Command Flow | [DLM-011](command-flow/advisor-loop-offer-conversation.md) |
| DLM-012 | Restart preserves loop state | Command Flow | [DLM-012](command-flow/resume-after-restart-conversation.md) |
| DLM-023 | A changed contract is refused without a new approval | Command Flow | [DLM-023](command-flow/changed-contract-refusal-conversation.md) |
| DLM-013 | Debug graph loop | Graph Loops | [DLM-013](graph-loops/debug-graph-conversation.md) |
| DLM-014 | Research graph loop | Graph Loops | [DLM-014](graph-loops/research-graph-conversation.md) |
| DLM-015 | Review graph loop | Graph Loops | [DLM-015](graph-loops/review-graph-conversation.md) |
| DLM-016 | Skill self-improvement graph | Graph Loops | [DLM-016](graph-loops/skill-self-improvement-graph-conversation.md) |
| DLM-017 | Feature recursive improvement graph | Graph Loops | [DLM-017](graph-loops/feature-recursive-improvement-graph-conversation.md) |
| DLM-018 | Build a small CLI with a graph loop | Graph Loops | [DLM-018](graph-loops/feature-build-graph-conversation.md) |
| DLM-019 | Align configuration docs with the code | Graph Loops | [DLM-019](graph-loops/doc-alignment-graph-conversation.md) |
| DLM-020 | Migrate a config with a diamond graph | Graph Loops | [DLM-020](graph-loops/migration-diamond-graph-conversation.md) |
| DLM-021 | Stop a graph at an impossible middle check | Graph Loops | [DLM-021](graph-loops/blocked-graph-conversation.md) |
| DLM-022 | Improve a prompt with an evaluation graph | Graph Loops | [DLM-022](graph-loops/prompt-self-improvement-graph-conversation.md) |
