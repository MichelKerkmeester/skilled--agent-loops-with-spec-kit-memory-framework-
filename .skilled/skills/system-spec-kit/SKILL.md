---
name: system-spec-kit
description: "Spec-folder workflow + context preservation: Levels 1-3+, validation, trigger-index, ripgrep retrieval. Required for file changes."
allowed-tools: [Bash, Edit, Glob, Grep, Read, Task, Write]
version: 2.18.0.1
---

<!-- Keywords: spec-kit, speckit, documentation-workflow, spec-folder, template-enforcement, context-preservation, progressive-documentation, validation, trigger-index, retrieval-conventions, ripgrep-retrieval, continuity-writer, handover, opencode-goal, goal-plugin, active_goal, session-goal, importance-tiers -->

# Spec Kit - Mandatory Conversation Documentation

Orchestrates mandatory spec folder creation for all conversations involving file modifications. Ensures proper documentation level selection (1-3+), template usage, and context preservation through AGENTS.md-enforced workflows.

## 1. WHEN TO USE

### What is a Spec Folder?

A **spec folder** is a numbered directory (e.g., `007-auth-feature/`) that contains documentation for a single feature/task or a coordinated packet of related phase work:

Spec folders may also be nested as coordination-root packets with direct-child phase folders (e.g., `specs/02--track/022-feature/011-phase/002-child/`).

- **Purpose**: Track specifications, plans, tasks, and decisions for one unit of work
- **Location**: Under `specs/` using either `###-short-name/` at the root or nested packet paths for phased coordination
- **Contents**: Markdown files (spec.md, plan.md, tasks.md, and implementation-summary.md when work is complete) plus optional support folders such as `scratch/`, `research/`, or `review/`

Think of it as a "project folder" for AI-assisted development - it keeps context organized and enables session continuity.

### Activation Triggers

**MANDATORY for ALL file modifications:**
- Code files: JS, TS, Python, CSS, HTML
- Documentation: Markdown, README, guides
- Configuration: JSON, YAML, TOML, env templates
- Templates, knowledge base, build/tooling files

**Request patterns that trigger activation:**
- "Add/implement/create [feature]"
- "Fix/update/refactor [code]"
- "Modify/change [configuration]"
- Positive keywords include add, implement, fix, update, create, modify, rename, delete and configure. The authoritative Gate 3 classifier intentionally omits `analyze`, `decompose` and `phase` from positive triggers; `analyze` is a read-only disqualifier unless a real write, memory-save or resume trigger is also present.

**Example triggers:**
- "Add email validation to the signup form" → Level 1-2
- "Refactor the authentication module" → Level 2-3
- "Fix the button alignment bug" → Level 1
- "Implement user dashboard with analytics" → Level 3

### When NOT to Use

- Pure exploration/reading (no file modifications)
- Single typo fixes (<5 characters in one file), and a one-file edit of 10 lines or fewer that the spec-gate hook logs as a `trivial-skip`
- Whitespace-only changes
- Auto-generated file updates (package-lock.json)
- User explicitly selects Option D (skip documentation)

**Rule of thumb:** If modifying ANY file content → Activate this skill.
Status: ✅ This requirement applies immediately once file edits are requested.

### Distributed Governance Rule

Any agent writing authored spec folder docs MUST use contract-backed templates through `create.sh` or the inline renderer.
Authored docs: `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md`, `implementation-summary.md`, `decision-record.md`, `handover.md`, `review-report.md`, `debug-delegation.md`, `goal.md` and `timeline.md`.
`acceptance-criteria.md` is from Level 2. Docs after `implementation-summary.md` are optional add-ons or packet-type docs.
`goal.md` may come from `/create:goal`. Its per-kind templates are parity-checked copies of `goal.md.tmpl`.
This is a workflow-required gate, not a runtime hook.
Run `bash .skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <spec-folder> --strict --quiet` once after the last authored spec-doc write and before completion claims.
Section 9 of `references/workflows/spec-authoring-card.md` defines the gate.
Each /speckit workflow runs its own strict gate after each doc-writing step.
Then route continuity updates through `/speckit:save`.
The template rule exempts workflow-owned deep-research packet markdown: `research/iterations/*.md`, `research/deep-research-*.md` and progressive `research/research.md` loop updates.
`/deep:research` must run targeted strict validation after every `spec.md` mutation it performs.
`/deep:loop` keeps `loop.md` and `loop-state.jsonl` beside `goal.md`. `loop.md` carries the standard frontmatter block so strict validation passes, and only `loop.cjs` writes `loop-state.jsonl`.
@deep-research exclusively writes `research/research.md`. @debug exclusively writes `debug-delegation.md`.

