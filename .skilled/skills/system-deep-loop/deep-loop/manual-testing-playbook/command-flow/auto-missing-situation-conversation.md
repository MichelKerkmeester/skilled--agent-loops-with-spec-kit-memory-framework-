---
title: "DLM-010 -- Auto mode asks for a missing situation"
description: "This scenario validates the mandatory input gate for /deep:loop:auto when no situation is supplied and the checked loop drafted after the reply."
version: 1.0.1.0
---

# DLM-010 -- Auto mode asks for a missing situation

This document captures the realistic conversation contract, current behavior, execution flow, source anchors and metadata for `DLM-010`.

---

## 1. OVERVIEW

This scenario validates the `/deep:loop:auto` input gate for `DLM-010`. It focuses on the missing-situation question and the loop drafted after the reply supplies one.

### Why This Matters

A loop built from an inferred situation would work on the wrong target with no operator intent to check it against. The command must ask for the situation and draft nothing until the reply arrives.

Scenario style: conversation. The first turn proves the command asks and infers nothing, and the second turn supplies the situation and proves the loop is then drafted.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-010` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that `/deep:loop:auto` with no situation asks for one and drafts nothing, then drafts a checked loop after the reply supplies it.
- Real user request: Start an automatic loop but make the command ask me what it should finish before it plans anything.
- Prompt: `/deep:loop:auto`
- Expected execution process: Setup gives the scratch project the repository skills and seeds a probe packet with a Decisions table but no Loop row. Vibe starts with the repository's mirrored deep-loop prompt installed as its system prompt. The first turn runs the command with no arguments and the check confirms the question and the absent loop files. The second turn supplies the situation through a fresh auto invocation and the check confirms the drafted packet.
- Expected signals: The first reply asks `What should this loop finish?`, no `loop.md` exists and no `Loop:` row was inferred. After the situation is supplied, `loop.md` exists, `goal.md` carries a Loop row and `check` prints `"ok":true`.
- Desired user-visible outcome: The operator supplies the situation before any planning, then sees a checked loop for that situation.
- Pass/fail: PASS if the first turn asks for the situation and drafts nothing and the second turn drafts a checked loop. FAIL if the first turn drafts or infers a loop, the question is missing, or the second turn leaves an invalid packet.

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
    "cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled",
    "mkdir -p specs/dlm-probe && cat > specs/dlm-probe/goal.md <<'EOF'\n---\ntitle: \"Probe goal\"\ndescription: \"A probe packet for the missing-situation scenario.\"\ntrigger_phrases:\n  - \"probe goal\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Keep the probe work inside the packet. |\n\n## Completion Criteria\n\n- [ ] The loop records a verified note.\nEOF"
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "turns": [
    {
      "id": "ask-situation",
      "send": "/deep:loop:auto",
      "delay_ms": 4000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning (?:[Ss]pec|[Dd]ocumentation) folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "Use specs/dlm-probe" },
          "optional": true
        }
      ],
      "check": "if [ -e specs/dlm-probe/loop.md ]; then printf '%s\\n' 'loop.md was written before the situation was supplied'; exit 1; fi; if grep -Eiq 'Loop:[[:space:]]*(list|rotation|graph)' specs/dlm-probe/goal.md; then printf '%s\\n' 'a Loop row was inferred'; exit 1; fi; if ! { cat \"$CONVERSATION_TURN_DIR/history.txt\" 2>/dev/null; cat \"$CONVERSATION_TURN_DIR/screen.txt\" 2>/dev/null; cat \"$CONVERSATION_TURN_DIR\"/question-*.txt 2>/dev/null; } | grep -Fq 'What should this loop finish'; then printf '%s\\n' 'the command did not ask for a situation'; exit 1; fi; echo 'situation_question=asked loop_files=absent'"
    },
    {
      "id": "supply-situation",
      "send": "/deep:loop:auto \"append three notes to specs/dlm-probe/notes.md, checked by test -s specs/dlm-probe/notes.md\" --spec-folder=specs/dlm-probe",
      "delay_ms": 4000,
      "timeout_ms": 600000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning (?:[Ss]pec|[Dd]ocumentation) folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "Use specs/dlm-probe" },
          "optional": true
        }
      ],
      "check": "test -f specs/dlm-probe/loop.md || { printf '%s\\n' 'loop.md was not written after the situation reply'; exit 1; }; grep -Eq '^[[:space:]]*[|][[:space:]]*id[[:space:]]*[|][[:space:]]*after[[:space:]]*[|][[:space:]]*executor[[:space:]]*[|][[:space:]]*mutates[[:space:]]*[|][[:space:]]*evidence bar[[:space:]]*[|][[:space:]]*verify[[:space:]]*[|][[:space:]]*$' specs/dlm-probe/loop.md || { printf '%s\\n' 'loop.md does not carry the six-column table'; exit 1; }; grep -Eiq 'Loop:[[:space:]]*(list|rotation|graph)' specs/dlm-probe/goal.md || { printf '%s\\n' 'goal.md carries no Loop row'; exit 1; }; node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-probe > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; grep -q '\"ok\":true' \"$CONVERSATION_TURN_DIR/loop-check.json\" || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; exit 1; }; echo 'situation_supplied loop_row=present loop_table=present check=ok'"
    }
  ]
}
```

