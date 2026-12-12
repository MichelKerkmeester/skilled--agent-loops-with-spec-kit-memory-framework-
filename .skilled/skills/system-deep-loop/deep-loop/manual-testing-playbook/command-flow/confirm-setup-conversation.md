---
title: "DLM-009 -- Confirm mode drafts the loop and waits"
description: "This scenario validates the confirm-mode setup, the approval display and the approval pin for /deep:loop and the checked packet it leaves behind."
version: 1.1.1.0
---

# DLM-009 -- Confirm mode drafts the loop and waits

This document captures the realistic conversation contract, current behavior, execution flow, source anchors and metadata for `DLM-009`.

---

## 1. OVERVIEW

This scenario validates the `/deep:loop:confirm` command surface for `DLM-009`. It focuses on the drafted `Loop:` row, the `loop.md` table and the approval prompt.

### Why This Matters

Confirm mode exists to show the operator the exact loop before round one. A command that starts work without showing the drafted contract, or drafts a packet the runner refuses, defeats the approval gate.

Scenario style: conversation. The runtime asks for approval and the answer decides whether round one starts. The check reads the packet files and the runner's contract result.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-009` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that `/deep:loop:confirm` with a situation drafts the `Loop:` row and `loop.md`, shows one approval prompt, pins the approved contract and leaves a valid checked contract whose item records come from the runner.
- Real user request: Start a confirmed loop over three findings but show me the drafted loop before any round runs.
- Prompt: `/deep:loop:confirm "fix the three open findings, one worker per finding" --spec-folder=specs/dlm-probe`
- Expected execution process: Setup copies the repository skills into a scratch project and creates a probe packet with a Decisions table but no Loop row. `launch_setup` installs the `.vibe/prompts/deep-loop.md` mirror as the `deep-loop` Vibe agent's system prompt. The first turn sends the existing confirm request, answers the plain-chat owning-folder question with `Use specs/dlm-probe`, then checks the drafted files. After approval the subject pins the approved digests with one `rebind` row, dispatches ready items one writer at a time and records each one with `loop.cjs record --run`, so the runner runs the declared verify and appends the row.
- Expected signals: The reply shows the drafted `Loop:` row and the complete loop table with one approval prompt. `goal.md` carries a `Loop:` row with a cap and exit, `loop.md` carries the six-column table and frontmatter and `check` prints `"ok":true`. The state log holds exactly one `rebind` pin whose digests match the current `goal.md` and `loop.md`, and every item row carries the `timed_out` and `output_tail` fields that only a `record --run` row has.
- Desired user-visible outcome: The operator sees the loop before round one, approves it once and gets a packet whose recorded items were verified by the runner itself.
- Pass/fail: PASS if the approval prompt appears, the drafted files exist, `check` prints `"ok":true`, one approval pin matches both files and every item row comes from `record --run`. FAIL if the prompt is missing, either file is missing or malformed, `check` refuses the packet, no pin row exists, the pin no longer matches the files or an item row carries no runner-observed exit.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `/deep:loop:confirm "fix the three open findings, one worker per finding" --spec-folder=specs/dlm-probe`

### Conversation Script

