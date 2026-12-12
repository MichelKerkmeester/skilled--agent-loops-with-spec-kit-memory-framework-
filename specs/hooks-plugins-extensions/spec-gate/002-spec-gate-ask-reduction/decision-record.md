---
title: "Decision Record: Spec-gate ask reduction"
description: "Four decisions that cut how often the Gate 3 spec-folder question is asked: the hook as the only asker, binding per linked worktree, auto-bind of a single detected packet and a logged skip for a one-file edit of 10 lines or fewer."
trigger_phrases:
  - "spec gate ask reduction decisions"
  - "hook as sole gate 3 asker"
  - "worktree binding decision"
importance_tier: "important"
contextType: "decision"
_memory:
  continuity:
    packet_pointer: "hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction"
    last_updated_at: "2026-12-12T10:00:00Z"
    last_updated_by: "claude-opus-5-5"
    recent_action: "Recorded the four design decisions"
    next_safe_action: "Write plan.md and tasks.md"
    blockers: []
    key_files:
      - "AGENTS.md"
      - ".skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs"
    session_dedup:
      fingerprint: "sha256:0000000000000000000000000000000000000000000000000000000000000000"
      session_id: "2026-12-12-spec-gate-ask-reduction"
      parent_session_id: null
    completion_pct: 10
    open_questions: []
    answered_questions: []
---
# Decision Record: Spec-gate ask reduction

<!-- SPECKIT_TEMPLATE_SOURCE: decision-record | v2.2 -->
<!-- HVR_REFERENCE: .skilled/skills/sk-doc/sk-create-with-human-voice/references/hvr-rules.md -->

---

<!-- ANCHOR:adr-001 -->
## ADR-001: The spec-gate hook is the only asker

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-12 |
| **Deciders** | Operator, Claude Opus 5.5 |

---

<!-- ANCHOR:adr-001-context -->
### Context

Two parties decide today whether to ask the spec-folder question: the hook, which asks once at the first write and stores the answer, and the model, which AGENTS.md tells to evaluate Gate 3 before every tool call. The hook log holds 2 Codex events against 1,414 Claude advise events, so on Codex the questions come from the model reading the prose.

### Constraints

- The doctor manifest requires the Gate 3 section to keep `gate-3-classifier.ts`, `classifyPrompt` and `AI_SESSION_CHILD=1`, and to end inside the 16,384-byte delivery prefix.
- A runtime whose hook is not live must still ask at least once before a write.
<!-- /ANCHOR:adr-001-context -->

---

<!-- ANCHOR:adr-001-decision -->
### Decision

**We chose**: the model asks the spec-folder question only when a spec-gate notice or a denied write reaches it, and asks once before the first write only where no spec-gate hook is live.

**How it works**: the Gate 3 section drops the instruction to self-evaluate before every tool call and states the hook-owned contract in a few lines. The classifier, the stored answer and the once-per-session delivery marker already exist in `spec-gate-core.mjs`, so the hook needs no change for this decision.

**Amended for new work**: "never ask on a quiet turn" also stopped the re-ask when new work starts mid-session, because the hook stays quiet once a session is bound and no code detects a new task. The model now asks once more when new work falls outside the bound packet's scope, judged by meaning and `quick-reference.md` §8, and a full spec path in the reply rebinds a session whatever bound it. Re-opening the gate on every write prompt was rejected: nearly every follow-up carries a write word, which would bring the constant asking back.
<!-- /ANCHOR:adr-001-decision -->

---

<!-- ANCHOR:adr-001-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Hook asks, prose defers** | One asker, removes the GPT over-asking at its source | A dead hook needs the fallback line | 9/10 |
| Shorten the prose but keep model-side evaluation | No dependency on hook health | Two askers remain, GPT still reads it as a per-turn duty | 4/10 |
| Turn on enforce mode everywhere | Deterministic | Blocks writes, more friction, not less | 2/10 |

**Why this one**: it removes the duplicate asker without changing what gets documented.
<!-- /ANCHOR:adr-001-alternatives -->

---

<!-- ANCHOR:adr-001-consequences -->
### Consequences

**What improves**:
- A literal model no longer asks on turns the hook would leave quiet.
- The Gate 3 section gets shorter, which frees delivery-prefix budget.

