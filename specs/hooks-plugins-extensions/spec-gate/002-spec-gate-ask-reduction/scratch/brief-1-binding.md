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

TASK: add a per-worktree spec-folder binding to the spec-gate core.

Files you may change:
  1. .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
  2. .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs

Behavior to add, all in spec-gate-core.mjs:
  a. `isLinkedWorktree(projectDir)`: true when `git rev-parse --git-dir` and
     `git rev-parse --git-common-dir`, run with `execFileSync` (fixed args, cwd projectDir,
     timeout 1000 ms, stdio ignored on stderr) resolve to different absolute paths. Any error
     returns false.
  b. A binding file `worktree-binding.json` in the gate state dir (`resolveGuardPaths(dir).stateDir`),
     holding `{ path, validatedResolvedPath, boundAtMs, source }`. Write it atomically, like
     `writeGateStateAtomic` does.
  c. Write the binding whenever a session becomes `satisfied` with a `boundSpecFolder` (the
     answer path and the trigger-turn self-binding in `classifyIntent`, and `bindGate3Answer`),
     only when `isLinkedWorktree` is true. A skip never writes it.
  d. Read the binding in `classifyIntent` (right before a gate would open) and in
     `evaluateMutation` (when the state is `open` or absent), only in a linked worktree.
     Revalidate the stored path with the existing `acceptPriorAnswerBinding`. When it is
     accepted, persist the session state as `satisfied` with
     `boundSpecFolder: { path, source: 'worktree_binding' }` and return the satisfied result
     (classify: `{ status: 'satisfied', question: null }`; evaluate: allow, no detail). When it is
     rejected or missing, behave exactly as today.
  e. Rebind: today `answerParse(prompt, isOpen)` returns null when the gate is not open. When the
     session state is `satisfied` and its `boundSpecFolder.source` is `worktree_binding` or
     `detected`, parse the turn as if open: a path answer that `acceptPriorAnswerBinding` accepts
     rebinds the session (source `prior_answer`) and overwrites the worktree binding; a skip
     answer sets the session to `skipped`. Any other state keeps today's behavior.

Tests to add to spec-gate-core.test.mjs, following the file's existing temp-repo helpers:
  - linked worktree: session A answers a valid spec path, session B's first non-exempt write
    returns allow with no detail and no question.
  - primary checkout (not a linked worktree): the same sequence gives session B today's advise
    notice, and no worktree-binding.json is written.
  - binding whose packet folder was deleted: ignored, session B gets today's advise notice.
  - binding with a path outside specs/: ignored.
  - rebind: after a worktree binding, a turn naming a different valid spec path rebinds and
    rewrites worktree-binding.json; a turn answering "skip" sets status skipped.
  To make a linked worktree in a test: `git init` a temp repo, commit once, then
  `git worktree add <tmp>/wt -b test-wt`. Clean up temp dirs in an after hook.

Verify, from the repository root, and paste the last 10 lines of output:
  env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node --experimental-test-module-mocks --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-*.test.mjs .skilled/hooks/spec-gate/tests/dsh-spec-gate.test.mjs
It must exit 0 with more than 178 passing tests and 0 failing.
Also run: node --check .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs

End your reply with: FILES CHANGED: <list>, TESTS: <pass>/<fail>, EXIT: <code>.