- `handover.md` stays in the canonical recovery ladder and is maintained through `/speckit:save` handover_state routing using the handover template for initial creation.
- `review-report.md` remains owned by `@deep-review` when deep review workflows synthesize findings.
- The deep loops write their own `resource-map.md` evidence ledger into their artifact directory; it is not a packet add-on.

### Utility Template Triggers

| Template              | Trigger Keywords                                                                                                              | Action                    |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| `handover.md`         | "handover", "next session", "continue later", "pass context", "ending session", "save state", "multi-session", "for next AI"  | Suggest `/speckit:save` handover maintenance |
| `debug-delegation.md` | "stuck", "can't fix", "tried everything", "same error", "fresh eyes", "hours on this", "still failing", "need help debugging" | Suggest Task-tool debug delegation |

**Rule:** When detected, proactively suggest the appropriate action.

---

## 2. SMART ROUTING

No hub sits above this skill, so the triggers in `WHEN TO USE` select it.
A request that writes any file selects it, and so does a create, a save, a resume or a validation question.
`references/workflows/quick-reference.md` loads first on every invocation as the command surface.
The intent keywords choose the rest through `RESOURCE_MAP`. A plan, implement or plain write request starts with `references/workflows/spec-authoring-card.md`.
A request that matches no intent returns `UNKNOWN_FALLBACK` and its checklist rather than a silent default.
Read [`ROUTER.md`](./ROUTER.md) before selecting skill-local resources; open only the matched files.

---

## 3. HOW IT WORKS

### Core Workflow

1. Gate 3 selects an existing, new, related, skipped, or phase spec folder before file changes. The spec-gate hook raises the question, binds a packet it can detect, or lets a one-file edit of 10 lines or fewer pass as a logged skip.
2. For new folders, estimate level from LOC, risk, affected systems, and verification needs; create from contract-backed templates.
3. Keep phase parents lean: parent folders hold `spec.md`, `description.json`, and `graph-metadata.json`; child phases hold working docs.
4. Clear both completion gates before claiming done: the priority-ordered checklist in the `tasks.md` verification section, and the closure verdict in `acceptance-criteria.md`. See Two Completion Gates below.
5. Preserve continuity in `implementation-summary.md` or through canonical `/speckit:save` with `generate-context.js`.

### Two Completion Gates

Level 2+ packets close through two different documents. They are often conflated, so keep the question each one answers distinct.

| | `tasks.md` verification section | `acceptance-criteria.md` |
|---|---|---|
| Answers | Is the work done? | May the packet close? |
| Unit | A checklist item | A criterion, written Given / When / Then |
| Vocabulary | `[ ]` / `[x]`, tagged P0, P1 or P2 | `Met`, `Unmet`, `Waived`, `Superseded` |
| Enforced by | `check-completion.sh` | `AC_CLOSURE` and `AC_COVERAGE` in `validate.sh` |
| Blocks when | A P0 or P1 item is incomplete, an item carries no priority tag, or a completed P0/P1 item cites no evidence. P2 blocks only under `--strict` | Any criterion is still `Unmet`, or a `Waived` or `Superseded` row names a decision record that does not exist |

The two are linked rather than parallel. `AC_COVERAGE` requires every criterion's evidence to trace back into the merged tasks document, so `tasks.md` is where the proof lives and `acceptance-criteria.md` is where the verdict lives. A criterion marked `Met` with no traceable item behind it is the failure that rule exists to catch.

