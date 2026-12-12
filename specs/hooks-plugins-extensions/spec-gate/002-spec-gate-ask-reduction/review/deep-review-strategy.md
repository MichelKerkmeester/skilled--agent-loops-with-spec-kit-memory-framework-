---
title: Deep Review Strategy
description: Review strategy for specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction, commit 297c26caba5.
---

# Deep Review Strategy

## 2. TOPIC
Review of spec folder `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction`: the merged change 297c26caba5 (spec-gate ask reduction). Focus: spec-gate-core.mjs worktree binding, single-packet detection, edit sizing and trivial skip; the eight enforce adapters toolInput pass-through and bound-notice delivery (DSH tools/post-execute, OpenCode tool.execute.after, Pi sendMessage); AGENTS.md and system-spec-kit SKILL.md Gate 3 text; all against spec.md REQ-001..REQ-008.

---

<!-- ANCHOR:review-dimensions -->
## 3. REVIEW DIMENSIONS (remaining)
[All dimensions complete]

<!-- /ANCHOR:review-dimensions -->
## 4. NON-GOALS
- Re-reporting the eight Known Limitations in implementation-summary.md without new evidence.
- The Gate 3 classifier vocabulary (gate-3-classifier.ts), the operator private CLAUDE.md, and enforce-mode defaults (spec.md Out of Scope).
- Modifying any reviewed file: the target is READ-ONLY.

---

## 5. STOP CONDITIONS
- stopPolicy max-iterations: run exactly 3 iterations; convergence is telemetry only.

---

<!-- ANCHOR:completed-dimensions -->
## 6. COMPLETED DIMENSIONS
- [x] correctness
- [x] security
- [x] traceability
- [x] maintainability

<!-- /ANCHOR:completed-dimensions -->
<!-- ANCHOR:running-findings -->
## 7. RUNNING FINDINGS
- P0 (Blockers): 0
- P1 (Required): 1
- P2 (Suggestions): 7
- Resolved: 0

<!-- /ANCHOR:running-findings -->
## 8. WHAT WORKED
- Iteration 1: probing the exported `measureEditLines` directly with crafted tool inputs confirmed sizing gaps without touching gate state.
- Iteration 2: a scratch git repo under /private/tmp plus in-memory evaluateMutation calls proved detection binds in a primary checkout under enforce (F-003). Staging was needed because the global gitignore hides untracked /specs.
- Iteration 3: replaying the playbook's Claude hook commands in a /tmp fixture, plus one small-Edit variant, showed the playbook contract no longer matches enforce mode (F-007); measuring the Gate 3 section with git show at the parent and the commit settled SC-002 (F-008).

---

## 9. WHAT FAILED
- Iteration 1: DSH/OpenCode after-hook semantics on failed calls could not be verified from repo code; deferred.
- Iteration 2: the first detection probe used an unstaged packet and silently showed no binding; the cause was ~/.gitignore_global hiding /specs, not the code.
- Iteration 3: zsh has no PIPESTATUS, so suite exit codes were not captured; the TAP fail 0 lines stand as evidence.

---

<!-- ANCHOR:exhausted-approaches -->
## 10. EXHAUSTED APPROACHES (do not retry)
### AC rows citing tests that do not exist: every named test was found by exact grep. -- RULED OUT (iteration 3, 1 attempt)
- What was tried: AC rows citing tests that do not exist: every named test was found by exact grep.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Argument injection through branch or path names in detection's git calls: no shell and fixed arguments. -- RULED OUT (iteration 2, 1 attempt)
- What was tried: Argument injection through branch or path names in detection's git calls: no shell and fixed arguments.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Binding escape through a symlinked `spec.md` marker or packet folder: both real paths are checked against the spec root. -- RULED OUT (iteration 2, 1 attempt)
- What was tried: Binding escape through a symlinked `spec.md` marker or packet folder: both real paths are checked against the spec root.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Delivery marker written on trivial skip: ruled out, the trivial branch returns allow with no `observe` (runEnforceGate only arms observe for advise). -- RULED OUT (iteration 1, 1 attempt)
- What was tried: Delivery marker written on trivial skip: ruled out, the trivial branch returns allow with no `observe` (runEnforceGate only arms observe for advise).
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Log-line injection through `filePath` or `sessionID` in the trivial-skip log line: sanitized per field. -- RULED OUT (iteration 2, 1 attempt)
- What was tried: Log-line injection through `filePath` or `sessionID` in the trivial-skip log line: sanitized per field.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Packet run notes and review-round records in tasks.md T014 and implementation-summary.md: history, not requirements, so not reviewed for staleness. -- RULED OUT (iteration 3, 1 attempt)
- What was tried: Packet run notes and review-round records in tasks.md T014 and implementation-summary.md: history, not requirements, so not reviewed for staleness.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

