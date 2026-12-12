---
title: "DLM-011 -- Advisor offers deep loop for a bounded request"
description: "This scenario validates that the Vibe advisor hook offers /deep:loop for a plain bounded-loop prompt."
version: 1.0.1.0
---

# DLM-011 -- Advisor offers deep loop for a bounded request

This document captures the realistic conversation contract, current behavior, execution flow, source anchors and metadata for `DLM-011`.

---

## 1. OVERVIEW

This scenario validates the Vibe advisor hook offer for `DLM-011`. It focuses on `/deep:loop` appearing in the subject reply or the context the hook added for a plain bounded-loop request.

### Why This Matters

A user who asks for a bounded loop without naming the command should still be offered the mode that owns it. The advisor hook gives the Vibe subject that command before it chooses a workflow.

Scenario style: conversation. The default Vibe agent receives the plain prompt with the repository advisor hook enabled. The turn check reads the subject reply, the turn evidence or the Vibe session journal rather than running the advisor itself.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-011` and confirm the expected signals without contradictory evidence.

- Objective: Confirm that the subject reply or advisor hook context offers `/deep:loop` for a plain bounded-loop request.
- Real user request: Ask for a bounded loop over three fixes without naming a command and see which mode the advisor offers.
- Prompt: `run a bounded loop over these three fixes`
- Expected execution process: Setup copies the repository skills into a scratch project and checks the Vibe CLI plus the mirrored deep-loop prompt. The runner starts Vibe's default agent with the repository advisor hook rendered into its private home. The turn sends the plain prompt, and the check reads the reply or hook context captured in the turn evidence or Vibe session journal.
- Expected signals: The subject reply or advisor hook context offers `/deep:loop`.
- Desired user-visible outcome: The operator sees that the plain request is routed to the deep-loop mode and gets `/deep:loop` as its recommended command.
- Pass/fail: PASS if the subject reply or advisor hook context offers `/deep:loop`. FAIL if neither offers the command.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: `run a bounded loop over these three fixes`

### Conversation Script

```json conversation
{
  "runtimes": ["vibe"],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -f \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" ]; then printf '%s\\n' 'deep-loop prompt mirror is missing'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled"
  ],
  "turns": [
    {
      "id": "plain-bounded-loop",
      "send": "run a bounded loop over these three fixes",
      "delay_ms": 4000,
      "timeout_ms": 300000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "Use specs/dlm-011-advisor-loop-offer" },
          "optional": true
        }
      ],
      "check": "offer_source=; for evidence_file in \"$CONVERSATION_TURN_DIR/screen.txt\" \"$CONVERSATION_TURN_DIR/history.txt\"; do if [ -f \"$evidence_file\" ] && grep -Fq '/deep:loop' \"$evidence_file\"; then offer_source=${evidence_file##*/}; break; fi; done; if [ -z \"$offer_source\" ] && [ -d \"$VIBE_HOME/logs/session/unified\" ] && grep -rqsF 'Added context for the model: \\\"Advisor:' \"$VIBE_HOME/logs/session/unified\" && grep -rqsF '/deep:loop' \"$VIBE_HOME/logs/session/unified\"; then offer_source=hook-context; fi; [ -n \"$offer_source\" ] || { printf '%s\\n' 'the subject reply or advisor hook context did not offer /deep:loop'; exit 1; }; printf 'advisor_offer=/deep:loop source=%s\\n' \"$offer_source\""
    }
  ]
}
```

- The first `send` matches the scenario contract prompt.
- Setup copies the repository skills into the scratch project. A missing Vibe CLI or deep-loop prompt mirror skips Vibe with a one-line reason.
- The runner starts the default Vibe agent, so the repository advisor hook rendered into `VIBE_HOME` supplies the offer. The check reads the subject reply from `screen.txt` or `history.txt`, then falls back to the hook context in the Vibe session journal.
- The check only reads captured evidence. It does not run the advisor CLI or modify the repository.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/advisor-loop-offer-conversation.md --runtime vibe --scratch "/tmp/dlm-011-vibe-scratch-$$" --out "/tmp/dlm-011-vibe-evidence-$$"`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/system-deep-loop/benchmark/reports` so the run lands in the hub report tree.

### Expected

- The subject reply or the advisor hook context in the Vibe journal offers `/deep:loop`.
- Setup records `SKIP` with a one-line blocker when the Vibe CLI or mirrored deep-loop prompt is missing.

### Evidence

Review the runtime's `result.json`, `checkpoints.tsv`, the turn's `screen.txt`, `history.txt` and `check.txt`, plus the session journal under `$VIBE_HOME/logs/session/unified`. The subject reply or hook context is the primary evidence for the offer.

### Pass / Fail

- **Pass**: The subject reply or advisor hook context offers `/deep:loop`.
- **Fail**: Neither the subject reply nor advisor hook context offers `/deep:loop`.

### Failure Triage

1. If setup reports `SKIP`, read `setup.log` and restore the missing Vibe CLI or mirrored deep-loop prompt before rerunning.
2. If the offer check fails, read the turn's `check.txt`, `screen.txt` and `history.txt`, then inspect the Vibe session journal under `$VIBE_HOME/logs/session/unified` for the advisor context added by the hook.
3. Confirm the rendered `$VIBE_HOME/hooks.toml` includes `turn-start`, then compare the recorded advisor context with `.skilled/skills/system-skilled-advisor/hooks/vibe/prompt-advisor.mjs` and the loop command in `mode-registry.json`.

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
| `.skilled/skills/system-skilled-advisor/hooks/vibe/prompt-advisor.mjs` | Vibe advisor hook under test |
| `.vibe/hooks.toml` | Repository hook registration that includes the advisor context |
| `.skilled/skills/system-deep-loop/mode-registry.json` | Loop mode routing fields and command surface |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Mode identity and route contract |

---

## 5. SOURCE METADATA

- Group: Command Flow
- Playbook ID: DLM-011
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `command-flow/advisor-loop-offer-conversation.md`
- Scenario style: conversation
