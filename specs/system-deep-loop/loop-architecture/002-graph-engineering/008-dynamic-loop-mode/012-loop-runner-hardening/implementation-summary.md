---
title: "Implementation Summary"
description: "The loop runner now observes its own verify run, the command flow gained a real resume path and the advisor says ask means offer and wait. WP1 to WP5 are delivered and green on their static gates. WP6 live evidence and the shared pristine test remain open."
trigger_phrases:
  - "loop runner hardening implementation summary"
importance_tier: "normal"
contextType: "general"
_memory:
  continuity:
    packet_pointer: "system-deep-loop/loop-architecture/002-graph-engineering/008-dynamic-loop-mode/012-loop-runner-hardening"
    last_updated_at: "2026-12-12T17:46:00Z"
    last_updated_by: "vibe-worker"
    recent_action: "Recorded WP1 to WP5 evidence and left WP6 open"
    next_safe_action: "Write the shared pristine test, then run the conversation scenarios three times on Vibe"
    blockers:
      - "No live Vibe run and no k/3 result for any conversation scenario"
      - "manual-testing-playbook-pristine.test.cjs does not exist"
    key_files:
      - "spec.md"
      - "plan.md"
      - "tasks.md"
      - "acceptance-criteria.md"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "scaffold-012-loop-runner-hardening"
      parent_session_id: null
    completion_pct: 70
    open_questions:
      - "Does WP6 run the 15 scenario files now in the playbook or the 14 named in REQ-007?"
      - "Who owns the shared untouched-seed test and the k/3 recorder support?"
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
| **Spec Folder** | 012-loop-runner-hardening |
| **Completed** | Not complete, WP6 and the shared pristine test are open (2026-12-12) |
| **Level** | 2 |
<!-- /ANCHOR:metadata -->

---

<!-- ANCHOR:what-built -->
## What Was Built

A verified loop row now means the runner watched the verify run. `loop.cjs record --run` executes the item's declared command, or the `new_cmd` of its latest `repaired` row, from the project root under a 120-second timeout and appends the exit it observed. A caller-supplied `--exit 0` can no longer produce a verified row.

### Phase 12: loop-runner-hardening

The runner also refuses writes at `done`, `capped` and `no_progress`, refuses a verified row for an item that is neither ready nor the latest failed or repaired item and refuses a mutating write while another writer is open. `status` sums findings for list and graph loops, and `fixed` now counts distinct resolved findings rather than scores or work units.

The command flow treats a situation that names unreadable resources as missing, resumes at `next` when `goal.md`, `loop.md` and `loop-state.jsonl` agree, pins the approved digest after approval or a passing check, separates Contract refused from Item failed and stops a failing `:auto` check after three attempts. The advisor brief says ask means offer the command and wait for selection, and the sentence now reaches the rendered brief as well as the producer output.

The conversation runner answers the Vibe release dialog with the current version, removes the playbook and the benchmark reports from every scratch copy and keeps `TMPDIR` inside the scratch project. Ten graph scenarios and five command-flow scenarios were moved onto `record --run`, each graph scenario gained a `pristine-*-seed` turn, and the twelve feature-catalog files were repointed at the live runner.

### Files Changed

| File | Action | Purpose |
|------|--------|---------|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Modified | Runs the declared verify, guards record writes and sums findings in status |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Modified | 13 new tests and 17 rewritten for the `--run` path |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Modified | Defines the run record, the guards, the pin and the finding counts |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md`, `README.md` | Modified | Describe the run, guard and verified cycle |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs` | Modified | Answers the release dialog, filters the scratch copy and owns `TMPDIR` |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs` | Modified | Covers the dialog, both exclusions and `TMPDIR` |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/fixtures/question-screens/vibe-release-dialog.txt` | Created | Captured release-dialog screen |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/references/conversation-scenarios.md` | Modified | Documents the dialog, grader removal and `TMPDIR` rule |
| `.skilled/commands/deep/loop.md` | Modified | Input gate, resume rule and `--run` flow |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Modified | Resume check, contract pin, attempt cap and run-based record step |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Modified | Contract Refused and Item Failed displays with recovery rows |
| `.skilled/skills/system-skilled-advisor/runtime/lib/skill-advisor-brief.ts` | Modified | Adds the ask policy line to the producer brief |
| `.skilled/skills/system-skilled-advisor/runtime/lib/render.ts` | Modified | Prints the same ask line on the rendered path |
| `.skilled/skills/system-skilled-advisor/runtime/tests/command-brief-golden.vitest.ts` | Modified | Asserts the ask line, one copy and the silent cases |
| `.skilled/skills/system-skilled-advisor/runtime/tests/render-child-session.vitest.ts` | Modified | Expects the ask line on the child-session render path |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/manual-testing-playbook.md` | Modified | Links DLM-023, raises the census to 23 and updates five scenario summaries |
| `manual-testing-playbook/command-flow/` | Modified | Five scenarios moved onto `record --run`, resume and the pin, plus new DLM-023 |
| `manual-testing-playbook/graph-loops/` | Modified | Ten scenarios moved onto `record --run` with a `pristine-*-seed` turn |
| `manual-testing-playbook/dispatch-and-recording/`, `stop-and-status/`, `state-binding/` | Modified | Guard, stop-value, writer and rebind evidence aligned with the runner |
| `feature-catalog/` | Modified | Twelve catalog files match the runner, the contract and the command flow |
| `specs/.../012-loop-runner-hardening/` | Modified | Tasks, acceptance criteria, decisions and this summary |
<!-- /ANCHOR:what-built -->

---

