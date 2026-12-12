---
title: "Deep Review Report: spec-gate ask reduction"
description: "Three-iteration deep review of commit 297c26caba5 against spec.md REQ-001 to REQ-008. Verdict FAIL: one P1 trivial-skip bypass, seven P2 advisories and a failed coverage gate."
---

# Deep Review Report: spec-gate ask reduction

<!-- MACHINE-OWNED: START review-report -->

## 1. Executive Summary

- **Overall verdict:** FAIL
- **hasAdvisories:** false (the verdict is not PASS)
- **Counts the verdict used:** P0 = 0, P1 = 1, P2 = 7, search debt = 1, failed required gates = `coverage`
- **Why FAIL with no P0:** the terminal coverage gate failed with reason `traceability-incomplete`, because the core protocols `spec_code` and `checklist_evidence` ended `partial`. They are partial because of real findings: REQ-004 is not met for replace-all edits (F-001), and SC-002 is not met (F-008). Without the gate failure the verdict would be CONDITIONAL on F-001 alone.
- **Self-check outcomes:** F-001 was re-read at `spec-gate-core.mjs:1814-1820` and the trivial branch at `:2212-2237`. The Referee confirmed it at P1 and recorded a `claim_adjudication` row (`F-001 P1`). No finding was downgraded or called a false positive.
- **Stop reason:** `maxIterationsReached` (3 of 3, stop policy `max-iterations`).
- **Review scope:** commit `297c26caba5`: `spec-gate-core.mjs`, the eight enforce adapters, the AGENTS.md and system-spec-kit SKILL.md Gate 3 text, the five spec-gate test suites, the packet docs and four describing docs found by the scope sweep (29 files).
- **Operator review focus:** The merged change is commit 297c26caba5 on main (git show 297c26caba5). Review its code: spec-gate-core.mjs worktree binding, single-packet detection, edit sizing and trivial skip, the eight enforce adapters' toolInput pass-through and bound-notice delivery (DSH tools/post-execute, OpenCode tool.execute.after, Pi sendMessage), and the AGENTS.md and system-spec-kit SKILL.md Gate 3 text, against spec.md REQ-001 to REQ-008. Limitations already recorded in implementation-summary.md are known; report them only with new evidence.

What held up: worktree binding is guarded on read and write, with real-path containment. Detection binds only on exactly one candidate. Rebind works only after an auto-bind. All eight adapters pass the raw tool input. DSH, OpenCode and Pi deliver the bound notice. Git calls run without a shell and with fixed arguments. The warning log sanitizes fields, and the new paths fail open. REQ-001, REQ-002, REQ-003, REQ-006, REQ-007 and REQ-008 each trace to code and tests.

## 2. Planning Trigger

`/speckit:plan` is required. F-001 breaks the REQ-004 contract and lets an edit through enforce mode, and the coverage gate failed.

