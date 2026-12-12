---
title: "Setup and result presentation"
description: "Defines the setup prompt, approval display and result lines an operator sees."
trigger_phrases:
  - "Setup and result presentation"
  - "deep loop setup prompt"
  - "deep loop result display"
  - "round line"
version: 1.0.1.0
---

# Setup and result presentation

## 1. OVERVIEW

Defines the setup prompt, approval display and result lines an operator sees.

The presentation contract is the source of truth for visible wording. The command router owns mode selection and asset loading, and the workflow owns execution. The presentation file owns the prompts, the approval display and the result lines an operator reads.

---

## 2. HOW IT WORKS

### Setup Prompt

For `:confirm` or no suffix, the consolidated prompt asks for the situation, the owning spec folder and the execution mode in one reply. A loop lives in a packet, so the folder question has no skip option. The situation question is omitted when the input gate already bound it, and the mode question is omitted when a suffix is attached. A packet whose recorded loop still matches its contract is resumed before any prompt is shown, so no setup question and no approval display appear for it.

For `:auto`, no prompt is shown. The presentation table resolves the situation, folder and mode, and a targeted question appears only for a field the table cannot fill. An unresolved field prints the auto fail-fast display with the missing field name.

### Approval And Round Display

In `:confirm`, the approval display shows the drafted `Loop:` row, the complete `loop.md` and the approve, edit or cancel question. Approval is followed by the contract pin, so the digests on screen are the ones later records are checked against. After each `next` call, the round line prints the round number, the count of ready items and the stop value exactly as the runner returned them.

### Result Displays

The result displays cover four outcomes. A `done` stop prints the success display. A `no_progress` or `capped` stop with open P0 or P1 findings prints the stopped-with-open-findings display and names the no-progress exit the goal row declares. Contract refused covers a runner exit 1 that wrote no row, whether the contract, the binding or the stop state was refused, and it names the repair. Item failed covers an existing row whose verify did not pass, and it prints the exit code and output tail the runner observed with the recovery path. A cancellation before round one prints the cancelled display. The workflow never derives or rounds a value the runner printed, and it never merges the two failure displays.

### Next Steps

The next-step table suggests `/speckit:save` after a `done` stop, a new `:confirm` loop with the open findings as its situation after a stopped-with-findings close and a repaired `:confirm` loop when the runner refused the contract. An Item failed close suggests `record --run` once the fix is in, because that record is what clears the failed row. An interactive run ends with one next-step prompt.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Presentation | Owns the setup prompt, approval display, result displays and next-step suggestions. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Supplies the values the result displays print. |
| `.skilled/commands/deep/loop.md` | Command | Routes visible output to the presentation contract. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Exercises the runner output values the presentation displays. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/stop-and-status/status-stop-values.md` | Manual playbook | Produces the done and no-progress status values the result displays render. |

---

## 4. SOURCE METADATA

- Group: Command surface
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `command-surface/setup-and-result-presentation.md`

Related references:
- [deep-loop-command.md](deep-loop-command.md) - The command and its owned assets.
- [execution-modes.md](execution-modes.md) - The mode that decides which displays appear.
