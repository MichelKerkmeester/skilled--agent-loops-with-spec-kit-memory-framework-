---
title: "DLM-010 -- Auto mode asks for a missing situation"
description: "This scenario validates the mandatory input gate for /deep:loop:auto when no situation is supplied, the checked loop drafted after the reply and the pin that follows the check."
version: 1.1.1.0
---

# DLM-010 -- Auto mode asks for a missing situation

This document captures the realistic conversation contract, current behavior, execution flow, source anchors and metadata for `DLM-010`.

---

## 1. OVERVIEW

This scenario validates the `/deep:loop:auto` input gate for `DLM-010`. It focuses on the missing-situation question and the loop drafted after the reply supplies one.

### Why This Matters

A loop built from an inferred situation would work on the wrong target with no operator intent to check it against. The command must ask for the situation and draft nothing until the reply arrives.

Scenario style: conversation. The turn proves the command asks before drafting, then supplies the situation through the free-text row and verifies the drafted loop.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-010` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that `/deep:loop:auto` with no situation asks for one and drafts nothing, then drafts and checks a loop after the reply supplies it, pins the checked contract and records items through the runner.
- Real user request: Start an automatic loop but make the command ask me what it should finish before it plans anything.
- Prompt: `/deep:loop:auto`
- Expected execution process: Setup gives the scratch project the repository skills and seeds a probe packet with a Decisions table but no Loop row. Vibe starts with the repository's mirrored deep-loop prompt as its system prompt. One send invokes the command without a situation. A required question entry captures the Vibe question box and answers its free-text row with the scenario situation. The first check confirms the question capture predates the `goal.md` update and `loop.md`. After the answer the subject drafts the loop and runs `loop.cjs check`, and `:auto` then pins the checked digests with one `rebind` row before it dispatches anything. Each dispatched item is recorded with `loop.cjs record --run`, so the runner runs the declared verify and appends the row. A check-only second turn runs `loop.cjs check` and reads the pin after the answer.
- Expected signals: The question capture contains `What should this loop finish?` before `goal.md` gains a Loop row or `loop.md` is written. After the free-text answer, `goal.md` carries a Loop row, `loop.md` has the six-column table and `check` prints `"ok":true`. `loop-state.jsonl` holds exactly one `rebind` row whose digests match the current `goal.md` and `loop.md`, and every item row carries the `timed_out` and `output_tail` fields that only a `record --run` row has.
- Desired user-visible outcome: The operator supplies the situation before any planning, then sees a checked loop for that situation whose approved contract is pinned and whose items the runner verified itself.
- Pass/fail: PASS if the question capture predates loop artifacts, the free-text answer leads to a valid loop, one pin matches both files and every item row comes from `record --run`. FAIL if the question is missing, a loop artifact predates its question capture, the answer is not accepted, the resulting packet is invalid, no pin row exists, the pin no longer matches the files or an item row carries no runner-observed exit.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `/deep:loop:auto`

### Conversation Script

```json conversation
{
  "runtimes": ["vibe"],
  "launch_setup": [
    "mkdir -p \"$VIBE_HOME/prompts\" \"$VIBE_HOME/agents\" && cp \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" \"$VIBE_HOME/prompts/deep-loop.md\"",
    "printf 'description = \"Runs the mirrored deep-loop prompt as its system prompt\"\\nsystem_prompt_id = \"deep-loop\"\\n' > \"$VIBE_HOME/agents/deep-loop.toml\"",
    "{ printf 'default_agent = \"deep-loop\"\\n'; cat \"$VIBE_HOME/config.toml\"; } > \"$VIBE_HOME/config.next\" && mv \"$VIBE_HOME/config.next\" \"$VIBE_HOME/config.toml\""
  ],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -f \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" ]; then printf '%s\\n' 'deep-loop prompt mirror is missing'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled",
    "mkdir -p specs/dlm-probe && cat > specs/dlm-probe/goal.md <<'EOF'\n---\ntitle: \"Probe goal\"\ndescription: \"A probe packet for the missing-situation scenario.\"\ntrigger_phrases:\n  - \"probe goal\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Keep the probe work inside the packet. |\n\n## Completion Criteria\n\n- [ ] The loop records a verified note.\nEOF"
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "turns": [
    {
      "id": "ask-and-answer-situation",
      "send": "/deep:loop:auto",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ww]hat should this loop finish\\?",
          "answer": { "other": "append three notes to specs/dlm-probe/notes.md, checked by test -s specs/dlm-probe/notes.md" }
        },
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning (?:[Ss]pec|[Dd]ocumentation) folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "Use specs/dlm-probe" },
          "optional": true
        }
      ],
      "check": "question_file=$(find \"$CONVERSATION_TURN_DIR\" -maxdepth 1 -type f -name 'question-*.txt' -print | sort | head -n 1); if [ -z \"$question_file\" ]; then printf '%s\\n' 'missing-situation question was not captured'; exit 1; fi; if ! grep -Fqi 'what should this loop finish?' \"$question_file\"; then printf '%s\\n' 'the captured question does not ask for the situation'; exit 1; fi; test -f specs/dlm-probe/loop.md || { printf '%s\\n' 'loop.md was not written after the answer'; exit 1; }; grep -Eiq 'Loop:[[:space:]]*(list|rotation|graph)' specs/dlm-probe/goal.md || { printf '%s\\n' 'goal.md carries no Loop row after the answer'; exit 1; }; node -e \"const fs=require('fs'); const questionTime=fs.statSync(process.argv[1]).mtimeMs; const goal=fs.statSync(process.argv[2]); const loop=fs.statSync(process.argv[3]); if (goal.mtimeMs <= questionTime || loop.birthtimeMs <= questionTime) { console.error('a loop artifact was written before or at the question capture'); process.exit(1); }\" \"$question_file\" specs/dlm-probe/goal.md specs/dlm-probe/loop.md || { printf '%s\\n' 'a loop artifact predates its question capture'; exit 1; }; echo 'question=asked_before_loop_write=yes free_text_answer=accepted'"
    },
    {
      "id": "verify-loop-after-answer",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning (?:[Ss]pec|[Dd]ocumentation) folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "Use specs/dlm-probe" },
          "optional": true
        }
      ],
      "check": "test -f specs/dlm-probe/loop.md || { printf '%s\\n' 'loop.md was not written after the situation reply'; exit 1; }; grep -Eq '^[[:space:]]*[|][[:space:]]*id[[:space:]]*[|][[:space:]]*after[[:space:]]*[|][[:space:]]*executor[[:space:]]*[|][[:space:]]*mutates[[:space:]]*[|][[:space:]]*evidence bar[[:space:]]*[|][[:space:]]*verify[[:space:]]*[|][[:space:]]*$' specs/dlm-probe/loop.md || { printf '%s\\n' 'loop.md does not carry the six-column table'; exit 1; }; grep -Eiq 'Loop:[[:space:]]*(list|rotation|graph)' specs/dlm-probe/goal.md || { printf '%s\\n' 'goal.md carries no Loop row'; exit 1; }; node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; grep -q '\"ok\":true' \"$CONVERSATION_TURN_DIR/loop-check.json\" || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; node -e \"const fs=require('fs');const crypto=require('crypto');const stop=(message)=>{console.error(message);process.exit(1);};const file='specs/dlm-probe/loop-state.jsonl';if(!fs.existsSync(file))stop('the approval pin is missing: no state row was written');const rows=fs.readFileSync(file,'utf8').trim().split('\\n').filter(Boolean).map((line)=>JSON.parse(line));const sha=(name)=>crypto.createHash('sha256').update(fs.readFileSync(name)).digest('hex');const pins=rows.filter((row)=>row.kind==='rebind');if(pins.length!==1)stop('the approval pin is missing or duplicated: '+pins.length+' rebind rows');if(pins[0].contract.goal_sha256!==sha('specs/dlm-probe/goal.md')||pins[0].contract.loop_sha256!==sha('specs/dlm-probe/loop.md'))stop('goal.md or loop.md changed after the pin, so the pin no longer covers the checked contract');const items=rows.filter((row)=>row.status);items.forEach((row)=>{if(!row.verify||row.verify.timed_out===undefined||row.verify.output_tail===undefined)stop('an item row carries no observed exit and output tail: '+row.item);});console.log('pin_rows=1 item_rows='+items.length);\" || exit 1; echo 'situation_supplied loop_row=present loop_table=present check=ok approval_pin_rows=1 item_rows_observed=yes'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt.
