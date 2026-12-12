# Iteration 003 - Traceability

## Dispatcher

- Iteration 3 of 3 (final), dimension `traceability`, session `2026-12-12T13:48:18.000Z`, generation 1, lineageMode `new`. JSONL held 2 iteration records, so 3 matches the dispatch.
- Review target (read-only): merged commit `297c26caba5` and the spec folder `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction`.
- Operator focus addressed: REQ-001..REQ-008, NFR-P01/S01/R01 and SC-001..SC-003 walked against code, tests and the AGENTS.md / SKILL.md Gate 3 text; every AC row and the tasks.md completion claims checked; the enforce playbook replayed against current behavior. F-001..F-006 are not re-reported.

## Files Reviewed

- `specs/.../spec.md` 105-178 (requirements, success criteria, NFRs, edge cases)
- `specs/.../acceptance-criteria.md` 54-91; `tasks.md` T001-T015 and CHK rows; `implementation-summary.md` 50-130
- `AGENTS.md` 45, 73-88 and the `297c26caba5` diff of that file (Gate 3 section at parent and at the commit)
- `.skilled/skills/system-spec-kit/SKILL.md` 51, 105, 204, 247, 252
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` 79, 170, 851, 932, 964
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` 51-59, 73-75, 150-152
- `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` test anchors 2755-3585
- `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/spec-mutation-gate-enforce.md` 1-196

## Findings - New

### P0 Findings

None.

### P1 Findings

None new. F-001 re-adjudicated below.

### P2 Findings

1. **The enforce playbook was not updated for the three new allow paths, so its deny contract no longer describes enforce mode** -- .skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/spec-mutation-gate-enforce.md:29 -- the Overview says enforce "denies a Write/Edit only when enforcement is enabled, the gate is open and unanswered, and the target is a real, non-exempt in-repo path", the Scenario Contract (line 39) expects `decision:"deny"` for a Write/Edit under those conditions, and the Pass line (41, 188) requires "enforce-ON denies exactly the non-exempt interactive case". Commit 297c26caba5 added three cases where that same input is not denied: the trivial skip (README.md:57), a detected packet that advises "even with enforcement on" (README.md:56) and a worktree binding (README.md:55). The playbook is not in the commit's file list (`git log` on the file shows no 297c26caba5 entry). Replay in `/tmp/dr-iter3-BcB6`: the playbook's own steps 4-6 still pass as written, because step 6 sends a Write with no content, which the core cannot size (step 6 printed `permissionDecision:"deny"`). The same scenario with the user-facing trigger the playbook names, an Edit of one line on `src/login.ts` under `SYSTEM_SPEC_GATE_ENFORCE=1`, printed empty stdout (allow) and logged `claude | pb-b | edit | src/login.ts | trivial-skip`. An operator who follows the contract rather than the literal command would record a FAIL against correct behavior, and nothing in the playbook exercises the new paths.
   Finding class: documentation_drift / playbook_capability gap (traceability).
   Scope proof: the playbook is in the declared review scope; the behavior that outdated it was added by 297c26caba5.
   Affected surface hints: spec-mutation-gate-enforce.md Overview (29), Scenario Contract (39, 41), Pass/Fail (188); the spec-gate README "Asking less" subsection as the source text.
   Case: enforce on, gate open, a one-line Edit to an existing non-exempt file; the playbook contract expects deny, the hook allows it as trivial-skip.
   Upgrade trigger: P1 if the playbook is used as a release gate for enforce mode, since its expected value would then misjudge a real run.

2. **SC-002 is not met: the AGENTS.md Gate 3 section grew, and no acceptance row traces the success criteria** -- specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/spec.md:142 -- SC-002 requires that "The AGENTS.md Gate 3 section is shorter than today's". Measured from `#### GATE 3` to `#### GATE 4` with `git show`: at `297c26caba5~1` 14 lines, 382 words, 2,570 bytes; at `297c26caba5` 17 lines, 434 words, 2,794 bytes. The commit kept every old bullet and added the Ask, Announce and No-live-hook lines (AGENTS.md:76-78). The second half of SC-002 holds: the section says "never run this gate yourself before tool calls" (AGENTS.md:74) and line 45 now defers Gate 3 to the hook. A grep for `SC-001`, `SC-002` or `SC-003` across the packet docs outside spec.md:141-143 returns nothing, so no AC row, task or verification line carries the success criteria, while acceptance-criteria.md:89 declares the packet closeable and the metadata says Complete.
   Finding class: spec_mismatch / unverified completion claim (traceability).
   Scope proof: SC-002 is an acceptance condition in the review target; AGENTS.md is in scope and the growth comes from 297c26caba5.
   Affected surface hints: spec.md SC-002 (amend or waive by ADR), acceptance-criteria.md (no AC for SC-001..SC-003), AGENTS.md Gate 3 section.
   Case: a reviewer closing the packet reads SC-002 and compares the Gate 3 section before and after the commit; it is 224 bytes longer.

## F-001 Re-adjudication