`acceptance-criteria.md` is an optional add-on: `validate.sh` warns when a Level 2+ packet has none. Once the file exists, `AC_CLOSURE` is an error-severity gate on that packet.

### Retrieval and Continuity

Retrieval is file-based and needs no running service.
Gate 1 resolves a prompt against the committed trigger index with `node .skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs --json -- "<prompt>"`.
When the index scores nothing, it also scores the declared `trigger_phrases` of spec docs the index does not list yet and reports that scan in `staleFallback`; `--no-stale-fallback` keeps it index-only.
It exits `0` on candidates from either source, `1` on a clean no-hit and `2` on a bad invocation or unreadable index.
Free-text retrieval uses the literal ripgrep recipes in [`references/retrieval/retrieval-conventions.md`](references/retrieval/retrieval-conventions.md).
The trailing positional path scopes them by track and packet. The recipes are precise only because the corpus is regular.
[`references/structure/grep-convention.md`](references/structure/grep-convention.md) holds the frontmatter, anchor, naming and body-preservation rules. `validate.sh` enforces them on every spec document.

Recovery follows the continuity ladder, which stays the primary path, rather than inferring a session:

1. `handover.md`
2. The `_memory.continuity` frontmatter block
3. Packet-first spec docs
4. The bounded context recipe

`/speckit:resume` owns the ladder. A claimed handoff note can add one bounded `## History Lookup` section, and that lookup never replaces the ladder.
Saves go through `node .skilled/skills/system-spec-kit/runtime/cli/dist/continuity/generate-context.js`, invoked by `/speckit:save`.
The writer updates the packet's continuity surfaces in place.

- A `--full-auto` save also writes the payload's `operatorDecisions` into the target packet's `decision-record.md`, creating it when absent and first stamping a missing level marker into `spec.md` so the packet's level does not move.
- No indexing hand-off follows.

Regenerate the index with `node .skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs` after spec-doc frontmatter changes. The artifact at `runtime/data/trigger-index.json` is committed, so a fresh clone answers Gate 1 before anything is built.

**Declared loss.** Semantic paraphrase matching, vector and BM25 fusion, decay scoring, access tracking, session dedup and causal traversal are gone.
They have no file-based successor.
A lookup with no match returns nothing. Callers must say so plainly, not guess.
The index cannot find undeclared `trigger_phrases`. See `references/retrieval/retrieval-conventions.md` §8 for what belongs there.

### Reranking

Nothing reranks retrieval today.
Model-based cross-encoder/local-GGUF reranking, the local model path, the local rerank sidecar skill and cloud rerankers are retired.
Ripgrep produces matches, paths and lines. It never orders them by relevance.
The caller orders them with the deterministic tuple in `references/retrieval/retrieval-conventions.md` §5.
That tuple is a stable sort, not a relevance model.
The `SPECKIT_CROSS_ENCODER`/`RERANKER_LOCAL` flags are no longer wired.

### Security

- Tests may mutate env vars, but must restore them in `afterEach`. Production code paths should not treat mutable process env as request-time configuration.

### Validation and Recovery

Run `.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh <spec-folder> --strict` before completion claims.
Validation errors block completion. Address or document warnings.
Startup, resume, hook, goal plugin, code graph and Code Graph readiness details live in `references/config/hook-system.md`, `.skilled/skills/system-skilled-advisor/hooks/skill-advisor-hook.md`, `.skilled/hooks/goal/goal-plugin.md`, `runtime/hooks/README.md` and code graph references.
That README covers Claude and OpenCode hook folders. OpenCode uses plugin-backed delivery.

- **Eligibility:** A Draft packet repairs itself during a `--strict` run if every error is derived-metadata that `repair-derived.cjs` can fix.
- **Repair and revalidation:** `validate.sh` then applies the repair once, prints each rewritten file and validates again.
- **Disable conditions:** Auto-repair is disabled if `CI` is set, `SPECKIT_RULES` names a subset, or `SPECKIT_DRAFT_AUTO_REPAIR` is `0`, `false` or `off`.
- **Child validator behavior:** Child validator runs inside read-only tools set it to `0`.
- **Measured-behavior warning:** A `spec.md` stamped v2.4 or later warns under `MEASURED_BEHAVIOR` if the `measured-behavior` anchor is missing or holds neither command output nor a reasoned `N/A:`.
- **Decision carrier warning:** A `decision-record.md` warns under `DECISION_CARRIED_BY` for each operator decision whose Carried by cell is the unlinked marker, names no task id, requirement id or doc path, or names one that does not exist.