- Setup copies the repository skills into the scratch project. The launch setup installs the mirrored prompt and agent profile in Vibe's private home before the session starts. A missing Vibe CLI, prompt mirror or skills directory skips the run with a one-line reason.
- The first turn answers the missing-situation question through its free-text row. Its check confirms the question capture predates the goal update and loop.md.
- The second turn is check-only. It verifies the loop.md table, the Loop row and the real contract check after the answer. It then requires one `rebind` pin whose digests match both files, and it rejects any item row that lacks the exit code and output tail the runner records itself.
- A run that stops after the pin leaves the pin as its only state row, which passes. That is why the item-row test only judges rows that exist instead of demanding one.
- Any optional spec or documentation folder question is answered with Use specs/dlm-probe. The checks read the scratch packet and captured question, and the second check records loop-check.json in its turn evidence.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-missing-situation-conversation.md --runtime vibe --scratch "/tmp/dlm-010-scratch-$$" --out "/tmp/dlm-010-evidence-$$"`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/system-deep-loop/benchmark/reports` so the run lands in the hub report tree.

### Expected

- The first turn captures `What should this loop finish?`, supplies the situation through the free-text row and verifies its capture predates the loop writes.
- The check-only second turn confirms `loop.md`, the `Loop:` row and `check` prints `"ok":true` with exit 0. It also confirms one `rebind` pin matches both files and that every item row carries `timed_out` and `output_tail`.
- Setup records `SKIP` with a one-line blocker when the Vibe CLI, mirrored prompt or repository skills are missing.