No counterevidence found. The playbook replay above shows a one-line Edit allowed as trivial-skip under `SYSTEM_SPEC_GATE_ENFORCE=1`, which confirms the trivial branch runs before the enforce deny on a real adapter path, the precondition F-001 relies on. AC-004's Met evidence (acceptance-criteria.md:59) lists four tests, none with `replace_all`/`replaceAll`. F-001 stays P1.

```json
{"type":"claim-adjudication","findingId":"F-001","claim":"A replace-all edit is sized as one occurrence, so an edit far above the 10-line limit passes the open gate as a trivial skip, including under enforce mode.","evidenceRefs":[".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1819","specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/spec.md:124","specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/acceptance-criteria.md:59"],"counterevidenceSought":"Replayed the Claude enforce adapter under SYSTEM_SPEC_GATE_ENFORCE=1 with a small Edit (allowed as trivial-skip, confirming the branch precedes deny); rechecked the AC-004 test list for replace-all coverage (none).","alternativeExplanation":"REQ-004 could be read as sizing the edit text; the README and REQ-004 say changed lines total, which contradicts that reading.","finalSeverity":"P1","confidence":0.9,"downgradeTrigger":"Downgrade to P2 if the spec owner accepts edit-text sizing as the REQ-004 contract."}
```

## Traceability Checks

| Protocol | Status | Evidence | Summary |
|---|---|---|---|
| spec_code | partial | AGENTS.md:73-88; SKILL.md:204, 252; spec-gate-core.mjs:79, 170, 851, 964; README.md:55-57, 150; spec-gate-core.test.mjs:2776, 2865, 3000, 3085, 3154, 3202, 3272, 3545 | REQ-001, REQ-002, REQ-003, REQ-006, REQ-007, REQ-008, NFR-S01, NFR-R01 trace to code and tests. REQ-005: core suite 139/139 and OpenCode suite 13/13 rerun from the final state. REQ-004 stays partial (F-001, F-002). SC-002 unmet (finding 2). |
| checklist_evidence | partial | acceptance-criteria.md:56-63, 89; tasks.md:45, 52, 61, 74 | Every AC row names evidence that exists (test names found at spec-gate-core.test.mjs:2755-3585; AGENTS.md text matches AC-001). AC-004's Met covers only the tested shapes and misses replace-all (F-001). The success criteria have no AC row, and SC-002 is false (finding 2). |
| playbook_capability | partial | spec-mutation-gate-enforce.md:29, 39, 41, 107 | Steps 4-6 still pass as written (advise with notice, silent repeat, deny); the contract text does not cover trivial skip, detection or worktree binding (finding 1). |

## Integration Evidence

- Hook path replayed by exact path: `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-classify.mjs` and `.skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs`, in fixture `/tmp/dr-iter3-BcB6` (left in place for the orchestrator to remove).
- Suites rerun: `node --experimental-test-module-mocks --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` (tests 139, pass 139, fail 0) and `node .opencode/plugins/tests/system-spec-gate.test.cjs` (pass 13, fail 0). The shell did not capture the process exit status (zsh has no PIPESTATUS); the TAP summary lines are the evidence.

## Edge Cases

- The playbook's expected counts (`# tests 11`, `tests 108`, lines 63 and 71) were already stale before this commit (12 and 110 tests at `297c26caba5~1`), so the drift is pre-existing and not filed; the commit widened it to 13 and 139.
- A Write with content to an existing one-line file was denied under enforce, not trivial-skipped. README.md:57 says "an edit", so a full-content Write falling outside the skip is consistent; recorded, not a finding.
- AC-005 cites 208 node tests across suites; this iteration reran two of the suites, not all of them, so the 208 figure is unconfirmed here, not contradicted.

## Confirmed-Clean Surfaces

- REQ-001: AGENTS.md:73-88 asks only on a notice or denied write, keeps the no-hook fallback (78) and names `gate-3-classifier.ts`, `classifyPrompt` and `AI_SESSION_CHILD=1` (79, 88).
- REQ-008: SKILL.md:204 (ALWAYS 4) and :252 (NEVER 7) defer to the hook.
- REQ-002/REQ-006: tests at spec-gate-core.test.mjs:2776, 2865, 3000, 3272; core `isLinkedWorktree` (851) and `readValidatedWorktreeBinding` (964).
- REQ-003: tests at 3085, 3154, 3202. REQ-007: env at spec-gate-core.mjs:79, test 3545, README.md:150.
- SC-003: covered by the test at spec-gate-core.test.mjs:2776.

## Ruled Out

- AC rows citing tests that do not exist: every named test was found by exact grep.
- Packet run notes and review-round records in tasks.md T014 and implementation-summary.md: history, not requirements, so not reviewed for staleness.

## Next Focus

- Dimension: none remaining (all four covered; this was the final iteration).
- Focus area: synthesis; carry F-001 (P1) and the P2 set into the report.
- Reason: max iterations reached.
- Rotation status: correctness, security, maintainability, traceability done.
- Required evidence: synthesis should recheck F-001 against current code before the verdict.

Review verdict: CONDITIONAL