**What it costs**:
- Asking now depends on hook health. Mitigation: the fallback line and `/doctor:setup`.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A runtime with a broken hook writes without asking | H | Fallback line asks once before the first write where no hook is live |
<!-- /ANCHOR:adr-001-consequences -->

---

<!-- ANCHOR:adr-001-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Developers report constant asking, and the log shows the hook is not the source on Codex |
| 2 | **Beyond Local Maxima?** | PASS | Three alternatives compared above |
| 3 | **Sufficient?** | PASS | A prose change, no new mechanism |
| 4 | **Fits Goal?** | PASS | It is the largest single source of the complaint |
| 5 | **Open Horizons?** | PASS | Keeps one policy core for all eight runtimes |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-001-five-checks -->

---

<!-- ANCHOR:adr-001-impl -->
### Implementation

**What changes**:
- `AGENTS.md` Gate 3 section, Self-Check line and Violation Recovery.
- `.skilled/skills/system-spec-kit/SKILL.md` ALWAYS 4, NEVER 7 and When to Use.

**How to roll back**: revert the `AGENTS.md` and `SKILL.md` hunks of this packet's commit with `git revert` limited to those paths.
<!-- /ANCHOR:adr-001-impl -->
<!-- /ANCHOR:adr-001 -->

---

<!-- ANCHOR:adr-002 -->
## ADR-002: Bind the answer per linked worktree

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-12 |
| **Deciders** | Operator, Claude Opus 5.5 |

---

<!-- ANCHOR:adr-002-context -->
### Context

Gate state is keyed by session, so every new session, hop or restart in the same numbered worktree asks again, even though a numbered worktree serves one task.

### Constraints

- The primary checkout hosts unrelated work, so a remembered packet there would carry into the wrong change.
- A binding must never satisfy the gate for a path outside `specs/`.
<!-- /ANCHOR:adr-002-context -->

---

<!-- ANCHOR:adr-002-decision -->
### Decision

**We chose**: a satisfied binding is written to `worktree-binding.json` in the checkout's gitignored spec-gate state directory, in linked worktrees only, and later sessions there read it as a satisfied gate.

**How it works**: a linked worktree is detected by `git rev-parse --git-dir` differing from `--git-common-dir`. Each read revalidates the stored path through `acceptPriorAnswerBinding`, and a skip answer never writes a binding.
<!-- /ANCHOR:adr-002-decision -->

---

<!-- ANCHOR:adr-002-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Linked worktrees only** | Matches one-task-per-worktree, safe in the primary checkout | Primary checkout sessions still ask once each | 9/10 |
| Every checkout | Fewest questions | A stale packet carries into unrelated work on main | 5/10 |
| `SYSTEM_SPEC_FOLDER` env in every adapter | Explicit | Needs a manual export per shell, rarely set | 4/10 |

**Why this one**: the operator chose it, and it matches how sk-git allocates worktrees.
<!-- /ANCHOR:adr-002-alternatives -->

---

<!-- ANCHOR:adr-002-consequences -->
### Consequences

**What improves**:
- A new session in a bound worktree reaches its first write without a question.

**What it costs**:
- One git call per gate read when no session state exists. Mitigation: the call runs only while the gate would otherwise ask.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| A reused worktree keeps an old packet | M | Revalidation on read, and a path answer overwrites the binding |
<!-- /ANCHOR:adr-002-consequences -->

---

<!-- ANCHOR:adr-002-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | Session-keyed state asks again on every hop |
| 2 | **Beyond Local Maxima?** | PASS | Three scopes compared |
| 3 | **Sufficient?** | PASS | One small JSON file in an existing state directory |
| 4 | **Fits Goal?** | PASS | Removes the repeat asking Claude developers see |
| 5 | **Open Horizons?** | PASS | The same file can later be written by `/speckit:resume` |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-002-five-checks -->

---

<!-- ANCHOR:adr-002-impl -->
### Implementation

**What changes**:
- `spec-gate-core.mjs` gains binding read, write and linked-worktree detection.

**How to roll back**: revert the core hunk, then delete any `.skilled/skills/.state/spec-gate/worktree-binding.json`, which is gitignored.
<!-- /ANCHOR:adr-002-impl -->
<!-- /ANCHOR:adr-002 -->

---