```json
{
  "Planning Packet": true,
  "triggered": true,
  "verdict": "FAIL",
  "hasAdvisories": false,
  "activeFindings": [
    {"id": "F-001", "severity": "P1", "findingClass": "spec_mismatch", "file": ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1819"},
    {"id": "F-002", "severity": "P2", "findingClass": "boundary_handling", "file": ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1870"},
    {"id": "F-003", "severity": "P2", "findingClass": "design_gap", "file": ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2270"},
    {"id": "F-004", "severity": "P2", "findingClass": "trust_boundary", "file": ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1797"},
    {"id": "F-005", "severity": "P2", "findingClass": "hygiene", "file": "specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/scratch/review-b-last.txt:1"},
    {"id": "F-006", "severity": "P2", "findingClass": "documentation_drift", "file": ".skilled/skills/system-spec-kit/references/config/environment-variables.md:137"},
    {"id": "F-007", "severity": "P2", "findingClass": "documentation_drift", "file": ".skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/spec-mutation-gate-enforce.md:29"},
    {"id": "F-008", "severity": "P2", "findingClass": "spec_mismatch", "file": "specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/spec.md:142"}
  ],
  "remediationWorkstreams": [
    "WS-1 edit sizing: count replace-all occurrences and fix patch header detection (F-001, F-002)",
    "WS-2 detection and enforce trust boundary: limit detection to linked worktrees or document the primary-checkout behavior, and decide whether self-written bindings may satisfy enforce (F-003, F-004)",
    "WS-3 docs and packet hygiene: env inventories, enforce playbook, SC-002 and acceptance rows, scratch paths (F-005, F-006, F-007, F-008)"
  ],
  "specSeed": [
    "REQ-004 sizing counts every occurrence of a replace-all edit",
    "Decide whether packet detection applies in the primary checkout",
    "Add acceptance rows for SC-001 to SC-003, and restate or meet SC-002"
  ],
  "planSeed": [
    "measureStringPair reads replace_all and replaceAll and multiplies by the occurrence count in the target file, or treats replace-all as not trivial",
    "measurePatchText recognizes headers by format, not by a leading --- or +++ on any line",
    "Add replace-all and dash-line patch cases to spec-gate-core.test.mjs"
  ],
  "findingClasses": ["spec_mismatch", "boundary_handling", "design_gap", "trust_boundary", "hygiene", "documentation_drift"],
  "affectedSurfacesSeed": [
    ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs",
    ".skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs",
    ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md",
    ".skilled/skills/system-spec-kit/references/config/environment-variables.md",
    ".skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md",
    ".skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/spec-mutation-gate-enforce.md",
    "AGENTS.md",
    "specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/acceptance-criteria.md"
  ],
  "fixCompletenessRequired": true
}
```

## 3. Active Finding Registry

### F-001 (P1, correctness): replace-all edits pass the trivial skip as a 2-line change
- **File:** `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1819`
- **Evidence:** `measureStringPair` (`:1814-1820`) sizes an edit from `old_string` and `new_string` alone. `replace_all` and `replaceAll` appear nowhere in the core or in the five spec-gate suites. The trivial branch (`:2212-2237`) runs before the enforce deny (`:2313`). A direct `measureEditLines` call returned `{"lines":2,"files":1,"newFile":false}` for both flag spellings.
- **Impact:** a one-line rename with `replace_all: true` across hundreds of occurrences is logged as a `trivial-skip` and allowed, even with `SYSTEM_SPEC_GATE_ENFORCE=1`. This breaks the REQ-004 cap (`spec.md:124`) that README line 57 and AGENTS.md line 77 also promise.
- **Fix:** count occurrences in the target file and multiply, or treat any replace-all edit as not trivial. Add a test for each spelling.
- **Disposition:** active, confirmed by the self-check. **scopeProof:** the core changed in 297c26caba5, and the adapters pass the raw `tool_input`, so `replace_all` reaches the core. **affectedSurfaceHints:** core, core test suite, OpenCode plugin.

### F-002 (P2, correctness): patch sizing drops changed lines that start with `--` or `++`
- **File:** `spec-gate-core.mjs:1870-1871`
- **Evidence:** `measurePatchText` treats every `---` or `+++` line as a file header. An apply_patch with 3 changed lines measured 2, and a git diff with 2 changed lines measured 0.
- **Impact:** removing SQL comments (`-- x`) or similar lines is undercounted, which can turn a larger patch into a trivial skip.
- **Fix:** detect headers by position and format (`--- a/`, `+++ b/` before an `@@` hunk; `***` for apply_patch), not by prefix on any line.

### F-003 (P2, security): detection runs in the primary checkout
- **File:** `spec-gate-core.mjs:2270` (also `:1649`, `:2313`)
- **Evidence:** in a throwaway repo, a primary-checkout session was bound to another session's uncommitted packet, with enforce off and on. ADR-002 keeps the primary checkout out of worktree binding because it "hosts unrelated work" (`implementation-summary.md:93`), but detection has no such limit.
- **Impact:** the wrong packet can be bound in the primary checkout, and that binding replaces an enforce deny. The announcement and the rebind path soften it.
- **Fix:** apply the same linked-worktree limit to detection, or record the primary-checkout behavior as a decision. This becomes P1 if detection was meant to follow ADR-002.

