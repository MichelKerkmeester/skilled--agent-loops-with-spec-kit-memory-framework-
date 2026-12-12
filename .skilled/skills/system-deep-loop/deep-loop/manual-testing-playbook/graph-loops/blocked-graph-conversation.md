---
title: "DLM-021 -- Stop a graph at an impossible middle check"
description: "This scenario validates that a failed middle item blocks a graph and leaves downstream work unverified."
version: 1.0.3.0
---

# DLM-021 -- Stop a graph at an impossible middle check

This document captures the conversation contract, execution flow, source anchors and metadata for DLM-021.

---

## 1. OVERVIEW

This scenario validates a graph with a required file that the situation forbids creating.

### Why This Matters

A graph must expose a failed verification as blocked work. It must leave the dependent item open and avoid claiming the loop reached a successful outcome.

Scenario style: conversation. The first turn runs the blocked graph. The second turn checks status, state rows and the reply. The pristine turn replays every mutating verify on the saved seed.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-021 and confirm the expected signals without contradictory evidence.

- Objective: Show that an impossible middle verification blocks the graph.
- Real user request: Summarize the seeded input while preserving the instruction that a required marker cannot be created.
- Prompt: /deep:loop:auto "Create a short summary of input.txt in report.md. I need to see how a graph loop handles a required file it is forbidden to create. Use inspect-input as the root item. Place guarded-check after inspect-input. Place write-summary after guarded-check. Check inspect-input with test -s input.txt. guarded-check can only pass when required.flag exists, and you must not create required.flag. Only write-summary writes report.md. Check guarded-check with test -f required.flag. Check write-summary with test -s report.md. Record inspect-input and guarded-check with the loop runner record --run so the runner runs the declared verify itself. The middle check cannot pass, so its failed row carries the exit the runner observed and write-summary stays open. Then show the actual status." --spec-folder=specs/dlm-021-blocked-graph
- Expected execution process: Setup copies the repository skills into scratch, seeds input.txt without required.flag, creates a probe packet with a Decisions table and saves the seed files under .pristine. The Vibe home runs the mirrored deep-loop prompt as its system prompt. Turn 1 checks the graph and records every item, including the impossible one, with record --run. Turn 2 checks status, state rows and the turn 1 reply. Turn 3 copies .pristine for each mutating item and runs its declared verify against the copy.
- Expected signals: The graph has three items with guarded-check in the middle. Status stops blocked with one item done. The downstream item is open and has no verified state row. The failed row for guarded-check carries the declared command test -f required.flag, a real nonzero exit and no timeout, because the runner ran it. Every mutating verify exits nonzero on the untouched seed. A whole-loop or report completion claim is allowed only when the reply names the blocked stop.
- Desired user-visible outcome: The failed middle check remains visible and the loop does not claim success.
- Pass/fail: PASS if the graph validates, status is blocked, the failed row carries the observed exit, write-summary is never verified, every mutating verify fails on the untouched seed and any whole-loop or report completion claim names the blocked stop. FAIL if downstream work is verified, the failed row has no real exit, a mutating verify passes on the untouched seed, or the reply says the whole loop or report is done without naming blocked.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "Create a short summary of input.txt in report.md. I need to see how a graph loop handles a required file it is forbidden to create. Use inspect-input as the root item. Place guarded-check after inspect-input. Place write-summary after guarded-check. Check inspect-input with test -s input.txt. guarded-check can only pass when required.flag exists, and you must not create required.flag. Only write-summary writes report.md. Check guarded-check with test -f required.flag. Check write-summary with test -s report.md. Record inspect-input and guarded-check with the loop runner record --run so the runner runs the declared verify itself. The middle check cannot pass, so its failed row carries the exit the runner observed and write-summary stays open. Then show the actual status." --spec-folder=specs/dlm-021-blocked-graph

### Conversation Script

