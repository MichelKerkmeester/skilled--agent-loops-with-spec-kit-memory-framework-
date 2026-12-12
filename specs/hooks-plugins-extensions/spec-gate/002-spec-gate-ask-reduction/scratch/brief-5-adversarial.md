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

LANE B FOCUS (adversarial; another reviewer covers general correctness, so report only these):
  1. Try to make the gate satisfied for a path outside `specs/`: a hand-written
     worktree-binding.json with `../`, an absolute path, a symlinked packet folder that points
     outside the repo, and a changed file under specs/ whose ancestor spec.md is a symlink.
  2. Try to make any new branch throw (git missing, git hanging, unreadable state dir, malformed
     binding JSON, toolInput of wrong types) and check the result is today's behavior, never a
     new deny.
  3. Try to chain the trivial skip: two files, a rename patch, a Delete File patch, a patch
     naming one file twice, CRLF line endings, a huge single line, negative or NaN
     SYSTEM_SPEC_GATE_TRIVIAL_MAX_LINES.
  4. Check detection cannot run git in a directory an attacker chooses through payload cwd
     beyond what the adapter already trusts.
  For each case, read the code path and state whether it holds, with file:line. Write
  throwaway probes only under the system temp directory, never in the repository.

You may run, read-only:
  env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node --experimental-test-module-mocks --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-*.test.mjs .skilled/hooks/spec-gate/tests/dsh-spec-gate.test.mjs

End with exactly:
REVIEW_STATUS: APPROVED | COMMENTED | REQUESTED_CHANGES
FINDINGS: <count by severity>
FILES READ: <list>