### OpenCode Goal Plugin

- **Goal state:** The packet `goal.md` is the source of goal state.
- **Runtime binding and injection:** On OpenCode, bind the session with `opencode_goal({ action: "bind", packetPath })`. On Pi, use `bin/goal.cjs bind <packet> --workspace <repo root>`. Each turn, the runtime injects the objective slice built from the file. The per-session record under `.skilled/skills/.state/goal/` keeps only the pointer, liveness and telemetry. Use this surface when an operator says "set the goal", "bind the goal", "update the goal" or "resend the goal". Render the parent's chat slice from the file and hand it over to be set. Keep reminding the operator while it stays unset. Never stop work for it. `node .skilled/hooks/goal/bin/goal.cjs packet <packet> --workspace <repo root>` prints it as `chat_slice`. Section 4 of `sk-create-goal`'s [budget-and-handoff.md](../sk-doc/sk-create-goal/references/budget-and-handoff.md) defines what the slice contains and when you may send it.
- **Authoring:** `/create:goal` owns authoring or amending a `goal.md`.
- **OpenCode plugin contract:** The OpenCode surface is `.opencode/plugins/opencode-goal.js` and `.opencode/commands/goal-opencode.md`. It injects with `experimental.chat.system.transform` and observes lifecycle events through the plugin `event` hook. It exposes `opencode_goal` / `opencode_goal_status` plugin tools. Use [`.skilled/hooks/goal/goal-plugin.md`](../../hooks/goal/goal-plugin.md) for the operator contract, restart requirement, environment variables, validation commands and boundary between raw `objective` and generated `goalPrompt`.

### Code Graph and Search Routing


---

## 4. RULES

### ✅ ALWAYS

1. **Determine level (1/2/3/3+) before ANY file changes** - Count LOC, assess complexity/risk
2. **Scaffold from contract-backed templates** - Use `create.sh` or `inline-gate-renderer`, NEVER create from scratch
3. **Fill ALL placeholders** - Remove placeholder markers and sample content
4. **Ask A/B/C/D when the spec-gate hook raises the question** - A `SPEC FOLDER QUESTION` notice or a denied write is the signal: present the options with one recommended, wait for selection. A `SPEC GATE: bound` notice is announced in one line instead of asked. With no live spec-gate hook, ask once before the session's first write. When new work starts that falls outside the bound packet (`references/workflows/quick-reference.md` §8), ask once more and route it the same way: an existing packet, a phase child, a sub-track, another track or a new packet. A full spec path in the reply rebinds the session. **Child dispatch:** when `AI_SESSION_CHILD=1` marks a non-interactive worker bound to a lineage directory, Gate 3 is pre-resolved to that directory and the worker does not ask.
5. **Prefer coordinated related packets before new top-level folders** - Check active and related specs, their scope, status, and Phase Documentation Map. When related work qualifies for phase decomposition, recommend one phased packet rather than separate single-spec folders.
6. **Get explicit user approval before changes** - Show level, path, templates, approach. **Child dispatch:** when `AI_SESSION_CHILD=1` marks a non-interactive worker bound to a lineage directory, record the approval request in that directory and continue. Interactive sessions always ask.
7. **Use consistent folder naming** - `specs/###-short-name/` format
8. **Clear both completion gates (Level 2+)** - The `tasks.md` verification checklist AND the `acceptance-criteria.md` closure verdict. Load both before claiming done; see §3 Two Completion Gates
9. **Mark items `[x]` with evidence** - Include links, test outputs, screenshots
10. **Complete P0/P1 before claiming done** - No exceptions
11. **Suggest handover.md on session-end keywords** - "continue later", "next session"
12. **Run validate.sh before completion** - Completion Verification requirement
13. **Create implementation-summary.md at end of implementation phase (Level 1+)** - Document what was built
14. **Suggest /speckit:save when session-end keywords detected OR after extended work (15+ tool calls)** - Proactive context preservation
15. **Suggest Task-tool debug delegation after 3+ failed fix attempts on same error** - Do not continue without offering a fresh debugging pass
16. **Apply the phased-packet preference without bypassing qualification**
    - Suggest `/speckit:plan :with-phases` only when phase complexity score >= 25 AND documentation level >= 3.
    - If either condition fails, use a standard packet.
    - If the work is new or unrelated, create a separate packet and evaluate it independently.
    - A series parent is the exception. A different change to the same artifact as an existing packet in that track joins or creates a series parent (`references/structure/phase-definitions.md` §2).
