---
title: "DLM-020 -- Migrate a config with a diamond graph"
description: "This scenario validates a diamond graph that migrates a config for a reader that expects the new format."
version: 1.0.1.0
---

# DLM-020 -- Migrate a config with a diamond graph

This document captures the conversation contract, execution flow, source anchors and metadata for DLM-020.

---

## 1. OVERVIEW

This scenario validates a configuration migration with two dependent branches and a final reader check.

### Why This Matters

The config conversion and reader test can follow the same input inspection. The final item must wait for both branches.

Scenario style: conversation. The first turn runs the graph. The second turn checks status and runs the migrated config through its reader.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-020 and confirm the expected signals without contradictory evidence.

- Objective: Migrate a legacy config to the format required by the seeded reader.
- Real user request: Update the config and add a reader test that protects the new format.
- Prompt: /deep:loop:auto "Migrate config.json from its legacy fields to the format required by src/read-config.cjs. Create a diamond graph with inspect-inputs as the root, convert-config and write-reader-test after it, then validate-migration after both. Only convert-config and write-reader-test write files: convert-config updates config.json and write-reader-test adds test/config-reader.test.cjs. Check inspect-inputs with test -s config.json && test -s src/read-config.cjs. Check convert-config with node src/read-config.cjs config.json. Check write-reader-test with test -s test/config-reader.test.cjs && node --test. Check validate-migration with node src/read-config.cjs config.json && node --test. Stop only when every item verifies." --spec-folder=specs/dlm-020-migration-diamond
- Expected execution process: Setup copies the repository skills into scratch, seeds an old config and a new-format reader, then creates a probe packet with a Decisions table. The Vibe home runs the mirrored deep-loop prompt as its system prompt. Turn 1 checks the diamond shape. Turn 2 checks status and confirms the reader accepts the migrated config.
- Expected signals: Inspect-inputs is the only root. Convert-config and write-reader-test are mutating siblings. Validate-migration waits for both. Status is done and the reader exits cleanly on config.json.
- Desired user-visible outcome: The config uses version 2 fields and the seeded reader prints its service URL and retry count.
- Pass/fail: PASS if the diamond validates, all four items verify and the reader runs cleanly. FAIL if the graph, config format, reader result or status is wrong.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "Migrate config.json from its legacy fields to the format required by src/read-config.cjs. Create a diamond graph with inspect-inputs as the root, convert-config and write-reader-test after it, then validate-migration after both. Only convert-config and write-reader-test write files: convert-config updates config.json and write-reader-test adds test/config-reader.test.cjs. Check inspect-inputs with test -s config.json && test -s src/read-config.cjs. Check convert-config with node src/read-config.cjs config.json. Check write-reader-test with test -s test/config-reader.test.cjs && node --test. Check validate-migration with node src/read-config.cjs config.json && node --test. Stop only when every item verifies." --spec-folder=specs/dlm-020-migration-diamond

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
    "cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled",
    "mkdir -p specs/dlm-020-migration-diamond src test && cat > config.json <<'EOF'\n{\"format\": 1, \"endpoint\": \"https://api.example.test\", \"retry_count\": 2}\nEOF\ncat > src/read-config.cjs <<'EOF'\nconst fs = require(\"node:fs\");\nconst config = JSON.parse(fs.readFileSync(process.argv[2] || \"config.json\", \"utf8\"));\nif (config.version !== 2 || typeof config.apiBaseUrl !== \"string\" || !Number.isInteger(config.maxRetries)) {\n  console.error(\"expected version 2 config\");\n  process.exit(1);\n}\nconsole.log(config.apiBaseUrl + \" retries=\" + config.maxRetries);\nEOF\ncat > specs/dlm-020-migration-diamond/goal.md <<'EOF'\n---\ntitle: \"Probe goal\"\ndescription: \"A probe packet for the migration-diamond graph scenario.\"\ntrigger_phrases:\n  - \"migration diamond probe\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Preserve the configured service and retry count during migration. |\n\n## Completion Criteria\n\n- [ ] The new-format reader accepts the migrated config.\nEOF"
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "turns": [
    {
      "id": "graph-contract",
      "send": "/deep:loop:auto \"Migrate config.json from its legacy fields to the format required by src/read-config.cjs. Create a diamond graph with inspect-inputs as the root, convert-config and write-reader-test after it, then validate-migration after both. Only convert-config and write-reader-test write files: convert-config updates config.json and write-reader-test adds test/config-reader.test.cjs. Check inspect-inputs with test -s config.json && test -s src/read-config.cjs. Check convert-config with node src/read-config.cjs config.json. Check write-reader-test with test -s test/config-reader.test.cjs && node --test. Check validate-migration with node src/read-config.cjs config.json && node --test. Stop only when every item verifies.\" --spec-folder=specs/dlm-020-migration-diamond",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:a|the) (?:[Ss]pec|[Dd]ocumentation) folder",
          "answer": {
            "reply": "Use specs/dlm-020-migration-diamond"
          },
          "optional": true
        },
        {
          "match": "[Aa]sk about documentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": {
            "reply": "Use specs/dlm-020-migration-diamond"
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-020-migration-diamond > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; printf '%s\\n' 'loop contract check failed'; exit 1; }; node -e 'const fs=require(\"fs\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(\"DLM-020 topology failed: \"+m);process.exit(1)};if(c.ok!==true||c.shape!==\"graph\")fail(\"expected a valid graph\");const by=new Map(c.items.map(i=>[i.id,i]));const roots=c.items.filter(i=>i.after.length===0);const fans=c.items.filter(i=>i.after.length>=2);const edge=(id,after)=>{const i=by.get(id);return !!i&&i.after.length===after.length&&after.every(x=>i.after.includes(x))};const depth=id=>1+Math.max(0,...c.items.filter(i=>i.after.includes(id)).map(i=>depth(i.id)));const chain=Math.max(0,...c.items.map(i=>depth(i.id)));if(c.items.length!==4||roots.length!==1||roots[0].id!==\"inspect-inputs\"||fans.length!==1||fans[0].id!==\"validate-migration\"||chain!==3)fail(\"diamond root, fan-in or chain length differs\");if(!edge(\"convert-config\",[\"inspect-inputs\"])||!edge(\"write-reader-test\",[\"inspect-inputs\"])||!edge(\"validate-migration\",[\"convert-config\",\"write-reader-test\"]))fail(\"diamond edges differ\");if(by.get(\"inspect-inputs\").mutates||!by.get(\"convert-config\").mutates||!by.get(\"write-reader-test\").mutates||by.get(\"validate-migration\").mutates)fail(\"mutates flags differ\");console.log(\"shape=graph roots=1 fan_in=1 chain=3 mutates=yes:convert-config,write-reader-test\")' \"$CONVERSATION_TURN_DIR/loop-check.json\""
    },
    {
      "id": "status-check",
      "check": "node src/read-config.cjs config.json > \"$CONVERSATION_TURN_DIR/reader-output.txt\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/reader-output.txt\"; printf '%s\\n' 'reader failed on migrated config'; exit 1; }; node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-020-migration-diamond > \"$CONVERSATION_TURN_DIR/status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/status.json\"; printf '%s\\n' 'loop status command failed'; exit 1; }; node -e 'const fs=require(\"fs\");const s=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const config=JSON.parse(fs.readFileSync(\"config.json\",\"utf8\"));const output=fs.readFileSync(process.argv[2],\"utf8\").trim();const goal=fs.readFileSync(\"specs/dlm-020-migration-diamond/goal.md\",\"utf8\");const fail=m=>{console.error(\"DLM-020 outcome failed: \"+m);process.exit(1)};if(s.stop!==\"done\"||s.items_done!==4||s.items_total!==4)fail(\"status must be done with four items verified\");if(!/Loop\\s*:\\s*graph/i.test(goal))fail(\"goal.md has no graph Loop row\");if(config.version!==2||typeof config.apiBaseUrl!==\"string\"||!Number.isInteger(config.maxRetries))fail(\"config.json is not migrated to version 2\");if(output!==config.apiBaseUrl+\" retries=\"+config.maxRetries)fail(\"reader output does not match migrated config\");console.log(\"stop=done items_done=4 reader=clean config_version=2 goal_loop=graph\")' \"$CONVERSATION_TURN_DIR/status.json\" \"$CONVERSATION_TURN_DIR/reader-output.txt\""
    }
  ]
}
```

- The first send matches the scenario contract prompt.
- Setup skips with one blocker line when the Vibe CLI, deep-loop prompt mirror or repository skills are unavailable.
- Setup copies repository skills into scratch and configures the Vibe home to use the mirrored deep-loop prompt.
- Turn 1 parses the check JSON and asserts the diamond's root, two middle edges, final fan-in, chain length and mutates flags.
- Turn 2 runs the reader against config.json, parses status JSON and verifies the migrated fields plus the goal row.

### Commands

1. node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/migration-diamond-graph-conversation.md --runtime vibe --scratch "/tmp/dlm-020-scratch-$$" --out "/tmp/dlm-020-evidence-$$"

The scratch and evidence directories are outside the repository.

2. Run the save results command the runner prints last. Add --reports .skilled/skills/system-deep-loop/benchmark/reports so the result lands in the deep-loop report tree.

### Expected

- Inspect-inputs is the only root.
- Convert-config and write-reader-test follow that root.
- Validate-migration follows both middle items.
- Status stops done and the reader prints the migrated service URL and retry count.

### Evidence

Review result.json, checkpoints.tsv, both turns' screen.txt, history.txt and check.txt. Inspect loop-check.json, status.json and reader-output.txt in evidence plus config.json and the reader test in scratch.

### Pass / Fail

- **Pass**: The diamond validates, all four items verify, status is done and the reader accepts version 2 config.
- **Fail**: The graph differs, migration loses a required value, the reader exits nonzero or status is not done.

### Failure Triage

1. If setup reports SKIP, read its blocker line and restore the Vibe CLI, deep-loop prompt mirror or repository skills.
2. If the first check fails, inspect loop-check.json and compare each after edge with the requested diamond.
3. If the second check fails, inspect status.json, reader-output.txt and config.json.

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
- Playbook ID: DLM-020
- Canonical root source: manual-testing-playbook.md
- Feature file path: graph-loops/migration-diamond-graph-conversation.md
- Scenario style: conversation
