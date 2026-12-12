---
description: "Build and run a bounded, verified loop nested in its packet: list, rotation or graph. Modes :auto, :confirm."
argument-hint: "<situation> [:auto|:confirm] [--spec-folder=PATH]"
allowed-tools: Read, Write, Edit, Bash, Grep, Glob, Task
---

# Deep Loop

Thin router for building and running a bounded, verified loop in its owning packet.

### MANDATORY INPUT GATE

- Read `$ARGUMENTS` with any `:auto` or `:confirm` suffix and every `--` flag removed. When nothing is left, `<situation>` is missing.
- A situation that names things the agent cannot read in the workspace is missing. A report, a decision, a list of findings, a file path or a prior result that is not there counts as missing even when the sentence reads clearly, so ask for it instead of inferring it.
- When `<situation>` is missing and the `:auto` suffix is attached, stop before mode routing and asset loading. Ask: "What should this loop finish? Reply with one sentence naming the work and how each item is checked." Wait for the reply.
- When `<situation>` is missing and `:confirm` or no suffix is attached, ask nothing here. Mode routing shows the consolidated setup prompt, which asks for the situation, the folder and the mode in one reply.
- Name the missing reference in the question when a situation arrived but its subject cannot be read, so the operator can supply it or correct it.
- Use only `$ARGUMENTS` or the operator's reply as `<situation>`. Never infer it from context, conversation history or open files. A resume binds no new situation: the recorded `goal.md` Loop row and `loop.md` carry the work.

## 1. ROUTER CONTRACT

- Bind `<situation>` through the mandatory input gate before anything else runs.
- Resume a recorded loop before drafting a new one. When `goal.md` carries the Loop row, `loop.md` exists, `loop-state.jsonl` exists and `loop.cjs status` exits 0, drafting and the confirmation gate are skipped.
- Resolve the owning spec folder through Gate 3. Treat `--spec-folder` as the candidate path when supplied.
- Keep `goal.md`, `loop.md` and `loop-state.jsonl` in that owning packet.
- The AI dispatches ready items. Never use `loop.cjs` as the executor or worker dispatcher.
- Do not load the workflow until the situation, owner folder and execution mode are resolved. A resume needs the owner folder and the mode only, because the recorded contract already names the work.

---

## 2. OWNED ASSETS

| Purpose | Asset |
|---------|-------|
| Packet route map | `.skilled/skills/system-deep-loop/deep-loop/ROUTER.md` |
| Packet loop contract | `.skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md` |
| Loop runner | `.skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs` |
| Presentation | `.skilled/commands/deep/assets/deep-loop-presentation.txt` |
| Workflow | `.skilled/commands/deep/assets/deep-loop.yaml` |

---

## 3. MODE ROUTING

1. Parse an attached `:auto` or `:confirm` suffix and bind the remaining arguments as workflow inputs.
2. Check the resolved owner folder for a recorded loop to resume. When `goal.md` has the Loop row, `loop.md` and `loop-state.jsonl` are both present and `loop.cjs status --packet <folder>` exits 0, skip the setup prompt and the confirmation gate, then load the workflow and continue at `step_get_next`.
3. With `:confirm` or no suffix and no resumable state, show the consolidated setup prompt from `.skilled/commands/deep/assets/deep-loop-presentation.txt` and wait for the choice.
4. Load `.skilled/skills/system-deep-loop/SKILL.md`, then `.skilled/skills/system-deep-loop/deep-loop/SKILL.md`.
5. Follow the packet's `ROUTER.md` and load its `references/loop-contract.md` leaf on every invocation.
6. Load `.skilled/commands/deep/assets/deep-loop.yaml` and follow its steps with the resolved inputs.
7. Stop and report a missing resource or unresolved owner folder. Do not substitute another workflow and do not draft over recorded state. A `status` refusal that names a changed contract is reported as Contract refused, never as a resume.

---

## 4. EXECUTION TARGETS

| Mode | Target |
|------|--------|
| `:auto` | `.skilled/commands/deep/assets/deep-loop.yaml` with `execution_mode: auto` |
| `:confirm` | `.skilled/commands/deep/assets/deep-loop.yaml` with `execution_mode: confirm` |

---

## 5. PRESENTATION BOUNDARY

The following content lives only in `.skilled/commands/deep/assets/deep-loop-presentation.txt`:

- the consolidated setup prompt and the auto fail-fast display
- the `:confirm` approval display of the drafted Loop row and `loop.md`
- the Contract refused display and the Item failed display, which stay separate
- the round line, the result displays, the examples and the next-step suggestions

Read that asset before showing any prompt or result. In `:auto`, continue to the first round after `loop.cjs check` passes. Stop after three failed `:auto` contract checks and report Contract refused instead of drafting a fourth version.

---

## 6. WORKFLOW SUMMARY

The workflow resumes a packet whose recorded state still matches its contract. Otherwise it drafts and checks the loop and applies the confirmation gate when selected. It then dispatches ready items through the AI and records each item with `loop.cjs record --run`, so the runner runs the declared verify from the project root, stores the exit code it observed with a short output tail and appends the verified or failed row itself. The workflow never reports an exit code it did not observe and never records a self-reported success. It closes by reporting the runner's stop value, reason, open_items and findings as printed, keeping Contract refused apart from Item failed. When stop is `no_progress` or `capped` with open P0 or P1 findings, it carries out the goal.md Loop row's no-progress exit instead of reporting the loop as finished.