### Trivial skip leaking across a re-opened gate: ruled out, classifyIntent only rewrites state on a fresh open from a non-open status. -- RULED OUT (iteration 1, 1 attempt)
- What was tried: Trivial skip leaking across a re-opened gate: ruled out, classifyIntent only rewrites state on a fresh open from a non-open status.
- Why ruled out: One pass of evidence did not support this direction.
- Reopen when: a later iteration carries evidence that contradicts that pass.

<!-- /ANCHOR:exhausted-approaches -->
## 10A. SATURATED / SWEPT DIMENSIONS AND EXPANSION FRONTIER
- Completed pivots: 0
- Failed pivots: 0
- Audited overrides: 0
- Swept: none yet
- Pivot lineage: none yet
- Remaining frontier: none recorded

## 11. RULED OUT DIRECTIONS
- Iteration 1: trivial skip recording a delivery marker (runEnforceGate arms observe only for advise).
- Iteration 1: trivial counters leaking across a re-opened gate (classifyIntent rewrites state only on a fresh open).
- Iteration 2: git argument injection in detection (execFileSync, fixed arrays, no shell).
- Iteration 2: warning-log line injection via filePath/sessionID (sanitizeLogField per field).
- Iteration 2: binding escape through a symlinked spec.md or packet folder (real-path containment of both).
- Iteration 2: spec/REQ ids in added code comments (clean).
- Iteration 3: AC rows citing nonexistent tests (every named test found).
- Iteration 3: playbook expected test counts (stale before this commit; pre-existing).

---

<!-- ANCHOR:next-focus -->
## 12. NEXT FOCUS
- Dimension: none remaining (all four covered; this was the final iteration).
- Focus area: synthesis; carry F-001 (P1) and the P2 set into the report.
- Reason: max iterations reached.
- Rotation status: correctness, security, maintainability, traceability done.
- Required evidence: synthesis should recheck F-001 against current code before the verdict.

<!-- /ANCHOR:next-focus -->
## 13. KNOWN CONTEXT
Prior context (implementation-summary.md Known Limitations, already recorded, report only with new evidence):
1. Operator private ~/.claude/CLAUDE.md updated by hand.
2. Runtimes without a live hook rely on the AGENTS.md fallback line.
3. Typed answers still go through the shared validator symlink handling; real-path containment added only on binding and detection paths.
4. Pi has no fast service tier.
5. Detection does not fire where the classify hook relays a deferral (DSH, OpenCode, Vibe, Pi without dialog).
6. Slow git can hold one write about 2 s (worktree check 1,000 ms + detection 1,500 ms).
7. Full runtime npm test fails outside spec-gate (load-dependent timeouts, hook-registration count).
8. Core assumes POSIX path separators.

resource-map.md not present; skipping coverage gate.

### Bounded Context Snapshot
- Target pointers: git show 297c26caba5; spec-gate-core.mjs; eight adapters; AGENTS.md Gate 3; SKILL.md ALWAYS 4 / NEVER 7.
- Behavior claims: spec.md REQ-001..REQ-008, NFR-P01, NFR-S01, NFR-R01; acceptance-criteria.md rows.
- Review risks and gaps: SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES is documented only in the spec-gate README (not in environment-variables.md or ENV-REFERENCE.md), per the scope sweep.

---

