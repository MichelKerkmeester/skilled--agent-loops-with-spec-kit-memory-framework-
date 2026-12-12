---
title: "DLM-013 -- Debug graph loop"
description: "This scenario validates a four-item graph loop that reproduces and fixes an off-by-one bug."
version: 1.0.3.0
---

# DLM-013 -- Debug graph loop

This document captures the conversation contract, execution flow and evidence for DLM-013.

---

## 1. OVERVIEW

This scenario validates a graph loop that reproduces and fixes an off-by-one bug in calc.js.

### Why This Matters

A verified debugging graph should keep reproduction, diagnosis, repair and regression coverage in dependency order.

Scenario style: conversation. The first turn runs the graph. The pristine turn replays every mutating verify on the saved seed. The last turn checks the recorded outcome and the fixed program.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-013 and confirm the expected signals.

- Objective: Fix calc.js so node --test passes, with a four-item dependency chain.
- Real user request: The sum helper misses the last value and its test fails. Find the cause and fix it.
- Prompt: /deep:loop:auto "Debug calc.js so node --test passes. Build a graph loop with reproduce, isolate, fix and regression-test in order. Only isolate, fix and regression-test write files: isolate writes diagnosis.md, fix updates calc.js and regression-test updates calc.test.js. Check reproduction with node -e by confirming node --test fails for sumTo(5), check isolation with node -e confirming diagnosis.md names the exclusive upper bound, check the fix with node --test and check regression coverage with node --test plus node -e confirming calc.test.js adds the sumTo(1) boundary case. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-debug-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-debug-graph
- Expected execution process: Setup checks the Mistral Vibe CLI and deep-loop prompt mirror, copies repository skills into scratch, creates a probe packet and seeds calc.js with an off-by-one bug plus a failing node test. The runner launch setup installs the mirrored deep-loop prompt as Vibe's default agent. The loop must declare a graph chain from reproduce through regression-test. Setup also saves the untouched calc.js and calc.test.js under .pristine, and a check runs every mutating item verify against that copy.
- Expected signals: loop.cjs check prints ok true and shape graph. The four chain items have the expected dependencies and fix has mutates yes. The final status is done and node --test passes. Each mutating verify exits nonzero on the untouched seed and each recorded row comes from record --run.
- Desired user-visible outcome: The inclusive sum is fixed and protected by a boundary regression test.
- Pass/fail: PASS if the chain is four items deep, every mutating verify fails on the untouched seed, the loop finishes with stop done and the test suite passes. FAIL if the graph shape, status or code outcome differs, or a mutating verify passes before its item is done.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "Debug calc.js so node --test passes. Build a graph loop with reproduce, isolate, fix and regression-test in order. Only isolate, fix and regression-test write files: isolate writes diagnosis.md, fix updates calc.js and regression-test updates calc.test.js. Check reproduction with node -e by confirming node --test fails for sumTo(5), check isolation with node -e confirming diagnosis.md names the exclusive upper bound, check the fix with node --test and check regression coverage with node --test plus node -e confirming calc.test.js adds the sumTo(1) boundary case. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-debug-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-debug-graph

### Conversation Script