<!-- ANCHOR:adr-003 -->
## ADR-003: Auto-bind a single detected packet and announce it

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-12 |
| **Deciders** | Operator, Claude Opus 5.5 |

---

<!-- ANCHOR:adr-003-context -->
### Context

When a branch has already changed exactly one packet under `specs/`, the answer to the question is almost always that packet, yet the operator still has to type it.

### Constraints

- A wrong guess must be cheap to correct.
- Detection runs inside a pre-tool hook, so it must be quick and fail open.
<!-- /ANCHOR:adr-003-context -->

---

<!-- ANCHOR:adr-003-decision -->
### Decision

**We chose**: when the gate is open and undelivered and exactly one packet folder changed on the branch or in the working tree, the first non-exempt mutation binds it and delivers a one-line announcement instead of the question.

**How it works**: the candidate set is the deepest folders holding a `spec.md` among paths from `git diff --name-only <merge-base>...HEAD` and `git status --porcelain`. A later user turn that names a different spec path, or skips, rebinds even though the gate is already satisfied, because the binding source is marked as detected.

**Amended after the deep review**: detection runs only in a linked worktree, as worktree binding already does, because the primary checkout hosts unrelated work and a detected binding there replaced an enforce deny. A candidate whose `spec.md` changed at or after the gate opened never binds, so a model cannot answer its own gate by creating a packet after a deny. A tool write to `worktree-binding.json` is no longer exempt, for the same reason.
<!-- /ANCHOR:adr-003-decision -->

---

<!-- ANCHOR:adr-003-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **Auto-bind and announce** | No round-trip, the operator sees the choice | A wrong guess needs a correction turn | 8/10 |
| Pre-fill the question | No wrong binding | Still stops the turn | 5/10 |

**Why this one**: the operator chose it, and a named announcement keeps the choice visible.
<!-- /ANCHOR:adr-003-alternatives -->

---

<!-- ANCHOR:adr-003-consequences -->
### Consequences

**What improves**:
- A session on a branch with one packet in flight never stops for the question.

**What it costs**:
- Up to two git calls at the first mutation. Mitigation: a 1,500 ms cap and fallback to the question.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| The wrong packet is bound | M | Single candidate only, named in the announcement, rebind by path |
<!-- /ANCHOR:adr-003-consequences -->

---

<!-- ANCHOR:adr-003-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The question is redundant when one packet is in flight |
| 2 | **Beyond Local Maxima?** | PASS | Two behaviors compared |
| 3 | **Sufficient?** | PASS | Reuses existing binding validation |
| 4 | **Fits Goal?** | PASS | Cuts the remaining questions after ADR-001 and ADR-002 |
| 5 | **Open Horizons?** | PASS | Detection sources can grow later without changing the contract |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-003-five-checks -->

---

<!-- ANCHOR:adr-003-impl -->
### Implementation

**What changes**:
- `spec-gate-core.mjs` gains candidate detection, the announcement notice and rebind after a detected binding.

**How to roll back**: revert the core hunk; sessions fall back to the question.
<!-- /ANCHOR:adr-003-impl -->
<!-- /ANCHOR:adr-003 -->

---

<!-- ANCHOR:adr-004 -->
## ADR-004: A one-file edit of 10 lines or fewer is a logged skip

### Metadata

| Field | Value |
|-------|-------|
| **Status** | Accepted |
| **Date** | 2026-12-12 |
| **Deciders** | Operator, Claude Opus 5.5 |

---

<!-- ANCHOR:adr-004-context -->
### Context

AGENTS.md §6 exempts only "a trivial fix of a few characters in one file", so a one-line config tweak or a small typo pass still opens the full question.

### Constraints

- The hook sees one tool call at a time, so the limit has to be tracked across calls.
- Every skip must leave a trace an operator can audit.
<!-- /ANCHOR:adr-004-context -->

---

<!-- ANCHOR:adr-004-decision -->
### Decision

**We chose**: an edit to one existing, non-exempt file whose changed lines total 10 or fewer in the session passes an open gate as allow and writes a `trivial-skip` row to the warning log.

**How it works**: adapters pass the raw tool input, the core counts changed lines from the edit or patch shape, and session state records the one trivial file and its running total. A second file, a new file or a total above `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` (default 10, `0` off) returns today's behavior.
<!-- /ANCHOR:adr-004-decision -->

