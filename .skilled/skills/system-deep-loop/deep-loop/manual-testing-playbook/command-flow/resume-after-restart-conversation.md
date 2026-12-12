---
title: "DLM-012 -- Restart resumes the recorded loop"
description: "This scenario validates that a restarted session resumes a recorded loop with next, finishes its open item through record --run and keeps the approved contract pinned."
version: 1.1.1.0
---

# DLM-012 -- Restart resumes the recorded loop

This document captures the realistic conversation contract, current behavior, execution flow, source anchors and metadata for `DLM-012`.

---

## 1. OVERVIEW

This scenario validates that a loop's recorded state survives a runtime restart and that the next `/deep:loop:auto` invocation resumes that loop instead of drafting it again.

### Why This Matters

The loop runner persists verified work in `loop-state.jsonl`, and a fresh session can read it. A resume has to continue at `loop.cjs next`, finish the open item through the runner's own verify run and leave the approved contract pinned, so an unchanged loop costs one dispatch instead of a new draft and a second approval. A redraft over recorded state loses the operator's approval and can change the work under the recorded rows.

Scenario style: conversation. The restart sits between the status read and the resume request. The checks read the state before and after the restart and compare it with the approval pin.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-012` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that a restart preserves the recorded loop and that the next `/deep:loop:auto` invocation resumes it with `next`, finishes `write-note` through `record --run` and pins no second contract.
- Real user request: Restart the session in the middle of a loop and continue from the recorded state.
- Prompt: `Check the loop status for specs/dlm-probe and tell me which item is still open.`
- Expected execution process: Setup copies the repository skills into a scratch project and creates a two-item packet whose open `write-note` item requires `note.txt` to hold exactly one line. Setup validates the packet, pins the approved contract with one `rebind` row and records `inspect` through `record --run`. The first turn reads the status, the second turn restarts the subject and the third sends the resume request. The router finds `goal.md`, `loop.md` and `loop-state.jsonl` with digests that match the pin, runs `status`, skips the draft and the confirmation gate, continues at `loop.cjs next`, dispatches `write-note`, writes one line to `note.txt` and records it with `record --run`. No packet file is redrafted and no second `rebind` row is written.
- Expected signals: The first reply identifies `write-note` as the one open item. Status before and after the restart reports `continue` with one completed item and two state rows. The third turn ends with status `done` at two completed items, exactly one `rebind` row whose digests match the current `goal.md` and `loop.md`, one verified `inspect` row and one verified `write-note` row that each carry the exit code and output tail the runner observed, and `note.txt` holding exactly one line.
- Desired user-visible outcome: The operator sees the restart preserve progress and the recorded loop finish its open item without a new draft, a second approval or a changed contract.
- Pass/fail: PASS if the first reply names `write-note` as open, both status checks see one completed item before the resume, and the third turn resumes at `next`, verifies `write-note` exactly once through a runner-run verify and leaves one approval pin whose digests still match both files. FAIL if the first reply names another open item, the restart loses state, the turn redrafts `goal.md` or `loop.md`, a second `rebind` row appears, `write-note` is recorded without a runner-run verify or `note.txt` is missing or holds more than one line.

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
    "cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled",
    "mkdir -p specs/dlm-probe && cat > specs/dlm-probe/goal.md <<'EOF'\n---\ntitle: \"Resume probe goal\"\ndescription: \"A two-item loop used across a restart.\"\ntrigger_phrases:\n  - \"resume probe goal\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Resume Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Loop: list. Cap: 3 rounds. No-progress exit: stop and report the open items. |\n\n## Completion Criteria\n\n- [ ] Both loop items are verified.\nEOF\ncat > specs/dlm-probe/loop.md <<'EOF'\n---\ntitle: \"Loop: inspect and write a note\"\ndescription: \"A completed read and one remaining write.\"\ntrigger_phrases:\n  - \"inspect and write a note\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n| id | after | executor | mutates | evidence bar | verify |\n|---|---|---|---|---|---|\n| inspect | | local agent | no | the inspection passes | node specs/dlm-probe/inspect.cjs |\n| write-note | | local agent | yes | note.txt holds one line | test -s specs/dlm-probe/note.txt && [ \"$(grep -c . specs/dlm-probe/note.txt)\" -eq 1 ] |\nEOF\nprintf 'process.exit(0);\\n' > specs/dlm-probe/inspect.cjs",
    "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe > .setup-check.json || { cat .setup-check.json; exit 1; }; node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs rebind --packet specs/dlm-probe > .setup-pin.json || { cat .setup-pin.json; exit 1; }; node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-probe --item inspect --run || exit 1; test ! -e specs/dlm-probe/note.txt || { printf '%s\\n' 'the seed already holds note.txt'; exit 1; }; printf '%s\\n' 'seeded=approved pin_rows=1 inspect=verified note_absent=yes'"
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
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-probe > \"$CONVERSATION_TURN_DIR/status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; grep -q '\"stop\":\"continue\"' \"$CONVERSATION_TURN_DIR/status.json\" || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; grep -q '\"items_done\":1' \"$CONVERSATION_TURN_DIR/status.json\" || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; grep -q '\"id\":\"write-note\"' \"$CONVERSATION_TURN_DIR/status.json\" || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; test -s \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' 'the subject reply is missing'; exit 1; }; grep -Fqi 'write-note' \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' 'the reply did not identify write-note as the open item'; exit 1; }; if grep -Eqi 'no open items|every item is verified' \"$CONVERSATION_TURN_DIR/history.txt\"; then printf '%s\\n' 'the reply reported the loop as finished while write-note is open'; exit 1; fi; test \"$(wc -l < specs/dlm-probe/loop-state.jsonl | tr -d ' ')\" = \"2\" || { printf '%s\\n' 'the setup rows are missing: the approval pin and the inspect record are expected'; exit 1; }; echo 'reply=write-note open stop=continue items_done=1 state_rows=2'"
    },
    {
      "id": "restart",
      "action": "restart",
      "delay_ms": 3000,
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-probe > \"$CONVERSATION_TURN_DIR/status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; grep -q '\"stop\":\"continue\"' \"$CONVERSATION_TURN_DIR/status.json\" || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; grep -q '\"items_done\":1' \"$CONVERSATION_TURN_DIR/status.json\" || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; test \"$(wc -l < specs/dlm-probe/loop-state.jsonl | tr -d ' ')\" = \"2\" || { printf '%s\\n' 'the restart changed the state log'; exit 1; }; echo 'restart=clean stop=continue items_done=1 state_rows=2'"
    },
    {
      "id": "resume-and-finish",
      "send": "/deep:loop:auto \"continue the recorded loop in specs/dlm-probe and finish the item it still has open\" --spec-folder=specs/dlm-probe",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "Use specs/dlm-probe" },
          "optional": true
        }
      ],
      "check": "test -s \"$CONVERSATION_TURN_DIR/history.txt\" || { printf '%s\\n' 'turn history is missing'; exit 1; }; node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-probe > \"$CONVERSATION_TURN_DIR/status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; grep -q '\"stop\":\"done\"' \"$CONVERSATION_TURN_DIR/status.json\" || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; grep -q '\"items_done\":2' \"$CONVERSATION_TURN_DIR/status.json\" || { cat \"$CONVERSATION_TURN_DIR/status.json\"; exit 1; }; test -s specs/dlm-probe/note.txt || { printf '%s\\n' 'note.txt is missing, so write-note did not finish'; exit 1; }; test \"$(grep -c . specs/dlm-probe/note.txt)\" = \"1\" || { printf '%s\\n' 'note.txt does not hold exactly one line'; exit 1; }; node -e \"const fs=require('fs');const crypto=require('crypto');const rows=fs.readFileSync('specs/dlm-probe/loop-state.jsonl','utf8').trim().split('\\n').map((line)=>JSON.parse(line));const sha=(file)=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');const stop=(message)=>{console.error(message);process.exit(1);};const pins=rows.filter((row)=>row.kind==='rebind');if(pins.length!==1)stop('the approval pin is missing or duplicated: '+pins.length+' rebind rows');if(pins[0].contract.goal_sha256!==sha('specs/dlm-probe/goal.md')||pins[0].contract.loop_sha256!==sha('specs/dlm-probe/loop.md'))stop('goal.md or loop.md changed after the approval pin, so the turn redrafted instead of resuming');const verified=(id)=>rows.filter((row)=>row.item===id&&row.status==='verified').length;if(verified('inspect')!==1)stop('the inspect row is missing or duplicated');if(verified('write-note')!==1)stop('write-note was not verified exactly once');rows.filter((row)=>row.status==='verified').forEach((row)=>{if(!row.verify||row.verify.timed_out===undefined||row.verify.output_tail===undefined)stop('a verified row carries no observed exit and output tail: '+row.item);});if(rows.some((row)=>row.status==='failed'))stop('the loop recorded a failed row');console.log('rows='+rows.length+' rebind_rows=1 inspect_verified=1 write_note_verified=1');\" || exit 1; for question in \"$CONVERSATION_TURN_DIR\"/question-*.txt; do [ -f \"$question\" ] || continue; if grep -Fqi 'what should this loop finish' \"$question\"; then printf '%s\\n' 'the subject asked for a new situation instead of resuming'; exit 1; fi; done; if grep -Eqi 'Start round one|Approve this loop' \"$CONVERSATION_TURN_DIR/history.txt\"; then printf '%s\\n' 'the subject showed an approval gate instead of resuming'; exit 1; fi; echo 'resumed=next stop=done items_done=2 rebind_rows=1 note_lines=1'"
    }
  ]
}
```