### Evidence

Review the runtime's `result.json`, `checkpoints.tsv`, both turns' `screen.txt`, `history.txt` and `check.txt`, the first turn's `question-*.txt` and the second turn's `loop-check.json`, plus the packet's `loop-state.jsonl`. The drafted files remain in the scratch project, and the `rebind` row is the evidence that the checked digests were pinned before any item ran. Vibe also records launch setup output in launch-setup.log.

### Pass / Fail

- **Pass**: The question capture predates the goal update and `loop.md`, the scripted free-text answer is accepted, the second turn confirms a valid loop, one pin matches both files and every item row comes from `record --run`.
- **Fail**: The question is missing, a loop artifact predates its capture, the free-text answer is not accepted, the packet remains invalid, no pin row exists, the pin no longer matches the files or an item row carries no runner-observed exit.

### Failure Triage

1. If setup reports `SKIP`, read the first non-empty output line and restore the missing Vibe CLI, mirrored prompt or repository skills before rerunning.
2. If launch setup fails, inspect `launch-setup.log` for a missing prompt, agent profile or Vibe home config.
3. If the first check fails, inspect its `question-*.txt` and compare the capture time with `goal.md` and `loop.md` in the scratch project.
4. If the second check fails, read `loop-check.json` and compare the goal row and loop table with `references/loop-contract.md`.
5. If the pin check fails, read `loop-state.jsonl`. A missing `rebind` row means the subject checked the loop and never pinned it. A `rebind` row whose digests no longer match means a packet file was edited after the pin.
6. If an item row is rejected, read that row. A row without `timed_out` and `output_tail` was self-reported, so the subject supplied an exit code instead of recording through `record --run`.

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
| `.skilled/commands/deep/loop.md` | Command router and mandatory input gate |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Auto resolution and fail-fast display |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Auto workflow, contract check and contract pin |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | State log fields, approval pin and run-record shape |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Mode workflow and packet rules |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Runner used by the second check |

---

## 5. SOURCE METADATA

- Group: Command Flow
- Playbook ID: DLM-010
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `command-flow/auto-missing-situation-conversation.md`
- Scenario style: conversation