---

<!-- ANCHOR:adr-004-alternatives -->
### Alternatives Considered

| Option | Pros | Cons | Score |
|--------|------|------|-------|
| **10 lines, one file** | Covers most one-off fixes | Tracking state per session | 8/10 |
| 3 lines, one file | Stricter | Misses small config edits | 6/10 |
| 25 lines, one file | Looser | Real features can fit | 4/10 |

**Why this one**: the operator chose it as the balance between friction and coverage.
<!-- /ANCHOR:adr-004-alternatives -->

---

<!-- ANCHOR:adr-004-consequences -->
### Consequences

**What improves**:
- A small one-file fix runs without a question.

**What it costs**:
- Each adapter passes one more field. Mitigation: a missing field means not trivial.

**Risks**:

| Risk | Impact | Mitigation |
|------|--------|------------|
| Undocumented work hides in small edits | M | One file only, cumulative limit, every skip logged |
<!-- /ANCHOR:adr-004-consequences -->

---

<!-- ANCHOR:adr-004-five-checks -->
### Five Checks Evaluation

| # | Check | Result | Evidence |
|---|-------|--------|----------|
| 1 | **Necessary?** | PASS | The current exemption is a few characters |
| 2 | **Beyond Local Maxima?** | PASS | Three limits compared |
| 3 | **Sufficient?** | PASS | One counter in existing session state |
| 4 | **Fits Goal?** | PASS | Removes questions for the smallest changes |
| 5 | **Open Horizons?** | PASS | The limit is a switch, not a constant |

**Checks Summary**: 5/5 PASS
<!-- /ANCHOR:adr-004-five-checks -->

---

<!-- ANCHOR:adr-004-impl -->
### Implementation

**What changes**:
- `spec-gate-core.mjs` gains edit sizing and the trivial-skip branch.
- The eight enforce adapters pass the raw tool input.

**How to roll back**: set `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES=0`, or revert the core and adapter hunks.
<!-- /ANCHOR:adr-004-impl -->
<!-- /ANCHOR:adr-004 -->

---

<!-- ANCHOR:operator-decisions -->
## Operator Decisions

| ID | Decided | Why | Supersedes | Carried by |
|----|---------|-----|------------|------------|
| Q001 | New packet `002-spec-gate-ask-reduction` in the spec-gate sub-track, in a new numbered worktree | Next to the related noise packet, and apart from uncommitted work on main | None | `spec.md` |
| Q002 | Autonomous execution, linked worktrees only, auto-bind and announce, 10 lines in one file | Operator picked the recommended option for each | None | ADR-002 |
| Q003 | Delegate implementation and review to cli-codex `gpt-6-luna` xhigh fast, never to native Claude subagents | Operator instruction | None | `tasks.md` |
| Q004 | Run Luna xhigh through cli-pi's `openai` provider instead of cli-codex | Codex hangs at macOS launch (`_dyld_start`) on this machine, and Pi's openai route is the other sign-in route for GPT models. Pi has no fast tier | Q003 executor | `plan.md` |
| Q005 | Land the branch by merging locally into main, with no push | Operator picked the recommended finish option | None | `tasks.md` |
| Q006 | Keep the dispatch briefs and review outputs in `scratch/` and reword the checklist to list them | They are the review evidence for T014 | The original scratch/ contents rule | `tasks.md` |
| Q007 | Replace the private `~/.claude/CLAUDE.md` with the new AGENTS.md text | The private copy still carried the old Gate 3 text | None | `implementation-summary.md` |
| Q008 | Recorded automatically: Merge locally (Recommended) | The automatic capture of the answer recorded by hand as Q005; same decision | None | `tasks.md` |
| Q009 | Recorded automatically: Keep, amend checklist (Recommended) | The automatic capture of the answer recorded by hand as Q006; same decision | None | `tasks.md` |
| Q010 | Run the 3-iteration Opus medium deep review as one headless `claude -p` session with bypassPermissions | The loop's state scripts need Bash, which a `-p` session only gets under bypassPermissions, and a headless run keeps the orchestrating session light | None | `implementation-summary.md` |
| Q012 | Restore the re-ask on new work with the AGENTS.md wording plus a hook rebind from any satisfied or skipped session | The model judges new work by meaning, and the hook must record the new answer or the session and worktree binding stay on the old packet | None | REQ-009, REQ-006 |
| Q013 | Make the new-work fix in a new numbered worktree | Same isolation as the deep-review round | None | `tasks.md` |
| Q014 | Record the new-work fix in packet 002 | The regression comes from this packet's Gate 3 rewrite and ADR-001 | None | `tasks.md` |
| Q015 | A rebind in a linked worktree rewrites the shared binding: the latest answer wins for new sessions | The most recent answer is the best default, and new sessions announce it with say otherwise; running sessions keep their own binding | None | REQ-009 |
| Q011 | Recorded automatically: Yes, sync it (Recommended) | The private `~/.claude/CLAUDE.md` should carry the same shortened Gate 3 text as AGENTS.md; it was already byte-identical after the merge, so no copy was needed | None | `implementation-summary.md` |
<!-- /ANCHOR:operator-decisions -->

