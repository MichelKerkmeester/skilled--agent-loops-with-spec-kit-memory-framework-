REPOSITORY ROOT: /Users/michelkerkmeester/worktrees/public/678-spec-gate-ask-reduction
Every read, write and command uses this root. Your environment block may name a different
"Workspace root folder": ignore it, it is another checkout of the same repository.

GATE 3 IS PRE-RESOLVED. DO NOT ASK THE DOCUMENTATION-SCOPE QUESTION.

You are a non-interactive dispatched worker. `AI_SESSION_CHILD=1` and
`SYSTEM_SPEC_GATE_ENFORCE=0` are set in your environment, which this repository's AGENTS.md
defines as the autonomous child-dispatch exemption: the spec-folder question is pre-resolved
and MUST NOT be asked. No answer can reach you, because nobody is at a prompt.

Your write authority is already bound. The spec folder is:
  specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction

Proceed directly to the work. Do not print A/B/C/D options. Do not stop to confirm anything.
A failed edit match means a stale anchor: re-read the file and retry; halt only after three
failures on the same file.
Your task is complete only when files exist on disk and the verification command has been run.

ROLE (code agent, summarized): you implement one scoped change. Read a file before editing it.
Touch only the two files named below. Keep every new branch fail-open. Comments state the
durable WHY only and never name a packet, task, ADR, requirement or spec path. Do not commit.

CONTEXT: spec-gate-core.mjs already has a per-worktree binding (`isLinkedWorktree`,
`worktree-binding.json`, `source: 'worktree_binding'`, and rebind for sources
`worktree_binding` and `detected`). Read those parts first and reuse them.

TASK: auto-bind a single detected packet and announce it, in the spec-gate core.

Files you may change:
  1. .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
  2. .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs

Behavior to add, all in spec-gate-core.mjs:
  a. `detectCandidatePacket(projectDir)` returns one relative packet path or null. Collect
     paths from `git diff --name-only <base>...HEAD`, where <base> is
     `git merge-base HEAD main`, falling back to `origin/main`, skipped when neither exists,
     plus `git status --porcelain --untracked-files=all`. Run git with `execFileSync`, fixed
     args, cwd projectDir, stderr ignored. The whole function has a 1,500 ms budget: give each
     call `timeout: Math.min(1000, remaining)` and return null when the budget is spent. Keep
     only paths under `specs/` or `.opencode/specs/`, skip any path with a `z_archive` segment,
     and map each to its deepest ancestor folder that holds a `spec.md`. Return the path only
     when exactly one distinct folder remains. Any error returns null.
  b. In `evaluateMutation`, when the gate is open, the notice is undelivered, the tool is not
     `bash` and the target is not exempt, call `detectCandidatePacket` BEFORE the deny or advise
     branch. When it returns a path that `acceptPriorAnswerBinding` accepts: persist the session
     as `satisfied` with `boundSpecFolder: { path, source: 'detected' }` and
     `validatedResolvedPath`, write the worktree binding through the existing helper (it is a
     no-op outside a linked worktree), and return
     `{ decision: 'advise', detail: boundNotice(path, 'the only spec folder changed on this branch'), wouldDeny: false, gateOpenUndelivered: false, autoBound: true }`.
     This also applies when SYSTEM_SPEC_GATE_ENFORCE=1, so a detected packet is never denied.
  c. Export `GATE_3_BOUND_NOTICE_PREFIX = 'SPEC GATE: bound'` and a `boundNotice(path, reason)`
     that returns exactly these three lines joined by '\n':
       `SPEC GATE: bound this session to ${path} (${reason}).`
       `Tell the operator in one line: "Using ${path}, say otherwise." Then continue.`
       `Do not ask the spec-folder question. A different spec path in a later message rebinds it.`
  d. When `classifyIntent` or `evaluateMutation` resolves the gate from the worktree binding,
     set `announcePending: true` in the persisted session state. In `evaluateMutation`, a
     `satisfied` state with `announcePending` and a non-bash, non-exempt target returns advise
     with `boundNotice(path, "this worktree's earlier answer")`, `autoBound: true`, and clears
     `announcePending`. Every other satisfied case stays a silent allow.
  e. In `runEnforceGate`, log the warning row with decision `auto-bound` when
     `result.autoBound` is true, instead of `advise`.

Tests to add to spec-gate-core.test.mjs, reusing the file's temp git repo helpers:
  - one changed packet (an uncommitted file under specs/track/001-a/ that holds spec.md):
    the first write returns advise, detail starts with 'SPEC GATE: bound', state is satisfied
    with source detected, and a second write is a silent allow.
  - two changed packets: today's SPEC FOLDER QUESTION notice.
  - zero changed packets: today's notice.
  - a changed path under specs/z_archive/: ignored.
  - with SYSTEM_SPEC_GATE_ENFORCE=1 and one candidate: advise with the bound notice, not deny.
  - git unavailable (projectDir not a git repo): today's notice.
  - worktree binding in a linked worktree: the first write of session B returns the bound
    notice with "this worktree's earlier answer", the second write is a silent allow.
  - after a detected bind, a user turn naming a different valid spec path rebinds.

Verify, from the repository root, and paste the last 10 lines of output:
  env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node --experimental-test-module-mocks --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-*.test.mjs .skilled/hooks/spec-gate/tests/dsh-spec-gate.test.mjs
It must exit 0 with more than 183 passing tests and 0 failing. If an existing test fails
because it expected the old notice where a packet is now detected, give that test zero
candidates rather than changing what it asserts, and list it in your reply.
Also run: node --check .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs

End your reply with: FILES CHANGED: <list>, TESTS: <pass>/<fail>, EXIT: <code>.