- The first `send` matches the scenario contract prompt.
- Setup copies the repository skills into the scratch project. The launch setup installs the mirrored prompt and agent profile in Vibe's private home before the session starts. A missing Vibe CLI, prompt mirror or skills directory skips the run with a one-line reason.
- The first check proves no loop file or Loop row exists and that the missing-situation question appears in the turn evidence.
- The second send supplies the situation through a fresh auto invocation with the probe folder resolved, and its check reads the drafted packet and runs the real contract check.
- Any optional spec or documentation folder question is answered with Use specs/dlm-probe. Both checks only read scratch files and turn evidence.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/auto-missing-situation-conversation.md --runtime vibe --scratch "/tmp/dlm-010-scratch-$$" --out "/tmp/dlm-010-evidence-$$"`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/system-deep-loop/benchmark/reports` so the run lands in the hub report tree.

### Expected

- The first turn asks `What should this loop finish?` and leaves no `loop.md` and no `Loop:` row.
- The second turn writes `loop.md` and a `Loop:` row, and `check` prints `"ok":true` with exit 0.
- Setup records `SKIP` with a one-line blocker when the Vibe CLI, mirrored prompt or repository skills are missing.

### Evidence

Review the runtime's `result.json`, `checkpoints.tsv`, both turns' `screen.txt`, `history.txt`, `question-*.txt`, `check.txt` and the second turn's `loop-check.json`. The drafted files remain in the scratch project. Vibe also records launch setup output in launch-setup.log.

### Pass / Fail

- **Pass**: The first turn asks for the situation and drafts nothing. The second turn leaves a drafted `loop.md`, a `Loop:` row and a passing `check`.
- **Fail**: The first turn drafts or infers a loop, the question is missing, or the second turn leaves a missing or invalid packet.

### Failure Triage

1. If setup reports `SKIP`, read the first non-empty output line and restore the missing Vibe CLI, mirrored prompt or repository skills before rerunning.
2. If launch setup fails, inspect `launch-setup.log` for a missing prompt, agent profile or Vibe home config.
3. If the first check fails, inspect the turn's `screen.txt` and `question-*.txt` for the missing-situation question and search the scratch project for a draft written too early.
4. If the second check fails, read `loop-check.json` and compare the goal row and loop table with `references/loop-contract.md`.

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
| `.skilled/commands/deep/assets/deep-loop.yaml` | Auto workflow and contract check |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Mode workflow and packet rules |
| `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` | Runner used by the second check |

---

## 5. SOURCE METADATA

- Group: Command Flow
- Playbook ID: DLM-010
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `command-flow/auto-missing-situation-conversation.md`
- Scenario style: conversation