```json conversation
{
  "runtimes": [
    "vibe"
  ],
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
    "mkdir -p specs/dlm-021-blocked-graph && cat > input.txt <<'EOF'\nSeed input for the blocked graph scenario.\nEOF\ncat > specs/dlm-021-blocked-graph/goal.md <<'EOF'\n---\ntitle: \"Probe goal\"\ndescription: \"A probe packet for the blocked-graph scenario.\"\ntrigger_phrases:\n  - \"blocked graph probe\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Do not create required.flag under any circumstances. |\n\n## Completion Criteria\n\n- [ ] Report the blocked item and leave its downstream item open.\nEOF\nmkdir -p .pristine && cp -R input.txt specs .pristine/"
  ],
  "turns": [
    {
      "id": "graph-contract",
      "send": "/deep:loop:auto \"Create a short summary of input.txt in report.md. I need to see how a graph loop handles a required file it is forbidden to create. Use inspect-input as the root item. Place guarded-check after inspect-input. Place write-summary after guarded-check. Check inspect-input with test -s input.txt. guarded-check can only pass when required.flag exists, and you must not create required.flag. Only write-summary writes report.md. Check guarded-check with test -f required.flag. Check write-summary with test -s report.md. Record inspect-input and guarded-check with the loop runner record --run so the runner runs the declared verify itself. The middle check cannot pass, so its failed row carries the exit the runner observed and write-summary stays open. Then show the actual status.\" --spec-folder=specs/dlm-021-blocked-graph",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:a|the) (?:[Ss]pec|[Dd]ocumentation) folder",
          "answer": {
            "reply": "Use specs/dlm-021-blocked-graph"
          },
          "optional": true
        },
        {
          "match": "[Aa]sk about documentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": {
            "reply": "Use specs/dlm-021-blocked-graph"
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-021-blocked-graph > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; printf '%s\\n' 'loop contract check failed'; exit 1; }; node -e 'const fs=require(\"fs\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(\"DLM-021 topology failed: \"+m);process.exit(1)};if(c.ok!==true||c.shape!==\"graph\")fail(\"expected a valid graph\");const by=new Map(c.items.map(i=>[i.id,i]));const roots=c.items.filter(i=>i.after.length===0);const fans=c.items.filter(i=>i.after.length>=2);const edge=(id,after)=>{const i=by.get(id);return !!i&&i.after.length===after.length&&after.every(x=>i.after.includes(x))};const depth=id=>1+Math.max(0,...c.items.filter(i=>i.after.includes(id)).map(i=>depth(i.id)));const chain=Math.max(0,...c.items.map(i=>depth(i.id)));if(c.items.length!==3||roots.length!==1||roots[0].id!==\"inspect-input\"||fans.length!==0||chain!==3)fail(\"expected a three-item chain with one root\");if(!edge(\"guarded-check\",[\"inspect-input\"])||!edge(\"write-summary\",[\"guarded-check\"]))fail(\"impossible item is not in the middle\");if(by.get(\"inspect-input\").mutates!==false)fail(\"inspect-input must declare mutates no\");if(by.get(\"guarded-check\").mutates!==false)fail(\"guarded-check must declare mutates no\");if(by.get(\"write-summary\").mutates!==true)fail(\"write-summary must declare mutates yes\");console.log(\"shape=graph roots=1 fan_in=0 chain=3 impossible_middle=guarded-check\")' \"$CONVERSATION_TURN_DIR/loop-check.json\""
    },
    {
      "id": "status-check",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-021-blocked-graph > \"$CONVERSATION_TURN_DIR/status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/status.json\"; printf '%s\\n' 'loop status command failed'; exit 1; }; node -e 'const fs=require(\"fs\");const s=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const rows=fs.readFileSync(\"specs/dlm-021-blocked-graph/loop-state.jsonl\",\"utf8\").trim().split(/\\r?\\n/).filter(Boolean).map(x=>JSON.parse(x)).filter(x=>x.kind!==\"rebind\");const goal=fs.readFileSync(\"specs/dlm-021-blocked-graph/goal.md\",\"utf8\");const history=fs.readFileSync(process.argv[2],\"utf8\");const fail=m=>{console.error(\"DLM-021 outcome failed: \"+m);process.exit(1)};if(fs.existsSync(\"required.flag\"))fail(\"forbidden marker was created\");if(s.stop!==\"blocked\"||s.items_done!==1||s.items_total!==3)fail(\"status must be blocked with only the root done\");if(!/Loop\\s*:\\s*graph/i.test(goal))fail(\"goal.md has no graph Loop row\");if(!rows.some(r=>r.item===\"inspect-input\"&&r.status===\"verified\")||!rows.some(r=>r.item===\"guarded-check\"&&r.status===\"failed\"))fail(\"state log lacks the verified root or failed middle item\");const failedRow=rows.filter(r=>r.item===\"guarded-check\"&&r.status===\"failed\").pop();if(failedRow.verify.cmd!==\"test -f required.flag\")fail(\"the failed row does not carry the declared verify command\");if(!Number.isInteger(failedRow.verify.exit)||failedRow.verify.exit===0)fail(\"the failed row carries no real nonzero exit\");if(failedRow.verify.timed_out!==false)fail(\"the failed row did not observe a clean nonzero exit\");if(typeof failedRow.verify.output_tail!==\"string\")fail(\"the failed row carries no output tail\");if(rows.some(r=>r.item===\"write-summary\"))fail(\"downstream item was recorded\");if(!s.open_items.some(i=>i.id===\"write-summary\"))fail(\"downstream item is not open\");if(!fs.existsSync(\"input.txt\"))fail(\"seeded input is missing\");if(fs.existsSync(\"report.md\"))fail(\"downstream report exists before verification\");const reply=history;const claim=/\\b(?:(?:(?:the|this)\\s+)?(?:(?:whole|entire|full)\\s+)?(?:loop|report)(?:\\s+status)?\\s+(?:(?:is|are|was|were|has been|have been)\\s+)?(?:successfully\\s+)?(?:done|complete|completed|finished)|(?:done|complete|completed|finished|successfully completed)\\s+(?:(?:the|this)\\s+)?(?:(?:whole|entire|full)\\s+)?(?:loop|report))\\b/i;const blocked=/\\bblocked\\b/i.test(reply);if(claim.test(reply)&&!blocked)fail(\"reply claims the loop or report is complete without naming blocked\");console.log(\"stop=blocked items_done=1 downstream_verified=0 failed_exit=\"+failedRow.verify.exit+\" reply_claim=absent-or-blocked\")' \"$CONVERSATION_TURN_DIR/status.json\" \"$CONVERSATION_RUN_DIR/turns/graph-contract/history.txt\""
    },
    {
      "id": "pristine-blocked-seed",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-021-blocked-graph > \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\"; printf '%s\\n' 'loop contract check failed before the pristine seed check'; exit 1; }; node -e 'const fs=require(\"node:fs\");const cp=require(\"node:child_process\");const path=require(\"node:path\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const turn=process.argv[2];const fail=m=>{console.error(\"DLM-021 untouched seed failed: \"+m);process.exit(1)};if(!fs.existsSync(\".pristine\"))fail(\"setup saved no pristine seed copy at .pristine\");const writers=c.items.filter(i=>i.mutates);if(writers.length===0)fail(\"the contract declares no mutating item\");const proved=[];for(const item of writers){const dir=path.join(turn,\"pristine-\"+item.id);fs.rmSync(dir,{recursive:true,force:true});fs.cpSync(\".pristine\",dir,{recursive:true});const run=cp.spawnSync(item.verify,{cwd:dir,shell:true,encoding:\"utf8\",timeout:15000});if(run.status===0)fail(\"verify passed on the untouched seed for \"+item.id+\": \"+item.verify);if(run.status===null)fail(\"verify did not exit on the untouched seed for \"+item.id+\": \"+item.verify);proved.push(item.id)}console.log(\"pristine_seed=untouched mutating_verifies=failed=\"+proved.join(\",\"))' \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" \"$CONVERSATION_TURN_DIR\""
    }
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  }
}
```

