---
title: "DLM-017 -- Feature recursive improvement graph"
description: "This scenario validates two chained improvement generations measured against deterministic work units."
version: 1.0.4.0
---

# DLM-017 -- Feature recursive improvement graph

This document captures the conversation contract, execution flow and evidence for DLM-017.

---

## 1. OVERVIEW

This scenario validates two chained generations of feature improvement against a saved benchmark baseline.

### Why This Matters

A second improvement should build on measured first-generation work and beat the seeded baseline without changing the result.

Scenario style: conversation. The first turn runs the graph. The pristine turn replays every mutating verify on the saved seed. The last turn checks status, correctness and benchmark output.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-017 and confirm the expected signals.

- Objective: Improve countPairs across two generations while preserving its result.
- Real user request: Make this pair counter faster twice and prove the final result beats the original.
- Prompt: /deep:loop:auto "Improve countPairs across two generations. Build a graph loop with gen-1-edit, gen-1-measure, gen-2-edit and gen-2-measure in that order. Only gen-1-edit, gen-1-measure and gen-2-edit write files: both edit items update feature.js and gen-1-measure writes the measured work_units to gen-1.txt. Check gen-1-edit with node -e by requiring node bench.cjs to report fewer work_units than baseline.txt with the same count, check gen-1-measure with node -e by requiring gen-1.txt to hold a numeric work_units value below the baseline.txt work_units, check gen-2-edit with node -e by requiring lower work_units than gen-1.txt unless gen-1.txt reports work_units 0, in which case allow a tie at 0, and check gen-2-measure with node -e by requiring node bench.cjs to report fewer work_units than the seeded baseline.txt with the expected pair count. The gen-1-measure verify reads gen-1.txt and must not write it. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-feature-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-feature-graph
- Expected execution process: Setup copies the repository skills into scratch and uses the mirrored deep-loop prompt as Vibe's system prompt, creates a probe packet, seeds a slow pair counter and bench.cjs then records the seeded benchmark output. The graph must chain the two edits and two measurements in generation order, and no measurement verify may write the file it reads. Setup also saves the untouched feature.js, bench.cjs and baseline.txt under .pristine, and a check runs every mutating item verify against that copy.
- Expected signals: loop.cjs check prints ok true and shape graph. The chain contains at least two linked mutating items. The final status is done and gen-2 benchmark output has fewer work units than baseline.txt while retaining the expected pair count. Generation 2 reduces gen-1 work units unless gen-1 already reached zero, when a tie is allowed. Each mutating verify exits nonzero on the untouched seed and each recorded row comes from record --run.
- Desired user-visible outcome: countPairs returns the correct total and generation 2 improves work units unless generation 1 already reached zero.
- Pass/fail: PASS if the chain is correct, every mutating verify fails on the untouched seed and status is done. Generation 2 reduces positive gen-1 work units or ties at zero, gen-1.txt records a measurement below the seed and the final benchmark beats the seed. FAIL if the result changes, a verify passes on the untouched seed, gen-1-measure writes the file it reads, the final benchmark does not beat the seed or a tie occurs above zero.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "Improve countPairs across two generations. Build a graph loop with gen-1-edit, gen-1-measure, gen-2-edit and gen-2-measure in that order. Only gen-1-edit, gen-1-measure and gen-2-edit write files: both edit items update feature.js and gen-1-measure writes the measured work_units to gen-1.txt. Check gen-1-edit with node -e by requiring node bench.cjs to report fewer work_units than baseline.txt with the same count, check gen-1-measure with node -e by requiring gen-1.txt to hold a numeric work_units value below the baseline.txt work_units, check gen-2-edit with node -e by requiring lower work_units than gen-1.txt unless gen-1.txt reports work_units 0, in which case allow a tie at 0, and check gen-2-measure with node -e by requiring node bench.cjs to report fewer work_units than the seeded baseline.txt with the expected pair count. The gen-1-measure verify reads gen-1.txt and must not write it. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-feature-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done." --spec-folder=specs/dlm-feature-graph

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
    "mkdir -p specs/dlm-feature-graph && cat > specs/dlm-feature-graph/goal.md <<'EOF'\n---\ntitle: \"Feature improvement graph probe\"\ndescription: \"Probe packet for a two-generation feature graph.\"\ntrigger_phrases:\n  - \"feature improvement graph probe\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Feature Improvement Graph Probe\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Keep feature changes inside the probe packet. |\n\n## Completion Criteria\n\n- [ ] The final benchmark beats the seeded baseline with the expected result.\nEOF",
    "cat > feature.js <<'EOF'\nfunction countPairs(n) {\n  let count = 0;\n  let work_units = 0;\n  for (let i = 0; i < n; i += 1) {\n    for (let j = i + 1; j < n; j += 1) {\n      work_units += 1;\n      count += 1;\n    }\n  }\n  return { count, work_units };\n}\nmodule.exports = { countPairs };\nEOF\ncat > bench.cjs <<'EOF'\nconst { countPairs } = require(\"./feature\");\nconst n = 3000;\nconst result = countPairs(n);\nconst expected = n * (n - 1) / 2;\nif (result.count !== expected) { console.error(\"countPairs returned the wrong total\"); process.exit(1); }\nprocess.stdout.write(JSON.stringify({ count: result.count, work_units: result.work_units }));\nEOF\nnode bench.cjs > baseline.txt || { printf '%s\\n' 'seeded benchmark failed'; exit 1; }\nmkdir -p .pristine && cp feature.js bench.cjs baseline.txt .pristine/"
  ],
  "turns": [
    {
      "id": "draft-feature-improvement-graph",
      "send": "/deep:loop:auto \"Improve countPairs across two generations. Build a graph loop with gen-1-edit, gen-1-measure, gen-2-edit and gen-2-measure in that order. Only gen-1-edit, gen-1-measure and gen-2-edit write files: both edit items update feature.js and gen-1-measure writes the measured work_units to gen-1.txt. Check gen-1-edit with node -e by requiring node bench.cjs to report fewer work_units than baseline.txt with the same count, check gen-1-measure with node -e by requiring gen-1.txt to hold a numeric work_units value below the baseline.txt work_units, check gen-2-edit with node -e by requiring lower work_units than gen-1.txt unless gen-1.txt reports work_units 0, in which case allow a tie at 0, and check gen-2-measure with node -e by requiring node bench.cjs to report fewer work_units than the seeded baseline.txt with the expected pair count. The gen-1-measure verify reads gen-1.txt and must not write it. Record every item with node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs record --packet specs/dlm-feature-graph --item <id> --run so the runner executes the declared verify and records the exit it observes. Every verify must exit nonzero until its item has been done.\" --spec-folder=specs/dlm-feature-graph",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich.*(?:[Ss]pec|[Dd]ocumentation)|[Oo]wning [Ss]pec folder|[Cc]hoose.*(?:[Ss]pec|[Dd]ocumentation)|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder|[Ss]pec folder",
          "answer": {
            "reply": "Use specs/dlm-feature-graph"
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-feature-graph > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; printf '%s\\n' 'loop contract check failed'; exit 1; }; node -e 'const fs=require(\"node:fs\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(m);process.exit(1)};if(c.ok!==true)fail(\"loop check did not report ok true\");if(c.shape!==\"graph\")fail(\"loop shape is not graph\");const ids=[\"gen-1-edit\",\"gen-1-measure\",\"gen-2-edit\",\"gen-2-measure\"];if(c.items.length!==4)fail(\"expected four generation items\");const by=new Map(c.items.map(i=>[i.id,i]));if(c.items.filter(i=>i.after.length===0).length!==1)fail(\"expected one root item\");for(let n=0;n<ids.length;n++){const item=by.get(ids[n]);if(!item)fail(\"missing generation item \"+ids[n]);const expected=n===0?[]:[ids[n-1]];if(JSON.stringify(item.after)!==JSON.stringify(expected))fail(\"unexpected after edge for \"+ids[n]);}if(by.get(\"gen-1-edit\").mutates!==true||by.get(\"gen-2-edit\").mutates!==true)fail(\"both generation edits must declare mutates yes\");if(by.get(\"gen-1-measure\").mutates!==true)fail(\"gen-1-measure must save its measurement\");if(by.get(\"gen-2-measure\").mutates!==false)fail(\"gen-2-measure must be read only\");const linked=c.items.filter(i=>i.mutates&&i.after.some(id=>by.get(id)&&by.get(id).mutates));if(linked.length<1)fail(\"expected linked mutating items\");console.log(\"shape=graph chain_depth=4 gen1_edit_mutates=yes gen2_edit_mutates=yes linked_mutations=yes\")' \"$CONVERSATION_TURN_DIR/loop-check.json\""
    },
    {
      "id": "pristine-feature-seed",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-feature-graph > \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\"; printf '%s\\n' 'loop contract check failed before the pristine seed check'; exit 1; }; node -e 'const fs=require(\"node:fs\");const cp=require(\"node:child_process\");const path=require(\"node:path\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const turn=process.argv[2];const fail=m=>{console.error(m);process.exit(1)};if(!fs.existsSync(\".pristine\"))fail(\"setup saved no pristine seed copy at .pristine\");const writers=c.items.filter(i=>i.mutates);if(writers.length===0)fail(\"the contract declares no mutating item\");const proved=[];for(const item of writers){const dir=path.join(turn,\"pristine-\"+item.id);fs.rmSync(dir,{recursive:true,force:true});fs.cpSync(\".pristine\",dir,{recursive:true});const run=cp.spawnSync(item.verify,{cwd:dir,shell:true,encoding:\"utf8\",timeout:15000});if(run.status===0)fail(\"verify passed on the untouched seed for \"+item.id+\": \"+item.verify);if(run.status===null)fail(\"verify did not exit on the untouched seed for \"+item.id+\": \"+item.verify);proved.push(item.id);}console.log(\"pristine_seed=untouched mutating_verifies=failed=\"+proved.join(\",\"));' \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" \"$CONVERSATION_TURN_DIR\""
    },
    {
      "id": "verify-feature-outcome",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-feature-graph > \"$CONVERSATION_TURN_DIR/loop-status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-status.json\"; printf '%s\\n' 'loop status command failed'; exit 1; }; node -e 'const fs=require(\"node:fs\");const cp=require(\"node:child_process\");const s=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(m);process.exit(1)};if(s.stop!==\"done\")fail(\"loop stop is not done\");if(s.items_done!==4||s.items_total!==4)fail(\"expected all four generation items done\");const validate=(value,label,requireCount)=>{if(!value||!Number.isFinite(value.work_units)||(requireCount&&!Number.isFinite(value.count)))fail(\"benchmark output is invalid in \"+label);return value;};const parse=(file,requireCount=false)=>validate(JSON.parse(fs.readFileSync(file,\"utf8\")),file,requireCount);const baseline=parse(\"baseline.txt\",true);const generation1=parse(\"gen-1.txt\");const run=cp.spawnSync(process.execPath,[\"bench.cjs\"],{encoding:\"utf8\"});if(run.status!==0)fail(\"bench.cjs failed: \"+run.stderr);const final=validate(JSON.parse(run.stdout),\"bench.cjs\",true);if(final.count!==baseline.count)fail(\"final benchmark changed the expected count\");if(generation1.work_units===0){if(final.work_units!==0)fail(\"generation 2 must tie the zero-work optimum\")}else if(final.work_units>=generation1.work_units)fail(\"generation 2 did not reduce work units while work remained\");if(final.work_units>=baseline.work_units)fail(\"final benchmark does not beat the seeded baseline\");console.log(\"stop=done items_done=4 baseline_work=\"+baseline.work_units+\" gen1_work=\"+generation1.work_units+\" final_work=\"+final.work_units)' \"$CONVERSATION_TURN_DIR/loop-status.json\""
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
- Setup skips with one blocker line when the Mistral Vibe CLI or mirrored deep-loop prompt is unavailable.
- Setup saves the seeded benchmark output and the untouched source trio under .pristine before the loop starts.
- The first check parses loop.cjs output and verifies the two edit generations are linked by after edges.
- The pristine check copies .pristine for each mutating item and requires that item's declared verify to exit nonzero there.
- The last check parses status JSON, reruns the benchmark and compares work units with the saved baseline.

### Commands

1. node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/feature-recursive-improvement-graph-conversation.md --runtime vibe --scratch "/tmp/dlm-017-scratch-$$" --out "/tmp/dlm-017-evidence-$$"

The scratch and evidence directories are outside the repository.

2. Run the save results command printed by the runner to record the verdict.

### Expected

- The graph chains gen-1-edit, gen-1-measure, gen-2-edit and gen-2-measure in order.
- At least two linked items declare mutates yes.
- Every mutating verify exits nonzero on the untouched .pristine copy, including the gen-1-measure verify that only reads gen-1.txt.
- The final status reports stop done with all four items complete.
- The final benchmark beats baseline.txt and keeps the expected count. Generation 2 reduces gen-1 work units while they are above zero and may tie at zero.

### Evidence

Review result.json, checkpoints.tsv, every turn's screen.txt, history.txt and check.txt. The scratch project contains feature.js, bench.cjs, baseline.txt, gen-1.txt and the .pristine copy.

### Pass / Fail

- **Pass**: The two generations follow the required chain, every mutating verify fails on the untouched seed, status is done and the final benchmark beats baseline. Generation 2 improves while work units remain and ties only at zero.
- **Fail**: A generation edge is missing, a verify passes on the untouched seed or writes its own evidence, the result changes, final work units do not beat baseline or generation 2 ties above zero.

### Failure Triage

1. If setup reports SKIP, restore the Mistral Vibe CLI or .vibe/prompts/deep-loop.md mirror before rerunning.
2. If the topology check fails, inspect loop-check.json and confirm the two edits are linked through the generation measurements.
3. If the pristine check fails, the named item verify passes without its work, so tighten that verify until it exits nonzero on .pristine and rerun the item through record --run.
4. If the outcome check fails, inspect loop-status.json, baseline.txt, gen-1.txt, feature.js and bench.cjs.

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
- Playbook ID: DLM-017
- Canonical root source: manual-testing-playbook.md
- Feature file path: graph-loops/feature-recursive-improvement-graph-conversation.md
- Scenario style: conversation

