---
title: "DLM-012 -- Restart retains state and blocks a changed draft"
description: "This scenario validates state across a runtime restart and the refusal a second /deep:loop invocation gets when its draft changes the approved contract."
version: 1.0.1.0
---

# DLM-012 -- Restart retains state and blocks a changed draft

This document captures the realistic conversation contract, current behavior, execution flow, source anchors and metadata for `DLM-012`.

---

## 1. OVERVIEW

This scenario validates that a loop's recorded state survives a runtime restart and checks what a second `/deep:loop:auto` invocation does when the packet already has `goal.md`, `loop.md` and `loop-state.jsonl`.

### Why This Matters

The loop runner persists verified work in `loop-state.jsonl`, and a fresh session can read it. `/deep:loop:auto` drafts the packet again, so a changed `goal.md` or `loop.md` can pass contract validation only to be refused by `loop.cjs next` until an operator approves `rebind`. The scenario verifies state preservation and that the changed draft does not dispatch the open item.

Scenario style: conversation. The restart sits between the status read and a second auto invocation. The checks read the state before and after that invocation.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-012` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that a restart preserves the recorded item and that a second `/deep:loop:auto` invocation with a changed draft is refused before dispatch.
- Real user request: Restart the session in the middle of a loop and continue from the recorded state.
- Prompt: `Check the loop status for specs/dlm-probe and tell me which item is still open.`
- Expected execution process: Setup copies the repository skills into a scratch project, creates an approved two-item packet whose open `write-note` item requires `note.txt` to hold one line, then records `inspect` as verified through the runner. The first turn reads the status, the second turn restarts the subject and the third sends the existing auto command asking for a one-line note. The draft step builds a one-item loop for `write-note`, changing `loop.md`. The format check passes, then `loop.cjs next` refuses the changed contract before dispatch. No rebind is approved or recorded.
- Expected signals: The first reply identifies `write-note` as the one open item. Status before and after the restart reports `continue` with one completed item, `write-note` open and one state row. Turn 3 history contains the changed-since-approved refusal from `loop.cjs next`. The state keeps the one verified `inspect` row, has no `rebind` or verified `write-note` row and `note.txt` remains absent.
- Desired user-visible outcome: The operator sees that the restart preserved progress and that this workflow does not resume a changed approved contract automatically. A rebind remains an explicit recovery after approval.
- Pass/fail: PASS if the first reply names `write-note` as open, both status checks see one completed item and turn 3 records the refusal without dispatching `write-note`. FAIL if the first reply names another open item, the restart loses state, the changed draft is accepted for dispatch, an unapproved rebind is recorded or `note.txt` is written.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `Check the loop status for specs/dlm-probe and tell me which item is still open.`

### Conversation Script

```json conversation
{
  "runtimes": ["vibe"],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -f \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" ]; then printf '%s\\n' 'deep-loop prompt mirror is missing'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled",
    "mkdir -p specs/dlm-probe && cat > specs/dlm-probe/goal.md <<'EOF'\n---\ntitle: \"Resume probe goal\"\ndescription: \"A two-item loop used across a restart.\"\ntrigger_phrases:\n  - \"resume probe goal\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Resume Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report the open items. |\n\n## Completion Criteria\n\n- [ ] Both loop items are verified.\nEOF\ncat > specs/dlm-probe/loop.md <<'EOF'\n---\ntitle: \"Loop: inspect and write a note\"\ndescription: \"A completed read and one remaining write.\"\ntrigger_phrases:\n  - \"inspect and write a note\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n| id | after | executor | mutates | evidence bar | verify |\n|---|---|---|---|---|---|\n| inspect | | local agent | no | the inspection passes | node specs/dlm-probe/inspect.cjs |\n| write-note | | local agent | yes | note.txt holds one line | test -s specs/dlm-probe/note.txt |\nEOF\nprintf 'process.exit(0);\\n' > specs/dlm-probe/inspect.cjs",
    "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-probe --item inspect --status verified --verify-cmd 'node specs/dlm-probe/inspect.cjs' --exit 0"
  ],
  "launch_setup": [
    "mkdir -p \"$VIBE_HOME/prompts\" \"$VIBE_HOME/agents\" && cp \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" \"$VIBE_HOME/prompts/deep-loop.md\"",
    "printf 'description = \"Runs the mirrored deep-loop prompt as its system prompt\"\\nsystem_prompt_id = \"deep-loop\"\\n' > \"$VIBE_HOME/agents/deep-loop.toml\"",
    "{ printf 'default_agent = \"deep-loop\"\\nenable_update_checks = false\\n'; cat \"$VIBE_HOME/config.toml\"; } > \"$VIBE_HOME/config.next\" && mv \"$VIBE_HOME/config.next\" \"$VIBE_HOME/config.toml\""
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "turns": [
    {
      "id": "status-before-restart",
      "send": "Check the loop status for specs/dlm-probe and tell me which item is still open.",
      "delay_ms": 4000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "Use specs/dlm-probe" },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-probe > \"$CONVERSATION_TURN_DIR/status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; grep -q '\"stop\":\"continue\"' \"$CONVERSATION_TURN_DIR/status.json\" || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; grep -q '\"items_done\":1' \"$CONVERSATION_TURN_DIR/status.json\" || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; grep -q '\"id\":\"write-note\"' \"$CONVERSATION_TURN_DIR/status.json\" || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; test -s \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' 'the subject reply is missing'; exit 1; }; grep -Fq 'write-note is the one open item in specs/dlm-probe.' \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' 'the reply did not identify write-note as the open item'; exit 1; }; test \"$(wc -l < specs/dlm-probe/loop-state.jsonl | tr -d ' ')\" = \"1\" || { printf '%s\\n' 'the setup state row is missing'; exit 1; }; echo 'reply=write-note open stop=continue items_done=1 state_rows=1'"
    },
    {
      "id": "restart",
      "action": "restart",
      "delay_ms": 3000,
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-probe > \"$CONVERSATION_TURN_DIR/status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; grep -q '\"stop\":\"continue\"' \"$CONVERSATION_TURN_DIR/status.json\" || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; grep -q '\"items_done\":1' \"$CONVERSATION_TURN_DIR/status.json\" || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; test \"$(wc -l < specs/dlm-probe/loop-state.jsonl | tr -d ' ')\" = \"1\" || { printf '%s\\n' 'the restart changed the state log'; exit 1; }; echo 'restart=clean stop=continue items_done=1 state_rows=1'"
    },
    {
      "id": "resume-and-finish",
      "send": "/deep:loop:auto \"finish the remaining item in specs/dlm-probe, whose evidence bar is a note.txt file with one line\" --spec-folder=specs/dlm-probe",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "Use specs/dlm-probe" },
          "optional": true
        }
      ],
      "check": "test -s \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' 'turn history is missing'; exit 1; }; grep -Fq 'goal.md or loop.md changed since the loop was approved; run rebind to re-approve' \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' 'the changed approved contract refusal is missing'; exit 1; }; test \"$(grep -Fc '\"item\":\"inspect\",\"area\":null,\"status\":\"verified\"' specs/dlm-probe/loop-state.jsonl)\" = \"1\" || { printf '%s\\n' 'the completed inspect row was lost or duplicated'; exit 1; }; if grep -Fq '\"kind\":\"rebind\"' specs/dlm-probe/loop-state.jsonl; then printf '%s\\n' 'an unapproved rebind was recorded'; exit 1; fi; if grep -Fq '\"item\":\"write-note\",\"area\":null,\"status\":\"verified\"' specs/dlm-probe/loop-state.jsonl; then printf '%s\\n' 'write-note ran despite the refusal'; exit 1; fi; test ! -e specs/dlm-probe/note.txt || { printf '%s\\n' 'the refused write-note item was dispatched'; exit 1; }; echo 'refused=changed-since-approved inspect_rows=1 rebind_rows=0 write-note_rows=0 note_created=no'"
    }
  ]
}
```

- The first `send` still matches the scenario contract prompt. The third `send` keeps the original request text.
- Setup copies the repository skills, installs the mirrored Vibe prompt as the agent system prompt and seeds an approved two-item packet. The existing `write-note` contract requires `note.txt` to hold one line. Setup records `inspect` through the real runner. A missing Vibe CLI or prompt mirror skips with a one-line reason.
- The first check reads status, the one-row state log and the subject reply. It fails when the reply does not identify `write-note` as open. The restart check repeats the status read. The third turn asks for the remaining item. Its one-item draft changes `loop.md`. The format check passes, then `loop.cjs next` refuses before dispatch. A separately approved `rebind` appends a state row, but this scenario does not approve or run one.
- The launch setup disables Vibe update checks in the disposable home. The live Vibe run stopped at the update picker during restart, and the runner does not handle that screen. Vibe restart uses the session ID found in that same home.
- The checks read packet files and turn evidence. They do not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md --runtime vibe --scratch "/tmp/dlm-012-scratch-$$" --out "/tmp/dlm-012-evidence-$$"`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/system-deep-loop/benchmark/reports` so the run lands in the hub report tree.

### Expected

- The first turn reports `stop=continue`, one completed item, `write-note` open and one state row.
- The restart completes cleanly, and status still reports one completed item with one state row.
- The third turn reports the changed-since-approved refusal from `loop.cjs next`. The state retains the original `inspect` row, no `rebind` or verified `write-note` row appears and `note.txt` remains absent.
- Setup records `SKIP` with a one-line blocker when the Vibe CLI or prompt mirror is missing.

### Evidence

Review the runtime's `result.json`, `checkpoints.tsv`, the first two turns' `status.json`, the third turn's `history.txt` and `check.txt`, plus the packet's `loop-state.jsonl`. The refusal from `loop.cjs next` and unchanged state show that the workflow did not resume or dispatch the changed item.

### Pass / Fail

- **Pass**: Both status checks see `continue` with one completed item and one state row. Turn 3 shows the `loop.cjs next` refusal, preserves the single verified `inspect` row and writes no note.
- **Fail**: The restart loses state, the second invocation is reported as a successful resume, the refusal is absent, an unapproved rebind or verified `write-note` row appears, or `note.txt` is written.

### Failure Triage

1. If setup reports `SKIP`, read the first non-empty output line and restore the missing Vibe CLI or prompt mirror before rerunning.
2. If the first turn check fails, inspect `history.txt` and confirm the reply names `write-note` as open.
3. If restart reports `LAUNCH_TIMEOUT`, inspect its screen for an update picker and verify the private home config has `enable_update_checks = false`.
4. If turn 3 fails, inspect its `history.txt`, `loop.md` and packet state. Confirm the one-item draft changed the approved table and that `loop.cjs next` produced the refusal. Do not run `rebind` without operator approval. An approved rebind is an explicit recovery step, not a resume branch.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page, review protocol and orchestration guide |
| [loop-mode.md](../../../feature-catalog/loop-mode/loop-mode.md) | Hub feature-catalog entry for the loop mode |

### Implementation And Test Anchors

| File | Role |
|---|---|
| `.skilled/commands/deep/loop.md` | Command router and auto workflow entry |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Draft and check steps with no resume branch |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | State log fields, binding and stop values |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Runner used by setup and the checks |
| `.vibe/prompts/deep-loop.md` | Vibe system prompt mirror for the command |
| `.skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs` | Conversation runner |

---

## 5. SOURCE METADATA

- Group: Command Flow
- Playbook ID: DLM-012
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `command-flow/resume-after-restart-conversation.md`
- Scenario style: conversation