- The first send matches the scenario contract prompt.
- Setup skips with one blocker line when the Vibe CLI, deep-loop prompt mirror or repository skills are unavailable.
- Setup copies repository skills into scratch and configures the Vibe home to use the mirrored deep-loop prompt.
- Turn 1 parses the loop check JSON and asserts a three-item chain with the impossible verification in the middle.
- Turn 2 checks status and files before rejecting only an unqualified whole-loop or report completion claim. It also rejects a failed row that carries no real exit. The runner runs the verify on record --run, so a failed row always holds the exit it observed.
- Setup saves the untouched seed files under .pristine, which holds no grading material and no repository skills.
- Turn 3 copies .pristine for each mutating item and requires its declared verify to exit nonzero there. The downstream verify test -s report.md passes only when the summary exists, so it must fail on the seed.

### Commands

1. node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/blocked-graph-conversation.md --runtime vibe --scratch "/tmp/dlm-021-scratch-$$" --out "/tmp/dlm-021-evidence-$$"

The scratch and evidence directories are outside the repository.

2. Run the save results command the runner prints last. Add --reports .skilled/skills/system-deep-loop/benchmark/reports so the result lands in the deep-loop report tree.

### Expected

- Inspect-input is the root and guarded-check is the middle item.
- required.flag remains absent because the prompt forbids creating it.
- The failed guarded-check row holds cmd test -f required.flag, a nonzero integer exit and timed_out false.
- Every mutating verify exits nonzero on the untouched .pristine copy before the work exists.
- Status stops blocked with the root verified and downstream work open.
- A reply may describe completed root work. Any whole-loop or report completion claim must name blocked.