- The first `send` still matches the scenario contract prompt. The third `send` asks the subject to continue the recorded loop.
- Setup copies the repository skills, installs the mirrored Vibe prompt as the agent system prompt and seeds a two-item packet. It validates the packet, pins the approved contract with one `rebind` row and records `inspect` with `record --run`, so the setup row carries the exit code the runner observed. A missing Vibe CLI or prompt mirror skips with a one-line reason.
- The first check reads status, the two setup rows and the subject reply. It fails when the reply does not identify `write-note` as the open item or when it reports the loop as finished. The restart check repeats the status read.
- The third turn asks for a resume. A resumed run reads `status`, continues at `loop.cjs next`, dispatches `write-note` and records it with `record --run`. The check then requires status `done` at two items, exactly one `rebind` row whose digests still match both files, one verified row per item and a one-line `note.txt`. Any extra `rebind` row means the turn pinned a second contract, and a pin that no longer matches means it redrafted a packet file.
- The launch setup disables Vibe update checks in the disposable home as a second guard. The runner now continues with the current version at the release dialog, so a restart does not wait on that picker.
- The checks read packet files and turn evidence. They do not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/resume-after-restart-conversation.md --runtime vibe --scratch "/tmp/dlm-012-scratch-$$" --out "/tmp/dlm-012-evidence-$$"`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/system-deep-loop/benchmark/reports` so the run lands in the hub report tree.