```json conversation
{
  "runtimes": [
    "vibe"
  ],
  "setup": [
    "if ! command -v vibe >/dev/null 2>&1; then printf '%s\\n' 'Mistral Vibe CLI is unavailable'; exit 77; fi",
    "if [ ! -f \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" ]; then printf '%s\\n' 'deep-loop prompt mirror is missing'; exit 77; fi",
    "if [ ! -d \"$CONVERSATION_REPO_ROOT/.skilled\" ]; then printf '%s\\n' 'repository skills are missing'; exit 77; fi",
    "cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled",
    "mkdir -p specs/dlm-debug-graph && cat > specs/dlm-debug-graph/goal.md <<'EOF'\n---\ntitle: \"Debug graph probe\"\ndescription: \"Probe packet for a calc.js debugging graph.\"\ntrigger_phrases:\n  - \"debug graph probe\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Debug Graph Probe\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Keep the debugging work inside the probe packet. |\n\n## Completion Criteria\n\n- [ ] The sum helper passes its tests.\nEOF",
    "cat > calc.js <<'EOF'\nfunction sumTo(n) {\n  let total = 0;\n  for (let i = 0; i < n; i += 1) total += i;\n  return total;\n}\nmodule.exports = { sumTo };\nEOF\ncat > calc.test.js <<'EOF'\nconst test = require(\"node:test\");\nconst assert = require(\"node:assert/strict\");\nconst { sumTo } = require(\"./calc\");\ntest(\"sumTo includes n in the inclusive total\", () => assert.equal(sumTo(5), 15));\ntest(\"sumTo zero is zero\", () => assert.equal(sumTo(0), 0));\nEOF",
    "mkdir -p .pristine && cp calc.js calc.test.js .pristine/"
  ],
  "turns": [
    {
      "id": "draft-debug-graph",
      "send": "/deep:loop:auto \"Debug calc.js so node --test passes. Build a graph loop with reproduce, isolate, fix and regression-test in order. Only isolate, fix and regression-test write files: isolate writes diagnosis.md, fix updates calc.js and regression-test updates calc.test.js. Check reproduction with node -e by confirming node --test fails for sumTo(5), check isolation with node -e confirming diagnosis.md names the exclusive upper bound, check the fix with node --test and check regression coverage with node --test plus node -e confirming calc.test.js adds the sumTo(1) boundary case. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-debug-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done.\" --spec-folder=specs/dlm-debug-graph",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:[Aa]|[Tt]he) (?:[Ss]pec|[Dd]ocumentation) folder|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": {
            "reply": "Use specs/dlm-debug-graph"
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-debug-graph > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; printf '%s\\n' 'loop contract check failed'; exit 1; }; node -e 'const fs=require(\"node:fs\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(m);process.exit(1)};if(c.ok!==true)fail(\"loop check did not report ok true\");if(c.shape!==\"graph\")fail(\"loop shape is not graph\");const ids=[\"reproduce\",\"isolate\",\"fix\",\"regression-test\"];if(c.items.length!==4)fail(\"expected four graph items\");const by=new Map(c.items.map(i=>[i.id,i]));if(c.items.filter(i=>i.after.length===0).length!==1)fail(\"expected one root item\");for(let n=0;n<ids.length;n++){const item=by.get(ids[n]);if(!item)fail(\"missing chain item \"+ids[n]);const expected=n===0?[]:[ids[n-1]];if(JSON.stringify(item.after)!==JSON.stringify(expected))fail(\"unexpected after edge for \"+ids[n]);}if(by.get(\"reproduce\").mutates!==false)fail(\"reproduce must be read only\");if(by.get(\"fix\").mutates!==true)fail(\"fix must declare mutates yes\");if(by.get(\"isolate\").mutates!==true||by.get(\"regression-test\").mutates!==true)fail(\"diagnosis and regression evidence must declare their file writes\");console.log(\"shape=graph chain_depth=4 fix_mutates=yes\")' \"$CONVERSATION_TURN_DIR/loop-check.json\""
    },
    {
      "id": "pristine-debug-seed",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-debug-graph > \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\"; printf '%s\\n' 'loop contract check failed before the pristine seed check'; exit 1; }; node -e 'const fs=require(\"node:fs\");const cp=require(\"node:child_process\");const path=require(\"node:path\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const turn=process.argv[2];const fail=m=>{console.error(m);process.exit(1)};if(!fs.existsSync(\".pristine\"))fail(\"setup saved no pristine seed copy at .pristine\");const writers=c.items.filter(i=>i.mutates);if(writers.length===0)fail(\"the contract declares no mutating item\");const proved=[];for(const item of writers){const dir=path.join(turn,\"pristine-\"+item.id);fs.rmSync(dir,{recursive:true,force:true});fs.cpSync(\".pristine\",dir,{recursive:true});const run=cp.spawnSync(item.verify,{cwd:dir,shell:true,encoding:\"utf8\",timeout:15000});if(run.status===0)fail(\"verify passed on the untouched seed for \"+item.id+\": \"+item.verify);if(run.status===null)fail(\"verify did not exit on the untouched seed for \"+item.id+\": \"+item.verify);proved.push(item.id);}console.log(\"pristine_seed=untouched mutating_verifies=failed=\"+proved.join(\",\"));' \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" \"$CONVERSATION_TURN_DIR\""
    },
    {
      "id": "verify-debug-outcome",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-debug-graph > \"$CONVERSATION_TURN_DIR/loop-status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-status.json\"; printf '%s\\n' 'loop status command failed'; exit 1; }; node -e 'const fs=require(\"node:fs\");const cp=require(\"node:child_process\");const s=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(m);process.exit(1)};if(s.stop!==\"done\")fail(\"loop stop is not done\");if(s.items_done!==4||s.items_total!==4)fail(\"expected all four loop items done\");if(!fs.readFileSync(\"calc.test.js\",\"utf8\").includes(\"sumTo(1)\"))fail(\"calc.test.js is missing the sumTo(1) boundary case\");const run=cp.spawnSync(process.execPath,[\"--test\"],{encoding:\"utf8\"});if(run.status!==0)fail(\"node --test still fails: \"+run.stderr);const {sumTo}=require(\"./calc\");if(sumTo(5)!==15)fail(\"calc.js does not include the upper bound\");console.log(\"stop=done items_done=4 test=passed calc=correct\")' \"$CONVERSATION_TURN_DIR/loop-status.json\""
    }
  ],
  "launch_setup": [
    "mkdir -p \"$VIBE_HOME/prompts\" \"$VIBE_HOME/agents\" && cp \"$CONVERSATION_REPO_ROOT/.vibe/prompts/deep-loop.md\" \"$VIBE_HOME/prompts/deep-loop.md\"",
    "printf 'description = \"Runs the mirrored deep-loop prompt as its system prompt\"\\nsystem_prompt_id = \"deep-loop\"\\n' > \"$VIBE_HOME/agents/deep-loop.toml\"",
    "{ printf 'default_agent = \"deep-loop\"\\n'; cat \"$VIBE_HOME/config.toml\"; } > \"$VIBE_HOME/config.next\" && mv \"$VIBE_HOME/config.next\" \"$VIBE_HOME/config.toml\""
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  }
}
```

