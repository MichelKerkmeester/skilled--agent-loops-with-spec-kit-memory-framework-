# Iteration 001 - Correctness

## Dispatcher

- Iteration 1 of 3, dimension `correctness`, session `2026-12-12T13:48:18.000Z`, generation 1, lineageMode `new`.
- Review target (read-only): merged commit `297c26caba5` and the spec folder `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction`.
- Operator focus addressed: core worktree binding, single-packet detection, edit sizing and trivial skip, the adapters' `toolInput` pass-through and bound-notice delivery (DSH `tools/post-execute`, OpenCode `tool.execute.after`, Pi `sendMessage`), and the AGENTS.md / SKILL.md Gate 3 text, all against REQ-001..REQ-008.

## Files Reviewed

- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` (worktree binding 841-986, detection 1611-1700, containment 1708-1742, edit sizing 1807-1925, classifyIntent 1961-2120, evaluateMutation 2149-2325, runEnforceGate 2373-2400)
- Adapter diffs in `297c26caba5`: claude, codex, cursor, devin, dsh (`spec-gate-enforce.mjs`), pi (`spec-gate-enforce.ts`), `.opencode/plugins/system-spec-gate.js`, `.vibe/plugins/repo-guards/spec-gate.mjs`
- `.skilled/skills/system-spec-kit/SKILL.md` diff, `AGENTS.md` Gate 3 (lines 70-90, 238)
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` (55-57, 150-152)
- `specs/.../spec.md` REQ table (121-133), `implementation-summary.md` Known Limitations, `acceptance-criteria.md` AC-001
- `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` trivial-skip cases (3377-3540)

## Findings - New

### P0 Findings

None.

### P1 Findings

1. **Trivial-skip sizing ignores replace-all edits, so an unbounded multi-occurrence edit passes as a 2-line skip** -- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1819 -- `measureStringPair` sizes an edit from `old_string`/`new_string` (or `oldString`/`newString`) alone and never reads `replace_all` / `replaceAll`. Claude's Edit (`replace_all: true`), each MultiEdit entry, and OpenCode's edit (`replaceAll: true`) replace every occurrence, so a one-line rename across hundreds of lines in one file is measured as 2 changed lines. `evaluateMutation` then allows it as a `trivial-skip` (spec-gate-core.mjs:2213, 2234-2237) before the enforce deny at 2313, so it also passes under `SYSTEM_SPEC_GATE_ENFORCE=1`. REQ-004 (spec.md:124) bounds the skip by "changed lines total 10 or fewer"; README.md:57 and AGENTS.md:77 promise the same. Probe: `measureEditLines({old_string:'foo',new_string:'bar',replace_all:true})` returned `{"lines":2,"files":1,"newFile":false}`, identical for `replaceAll`. No test in the five spec-gate suites mentions `replace_all`/`replaceAll` (grep, zero hits).
   Finding class: spec_mismatch / gate bypass (correctness, with a security-dimension note: it skips the enforce deny).
   Scope proof: in-scope core file changed by 297c26caba5; adapters pass raw `tool_input` / `args` (claude spec-gate-enforce.mjs:32, .opencode/plugins/system-spec-gate.js:274), so the flag reaches the core and is ignored there.
   Affected surface hints: spec-gate-core.mjs `measureStringPair` / `measureEditLines`; Claude, Cursor, Devin, Codex, Vibe, OpenCode, DSH adapters wherever the edit tool supports replace-all; spec-gate-core.test.mjs trivial-skip block.
   Case: an open gate, then Claude Edit on an existing src file with old_string "userId", new_string "accountId", replace_all true, where "userId" appears on 300 lines; the hook logs trivial-skip and allows it.

```json
{"type":"claim-adjudication","findingId":"F-001","claim":"A replace-all edit is measured as one occurrence, so an edit changing far more than the 10-line limit passes the open gate as a trivial skip, including under enforce mode.","evidenceRefs":[".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1816",".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1819",".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1898",".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2237",".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2313","specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/spec.md:124"],"counterevidenceSought":"Grepped spec-gate-core.mjs and the five spec-gate test suites for replace_all/replaceAll (zero hits); checked whether evaluateMutation reads the file to count occurrences (it only stats the path at existingMutationTargetPath); checked whether enforce deny runs before the trivial branch (it runs after).","alternativeExplanation":"The limit could be read as sizing the edit text rather than the file diff; README.md:57 and REQ-004 both say changed lines total, so that reading contradicts the documented contract.","finalSeverity":"P1","confidence":0.9,"downgradeTrigger":"Downgrade to P2 if the spec owner accepts edit-text sizing as the REQ-004 contract, or if every supported runtime's replace-all edit is shown to arrive under a field the core already rejects."}
```

Skeptic/referee (compact): The skeptic case is that the default mode is advise, so the gate still asks on the next non-trivial file. The referee keeps P1: the skip is silent, it is counted cumulatively only by the 2-line undercount, it bypasses deny in enforce mode, and it is a measurable miss against a P0 requirement's stated limit.

