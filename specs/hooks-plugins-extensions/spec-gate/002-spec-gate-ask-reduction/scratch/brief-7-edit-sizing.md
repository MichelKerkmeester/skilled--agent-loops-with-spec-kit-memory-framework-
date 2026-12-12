REPOSITORY ROOT: the current working directory. Every path below is relative to it.

GATE 3 IS PRE-RESOLVED. DO NOT ASK THE DOCUMENTATION-SCOPE QUESTION.
You are a non-interactive dispatched worker with `AI_SESSION_CHILD=1`. Nobody is at a prompt.

ROLE: implementation worker. Make exactly the change below, add the named tests, run the test command, and stop.
Write only these two files:
- .skilled/skills/system-spec-kit/runtime/hooks/lib/spec-gate/spec-gate-core.mjs
- .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-core.test.mjs
Code comments state the durable reason only. Never put a packet id, task id, finding id, ADR id or spec path in a comment.

CHANGE 1. An edit that replaces every occurrence is never trivial.
In `measureStringPair`, when the pair has `replace_all === true` or `replaceAll === true`, return null.
null already means "cannot be sized", which is never trivial. This also covers each entry of an `edits` array.

CHANGE 2. Patch headers are found by position, not by prefix.
In `measurePatchText`:
- apply_patch format (the patch has `*** Begin Patch` or `*** Update|Add|Delete File:` markers): count every line that starts with `+` or `-`, except lines starting with `***`. A `--- x` or `+++ x` line inside such a patch is a changed line.
- git diff format: a line is a header only when it starts with `--- ` and the next line starts with `+++ `, or it starts with `+++ ` and the previous line starts with `--- `. Every other line starting with `+` or `-` counts as changed.
Keep the existing new-file, delete and rename detection unchanged.

TESTS to add in spec-gate-core.test.mjs, next to `measureEditLines covers string pairs, edit arrays and patch forms`:
1. `measureEditLines` returns null for `{ file_path, old_string: 'foo', new_string: 'bar', replace_all: true }` and for the `replaceAll: true` camelCase form, and an open gate returns today's notice (not a trivial skip) for such an edit.
2. An apply_patch whose changed lines are `--- old comment`, `-x`, `+y` measures 3 lines.
3. This git diff measures 2 lines, because only the first two lines after `diff --git` are headers:
   diff --git a/a.sql b/a.sql
   --- a/a.sql
   +++ b/a.sql
   @@ -1 +1 @@
   --- removed comment
   +-- added comment

RUN: env -u AI_SESSION_CHILD -u SYSTEM_SPEC_GATE_ENFORCE node --experimental-test-module-mocks --test .skilled/skills/system-spec-kit/runtime/tests/hooks/spec-gate-*.test.mjs .skilled/hooks/spec-gate/tests/dsh-spec-gate.test.mjs
It passed 208 of 208 before this change. It must pass with your new tests added.

End with exactly:
STATUS: DONE | BLOCKED
TESTS: <pass>/<fail>
FILES CHANGED: <list>