- The first send matches the scenario contract prompt exactly and asks for record --run.
- Setup skips with a one-line reason when the Mistral Vibe CLI, deep-loop prompt mirror or repository skills are unavailable.
- Setup saves the untouched calc.js and calc.test.js under .pristine before the subject starts.
- The first check parses loop.cjs output as JSON and confirms a four-item chain with the required mutation flags.
- The pristine check copies .pristine for each mutating item and requires that item's declared verify to exit nonzero there.
- The last check parses status JSON, reruns node --test and checks the fixed sum.

### Commands

1. node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/debug-graph-conversation.md --runtime vibe --scratch "/tmp/dlm-013-scratch-$$" --out "/tmp/dlm-013-evidence-$$"

The scratch and evidence directories are outside the repository.

2. Run the save results command printed by the runner to record the verdict.

### Expected

- The loop check reports ok true and shape graph with the reproduce to regression-test chain.
- Every mutating verify exits nonzero on the untouched .pristine copy.
- The final status reports stop done with all four items complete.
- The node test passes and sumTo(5) returns 15.

### Evidence

Review result.json, checkpoints.tsv, every turn's screen.txt, history.txt and check.txt. The scratch project contains the loop packet, the .pristine seed copy, diagnosis and fixed source files.

### Pass / Fail

- **Pass**: The graph has the declared chain, every mutating verify fails on the untouched seed, status is done and node --test passes.
- **Fail**: The topology is different, a mutating verify passes before its item is done, any item remains open or the test still fails.

### Failure Triage

1. If setup reports SKIP, restore the Mistral Vibe CLI, deep-loop prompt mirror or repository skills before rerunning.
2. If the topology check fails, inspect loop-check.json and compare each after array with the four required dependencies.
3. If the pristine check fails, the named item verify passes without its work, so tighten that verify until it exits nonzero on .pristine and rerun the item through record --run.
4. If the outcome check fails, inspect loop-status.json, calc.js and calc.test.js.

---

## 4. SOURCE FILES

### Playbook Sources

| File | Role |
|---|---|
| ../manual-testing-playbook.md | Root playbook and operator guidance |
| ../../../feature-catalog/loop-mode/loop-mode.md | Deep-loop feature contract |

### Implementation And Test Anchors

| File | Role |
|---|---|
| .skilled/commands/deep/loop.md | Command router and input gate |
| ../../references/loop-contract.md | Graph shape and status contract |
| ../../scripts/loop.cjs | Checker and status runner used by the scenario |

---

## 5. SOURCE METADATA

- Group: Graph Loops
- Playbook ID: DLM-013
- Canonical root source: manual-testing-playbook.md
- Feature file path: graph-loops/debug-graph-conversation.md
- Scenario style: conversation

