# Iteration 002 - Security + Maintainability

## Dispatcher

- Iteration 2 of 3, dimensions `security` (primary) and `maintainability` (secondary), session `2026-12-12T13:48:18.000Z`, generation 1, lineageMode `new`.
- Review target (read-only): merged commit `297c26caba5` and the spec folder `specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction`.
- Operator focus addressed: the worktree binding read/write and its containment (NFR-S01), single-packet detection's git calls and candidate set, warning-log writes, `toolInput` parsing, the trivial skip and detection as gate bypasses under `SYSTEM_SPEC_GATE_ENFORCE=1`, fail-open paths (NFR-R01), comment hygiene, env-var docs and committed packet artifacts. F-001 and F-002 are not re-reported.

## Files Reviewed

- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs`: worktree binding 841-986, warning log 1030-1106, planned-path and prior-answer acceptance 1505-1610, detection 1611-1700, containment 1704-1760, `isExemptTargetPath` 1767-1805, `evaluateMutation` 2149-2325.
- `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md` 55-56, 140-152.
- `.skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs` detection tests 3069-3290.
- `.skilled/skills/system-spec-kit/references/config/environment-variables.md` 137; `.skilled/skills/system-spec-kit/runtime/ENV-REFERENCE.md`; `.skilled/skills/system-spec-kit/runtime/hooks/README.md` (grep).
- `specs/.../spec.md` 155, 164-170; `decision-record.md` ADR-003; `implementation-summary.md` 93; `scratch/` (20 committed files).
- `.skilled/skills/system-spec-kit/references/structure/folder-structure.md` 219-232 (scratch rules); `.skilled/skills/sk-code/sk-code-review/references/review-core.md` §2 (severity doctrine).

## Findings - New

### P0 Findings

None.

### P1 Findings

None.

### P2 Findings

1. **Detection runs in the primary checkout and binds another task's in-flight packet, including in place of an enforce deny** -- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:2270 -- `evaluateMutation` calls `detectCandidatePacket` with no linked-worktree check, and the candidate set includes uncommitted working-tree changes (`git status --porcelain --untracked-files=all`, spec-gate-core.mjs:1649). In a primary checkout on `main`, the merge-base diff is empty, so the only candidate is whatever packet some other session has dirty in the working tree. The binding returns advise before the enforce deny at spec-gate-core.mjs:2313. The worktree-binding decision states the reason it excludes the primary checkout: "the primary checkout hosts unrelated work" (implementation-summary.md:93, README.md:55), and that reason applies equally to detection. Probe (scratch git repo, primary checkout on `main`, one staged `specs/other/009-unrelated/spec.md`, open gate, Write to `src/a.ts`): with `SYSTEM_SPEC_GATE_ENFORCE=0` and `=1` both returned `advise` with `SPEC GATE: bound this session to specs/other/009-unrelated` and persisted `{"path":"specs/other/009-unrelated","source":"detected"}`. The enforce-on advise is intended for a correct candidate (README.md:56, test spec-gate-core.test.mjs:3231); the gap is that the primary checkout makes a wrong candidate the common case. The live repository shows the shape: the session snapshot has `specs/.../002-spec-gate-ask-reduction/decision-record.md` modified on `main`, so any new primary-checkout session with an open gate would be bound to this packet.
   Finding class: design_gap / integrity (security dimension: the enforce deny is replaced by a binding no user chose).
   Scope proof: `detectCandidatePacket` and its call site were added by 297c26caba5; ADR-003 scopes detection to "changed on the branch or in the working tree" without a checkout condition; spec.md:155 accepts the wrong-packet risk on the strength of single-candidate plus announcement.
   Affected surface hints: spec-gate-core.mjs `evaluateMutation` detection branch (2268-2306) and `detectCandidatePacket` (1611-1700); README.md:56; decision-record.md ADR-003; spec-gate-core.test.mjs detection block (no primary-checkout case).
   Case: two sessions in the primary checkout on main; session A has edited one file in specs/x/001-a; session B starts an unrelated fix, its gate opens, and its first Write is bound to specs/x/001-a with a one-line notice, even with SYSTEM_SPEC_GATE_ENFORCE=1.
   Upgrade trigger: P1 if the operator confirms detection was meant to follow ADR-002's linked-worktree limit; the fix is then a spec/implementation mismatch.

2. **Enforce mode is not a boundary against the model: exempt writes can satisfy it, and a worktree binding written that way persists across sessions** -- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs:1797 -- every path under the runtime state dir is exempt (1797-1800), which covers the gate state files and the new `worktree-binding.json` (75); every path under `specs/` is exempt (1787); and `bash` is never denied. Under `SYSTEM_SPEC_GATE_ENFORCE=1` a model that receives the deny can stage a packet (`git add`) and retry, and detection binds it (probe above: staging was what made the candidate visible, because the operator's global gitignore hides untracked `/specs`), or it can write `worktree-binding.json` naming any valid packet, which NFR-S01 validates for containment only and which then satisfies every later session in that linked worktree. Writing the session state file was already possible before this commit; the persistent cross-session binding and the staged-packet path are new. No doc states that enforce is advisory against the model.
   Finding class: trust_boundary (security), documentation gap.
   Scope proof: `worktree-binding.json`, its reader `readValidatedWorktreeBinding` (964-986) and detection were added by 297c26caba5; the exemptions at 1787 and 1797 predate it.
   Affected surface hints: spec-gate README.md Enforcement section (146); spec-gate-core.mjs `isExemptTargetPath`; NFR-S01 wording in spec.md:167.
   Case: linked worktree, enforce on, gate open; the model gets the deny, writes .skilled/skills/.state/spec-gate/worktree-binding.json with path specs/x/001-any, retries and is allowed with a bound notice, and every later session in that worktree starts bound to specs/x/001-any.

3. **Twenty scratch files were committed to the packet, ten of them with absolute home-directory paths** -- specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/scratch/review-b-last.txt:1 -- commit 297c26caba5 adds `scratch/` dispatch briefs, review logs, `d1-pi.err`, `baseline.txt` and `final-suite.txt` (about 1,100 lines). `folder-structure.md:221` defines scratch as "Temporary, disposable files. Cleaned up after task completion." with the rules "Never commit sensitive data" and "Clean up when done" (229-231). A grep finds 25 `/Users/...` absolute paths across 10 of these files (for example `brief-2-detection.md`, `review-b-last.txt`, `brief-6-review-fixes.md`), which expose the operator's local layout and are stale for any other checkout. `git check-ignore` reports the files are not ignored.
   Finding class: hygiene / maintainability.
   Scope proof: files added by 297c26caba5 inside the review target packet.
   Affected surface hints: the packet's `scratch/` directory; the merge's closeout step.
   Case: a clone on another machine reads scratch/review-b-last.txt and finds links into a worktree path that exists only on the author's machine.

4. **`SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` is missing from the env-var inventories that list the other spec-gate envs** -- .skilled/skills/system-spec-kit/references/config/environment-variables.md:137 -- that line names `SYSTEM_SPEC_GATE_ENFORCE`, `SYSTEM_SPEC_GATE_DISABLED`, `SYSTEM_SPEC_GATE_3_DELIVERY_SUPPRESSION` and `AI_SESSION_CHILD` as the spec-gate envs read by the core, but not the new trivial-skip limit. A grep for `TRIVIAL_MAX_LINES` in environment-variables.md, `runtime/ENV-REFERENCE.md` and `runtime/hooks/README.md` returns no hit (exit 1). REQ-007 requires only the spec-gate README, which does document it (README.md:152), so this is descriptive drift in the inventories, not a broken contract.
   Finding class: documentation_drift (maintainability).
   Scope proof: env var introduced by 297c26caba5; both inventory files are in the declared review scope.
   Affected surface hints: environment-variables.md:137; runtime/ENV-REFERENCE.md spec-gate section.
   Case: an operator looking for how to turn the trivial skip off searches environment-variables.md for spec-gate envs and does not find the switch.

## Traceability Checks

| Protocol | Status | Evidence | Summary |
|---|---|---|---|
| spec_code | partial | spec-gate-core.mjs:964-986, 1708-1724; implementation-summary.md:93 | NFR-S01 holds: a hand-edited binding is revalidated with real-path containment of packet and marker. NFR-R01 holds: binding, detection and sizing are inside the outer try that returns allow. REQ-004 still partial from F-001/F-002; detection's checkout scope sits in tension with ADR-002's rationale (finding 1). |
| checklist_evidence | partial | acceptance-criteria.md (deferred) | Not re-swept this iteration; full AC sweep remains for iteration 3. |
| agent_cross_runtime | pass | spec-gate-core.mjs:1093-1104 | All adapters log through `formatSpecGateEvent` + `appendWarningLog`; no adapter-side divergence found in the security paths. |

## Integration Evidence

- Core surfaces checked by exact path: `.skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs` (`readValidatedWorktreeBinding`, `writeWorktreeBindingAtomic`, `detectCandidatePacket`, `packetAndSpecWithinSpecRoot`, `isExemptTargetPath`, `appendWarningLog`, `formatSpecGateEvent`, `evaluateMutation`).
- Docs checked: spec-gate `README.md`, `references/config/environment-variables.md`, `runtime/ENV-REFERENCE.md`, `runtime/hooks/README.md`, `references/structure/folder-structure.md`.

## Edge Cases

- Prompt-pack conflict: the dispatcher asked for scratch fixtures to be removed afterwards, while the prompt pack bans `rm` against any path. The first probe ran `rm -rf` on its own two `mktemp` directories under `/tmp` (no other path touched). The second probe followed the prompt pack and left `/private/tmp/sgprobe-iter2/` and `/private/tmp/sgprobe-iter2-script/` in place for the dispatcher to remove.
- The operator's global gitignore (`~/.gitignore_global:11`, `/specs`) hides untracked packets from `git status` in repos that do not track `specs/`, so detection sees only tracked or staged packet changes there. In this repository `specs/` is tracked, so modified packets are visible.
- Verdict mapping: the prompt pack maps on this iteration's findings (P2-only would be PASS); the agent contract maps on findings still active. F-001 (P1) is still active, so the final line stays CONDITIONAL.

## Confirmed-Clean Surfaces

- Worktree binding read: revalidated through `acceptPriorAnswerBinding`, real-path containment of the packet folder and of `spec.md`, and `directoryExists` on every read; never read in the primary checkout (spec-gate-core.mjs:964-986).
- Git invocations: `execFileSync` with argument arrays, no shell; fixed ref names; the merge-base output is used only as `<sha>...HEAD`; `core.fsmonitor=false` suppresses repo-configured hooks; per-call 1,000 ms timeout inside a 1,500 ms budget (841-843, 1618-1627).
- Warning log: every field passes `sanitizeLogField` (strips CR, LF and pipe, clamps to 500 chars), paths are secret-redacted first, and `appendWarningLog` strips stray newlines (1034-1104).
- Detection candidates: `..` and `z_archive` segments skipped, `spec.md` lstat'd as a regular file, packet and marker real paths contained in a spec root (1658-1685, 1708-1724).
- Comment hygiene: no spec path, packet number or REQ/ADR/finding id in any added code comment (grep over the commit's added comment lines; hits were only in packet docs and the manifest JSON).

## Ruled Out

- Argument injection through branch or path names in detection's git calls: no shell and fixed arguments.
- Log-line injection through `filePath` or `sessionID` in the trivial-skip log line: sanitized per field.
- Binding escape through a symlinked `spec.md` marker or packet folder: both real paths are checked against the spec root.

## Next Focus

- Dimension: traceability.
- Focus area: full acceptance-criteria.md sweep against REQ-001..REQ-008, tasks.md completion claims, the spec-mutation-gate-enforce playbook, and whether ADR-002/ADR-003 should state the primary-checkout scope for detection.
- Reason: correctness, security and maintainability are covered; checklist_evidence is still partial.
- Rotation status: correctness, security, maintainability done; traceability remains.
- Required evidence: file:line per AC row; do not re-report F-001..F-006.

Review verdict: CONDITIONAL
