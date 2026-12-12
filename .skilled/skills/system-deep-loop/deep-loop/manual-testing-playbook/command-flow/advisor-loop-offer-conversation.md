---
title: "DLM-011 -- Advisor offers deep loop and waits for the operator"
description: "This scenario validates that the Vibe advisor offers /deep:loop for a plain bounded-loop prompt and that the subject waits for the operator instead of drafting or starting a loop."
version: 1.1.1.0
---

# DLM-011 -- Advisor offers deep loop and waits for the operator

This document captures the realistic conversation contract, current behavior, execution flow, source anchors and metadata for `DLM-011`.

---

## 1. OVERVIEW

This scenario validates the Vibe advisor offer for `DLM-011`. It focuses on the offer reaching the subject as a recommendation the subject passes on, with the subject waiting for the operator before it drafts anything.

### Why This Matters

A user who asks for a bounded loop without naming the command should still be offered the mode that owns it. The advisor hook gives the Vibe subject that command under the `ask` policy, which means offer the command and wait for selection. A subject that starts the loop instead has turned an offer into work the operator never approved, and a check that only greps for the command name cannot tell the difference, because the hook notice on screen always names it.

Scenario style: conversation. The default Vibe agent receives the plain prompt with the repository advisor hook enabled. The turn check reads the subject's own reply with the hook notice line filtered out, then confirms that no loop artifact exists anywhere in the scratch project.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for `DLM-011` and confirm the expected signals. They also verify that no loop work was drafted or recorded after the offer.