## 14. CROSS-REFERENCE STATUS
<!-- MACHINE-OWNED: START -->
| Protocol | Level | Status | Iteration | Notes |
|----------|-------|--------|-----------|-------|
| `spec_code` | core | partial | 2 | REQ-004 limit not held (F-001, F-002); NFR-S01/NFR-R01 hold; detection scope vs ADR-002 (F-003) |
| `checklist_evidence` | core | partial | 1 | AC-001 verified; REQ-004 AC Met claim misses replace-all |
| `skill_agent` | overlay | notApplicable | - | |
| `agent_cross_runtime` | overlay | pass | 2 | eight adapters pass toolInput; bound notice delivered on DSH/OpenCode/Pi |
| `feature_catalog_code` | overlay | notApplicable | - | |
| `playbook_capability` | overlay | pending | - | spec-mutation-gate-enforce playbook |
<!-- MACHINE-OWNED: END -->

---

## 15. FILES UNDER REVIEW
<!-- MACHINE-OWNED: START -->
| File | Dimensions Reviewed | Last Iteration | Findings | Status |
|------|-------------------|----------------|----------|--------|
| AGENTS.md | - | - | - | pending |
| .skilled/skills/system-spec-kit/SKILL.md | - | - | - | pending |
| .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs | correctness, security, maintainability | 2 | F-001, F-002, F-003, F-004 | reviewed |
| .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md | security | 2 | F-003, F-004 | reviewed |
| .skilled/skills/system-spec-kit/runtime/hooks/claude/spec-gate-enforce.mjs | - | - | - | pending |
| .skilled/skills/system-spec-kit/runtime/hooks/codex/spec-gate-enforce.mjs | - | - | - | pending |
| .skilled/skills/system-spec-kit/runtime/hooks/cursor/spec-gate-enforce.mjs | - | - | - | pending |
| .skilled/skills/system-spec-kit/runtime/hooks/devin/spec-gate-enforce.mjs | - | - | - | pending |
| .skilled/skills/system-spec-kit/runtime/hooks/dsh/spec-gate-enforce.mjs | - | - | - | pending |
| .skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-enforce.ts | - | - | - | pending |
| .opencode/plugins/system-spec-gate.js | - | - | - | pending |
| .vibe/plugins/repo-guards/spec-gate.mjs | - | - | - | pending |
| .skilled/commands/doctor/assets/agents-md-manifest.json | - | - | - | pending |
| .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs | - | - | - | pending |
| .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-codex.test.mjs | - | - | - | pending |
| .skilled/skills/system-spec-kit/runtime/tests/spec-gate-pi-extension.vitest.ts | - | - | - | pending |
| .opencode/plugins/tests/system-spec-gate.test.cjs | - | - | - | pending |
| .vibe/plugins/repo-guards/tests/spec-gate.test.mjs | - | - | - | pending |
| .skilled/hooks/spec-gate/tests/dsh-spec-gate.test.mjs | - | - | - | pending |
| specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/spec.md | - | - | - | pending |
| specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/plan.md | - | - | - | pending |
| specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/tasks.md | - | - | - | pending |
| specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/acceptance-criteria.md | - | - | - | pending |
| specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/implementation-summary.md | - | - | - | pending |
| specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/decision-record.md | - | - | - | pending |
| .skilled/skills/system-spec-kit/references/config/environment-variables.md | maintainability | 2 | F-006 | reviewed |
| .skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md | maintainability | 2 | F-006 | reviewed |
| .skilled/skills/system-spec-kit/runtime/hooks/README.md | - | - | - | pending |
| .skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/spec-mutation-gate-enforce.md | - | - | - | pending |
<!-- MACHINE-OWNED: END -->

---

## 16. REVIEW BOUNDARIES
<!-- MACHINE-OWNED: START -->
- Max iterations: 3
- Convergence threshold: 0.10
- Stop policy: max-iterations
- Rolling STOP threshold: 0.08
- No-progress threshold: 0.05
- Coverage stabilization passes required: 1
- Session lineage: sessionId=2026-12-12T13:48:18.000Z, parentSessionId=null, generation=1, lineageMode=new
- Findings registry: `deep-review-findings-registry.json`
- Release-readiness states: in-progress | converged | release-blocking
- Per-iteration budget: 24 tool calls, 10 minutes
- Severity threshold: P2
- Review target type: spec-folder
- Cross-reference checks: core=spec_code,checklist_evidence, overlay=skill_agent,agent_cross_runtime,feature_catalog_code,playbook_capability
- Started: 2026-12-12T13:48:18.000Z
<!-- MACHINE-OWNED: END -->
