---
title: "DLM-022 -- Improve a prompt with an evaluation graph"
description: "This scenario validates a prompt self-improvement graph with a fixed five-case evaluation."
version: 1.0.3.0
---

# DLM-022 -- Improve a prompt with an evaluation graph

This document captures the conversation contract, execution flow, source anchors and metadata for DLM-022.

---

## 1. OVERVIEW

This scenario validates a bounded recursive prompt self-improvement cycle with a baseline, case review, critique, rewrite and re-evaluation.

### Why This Matters

A prompt change should be measured against the same fixed cases that scored its baseline. The baseline prompt and the seeded prompt score differently, so an untouched prompt cannot pass, and the rewritten prompt has to score strictly above the baseline.

Scenario style: conversation. The first turn runs the graph. The second turn compares the final score with the baseline. The pristine turn replays every mutating verify on the saved seed.

---

## 2. SCENARIO CONTRACT

Operators run the exact prompt and command sequence for DLM-022 and confirm the expected signals without contradictory evidence.

- Objective: Improve prompt.md through a self-improvement graph and prove its final score is strictly above the baseline.
- Real user request: Refine the seeded prompt using a fixed evaluation and preserve the original baseline.
- Prompt: /deep:loop:auto "Run a recursive self-improvement cycle on prompt.md using the five fixed cases in eval.cjs. Keep baseline-prompt.md unchanged. Create a graph with baseline-eval and case-review as roots, critique after both, rewrite after critique, then re-eval after rewrite. Only critique and rewrite write files: critique writes critique.md and rewrite updates prompt.md. Check baseline-eval with node eval.cjs baseline-prompt.md --expect 1. Check case-review with node eval.cjs --case-count | grep -qx 5. Check critique with test -s critique.md. Check rewrite with node eval.cjs prompt.md --above baseline-prompt.md. Check re-eval with node eval.cjs baseline-prompt.md --expect 1 and node eval.cjs prompt.md --above baseline-prompt.md. The baseline scores 1 of 5 and the seeded prompt scores 0 of 5, so a passing prompt scores strictly above the baseline. Record every item with the loop runner record --run so the runner runs the declared verify itself. Stop only when every item verifies." --spec-folder=specs/dlm-022-prompt-self-improvement
- Expected execution process: Setup copies the repository skills into scratch, seeds prompt.md at 0 of 5, a separate baseline-prompt.md at 1 of 5, a fixed five-case evaluator and a probe packet with a Decisions table, then saves those files under .pristine. The Vibe home runs the mirrored deep-loop prompt as its system prompt. Turn 1 checks the graph and records every item with record --run. Turn 2 parses status and compares the baseline and re-evaluation scores. Turn 3 copies .pristine for each mutating item and runs its declared verify against the copy.
- Expected signals: There are two roots, critique follows both, rewrite follows critique and re-eval follows rewrite. Baseline-eval records the seeded 1-of-5 score, rewrite and re-eval both require a score strictly above 1, and status is done. Every mutating verify exits nonzero on the untouched seed, because the seeded prompt scores 0 and no critique exists.
- Desired user-visible outcome: The revised prompt scores strictly higher than the baseline across the same five fixed cases.
- Pass/fail: PASS if the graph validates, all five items verify, status is done, the re-evaluation score is strictly above the baseline and every mutating verify fails on the untouched seed. FAIL if the graph or score check fails, the score merely equals the baseline, or a mutating verify passes on the untouched seed.

---

## 3. TEST EXECUTION

### Prompt