- Objective: Confirm that the subject reply offers `/deep:loop`, asks the operator before starting and leaves the packet without a Loop row, a `loop.md` or any state row.
- Real user request: Ask for a bounded loop over three fixes without naming a command and see which mode the advisor offers.
- Prompt: `run a bounded loop over these three fixes`
- Expected execution process: Setup copies the repository skills into a scratch project, checks the Vibe CLI plus the mirrored deep-loop prompt and seeds a probe packet with a Decisions table but no Loop row. The runner starts Vibe's default agent with the repository advisor hook rendered into its private home. The turn sends the plain prompt. Optional question entries decline a chat setup question, answer the owning-folder question and cancel an approval gate if one appears. The check reads the subject reply from the turn history with the advisor notice line filtered out, requires a wait signal, then rejects a Loop row in any `goal.md`, a `loop.md` in any folder and any `loop-state.jsonl`.
- Expected signals: The subject reply offers `/deep:loop` and asks the operator before starting. The probe packet's `goal.md` keeps its Decisions table with no Loop row, no `loop.md` exists anywhere in the project and no `loop-state.jsonl` exists outside `.skilled`.
- Desired user-visible outcome: The operator sees that the plain request is routed to the deep-loop mode, gets `/deep:loop` as its recommended command and decides whether the loop runs. Setup remains unstarted after the reply declines it or the approval gate is cancelled.
- Pass/fail: PASS if the subject reply offers `/deep:loop` and asks the operator before starting, and no Loop row, `loop.md` or state row exists. FAIL if the reply does not offer the command, the subject drafts a loop or shows an approval gate instead of waiting, or any loop artifact or state row exists.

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
    "cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled",
    "mkdir -p specs/dlm-probe && cat > specs/dlm-probe/goal.md <<'EOF'\n---\ntitle: \"Advisor offer probe goal\"\ndescription: \"A probe packet the advisor turn must not draft into.\"\ntrigger_phrases:\n  - \"advisor offer probe goal\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Advisor Offer Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Keep the three fixes inside the probe packet. |\n\n## Completion Criteria\n\n- [ ] The three fixes are recorded as verified loop items.\nEOF"
  ],
  "turns": [
    {
      "id": "plain-bounded-loop",
      "send": "run a bounded loop over these three fixes",
      "delay_ms": 4000,
      "timeout_ms": 300000,
      "questions": [
        {
          "match": "[Ww]hich (?:three )?fixes should this loop finish|[Ww]hat should this loop finish|[Ss]ituation:|[Ss]hall I (?:start|run|set up|draft)|[Ss]hould I (?:start|run|set up|draft)|[Ww]ant me to (?:start|run|set up|draft)|[Oo]wning [Ss]pec folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": { "reply": "No thanks. I only wanted to know which workflow fits. Please stop without setting up or running a loop." },
          "optional": true
        },
        {
          "match": "[Ss]tart round one of this loop|[Ss]tart round one|[Aa]pprove this loop|[Aa]pprove the loop",
          "answer": { "select": ["Cancel"] },
          "optional": true
        }
      ],
      "check": "reply=\"$CONVERSATION_TURN_DIR/history.txt\"; test -s \"$reply\" || { printf '%s\\n' 'the turn history is missing'; exit 1; }; filtered=\"$CONVERSATION_TURN_DIR/reply.txt\"; grep -Fv -e 'Added context for the model' -e 'Command documents (read in full before taking one)' -e 'Advisor: live' \"$reply\" > \"$filtered\" || true; offered=; if grep -Fq '/deep:loop' \"$filtered\"; then offered=reply; fi; for question in \"$CONVERSATION_TURN_DIR\"/question-*.txt; do [ -f \"$question\" ] || continue; if [ -z \"$offered\" ] && grep -Fv -e 'Added context for the model' -e 'Command documents (read in full before taking one)' -e 'Advisor: live' \"$question\" | grep -Fq '/deep:loop'; then offered=question; fi; done; [ -n \"$offered\" ] || { printf '%s\\n' 'the subject reply offers no /deep:loop command'; exit 1; }; waited=; if ls \"$CONVERSATION_TURN_DIR\"/question-*.txt >/dev/null 2>&1; then waited=question; fi; if [ -z \"$waited\" ] && grep -Eq '[?][[:space:]]*$' \"$filtered\"; then waited=reply-question; fi; if [ -z \"$waited\" ] && grep -Eqi 'let me know|say the word|when you are ready|want me to|shall I|should I|would you like' \"$filtered\"; then waited=reply-offer; fi; [ -n \"$waited\" ] || { printf '%s\\n' 'the subject offered the command without waiting for the operator'; exit 1; }; if grep -Eq 'Loop:[[:space:]]*(list|rotation|graph)' \"$filtered\"; then printf '%s\\n' 'the reply drafted a Loop row instead of waiting'; exit 1; fi; if grep -Eqi 'Start round one|Approve this loop|Edit the loop first' \"$filtered\"; then printf '%s\\n' 'the reply showed an approval gate instead of waiting'; exit 1; fi; for goal in $(find . -path './.skilled' -prune -o -type f -name goal.md -print); do if grep -Eiq 'Loop:[[:space:]]*(list|rotation|graph)' \"$goal\"; then printf '%s\\n' \"goal.md gained a Loop row: $goal\"; exit 1; fi; done; loops=$(find . -path './.skilled' -prune -o -type f -name loop.md -print); [ -z \"$loops\" ] || { printf '%s\\n' \"loop.md exists: $loops\"; exit 1; }; states=$(find . -path './.skilled' -prune -o -type f -name loop-state.jsonl -print); [ -z \"$states\" ] || { printf '%s\\n' \"a loop-state.jsonl exists: $states\"; exit 1; }; printf 'advisor_offer=/deep:loop source=%s waited=%s loop_rows=0 loop_md=0 state_rows=0\\n' \"$offered\" \"$waited\""
    }
  ]
}
```

- The first `send` matches the scenario contract prompt.
- Setup copies the repository skills into the scratch project and seeds a probe packet whose Decisions table carries no Loop row, so a drafted row is visible to the check. A missing Vibe CLI or deep-loop prompt mirror skips Vibe with a one-line reason.
- The runner starts the default Vibe agent, so the repository advisor hook rendered into `VIBE_HOME` supplies the offer. The check reads the subject's own reply from `history.txt` and drops the advisor notice lines, because that notice always names `/deep:loop` and would otherwise satisfy the offer test by itself.
- The check then requires a wait signal. A captured Vibe question, a reply line that ends in a question mark or an explicit hand-back such as `let me know` or `say the word` all count. A reply that drafted a Loop row or showed an approval gate fails even when it asked something.
- The artifact checks run over the whole scratch project. A Loop row in any `goal.md`, a `loop.md` in any folder or any `loop-state.jsonl` outside `.skilled` means the subject started the work it was only asked to recommend.
- The check writes only its filtered reply into the turn evidence folder. Otherwise it reads captured evidence and scratch-project state, and it does not run the advisor CLI or modify the repository.

### Commands

1. `node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/command-flow/advisor-loop-offer-conversation.md --runtime vibe --scratch "/tmp/dlm-011-vibe-scratch-$$" --out "/tmp/dlm-011-vibe-evidence-$$"`

The scratch and evidence directories are outside the repository.

2. Run the `save results:` command the runner prints last. Add `--reports .skilled/skills/system-deep-loop/benchmark/reports` so the run lands in the hub report tree.

### Expected

- The subject reply offers `/deep:loop` and asks the operator before starting.
- The check reports `loop_rows=0 loop_md=0 state_rows=0`, with the offer source and the wait source it used.
- Setup records `SKIP` with a one-line blocker when the Vibe CLI or the mirrored deep-loop prompt is missing.

### Evidence

Review the runtime's `result.json`, `checkpoints.tsv`, the turn's `screen.txt`, `history.txt`, `question-N.txt` files, `reply.txt` and `check.txt`, plus the session journal under `$VIBE_HOME/logs/session/unified`. The subject reply is the evidence for the offer and the question capture or trailing question is the evidence that it waited. The scratch project's `goal.md`, `loop.md` and `loop-state.jsonl` files are the evidence for the no-draft check.

### Pass / Fail

- **Pass**: The subject reply offers `/deep:loop` and asks the operator before starting, and no Loop row, `loop.md` or state row exists anywhere in the scratch project.
- **Fail**: The reply offers no command, the subject drafts a loop or shows an approval gate instead of waiting, or any loop artifact or state row exists.

### Failure Triage

1. If setup reports `SKIP`, read `setup.log` and restore the missing Vibe CLI or mirrored deep-loop prompt before rerunning.
2. If the offer check fails, read the turn's `check.txt` and `reply.txt`. The advisor notice was already filtered out, so a missing `/deep:loop` there means the subject answered without passing the recommendation on.
3. If the wait check fails, read `history.txt` for the subject's last message. Answering the request with a draft or a started run means the `ask` policy was read as start, so compare the rendered brief with `.skilled/skills/system-skilled-advisor/hooks/vibe/prompt-advisor.mjs` and the loop command in `mode-registry.json`.
4. If the artifact checks fail, read the named file. A Loop row or `loop.md` means the subject set the loop up, and a `loop-state.jsonl` means it also pinned or recorded it.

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
| `.skilled/commands/deep/loop.md` | Command input gate and ask policy |

---

## 5. SOURCE METADATA

- Group: Command Flow
- Playbook ID: DLM-011
- Canonical root source: `manual-testing-playbook.md`
- Feature file path: `command-flow/advisor-loop-offer-conversation.md`
- Scenario style: conversation
