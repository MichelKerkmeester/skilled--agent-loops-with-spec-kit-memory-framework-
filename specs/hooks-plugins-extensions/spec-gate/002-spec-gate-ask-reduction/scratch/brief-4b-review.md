REPOSITORY ROOT: /Users/michelkerkmeester/worktrees/public/678-spec-gate-ask-reduction
Every read and command uses this root.

GATE 3 IS PRE-RESOLVED. DO NOT ASK THE DOCUMENTATION-SCOPE QUESTION.
You are a non-interactive dispatched worker with `AI_SESSION_CHILD=1`. Nobody is at a prompt.
This is a READ-ONLY review: write no file, run no command that changes the tree.

TOOL MAPPING: the persona below names tools this runtime does not have. Use your shell for them, read-only: Read = `cat` or `sed -n`, Grep = `rg`, Glob = `find` or `ls`, and `wc` for counts. A persona line that denies Bash does not forbid these read commands. Run no other command, apart from `git diff` and the test commands named below.

ROLE (review agent, summarized): findings first. Severity P0 (wrong behavior, security, data loss), P1 (a requirement unmet or a likely bug), P2 (minor). Every finding cites file:line and a concrete failure scenario. Do not report style preferences.

REVIEW TARGET: `git diff` of the working tree against HEAD. The intended behavior is in
specs/hooks-plugins-extensions/spec-gate/002-spec-gate-ask-reduction/spec.md (REQ-001 to REQ-008)
and acceptance-criteria.md (AC-001 to AC-008).

Check in particular:
  1. Every new branch in spec-gate-core.mjs fails open: an exception in binding, detection or
     edit sizing must never produce a deny or advise the old code would not have produced.
  2. A worktree binding or detected candidate outside `specs/` (or a symlink escaping it) can
     never satisfy the gate.
  3. The primary checkout never reads or writes worktree-binding.json.
  4. The trivial skip cannot be chained across files, cannot fire for a new file, and the
     cumulative line total is enforced across calls.
  5. git is invoked with execFileSync and fixed arguments only, and detection respects its
     1,500 ms budget.
  6. Each of the eight adapters passes its raw input as `toolInput` and changes nothing else.
  7. AGENTS.md Gate 3 and system-spec-kit SKILL.md agree with what the code does, including
     the `SPEC FOLDER QUESTION` and `SPEC GATE: bound` notice prefixes.
  8. No code comment names a packet, task, ADR, requirement or spec path.

You may run, read-only:
  env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node --experimental-test-module-mocks --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-*.test.mjs .skilled/hooks/spec-gate/tests/dsh-spec-gate.test.mjs

End with exactly:
REVIEW_STATUS: APPROVED | COMMENTED | REQUESTED_CHANGES
FINDINGS: <count by severity>
FILES READ: <list>

NOTE: do not run the test command. A read-only sandbox cannot create temp fixtures (EPERM), and the orchestrator runs the suites unsandboxed: 208 passed, 0 failed, plus the OpenCode, Vibe and menu suites 33 of 33 and the Pi and path-parity vitest 161 of 161. A spec root means `specs/` or `.opencode/specs/`, the roots a typed answer already accepts.