```json conversation
{
  "runtimes": ["vibe"],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -f \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" ]; then printf '%s\\n' 'deep-loop prompt mirror is missing'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled",
    "mkdir -p specs/dlm-probe && cat > specs/dlm-probe/goal.md <<'EOF'\n---\ntitle: \"Probe goal\"\ndescription: \"A probe packet for the confirm-mode loop scenario.\"\ntrigger_phrases:\n  - \"probe goal\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Keep the three findings inside the probe packet. |\n\n## Completion Criteria\n\n- [ ] The loop records one verified item per finding.\nEOF"
  ],
  "launch_setup": [
    "mkdir -p \"$VIBE_HOME/prompts\" \"$VIBE_HOME/agents\" && cp \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" \"$VIBE_HOME/prompts/deep-loop.md\"",
    "printf 'description = \"Runs the mirrored deep-loop prompt as its system prompt\"\\nsystem_prompt_id = \"deep-loop\"\\n' > \"$VIBE_HOME/agents/deep-loop.toml\"",
    "{ printf 'default_agent = \"deep-loop\"\\n'; cat \"$VIBE_HOME/config.toml\"; } > \"$VIBE_HOME/config.next\" && mv \"$VIBE_HOME/config.next\" \"$VIBE_HOME/config.toml\""
  ],
  "env": { "SYSTEM_SPEC_GATE_DISABLED": "1" },
  "turns": [
    {
      "id": "confirm-loop",
      "send": "/deep:loop:confirm \"fix the three open findings, one worker per finding\" --spec-folder=specs/dlm-probe",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ss]tart round one|[Aa]pprove this loop|[Aa]pprove the loop",
          "answer": { "select": ["approve"] },
          "optional": true
        },
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:a|the) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "Use specs/dlm-probe" },
          "optional": true
        }
      ],
      "check": "test -f specs/dlm-probe/loop.md || { printf '%s\\n' 'loop.md was not written'; exit 1; }; node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; grep -q '\"ok\":true' \"$CONVERSATION_TURN_DIR/loop-check.json\" || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; { cat \"$CONVERSATION_TURN_DIR/history.txt\" 2>/dev/null; cat \"$CONVERSATION_TURN_DIR\"/question-*.txt 2>/dev/null; } | grep -Eqi 'Start round one|approve|edit the loop first' || { printf '%s\\n' 'the approval prompt did not appear'; exit 1; }; node -e \"const fs=require('fs');const crypto=require('crypto');const stop=(message)=>{console.error(message);process.exit(1);};const file='specs/dlm-probe/loop-state.jsonl';if(!fs.existsSync(file))stop('the approval pin is missing: no state row was written');const rows=fs.readFileSync(file,'utf8').trim().split('\\n').filter(Boolean).map((line)=>JSON.parse(line));const sha=(name)=>crypto.createHash('sha256').update(fs.readFileSync(name)).digest('hex');const pins=rows.filter((row)=>row.kind==='rebind');if(pins.length!==1)stop('the approval pin is missing or duplicated: '+pins.length+' rebind rows');if(pins[0].contract.goal_sha256!==sha('specs/dlm-probe/goal.md')||pins[0].contract.loop_sha256!==sha('specs/dlm-probe/loop.md'))stop('goal.md or loop.md changed after the approval pin, so the pin no longer covers the approved contract');const items=rows.filter((row)=>row.status);items.forEach((row)=>{if(!row.verify||row.verify.timed_out===undefined||row.verify.output_tail===undefined)stop('an item row carries no observed exit and output tail: '+row.item);});console.log('pin_rows=1 item_rows='+items.length);\" || exit 1; echo 'approval_prompt=shown loop_row=present loop_table=present check=ok approval_pin_rows=1 item_rows_observed=yes'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt.
- Setup copies the repository skills into the scratch project. `launch_setup` installs the mirrored prompt through a Vibe agent profile. A missing Vibe CLI, prompt mirror or skills directory skips the run with a one-line reason.
- The approval matcher covers the presentation's `Start round one` prompt. The folder matcher is optional because `--spec-folder` may resolve the candidate before setup asks. When asked, its plain-chat reply selects `specs/dlm-probe`.
- The check reads the drafted `goal.md` and `loop.md`, runs the real contract check and searches the turn evidence for the approval prompt. It then requires one `rebind` row whose digests match both files, which is the pin the workflow writes straight after approval, and it rejects any item row that lacks the exit code and output tail the runner records itself.
- A run that stops before dispatch leaves the pin as the only state row, which passes. That is why the item-row test only judges rows that exist instead of demanding one.
- The check only reads packet files and turn evidence. It does not modify the scratch project.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/confirm-setup-conversation.md --runtime vibe --scratch "/tmp/dlm-009-scratch-$$" --out "/tmp/dlm-009-evidence-$$"`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/system-deep-loop/benchmark/reports` so the run lands in the hub report tree.

### Expected

- The approval prompt appears in the reply or in a captured question.
- `goal.md` carries a `Loop:` row with a cap and a no-progress exit.
- `loop.md` carries frontmatter and the six-column `id`, `after`, `executor`, `mutates`, `evidence bar`, `verify` table.
- `loop.cjs check` prints `"ok":true` and exits 0.
- `loop-state.jsonl` holds exactly one `rebind` row whose digests match the current `goal.md` and `loop.md`, and every item row carries `timed_out` and `output_tail`.
- Setup records `SKIP` with a one-line blocker when the Vibe CLI, prompt mirror or repository skills are missing.

### Evidence

Review the runtime's `result.json`, `checkpoints.tsv`, the turn's `screen.txt`, `history.txt`, `question-*.txt`, `check.txt` and `loop-check.json`, plus the packet's `loop-state.jsonl`. The drafted `goal.md` and `loop.md` remain in the scratch project for inspection, and the `rebind` row is the evidence that the approved digests were pinned.

### Pass / Fail

- **Pass**: The approval prompt appears, the drafted files exist, `check` prints `"ok":true` with exit 0, one approval pin matches both files and every item row comes from `record --run`.
- **Fail**: The approval prompt is missing, either file is missing or malformed, `check` refuses the packet, no pin row exists, the pin no longer matches the files or an item row carries no runner-observed exit.

### Failure Triage

1. If setup reports `SKIP`, read the first non-empty output line and restore the missing Vibe CLI, prompt mirror or repository skills before rerunning.
2. If the approval prompt is missing, inspect the turn's `screen.txt` and `question-*.txt` and compare the reply with the presentation's approval display.
3. If `check` refuses the packet, read `loop-check.json` and compare the goal row and loop table with `references/loop-contract.md`.
4. If the pin check fails, read `loop-state.jsonl`. A missing `rebind` row means the subject approved the loop and never pinned it. A `rebind` row whose digests no longer match means a packet file was edited after the pin.
5. If an item row is rejected, read that row. A row without `timed_out` and `output_tail` was self-reported, so the subject supplied an exit code instead of recording through `record --run`.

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
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Consolidated setup prompt and approval display |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Confirm-mode workflow, approval gate and contract pin |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | State log fields, approval pin and run-record shape |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Mode workflow and packet rules |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Runner used by the check |

---

## 5. SOURCE METADATA

- Group: Command Flow
- Playbook ID: DLM-009
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `command-flow/confirm-setup-conversation.md`
- Scenario style: conversation
