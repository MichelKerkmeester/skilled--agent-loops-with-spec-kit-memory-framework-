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
Touch only the files named below. Keep every new branch fail-open. Comments state the durable
WHY only and never name a packet, task, ADR, requirement or spec path. Do not commit.

CONTEXT: spec-gate-core.mjs already has a worktree binding, single-packet detection and a one-time bound notice in
`evaluateMutation`. Read `evaluateMutation` and `runEnforceGate` first. The adapter inventory
is in specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/scratch/adapter-inputs.md.

TASK: let a small edit to one existing file pass an open gate as a logged skip.

Files you may change:
  - .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
  - .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs
  - the eight adapters listed in adapter-inputs.md, only to pass the raw input through

Behavior to add:
  a. Export `measureEditLines(toolInput)` in the core. It returns `{ lines, files, newFile }` or
     null when the size cannot be known:
       - `old_string`/`new_string` (or `oldString`/`newString`): lines = max of the two strings'
         line counts, files = 1.
       - an `edits` array of such pairs: the sum, files = 1.
       - patch text in `patch`, `input` or `command`: count lines starting with `+` or `-`,
         not counting `+++`, `---` or `***` headers. Count files from `*** Update File:`,
         `*** Add File:`, `*** Delete File:` or `diff --git` headers. `*** Add File:` or a
         `--- /dev/null` header sets newFile true.
       - a `content` field alone (a whole-file write): return null.
       - anything else: null.
  b. In `evaluateMutation`, accept `request.toolInput`. When the gate is open, the tool is not
     `bash` and the target is not exempt, check the trivial skip BEFORE packet detection:
     limit = `SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES` from the request env (default 10, `0` turns
     the skip off, a non-integer means 10). It passes only when `measureEditLines` returned a
     size with files 1 and newFile false, the target file exists on disk, the session's stored
     trivial file is unset or the same resolved path, and the stored running total plus this
     edit's lines is at most the limit. On pass: persist `trivialFile` and `trivialLines` in the
     session state without touching the delivery marker or the status, append a warning-log row
     with decision `trivial-skip` through `appendWarningLog` and `formatSpecGateEvent`, and
     return `{ decision: 'allow', detail: null, wouldDeny: false, gateOpenUndelivered: false, trivialSkip: true }`.
     This also applies when SYSTEM_SPEC_GATE_ENFORCE=1. On fail, continue to today's logic.
  c. `runEnforceGate` forwards `request.toolInput` to `evaluateMutation`.
  d. Each adapter passes its raw input object as `toolInput` in the call it already makes:
     Claude, Codex, Cursor, Devin `payload?.tool_input`; DSH `exec.arguments`; Pi `event.input`;
     Vibe `call.input`; OpenCode `output.args` (it calls `evaluateMutation` directly).

Tests to add to spec-gate-core.test.mjs:
  - measureEditLines for each shape above, including a two-file patch and an Add File patch.
  - open gate, one-line edit to an existing file: allow, trivialSkip true, a `trivial-skip` row
    in the warning log, and the delivery marker still unset.
  - a second edit to the same file that pushes the total to 11: today's notice.
  - a one-line edit to a second file after a trivial skip: today's notice.
  - an edit whose target does not exist: today's notice.
  - SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES=0: today's notice for a one-line edit.
  - SYSTEM_SPEC_GATE_ENFORCE=1 with a one-line edit: allow, not deny.
  - no toolInput: today's notice.

Verify, from the repository root, and paste the last lines of each:
  1. env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node --experimental-test-module-mocks --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-*.test.mjs .skilled/hooks/spec-gate/tests/dsh-spec-gate.test.mjs
     Exit 0, 0 failing, more passing tests than before your change.
  2. node --test .opencode/plugins/tests/system-spec-gate.test.cjs .vibe/plugins/repo-guards/tests/spec-gate.test.mjs .skilled/skills/system-spec-kit/runtime/tests/hooks/gate-3-menu-parity.test.mjs
     Exit 0, 0 failing.
  3. cd .skilled/skills/system-spec-kit && npx --no-install vitest run runtime/tests/spec-gate-pi-extension.vitest.ts runtime/tests/hook-adapter-path-parity.vitest.ts
     160 or more passed, 0 failed.
  4. node --check on every changed .mjs and .js file.

End your reply with: FILES CHANGED: <list>, TESTS: <per command pass/fail>, EXIT: <codes>.
