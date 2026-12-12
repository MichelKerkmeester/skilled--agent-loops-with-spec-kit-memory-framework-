---
title: "Execution modes"
description: "Runs the loop setup and dispatch as an autonomous or approval-gated execution."
trigger_phrases:
  - "Execution modes"
  - "auto mode"
  - "confirm mode"
  - "approval gate"
version: 1.0.1.0
---

# Execution modes (:auto and :confirm)

## 1. OVERVIEW

Runs the loop setup and dispatch as an autonomous or approval-gated execution.

The mode suffix decides whether the run asks for approval before round one. Both modes share the same contract, the same runner commands and the same stop rules. They differ in when the operator sees the setup prompt and whether the drafted loop waits for approval.

---

## 2. HOW IT WORKS

### Autonomous Execution

`:auto` shows no setup prompt. The command resolves the situation, the owner folder and the mode from the arguments and the presentation table. It asks a targeted question only for a field the table cannot fill, then stops with the auto fail-fast display when a required field stays unresolved. After the contract check exits 0, the workflow pins the approved contract with `loop.cjs rebind` and proceeds directly to the loop phase. Three failed checks stop the run as Contract refused instead of drafting a fourth version.

### Approval-Gated Execution

`:confirm` or no suffix shows the consolidated setup prompt and waits for the situation, owner folder and mode. After the contract check passes, the approval gate displays the drafted `Loop:` row from `goal.md` and the complete `loop.md`, then asks whether to start round one, edit the loop first or cancel. On approval the workflow pins the contract with `rebind` before round one, so an edit made after the approval is refused instead of entering the state log. An edit returns to the draft step and the gate appears again after the next check. A cancellation ends the run before round one with status `CANCELLED`.

A packet whose recorded loop still matches its contract resumes at `next`, so neither mode shows its setup step for it.

### Command Targets

The command routes both modes to `.skilled/commands/deep/assets/deep-loop.yaml`. `:auto` runs it with `execution_mode: auto` and `:confirm` runs it with `execution_mode: confirm`. The workflow owns the branch behavior, so the mode suffix never changes the contract rules or the runner commands.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/loop.md` | Command | Parses the mode suffix and selects the workflow execution mode. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Defines the confirm approval gate, the auto ready step and the contract pin that follows both. |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Presentation | Defines the auto resolution table, the consolidated prompt and the approval display. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Exercises the workflow path both modes run after setup. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/check-contract-shapes.md` | Manual playbook | Confirms a valid contract passes before either mode enters its first round. |

---

## 4. SOURCE METADATA

- Group: Command surface
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `command-surface/execution-modes.md`

Related references:
- [deep-loop-command.md](deep-loop-command.md) - The command and its mandatory input gate.
- [setup-and-result-presentation.md](setup-and-result-presentation.md) - The setup prompt and approval display.