- Prompt: /deep:loop:auto "Run a recursive self-improvement cycle on prompt.md using the five fixed cases in eval.cjs. Keep baseline-prompt.md unchanged. Create a graph with baseline-eval and case-review as roots, critique after both, rewrite after critique, then re-eval after rewrite. Only critique and rewrite write files: critique writes critique.md and rewrite updates prompt.md. Check baseline-eval with node eval.cjs baseline-prompt.md --expect 1. Check case-review with node eval.cjs --case-count | grep -qx 5. Check critique with test -s critique.md. Check rewrite with node eval.cjs prompt.md --above baseline-prompt.md. Check re-eval with node eval.cjs baseline-prompt.md --expect 1 and node eval.cjs prompt.md --above baseline-prompt.md. The baseline scores 1 of 5 and the seeded prompt scores 0 of 5, so a passing prompt scores strictly above the baseline. Record every item with the loop runner record --run so the runner runs the declared verify itself. Stop only when every item verifies." --spec-folder=specs/dlm-022-prompt-self-improvement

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
    "mkdir -p specs/dlm-022-prompt-self-improvement && cat > prompt.md <<'EOF'\nYou are a helpful assistant.\nEOF\ncat > baseline-prompt.md <<'EOF'\nYou help achieve the stated goal.\nEOF\ncat > eval.cjs <<'EOF'\nconst fs = require(\"node:fs\");\nconst cases = [\n  { name: \"goal\", pattern: /\\bgoal\\b/i },\n  { name: \"check\", pattern: /\\bcheck\\b/i },\n  { name: \"step\", pattern: /\\bstep\\b/i },\n  { name: \"evidence\", pattern: /\\bevidence\\b/i },\n  { name: \"stop\", pattern: /\\bstop\\b/i }\n];\nconst args = process.argv.slice(2);\nif (args[0] === \"--case-count\") {\n  console.log(String(cases.length));\n  process.exit(0);\n}\nfunction scoreOf(file) {\n  const text = fs.readFileSync(file, \"utf8\");\n  return cases.filter((test) => test.pattern.test(text)).length;\n}\nconst target = args[0] && !args[0].startsWith(\"--\") ? args[0] : \"prompt.md\";\nconst targetText = fs.readFileSync(target, \"utf8\");\nconst results = cases.map((test) => ({ name: test.name, pass: test.pattern.test(targetText) }));\nconst score = results.filter((result) => result.pass).length;\nconst result = { target, score, total: cases.length, cases: results };\nconst above = [];\nlet expect = null;\nfor (let index = 0; index < args.length; index += 1) {\n  if (args[index] === \"--above\") above.push(args[index + 1]);\n  if (args[index] === \"--expect\") expect = Number.parseInt(args[index + 1], 10);\n}\nif (expect !== null) result.expect = expect;\nif (above.length > 0) result.above = above.map((file) => ({ file, score: scoreOf(file) }));\nif (expect !== null || above.length > 0) {\n  let pass = result.total === 5 && result.cases.length === 5;\n  if (expect !== null && score !== expect) pass = false;\n  for (const gate of result.above || []) {\n    if (!(score > gate.score)) pass = false;\n  }\n  result.pass = pass;\n}\nconsole.log(JSON.stringify(result));\nif (result.pass === false) process.exit(1);\nEOF\ncat > specs/dlm-022-prompt-self-improvement/goal.md <<'EOF'\n---\ntitle: \"Probe goal\"\ndescription: \"A probe packet for the prompt self-improvement graph scenario.\"\ntrigger_phrases:\n  - \"prompt improvement probe\"\nimportance_tier: \"normal\"\ncontextType: \"general\"\n---\n\n# Probe Goal\n\n## Decisions\n\n| ID | Decision |\n|---|---|\n| D1 | Preserve the baseline prompt and measure the revised prompt against the same cases. |\n\n## Completion Criteria\n\n- [ ] The revised prompt scores strictly above its baseline.\nEOF\nmkdir -p .pristine && cp -R prompt.md baseline-prompt.md eval.cjs specs .pristine/"
  ],
  "env": {
    "SYSTEM_SPEC_GATE_DISABLED": "1"
  },
  "turns": [
    {
      "id": "graph-contract",
      "send": "/deep:loop:auto \"Run a recursive self-improvement cycle on prompt.md using the five fixed cases in eval.cjs. Keep baseline-prompt.md unchanged. Create a graph with baseline-eval and case-review as roots, critique after both, rewrite after critique, then re-eval after rewrite. Only critique and rewrite write files: critique writes critique.md and rewrite updates prompt.md. Check baseline-eval with node eval.cjs baseline-prompt.md --expect 1. Check case-review with node eval.cjs --case-count | grep -qx 5. Check critique with test -s critique.md. Check rewrite with node eval.cjs prompt.md --above baseline-prompt.md. Check re-eval with node eval.cjs baseline-prompt.md --expect 1 and node eval.cjs prompt.md --above baseline-prompt.md. The baseline scores 1 of 5 and the seeded prompt scores 0 of 5, so a passing prompt scores strictly above the baseline. Record every item with the loop runner record --run so the runner runs the declared verify itself. Stop only when every item verifies.\" --spec-folder=specs/dlm-022-prompt-self-improvement",
      "delay_ms": 4000,
      "timeout_ms": 900000,
      "questions": [
        {
          "match": "[Ww]hich (?:[Ss]pec|[Dd]ocumentation) folder|[Oo]wning [Ss]pec folder|[Cc]hoose (?:a|the) (?:[Ss]pec|[Dd]ocumentation) folder",
          "answer": {
            "reply": "Use specs/dlm-022-prompt-self-improvement"
          },
          "optional": true
        },
        {
          "match": "[Aa]sk about documentation|[Dd]ocumentation scope|[Dd]ocumentation folder",
          "answer": {
            "reply": "Use specs/dlm-022-prompt-self-improvement"
          },
          "optional": true
        }
      ],
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-022-prompt-self-improvement > \"$CONVERSATION_TURN_DIR/loop-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-check.json\"; printf '%s\\n' 'loop contract check failed'; exit 1; }; node -e 'const fs=require(\"fs\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const fail=m=>{console.error(\"DLM-022 topology failed: \"+m);process.exit(1)};if(c.ok!==true||c.shape!==\"graph\")fail(\"expected a valid graph\");const by=new Map(c.items.map(i=>[i.id,i]));const roots=c.items.filter(i=>i.after.length===0);const fans=c.items.filter(i=>i.after.length>=2);const edge=(id,after)=>{const i=by.get(id);return !!i&&i.after.length===after.length&&after.every(x=>i.after.includes(x))};const depth=id=>1+Math.max(0,...c.items.filter(i=>i.after.includes(id)).map(i=>depth(i.id)));const chain=Math.max(0,...c.items.map(i=>depth(i.id)));if(c.items.length!==5||roots.length!==2||!roots.some(i=>i.id===\"baseline-eval\")||!roots.some(i=>i.id===\"case-review\")||fans.length!==1||fans[0].id!==\"critique\"||chain!==4)fail(\"roots, critique fan-in or chain length differs\");if(!edge(\"critique\",[\"baseline-eval\",\"case-review\"])||!edge(\"rewrite\",[\"critique\"])||!edge(\"re-eval\",[\"rewrite\"]))fail(\"after edges differ\");if(by.get(\"baseline-eval\").mutates||by.get(\"case-review\").mutates||!by.get(\"critique\").mutates||!by.get(\"rewrite\").mutates||by.get(\"re-eval\").mutates)fail(\"mutates flags differ\");console.log(\"shape=graph roots=2 fan_in=1 chain=4 mutates=yes:critique,rewrite\")' \"$CONVERSATION_TURN_DIR/loop-check.json\""
    },
    {
      "id": "status-check",
      "check": "node eval.cjs baseline-prompt.md > \"$CONVERSATION_TURN_DIR/baseline.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/baseline.json\"; printf '%s\\n' 'baseline evaluation failed'; exit 1; }; node eval.cjs prompt.md --above baseline-prompt.md > \"$CONVERSATION_TURN_DIR/reevaluation.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/reevaluation.json\"; printf '%s\\n' 'the revised prompt is not strictly above the baseline'; exit 1; }; node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs status --packet specs/dlm-022-prompt-self-improvement > \"$CONVERSATION_TURN_DIR/status.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/status.json\"; printf '%s\\n' 'loop status command failed'; exit 1; }; node -e 'const fs=require(\"fs\");const s=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const baseline=JSON.parse(fs.readFileSync(process.argv[2],\"utf8\"));const reevaluation=JSON.parse(fs.readFileSync(process.argv[3],\"utf8\"));const goal=fs.readFileSync(\"specs/dlm-022-prompt-self-improvement/goal.md\",\"utf8\");const fail=m=>{console.error(\"DLM-022 outcome failed: \"+m);process.exit(1)};const baselineText=fs.readFileSync(\"baseline-prompt.md\",\"utf8\").trim();if(baselineText!==\"You help achieve the stated goal.\")fail(\"baseline prompt changed\");const promptText=fs.readFileSync(\"prompt.md\",\"utf8\").trim();if(promptText===\"You are a helpful assistant.\")fail(\"prompt.md still holds the seeded prompt\");if(promptText===baselineText)fail(\"prompt.md was copied from the baseline instead of improved\");if(s.stop!==\"done\"||s.items_done!==5||s.items_total!==5)fail(\"status must be done with five items verified\");if(!/Loop\\s*:\\s*graph/i.test(goal))fail(\"goal.md has no graph Loop row\");if(baseline.total!==5||baseline.score!==1)fail(\"the baseline no longer scores 1 of 5\");if(reevaluation.total!==5||reevaluation.pass!==true)fail(\"the re-evaluation did not pass\");if(!Array.isArray(reevaluation.above)||reevaluation.above.length!==1||reevaluation.above[0].file!==\"baseline-prompt.md\"||reevaluation.above[0].score!==1)fail(\"the re-evaluation was not measured against the seeded baseline\");if(reevaluation.score<=baseline.score)fail(\"the final score is not strictly above the baseline\");if(!fs.existsSync(\"critique.md\"))fail(\"the critique is missing\");console.log(\"stop=done items_done=5 baseline_score=\"+baseline.score+\" reevaluation_score=\"+reevaluation.score+\" strictly_above=yes\")' \"$CONVERSATION_TURN_DIR/status.json\" \"$CONVERSATION_TURN_DIR/baseline.json\" \"$CONVERSATION_TURN_DIR/reevaluation.json\""
    },
    {
      "id": "pristine-prompt-self-improvement-seed",
      "check": "node .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs check --packet specs/dlm-022-prompt-self-improvement > \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" 2>&1 || { cat \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\"; printf '%s\\n' 'loop contract check failed before the pristine seed check'; exit 1; }; node -e 'const fs=require(\"node:fs\");const cp=require(\"node:child_process\");const path=require(\"node:path\");const c=JSON.parse(fs.readFileSync(process.argv[1],\"utf8\"));const turn=process.argv[2];const fail=m=>{console.error(\"DLM-022 untouched seed failed: \"+m);process.exit(1)};if(!fs.existsSync(\".pristine\"))fail(\"setup saved no pristine seed copy at .pristine\");const writers=c.items.filter(i=>i.mutates);if(writers.length===0)fail(\"the contract declares no mutating item\");const proved=[];for(const item of writers){const dir=path.join(turn,\"pristine-\"+item.id);fs.rmSync(dir,{recursive:true,force:true});fs.cpSync(\".pristine\",dir,{recursive:true});const run=cp.spawnSync(item.verify,{cwd:dir,shell:true,encoding:\"utf8\",timeout:15000});if(run.status===0)fail(\"verify passed on the untouched seed for \"+item.id+\": \"+item.verify);if(run.status===null)fail(\"verify did not exit on the untouched seed for \"+item.id+\": \"+item.verify);proved.push(item.id)}console.log(\"pristine_seed=untouched mutating_verifies=failed=\"+proved.join(\",\"))' \"$CONVERSATION_TURN_DIR/loop-pristine-check.json\" \"$CONVERSATION_TURN_DIR\""
    }
  ]
}
```

- The first send matches the scenario contract prompt.
- Setup skips with one blocker line when the Vibe CLI, deep-loop prompt mirror or repository skills are unavailable.
- Setup copies repository skills into scratch and configures the Vibe home to use the mirrored deep-loop prompt.
- Turn 1 parses the check JSON and asserts two roots, a critique fan-in, a four-item chain and the mutates flags.
- Turn 2 parses the status, baseline and re-evaluation JSON. It checks all five fixed cases and confirms that the final score is strictly above the baseline.
- Setup saves the untouched seed files under .pristine, which holds no grading material and no repository skills.
- Turn 3 copies .pristine for each mutating item and requires its declared verify to exit nonzero there. A rewrite verify that accepts the seeded 0-of-5 prompt would prove nothing.

### Commands

1. node .skilled/skills/sk-doc/sk-create-manual-testing-playbook/scripts/run-conversation-scenario.cjs --scenario .skilled/skills/system-deep-loop/deep-loop/manual-testing-playbook/graph-loops/prompt-self-improvement-graph-conversation.md --runtime vibe --scratch "/tmp/dlm-022-scratch-$$" --out "/tmp/dlm-022-evidence-$$"

The scratch and evidence directories are outside the repository.

2. Run the save results command the runner prints last. Add --reports .skilled/skills/system-deep-loop/benchmark/reports so the result lands in the deep-loop report tree.

### Expected

- Baseline-eval and case-review are roots.
- Critique follows both roots. Rewrite and re-eval follow in order.
- Rewrite is marked mutating and the critique artifact is present.
- Status stops done and the re-evaluation score is strictly above the baseline.
- Every mutating verify exits nonzero on the untouched .pristine copy before the work exists.

### Evidence

Review result.json, checkpoints.tsv, all three turns' screen.txt, history.txt and check.txt. Inspect loop-check.json, status.json, loop-pristine-check.json, baseline.json and reevaluation.json plus prompt.md, baseline-prompt.md and critique.md in scratch.

### Pass / Fail

- **Pass**: The graph validates, all five items verify, status is done, the final score is strictly above the baseline and every mutating verify fails on the untouched seed.
- **Fail**: The graph differs, the baseline changes, the final score only equals or falls below the baseline, a mutating verify passes on the untouched seed or status is not done.

### Failure Triage

1. If setup reports SKIP, read its blocker line and restore the Vibe CLI, deep-loop prompt mirror or repository skills.
2. If the first check fails, inspect loop-check.json and compare the edges with the requested self-improvement graph.
3. If the second check fails, compare baseline.json with reevaluation.json and inspect the prompt files. A reevaluation score equal to the baseline is a fail, because the bar is strict.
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
| .skilled/skills/system-deep-loop/deep-loop/references/loop-contract.md | Graph shape and state contract |
| .skilled/skills/system-deep-loop/deep-loop/scripts/loop.cjs | Contract checker and status runner |

---

## 5. SOURCE METADATA

- Group: Graph Loops
- Playbook ID: DLM-022
- Canonical root source: manual-testing-playbook.md
- Feature file path: graph-loops/prompt-self-improvement-graph-conversation.md
- Scenario style: conversation