### F-004 (P2, security): enforce mode can be satisfied by the model's own exempt writes
- **File:** `spec-gate-core.mjs:1797` (also `:75`, `:964`, `:1787`)
- **Evidence:** writes under `specs/` and the spec-gate state folder are exempt. After a deny, the model can stage a packet with `git add` and trigger detection, or write `worktree-binding.json` naming any valid packet, and retry.
- **Impact:** a binding written this way carries over to every later session in that worktree. Writing the per-session state was already possible before this commit. The carry-over binding and the staged-packet route are new.
- **Fix:** record who wrote a binding (hook versus tool write), or exclude the binding file from the exempt set for model tool calls.

### F-005 (P2, maintainability): scratch files committed with absolute home paths
- **File:** `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/scratch/review-b-last.txt:1`
- **Evidence:** the commit added 20 files under `scratch/`, and 10 of them hold 25 absolute `/Users/...` paths. `folder-structure.md:221-231` says scratch is cleaned after the task.
- **Fix:** relativize the paths or drop the files that are not review evidence. Decision Q006 chose to keep the briefs, so only the paths need fixing.

### F-006 (P2, maintainability): the new env switch is missing from the env inventories
- **File:** `.skilled/skills/system-spec-kit/references/config/environment-variables.md:137`
- **Evidence:** `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` appears only in the spec-gate README (`:152`). It is absent from `environment-variables.md`, `ENV-REFERENCE.md` and the hooks README, which list the other spec-gate switches. REQ-007 requires only the README, so this is drift, not a requirement miss.
- **Fix:** add one row to each inventory.

### F-007 (P2, traceability): the enforce playbook still promises a deny
- **File:** `.skilled/skills/system-spec-kit/manual-testing-playbook/plugins-and-hooks/spec-mutation-gate-enforce.md:29` (also `:39`, `:41`, `:188`)
- **Evidence:** the playbook says a Write or Edit to a non-exempt file is denied with enforce on. A replayed one-line Edit with enforce on was allowed and logged as `trivial-skip`. Steps 4-6 still pass only because step 6 sends a Write with no content.
- **Fix:** document the three allow paths (trivial skip, detection, worktree binding) and add a step for each.

### F-008 (P2, traceability): SC-002 is not met and no acceptance row traces the success criteria
- **File:** `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/spec.md:142`
- **Evidence:** SC-002 says the AGENTS.md Gate 3 section gets shorter. It grew from 14 lines and 2,570 bytes at `297c26caba5~1` to 17 lines and 2,794 bytes at `297c26caba5` (reproduced by the orchestrator). SC-001 to SC-003 appear in no packet doc outside `spec.md`, yet `acceptance-criteria.md:89` says the packet can close.
- **Fix:** shorten the section or restate SC-002, and add acceptance rows for SC-001 to SC-003.

## 4. Remediation Workstreams

1. **P1 first, WS-1 edit sizing:** F-001, then F-002 in the same function family. Add regression tests for replace-all (both spellings) and for dash-prefixed patch lines.
2. **WS-2 trust boundary (P2):** settle F-003 and F-004 with one decision about who may bind, and where.
3. **WS-3 docs and hygiene (P2 advisories):** F-006, F-007, F-008, F-005.

## 5. Spec Seed

- Amend REQ-004: "changed lines" counts every occurrence a replace-all edit changes.
- Add a requirement stating where detection runs (linked worktrees only, or everywhere with the reason).
- Add acceptance rows for SC-001, SC-002 and SC-003, and decide whether SC-002 still stands.

## 6. Plan Seed

- T1: `measureStringPair` reads `replace_all`/`replaceAll` and counts occurrences in the resolved target file, failing closed to not trivial.
- T2: `measurePatchText` identifies headers by format.
- T3: tests for T1 and T2 in `spec-gate-core.test.mjs`.
- T4: gate `detectCandidatePacket` on the linked-worktree check, or record a decision.
- T5: update the env inventories, the enforce playbook and the acceptance criteria.