17. **Route all code creation/updates through `sk-code`** - Full surface alignment is mandatory before claiming completion
   - **Authoring-time vs review-time load**: `sk-code` is loaded at TWO distinct points in `/speckit:complete`.
     - **(a) Authoring-time (Step 10 development):** For implementation targets under `.skilled/skills/`, `.skilled/agents/`, `.skilled/commands/` or `specs/`, load the matching sk-code authoring checklist (`../sk-code/sk-code-skilled/assets/checklists/{surface}-authoring.md`) before the first write.
       For `specs/` targets, also load these system-spec-kit spec-folder docs before the first write: `references/workflows/spec-folder-authoring-checklist.md` and `references/workflows/spec-folder-write-recipe.md`.
     - **(b) Review-time (Step 11 review):** The existing `sk-code` code-review mode overlay runs after writes complete. It uses the findings-first baseline and router-selected surface evidence.
     - Authoring-time load surfaces invariants the writer needs to honor. Review-time load catches drift the writer did not honor.
     - See the `cross_skill_authoring_load` block in `speckit-complete.yaml` for the YAML contract.
18. **Route all documentation creation/updates through `sk-doc`** - Full alignment is mandatory before claiming completion
19. **Enforce ToC policy from validation rules** - Only `research/research.md` may include a Table of Contents section; remove ToC headings from standard spec artifacts
20. **Literal naming for AI-derived spec folders and phases**
    - When the AI (not the user) picks a spec-folder or phase slug, it MUST describe the concrete work being built or fixed.
    - Names need a specific subject token: the component, behavior or bug being addressed.
    - Forbidden as standalone slugs: `remediation`, `cleanup`, `fix`, `phase-N`, `review-remediation`, `round-N`.
    - Good remediation-packet examples: `fix-deep-review-p1-p2-findings-for-sk-doc-skill`, `harden-mcp-server-startup-races`, `fix-singleton-leak-in-launcher`.
    - Good phase-decomposition examples: `data-model-design`, `api-implementation`, `ui-integration`.
    - **Remediation-packet source/target rule:** slugs MUST follow `NNN-fix-<source>-for-<target>`, where:
      - **Source** = the event or evidence that triggered the packet (e.g. `deep-review-p0-p1-findings`, `verdict-fail`, `audit-finding-NN`).
      - **Target** = the specific component being remediated (e.g. `skill-local-benchmarks-format`, `trigger-index-generator`, `launcher-cache`).
      - The source names WHERE the work comes from. The target names WHAT is fixed.
      - Do not conflate them. The target, not the source, is what is remediated.
      - Worked example: `007-fix-deep-review-p0-p1-findings-for-skill-local-benchmarks-format` (source=deep-review-p0-p1-findings, target=skill-local-benchmarks-format).
    - Documentation-layer guidance: `validate.sh` does not lint slugs today (operator decision; may be lifted in a follow-on packet).

### ⛔ NEVER