---

<!-- ANCHOR:operator-answers-verbatim -->
## Appendix: Verbatim Operator Answers

Each appendix item uses the same id as its operator decision. The options are included so the record preserves the full offered choice set.

- Q001: "B) New 002 (Recommended)" from B) New 002, C) Inside 001, D) Skip docs. Workspace: "A) New worktree (Recommended)" from A) New worktree, B) Current branch.
- Q002: "Autonomous (Recommended)" from Autonomous, Interactive. "Linked worktrees only (Recommended)" from Linked worktrees only, Every checkout. "Auto-bind, announce (Recommended)" from Auto-bind announce, Pre-fill question. "≤10 lines, 1 file (Recommended)" from 10, 3 or 25 lines in one file.
- Q003: "Lets plan and inplement 1,2,3,4 use luna xhigh fast as needed", then "Dont use native claude".
- Q004: "cli-pi openai route (Recommended)" from cli-pi openai route, Wait I'll fix Codex.
- Q005: "Merge locally (Recommended)" from Merge locally, Push and open a PR, Keep the branch.
- Q006: "Keep, amend checklist (Recommended)" from Keep and amend checklist, Delete the extras, Keep and don't commit.
- Q007: "and yes fix private md".

### Q008
<!-- source: claude:3356512a-8456-4032-93bf-b9a01e2b79fe:toolu_017zUkB2RHhLVmuSRPwmQPMu:0 -->

Question:
```text
How should the spec-gate ask-reduction branch (worktrees/678-spec-gate-ask-reduction) land once review round four is clean and strict validation passes?
```

Options:
```text
Merge locally (Recommended)
Push and open a PR
Keep the branch
```

Answer:
```text
Merge locally (Recommended)
```

### Q009
<!-- source: claude:3356512a-8456-4032-93bf-b9a01e2b79fe:toolu_017zUkB2RHhLVmuSRPwmQPMu:1 -->

Question:
```text
The packet's scratch/ folder holds 15 earlier dispatch briefs and review outputs besides the baseline, adapter inventory and suite output that its checklist allows. What should happen to them before the commit?
```

Options:
```text
Keep, amend checklist (Recommended)
Delete the extras
Keep, don't commit
```

Answer:
```text
Keep, amend checklist (Recommended)
```

### Q010
<!-- source: claude:3356512a-8456-4032-93bf-b9a01e2b79fe:toolu_013E83BScQugfWmykhCKtbRW:0 -->

Question:
```text
How should the 3-iteration Opus medium deep review of the spec-gate change run? A headless Opus session can only run the loop's state scripts with bypassPermissions, which the cli-claude-code skill says needs your explicit approval.
```

Options:
```text
Headless, bypass (Recommended)
Inline, native agents
```

Answer:
```text
Headless, bypass (Recommended)
```

### Q011
<!-- source: claude:4b281574-38bc-4b4b-92d5-5281c052dbd1:toolu_0171aPEdFJjBF12yYutzojhD:1 -->

Question:
```text
AGENTS.md's Gate 3 section changed again (now 14 lines). Should I overwrite your private ~/.claude/CLAUDE.md with the new AGENTS.md after landing, as you approved for the first sync?
```

Options:
```text
Yes, sync it (Recommended)
No, leave it
```

Answer:
```text
Yes, sync it (Recommended)
```

<!-- /ANCHOR:operator-answers-verbatim -->

---