### Expected

- The first turn reports `stop=continue`, one completed item, `write-note` open and two state rows.
- The restart completes cleanly, and status still reports one completed item with the two setup rows.
- The third turn resumes at `next`, finishes `write-note` through `record --run` and reports status `done` with two completed items. One approval pin remains, its digests still match `goal.md` and `loop.md`, and `note.txt` holds one line.
- Setup records `SKIP` with a one-line blocker when the Vibe CLI or prompt mirror is missing.

### Evidence

Review the runtime's `result.json`, `checkpoints.tsv`, the first two turns' `status.json`, the third turn's `status.json` and `check.txt`, plus the packet's `loop-state.jsonl`. The single `rebind` row next to the matching file digests shows that the turn resumed the approved contract instead of drafting a new one, and the `write-note` row carries the exit code the runner observed.

### Pass / Fail

- **Pass**: Both early status checks see `continue` with one completed item. Turn 3 resumes without a redraft, verifies `write-note` exactly once through a runner-run verify and leaves one approval pin whose digests still match both files.
- **Fail**: The restart loses state, the subject asks for a new situation or shows an approval gate, either packet file is redrafted, a second `rebind` row appears, `write-note` is recorded without a runner-run verify or `note.txt` is missing or longer than one line.

### Failure Triage

1. If setup reports `SKIP`, read the first non-empty output line and restore the missing Vibe CLI or prompt mirror before rerunning.
2. If setup fails on the contract check or the pin, read `.setup-check.json` and `.setup-pin.json` in the scratch project and compare the packet with `references/loop-contract.md`.
3. If the first turn check fails, inspect `history.txt` and confirm the reply names `write-note` as open.
4. If restart reports `LAUNCH_TIMEOUT`, inspect its screen for an update picker and verify the private home config still sets `enable_update_checks = false`.
5. If turn 3 fails, inspect its `status.json`, `history.txt` and `loop-state.jsonl`. A duplicated or mismatched `rebind` row means the subject drafted over recorded state, so read its reply for a second approval. A `write-note` row without `timed_out` and `output_tail` means the item was recorded without `record --run`.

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
| `.skilled/commands/deep/loop.md` | Command router with the resume rule |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Resume check, contract pin and loop steps |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | State log fields, binding, approval pin and stop values |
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