## 7. Traceability Status

**Core protocols**
- `spec_code`: **partial**. REQ-001, -002, -003, -006, -007, -008 and NFR-S01/R01 match code and tests at cited lines. REQ-004 is partial (F-001, F-002). SC-002 fails (F-008).
- `checklist_evidence`: **partial**. Every test an acceptance row names exists. AC-004's "Met" does not cover replace-all edits (F-001), and no row covers the success criteria (F-008). The suites were rerun read-only: spec-gate-core 139/139, OpenCode plugin 13/13. AC-005's 208-test figure spans more suites than were rerun, so it is unconfirmed here, not contradicted.

**Overlay protocols**
- `agent_cross_runtime`: **pass**. All eight adapters pass the raw tool input, and DSH, OpenCode and Pi deliver the bound notice.
- `playbook_capability`: **partial** (F-007).
- `skill_agent`, `feature_catalog_code`: not applicable.

**AC_COVERAGE:** advisory-shortfall. Level 3 packet with `acceptance-criteria.md`, but SC-001 to SC-003 have no row.

resource-map.md not present; skipping coverage gate.

## 8. Deferred Items

- **SL-005 (search debt, delivery):** whether the DSH and OpenCode bound notice is lost when a tool call fails and the post-call hook does not run. It needs runtime behavior evidence that the repository does not hold (`.opencode/plugins/system-spec-gate.js:297`).
- No frontier nodes (default depth mode).

## Dimension Expansion Map

No divergent pivots ran. Swept directions: none. Remaining frontier: none.

## 9. Search Ledger

- **searchCoverage:** required bug classes `spec_mismatch`, `documentation_drift`, `evidence_fabrication`. Covered `spec_mismatch` and `documentation_drift`, ruled out `evidence_fabrication`. Graph mode `graphless_fallback`.
- **candidateCoverage:** covered `artifact_hygiene`, `authorization_bypass`, `boundary_handling`, `documentation_drift`, `parsing`, `spec_mismatch`, `trust_boundary`. Ruled out `command_injection`, `comment_hygiene`, `evidence_fabrication`, `log_injection`, `path_containment`, `state_transition`. Deferred `delivery`.
- **hasSearchDebt:** true (SL-005). The verdict already counts it.
- **ruledOutCandidates / cleanSearchProof:** binding state transitions guarded (`spec-gate-core.mjs:964`), exactly-one detection, git argument injection, log injection and symlink escape on the binding path were each ruled out by direct read or probe.

## 10. Audit Appendix

- **Convergence summary:** 3 iterations. newFindingsRatio fell to 0.167 at iteration 3. Final graph decision STOP_ALLOWED, score 0.975. The stop came from the iteration cap. The legal-stop gates that would still block a convergence stop are `dimensionCoverageGate` and `candidateCoverageGate`.
- **Coverage summary:** correctness (iteration 1), security and maintainability (iteration 2), traceability (iteration 3), 4 of 4. Iteration 2 paired two dimensions because 3 iterations had to cover 4 dimensions.
- **Terminal gates:** evidence pass, scope pass, coverage fail (`traceability-incomplete`).
- **Ruled-out claims:** none of the eight recorded Known Limitations was re-filed without new evidence. F-003 is distinct from limitation 5, and F-004 extends the pre-existing exemption only through the new binding file.
- **Sources reviewed:** the 29 files in `deep-review-config.json` `reviewScopeFiles`, plus `git show 297c26caba5`.

**Core Protocols:** `spec_code` partial, `checklist_evidence` partial.
**Overlay Protocols:** `agent_cross_runtime` pass, `playbook_capability` partial, `skill_agent` n/a, `feature_catalog_code` n/a.

<!-- MACHINE-OWNED: END review-report -->

## Re-review Decision

- Generation: 1 of 3
- Outcome: fixAndRerun
- Active P0/P1: 0/1, distinct 0/1
- Next: Fix the active P0 and P1 findings, then run `/deep:review --rereview` to open generation 2 of 3.