<!-- ANCHOR:how-delivered -->
## How It Was Delivered

Four parallel lanes built WP1 to WP4 and their work landed as `2ddebe2eff9` and `21b2ab26e79` on main. The runner, command and brief changes came from the VWP1 to VWP4 lanes. The playbook and catalog changes came from six WP5 lanes, VW51 to VW56, which replayed each scenario against a throwaway packet before reporting.

I ran the static gates myself on 2026-12-12 and read their output, so the numbers below are current rather than quoted from a lane. The lane reports remain the source for the replay detail and for the files those lanes owned.

`node --test` over the deep-loop scripts reports 93 tests, 93 passed and 0 failed. The conversation runner suite prints 31 PASS group checks plus its verdict. The advisor golden file passes 33 of 33. Contract drift prints `OK commands=2`, runtime mirrors print `PASS` for 274 mirrors across 10 trees, and the playbook validator prints `PASS` with `violations=0 warnings=0`. The parent decision record now carries Q004 and this packet's record carries Q001, each with its reason.

WP1 to WP5 are delivered at the level their own checks name. WP6 has not started, and two WP5 items are unwritten, so `completion_pct` is 70.
<!-- /ANCHOR:how-delivered -->

---

<!-- ANCHOR:decisions -->
## Key Decisions

| Decision | Why |
|----------|-----|
| Run the verify inside the runner and drop caller-supplied exits | A self-reported `--exit 0` cannot distinguish work that passed from work that was never run, and the runner is the only caller that sees the real process |
| Keep `repaired` as the recovery step to a passing run | A failed item must stay recordable after its fix, otherwise a blocked loop can never resume |
| Pin the approved contract with a `rebind` row | The runner exposes no separate pin subcommand, so a `rebind` row is the one existing write that records the approved digests |
| Print the ask line in `render.ts` with its own constant | Hooks deliver the brief through `render.ts`, so the producer sentence never reached the subject, and importing the constant would make the render-to-brief type import a runtime cycle |
| Remove the playbook and benchmark reports from the scratch copy | A subject that can read its own scenario can satisfy the check without doing the work |
| Run WP5 on Vibe while Luna's quota was exhausted | WP5 needed no Luna lane, and waiting for the 7:08 PM reset would have stalled the packet for no gain |
<!-- /ANCHOR:decisions -->

---

<!-- ANCHOR:verification -->
## Verification

| Check | Result |
|-------|--------|
| `node --test .skilled/skills/system-deep-loop/deep-loop/scripts/tests/*.test.cjs` | tests 93, pass 93, fail 0, skipped 0 |
| `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/tests/run-conversation-scenario.test.cjs` | exit 0, 31 group checks and the suite verdict all PASS |
| `npm --prefix .skilled/skills/system-skilled-advisor/runtime test -- tests/command-brief-golden.vitest.ts` | 1 file passed, 33 tests passed |
| `node .skilled/skills/system-deep-loop/runtime/scripts/check-contract-drift.cjs` | `[CONTRACT DRIFT] OK commands=2`, exit 0 |
| `node .skilled/skills/system-spec-kit/runtime/cli/runtime-mirrors/sync-runtime-mirrors.cjs --check` | `PASS: 274 mirrors across 10 trees are in sync` |
| `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/validate-playbook-package.cjs --package .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook` | `PASS package=system-deep-loop/deep-loop ... scenarios=23 ... violations=0 warnings=0` |
| `node --check` on `loop.cjs` and `run-conversation-scenario.cjs` | both exit 0 |
| Comment hygiene on both scripts | exit 0, no findings |
| `validate.sh .../012-loop-runner-hardening --strict` | `RESULT: PASSED`, Errors 0, Warnings 0 |
| `validate.sh .../008-dynamic-loop-mode --strict --recursive` | 13 packets, 13 `RESULT: PASSED` |
| `node --test .../manual-testing-playbook-pristine.test.cjs` | Not run, the file does not exist |
| Live Vibe runs, three per conversation scenario | Not run, no k/3 result exists |
<!-- /ANCHOR:verification -->

---

<!-- ANCHOR:limitations -->
## Known Limitations

1. **WP6 is not run.** No conversation scenario has a live Vibe result, so AC-007 and T040 stay open. The playbook holds 15 conversation files after DLM-023, not the 14 that REQ-007 and AC-007 name, so the operator should decide whether WP6 runs 14 or 15 before the evidence is recorded.
2. **The shared pristine test is missing.** Ten graph scenarios carry a `pristine-*-seed` turn and each lane replayed it green plus a broken case red, but `scripts/tests/manual-testing-playbook-pristine.test.cjs` was never written. T023 to T033 and AC-006 wait on it.
3. **The playbook root has no shared preflight or k/3 contract.** T016 asks for both. The root carries the untouched seed only inside two scenario descriptions, and `record-playbook-run.cjs` has no k/3 field, so a repeated-run report cannot be stored yet.
4. **The render path change is uncommitted.** `lib/render.ts`, `render-child-session.vitest.ts` and the one-line guard in `lib/skill-advisor-brief.ts` are in the worktree but not in `21b2ab26e79`.
5. **Two advisor test failures are pre-existing.** `hooks/settings-driven-invocation-parity.vitest.ts` expects 9 SessionStart hooks while `.claude/settings.json` has 10, and `hooks/vibe-prompt-advisor.vitest.ts` has two routing cases that fail in a worktree and pass in the primary checkout. The full advisor suite was not rerun to completion under parallel load. The VW56 lane covered the 20 files that import `render.js` or `skill-advisor-brief.js`, and they pass.
<!-- /ANCHOR:limitations -->
