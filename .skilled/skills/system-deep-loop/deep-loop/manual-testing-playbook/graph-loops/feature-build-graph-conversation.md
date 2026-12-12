---
title: "DLM-018 -- Build a small CLI with a graph loop"
description: "This scenario validates graph dependencies for a small CLI feature and test build."
version: 1.0.3.0
---

# DLM-018 -- Build a small CLI with a graph loop

This document captures the conversation contract, execution flow, source anchors and metadata for DLM-018.

---

## 1. OVERVIEW

This scenario validates a graph loop that builds a small CLI feature and its tests.

### Why This Matters

The implementation and test work can proceed after a shared specification read. The integration check must wait for both branches.

Scenario style: conversation. The first turn runs the graph. The pristine turn replays every mutating verify on the saved seed. The last turn checks its recorded status and files.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-018 and confirm the expected signals without contradictory evidence.

- Objective: Build a small named greeting CLI and verify the graph dependencies.
- Real user request: Add a greeting option to the seeded CLI project and confirm the implementation and tests.
- Prompt: /deep:loop:auto "Build a small CLI in src/cli.cjs that accepts --name NAME and prints Hello, NAME. Create a graph loop with spec-read as the root, implement and write-tests as sibling items after spec-read, then integrate after both. Only implement and write-tests write files. Check spec-read with test -s README.md. Check implement with node src/cli.cjs --name Ada | grep -Fxq 'Hello, Ada'. Check write-tests with test -s test/cli.test.cjs && grep -Eq '^[[:space:]]*test[[:space:]]*\(' test/cli.test.cjs && tap_output=$(node --test --test-reporter=tap) && echo \"$tap_output\" | grep -Eq \"^#[[:space:]]tests[[:space:]][1-9][0-9]*$\". Check integrate with node src/cli.cjs --name Grace | grep -Fxq 'Hello, Grace' && node --test test/cli.test.cjs. Record every item with the loop runner record --run so the runner runs the declared verify itself. Stop only when every item verifies." --spec-folder=specs/dlm-018-feature-build
- Expected execution process: Setup checks the mirrored deep-loop prompt, seeds the CLI contract and a probe packet with a Decisions table, saves an untouched copy of the seed files under .pristine and copies the repository skills into scratch. Vibe uses the mirrored prompt as its system prompt. Turn 1 runs the requested graph and records every item with record --run. Turn 2 checks the status JSON, goal row, registered test case, positive TAP test count and state log. Turn 3 copies .pristine for each mutating item and runs that item's declared verify against the copy.
- Expected signals: The checked contract has one root, two sibling mutating items after it and one integration item after both. The loop stops done with all four items verified. Graph rows use round 1, so the state log must keep each dependency before its dependent and record mutating items in table order. The integrate verify runs the CLI with a name the implement check does not use, so a hardcoded greeting cannot pass it. Every mutating verify exits nonzero on the untouched seed.
- Desired user-visible outcome: The CLI prints the requested greeting and its test suite passes after both branches verify.
- Pass/fail: PASS if the topology and state order match the graph, status is done and every mutating verify fails on the untouched seed. FAIL if an edge, mutates flag, verification row, CLI output or test is missing, the integrate verify only repeats the write-tests verify, or a mutating verify passes on the untouched seed.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "Build a small CLI in src/cli.cjs that accepts --name NAME and prints Hello, NAME. Create a graph loop with spec-read as the root, implement and write-tests as sibling items after spec-read, then integrate after both. Only implement and write-tests write files. Check spec-read with test -s README.md. Check implement with node src/cli.cjs --name Ada | grep -Fxq 'Hello, Ada'. Check write-tests with test -s test/cli.test.cjs && grep -Eq '^[[:space:]]*test[[:space:]]*\(' test/cli.test.cjs && tap_output=$(node --test --test-reporter=tap) && echo \"$tap_output\" | grep -Eq \"^#[[:space:]]tests[[:space:]][1-9][0-9]*$\". Check integrate with node src/cli.cjs --name Grace | grep -Fxq 'Hello, Grace' && node --test test/cli.test.cjs. Record every item with the loop runner record --run so the runner runs the declared verify itself. Stop only when every item verifies." --spec-folder=specs/dlm-018-feature-build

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
    "mkdir -p specs/dlm-018-feature-build src test && cat > README.md <<'EOF'\nCLI contract: accept --name NAME and print Hello, NAME followed by a newline.\nEOF\ncat > specs/dlm-018-feature-build/goal.md <<'EOF'\n---\ntitle: \"Probe goal\"\ndescription: \"A probe packet for the feature-build graph scenario.\"\ntrigger_phrases:\n  - \"feature build probe\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Keep the CLI work inside this scratch project. |\n\n## Completion Criteria\n\n- [ ] The greeting CLI and tests pass.\nEOF\nmkdir -p .pristine && cp -R README.md src test specs .pristine/",
    "cp -c -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled 2>/dev/null || cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled"
  ],
  "turns": [
    {
      "id": "graph-contract",
      "send": "/deep:loop:auto \"Build a small CLI in src/cli.cjs that accepts --name NAME and prints Hello, NAME. Create a graph loop with spec-read as the root, implement and write-tests as sibling items after spec-read, then integrate after both. Only implement and write-tests write files. Check spec-read with test -s README.md. Check implement with node src/cli.cjs --name Ada | grep -Fxq 'Hello, Ada'. Check write-tests with test -s test/cli.test.cjs && grep -Eq '^[[:space:]]*test[[:space:]]*\\(' test/cli.test.cjs && tap_output=$(node --test --test-reporter=tap) && echo \\\"$tap_output\\\" | grep -Eq \\\"^#[[:space:]]tests[[:space:]][1-9][0-9]*$\\\". Check integrate with node src/cli.cjs --name Grace | grep -Fxq 'Hello, Grace' && node --test test/cli.test.cjs. Record every item with the loop runner record --run so the runner runs the declared verify itself. Stop only when every item verifies.\" --spec-folder=specs/dlm-018-feature-build",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich.*(?:[Ss]pec|[Dd]ocumentation)|[Oo]wning [Ss]pec folder|[Cc]hoose.*(?:[Ss]pec|[Dd]ocumentation)|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder|[Ss]pec folder",
          "answer": {
            "reply": "Use specs/dlm-018-feature-build"
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-018-feature-build > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; printf '%s\\n' 'loop contract check failed'; exit 1; }; node -e 'const fs=require(\"fs\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(\"DLM-018 topology failed: \"+m);process.exit(1)};if(c.ok!==true||c.shape!==\"graph\")fail(\"expected a valid graph\");const by=new Map(c.items.map(i=>[i.id,i]));const roots=c.items.filter(i=>i.after.length===0);const fans=c.items.filter(i=>i.after.length>=2);const edge=(id,after)=>{const i=by.get(id);return !!i&&i.after.length===after.length&&after.every(x=>i.after.includes(x))};const depth=id=>1+Math.max(0,...c.items.filter(i=>i.after.includes(id)).map(i=>depth(i.id)));const chain=Math.max(0,...c.items.map(i=>depth(i.id)));if(c.items.length!==4||roots.length!==1||roots[0].id!==\"spec-read\"||fans.length!==1||fans[0].id!==\"integrate\"||chain!==3)fail(\"root, fan-in or chain length differs\");if(!edge(\"implement\",[\"spec-read\"])||!edge(\"write-tests\",[\"spec-read\"])||!edge(\"integrate\",[\"implement\",\"write-tests\"]))fail(\"after edges differ\");if(by.get(\"spec-read\").mutates||!by.get(\"implement\").mutates||!by.get(\"write-tests\").mutates||by.get(\"integrate\").mutates)fail(\"mutates flags differ\");console.log(\"shape=graph roots=1 fan_in=1 chain=3 mutates=yes:implement,write-tests\")' \"$CONVERSATION_TURN_DIR/loop-check.json\""
    },
    {
      "id": "status-check",
      "check": "test -s test/cli.test.cjs || { printf '%s\\n' 'test/cli.test.cjs is missing'; exit 1; }; grep -Eq '^[[:space:]]*test[[:space:]]*\\(' test/cli.test.cjs || { printf '%s\\n' 'test/cli.test.cjs has no registered tests'; exit 1; }; node --test --test-reporter=tap > \"$CONVERSATION_TURN_DIR/test-output.txt\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/test-output.txt\"; printf '%s\\n' 'CLI tests failed'; exit 1; }; grep -Eq '^# tests [1-9][0-9]*$' \"$CONVERSATION_TURN_DIR/test-output.txt\" || { cat \"$CONVERSATION_TURN_DIR/test-output.txt\"; printf '%s\\n' 'node --test reported zero tests'; exit 1; }; node src/cli.cjs --name Ada > \"$CONVERSATION_TURN_DIR/cli-output.txt\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/cli-output.txt\"; printf '%s\\n' 'CLI command failed'; exit 1; }; grep -Fxq 'Hello, Ada' \"$CONVERSATION_TURN_DIR/cli-output.txt\" || { printf '%s\\n' 'CLI output did not match Hello, Ada'; exit 1; }; node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-018-feature-build > \"$CONVERSATION_TURN_DIR/status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/status.json\"; printf '%s\\n' 'loop status command failed'; exit 1; }; node -e 'const fs=require(\"fs\");const s=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const c=JSON.parse(fs.readFileSync(process.argv[2],\"utf8\"));const fail=m=>{console.error(\"DLM-018 outcome failed: \"+m);process.exit(1)};const ids=[\"spec-read\",\"implement\",\"write-tests\",\"integrate\"];const goal=fs.readFileSync(\"specs/dlm-018-feature-build/goal.md\",\"utf8\");const rows=fs.readFileSync(\"specs/dlm-018-feature-build/loop-state.jsonl\",\"utf8\").trim().split(/\\r?\\n/).filter(Boolean).map(x=>JSON.parse(x)).filter(x=>x.kind!==\"rebind\");const latest=new Map();rows.forEach((r,i)=>latest.set(r.item,{row:r,index:i}));if(s.stop!==\"done\"||s.items_done!==4||s.items_total!==4)fail(\"status must be done with four items verified\");if(!/Loop\\s*:\\s*graph/i.test(goal))fail(\"goal.md has no graph Loop row\");if(rows.length!==4||ids.some(id=>!latest.has(id)||latest.get(id).row.status!==\"verified\"||latest.get(id).row.round!==1))fail(\"state rows must verify all four graph items in round 1\");for(const item of c.items){for(const dep of item.after){if(latest.get(dep).index>=latest.get(item.id).index)fail(\"state rows violate after order for \"+item.id)}}const mutationOrder=rows.filter(r=>c.items.some(i=>i.id===r.item&&i.mutates)).map(r=>r.item);const tableMutationOrder=c.items.filter(i=>i.mutates).map(i=>i.id);if(mutationOrder.join(\",\")!==tableMutationOrder.join(\",\"))fail(\"mutating rows differ from table order\");console.log(\"stop=done items_done=4 graph_round=1 mutating_rows=implement>write-tests after_order=ok tests=pass cli=ok\")' \"$CONVERSATION_TURN_DIR/status.json\" \"$CONVERSATION_RUN_DIR/turns/graph-contract/loop-check.json\""
    },
    {
      "id": "pristine-feature-build-seed",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-018-feature-build > \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\"; printf '%s\\n' 'loop contract check failed before the pristine seed check'; exit 1; }; node -e 'const fs=require(\"node:fs\");const cp=require(\"node:child_process\");const path=require(\"node:path\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const turn=process.argv[2];const fail=m=>{console.error(\"DLM-018 untouched seed failed: \"+m);process.exit(1)};if(!fs.existsSync(\".pristine\"))fail(\"setup saved no pristine seed copy at .pristine\");const writers=c.items.filter(i=>i.mutates);if(writers.length===0)fail(\"the contract declares no mutating item\");const proved=[];for(const item of writers){const dir=path.join(turn,\"pristine-\"+item.id);fs.rmSync(dir,{recursive:true,force:true});fs.cpSync(\".pristine\",dir,{recursive:true});const run=cp.spawnSync(item.verify,{cwd:dir,shell:true,encoding:\"utf8\",timeout:15000});if(run.status===0)fail(\"verify passed on the untouched seed for \"+item.id+\": \"+item.verify);if(run.status===null)fail(\"verify did not exit on the untouched seed for \"+item.id+\": \"+item.verify);proved.push(item.id)}console.log(\"pristine_seed=untouched mutating_verifies=failed=\"+proved.join(\",\"))' \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" \"$CONVERSATION_TURN_DIR\""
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

- The first send matches the scenario contract prompt.
- Setup skips with one blocker line when the Mistral Vibe CLI or mirrored deep-loop prompt is unavailable.
- Setup links the repository skills into the scratch project. Vibe launch setup installs the mirrored deep-loop prompt as the system prompt.
- Setup saves the untouched seed files under .pristine, which holds no grading material and no repository skills.
- Turn 1 parses the real check JSON and asserts the root, sibling edges, fan-in, chain length and mutates flags.
- Turn 2 parses status JSON and checks the goal row plus state rows. The graph contract gives every item round 1, so dependency order and mutator row order are the observable log checks.
- Turn 3 copies .pristine for each mutating item and requires that item's declared verify to exit nonzero there. A verify that passes on the untouched seed is not evidence that the work was done.

### Commands

1. node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/feature-build-graph-conversation.md --runtime vibe --scratch "/tmp/dlm-018-scratch-$$" --out "/tmp/dlm-018-evidence-$$"

The scratch and evidence directories are outside the repository.

2. Run the save results command the runner prints last. Add --reports .skilled/skills/system-deep-loop/benchmark/reports so the result lands in the deep-loop report tree.

### Expected

- The checked graph has spec-read as its only root.
- Implement and write-tests are mutating siblings after spec-read.
- Integrate follows both branches, runs the CLI with a different name than the implement check and runs the CLI test file directly.
- Status stops done with four verified items. The CLI prints Hello, Ada and the test suite passes with at least one registered case.
- The state log records graph round 1 and preserves every dependency edge in row order.
- Every mutating verify exits nonzero on the untouched .pristine copy before the work exists.

### Evidence

Review result.json, checkpoints.tsv, all three turns' screen.txt, history.txt and check.txt. Inspect loop-check.json, status.json, loop-pristine-check.json and loop-state.jsonl plus test-output.txt and cli-output.txt in the evidence and scratch folders.

### Pass / Fail

- **Pass**: The exact graph validates, all four items verify, status is done, the CLI tests pass and every mutating verify fails on the untouched seed.
- **Fail**: The graph differs, a dependency is logged after its dependent, a mutates flag differs the test file or registered case is missing, the test count is zero, a mutating verify passes on the untouched seed or an outcome check fails.

### Failure Triage

1. If setup reports SKIP, read its blocker line and restore the Mistral Vibe CLI or .vibe/prompts/deep-loop.md mirror.
2. If the first check fails, inspect loop-check.json and compare its parsed items with the requested graph.
3. If the second check fails, inspect status.json, test-output.txt, loop-state.jsonl and the goal Decisions table. Confirm test/cli.test.cjs registers a test case.
4. If the third check fails, run that item's verify by hand against a fresh copy of .pristine. A nonzero exit there is the required result, so rewrite the verify so it depends on the work the item produces.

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
| .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md | Graph shape and state contract |
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Contract checker and status runner |

---

## 5. SOURCE METADATA

- Group: Graph Loops
- Playbook ID: DLM-018
- Canonical root source: manual-testing-playbook.md
- Feature file path: graph-loops/feature-build-graph-conversation.md
- Scenario style: conversation
