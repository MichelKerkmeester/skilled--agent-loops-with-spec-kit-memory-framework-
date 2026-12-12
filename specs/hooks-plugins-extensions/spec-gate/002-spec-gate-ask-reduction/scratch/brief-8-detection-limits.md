REPOSITORY ROOT: the current working directory. Every path below is relative to it.

GATE 3 IS PRE-RESOLVED. DO NOT ASK THE DOCUMENTATION-SCOPE QUESTION.
You are a non-interactive dispatched worker with `AI_SESSION_CHILD=1`. Nobody is at a prompt.

ROLE: implementation worker. Make exactly the three changes below, add the named tests, run the test command, and stop.
Write only these three files:
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
- .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/README.md
Code comments state the durable reason only. Never put a packet id, task id, finding id, ADR id or spec path in a comment.
Every new branch fails open: any error keeps today's question, never a deny that would not happen today.

CHANGE 1. Packet detection runs only in a linked worktree.
Where `evaluateMutation` calls `detectCandidatePacket(dir)`, skip detection unless `isLinkedWorktree(dir)` is true.
The primary checkout hosts unrelated work, which is why worktree binding is already limited the same way.
In the primary checkout the open gate behaves as it did before detection existed.

CHANGE 2. The worktree binding file is not exempt for tool writes.
In `isExemptTargetPath`, a target whose real path is `.skilled/skills/.state/spec-gate/worktree-binding.json`
(the `WORKTREE_BINDING_FILENAME` in the gate state dir) returns false. Every other runtime-state path stays exempt.
The hook writes that file itself through `writeWorktreeBindingAtomic`, which does not go through this check, so the hook is unaffected.
A model tool call writing it is then gated like any other non-exempt file.

CHANGE 3. A packet created after the gate opened is never auto-bound.
Detection binds a candidate only when that candidate's `spec.md` mtime is earlier than the open gate's `askedAtMs`.
When the candidate's `spec.md` mtime is at or after `askedAtMs`, keep the question as if no candidate were found.
When `askedAtMs` is missing or not a number, or the stat fails, keep the question.
This stops a model from answering its own gate by creating a packet after a deny.

README: in the "Detected packet" bullet, say detection runs only in a linked worktree and never binds a packet whose
`spec.md` changed after the gate opened. In the "Worktree binding" bullet, say a tool write to the binding file is not exempt.

TESTS to add in spec-gate-core.test.mjs, near the existing detection and worktree-binding tests (reuse their fixture helpers):
1. Primary checkout (a plain git repo, not a linked worktree) with exactly one changed packet: the open gate returns the question, not `SPEC GATE: bound`.
2. Linked worktree with exactly one changed packet whose `spec.md` mtime is before `askedAtMs`: binds as today.
3. Linked worktree with exactly one changed packet whose `spec.md` mtime is at or after `askedAtMs` (set the mtime with `utimesSync`): returns the question.
4. `isExemptTargetPath('.skilled/skills/.state/spec-gate/worktree-binding.json', dir)` is false, and `isExemptTargetPath('.skilled/skills/.state/spec-gate/abc123.json', dir)` stays true.
Update any existing detection test that ran in a non-linked repo and expected a binding: move it into a linked worktree fixture so it still proves binding.

RUN: env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node --experimental-test-module-mocks --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-*.test.mjs .skilled/hooks/spec-gate/tests/dsh-spec-gate.test.mjs
Every test must pass, your new ones included.

End with exactly:
STATUS: DONE | BLOCKED
TESTS: <pass>/<fail>
FILES CHANGED: <list>