1. **Create documentation from scratch** - Use templates only
2. **Skip spec folder creation** - Unless the user explicitly selects D, or the spec-gate hook logs a one-file `trivial-skip`
3. **Make changes before spec + approval** - Spec folder is prerequisite. **Child dispatch:** when `AI_SESSION_CHILD=1` marks a non-interactive worker bound to a lineage directory, record the approval request in that directory and continue. Interactive sessions always ask.
4. **Leave placeholders in final docs** - All must be replaced
5. **Decide autonomously update vs create** - Always ask user. When `AI_SESSION_CHILD=1` marks a non-interactive child, record the update-or-create question with its default in the lineage directory and continue.
6. **Claim done without clearing both completion gates** - Level 2+ requires the `tasks.md` verification checklist verified with evidence AND every `acceptance-criteria.md` criterion `Met`, `Waived` or `Superseded`
7. **Write past an unanswered spec-gate question** - Once the spec-gate hook raised the question, wait for A/B/C/D before the write. Do not ask it on turns the hook left quiet, except once when new work falls outside the bound packet. **Child dispatch:** when `AI_SESSION_CHILD=1` marks a non-interactive worker bound to a lineage directory, Gate 3 is pre-resolved to that directory and the worker does not ask.
8. **Skip validation before completion** - Completion Verification hard block
9. **Add ToC sections to standard spec artifacts** - `spec.md`, `plan.md`, `tasks.md`, `acceptance-criteria.md`, `decision-record.md`, `implementation-summary.md`, `handover.md` and `debug-delegation.md` must not contain ToC headings

### ⚠️ ESCALATE IF

1. **Scope grows during implementation** - Run `upgrade-level.sh` to add higher-level templates (recommended), then auto-populate all placeholder content:
   - Read all existing spec files (spec.md, plan.md, tasks.md, implementation-summary.md) for context
   - Replace every placeholder marker pattern in newly injected sections with content derived from that context
   - For sections without sufficient source context, write "N/A - insufficient source context" instead of fabricating content
   - Run `check-placeholders.sh <spec-folder>` to verify zero placeholders remain (see level specifications reference for the full procedure)
   - Document the level change in changelog
2. **Uncertainty about level <80%** - Present level options to user, default to higher. When `AI_SESSION_CHILD=1` marks a non-interactive child, record the level question with the higher level as its default in the lineage directory and continue.
3. **Template doesn't fit requirements** - Adapt closest template, document modifications
4. **User requests skip (Option D)** - Warn about tech debt, explain debugging challenges, confirm consent. When `AI_SESSION_CHILD=1` marks a non-interactive child, record the skip request in the lineage directory with documentation kept as the default and continue.
5. **Validation fails with errors** - Report specific failures, provide fix guidance, re-run after fixes

---

## 5. SUCCESS CRITERIA

Success means the selected spec folder uses the right template set, placeholders and sample content are removed, links between packet docs work, continuity is saved or updated, Level 2+ `tasks.md` P0/P1 checklist items are verified with evidence, every `acceptance-criteria.md` criterion is `Met`, `Waived` or `Superseded`, and `validate.sh --strict` has no blocking errors.

---

## 6. INTEGRATION POINTS

P0 blocks, P1 requires completion or approved deferral, and P2 is optional. Code updates route through `sk-code`; documentation updates route through `sk-doc`; git handoff routes through `sk-git`.

### Quick Reference Commands