### P2 Findings

1. **Patch sizing drops changed lines whose content starts with `--` or `++`** -- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1870 -- `measurePatchText` excludes any `+++`/`---` line as a header, but in the apply_patch format (headers are `*** ...`) and inside git hunks those lines are real changes: removing a SQL comment `-- x` gives `--- x`, adding `++i` gives `+++i`. Probe: an apply_patch with three changed lines measured 2; a git diff changing `-- old rule` to `-- new rule` measured 0. A patch that rewrites many such lines plus a few ordinary ones is undercounted and can pass as trivial.
   Finding class: boundary_handling (correctness).
   Scope proof: function added by 297c26caba5; reached through the `patch`/`input`/`command` fields at spec-gate-core.mjs:1913-1917 for Codex-style apply_patch tools.
   Affected surface hints: spec-gate-core.mjs `measurePatchText` (1862-1892); Codex adapter; spec-gate-codex.test.mjs.
   Case: Codex apply_patch on one existing .sql file that deletes 40 lines each starting with "-- " and adds 3 ordinary lines; measured as 3 lines, logged trivial-skip.

## Traceability Checks

| Protocol | Status | Evidence | Summary |
|---|---|---|---|
| spec_code | partial | spec.md:124; spec-gate-core.mjs:1819, 2237 | REQ-002, REQ-003, REQ-006, REQ-007, REQ-008 match the code; REQ-004's line limit is not held for replace-all and some patch content (F-001, F-002). |
| checklist_evidence | partial | acceptance-criteria.md:56 | AC-001 Met evidence matches AGENTS.md:77 and :238; the REQ-004 row's Met claim does not cover replace-all edits (F-001). Full AC sweep deferred to traceability iteration. |
| agent_cross_runtime | pass | claude spec-gate-enforce.mjs:32; system-spec-gate.js:274; dsh spec-gate-enforce.mjs:68; pi spec-gate-enforce.ts:104 | All eight adapters pass raw tool input; DSH, OpenCode and Pi deliver the bound notice through post-execute, tool.execute.after and steer sendMessage respectively. |

## Integration Evidence

- Adapters checked by exact path: `.skilled/skills/system-spec-kit/runtime/hooks/{claude,codex,cursor,devin,dsh}/spec-gate-enforce.mjs`, `.skilled/skills/system-spec-kit/runtime/hooks/pi/spec-gate-enforce.ts`, `.opencode/plugins/system-spec-gate.js`, `.vibe/plugins/repo-guards/spec-gate.mjs`.
- Docs checked: `AGENTS.md` Gate 3, `.skilled/skills/system-spec-kit/SKILL.md` ALWAYS 4 / NEVER 7, spec-gate `README.md`.

## Edge Cases

- Worktree binding is applied in `evaluateMutation` even when the gate was never opened (state `{}`), so a linked worktree announces its packet on the first mutation of any session. Consistent with the doc comment at spec-gate-core.mjs:2122-2124; recorded, not a finding.
- A skip answer after a worktree binding records `skipped` only in the session; the worktree binding keeps the path, so the next session rebinds. REQ-006 asks for a binding update only for a path answer; recorded, not a finding.
- DSH and OpenCode clear `announcePending` / bind state at pre-execute and deliver the notice post-execute; if the post hook never runs for a failed call, the announcement is lost. Not verified against either runtime's after-hook semantics; deferred.
- Detection reads `git status --porcelain` v1, which quotes paths containing spaces; a quoted spec path is ignored as a candidate. Rare; noted.

## Confirmed-Clean Surfaces

- Worktree binding: written only when `isLinkedWorktree` (git-dir differs from common-dir), revalidated through `acceptPriorAnswerBinding` plus real-path containment and `directoryExists` on read (spec-gate-core.mjs:964-986). Primary checkout neither reads nor writes it.
- Single-packet detection: requires exactly one candidate, excludes `z_archive` and `..`, lstat-checks `spec.md` and real-path containment, respects a 1,500 ms budget (1611-1700).
- Trivial skip: second distinct file, new file, delete/rename patches, zero-line edits, cumulative over-limit and `0`/negative limit all fall through (2213-2260; tests 3403-3540).
- Rebind: only sessions bound by `worktree_binding` or `detected` parse a later path or skip (canRebind).

## Ruled Out

- Delivery marker written on trivial skip: ruled out, the trivial branch returns allow with no `observe` (runEnforceGate only arms observe for advise).
- Trivial skip leaking across a re-opened gate: ruled out, classifyIntent only rewrites state on a fresh open from a non-open status.

## Next Focus

- Dimension: security.
- Focus area: binding and detection containment (symlinked spec roots, `worktree-binding.json` tampering), the replace-all bypass under enforce mode, untrusted `toolInput` parsing.
- Reason: correctness covered; F-001 has a security edge (enforce deny skipped).
- Rotation status: correctness done; security, traceability, maintainability remain.
- Required evidence: file:line for any containment escape; do not re-report Known Limitations 3 and 8 without new evidence.

Review verdict: CONDITIONAL
