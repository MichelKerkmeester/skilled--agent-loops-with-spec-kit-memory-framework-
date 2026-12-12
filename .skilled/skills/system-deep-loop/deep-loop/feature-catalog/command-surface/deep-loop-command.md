---
title: "Deep loop command"
description: "Routes a bounded loop request from /deep:loop into the packet that owns the work."
trigger_phrases:
  - "Deep loop command"
  - "/deep:loop"
  - "deep loop router"
  - "bounded loop request"
version: 1.0.1.0
---

# Deep loop command (/deep:loop)

## 1. OVERVIEW

Routes a bounded loop request from /deep:loop into the packet that owns the work.

The command is a thin router. It binds the situation, resolves the owning spec folder and selects the execution mode before it loads the mode skill and the loop workflow. The loop files live beside the goal that owns the work, not in a separate loop directory.

---

## 2. HOW IT WORKS

### Mandatory Input Gate

The command reads `$ARGUMENTS` with the mode suffix and every `--` flag removed. When nothing remains, the situation is missing. In `:auto`, the command stops before mode routing and asks one targeted question that names the work and how each item is checked. In `:confirm` or with no suffix, the consolidated setup prompt asks for the situation, the owner folder and the mode in one reply. The command never infers the situation from context, conversation history or open files.

### Owner And File Placement

The owning spec folder is resolved through the repository's Gate 3 process. A `--spec-folder` value is treated as the candidate path. `goal.md`, `loop.md` and `loop-state.jsonl` stay in that owning packet. The router does not load the workflow until the situation, owner folder and execution mode are resolved.

### Resume

Before it drafts, the router looks for a recorded loop. When `goal.md` carries the Loop row, `loop.md` and `loop-state.jsonl` are both present and `loop.cjs status` exits 0, the run resumes at `next` and skips the setup prompt, the draft step, the contract check and the approval gate. A resume writes no packet file and binds no new situation, because the recorded Loop row and `loop.md` already name the work. A `status` refusal that names a changed contract, or a different packet or worktree, is reported as Contract refused and never as a resume, and its repair is a `rebind` after the operator approves the edit or the move. In `:auto`, three failed contract checks stop the run as Contract refused instead of drafting a fourth version.

### Dispatch Boundary

The AI dispatches ready items. The router never uses `loop.cjs` as the executor or worker dispatcher. The runner checks the plan, selects ready work, runs an item's declared verify when it records that item and reports status, while the orchestrator performs the dispatch and reads the resulting diff. The workflow never reports an exit code it did not observe and never records a self-reported success.

### Asset Loading

The command loads `.skilled/skills/system-deep-loop/SKILL.md`, then `.skilled/skills/system-deep-loop/deep-loop/SKILL.md`. It follows the packet `ROUTER.md` and loads `references/loop-contract.md` on every invocation. It then loads the deep-loop workflow YAML and follows its steps with the resolved inputs. A missing resource or an unresolved owner folder stops the run and is reported instead of being replaced with another workflow.

---

## 3. SOURCE FILES

### Implementation

| File | Layer | Role |
|---|---|---|
| `.skilled/commands/deep/loop.md` | Command | Defines the mandatory input gate, mode routing and owned assets for `/deep:loop`. |
| `.skilled/commands/deep/assets/deep-loop.yaml` | Workflow | Owns the resume check, the draft, check, pin, dispatch, record and close steps the command runs. |
| `.skilled/commands/deep/assets/deep-loop-presentation.txt` | Presentation | Owns the setup prompt, approval display and result lines the operator sees. |
| `.skilled/skills/system-deep-loop/deep-loop/SKILL.md` | Skill contract | Defines how the assistant builds and runs the loop. |
| `.skilled/skills/system-deep-loop/deep-loop/ROUTER.md` | Router | Maps a loop intent to the loop contract leaf. |
| `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` | Contract | Defines the goal row, work table, state log, runner commands and stop conditions. |

### Validation And Tests

| File | Type | Role |
|---|---|---|
| `.skilled/skills/system-deep-loop/deep-loop/scripts/tests/loop.test.cjs` | Automated test | Exercises the workflow record --run command and the runner error exits the command relies on. |
| `.skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/contract-validation/check-contract-shapes.md` | Manual playbook | Checks that the command reaches a valid contract before work starts. |

---

## 4. SOURCE METADATA

- Group: Command surface
- Canonical catalog source: `feature-catalog.md`
- Feature file path: `command-surface/deep-loop-command.md`

Related references:
- [execution-modes.md](execution-modes.md) - Autonomous and approval-gated execution.
- [setup-and-result-presentation.md](setup-and-result-presentation.md) - Setup prompt and result displays.
