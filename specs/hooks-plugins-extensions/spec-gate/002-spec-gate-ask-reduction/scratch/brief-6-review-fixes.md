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
Do not edit `gate-3-classifier.ts`: typed answers share it and it is out of scope.

TASK: fix five review findings in the spec-gate core.

Files you may change:
  1. .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
  2. .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs

Fixes:
  a. Consistent line counting. In `measureEditLines`, a string pair (`old_string`/`new_string`,
     `oldString`/`newString`, and each `edits` entry) counts removed plus added lines as a
     multiset difference: lines of old not matched by an identical line in new, plus lines of
     new not matched in old. Unchanged context lines count zero, so a one-line change inside
     context counts 2, the same as a one-line patch hunk.
  b. Delete and rename are never trivial. A patch with `*** Delete File:`, `*** Move to:`,
     `deleted file mode`, `rename from` or `rename to`, or a `+++ /dev/null` header, returns a
     size that cannot pass (set `newFile: true`, or return null). A size of 0 changed lines is
     never trivial either.
  c. Real-path containment for the new binding paths. Before a worktree binding or a detected
     candidate satisfies the gate, require that the real path of the packet folder AND the real
     path of its `spec.md` both sit inside the real path of the project directory, using the
     file's existing `realpathOrNearestExisting` and `isPathWithin`. Use `lstatSync` in
     detection so a `spec.md` that is a symlink is skipped as a marker. A failed check means
     not accepted, which falls back to the question.
  d. Git hardening. Every git call in detection and in `isLinkedWorktree` passes
     `-c core.fsmonitor=false` before the subcommand, so a repository-configured fsmonitor
     command never runs from the hook.

Tests to add to spec-gate-core.test.mjs:
  - Claude-style edit replacing one line inside three context lines counts 2.
  - replacing 6 lines with 6 different lines counts 12 and is not trivial at the default limit.
  - a `*** Delete File:` patch and a `rename from`/`rename to` diff are not trivial.
  - detection skips a packet whose spec.md is a symlink to a file outside the repository.
  - a worktree binding whose packet resolves outside the project directory through a symlinked
    spec root is ignored (today's notice).
  - the git argument lists used by detection include `core.fsmonitor=false` (assert through
    whatever seam the file already offers, or by reading the exported helper's args).

Verify, from the repository root, and paste the last 10 lines:
  env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node --experimental-test-module-mocks --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-*.test.mjs .skilled/hooks/spec-gate/tests/dsh-spec-gate.test.mjs
It must exit 0, 0 failing, more than 199 passing. Also run node --check on the core file.
If the sandbox refuses temp fixtures with EPERM, say so plainly and stop; do not edit tests to
avoid the temp directory.

End your reply with: FILES CHANGED: <list>, TESTS: <pass>/<fail>, EXIT: <code>.