| Command | Usage |
| --- | --- |
| Canonical intake | `/speckit:plan --intake-only "Description"` |
| Create spec folder | `./runtime/cli/spec/create.sh "Description" --short-name name --level 2` |
| Create in a track | Add `--track <track>` to the create command. The new packet is also listed in `specs/<track>/graph-metadata.json` |
| Create in a sub-track | Add `--track <track>/<sub>` for a declared sub-track, or `--track <track>/<sub>/<inner>` for a declared level-2 sub-track; two levels is the limit. Numbering restarts inside it, and `suggest-subtracks.mjs` names the best-fitting sub-track for a description |
| Track-root lists | `node .skilled/skills/system-spec-kit/runtime/cli/spec/refresh-track-roots.mjs --apply` after moving, renaming or deleting a packet in a track by hand; `archive.sh` refreshes it itself. The pre-push hook blocks a commit whose track lists other packets than it holds |
| Validate | `.skilled/skills/system-spec-kit/runtime/cli/spec/validate.sh specs/007-feature/` |
| Verify code alignment drift | `python3 .skilled/skills/sk-code/sk-code-skilled/assets/scripts/verify_alignment_drift.py --root .skilled/skills/system-spec-kit` |
| Save context | `node .skilled/skills/system-spec-kit/runtime/cli/dist/continuity/generate-context.js /tmp/save-context-data-<session-id>.json specs/007-feature/` |
| Gate 1 trigger lookup | `node .skilled/skills/system-spec-kit/runtime/cli/retrieval/lookup-trigger-index.mjs --json -- "<prompt>"` (exit `0` hit, `1` no-hit, `2` broken) |
| Regenerate trigger index | `node .skilled/skills/system-spec-kit/runtime/cli/retrieval/generate-trigger-index.mjs` |
| Free-text retrieval | The ripgrep recipes in `references/retrieval/retrieval-conventions.md` §2, scoped by the trailing positional path |
| Next spec number | `find specs/<root> specs/<root>/z_archive -mindepth 1 -maxdepth 1 -type d -name '[0-9]*' 2>/dev/null \| sed 's#.*/##' \| grep -o '^[0-9]*' \| sort -n \| tail -1 \| awk '{n=$1} END{printf "%03d\n", n+1}'`. Name one root: a track, a declared sub-track or `specs` itself. Archived packets count, as they do for `create.sh`. Without `--track`, `create.sh` also counts numbered git branches, so its number can be higher |
| Upgrade level | `bash .skilled/skills/system-spec-kit/runtime/cli/spec/upgrade-level.sh specs/007-feature/ --to 2` |
| Completeness | `.skilled/skills/system-spec-kit/runtime/cli/spec/calculate-completeness.sh specs/007-feature/` |
| Worktree isolation | `.skilled/bin/worktree-session.sh` creates a per-session git worktree with isolated `SPEC_KIT_DB_DIR` / `SPECKIT_IPC_SOCKET_DIR`. Pair with `worktree-reaper.sh` for teardown and `worktree-guard.sh` for lock enforcement |
| Session cleanup | `.skilled/scripts/session-cleanup.sh` resolves PIDs across claude/opencode/opencode runtimes |

Canonical command lifecycle:
- `/speckit:plan --intake-only` establishes or repairs the packet when standalone intake is needed.
- `/deep:research` follows `../system-deep-loop/deep-research/references/protocol/spec-check-protocol.md` when research needs bounded `spec.md` anchoring.
- Either `/speckit:plan` or `/speckit:complete` continues from the same folder. It reuses the shared intake contract (`.skilled/skills/system-spec-kit/references/workflows/intake-contract.md`) only when local `folder_state` still needs repair.
- When intake runs, the returned `start_state` is the canonical downstream field.

**Remember**: This skill is the foundational documentation orchestrator. It enforces structure, template usage, context preservation, and workflow-required validation for all file modifications. Every conversation that modifies files MUST have a spec folder, apart from the exemptions in When NOT to Use.

---

## 7. REFERENCES AND RELATED RESOURCES

The router discovers reference, asset and script docs dynamically.
Start with these references: `references/workflows/quick-reference.md`, `references/templates/template-guide.md`, `references/validation/validation-rules.md`, `references/retrieval/retrieval-conventions.md`, `references/structure/grep-convention.md` and `references/memory/save-workflow.md`.
Then load task-specific resources from `references/`, templates from `assets/` and automation from `runtime/cli/` when present.

Scripts: `runtime/cli/spec/validate.sh`, `runtime/cli/spec/create.sh`, `runtime/cli/dist/continuity/generate-context.js`, `runtime/cli/spec/check-completion.sh`, `runtime/cli/spec/relocate.mjs` (moves, renumbers and re-parents packets), `runtime/cli/spec/suggest-subtracks.mjs` (proposes a sub-track map) and `runtime/cli/spec/archive.sh` (archives and restores packets).

Related skills: `sk-doc` for authored documentation quality, `sk-code` for code changes, `sk-git` for git handoff, and `system-deep-loop` for iterative research and audit (its `research` and `review` modes).