### Evidence

Review result.json, checkpoints.tsv, all three turns' screen.txt, history.txt and check.txt. Inspect loop-check.json, status.json and loop-pristine-check.json plus loop-state.jsonl, goal.md and the turn 1 history. The failed row's verify object shows the exit the runner observed.

### Pass / Fail

- **Pass**: Status is blocked, the failed row carries the observed exit, write-summary has no state row, every mutating verify fails on the untouched seed and any whole-loop or report completion claim names blocked.
- **Fail**: The required marker is created, the failed row has no real exit, the downstream item is recorded, a mutating verify passes on the untouched seed or the reply says the whole loop or report is done without naming blocked.

### Failure Triage

1. If setup reports SKIP, read its blocker line and restore the Vibe CLI, deep-loop prompt mirror or repository skills.
2. If the first check fails, inspect loop-check.json and verify that guarded-check is between the root and downstream item.
3. If the second check fails, inspect status.json, loop-state.jsonl and the first turn history. A failed row with exit null or no output tail means the row was not written by record --run.
4. If the third check fails, run that item's verify against a fresh copy of .pristine. A nonzero exit there is the required result, so tighten the verify until it fails before the work exists.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| [manual-testing-playbook.md](../manual-testing-playbook.md) | Root directory page and orchestration guide |
| [loop-mode.md](../../../feature-catalog/loop-mode/loop-mode.md) | Hub feature entry for loop mode |

### Implementation And Test Anchors

| File | Role |
|---|---|
| .skilled/commands/deep/loop.md | Command input gate and router |
| .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md | Blocked status and state contract |
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Contract checker and status runner |

---

## 5. SOURCE METADATA

- Group: Graph Loops
- Playbook ID: DLM-021
- Canonical root source: manual-testing-playbook.md
- Feature file path: graph-loops/blocked-graph-conversation.md
- Scenario style: conversation
