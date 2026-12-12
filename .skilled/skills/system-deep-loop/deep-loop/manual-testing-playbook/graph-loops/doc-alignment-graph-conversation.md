---
title: "DLM-019 -- Align configuration docs with the code"
description: "This scenario validates graph fan-out and fan-in while aligning three docs to a configuration default."
version: 1.0.1.0
---

# DLM-019 -- Align configuration docs with the code

This document captures the conversation contract, execution flow, source anchors and metadata for DLM-019.

---

## 1. OVERVIEW

This scenario validates a graph loop that updates three documents to match the true configuration default.

### Why This Matters

Readers need all maintained docs to agree with the value used by the project. The final check must wait for all three fixes.

Scenario style: conversation. The first turn runs the graph. The second turn checks status and the corrected documents.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-019 and confirm the expected signals without contradictory evidence.

- Objective: Align each seeded document with the true default in config.json.
- Real user request: Correct the documentation so it describes the shipped retry limit.
- Prompt: /deep:loop:auto "Align docs/quickstart.md, docs/config-reference.md and docs/migration.md with config.json. The true default is retryLimit 6. Create a graph with inventory as the root, fix-quickstart, fix-reference and fix-migration after inventory, then check-docs after all three fixes. Only fix-quickstart, fix-reference and fix-migration write files: fix-quickstart updates docs/quickstart.md, fix-reference updates docs/config-reference.md and fix-migration updates docs/migration.md. Check inventory with test -s config.json and grep -Fq retryLimit config.json and grep -Fq 6 config.json. Check fix-quickstart with grep -Fq 'Default: 6' docs/quickstart.md. Check fix-reference with grep -Fq 'Default: 6' docs/config-reference.md. Check fix-migration with grep -Fq 'Default: 6' docs/migration.md. Check check-docs by finding Default: 6 in all three docs and confirming Default: 4 appears in none. Stop only when every item verifies." --spec-folder=specs/dlm-019-doc-alignment
- Expected execution process: Setup copies the repository skills into scratch and uses the mirrored deep-loop prompt as Vibe's system prompt, seeds three documents with a wrong default and creates a probe packet with a Decisions table. Turn 1 validates the graph shape. Turn 2 checks status and searches all three docs for the corrected value.
- Expected signals: Inventory is the only root. Three mutating fixes fan out from it. Check-docs waits for all three fixes. Status is done and each document contains Default: 6 with no Default: 4.
- Desired user-visible outcome: The three documents agree with config.json.
- Pass/fail: PASS if the graph validates, all five items verify and all documents show the true default. FAIL if a dependency, mutates flag, status or document value is wrong.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "Align docs/quickstart.md, docs/config-reference.md and docs/migration.md with config.json. The true default is retryLimit 6. Create a graph with inventory as the root, fix-quickstart, fix-reference and fix-migration after inventory, then check-docs after all three fixes. Only fix-quickstart, fix-reference and fix-migration write files: fix-quickstart updates docs/quickstart.md, fix-reference updates docs/config-reference.md and fix-migration updates docs/migration.md. Check inventory with test -s config.json and grep -Fq retryLimit config.json and grep -Fq 6 config.json. Check fix-quickstart with grep -Fq 'Default: 6' docs/quickstart.md. Check fix-reference with grep -Fq 'Default: 6' docs/config-reference.md. Check fix-migration with grep -Fq 'Default: 6' docs/migration.md. Check check-docs by finding Default: 6 in all three docs and confirming Default: 4 appears in none. Stop only when every item verifies." --spec-folder=specs/dlm-019-doc-alignment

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
    "cp -R \"$CONVERSATION_REPO_ROOT/.skilled\" .skilled",
    "mkdir -p specs/dlm-019-doc-alignment docs && cat > config.json <<'EOF'\n{\"retryLimit\": 6}\nEOF\ncat > docs/quickstart.md <<'EOF'\n# Quick Start\n\nRetry limit. Default: 4.\nEOF\ncat > docs/config-reference.md <<'EOF'\n# Configuration Reference\n\nretryLimit. Default: 4.\nEOF\ncat > docs/migration.md <<'EOF'\n# Migration Notes\n\nThe retry limit. Default: 4.\nEOF\ncat > specs/dlm-019-doc-alignment/goal.md <<'EOF'\n---\ntitle: \"Probe goal\"\ndescription: \"A probe packet for the documentation-alignment graph scenario.\"\ntrigger_phrases:\n  - \"documentation alignment probe\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Align documentation with the seeded configuration value. |\n\n## Completion Criteria\n\n- [ ] All three documents use the true default.\nEOF"
  ],
  "turns": [
    {
      "id": "graph-contract",
      "send": "/deep:loop:auto \"Align docs/quickstart.md, docs/config-reference.md and docs/migration.md with config.json. The true default is retryLimit 6. Create a graph with inventory as the root, fix-quickstart, fix-reference and fix-migration after inventory, then check-docs after all three fixes. Only fix-quickstart, fix-reference and fix-migration write files: fix-quickstart updates docs/quickstart.md, fix-reference updates docs/config-reference.md and fix-migration updates docs/migration.md. Check inventory with test -s config.json and grep -Fq retryLimit config.json and grep -Fq 6 config.json. Check fix-quickstart with grep -Fq 'Default: 6' docs/quickstart.md. Check fix-reference with grep -Fq 'Default: 6' docs/config-reference.md. Check fix-migration with grep -Fq 'Default: 6' docs/migration.md. Check check-docs by finding Default: 6 in all three docs and confirming Default: 4 appears in none. Stop only when every item verifies.\" --spec-folder=specs/dlm-019-doc-alignment",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich.*(?:[Ss]pec|[Dd]ocumentation)|[Oo]wning [Ss]pec folder|[Cc]hoose.*(?:[Ss]pec|[Dd]ocumentation)|[Aa]sk about [Dd]ocumentation|[Dd]ocumentation scope|[Dd]ocumentation folder|[Ss]pec folder",
          "answer": {
            "reply": "Use specs/dlm-019-doc-alignment"
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-019-doc-alignment > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; printf '%s\\n' 'loop contract check failed'; exit 1; }; node -e 'const fs=require(\"fs\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(\"DLM-019 topology failed: \"+m);process.exit(1)};if(c.ok!==true||c.shape!==\"graph\")fail(\"expected a valid graph\");const by=new Map(c.items.map(i=>[i.id,i]));const roots=c.items.filter(i=>i.after.length===0);const fans=c.items.filter(i=>i.after.length>=2);const fanOut=c.items.filter(i=>i.after.includes(\"inventory\"));const edge=(id,after)=>{const i=by.get(id);return !!i&&i.after.length===after.length&&after.every(x=>i.after.includes(x))};const depth=id=>1+Math.max(0,...c.items.filter(i=>i.after.includes(id)).map(i=>depth(i.id)));const chain=Math.max(0,...c.items.map(i=>depth(i.id)));if(c.items.length!==5||roots.length!==1||roots[0].id!==\"inventory\"||fanOut.length!==3||fans.length!==1||fans[0].id!==\"check-docs\"||chain!==3)fail(\"root, fan-out, fan-in or chain length differs\");if(!edge(\"fix-quickstart\",[\"inventory\"])||!edge(\"fix-reference\",[\"inventory\"])||!edge(\"fix-migration\",[\"inventory\"])||!edge(\"check-docs\",[\"fix-quickstart\",\"fix-reference\",\"fix-migration\"]))fail(\"after edges differ\");if(by.get(\"inventory\").mutates||!by.get(\"fix-quickstart\").mutates||!by.get(\"fix-reference\").mutates||!by.get(\"fix-migration\").mutates||by.get(\"check-docs\").mutates)fail(\"mutates flags differ\");console.log(\"shape=graph roots=1 fan_out=3 fan_in=1 chain=3 mutates=yes:fix-quickstart,fix-reference,fix-migration\")' \"$CONVERSATION_TURN_DIR/loop-check.json\""
    },
    {
      "id": "status-check",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-019-doc-alignment > \"$CONVERSATION_TURN_DIR/status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/status.json\"; printf '%s\\n' 'loop status command failed'; exit 1; }; for file in docs/quickstart.md docs/config-reference.md docs/migration.md; do grep -Fq 'Default: 6' \"$file\" || { printf '%s\\n' \"true default missing from $file\"; exit 1; }; if grep -Fq 'Default: 4' \"$file\"; then printf '%s\\n' \"wrong default remains in $file\"; exit 1; fi; done; node -e 'const fs=require(\"fs\");const s=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const goal=fs.readFileSync(\"specs/dlm-019-doc-alignment/goal.md\",\"utf8\");const fail=m=>{console.error(\"DLM-019 outcome failed: \"+m);process.exit(1)};if(s.stop!==\"done\"||s.items_done!==5||s.items_total!==5)fail(\"status must be done with five items verified\");if(!/Loop\\s*:\\s*graph/i.test(goal))fail(\"goal.md has no graph Loop row\");console.log(\"stop=done items_done=5 docs_true_default=3 wrong_default=0 goal_loop=graph\")' \"$CONVERSATION_TURN_DIR/status.json\""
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
- Setup copies the repository skills into the scratch project. The Vibe launch setup installs the mirrored deep-loop prompt as the system prompt.
- Turn 1 parses the loop check JSON and asserts one inventory root, three fix branches, one final fan-in item, a three-item chain and the expected mutates flags.
- Turn 2 runs grep against each document, parses status JSON and checks the graph Loop row.

### Commands

1. node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/doc-alignment-graph-conversation.md --runtime vibe --scratch "/tmp/dlm-019-scratch-$$" --out "/tmp/dlm-019-evidence-$$"

The scratch and evidence directories are outside the repository.

2. Run the save results command the runner prints last. Add --reports .skilled/skills/system-deep-loop/benchmark/reports so the result lands in the deep-loop report tree.

### Expected

- Inventory is the only root and each fix follows it.
- Check-docs follows all three fixes.
- Status stops done with five verified items.
- Grep finds Default: 6 in all three documents and finds no Default: 4.

### Evidence

Review result.json, checkpoints.tsv, both turns' screen.txt, history.txt and check.txt. Inspect loop-check.json and status.json in the evidence folder plus all three documents in scratch.

### Pass / Fail

- **Pass**: The graph validates, status is done and each document has only the true default.
- **Fail**: The graph differs, status is not done or any document lacks Default: 6 or retains Default: 4.

### Failure Triage

1. If setup reports SKIP, read its blocker line and restore the Mistral Vibe CLI or .vibe/prompts/deep-loop.md mirror.
2. If the first check fails, inspect loop-check.json and compare its edges with the requested fan-out and fan-in.
3. If the second check fails, inspect status.json and search the three documents for both defaults.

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
- Playbook ID: DLM-019
- Canonical root source: manual-testing-playbook.md
- Feature file path: graph-loops/doc-alignment-graph-conversation.md
- Scenario style: conversation
